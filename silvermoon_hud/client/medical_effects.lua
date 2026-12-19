-- Effets locaux du coma, sans écraser un filtre actif d'une autre ressource.
local H,C=Silver,Config.DeathScreen
if not C.Enabled then return end
local active,revision,filter,strength=false,0,nil,0
local name='silvermoon_coma'
local function chat(hidden)
    if C.HideChat then
        TriggerEvent('chat:addTemplate','silvermoon:medical:visibility',hidden and 'hide' or 'restore')
        TriggerEvent('silvermoon:medical:hideChat',hidden)
    end
end
local function release()
    if not filter then return end
    if GetTimecycleModifierIndex()==filter then ClearTimecycleModifier() end
    RemoveTimecycleModifier(name)
    filter,strength=nil,0
end
local function fade(target,ms)
    if not filter then return end
    local token,start,from=revision,GetGameTimer(),strength
    local function step()
        if token~=revision or not filter then return end
        if GetTimecycleModifierIndex()~=filter then release() return end
        local t=ms==0 and 1 or math.min(1,(GetGameTimer()-start)/ms)
        strength=from+(target-from)*t*t*(3-2*t)
        SetTimecycleModifierStrength(strength)
        if t<1 then SetTimeout(25,step)
        elseif target==0 then release() end
    end
    step()
end
function H.medicalEffects(on,ms)
    if active==on and (on or ms~=0) then return end
    active,revision=on,revision+1
    chat(on)
    if not on then fade(0,ms) return end
    if C.HideChat or C.HideReticle then
        local token=revision
        CreateThread(function()
            while active and token==revision do
                if C.HideChat then DisableControlAction(0,245,true) end
                if C.HideReticle then HideHudComponentThisFrame(14) end
                Wait(0)
            end
        end)
    end
    if C.Desaturation<=0 then return end
    if not filter then
        if GetTimecycleModifierIndex()~=-1 or GetTimecycleModifierIndexByName(name)~=-1 then return end
        local idx=CreateTimecycleModifier(name)
        if not idx or idx<0 then return end
        filter=idx
        SetTimecycleModifierVar(name,'postfx_desaturation',C.Desaturation,0.0)
        SetTimecycleModifier(name)
        if GetTimecycleModifierIndex()~=filter then release() return end
        SetTimecycleModifierStrength(0.0)
    end
    fade(1,H.reduceMotion and 0 or 1800)
end
AddEventHandler('onClientResourceStart',function(resource)
    if resource=='chat' or resource==GetCurrentResourceName() then
        SetTimeout(1400,function() if active then chat(true) end end)
    end
end)
