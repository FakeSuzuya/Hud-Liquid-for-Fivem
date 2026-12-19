local C = Config.DeathScreen
if not C.Enabled then return end
local cases, last, grace = {}, {}, {}
local function key(s)
    local id = GetPlayerIdentifierByType(s,'license') or GetPlayerIdentifierByType(s,'fivem')
    if id and id~='' then return 'medical:v1:'..id end
end
local function persist(c)
    if not c.key then return end -- session LAN sans identifiant persistant
    SetResourceKvp(c.key,json.encode({id=c.id,start=c.start,alert=c.alert,noLoss=c.noLoss,alertStage=c.alertStage,protectedUntil=c.protectedUntil,external=c.external}))
end
local function sync(s,c)
    TriggerClientEvent('sm:medical:state',s,c.id,c.stage,os.time()-c.start,
        c.noLoss==true,c.care==true,c.external==true)
end
local function clear(s,c,mode)
    cases[s]=nil
    if c.key then DeleteResourceKvp(c.key) end
    grace[s]=os.time()+4
    TriggerClientEvent('sm:medical:end',s,c.id,mode)
    TriggerEvent('silvermoon:medical:closed',s,c.id,mode,c.noLoss==true)
end
local function external()
    if C.Adapter~='auto' then return C.Adapter=='external' end
    for _,name in ipairs(C.Resources) do
        if GetResourceState(name)=='started' then return true end
    end
    return false
end
local function medic(s)
    if IsPlayerAceAllowed(s,'silvermoon.ems') then return true end
    local job
    if GetResourceState('qbx_core')=='started' then
        local p=exports.qbx_core:GetPlayer(s)
        job=p and p.PlayerData.job
    elseif GetResourceState('qb-core')=='started' then
        local p=exports['qb-core']:GetCoreObject().Functions.GetPlayer(s)
        job=p and p.PlayerData.job
    elseif GetResourceState('es_extended')=='started' then
        local p=exports.es_extended:getSharedObject().GetPlayerFromId(s)
        job=p and p.getJob()
    end
    return job and C.Jobs[job.name] and job.onduty~=false and job.onDuty~=false
end
local function available(s,m)
    return m~=s and GetPlayerRoutingBucket(m)==GetPlayerRoutingBucket(s)
        and GetPlayerPed(m)~=0 and GetEntityHealth(GetPlayerPed(m))>0 and medic(m)
end
local function finish(s,c,mode)
    if mode=='hospital' and not c.noLoss then
        local found=false
        for _,id in ipairs(GetPlayers()) do
            if available(s,tonumber(id)) then found=true break end
        end
        c.noLoss=not found
        persist(c)
    end
    if c.external then
        if c.stage=='RESPAWNING' then return end
        c.stage='RESPAWNING'
        sync(s,c)
        TriggerEvent('silvermoon:medical:hospital',s,c.id,c.noLoss==true)
    else clear(s,c,mode) end
end
local function near(s,m)
    local a,b=GetPlayerPed(s),GetPlayerPed(m)
    return a~=0 and b~=0 and GetEntityHealth(b)>0 and GetPlayerRoutingBucket(s)==GetPlayerRoutingBucket(m)
        and #(GetEntityCoords(a)-GetEntityCoords(b))<=C.Radius
end
local function abandon(c)
    c.care,c.medic,c.stage=nil,nil,'UNCONSCIOUS'
    c.alert,c.alertStage=nil,nil
    persist(c)
end
local function tick(s,c)
    if cases[s]~=c then return end
    local now=os.time()
    local ped=GetPlayerPed(s)
    if ped==0 then SetTimeout(1000,function() tick(s,c) end) return end
    if not c.external and GetEntityHealth(ped)>0 and now>c.since+2 then
        clear(s,c,'alive')
        return
    end
    local before=c.stage
    if c.medic and (not GetPlayerName(c.medic) or (c.stage~='EMS_ASSIGNED' and not near(s,c.medic))) or
        c.care and now>=c.protectedUntil then abandon(c) end
    if now-c.start>=C.MedicalTimeout and not c.care and C.AutoRespawn and c.stage~='RESPAWNING' then
        finish(s,c,'hospital')
    elseif before~=c.stage or (now-c.since)%10==0 then sync(s,c) end
    if cases[s]==c then SetTimeout(1000,function() tick(s,c) end) end
end
local function begin(s,force)
    if cases[s] then sync(s,cases[s]) return cases[s].id end
    local k=key(s)
    if not force and (grace[s] or 0)>os.time() then return end
    local saved=k and json.decode(GetResourceKvpString(k) or '{}') or {}
    local ext=external()
    local ped=GetPlayerPed(s)
    if not force and ped==0 then return end
    if not force and not saved.id and (ext or ped==0 or GetEntityHealth(ped)>0) then return end
    local c={key=k,id=saved.id or (s..'-'..os.time()..'-'..GetGameTimer()),start=saved.start or os.time(),
        since=os.time(),alert=saved.alertStage and saved.alert,protectedUntil=saved.protectedUntil,external=ext or saved.external,
        noLoss=saved.noLoss,alertStage=saved.alertStage,stage=saved.alertStage or 'UNCONSCIOUS'}
    cases[s]=c
    if not k then print(('[Silvermoon] Coma %s sans identifiant persistant, session uniquement.'):format(s)) end
    persist(c)
    if saved.id and not c.external and ped~=0 and GetEntityHealth(ped)>0 then TriggerClientEvent('sm:medical:restore',s) end
    tick(s,c)
    return c.id
end
exports('BeginComa',function(s) return begin(s,true) end)
exports('FinishComa',function(s,id)
    local c=cases[s]
    if c and c.id==id then clear(s,c,'alive') return true end
    return false
end)
local function message(s,t)
    TriggerClientEvent('chat:addMessage',s,{args={'EMS',t}})
end
local function alert(s,c)
    if c.alert or c.stage~='UNCONSCIOUS' then return end
    local ped=GetPlayerPed(s)
    if ped==0 then return end
    c.alert=os.time()
    local pos=GetEntityCoords(ped)
    local sent=false
    for _,id in ipairs(GetPlayers()) do
        local m=tonumber(id)
        if available(s,m) then
            message(m,('Patient %d · /ems %d route · GPS %.0f, %.0f'):format(s,s,pos.x,pos.y))
            sent=true
        end
    end
    c.stage=sent and 'EMS_ALERTED' or 'UNAVAILABLE'
    c.alertStage=c.stage
    if not sent then c.noLoss=true end
    persist(c)
    sync(s,c)
    TriggerEvent('silvermoon:medical:alert',s,c.id,pos)
end
local stages={route='EMS_ASSIGNED',place='EMS_ARRIVED',soins='TREATMENT',stable='STABILIZED',transport='TRANSPORT',rea='REVIVING'}
local function status(s,id,m,action)
    local c=cases[s]
    if not c or c.id~=id or c.stage=='RESPAWNING' then return false end
    if action=='received' and c.alert and not c.medic then c.stage='EMS_ALERTED' c.alertStage=c.stage persist(c) sync(s,c) return true end
    if not m or m==s or GetPlayerRoutingBucket(s)~=GetPlayerRoutingBucket(m) or not c.alert or c.medic and c.medic~=m then return false end
    if action=='annuler' and c.medic==m then abandon(c)
    elseif stages[action] then
        if action~='route' and not near(s,m) then return false end
        if action=='route' then
            if c.medic then return false end
            TriggerClientEvent('sm:medical:waypoint',m,GetEntityCoords(GetPlayerPed(s)))
        elseif action~='place' then
            c.protectedUntil=c.protectedUntil or os.time()+C.TreatmentProtectionTimeout
            if os.time()>=c.protectedUntil then return false end
            c.care=true
            c.hold=nil
            persist(c)
        elseif c.care then return false end
        c.medic,c.stage=m,stages[action]
        if action=='rea' and not c.external then
            SetTimeout(3500,function()
                if cases[s]==c and c.medic==m and c.stage=='REVIVING' and near(s,m) then clear(s,c,'revive') end
            end)
        end
    else return false end
    sync(s,c)
    return true
end
exports('MedicalStatus',status)
RegisterCommand('ems',function(m,args)
    if m==0 or not medic(m) then return end
    local s=tonumber(args[1])
    local c=cases[s]
    if not c or not status(s,c.id,m,args[2]) then message(m,'Vérifiez patient, distance et étape · route / place / soins / stable / transport / rea / annuler') end
end,false)
RegisterNetEvent('sm:medical:request',function(action,id)
    local s=source
    local now=GetGameTimer()
    if action=='cancel' then if cases[s] and cases[s].id==id then cases[s].hold=nil end return end
    if now<(last[s] or 0) then return end
    last[s]=now+120
    if action=='sync' or action=='dead' then
        local accepted=begin(s,false)
        if not accepted and action=='dead' then
            local ped=GetPlayerPed(s)
            local reason=external() and 'adaptateur externe' or ped==0 and 'ped indisponible'
                or ('santé serveur '..GetEntityHealth(ped))
            TriggerClientEvent('sm:medical:waiting',s,reason)
        end
        return
    end
    local c=cases[s]
    if not c or c.id~=id or c.stage=='RESPAWNING' then return end
    if action=='alert' then alert(s,c) return end
    if c.care or os.time()-c.start<C.RespawnDelay then return end
    if action=='hold' then c.hold=now
    elseif action=='confirm' and c.hold and now-c.hold>=C.RespawnHoldDuration and now-c.hold<C.RespawnHoldDuration+3000 then
        c.hold=nil
        finish(s,c,'hospital')
    end
end)
AddEventHandler('playerDropped',function()
    local s=source
    cases[s],last[s],grace[s]=nil,nil,nil
    for patient,c in pairs(cases) do
        if c.medic==s then abandon(c) sync(patient,c) end
    end
end)
