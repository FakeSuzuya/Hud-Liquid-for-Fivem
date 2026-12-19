local H = Silver
local begin, distance, active, from, radius
local function blocked()
    return H.data.photo or H.paused or H.editing or H.data.cinema or H.data.covered or H.data.phone or H.domeEnabled==false
end
local duration = Config.VoiceDomeMs or 1500

-- Une seule animation, relancée si la portée change plusieurs fois d'affilée.
function H.showDome(meters)
    if duration <= 0 or blocked() then return end
    if not meters or meters <= 0 or meters > 100 then return end
    from = radius or meters*0.88
    begin, distance = GetGameTimer(), meters
    if active then return end
    active = true
    CreateThread(function()
        local floorZ, nextProbe = nil, 0
        while not blocked() do
            local now = GetGameTimer()
            local elapsed = now - begin
            if elapsed < 0 or elapsed >= duration then break end
            local fade = H.reduceMotion and 1.0 or math.min(1.0,elapsed / 160,(duration-elapsed) / 260)
            local ped = PlayerPedId()
            local pos = GetEntityCoords(ped, false)
            if not floorZ or now >= nextProbe then
                local found, z = GetGroundZFor_3dCoord(pos.x,pos.y,pos.z + 0.5,false)
                floorZ = found and math.abs(pos.z-z)<3.0 and z or pos.z-0.95
                nextProbe = now + 65
            end
            radius=H.reduceMotion and distance or distance+(from-distance)*(1-math.min(1,elapsed/220))^3
            local d = radius * 2.0
            DrawSphere(pos.x,pos.y,floorZ,radius,150,201,245,0.12*fade)
            DrawMarker(25,pos.x,pos.y,floorZ+0.025,0.0,0.0,0.0,0.0,0.0,0.0,
                d,d,1.0,169,211,255,math.floor(112*fade),false,false,2,false,nil,nil,false)
            Wait(0)
        end
        active, radius = false, nil
    end)
end

-- État facultatif fourni par les ressources du serveur.
local tx, receivers, channel = false, {}, 0
local connected, missingSince, nextPoll = false, nil, 0
local adapters, owners = {}, {}
local function pma() return GetResourceState('pma-voice') == 'started' end
local function clean(value)
    if type(value) ~= 'string' or #value>96 then return '' end
    return (value:gsub('%c',''))
end

local function radio()
    local ext=adapters.radio
    local state=LocalPlayer.state
    local freq=ext and tonumber(ext.channel) or (pma() and tonumber(state.radioChannel)) or 0
    if freq~=channel then
        if channel~=0 then tx=false end
        receivers,channel={},freq
    end
    local available=ext~=nil or (pma() and channel>0 and (state.disableRadio or 0)==0)
    local count=0
    if ext then count=math.min(99,math.max(0,math.floor(tonumber(ext.receivers) or 0)))
    elseif available then for _ in pairs(receivers) do count=count+1 end end
    H.set('channel',available and freq>0 and freq<1000000 and freq or 0)
    H.set('tx',available and ((ext and ext.transmitting==true) or (not ext and tx)) or false)
    H.set('rx',count)
    H.set('speaker',count>0 and ext and ext.authorized==true and clean(ext.speaker) or '')
end
AddEventHandler('pma-voice:radioActive',function(on)
    if not pma() then return end
    radio()
    tx=on==true
    radio()
    H.flush()
end)
RegisterNetEvent('pma-voice:setTalkingOnRadio',function(id,on)
    if not pma() or adapters.radio or type(id)~='number' or id==GetPlayerServerId(PlayerId()) then return end
    radio()
    receivers[id]=on==true or nil
    radio()
    H.flush()
end)
RegisterNetEvent('pma-voice:removePlayerFromRadio',function(id)
    if not pma() then return end
    receivers[id]=nil
    radio()
    H.flush()
end)
RegisterNetEvent('pma-voice:syncRadioData',function(players)
    if not pma() or type(players)~='table' then return end
    radio()
    receivers={}
    for id,on in pairs(players) do
        if on==true and tonumber(id)~=GetPlayerServerId(PlayerId()) then receivers[tonumber(id) or id]=true end
    end
    radio()
    H.flush()
end)

local calls={active=true,incoming=true,waiting=true}
local function phone()
    local ext=adapters.call
    local status=''
    if ext then
        if calls[ext.status] then status=ext.status end
    elseif pma() and (tonumber(LocalPlayer.state.callChannel) or 0)>0 then status='active' end
    H.set('call',status)
    H.set('contact',status~='' and ext and ext.authorized==true and clean(ext.contact) or '')
    H.set('callMuted',status~='' and ext and ext.muted==true or false)
    H.set('elapsed',status=='active' and ext and math.max(0,math.floor(tonumber(ext.elapsed) or 0)) or 0)
end

function H.communications()
    local ext=adapters.micro or {}
    local talking=NetworkIsPlayerTalking(PlayerId())
    if type(ext.talking)=='boolean' then talking=ext.talking end
    H.set('talking',talking)
    local now=GetGameTimer()
    if now<nextPoll then return end
    nextPoll=now+500
    local lost=false
    if type(ext.connected)=='boolean' then lost=not ext.connected
    elseif MumbleIsConnected then
        if MumbleIsConnected() then connected=true missingSince=nil
        elseif connected then
            missingSince=missingSince or now
            lost=now-missingSince>=1800
        end
    end
    H.set('lost',lost)
    H.set('muted',ext.muted==true)
    H.set('muteKnown',type(ext.muted)=='boolean')
    radio()
    phone()
end
function H.voiceClock()
    local t=Config.ReadRPClock and select(2,pcall(Config.ReadRPClock))
    if type(t)~='table' then t={} end
    H.set('time',string.format('%02d:%02d',tonumber(t.hour) or GetClockHours(),tonumber(t.minute) or GetClockMinutes()))
    if H.clockSeconds then H.set('rpSeconds',tonumber(t.second) or (GetClockSeconds and GetClockSeconds()) or -1) end
    if H.data.voiceHeld or H.data.focus then
        H.set('date',clean(t.date)~='' and clean(t.date) or string.format('%02d/%02d/%04d',GetClockDayOfMonth(),GetClockMonth()+1,GetClockYear()))
    end
end
RegisterNUICallback('clockSeconds',function(opts,cb)
    H.clockSeconds=opts.enabled==true
    H.voiceClock()
    H.flush()
    cb({})
end)

local function adapter(kind,value)
    if value~=nil and type(value)~='table' then return end
    adapters[kind],owners[kind]=value,GetInvokingResource()
    if kind=='micro' then
        H.voiceAdapter=value
        H.voiceRange()
        if value and value.changed then H.showDome(H.data.meters) end
        nextPoll=0
        H.communications()
    elseif kind=='radio' then radio()
    else phone() end
    H.flush()
end
exports('SetMicrophone',function(value) adapter('micro',value) end)
exports('SetRadioStatus',function(value) adapter('radio',value) end)
exports('SetPhoneCall',function(value) adapter('call',value) end)
AddEventHandler('onClientResourceStop',function(name)
    if name=='pma-voice' then tx,receivers=false,{} end
    for kind,owner in pairs(owners) do
        if owner==name then adapters[kind],owners[kind]=nil,nil end
    end
    H.voiceAdapter=adapters.micro
    nextPoll=0
end)

RegisterCommand('+sm_voice_info',function()
    if H.data.voiceHeld or H.paused or H.editing or H.data.photo or H.data.phone or H.data.covered then return end
    H.set('voiceHeld',true)
    H.set('playerId',GetPlayerServerId(PlayerId()))
    H.voiceClock()
    TriggerServerEvent('silvermoon:voice:stats')
    H.flush()
end,false)
RegisterCommand('-sm_voice_info',function()
    H.set('voiceHeld',false)
    H.flush()
end,false)
RegisterKeyMapping('+sm_voice_info','Silvermoon • Communications','keyboard',Config.VoiceInfoKey)
RegisterNetEvent('silvermoon:voice:statsResult',function(n,cap,ping)
    if not H.data.voiceHeld then return end
    H.set('online',n)
    H.set('capacity',cap)
    H.set('ping',ping)
    H.flush()
end)
