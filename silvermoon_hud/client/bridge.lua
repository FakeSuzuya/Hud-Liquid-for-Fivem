Silver = { data = {}, ready = false, editing = false, paused = true }
local H = Silver
local pending = {}
function H.set(key, value)
    if value == nil or H.data[key] == value then return end
    H.data[key], pending[key] = value, value
end

function H.flush(full)
    if not H.ready then return end
    if full or next(pending) then
        SendNUIMessage({action = 'data', values = full and H.data or pending})
        pending = {}
    end
end

function H.percent(v)
    return math.max(0, math.min(100, math.floor(v + 0.5)))
end

local loggedOut = false
local function needs(food, water)
    if loggedOut then return end
    if tonumber(food) then H.set('hunger', H.percent(tonumber(food))) end
    if tonumber(water) then H.set('thirst', H.percent(tonumber(water))) end
end
exports('SetNeeds', needs)
exports('ClearNeeds', function()
    H.set('hunger', -1)
    H.set('thirst', -1)
end)

local framework, qb
local function active(resource) return GetResourceState(resource) == 'started' end
local function choose()
    if Config.Framework ~= 'auto' then return Config.Framework end
    if active('qbx_core') then return 'qbox' end
    if active('qb-core') then return 'qbcore' end
    if active('es_extended') then return 'esx' end
    return 'standalone'
end

local function metadata(data)
    local m = type(data) == 'table' and data.metadata
    if type(m) == 'table' then needs(m.hunger, m.thirst) end
end

local function status(s, name)
    if loggedOut or type(s) ~= 'table' then return end
    name = s.name or name
    local n = tonumber(s.percent) or (tonumber(s.val) and tonumber(s.val) * 100 / Config.EsxStatusMax)
    if name == 'hunger' or name == 'thirst' then
        if tonumber(n) then H.set(name, H.percent(tonumber(n))) end
    end
end
AddEventHandler('esx_status:onTick', function(list)
    if framework ~= 'esx' or type(list) ~= 'table' then return end
    for name, s in pairs(list) do status(s, name) end
end)

RegisterNetEvent('QBCore:Player:SetPlayerData', function(data)
    if framework == 'qbcore' or framework == 'qbox' then metadata(data) end
end)
RegisterNetEvent('hud:client:UpdateNeeds', function(hunger, thirst)
    if framework == 'qbcore' or framework == 'qbox' then needs(hunger, thirst) end
end)
local function resetNeeds()
    H.set('hunger', -1)
    H.set('thirst', -1)
end
local function unload()
    loggedOut = true
    resetNeeds()
end
RegisterNetEvent('esx:onPlayerLogout', unload)
RegisterNetEvent('QBCore:Client:OnPlayerUnload', unload)

local function readQb()
    local ok, data = pcall(function()
        qb = qb or exports['qb-core']:GetCoreObject()
        return qb.Functions.GetPlayerData()
    end)
    if ok then metadata(data) else qb = nil end
end

local function connect()
    framework, qb = choose(), nil
    if framework == 'qbcore' and active('qb-core') then
        readQb()
    elseif framework == 'qbox' and active('qbx_core') then
        local ok, data = pcall(function() return exports.qbx_core:GetPlayerData() end)
        if ok then metadata(data) end
        needs(LocalPlayer.state.hunger, LocalPlayer.state.thirst)
    elseif framework == 'esx' and active('esx_status') then
        for _, name in ipairs({'hunger','thirst'}) do
            TriggerEvent('esx_status:getStatus', name, function(s) status(s, name) end)
        end
    end
end

local function playerLoaded()
    loggedOut = false
    connect()
end
RegisterNetEvent('esx:playerLoaded', playerLoaded)
RegisterNetEvent('QBCore:Client:OnPlayerLoaded', playerLoaded)

local watched = {['qb-core']=true, qbx_core=true, es_extended=true, esx_status=true}
AddEventHandler('onClientResourceStart', function(r)
    if watched[r] then SetTimeout(500, connect) end
end)
AddEventHandler('onClientResourceStop', function(r)
    if watched[r] then resetNeeds() SetTimeout(500, connect) end
end)
CreateThread(function()
    resetNeeds()
    connect()
    while true do
        if framework == 'standalone' or framework == 'qbox' then
            needs(LocalPlayer.state.hunger, LocalPlayer.state.thirst)
        elseif not loggedOut and framework == 'qbcore' and active('qb-core')
            and (H.data.hunger == -1 or H.data.thirst == -1) then
            readQb()
        end
        Wait(2500)
    end
end)

local mode = 2
AddEventHandler('pma-voice:setTalkingMode', function(n)
    mode = tonumber(n) or mode
    SetTimeout(50, function()
        H.voiceRange()
        H.flush()
        if H.showDome then H.showDome(H.data.meters) end
    end)
end)
function H.voiceRange()
    local p = LocalPlayer.state.proximity
    if H.voiceAdapter and H.voiceAdapter.distance then p=H.voiceAdapter end
    if type(p) == 'table' then mode = tonumber(p.index) or mode end
    local distance = type(p) == 'table' and tonumber(p.distance) or MumbleGetTalkerProximity()
    H.set('meters', distance and distance > 0 and distance < 1000 and math.floor(distance*10+0.5)/10 or -1)
    H.set('range', math.max(1, math.min(3, math.ceil(mode * 3 / Config.VoiceModes))))
end
