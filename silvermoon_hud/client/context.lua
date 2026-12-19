local H = Silver
-- Chaque ressource peut relâcher son propre verrou, sans fermer les autres.
local owners = {phone={},inventory={},medical={}}
exports('SetContext', function(name, enabled)
    local group = owners[name]
    if not group or type(enabled) ~= 'boolean' then return false end
    group[GetInvokingResource() or GetCurrentResourceName()] = enabled or nil
    return true
end)
AddEventHandler('onClientResourceStop',function(resource)
    for _, group in pairs(owners) do group[resource]=nil end
end)

local function open(name,state)
    if next(owners[name]) then return true end
    for _,key in ipairs(Config.ContextKeys[name] or {}) do
        if state[key]==true then return true end
    end
    return false
end

local combatUntil, previous, stoppedAt = 0, nil, nil
function H.context(ped,player,hp,armor)
    local now,state = GetGameTimer(),LocalPlayer.state
    local medical = IsEntityDead(ped) or open('medical',state)
    if H.medicalTick then H.medicalTick(medical,ped) end
    medical = medical or H.coma==true
    local covered = medical or open('inventory',state)
    local phone = open('phone',state)
    if medical or not previous or previous.ped~=ped then
        combatUntil=0
    elseif hp<previous.hp or armor<previous.armor or IsPlayerFreeAiming(player)
        or IsPedShooting(ped) or IsPedInMeleeCombat(ped) then
        combatUntil=now+Config.CombatHoldMs
    end
    previous={ped=ped,hp=hp,armor=armor}
    H.set('combat',not medical and combatUntil>now)
    H.set('covered',covered)
    H.set('phone',phone)
    if covered or phone then H.set('focus',false) end
    if not H.data.vehicle or (H.data.kind~='car' and H.data.kind~='moto') or (H.data.speed or 0)>=1 then
        stoppedAt=nil
    elseif not stoppedAt then stoppedAt=now end
    H.set('stopped',stoppedAt~=nil and now-stoppedAt>=Config.StopDelayMs)
    H.radarVisibility()
end
