-- Activation explicite par le garage, exclusivement côté serveur (OneSync).
if not Config.TrackMileage then return end
local active, ids, polling = {}, {}, false
local function save(row)
    if row.dirty then SetResourceKvp(row.key,tostring(row.metres)) end
    row.dirty=false
end
local function release(v)
    local row=active[v]
    if row then save(row) ids[row.key]=nil active[v]=nil end
end
AddEventHandler('entityRemoved',release)
AddEventHandler('onResourceStop',function(name)
    if name==GetCurrentResourceName() then for _,row in pairs(active) do save(row) end end
end)
local function poll()
    if polling then return end
    polling=true
    CreateThread(function()
        while next(active) do
            Wait(1000)
            local now=GetGameTimer()
            for v,row in pairs(active) do
                if not DoesEntityExist(v) then release(v)
                else
                    local pos=GetEntityCoords(v)
                    local dt=(now-row.time)/1000
                    local driven=GetPedInVehicleSeat(v,-1)~=0
                    if driven and row.driven and dt>0 and dt<4 then
                        local dist=#(pos-row.pos)
                        if dist>0.35 and dist<dt*145 then
                            row.metres=row.metres+dist
                            row.dirty=true
                            local km=math.floor(row.metres/1000)
                            if km~=row.km then
                                row.km=km
                                Entity(v).state:set('silvermoonKm',km,true)
                            end
                        end
                    end
                    row.pos,row.time,row.driven=pos,now,driven
                    if now-row.saved>=30000 then save(row) row.saved=now end
                end
            end
        end
        polling=false
    end)
end
exports('TrackVehicle',function(v,id,initialKm)
    if not DoesEntityExist(v) or GetEntityType(v)~=2 or type(id)~='string'
        or #id>96 or not id:match('^[%w_:%-]+$') then return false end
    local key='odometer:v1:'..id
    if ids[key] then return ids[key]==v end
    if active[v] then return false end
    local metres=tonumber(GetResourceKvpString(key))
    if not metres then
        if type(initialKm)~='number' or not (initialKm>=0 and initialKm<100000000) then return false end
        metres=initialKm*1000
    end
    local now=GetGameTimer()
    local row={key=key,metres=metres,km=math.floor(metres/1000),time=now,saved=now,pos=GetEntityCoords(v),dirty=true}
    active[v],ids[key]=row,v
    save(row)
    Entity(v).state:set('silvermoonKm',row.km,true)
    poll()
    return true
end)
