local H = Silver
local vehicle, occupant, belt, cruise = 0, 0, false, nil
local oldWindshield, extBelt, extCruise
local allowed, road, nextSlow = false, false, 0
local types = {[8]='moto',[13]='bike',[14]='boat',[15]='heli',[16]='plane'}

local dashboard, electric = {}, false
local phaseSeen = false
local function readRoad(v)
    local state = Entity and Entity(v).state or {}
    local ext = {}
    if Config.ReadDashboard then
        local ok, values = pcall(Config.ReadDashboard, v)
        if ok and type(values) == 'table' then ext = values end
    end
    dashboard = ext
    local km = tonumber(ext.km or state[Config.OdometerKey] or state.silvermoonKm)
    H.set('km', km and km >= 0 and km < 100000000 and math.floor(km) or -1)
    H.set('manual', ext.manual == true or state.manualTransmission == true)
    H.set('electric', electric or ext.electric == true or state.electric == true)
    H.set('limiter', ext.limiter == true or state.speedLimiter == true)
    local temp = tonumber(ext.temperature) or (GetVehicleEngineTemperature and GetVehicleEngineTemperature(v))
    H.set('temperature', temp and math.floor(temp) or -1)
    H.set('turbo', tonumber(ext.turbo) and H.percent(tonumber(ext.turbo)) or -1)
    local door = false
    if GetVehicleDoorAngleRatio then
        for i=0,3 do
            if GetVehicleDoorAngleRatio(v,i) > 0.08 then door = true break end
        end
    end
    H.set('door',door)
    H.set('boot',GetVehicleDoorAngleRatio and GetVehicleDoorAngleRatio(v,5)>0.08 or false)
end

local function release()
    if oldWindshield ~= nil and DoesEntityExist(occupant) then
        SetPedConfigFlag(occupant, 32, oldWindshield)
    end
    oldWindshield, cruise, belt = nil, nil, false
end

local function change(v, ped)
    if v == 0 or vehicle ~= 0 then extBelt, extCruise = nil, nil end
    release()
    phaseSeen = false
    dashboard = {}
    H.set('indicators',0)
    H.set('km',-1)
    H.set('power',-1)
    vehicle, occupant, nextSlow = v, ped, 0
    H.set('stopped', false)
    H.set('liters', -1)
    H.set('vehicle', v ~= 0)
    if v == 0 then
        H.set('belt', false)
        H.set('cruise', false)
        return
    end
    local class = GetVehicleClass(v)
    local model = GetEntityModel(v)
    local check = GetIsVehicleElectric or IsThisModelAnElectricVehicle
    local ok, ev = pcall(check or function() return false end,model)
    electric = Config.ElectricModels[model] == true or (ok and ev == true)
    H.set('manual',false)
    H.set('electric',electric)
    H.set('topGear',GetVehicleHighGear and GetVehicleHighGear(v) or 0)
    H.set('kind', types[class] or 'car')
    road = class <= 12 or class == 17 or class == 18 or class == 19 or class == 20 or class == 22
    allowed = road and class ~= 8 and not IsThisModelAQuadbike(GetEntityModel(v))
    H.set('canBelt', allowed and Config.Belt ~= 'off')
end

local function fuel(v)
    if Config.Fuel == 'state' then
        local n = tonumber(Entity(v).state.fuel)
        if n then return H.percent(n) end
    elseif Config.Fuel ~= 'native' and GetResourceState(Config.Fuel) == 'started' then
        local ok, n = pcall(function() return exports[Config.Fuel]:GetFuel(v) end)
        if ok and tonumber(n) then return H.percent(tonumber(n)) end
    end
    return H.percent(GetVehicleFuelLevel(v) * 100 / math.max(1, tonumber(Config.FuelCapacity) or 100))
end

function H.focusFuel()
    if vehicle==0 or not DoesEntityExist(vehicle) or H.data.kind=='bike' or H.data.electric then return end
    local capacity = GetVehicleHandlingFloat(vehicle,'CHandlingData','fPetrolTankVolume')
    local percent = fuel(vehicle)
    H.set('fuel', percent)
    H.set('liters',capacity>0 and math.floor(capacity*percent/100+0.5) or -1)
end

local function driving()
    return vehicle ~= 0 and DoesEntityExist(vehicle)
        and GetPedInVehicleSeat(vehicle, -1) == PlayerPedId()
end

if Config.Belt == 'internal' then
    RegisterCommand('sm_belt', function()
        if vehicle == 0 or not allowed or H.editing or H.paused
            or occupant ~= PlayerPedId() or GetVehiclePedIsIn(occupant, false) ~= vehicle then return end
        belt = not belt
        if belt then
            oldWindshield = GetPedConfigFlag(occupant, 32, true)
            SetPedConfigFlag(occupant, 32, false)
            CreateThread(function()
                while belt and vehicle ~= 0 and GetVehiclePedIsIn(occupant, false) == vehicle do
                    DisableControlAction(0, 75, true)
                    Wait(0)
                end
            end)
        else
            SetPedConfigFlag(occupant, 32, oldWindshield)
            oldWindshield = nil
        end
    end, false)
    RegisterKeyMapping('sm_belt', 'Silvermoon • Ceinture', 'keyboard', Config.BeltKey)
end

if Config.Cruise == 'internal' then
    RegisterCommand('sm_cruise', function()
        if cruise then cruise = nil return end
        if not driving() or not road or H.paused or H.editing or GetVehicleCurrentGear(vehicle) == 0 then return end
        local target = GetEntitySpeed(vehicle)
        if target < 8.33 then return end
        local session = {vehicle = vehicle, ped = occupant}
        cruise = session
        CreateThread(function()
            while cruise == session and vehicle == session.vehicle and PlayerPedId() == session.ped and driving() do
                local delta = target - GetEntitySpeed(vehicle)
                if IsControlPressed(0,72) or IsControlPressed(0,76) or IsControlPressed(0,75)
                    or H.paused or H.editing or IsEntityDead(occupant)
                    or IsPauseMenuActive() or IsNuiFocused() or IsEntityInAir(vehicle)
                    or HasEntityCollidedWithAnything(vehicle) or delta > 5
                    or not GetIsVehicleEngineRunning(vehicle) or GetVehicleCurrentGear(vehicle) == 0 then break end
                if delta > 0 and not IsControlPressed(0,71) then
                    SetControlNormal(0,71, math.min(1.0, delta * 0.8 + 0.15))
                end
                Wait(0)
            end
            if cruise == session then cruise = nil end
        end)
    end, false)
    RegisterKeyMapping('sm_cruise', 'Silvermoon • Régulateur', 'keyboard', Config.CruiseKey)
end

exports('SetSeatbelt', function(on) extBelt = on == true end)
exports('SetCruise', function(on) extCruise = on == true end)
local function external(flag, key)
    if flag ~= nil then return flag end
    return LocalPlayer.state[key] == true
end
local function lit(v) return v == true or v == 1 end

CreateThread(function()
    while true do
        local ped = PlayerPedId()
        local v = GetVehiclePedIsIn(ped, false)
        if v ~= vehicle or occupant ~= ped then change(v, ped) end
        if belt and IsEntityDead(ped) then release() end
        if v ~= 0 and not H.paused then
            local speed = GetEntitySpeed(v)
            local gear = GetVehicleCurrentGear(v)
            local running = GetIsVehicleEngineRunning(v)
            local now = GetGameTimer()
            if H.data.kind == 'car' or H.data.kind == 'moto' then
                if now >= nextSlow then readRoad(v) end
                local bits = GetVehicleDashboardLights and GetVehicleDashboardLights() or 0
                local turns = GetVehicleIndicatorLights and GetVehicleIndicatorLights(v) or bits % 4
                H.set('indicators',turns % 4)
                -- Calage sur le tableau de bord si le modèle publie la phase lumineuse.
                if turns==0 then phaseSeen=false elseif bits%4~=0 then phaseSeen=true end
                H.set('phase',phaseSeen and (bits%4) or -1)
                H.set('handbrake', (GetVehicleHandbrake and lit(GetVehicleHandbrake(v))) or math.floor(bits/4)%2==1)
                H.set('batteryLow', dashboard.batteryLow==true or (running and math.floor(bits/512)%2==1))
                H.set('power',tonumber(dashboard.power) and H.percent(tonumber(dashboard.power)) or -1)
            end
            H.set('running',running)
            H.set('speed', math.floor(speed * 36 + 0.5) / 10)
            local manual = dashboard.gear
            local actual = not running and 'P' or (gear == 0 and
                (GetEntitySpeedVector(v, true).y < -0.15 and 'R' or 'N') or tostring(gear))
            if running and (manual == 'R' or manual == 'N' or manual == 'P' or
                (type(manual)=='number' and manual>0 and manual<=20 and manual%1==0)) then
                actual = tostring(manual)
            end
            H.set('gear',actual)
            H.set('rpm', running and H.percent(GetVehicleCurrentRpm(v) * 100) or 0)
            H.set('belt', belt or (Config.Belt == 'external' and external(extBelt,'seatbelt')))
            H.set('cruise', cruise ~= nil or (Config.Cruise == 'external' and external(extCruise,'cruise')))
            if now >= nextSlow then
                nextSlow = now + 400
                local kind = H.data.kind
                if kind == 'boat' or kind == 'plane' or kind == 'heli' then
                    H.set('heading', math.floor(360 - GetEntityHeading(v) + 0.5) % 360)
                end
                if kind == 'plane' or kind == 'heli' then
                    H.set('altitude', math.floor(GetEntityHeightAboveGround(v) + 0.5))
                    H.set('vertical', math.floor(GetEntityVelocity(v).z * 10 + 0.5) / 10)
                    H.set('landing', DoesVehicleHaveLandingGear(v) and GetLandingGearState(v) or -1)
                end
                if kind == 'bike' then H.set('effort', H.percent(GetPlayerSprintStaminaRemaining(PlayerId()))) end
                local _, low, high = GetVehicleLightsState(v)
                H.set('lights', lit(high) and 2 or (lit(low) and 1 or 0))
                local health = GetVehicleEngineHealth(v)
                H.set('engine', not running or health < 400.0)
                H.set('condition', H.percent(health/10))
                local percent = H.data.electric and tonumber(dashboard.charge) and H.percent(tonumber(dashboard.charge)) or fuel(v)
                if H.data.focus and not H.data.electric then
                    local capacity = GetVehicleHandlingFloat(v, 'CHandlingData', 'fPetrolTankVolume')
                    H.set('liters', capacity > 0 and math.floor(capacity * percent / 100 + 0.5) or -1)
                else H.set('liters', -1) end
                H.set('fuel', percent)
            end
            H.flush()
        elseif v == 0 then
            H.flush()
        end
        Wait(v ~= 0 and (H.performance and 125 or Config.Interval.vehicle) or 240)
    end
end)

AddEventHandler('onClientResourceStop', function(r)
    if r == GetCurrentResourceName() then release() end
end)
