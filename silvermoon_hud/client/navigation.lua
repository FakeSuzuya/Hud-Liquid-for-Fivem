local H = Silver
local average, destination, override = nil, nil, nil
local roads = {car=true, moto=true, bike=true}

exports('SetSpeedLimit', function(kmh)
    override = tonumber(kmh)
end)

local missingSince
local function route()
    if not Config.Navigation or not IsWaypointActive() then return false end
    local blip = GetFirstBlipInfoId(GetWaypointBlipEnumId())
    if not DoesBlipExist(blip) then return false end

    local target = GetBlipCoords(blip)
    if not destination or destination.x ~= target.x or destination.y ~= target.y then
        destination, average, missingSince = target, nil, nil
        local street = GetStreetNameAtCoord(target.x,target.y,target.z)
        local label = street and street~=0 and GetStreetNameFromHashKey(street) or ''
        H.set('gpsDest',label and label~='NULL' and label or '')
    end
    local pos=GetEntityCoords(PlayerPedId(),false)
    if (pos.x-target.x)^2+(pos.y-target.y)^2<=Config.ArrivalMeters^2 then return false end
    -- Le drapeau de disponibilité et la longueur ne sont pas synchrones.
    local remaining=GetGpsBlipRouteLength() or 0
    H.set('gpsDirect',remaining>0 and remaining<=200000 and 0 or
        math.floor(math.sqrt((pos.x-target.x)^2+(pos.y-target.y)^2)+0.5))
    if remaining<=0 or remaining>200000 then
        missingSince=missingSince or GetGameTimer()
        H.set('route',0)
        H.set('junction',0)
        H.set('eta',0)
        H.set('turn',0)
        H.set('recalculating',GetGameTimer()-missingSince<2000)
        return true
    end
    missingSince=nil
    if remaining<=Config.ArrivalMeters then return false end
    local speed = H.data.vehicle and H.data.speed or 0
    local road = H.data.vehicle and roads[H.data.kind]
    local direction, distance = 0, 0
    if road then
        local _, turn, _, junction = GenerateDirectionsToCoord(target.x, target.y, target.z, false)
        -- Une consigne absente ne rend pas le tracé inutilisable.
        if turn and turn >= 3 and turn <= 7 and junction and junction > 0 then
            local meters = junction * Config.JunctionScale
            if meters <= remaining + 10 then
                direction, distance = turn, math.max(1, math.floor(meters + 0.5))
            end
        end
        average = average or (H.data.kind == 'bike' and 16 or 45)
        if speed > 4 then average = average * 0.93 + speed * 0.07 end
    else average = nil end
    H.set('recalculating',false)
    H.set('route', math.floor(remaining))
    H.set('turn', direction)
    H.set('junction', distance)
    H.set('eta', average and math.max(1,math.ceil(remaining * 0.06 / average)) or 0)
    return true
end

CreateThread(function()
    while true do
        local navigating = not H.paused and route()
        if not navigating then
            H.set('gpsDirect',0)
            H.set('gpsDest','')
            H.set('route', 0)
            H.set('recalculating',false)
            H.set('turn',0)
            H.set('junction',0)
            H.set('eta',0)
            average, destination, missingSince = nil, nil, nil
        end
        local limit = H.data.vehicle and roads[H.data.kind] and
            (override or tonumber(LocalPlayer.state.speedLimit) or Config.SpeedLimits[H.data.street or ''])
        limit = tonumber(limit)
        H.set('limit', limit and limit > 0 and math.floor(limit) or 0)
        H.flush()
        Wait(navigating and 400 or 850)
    end
end)
