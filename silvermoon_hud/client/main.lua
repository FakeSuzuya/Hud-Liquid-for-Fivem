local H = Silver
local profile, loaded, deferred, requested = '', false, false, false
local pendingProfile = true
local function cacheKey()
    return 'sm:v1:' .. (GetCurrentServerEndpoint() or 'local')
end

RegisterCommand('sm_photo',function()
    if H.paused or H.editing or H.data.covered or H.data.phone then return end
    H.set('photo',not H.data.photo)
    H.set('focus',false)
    H.radarVisibility()
    H.flush()
end,false)
RegisterKeyMapping('sm_photo','Silvermoon • Mode photo','keyboard',Config.PhotoKey)

local function focus(on)
    on = on and not H.paused and not H.editing
    if on and (H.data.photo or H.data.covered or H.data.phone) then return end
    if on then
        H.set('date', string.format('%02d/%02d/%04d', GetClockDayOfMonth(), GetClockMonth()+1, GetClockYear()))
        H.voiceRange()
        if H.focusFuel then H.focusFuel() end
    end
    H.set('focus', on)
    H.flush()
end
RegisterCommand('+sm_focus', function() focus(true) end, false)
RegisterCommand('-sm_focus', function() focus(false) end, false)
RegisterKeyMapping('+sm_focus', 'Silvermoon • Détails du HUD', 'keyboard', Config.FocusKey)

local lastBeltSound = -10000
RegisterNUICallback('beltTone',function(_,cb)
    local now = GetGameTimer()
    if now-lastBeltSound >= 10000 and H.data.vehicle and H.data.canBelt and not H.data.belt
        and (H.data.speed or 0)>=5 and not H.paused and not H.editing then
        lastBeltSound=now
        PlaySoundFrontend(-1,'NAV_UP_DOWN','HUD_FRONTEND_DEFAULT_SOUNDSET',true)
    end
    cb({})
end)

local function settings()
    SendNUIMessage({
        action = 'init', raw = profile, pendingProfile = pendingProfile,
        smartNeeds = Config.SmartNeeds, warning = Config.Warning, recovery = Config.RecoveryMs, unit = Config.SpeedUnit, blur = Config.GlassBlur, critical = Config.Critical,
        tint = Config.Radar.Tint, editing = H.editing
    })
    H.flush(true)
end
RegisterNetEvent('silvermoon:layout:receive', function(raw)
    if loaded or (raw ~= false and type(raw) ~= 'string') then return end
    loaded = true
    -- Sans identifiant côté serveur uniquement, repli sur le cache local.
    profile = raw or GetResourceKvpString(cacheKey()) or ''
    -- Une réponse vide est un profil neuf. Elle remplace aussi un cache ancien.
    pendingProfile = false
    if raw ~= false then SetResourceKvp(cacheKey(), profile) end
    deferred = H.editing
    if H.ready and not deferred then settings() end
end)
RegisterNUICallback('ready', function(_, cb)
    cb('ok')
    H.ready = true
    if H.syncDeath then H.syncDeath() end
    if not loaded then profile=GetResourceKvpString(cacheKey()) or '' end
    settings()
    if requested or loaded then return end
    requested = true
    CreateThread(function()
        while not NetworkIsSessionStarted() do Wait(300) end
        for attempt = 1, 3 do
            if loaded then return end
            TriggerServerEvent('silvermoon:layout:load')
            Wait(1500 * attempt)
        end
        if not loaded then
            profile = GetResourceKvpString(cacheKey()) or ''
            pendingProfile = profile == ''
            deferred = H.editing
            if not deferred then settings() end
        end
    end)
end)

function H.nuiFocus(active, cursor)
    SetNuiFocus(active, cursor)
end

local function edit(open)
    H.editing = open
    if open then
        H.set('photo',false)
        H.radarVisibility()
        focus(false)
    end
    H.nuiFocus(open, open)
    SendNUIMessage({action = 'edit', open = open})
    if not open and deferred then
        deferred = false
        settings()
    end
end
local function toggleEditor()
    if H.ready and not H.paused and not H.data.covered and not H.data.phone and (H.editing or not IsNuiFocused()) then edit(not H.editing) end
end
RegisterCommand(Config.Command,toggleEditor,false)
if Config.Command~='hudc' then RegisterCommand('hudc',toggleEditor,false) end
RegisterNUICallback('close', function(data, cb)
    if not H.editing then cb('ok') return end
    if type(data) == 'table' and type(data.raw) == 'string' and #data.raw > 0 and #data.raw <= 8192 then
        local notifyReady = pendingProfile or deferred
        loaded, profile, deferred = true, data.raw, false
        if notifyReady then
            pendingProfile = false
            SendNUIMessage({action = 'profileReady'})
        end
        SetResourceKvp(cacheKey(), profile)
        TriggerServerEvent('silvermoon:layout:save', profile)
    end
    edit(false)
    cb('ok')
end)
AddEventHandler('onClientResourceStop', function(r)
    if r == GetCurrentResourceName() and H.editing then H.nuiFocus(false, false) end
end)

CreateThread(function()
    while true do
        local paused = not NetworkIsPlayerActive(PlayerId()) or IsPauseMenuActive()
            or IsScreenFadedOut() or IsPlayerSwitchInProgress() or IsCutsceneActive()
        H.paused = paused
        if H.checkCommands then H.checkCommands() end
        H.set('paused', paused)
        if paused then H.set('focus', false) end
        if paused or H.data.covered or H.data.phone or H.editing then H.set('voiceHeld',false) end
        if (paused or H.data.covered or H.data.phone) and H.editing then edit(false) end
        H.radarVisibility()
        if not paused then
            H.communications()
        end
        H.flush()
        Wait(paused and 200 or Config.Interval.voice)
    end
end)

CreateThread(function()
    while true do
        if not H.paused then
            local ped, player = PlayerPedId(), PlayerId()
            local base = Config.HealthBase
            local hp = (GetEntityHealth(ped) - base) * 100 / math.max(1, GetEntityMaxHealth(ped) - base)
            H.set('health', IsEntityDead(ped) and 0 or H.percent(hp))
            H.set('armor', H.percent(GetPedArmour(ped) * 100 / math.max(1, GetPlayerMaxArmour(player))))
            H.context(ped,player,H.data.health,H.data.armor)
            local underwater = IsPedSwimmingUnderWater(ped)
            H.set('oxygen', underwater and H.percent(GetPlayerUnderwaterTimeRemaining(player)
                * 100 / Config.BreathSeconds) or -1)
            H.flush()
        end
        Wait(H.performance and 300 or Config.Interval.character)
    end
end)

CreateThread(function()
    local lastStreet, lastZone
    while true do
        if not H.paused then
            local p = GetEntityCoords(PlayerPedId(), false)
            local street = GetStreetNameAtCoord(p.x, p.y, p.z)
            local zone = GetNameOfZone(p.x, p.y, p.z)
            if street ~= lastStreet or zone ~= lastZone then
                lastStreet, lastZone = street, zone
                local label = GetLabelText(zone)
                H.set('zone', label and label ~= 'NULL' and label or zone)
                local text = street ~= 0 and GetStreetNameFromHashKey(street) or ''
                if not text or text == '' then text = GetLabelText(zone) end
                H.set('street', text and text ~= 'NULL' and text or '')
            end
            H.voiceClock()
            H.voiceRange()
            H.flush()
        end
        Wait(H.performance and 1000 or Config.Interval.street)
    end
end)

CreateThread(function()
    while true do
        local width, height = GetActiveScreenResolution()
        H.set('safe', GetSafeZoneSize())
        H.set('screen', width .. 'x' .. height)
        H.flush()
        Wait(Config.Interval.display)
    end
end)
