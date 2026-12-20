Config = {
    -- Valeur externe en km. Le suivi serveur facultatif exige un identifiant stable.
    OdometerKey = 'odometerKm',
    TrackMileage = false,
    ElectricModels = {}, -- exemple [joaat('mon_modele')] = true
    -- Adaptateur facultatif, voir le README pour le contrat de données.
    ReadDashboard = nil,
    Navigation = true,
    JunctionZoom = true, -- zoom temporaire de 160 m à 25 m
    ArrivalMeters = 18,
    StopDelayMs = 3500,
    CombatHoldMs = 6000,
    ContextKeys = {
        phone = {'phoneOpen','isPhoneOpen'},
        inventory = {'invOpen','inventoryOpen'},
        medical = {'isDead','dead','inLaststand','laststand','unconscious'}
    },
    JunctionScale = 0.1, -- distance du prochain carrefour vers mètres
    SpeedLimits = {}, -- km/h, par nom de rue
    NotifyEconomy = true,
    NotifyInventory = true,
    Framework = 'auto', -- auto, esx, qbcore, qbox, standalone
    FocusKey = 'F7',
    PhotoKey = 'F10',
    SmartNeeds = 40, -- seuil du mode intelligent
    Command = 'hud',
    SpeedUnit = 'km/h', -- km/h ou mph
    GlassBlur = false, -- laisser désactivé si le CEF affiche des rectangles noirs
    Warning = 20,
    Critical = 10,
    RecoveryMs = 4000,
    HealthBase = 100,
    BreathSeconds = 10,
    EsxStatusMax = 1000000,
    VoiceInfoKey = 'F11',
    ReadRPClock = nil, -- fonction facultative retournant hour, minute, second, date
    VoiceModes = 3,
    VoiceDomeMs = 1500, -- 0 pour désactiver
    -- Les modes "external" lisent les state bags ou les exports documentés.
    Belt = 'internal', -- internal, external, off
    BeltKey = 'B',
    Cruise = 'internal', -- régulateur, external ou off
    CruiseKey = 'Y',
    Fuel = 'native', -- native, state ou nom d'une ressource avec export GetFuel
    FuelCapacity = 100, -- capacité pour une valeur native non normalisée
    Interval = { vehicle = 80, character = 180, voice = 90, street = 650, display = 1000 },
    Radar = {
        CompassSource = 'camera', -- player : personnage ou véhicule, camera : direction de la vue
        CompassInterval = 40, -- ms
        CustomMask = false, -- masque GTA par défaut
        Zoom = false, -- conserver le zoom automatique de GTA
        ZoomStops = { -- km/h, niveau du radar
            {0, 90}, {40, 110}, {85, 140}, {140, 175}
        },
        Tint = 0.16,
        Route = {169, 201, 232, 255},
        -- Ajustement de la zone native en fractions du côté du carré.
        Calibration = { x = 0, y = 0, width = 1, height = 1 },
        -- Marges internes estimées du fond GTA, relatives à son rectangle natif.
        -- Laisser la carte et les blips ancrés au cadre NUI.
        BackdropInsets = { left = 0.08, right = 0.34, top = 0.11, bottom = 0.09 },
        HideVanillaBars = true
    }
}

Config.DeathScreen = {
    Recovery = {Enabled=true, ScreenMs=10000, LimpMs=300000, MoveRate=0.70},
    Enabled=true, Adapter='auto', -- auto, standalone, external
    Resources={'esx_ambulancejob','qb-ambulancejob','qbx_medical','wasabi_ambulance'},
    Jobs={ambulance=true,ems=true}, Radius=7.0,
    RespawnDelay=300, MedicalTimeout=900, RespawnHoldDuration=3000,
    AutoRespawn=true, TreatmentProtectionTimeout=180,
    Hospital={x=298.52,y=-584.54,z=43.26,heading=70.0},
    HideChat=true, HideReticle=true, Desaturation=0.68, Breathing=true,
    CameraLocked=true, CameraDistance=2.65, CameraHeight=1.15, CameraFov=48.0,
    BlurEnabled=true, BlurStrength=1.0, FullScreenBlur=true, VignetteStrength=0.35,
    HeartbeatEnabled=true, HeartbeatVolume=0.12,
    ShowLocation=true, ShowMedicalTimeline=true, ShowCameraLock=true,
    AllowHideInterface=true, AlertKey='G', HideKey='H', RespawnKey='E'
}


-- Commandes publiques reconnues si leur ressource est réellement chargée.
Config.CommandBar = {
    Key = 'T',
    -- Uniquement pour les ressources dont TOUTES les commandes sont publiques.
    PublicResources = {}, -- exemple ['mes_emotes']=true
    Public = {
        hudc = 'Personnaliser son interface', hud = 'Ouvrir les réglages du HUD',
        me = 'Décrire une action', ['do'] = 'Décrire un fait observable',
        report = 'Contacter le staff', id = 'Voir son identifiant',
        emote = 'Jouer une animation', help = 'Consulter l’aide'
    }
}
Config.CommandBar.Public[Config.Command] = 'Ouvrir les réglages du HUD'
local excluded = {}
for word in ('say say_team chat ooc looc hrp global local pm msg dm tell whisper w mp meooc togglechat bind unbind exec set seta sets connect disconnect quit restart stop ensure start refresh rcon'):gmatch('%S+') do
    excluded[word]=true
end
function SilverBarName(name)
    return type(name)=='string' and #name<=48 and name:match('^[a-z0-9][a-z0-9_%-]*$')
        and not name:match('^sm_') and not excluded[name]
end
