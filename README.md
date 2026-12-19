<div align="center">

<img src="previews/banner.jpg" alt="Silvermoon RP · HUD" width="100%">

# Silvermoon RP · HUD

**HUD Liquid Glass, radar natif redessiné et écran d'inconscience pour FiveM**

![Version](https://img.shields.io/badge/version-2.12.4-a9c9e8?style=flat-square)
![FiveM](https://img.shields.io/badge/FiveM-cerulean-f40552?style=flat-square)
![Lua](https://img.shields.io/badge/Lua-5.4-2c2d72?style=flat-square&logo=lua)
![Frameworks](https://img.shields.io/badge/ESX%20·%20QBCore%20·%20Qbox%20·%20Standalone-compatible-3fb950?style=flat-square)

[Aperçu](#-aperçu) · [Fonctionnalités](#-fonctionnalités) · [Installation](#-installation) · [Configuration](#%EF%B8%8F-configuration) · [Commandes](#%EF%B8%8F-commandes-et-touches) · [API](#-api-développeur)

</div>

---

## ✨ Aperçu

| Compteur | Jauges | Guidage GPS |
|:---:|:---:|:---:|
| <img src="previews/compteur.png" width="260"> | <img src="previews/jauges.png" width="260"> | <img src="previews/guidage.png" width="260"> |
| **Alertes** | **Détails (F7)** | **Éditeur /hud** |
| <img src="previews/alertes.png" width="260"> | <img src="previews/details.png" width="260"> | <img src="previews/editeur.png" width="260"> |
| **Voix · parole** | **Voix · radio** | **Inconscience** |
| <img src="previews/voix-parole.png" width="260"> | <img src="previews/voix-radio.png" width="260"> | <img src="previews/inconscience.png" width="260"> |

<p align="center"><img src="previews/radar.webp" width="300"><br><sub>Radar et boussole en jeu</sub></p>

> 📁 Toutes les images (logo, bannière, captures) sont regroupées dans [`previews/`](previews).
>
> 💡 Une démo autonome est disponible dans [`docs/apercu.html`](docs/apercu.html) : ouvrez-la dans un navigateur (H pour l'éditeur, T pour changer de véhicule, A pour les alertes).

## 🚀 Fonctionnalités

- **Radar natif redessiné** avec cadre arrondi, boussole intégrée, zoom selon la vitesse et zoom progressif à l'approche des carrefours.
- **GPS intelligent** : distance restante, durée estimée, heure d'arrivée et prochaine manœuvre quand GTA la fournit.
- **Compteurs par véhicule** : voiture, moto, bateau (nœuds), avion et hélicoptère (altitude, train, vitesse verticale), vélo (endurance).
- **Jauges du personnage** : santé, armure, faim, soif, oxygène, endurance, avec mode intelligent qui n'affiche que l'utile.
- **Microphone dynamique** compatible pma-voice / Mumble : onde vocale, portée, radio, appel et dôme de portée au sol.
- **Éditeur `/hud` complet** : déplacement des modules au pixel près, 3 profils, profils automatiques par contexte, annuler / rétablir.
- **Confort et confidentialité** : mode streamer, mode photo, réduction des animations, contraste, taille du texte, mode performance.
- **Écran d'inconscience médical** : caméra, flou, battements de cœur, chronologie de prise en charge EMS, alerte et réapparition.
- **Notifications** groupées (3 capsules max) pour l'économie et l'inventaire.
- **Profils sauvegardés côté serveur** par licence, avec cache local et validation stricte des données.

## 📦 Installation

1. Téléchargez la dernière version et placez le dossier `silvermoon_hud` dans `resources/`.
2. Ajoutez dans votre `server.cfg` :
   ```cfg
   ensure silvermoon_hud
   ```
3. *(Optionnel)* Autorisez vos ambulanciers à utiliser la commande `/ems` :
   ```cfg
   add_ace group.ambulance silvermoon.ems allow
   ```
   Les métiers listés dans `Config.DeathScreen.Jobs` (`ambulance`, `ems`) y ont aussi accès.
4. Redémarrez le serveur.

> ⚠️ Déployez toujours **client et serveur ensemble** : le format des profils est partagé.

### Dépendances

Aucune dépendance obligatoire. Le framework est détecté automatiquement (`Framework = 'auto'`).
Intégrations reconnues : **ESX**, **QBCore**, **Qbox**, **pma-voice**, `esx_ambulancejob`, `qb-ambulancejob`, `qbx_medical`, `wasabi_ambulance`, et toute ressource carburant exposant un export `GetFuel`.

## ⚙️ Configuration

Tout se règle dans [`silvermoon_hud/config.lua`](silvermoon_hud/config.lua). Principales options :

| Option | Défaut | Rôle |
|---|---|---|
| `Framework` | `'auto'` | `auto`, `esx`, `qbcore`, `qbox`, `standalone` |
| `SpeedUnit` | `'km/h'` | `km/h` ou `mph` |
| `Fuel` | `'native'` | `native`, `state` ou nom d'une ressource avec export `GetFuel` |
| `Belt` / `Cruise` | `'internal'` | `internal`, `external` ou `off` |
| `Navigation` | `true` | Active le guidage GPS |
| `SpeedLimits` | `{}` | Limitations en km/h par nom de rue |
| `TrackMileage` | `false` | Suivi du kilométrage côté serveur |
| `GlassBlur` | `false` | Flou du verre (laisser désactivé si le CEF affiche des rectangles noirs) |
| `Radar.CompassSource` | `'camera'` | `camera` ou `player` |
| `Radar.CustomMask` | `false` | Masque arrondi personnalisé du radar |
| `DeathScreen.Enabled` | `true` | Écran d'inconscience médical |
| `DeathScreen.RespawnDelay` | `300` | Délai avant réapparition (s) |
| `DeathScreen.Hospital` | Pillbox | Point de réapparition |

## ⌨️ Commandes et touches

Toutes les touches sont modifiables par chaque joueur dans **Paramètres → Raccourcis → FiveM**.

| Touche / commande | Action |
|---|---|
| `/hud` ou `/hudc` | Ouvre l'éditeur du HUD |
| **F7** (maintenir) | Détails : rue complète, quartier, cap, valeurs masquées |
| **F10** · `/sm_photo` | Mode photo (masque le HUD et le radar) |
| **F11** (maintenir) | Infos vocales |
| **B** | Ceinture |
| **Y** | Régulateur de vitesse |
| `/radargta` | Bascule entre le radar Silvermoon et le radar GTA d'origine |
| `/radarfit gauche\|droite\|haut\|bas ±n` · `/radarfit reset` | Ajuste finement le cadre du radar |
| **G** / **H** / **E** | Inconscience : signaler, masquer l'interface, réapparaître |
| `/ems <id> route\|place\|soins\|stable\|transport\|rea\|annuler` | Suivi de prise en charge (EMS uniquement) |

## 🧩 API développeur

### Exports client

```lua
-- Contexte d'interface (phone, inventory, medical)
exports.silvermoon_hud:SetContext('phone', true)

-- Notification Silvermoon
exports.silvermoon_hud:Notify(...)

-- Données externes
exports.silvermoon_hud:SetNeeds(...)      exports.silvermoon_hud:ClearNeeds()
exports.silvermoon_hud:SetSpeedLimit(50)  -- km/h, nil pour effacer
exports.silvermoon_hud:SetSeatbelt(true)
exports.silvermoon_hud:SetCruise(true)

-- Voix
exports.silvermoon_hud:SetMicrophone(value)
exports.silvermoon_hud:SetRadioStatus(value)
exports.silvermoon_hud:SetPhoneCall(value)
```

### Exports serveur

```lua
exports.silvermoon_hud:BeginComa(source)
exports.silvermoon_hud:FinishComa(source, caseId)
exports.silvermoon_hud:MedicalStatus(source, caseId, medic, action)
exports.silvermoon_hud:TrackVehicle(vehicle, id, initialKm)
```

### State bags

Le HUD lit automatiquement les clés booléennes de `LocalPlayer.state` définies dans `Config.ContextKeys` (`phoneOpen`, `invOpen`, `isDead`…) ainsi que `LocalPlayer.state.speedLimit`.

📖 La documentation détaillée de chaque module se trouve dans [`silvermoon_hud/README.md`](silvermoon_hud/README.md).

## 🔒 Confidentialité

- Un seul enregistrement par licence côté serveur, **aucune télémétrie de jeu**.
- Le radar, les adresses et le guidage restent masqués tant que le profil du joueur n'est pas chargé.
- Le **mode streamer** masque radar, rues, quartier, guidage et notifications.

## 🙏 Crédits

- Police [Inter](https://rsms.me/inter/) — SIL Open Font License
- Icônes [Lucide](https://lucide.dev/) — ISC License

Licences incluses dans [`silvermoon_hud/html/assets`](silvermoon_hud/html/assets).

<div align="center">
<br>
<img src="previews/logo.png" width="90">
<br>
<sub>Conçu pour <b>Silvermoon RP</b></sub>
</div>
