-- Un seul petit enregistrement par licence. Aucune télémétrie de jeu côté serveur.
local last, queued = {}, {}
local function keyFor(src)
    local id = GetPlayerIdentifierByType(src, 'license') or GetPlayerIdentifierByType(src, 'fivem')
    if id then return 'layout:v1:' .. id end
end

local function number(v, lo, hi)
    return type(v) == 'number' and v >= lo and v <= hi
end

local function validLayout(p)
    if type(p) ~= 'table' or type(p.modules) ~= 'table'
        or type(p.flags) ~= 'table' or type(p.cinema) ~= 'boolean' or type(p.minimal) ~= 'boolean'
        or (p.unit ~= 'km/h' and p.unit ~= 'mph') then return false end
    for _, key in ipairs({'dynamic','smart','streamer','reduce','contrast','performance','snap','avoid'}) do
        if p[key] ~= nil and type(p[key]) ~= 'boolean' then return false end
    end
    if p.medical~=nil then
        local m=p.medical
        if type(m)~='table' or not number(m.blur,0,100) or not number(m.volume,0,100)
            or not number(m.size,85,110) or not number(m.glass,40,100) or type(m.location)~='boolean' then return false end
    end
    if p.comms~=nil then
        local c=p.comms
        if type(c)~='table' or (c.voiceMode~='mini' and c.voiceMode~='dynamic' and c.voiceMode~='full')
            or type(c.voiceColor)~='string' or not c.voiceColor:match('^#%x%x%x%x%x%x$')
            or not number(c.voiceLight,0,100) or not number(c.voiceDelay,0,1200)
            or (c.clockSource~='rp' and c.clockSource~='local') or (c.clockFormat~='12' and c.clockFormat~='24') then return false end
    end
    if p.dial~=nil then
        local t=p.dial
        if type(t)~='table' or (t.variantDial~='standard' and t.variantDial~='minimal' and t.variantDial~='sport')
            or type(t.dialColor)~='string' or not t.dialColor:match('^#%x%x%x%x%x%x$')
            or not number(t.shine,0,100) or not number(t.motion,0,100) or not number(t.dialWidth,3,5)
            or not number(t.tolerance,0,10) or type(t.park)~='boolean' or type(t.beltSound)~='boolean' then return false end
    end
    if p.font~=nil and not number(p.font,90,120) then return false end
    if p.duration~=nil and not number(p.duration,2,8) then return false end
    if p.preset~=nil and p.preset~='balanced' and p.preset~='immersive' and p.preset~='full' then return false end
    if p.rules~=nil then
        if type(p.rules)~='table' then return false end
        local allowed={wide=true,hd=true,qhd=true,uhd=true,foot=true,car=true,moto=true,boat=true,bike=true,plane=true,heli=true}
        for name,value in pairs(p.rules) do
            if not allowed[name] or not number(value,0,2) or value%1~=0 then return false end
        end
    end
    if p.commandWidth~=nil and not number(p.commandWidth,240,520) then return false end
    local names={'radar','vitals','vehicle','info'}
    if p.modules.commands~=nil then names[#names+1]='commands' end
    for _, name in ipairs(names) do
        local m = p.modules[name]
        if type(m) ~= 'table' or not number(m.scale,60,150) or not number(m.alpha,20,100)
            or (m.locked ~= nil and type(m.locked) ~= 'boolean')
            or (m.x ~= nil and not number(m.x,0,1))
            or (m.y ~= nil and not number(m.y,0,1)) then return false end
    end
    for _, v in pairs(p.flags) do
        if type(v) ~= 'boolean' then return false end
    end
    return true
end

local function valid(raw)
    if type(raw) ~= 'string' or #raw > 8192 or raw:sub(1,1) ~= '{' then return false end
    local ok, p, pos = pcall(json.decode, raw)
    if not ok or not validLayout(p) then return false end
    if type(pos) == 'number' and raw:sub(pos):find('%S') then return false end
    if p.active == nil and p.slots == nil then return true end
    if not number(p.active,0,2) or p.active % 1 ~= 0 or type(p.slots) ~= 'table' then return false end
    for id, slot in pairs(p.slots) do
        if not tostring(id):match('^[012]$') or not validLayout(slot) then return false end
    end
    return true
end

local function flush(src)
    local item = queued[src]
    if not item then return end
    queued[src] = nil
    SetResourceKvp(item.key, item.raw)
end

RegisterNetEvent('silvermoon:layout:load', function()
    local src = source
    local now = GetGameTimer()
    if last[src] and now >= last[src] and now - last[src] < 500 then return end
    last[src] = now
    local key = keyFor(src)
    local raw = key and (queued[src] and queued[src].raw or GetResourceKvpString(key)) or ''
    TriggerClientEvent('silvermoon:layout:receive', src, key and (valid(raw) and raw or '') or false)
end)

RegisterNetEvent('silvermoon:layout:save', function(raw)
    local src = source
    if not valid(raw) then return end
    if queued[src] then queued[src].raw = raw return end
    local key = keyFor(src)
    if not key then return end
    -- Une écriture par fenêtre de 500 ms. Toujours garder la dernière modification.
    local item = {key = key, raw = raw}
    queued[src] = item
    SetTimeout(500, function()
        if queued[src] == item then flush(src) end
    end)
end)

AddEventHandler('playerDropped', function()
    flush(source)
    last[source] = nil
end)
AddEventHandler('onResourceStop', function(name)
    if name ~= GetCurrentResourceName() then return end
    for src in pairs(queued) do flush(src) end
end)

-- Instantané demandé exclusivement à la pression de la touche.
local statsRequests={}
RegisterNetEvent('silvermoon:voice:stats',function()
    local src,now=source,GetGameTimer()
    if statsRequests[src] and now-statsRequests[src]<900 then return end
    statsRequests[src]=now
    TriggerClientEvent('silvermoon:voice:statsResult',src,#GetPlayers(),GetConvarInt('sv_maxclients',0),GetPlayerPing(src))
end)
AddEventHandler('playerDropped',function() statsRequests[source]=nil end)
