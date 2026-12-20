local H,C=Silver,Config.DeathScreen
if not C.Enabled then return end
local case,cam,anchor,angle,holding,nextSync,muted,blur=nil,nil,nil,nil,nil,0,false,1
local pending,reported
local function request(action)
    TriggerServerEvent('sm:medical:request',action,case and case.id)
end
local function send(kind,value)
    SendNUIMessage({action='medical',kind=kind,value=value})
end
local function camera(ped)
    local p=GetEntityCoords(ped)
    if anchor and #(anchor-p)<0.12 then return end
    anchor=p
    local aim=p+vector3(0,0,0.12)
    local desired=aim+vector3(math.cos(angle)*C.CameraDistance,math.sin(angle)*C.CameraDistance,C.CameraHeight)
    local ray=StartExpensiveSynchronousShapeTestLosProbe(aim.x,aim.y,aim.z,desired.x,desired.y,desired.z,17,ped,7)
    local _,hit,point=GetShapeTestResult(ray)
    if hit==1 or hit==true then desired=aim+(point-aim)*0.84 end
    SetCamCoord(cam,desired.x,desired.y,desired.z)
    PointCamAtCoord(cam,aim.x,aim.y,aim.z)
    local dist=#(desired-aim)
    SetCamNearDof(cam,math.max(0.1,dist-0.45))
    SetCamFarDof(cam,dist+0.45)
end
-- Le flou de rendu GTA agit derrière la NUI. Ne pas désactiver un effet préexistant.
local ownsBlur=false
local function screenBlur(active,ms)
    if active and C.BlurEnabled and C.FullScreenBlur and blur>=0.5 then
        if not ownsBlur and not IsScreenblurFadeRunning() and GetScreenblurFadeCurrentTime()<=0.01 then
            ownsBlur=TriggerScreenblurFadeIn(420.0)~=false
        end
    elseif ownsBlur then
        TriggerScreenblurFadeOut(ms+0.0)
        ownsBlur=false
    end
end
local function cleanup(ms)
    screenBlur(false,ms)
    H.medicalEffects(false,ms)
    if cam then
        RenderScriptCams(false,ms>0,ms,true,true)
        DestroyCam(cam,false)
        cam,anchor=nil,nil
    end
    case,holding,H.coma,muted=nil,nil,false,false
end
local function enter(id)
    local ped=PlayerPedId()
    case={id=id}
    H.coma=true
    if C.CameraLocked then
        angle=math.rad(GetEntityHeading(ped))
        cam=CreateCam('DEFAULT_SCRIPTED_CAMERA',true)
        SetCamFov(cam,C.CameraFov)
        SetCamUseShallowDofMode(cam,C.BlurEnabled)
        camera(ped)
        RenderScriptCams(true,not H.reduceMotion,H.reduceMotion and 0 or 850,true,true)
    end
    CreateThread(function()
        local move=0
        local allowed={199,200,249}
        if not C.HideChat then allowed[#allowed+1]=245 end
        while case and case.id==id do
            DisableAllControlActions(0)
            for _,k in ipairs(allowed) do EnableControlAction(0,k,true) end
            if cam then
                if GetGameTimer()>=move then camera(PlayerPedId()) move=GetGameTimer()+180 end
                if C.BlurEnabled and blur>0 then SetUseHiDof() end
            end
            if holding then
                if IsPauseMenuActive() or IsNuiFocused() then
                    holding=nil request('cancel') send('hold',false)
                elseif GetGameTimer()-holding>=C.RespawnHoldDuration+160 then
                    holding=nil request('confirm') send('hold',false)
                end
            end
            Wait(0)
        end
    end)
end
RegisterNUICallback('medicalBlur',function(v,cb)
    blur=math.max(0,math.min(1,tonumber(v.value) or 1))
    if cam then SetCamDofStrength(cam,C.BlurStrength*blur) end
    if case then screenBlur(true,300) end
    cb('ok')
end)
local function waiting(stage)
    send('state',{id='pending',stage=stage,elapsed=0,options=C})
end
function H.syncDeath()
    if case and case.options then send('state',case)
    elseif pending then waiting('SYNCING') end
    request('sync')
end
function H.medicalTick(medical,ped)
    if case then return end
    if not medical or not IsEntityDead(ped) then
        if pending then send('end','cancel') H.medicalEffects(false,0) end
        pending,reported,nextSync=nil,nil,0
        return
    end
    local now=GetGameTimer()
    if not pending then
        H.stopRecovery()
        if C.Adapter=='external' then return end
        if C.Adapter=='auto' then
            for _,name in ipairs(C.Resources) do
                if GetResourceState(name)=='started' then return end
            end
        end
        pending=now
        waiting('SYNCING')
        H.medicalEffects(true)
    end
    if now>=nextSync then
        nextSync=now+1600
        request('dead')
        if now-pending>=5000 and not reported then
            reported=true
            waiting('WAITING')
            print('[Silvermoon] Coma en attente de confirmation du serveur.')
        end
    end
end
RegisterNetEvent('sm:medical:waiting',function(reason)
    if pending and not reported and GetGameTimer()-pending>=4000 then
        reported=true
        waiting('WAITING')
        print('[Silvermoon] Coma en attente : '..tostring(reason))
    end
end)
RegisterNetEvent('sm:medical:state',function(id,stage,elapsed,noLoss,care,external)
    pending,reported=nil,nil
    if not case or case.id~=id then
        H.stopRecovery()
        if case then cleanup(0) end
        local ok,err=pcall(function()
            enter(id)
            if cam then SetCamDofStrength(cam,C.BlurStrength*blur) end
        end)
        if not ok then
            print('[Silvermoon] Caméra indisponible : '..tostring(err))
            if cam then RenderScriptCams(false,false,0,true,true) DestroyCam(cam,false) cam=nil end
            case={id=id}
            H.coma=true
        end
    end
    if care then holding=nil send('hold',false) end
    case.stage,case.elapsed,case.noLoss,case.care=stage,elapsed,noLoss,care
    case.external=external
    case.options,case.hidden=C,muted
    case.locked=cam~=nil
    case.unlock=GetGameTimer()+math.max(0,C.RespawnDelay-elapsed)*1000
    send('state',case)
    screenBlur(true,300)
    H.medicalEffects(true)
end)
RegisterNetEvent('sm:medical:waypoint',function(pos) SetNewWaypoint(pos.x,pos.y) end)
RegisterNetEvent('sm:medical:restore',function()
    SetEntityHealth(PlayerPedId(),0)
end)
RegisterNetEvent('sm:medical:end',function(id,mode)
    if not case or case.id~=id then return end
    send('end',mode)
    if mode=='hospital' or mode=='revive' then
        local ped=PlayerPedId()
        local p=mode=='hospital' and C.Hospital or GetEntityCoords(ped)
        local heading=mode=='hospital' and C.Hospital.heading or GetEntityHeading(ped)
        RequestCollisionAtCoord(p.x,p.y,p.z)
        NetworkResurrectLocalPlayer(p.x,p.y,p.z,heading,0,false)
        ped=PlayerPedId()
        ClearPedTasksImmediately(ped)
        SetEntityHealth(ped,GetEntityMaxHealth(ped))
        ClearPedBloodDamage(ped)
        TriggerEvent('silvermoon:medical:recovered',mode)
    end
    cleanup(H.reduceMotion and 0 or 1100)
    if mode=='hospital' or mode=='revive' or mode=='alive' then H.startRecovery() end
end)
local function active()
    return case and not IsPauseMenuActive() and not IsNuiFocused()
end
RegisterCommand('sm_signal',function() if active() and not muted and case.stage=='UNCONSCIOUS' then request('alert') end end,false)
RegisterCommand('sm_hide',function()
    if active() and C.AllowHideInterface then
        muted=not muted
        if holding then holding=nil request('cancel') send('hold',false) end
        send('hide',muted)
    end
end,false)
RegisterCommand('+sm_hospital',function()
    if active() and not muted and not case.care and not holding and GetGameTimer()>=case.unlock then
        holding=GetGameTimer() request('hold') send('hold',true)
    end
end,false)
RegisterCommand('-sm_hospital',function()
    if holding then holding=nil request('cancel') send('hold',false) end
end,false)
RegisterKeyMapping('sm_signal','Silvermoon • Signaler ma position','keyboard',C.AlertKey)
RegisterKeyMapping('sm_hide','Silvermoon • Interface médicale','keyboard',C.HideKey)
RegisterKeyMapping('+sm_hospital','Silvermoon • Rejoindre l’hôpital','keyboard',C.RespawnKey)
AddEventHandler('onClientResourceStop',function(r) if r==GetCurrentResourceName() then cleanup(0) end end)

AddEventHandler('playerSpawned',function() SetTimeout(650,H.syncDeath) end)
