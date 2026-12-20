local H, cfg = Silver, Config.Radar
local original, maskNames = {}, {'radarmasksm','radarmasklg','radarmask1g'}
local dict = 'platform:/textures/graphics'
local layout, movie, visible, zoom, installed
local wasVisible, previousBig, refreshing
local refreshDue
local originalLayout, replaced = false, false

local function restoreGeometry()
    SetMinimapComponentPosition('minimap', 'L', 'B', -0.0045, -0.002, 0.150, 0.188888)
    SetMinimapComponentPosition('minimap_mask', 'L', 'B', 0.020, 0.032, 0.111, 0.159)
    SetMinimapComponentPosition('minimap_blur', 'L', 'B', -0.03, 0.022, 0.266, 0.237)
end

local function mask(enable)
    if replaced == enable then return end
    for _, name in ipairs(maskNames) do
        if enable then AddReplaceTexture(dict, name, 'silvermoon_mask', 'rounded')
        else RemoveReplaceTexture(dict, name) end
    end
    replaced = enable
end

local function bars(mode)
    if movie and HasScaleformMovieLoaded(movie) then
        BeginScaleformMovieMethod(movie, 'SETUP_HEALTH_ARMOUR')
        ScaleformMovieMethodAddParamInt(mode)
        EndScaleformMovieMethod()
    end
end

-- Le fond GTA a des marges transparentes asymétriques. Seule sa zone utile
-- doit coïncider avec la carte. Coordonnées L/B ancrées en bas à gauche.
local trim = { gauche=0, droite=0, haut=0, bas=0 }
local fitKey
local function readFit()
    local key = 'sm:radarFit:1:' .. (GetCurrentServerEndpoint() or 'local') .. ':' .. (H.data.screen or 'default')
    if key == fitKey then return end
    fitKey = key
    local saved = GetResourceKvpString(key) or ''
    for edge in pairs(trim) do
        local n = tonumber(saved:match(edge .. '=([%-0-9]+)'))
        trim[edge] = n and math.abs(n) <= 25 and n or 0
    end
end

local function backdrop(x,y,w,h)
    local inset = cfg.BackdropInsets or {}
    local function margin(name)
        return math.max(0, math.min(0.45, tonumber(inset[name]) or 0))
    end
    local left, right = margin('left'), margin('right')
    local top, bottom = margin('top'), margin('bottom')
    local width = w * (1 + (trim.gauche + trim.droite) / 100) / (1 - left - right)
    local height = h * (1 + (trim.haut + trim.bas) / 100) / (1 - top - bottom)
    return x - w * trim.gauche / 100 - left * width,
           y + h * trim.bas / 100 + bottom * height, width, height
end

local function position()
    if not installed or not layout then return end
    if originalLayout then restoreGeometry() return end
    -- Inverse de la transformation L/B de frontend.xml. GTA peut ajouter des marges en 21:9.
    SetScriptGfxAlign(76, 66)
    local x0, y0 = GetScriptGfxPosition(0.0, 0.0)
    local x1, y1 = GetScriptGfxPosition(1.0, -1.0)
    ResetScriptGfxAlign()
    local sx, sy = x1 - x0, y0 - y1
    if sx <= 0 or sy <= 0 then return end
    local c = cfg.Calibration
    local w, h = layout.w / sx, layout.h / sy
    local x = (layout.x - x0) / sx + c.x * w
    local y = (layout.bottom - y0) / sy + c.y * h
    w, h = w * c.width, h * c.height
    SetMinimapComponentPosition('minimap', 'L', 'B', x, y, w, h)
    SetMinimapComponentPosition('minimap_mask', 'L', 'B', x, y, w, h)
    readFit()
    local bx, by, bw, bh = backdrop(x, y, w, h)
    SetMinimapComponentPosition('minimap_blur', 'L', 'B', bx, by, bw, bh)
end

function H.radarVisibility()
    if not installed or not layout then return end
    if layout.moving and not H.editing then
        layout.moving=false
        refreshDue=GetGameTimer()
    end
    local show = layout.show and (originalLayout or not layout.moving) and not H.data.photo and not H.paused and not H.data.covered
    if show ~= visible then
        visible = show
        DisplayRadar(show)
        zoom = nil
    end
end

RegisterNUICallback('radar', function(data, cb)
    if type(data) == 'table' and type(data.x) == 'number' and type(data.bottom) == 'number'
        and type(data.w) == 'number' and type(data.h) == 'number' and type(data.show) == 'boolean'
        and data.x >= -0.001 and data.w > 0 and data.x + data.w <= 1.001
        and data.bottom <= 1.001 and data.h > 0 and data.bottom - data.h >= -0.001 then
        local moving = data.moving == true and H.editing
        local changed = not layout or layout.x ~= data.x or layout.bottom ~= data.bottom
            or layout.w ~= data.w or layout.h ~= data.h or layout.safe ~= data.safe
            or layout.screen ~= data.screen
        local released = layout and layout.moving and not moving
        layout = {moving=moving, safe=data.safe, screen=data.screen, x = data.x, bottom = data.bottom, w = data.w, h = data.h, show = data.show,
            compass = data.compass == true}
        H.set('cinema',data.cinema == true)
        H.performance = data.performance == true
        H.reduceMotion = H.performance or data.reduce == true
        H.domeEnabled = data.dome ~= false
        H.guidanceEnabled = data.gps ~= false
        -- Le masque bouge immédiatement, les repères GFx gardent leur ancienne
        -- projection. Pendant le glisser, seul le cadre sert de prévisualisation.
        if installed and not originalLayout and (changed or released) then
            if not moving and not IsBigmapActive() and not H.paused then position() end
            refreshDue = GetGameTimer() + (released and 0 or 100)
        end
        H.radarVisibility()
    end
    cb('ok')
end)

-- GTA compte les angles vers l'ouest. La boussole compte dans le sens horaire.
CreateThread(function()
    while true do
        if visible and layout and layout.compass and not previousBig and not H.paused and not originalLayout then
            local yaw
            if cfg.CompassSource == 'camera' then
                yaw = GetFinalRenderedCamRot(2).z
            else
                local ped = PlayerPedId()
                local vehicle = GetVehiclePedIsIn(ped, false)
                yaw = GetEntityHeading(vehicle ~= 0 and vehicle or ped)
            end
            local bearing = math.floor(-yaw + 0.5) % 360
            if H.data.bearing ~= bearing then
                H.set('bearing', bearing)
                H.flush()
            end
            Wait(H.performance and 100 or math.max(30, cfg.CompassInterval or 60))
        else
            Wait(200)
        end
    end
end)

local currentZoom
local function resetZoom()
    if currentZoom then SetRadarZoom(100) end
    currentZoom,zoom=nil,nil
end
local function updateZoom()
    if originalLayout or not visible then resetZoom() return end
    local base = 100
    if cfg.Zoom and #cfg.ZoomStops>0 then
        local speed,stop=H.data.vehicle and H.data.speed or 0,1
        for i,entry in ipairs(cfg.ZoomStops) do
            if speed>=entry[1] then stop=i end
        end
        if zoom and stop<zoom and speed>cfg.ZoomStops[zoom][1]-4 then stop=zoom end
        zoom=stop
        base=math.min(200,math.max(0,math.floor(cfg.ZoomStops[stop][2])))
    end
    local dist = H.data.junction or 0
    local near = Config.JunctionZoom and H.guidanceEnabled~=false and H.data.vehicle and
        (H.data.route or 0)>0 and dist>0 and dist<160 and H.data.turn~=5 and not H.data.recalculating
    if not near and not cfg.Zoom and not currentZoom then return end
    local target=base
    if near then
        target=math.floor(base*(1-0.25*math.min(1,(160-dist)/135))+0.5)
    end
    if near and not currentZoom then currentZoom=base end
    local value=target
    if currentZoom and (near or not cfg.Zoom) then
        value=currentZoom+math.max(-5,math.min(5,target-currentZoom))
    end
    if currentZoom~=value then SetRadarZoom(value) currentZoom=value end
    if not near and value==100 and not cfg.Zoom then currentZoom=nil end
end

local customReady = false
local function refresh()
    if refreshing or IsBigmapActive() or IsPauseMenuActive() or H.paused then return end
    refreshing = true
    refreshDue = nil
    position()
    SetBigmapActive(true, false)
    Wait(0)
    SetBigmapActive(false, false)
    refreshing = false
    position()
    H.radarVisibility()
end
-- Ajustement facultatif en points de pourcentage du cadre, sans déplacer le GPS.
RegisterCommand('radarfit', function(_, args)
    if not installed or not layout or originalLayout or refreshing then return end
    readFit()
    local edge, step = args[1], tonumber(args[2])
    if edge == 'reset' then
        for k in pairs(trim) do trim[k] = 0 end
    elseif trim[edge] and step and step == math.floor(step) and math.abs(step) <= 25 then
        trim[edge] = math.max(-25, math.min(25, trim[edge] + step))
    else
        print('radarfit gauche|droite|haut|bas +/-1 à 25 ou radarfit reset')
        return
    end
    local value = ('gauche=%d droite=%d haut=%d bas=%d'):format(trim.gauche, trim.droite, trim.haut, trim.bas)
    SetResourceKvp(fitKey, value)
    print('[Silvermoon] Radar (%) ' .. value)
    position()
end, false)

RegisterCommand('radargta', function()
    if not installed or refreshing then return end
    resetZoom()
    refreshDue = GetGameTimer()
    originalLayout = not originalLayout
    H.set('stockRadar',originalLayout)
    H.flush()
    mask(customReady and not originalLayout)
    position()
    CreateThread(refresh)
end,false)

CreateThread(function()
    while not NetworkIsSessionStarted() do Wait(300) end
    wasVisible = not IsRadarHidden()
    -- Ne pas dévoiler la carte GTA avant la première décision du profil.
    if not layout then DisplayRadar(false) visible = false end
    if cfg.CustomMask then
        local txd = CreateRuntimeTxd('silvermoon_mask')
        local tex = CreateRuntimeTextureFromImage(txd, 'rounded', 'html/assets/radarmask.png')
        customReady = tex ~= nil and tex ~= false and tex ~= 0
        mask(customReady)
    end
    SetMinimapClipType(0)
    for _, index in ipairs({142,150,151}) do
        original[index] = {GetHudColour(index)}
        ReplaceHudColourWithRgba(index, table.unpack(cfg.Route))
    end
    installed = true
    if cfg.HideVanillaBars then movie = RequestScaleformMovie('minimap') end
    while not layout or H.paused do Wait(100) end
    refreshDue = GetGameTimer()
    refresh()
    H.radarVisibility()
    while true do
        local big = not refreshing and IsBigmapActive()
        if previousBig ~= big then
            previousBig = big
            H.set('bigmap', big)
            if not big then position() zoom = nil end
        end
        if not big then updateZoom() end
        Wait(200)
    end
end)

-- Les composants "ThisFrame" et la barre Scaleform sont réinitialisés par GTA à chaque image.
CreateThread(function()
    while true do
        -- Le chat Cfx lit INPUT_MP_TEXT_CHAT_ALL à chaque image, même sans carte.
        DisableControlAction(0,245,true)
        if installed and not H.paused then
            -- Un seul recalcul après la dernière modification. Laisser au joueur
            -- la priorité sur la grande carte et reporter si le radar est masqué.
            if refreshDue and visible and not refreshing
                and GetGameTimer() >= refreshDue and not IsBigmapActive() and not IsPauseMenuActive() then
                CreateThread(refresh)
            end
            HideHudComponentThisFrame(6)
            HideHudComponentThisFrame(7)
            HideHudComponentThisFrame(8)
            HideHudComponentThisFrame(9)
            if visible and not previousBig and not originalLayout and cfg.HideVanillaBars then bars(3) end
        end
        Wait(0)
    end
end)

AddEventHandler('onClientResourceStop', function(r)
    if r ~= GetCurrentResourceName() then return end
    if not installed then
        if wasVisible ~= nil then DisplayRadar(wasVisible) end
        return
    end
    if refreshing then SetBigmapActive(false, false) end
    mask(false)
    for index, rgba in pairs(original) do ReplaceHudColourWithRgba(index, table.unpack(rgba)) end
    restoreGeometry()
    if movie then bars(0) SetScaleformMovieAsNoLongerNeeded(movie) end
    resetZoom()
    DisplayRadar(wasVisible)
end)
