fx_version 'cerulean'
game 'gta5'

name 'silvermoon_hud'
description 'Silvermoon RP • HUD et radar natif'
version '2.13.1'

ui_page 'html/index.html'
chat_theme 'silvermoon_medical' { style = 'body{display:none!important}', script = 'html/medical-chat.js' }
files {
    'html/commands.css', 'html/commands.js', 'html/medical-chat.js', 'html/death.css', 'html/death.js',
    'html/index.html', 'html/style.css', 'html/app.js',
    'html/assets/Inter.woff2', 'html/assets/LICENSE-Inter.txt',
    'html/assets/logo.webp', 'html/assets/icons.js',
    'html/assets/radarmask.png', 'html/assets/LICENSE-lucide.txt'
}
shared_script 'config.lua'
client_scripts {
    'client/bridge.lua',
    'client/context.lua',
    'client/voice.lua',
    'client/notifications.lua',
    'client/navigation.lua',
    'client/vehicle.lua',
    'client/radar.lua',
    'client/medical_effects.lua',
    'client/recovery.lua',
    'client/death.lua',
    'client/main.lua',
    'client/commands.lua'
}
server_script 'server/preferences.lua'
server_script 'server/commands.lua'

server_script 'server/mileage.lua'

server_script 'server/death.lua'
