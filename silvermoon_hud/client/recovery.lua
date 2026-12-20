-- Convalescence commune aux sorties EMS, hôpital et adaptateurs externes.
local H, C = Silver, Config.DeathScreen
if not C.Enabled then return end
local cfg = C.Recovery
local active
local clip = 'move_m@injured'

local function releaseWalk(state)
    if state.ped and DoesEntityExist(state.ped) then
        ResetPedMovementClipset(state.ped, 0.35)
    end
    state.ped = nil
end

function H.stopRecovery()
    local state = active
    if not state then return end
    active = nil
    releaseWalk(state)
    if state.loading then RemoveAnimSet(clip) end
    SendNUIMessage({action='medical',kind='recovery',value=0})
end

function H.startRecovery()
    H.stopRecovery()
    if not cfg or not cfg.Enabled then return end
    local state = {}
    active = state
    CreateThread(function()
        -- Un adaptateur peut confirmer la réanimation avant la fin du changement de ped.
        local start = GetGameTimer()
        while active == state and (not DoesEntityExist(PlayerPedId()) or IsEntityDead(PlayerPedId())) do
            if H.coma or GetGameTimer()-start >= 5000 then H.stopRecovery() return end
            Wait(50)
        end
        if active ~= state then return end
        start = GetGameTimer()
        local visual = math.max(0,cfg.ScreenMs)
        local duration = math.max(0,cfg.LimpMs)
        local rate = math.max(0.1,math.min(1.0,cfg.MoveRate))
        SendNUIMessage({action='medical',kind='recovery',value=visual})
        local retry = 0
        while active == state and not H.coma do
            local elapsed = GetGameTimer()-start
            local ped = PlayerPedId()
            if elapsed >= math.max(visual,duration) or not DoesEntityExist(ped) or IsEntityDead(ped) then break end
            local walking = elapsed < duration and IsPedOnFoot(ped) and not IsPedSwimming(ped)
                and not IsPedRagdoll(ped) and not IsPedFalling(ped)
            if state.ped and (state.ped ~= ped or not walking) then releaseWalk(state) end
            if walking then
                if not state.ped then
                    if not state.loading or elapsed >= retry then
                        RequestAnimSet(clip)
                        state.loading, retry = true, elapsed+2000
                    end
                    if HasAnimSetLoaded(clip) then
                        SetPedMovementClipset(ped,clip,0.35)
                        state.ped = ped
                    end
                end
                -- Ces deux natives ne concernent que l'image en cours.
                DisableControlAction(0,21,true)
                SetPedMoveRateOverride(ped,rate)
                Wait(0)
            else
                Wait(150)
            end
        end
        if active == state then H.stopRecovery() end
    end)
end

AddEventHandler('onClientResourceStop',function(name)
    if name == GetCurrentResourceName() then H.stopRecovery() end
end)
AddEventHandler('esx:onPlayerLogout',H.stopRecovery)
AddEventHandler('QBCore:Client:OnPlayerUnload',H.stopRecovery)
AddEventHandler('onClientMapStop',H.stopRecovery)
