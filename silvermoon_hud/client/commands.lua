local H, C = Silver, Config.CommandBar
local opened, sequence, server, allowed = false, 0, {}, {}
local descriptions, removed = {}, {}
local function blocked()
    return not H.ready or H.editing or H.paused or H.coma or H.data.covered or H.data.phone
        or IsPauseMenuActive() or IsScreenFadedOut() or IsEntityDead(PlayerPedId()) or IsPlayerSwitchInProgress()
end

local function refresh()
    if not opened then return end
    local items = {}
    allowed = {}
    local function include(name)
        if allowed[name] or not SilverBarName(name) then return end
        allowed[name] = true
        if not removed[name] then
            items[#items+1] = {name=name, help=descriptions[name] or C.Public[name] or ''}
        end
    end
    for name in pairs(server) do include(name) end
    for _,cmd in ipairs(GetRegisteredCommands()) do
        local name = cmd.name:lower()
        if cmd.resource and cmd.resource ~= '' and (C.Public[name] or C.PublicResources[cmd.resource]) and IsAceAllowed('command.'..name) then include(name) end
    end
    SendNUIMessage({action='commandsList',items=items})
end
local function suggestion(name,help)
    if type(name) ~= 'string' then return end
    name = name:lower():gsub('^/','')
    if not SilverBarName(name) then return end
    if type(help)=='string' and help:find('%S') and #help <= 500 then
        descriptions[name],removed[name] = help,nil
    elseif help == '' and GetInvokingResource() ~= 'chat' then
        removed[name] = nil
    end
end
RegisterNetEvent('chat:addSuggestion',function(name,help) suggestion(name,help or '') refresh() end)
RegisterNetEvent('chat:addSuggestions',function(rows)
    if type(rows)~='table' then return end
    for _,row in ipairs(rows) do
        if type(row)=='table' then suggestion(row.name,row.help) end
    end
    refresh()
end)
RegisterNetEvent('chat:removeSuggestion',function(name)
    if type(name) ~= 'string' then return end
    name=name:lower():gsub('^/','')
    descriptions[name],removed[name]=nil,true
    refresh()
end)
RegisterNetEvent('silvermoon:commands:available',function(ticket,names)
    if source~=65535 or ticket~=sequence or type(names)~='table' then return end
    server=names
    refresh()
end)

local function close()
    if not opened then return end
    opened=false
    H.nuiFocus(false,false)
    SendNUIMessage({action='commandsClose'})
end
function H.checkCommands()
    if opened and (blocked() or not IsNuiFocused()) then close() end
end

RegisterCommand('sm_commands',function()
    if opened or blocked() or IsNuiFocused() then return end
    opened=true
    -- Revalider les accès privés avant chaque affichage.
    for name in pairs(server) do
        if not C.Public[name] then server[name]=nil end
    end
    sequence=sequence+1
    H.nuiFocus(true,false)
    SendNUIMessage({action='commandsOpen'})
    refresh()
    TriggerServerEvent('silvermoon:commands:list',sequence)
end,false)
RegisterKeyMapping('sm_commands','Silvermoon • Barre de commandes','keyboard',C.Key)

RegisterNUICallback('commandsSubmit',function(payload,cb)
    if not opened then cb({ok=false}) return end
    local line=type(payload)=='table' and payload.line
    local interrupted=blocked()
    close()
    if interrupted or type(line)~='string' or line=='' or line=='/' then cb({ok=false}) return end
    local name=line:match('^/([%w_%-]+) ') or line:match('^/([%w_%-]+)$')
    name=name and name:lower()
    if not name or not allowed[name] or not SilverBarName(name) or #line>1024
        or line:find('[%c;]') or not utf8.len(line) then
        cb({ok=false})
        TriggerEvent('silvermoon:notify','Commande indisponible ou saisie invalide.')
        return
    end
    cb({ok=true})
    ExecuteCommand(name..line:sub(#name+2))
end)

local function reset()
    close()
    server,allowed={},{}
    sequence=sequence+1
    SendNUIMessage({action='commandsReset'})
end
AddEventHandler('onClientResourceStop',function(resource)
    if resource==GetCurrentResourceName() then reset()
    else server={} refresh() end
end)
AddEventHandler('onClientResourceStart',function()
    if opened then refresh() end
end)
-- Précharger après le démarrage pour les saisies très rapides et les collages.
SetTimeout(1500,function()
    if not opened then TriggerServerEvent('silvermoon:commands:list',sequence) end
end)
AddEventHandler('esx:onPlayerLogout',reset)
AddEventHandler('QBCore:Client:OnPlayerUnload',reset)
AddEventHandler('onClientMapStop',reset)
