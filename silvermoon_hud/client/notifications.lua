local H = Silver
local function notify(message, category)
    if not H.ready or type(message) ~= 'string' or message == '' then return end
    local endAt = utf8.offset(message,121)
    SendNUIMessage({action='notify', message=endAt and message:sub(1,endAt-1) or message,
        category=type(category)=='string' and category or 'info'})
end
exports('Notify', notify)
RegisterNetEvent('silvermoon:notify', notify)

-- Les événements ne servent qu'à l'affichage, sans modification de l'inventaire ni des comptes.
if Config.NotifyEconomy then
    RegisterNetEvent('QBCore:Client:OnMoneyChange', function(account, amount, operation)
        if operation ~= 'add' and operation ~= 'remove' then return end
        if not tonumber(amount) then return end
        notify((operation == 'add' and 'Paiement reçu  + ' or 'Dépense  − ') .. amount .. ' $', 'money')
    end)
    local balances = {}
    local function remember(player)
        balances = {}
        for _, account in pairs(player and player.accounts or {}) do
            if type(account)=='table' and account.name then balances[account.name] = account.money end
        end
    end
    AddEventHandler('esx:playerLoaded', remember)
    AddEventHandler('esx:onPlayerLogout', function() balances = {} end)
    RegisterNetEvent('esx:setAccountMoney', function(account)
        if type(account) ~= 'table' or not account.name or not tonumber(account.money) then return end
        local old = balances[account.name]
        balances[account.name] = account.money
        if old and old ~= account.money then
            local diff = account.money - old
            notify((diff>0 and 'Paiement reçu  + ' or 'Dépense  − ') .. math.abs(diff) .. ' $', 'money')
        end
    end)
end

if Config.NotifyInventory then
    local function itemBox(item, operation, count)
        if type(item) ~= 'table' or (operation ~= 'add' and operation ~= 'remove') then return end
        notify((operation=='add' and 'Ajout · ' or 'Retrait · ') .. (item.label or item.name or 'Objet')
            .. ' × ' .. (tonumber(count) or 1), 'item')
    end
    RegisterNetEvent('inventory:client:ItemBox', itemBox)
    RegisterNetEvent('qb-inventory:client:ItemBox', itemBox)
    local counts = {}
    local function inventory(player)
        counts = {}
        for _, item in pairs(player and player.inventory or {}) do
            if type(item)=='table' and item.name then counts[item.name] = item.count end
        end
    end
    AddEventHandler('esx:playerLoaded', inventory)
    AddEventHandler('esx:onPlayerLogout', function() counts = {} end)
    local function changed(name,count)
        if type(name)~='string' or not tonumber(count) then return end
        local old = counts[name]
        counts[name] = tonumber(count)
        if old and old ~= counts[name] then
            local diff = counts[name] - old
            notify((diff>0 and 'Ajout · ' or 'Retrait · ') .. name .. ' × ' .. math.abs(diff), 'item')
        end
    end
    RegisterNetEvent('esx:addInventoryItem', changed)
    RegisterNetEvent('esx:removeInventoryItem', changed)
end
