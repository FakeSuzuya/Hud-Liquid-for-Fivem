-- La liste n'accorde aucun droit d'exécution. Le moteur appelle la commande d'origine.
local requested = {}
local function visible(player, name, resource)
    if Config.CommandBar.Public[name] or Config.CommandBar.PublicResources[resource] then return true end
    -- Pour une commande métier privée, brancher ici la vérification du framework.
    return IsPlayerAceAllowed(player, 'silvermoon.bar.' .. name)
end

RegisterNetEvent('silvermoon:commands:list', function(sequence)
    local player, now = source, GetGameTimer()
    if type(sequence) ~= 'number' or player <= 0 then return end
    if requested[player] and now - requested[player] < 120 then return end
    requested[player] = now
    local names = {}
    for _, cmd in ipairs(GetRegisteredCommands()) do
        local name = cmd.name:lower()
        if cmd.resource and cmd.resource ~= '' and SilverBarName(name)
            and visible(player,name,cmd.resource) and IsPlayerAceAllowed(player,'command.'..name) then
            names[name] = true
        end
    end
    TriggerClientEvent('silvermoon:commands:available', player, sequence, names)
end)
AddEventHandler('playerDropped', function() requested[source] = nil end)
