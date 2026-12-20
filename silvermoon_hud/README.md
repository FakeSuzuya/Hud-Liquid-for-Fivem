# Silvermoon RP · HUD 2.13.1

## Réveil après réanimation · 2.13.1

À la sortie de l’inconscience, le HUD rend les contrôles avec la transition habituelle. Un voile bleu argenté s’estompe sur les bords pendant 10 secondes. Le mode performance et la réduction des animations le masquent. Le personnage boite pendant 5 minutes. À pied, le sprint est désactivé et le coefficient de déplacement vaut 0,70. Le temps continue de passer en véhicule et dans l’eau. Les contrôles de conduite et de nage restent inchangés.

Le bloc `Config.DeathScreen.Recovery` permet d’ajuster `ScreenMs` (10 000), `LimpMs` (300 000), `MoveRate` (0,70) ou de désactiver la récupération avec `Enabled = false`. La vitesse effective dépend de la démarche et du moteur de jeu.

Le client reconnaît les sorties confirmées `hospital`, `revive` et `alive` du coma suivi. Avec un système médical externe, appeler FinishComa après avoir relevé le joueur. Toute sortie alive, y compris un réveil administratif pendant un coma suivi, utilise la même récupération. Une nouvelle inconscience, la déconnexion ou l’arrêt du HUD interrompt le délai, sans persistance. Vérifier la compatibilité avec les ressources tierces qui imposent aussi une démarche.


## 2.13.0 · Barre de commandes

Appuyer sur **T**, saisir le nom après le `/` puis valider avec **Entrée**. **Échap** annule. Le raccourci se modifie dans les paramètres FiveM. La barre reste invisible au repos.

| Geste | Résultat |
|---|---|
| Saisir `/hu` | Jusqu’à trois suggestions, dont `/hudc` et `/hud` |
| Haut ou bas | Parcourir les résultats, ou l’historique quand la liste est vide |
| Tab | Compléter la suggestion sélectionnée avec une espace |
| Ctrl + A, Ctrl + V | Sélectionner, coller une ligne |
| `/hudc` ou `/hud` | Ouvrir les réglages existants |

Dans **Barre de commandes**, déplacer l’aperçu à la souris ou au clavier, régler la taille, l’opacité et la largeur (240 à 520 px), activer les suggestions et les animations ou réinitialiser la position. La commande simulée est inactive. **Enregistrer** applique les modifications au profil. Les anciens profils conservent leurs autres modules.

### Déploiement

Conserver le dossier `silvermoon_hud` et sauvegarder le dossier précédent avec sa configuration. Fusionner les réglages locaux dans la nouvelle version, y compris les paramètres médicaux. Garder la ressource système `chat` pour ses événements et exports. Exemple d’ordre de démarrage avec la ressource RP 3D optionnelle déjà installée sur le serveur de test.

```cfg
ensure chat
ensure silvermoon_hud
ensure silvermoon_rptext
```

Le thème du HUD cache la page du chat standard. Le contrôle 245 est neutralisé dans la boucle native existante. Les messages, arrivées, départs et réponses envoyés uniquement à `chat:addMessage` ne sont pas visibles. Pour une confirmation utile, utiliser une notification HUD ciblée. Éviter un deuxième script qui capte T. Une interface tierce sans focus peut déclarer son état par `SetContext`. Au redémarrage, relancer les ressources dépendantes arrêtées par FXServer. Pour revenir en arrière, restaurer le dossier précédent et redémarrer les ressources concernées.

### Catalogue et permissions

Dans `config.lua`, compléter `Config.CommandBar.Public` avec les noms publics en minuscules sans barre oblique. Exemple pour une ressource enregistrant déjà une commande garage.

```lua
Config.CommandBar.Public.garage = 'Ouvrir mon garage'
```

Pour une ressource dont **toutes** les commandes sont publiques, utiliser `Config.CommandBar.PublicResources['mes_emotes'] = true`. Ne jamais y inscrire une ressource mixte ou administrative. Seules les commandes enregistrées sont proposées. La barre ne crée ni /report, ni /id, ni /help. Les deux commandes 3D sont exécutées une seule fois par leur ressource.

Les événements `chat:addSuggestion`, `chat:addSuggestions` et `chat:removeSuggestion` modifient les descriptions ou la visibilité. Le retrait d’une suggestion ne révoque pas un droit. Les scripts qui publient leurs textes une seule fois doivent les republier après le redémarrage du HUD.

Pour une commande serveur privée, ne pas la déclarer publique. La permission de présentation `silvermoon.bar.nom` se cumule avec `command.nom`. Si le métier dépend d’un framework, ajouter aussi son contrôle dans `visible` de `server/commands.lua`. Conserver impérativement les validations dans la commande serveur d’origine. La liste est demandée au démarrage puis à l’ouverture. Aucun texte n’est envoyé pour les suggestions. Les commandes locales passent par le registre client et son contrôle ACE.

La barre accepte une seule ligne commençant par une barre oblique, refuse les séparateurs de commandes et les canaux de discussion connus. Elle utilise `ExecuteCommand` côté client. Les restrictions de cette interface ne constituent pas une politique globale pour F8 ou les autres ressources.

### Confidentialité et essais

Les 20 dernières commandes admissibles restent en mémoire, sans doublons successifs. Seules /hud, /hudc, /id, /help et /emote avec un nom simple sont rappelées. Les rapports, textes RP, paramètres libres et commandes inconnues sont exclus. L’historique est perdu au déchargement de la NUI et réinitialisé à la déconnexion du personnage ESX ou QB.

Les tests navigateur couvrent le clavier, les profils, les bords d’écran et cinq résolutions. Les tests Lua utilisent des natives simulées. FXServer local a démarré la ressource. Avant production, contrôler en jeu les droits des groupes réels, la restitution des contrôles, le téléphone, l’inventaire et le rendu 3D avec deux clients.


Dans /hud ou /hudc, déplacer le cadre du radar puis relâcher pour recaler le fond et les blips. Le radar natif se masque pendant le glissement. Laisser la grande carte fermée pour voir le résultat.

## Confidentialité au démarrage

Le HUD attend la réponse du serveur avant d’afficher le radar, le guidage, les adresses et les notifications. Après les trois tentatives, il utilise le profil local du serveur si disponible. Sans réponse ni cache, la position reste masquée jusqu’à la réception du profil ou à un enregistrement explicite via /hud. Un profil neuf confirmé vide remplace le cache précédent. Les autres ressources et le menu pause GTA restent indépendants.

Le dôme F9 respecte la réduction des animations et le mode performance. F7 lit le pourcentage et les litres estimés sur le même échantillon de carburant.

## Réglages du HUD

Ouvrir `/hud` en jeu ou appuyer sur H dans l’aperçu. Choisir une rubrique à gauche et une scène en haut. Déplacer le panneau par son titre pour dégager la vue. Pour ajuster un module, cliquer sur son nom et utiliser les flèches (1 px) ou Maj + flèches (10 px). Les curseurs gardent leur fonctionnement clavier habituel.

Affichage regroupe les modes et les unités. Confort regroupe la lisibilité et la confidentialité. Profils auto associe les profils aux situations. Ctrl + Z et Ctrl + Y annulent et rétablissent les modifications. Échap abandonne la session. Enregistrer conserve les changements.

## Modes et préférences

- F10 ou /sm_photo masque temporairement le HUD Silvermoon et le radar natif. Répéter pour les rétablir. /hud quitte le mode photo. Le réglage PhotoKey est modifiable dans config.lua.
- Les trois boutons de /hud ajustent le comportement du profil sélectionné. Immersif privilégie le jeu à pied, réserve la boussole au guidage et réduit le compteur. Équilibré utilise les seuils intelligents. Complet affiche en continu les jauges disponibles, sauf armure vide et oxygène hors immersion. Les préférences individuelles restent prioritaires.
- Le mode streamer masque le radar, les rues, le quartier, le guidage et toutes les notifications Silvermoon dans les trois profils. Activer et vérifier avant de diffuser. Les menus GTA et autres ressources gardent leurs propres affichages.
- Confort et confidentialité regroupe la réduction des animations, le contraste, le texte de 90 à 120 %, les notifications de 2 à 8 s, la prévention des chevauchements et le mode performance. Ce dernier atténue les effets et espace les relevés. Le positionnement automatique concerne les quatre modules principaux et reste limité par la place disponible.
- Profils automatiques associe un emplacement à une catégorie de véhicule, à la marche ou à un format d’écran. Le contexte a priorité sur la résolution, puis le profil manuel prend le relais. Les écrans au format 2∶1 ou supérieur ont leur propre règle. Le profil sélectionné en enregistrant sert de profil manuel. L’éditeur suspend les règles. Le partage d’un profil ne transfère ni les règles ni le mode streamer.
- Le format KVP accepte les anciens profils et limite le paquet des trois profils à 8 192 octets. Déployer ensemble le client et le serveur.


## Immersion et confort

- Maintenir F7 affiche aussi la rue complète et le quartier. La fiche disparaît en 250 ms. Les besoins inconnus restent absents. Une armure à zéro figure uniquement dans les détails.
- À moins de 1 km/h pendant 3,5 s en voiture ou à moto, le mode intelligent estompe le rapport et le régime. Le compteur garde sa largeur. Un moteur en défaut ou un niveau de carburant bas conserve la vue complète.
- En combat, les tirs, la visée, la mêlée ou la perte de points de vie ou d’armure donnent la priorité aux jauges de protection pendant 6 secondes. Les besoins critiques restent visibles. Les réglages de visibilité individuels restent prioritaires.
- Le téléphone libère le coin du compteur. Un inventaire ouvert, la mort ou une prise en charge médicale masquent le HUD et le radar pour laisser la place à l’interface dédiée. Les cinématiques natives masquent également le HUD.
- Dans /hud, ouvrir Voix pour décocher Dôme vocal. Le réglage est enregistré par profil. Le cercle et la sphère suivent la distance Mumble avec une transition de 220 ms. F9 sur le serveur de test, raccourci configuré dans pma-voice sur un serveur RP.

### Intégration cliente

Les clés booléennes de LocalPlayer.state sont définies dans Config.ContextKeys. Par exemple, invOpen active le mode inventaire. Si le script tiers ne renseigne aucune clé compatible, appeler cet export depuis ses gestionnaires d’ouverture et de fermeture.

```lua
exports.silvermoon_hud:SetContext('phone', true)
exports.silvermoon_hud:SetContext('phone', false)
```

Utiliser phone, inventory ou medical selon la ressource. Chaque ressource libère son propre état à la fermeture ou à son arrêt. Les autres états actifs restent prioritaires. Le HUD ne modifie ni les données médicales ni le focus des interfaces tierces.


## Réglage Équilibré par défaut

Le HUD intelligent et le verre dynamique sont actifs à la première connexion et après réinitialisation. Les profils existants conservent leurs positions, leurs coefficients de taille et leurs options. Dans /hud, le curseur à 100 % correspond au nouveau gabarit. La base générale est à 80 % du dessin initial, avec des dimensions spécifiques à 1080p pour la carte (190 px à pied, 225 px en véhicule), le logo (40 px) et le compteur rond (135 px, groupe de 185 × 192 px avec les témoins) et les jauges du personnage (une colonne de 34 px). Les dimensions suivent la résolution et les marges de sécurité.

La transition du radar dure 220 ms. Désactiver le HUD intelligent garde la carte à sa taille véhicule et affiche les jauges disponibles. F7 maintenue révèle les valeurs masquées par le mode intelligent. La ceinture détachée apparaît à partir de 5 km/h sans notification et disparaît une fois bouclée. Le lissage de la vitesse affecte uniquement les chiffres affichés. Les alertes et le régulateur conservent les valeurs du jeu.

## Microphone dynamique

L'onde s'anime quand FiveM détecte la parole. La portée apparaît pendant la parole et pendant 3 secondes après un changement de distance. Le HUD lit la distance de pma-voice ou, à défaut, la portée Mumble native. Sans distance exploitable, aucune valeur en mètres n'est inventée. L'animation indique une activité vocale et ne mesure pas le volume sonore.

Dans l'aperçu autonome, maintenir M pour parler et appuyer sur R pour tester les trois portées. Sur le serveur de test Silvermoon, F9 change la distance native entre 1,5 m, 3 m et 6 m. Un dôme local centré au sol apparaît pendant 1,5 s à chaque changement de mode vocal. Config.VoiceDomeMs règle cette durée en millisecondes, 0 désactive le dôme.

## Boussole intégrée

Le repère fixe au centre du bord supérieur du radar indique le cap. Les graduations défilent tous les 15° et les huit directions utilisent les abréviations françaises. Maintenir **F7** pour lire le cap en degrés. Le nord natif de GTA reste visible.

Dans **/hud → Carte → Boussole**, activer ou masquer la bande pour le profil sélectionné. Les profils existants la reçoivent par défaut. La boussole disparaît avec le radar, le menu pause, le grand radar et le mode cinématique.

La boussole suit la vue finale de la caméra toutes les 40 ms, y compris en vue arrière. Seuls les changements de degré sont transmis à la NUI. Pour suivre le personnage ou son véhicule, définir Radar.CompassSource = 'player' dans config.lua.

Dans la démo HTML, utiliser **←** ou **→** pour simuler une rotation. La carte illustrative reste fixe. Dans FiveM, contrôler les quatre directions à pied puis en véhicule et vérifier le passage de 359° à 0°.

## Nouveautés de la version 2.1

**GPS.** Poser un point sur la carte GTA. Quand un trajet est calculé, la capsule sous la carte indique la distance restante et, sur route, une durée estimée en minutes réelles à partir d'une vitesse moyenne lissée. La flèche et la distance du prochain carrefour s'affichent uniquement quand GTA fournit une manœuvre exploitable. L’heure d’arrivée est estimée en heure locale du PC, distincte de l’horloge GTA. Le recalcul est confié à GTA et remplace les consignes périmées. À moins de 18 m de la cible, la capsule revient à la rue sans supprimer le point du joueur. Config.JunctionZoom pilote le zoom progressif entre 160 et 25 m avant un virage. Le niveau revient à 100 en sortie si Radar.Zoom est désactivé. Maintenir F7 pour retrouver la rue. Le réglage `JunctionScale` permet d'ajuster la conversion de distance du carrefour selon le build utilisé. Vérifier la distance à une intersection connue avant déploiement.

**Limitations.** Le serveur fournit les vitesses en km/h. Aucun panneau ne s'affiche sans donnée. La valeur de l'export client `SetSpeedLimit` est prioritaire sur `LocalPlayer.state.speedLimit`, puis sur le tableau `Config.SpeedLimits` indexé par nom exact de rue. Réinitialiser la valeur lors d'un changement de zone. L'affichage suit l'unité choisie par le joueur.

**Compteurs.** Voiture et moto utilisent les rapports et le régime. La moto n'affiche pas la ceinture. En bateau, la vitesse passe en nœuds avec le cap. Avion et hélicoptère indiquent la hauteur au-dessus du sol en mètres, accompagnée du train d'atterrissage si disponible pour l'avion ou de la vitesse verticale pour l'hélicoptère. Le vélo montre l'endurance. Les scènes correspondantes sont disponibles dans `/hud`.

**Alertes.** Trois pulsations discrètes lors du franchissement des seuils. Santé, faim, soif et carburant à 10 % ou moins, ceinture détachée au-dessus de 30 km/h, moteur endommagé sous 40 % et dépassement d'une limitation connue. Le réglage Alertes du personnage contrôle les pulsations. Les couleurs de niveau restent actives.

**Notifications.** Trois capsules au maximum, regroupement des messages identiques pendant 3,5 secondes. Désactiver les notifications dans l'onglet Carte ou les adaptateurs automatiques dans la configuration si un autre script affiche déjà ces opérations. Les notifications ne déclenchent aucune transaction.

Les adaptateurs écoutent les changements de compte et de stock standard ESX (différence entre deux valeurs connues), les variations d'argent de QBCore et les événements ItemBox de qb-inventory. Les événements disponibles dépendent des versions et de l'inventaire utilisé. Pour les achats nommés, Qbox, ox_inventory ou un système personnalisé, déclencher après confirmation de l'opération l'un des appels suivants. Éviter de doubler un événement déjà écouté.

```lua
-- Côté client
exports['silvermoon_hud']:Notify('Achat · Bouteille d’eau', 'item')
exports['silvermoon_hud']:SetSpeedLimit(70)
exports['silvermoon_hud']:SetSpeedLimit(nil) -- fin de la zone

-- Côté serveur, dans le gestionnaire qui connaît le joueur
TriggerClientEvent('silvermoon:notify', source, 'Paiement reçu  + 250 $', 'money')
```

**Démo HTML.** T ouvre la barre. La touche 0 fait défiler les compteurs. G bascule le guidage, A simule les alertes, B la ceinture et N une notification. Répéter N pour tester le regroupement. La démonstration utilise des données fictives. Les tests ont couvert les interactions dans Chromium et les scénarios Lua simulés, sans connexion à un serveur de jeu.

## Nouveautés de la version 2

- **Verre dynamique** — les reflets et le contraste évoluent avec l'heure du jeu. Option désactivable dans `/hud`.
- **HUD intelligent** — l'armure vide disparaît. La vie apparaît dès la première blessure, la faim et la soif à 40 % ou moins (`Config.SmartNeeds`). Les jauges passent à l’ambre à 20 % et au rouge à 10 % (`Config.Warning`, `Config.Critical`). Une fois rétablies, la santé et les jauges de besoins restent visibles 4 secondes (`Config.RecoveryMs`). Le compteur conserve sa taille à l’arrêt. Les cinématiques natives masquent le HUD.
- **Compteur** — les chiffres restent fixes et la vitesse est actualisée sans défilement. Les animations respectent la préférence de réduction des mouvements.
- **Focus** — maintenir **F7** pour voir les valeurs disponibles, la portée, le quartier, la date et l'heure du jeu. La quantité en litres est une estimation à partir de la capacité du véhicule. Modifier `FocusKey` ou réassigner la touche dans FiveM.
- **Éditeur** — choisir un module puis tirer la poignée bleue horizontalement. La grille de 12 pixels et les guides centraux sont désactivables. Verrouiller un module fixe sa position, sa taille et son opacité. Ctrl+Z et Ctrl+Y annulent ou rétablissent les modifications de la session.
- **Profils** — trois emplacements par joueur. Enregistrer valide les modifications des trois profils. Réinitialiser agit sur le seul profil sélectionné. Transférer permet de copier le profil courant ou de coller puis importer un code JSON. Utiliser Ctrl+C si la copie automatique est indisponible.
- **Aperçu** — essayer la conduite, l'arrêt ou l'immersion dans l'éditeur. Hors jeu, ouvrir le HTML et maintenir ↑ ou ↓ pour accélérer ou ralentir. H ouvre le menu. F7 fonctionne aussi en démonstration.

Pour mettre à jour la version 1, conserver le nom du dossier et reporter les réglages personnalisés dans le nouveau fichier de configuration. L'ancienne disposition est reprise dans le premier profil.

Ressource FiveM avec radar GTA V natif et interface NUI locale. Aucune compilation, base SQL ou police distante. Le logo WebP vient du fichier Silvermoon fourni. Les icônes Lucide sont incluses avec leur licence. Le pictogramme de ceinture est spécifique à ce HUD.

## Installation

1. Extraire le dossier `silvermoon_hud` dans `resources/[local]/`. Vérifier que `fxmanifest.lua` est directement dans ce dossier.
2. Désactiver les anciens affichages HUD et les scripts qui pilotent en continu la position, le masque ou le zoom du radar. Si un autre script gère la ceinture ou le régulateur, utiliser les adaptateurs ci-dessous.
3. Ajuster `config.lua`. Le mode `auto` cherche Qbox, puis QBCore, puis ESX. Sans framework, la ressource utilise les natives et les données locales disponibles.
4. Ajouter cette ligne dans `server.cfg`, après le framework, le système de besoins, le carburant et pma-voice.

```cfg
ensure silvermoon_hud
```

Sur un serveur déjà lancé, exécuter `refresh` puis `ensure silvermoon_hud` dans la console serveur. Après modification de la configuration, utiliser `restart silvermoon_hud`.

## Commandes

| Commande ou touche par défaut | Utilisation |
| --- | --- |
| `/hud` | Ouvrir les réglages, y compris en mode cinématique. |
| Glisser un module | Déplacer le bloc. La rue suit la carte. Les jauges suivent la carte jusqu'à leur premier déplacement manuel. |
| Glisser l'en-tête | Déplacer la fenêtre de réglages pour libérer une zone. |
| Enregistrer | Appliquer les changements. Les modes minimaliste et cinématique prennent effet à la fermeture. |
| Échap ou croix | Annuler les changements en cours. |
| Réinitialiser puis Enregistrer | Rétablir les réglages par défaut. |
| B ou `/sm_belt` | Boucler ou déboucler la ceinture. En mode interne, elle bloque la sortie et désactive la projection native par le pare-brise. |
| Y ou `/sm_cruise` | Régulateur côté conducteur à partir de 30 km/h. Couper avec la même touche, le frein ou le frein à main. |

Les touches sont réassignables dans les paramètres FiveM. Le régulateur agit sur l'accélération. Il ne freine pas en descente, ne suit pas les véhicules et se coupe notamment en cas de collision, de perte importante de vitesse ou de changement de conducteur.

Les préférences sont conservées en KVP serveur par licence, avec l'identifiant FiveM en secours et un cache client. Elles sont communes aux personnages d'une même licence. Le serveur ne reçoit que les demandes de chargement et les sauvegardes. Les écritures rapprochées sont regroupées sur 500 ms. Le dernier réglage valide est enregistré, y compris à la déconnexion et lors d'un arrêt normal de la ressource. Conserver le nom de la ressource pour retrouver les données.

## Sources de données

| Option | Comportement |
| --- | --- |
| `Framework = 'esx'` | Utilise `esx_status:getStatus` et `esx_status:onTick`. Le champ `percent` est prioritaire. Pour un champ `val`, régler `EsxStatusMax` à la valeur maximale du serveur. |
| `'qbcore'` | Lit les métadonnées de `qb-core`, les mises à jour du joueur et `hud:client:UpdateNeeds`. |
| `'qbox'` | Lit `qbx_core`, les state bags `hunger` et `thirst` et les événements de mise à jour. |
| `'standalone'` | Utilise les state bags locaux ou l'export `SetNeeds`. Les valeurs absentes sont masquées en jeu. |
| pma-voice | Les points éclairés représentent la portée. L'onde s'anime quand FiveM détecte la parole. Régler `VoiceModes` si le nombre de portées diffère de trois. Sans pma-voice, la portée par défaut est intermédiaire. |
| `Fuel = 'native'` | Lit `GetVehicleFuelLevel`. La capacité par défaut vaut 100. Choisir `'state'` pour `Entity(vehicle).state.fuel` ou le nom d'une ressource exposant `GetFuel(vehicle)` en pourcentage. Repli sur la native en cas d'indisponibilité. |
| `Belt` et `Cruise` | `'internal'` active les commandes. `'external'` lit les booléens `LocalPlayer.state.seatbelt` et `LocalPlayer.state.cruise`. `'off'` désactive la fonction. |

Une ressource cliente peut également transmettre directement les données. Pour la ceinture et le régulateur externes, transmettre chaque changement, y compris le retour à `false`. Les exports ont priorité sur les state bags pour le trajet.

```lua
exports['silvermoon_hud']:SetNeeds(78, 64) -- faim puis soif, de 0 à 100
exports['silvermoon_hud']:SetSeatbelt(true)
exports['silvermoon_hud']:SetCruise(false)
```

La troisième capsule regroupe deux jauges indépendantes. La première correspond à la faim, la seconde à la soif. La course à pied ne déclenche aucune jauge. L’oxygène apparaît en immersion. Adapter `BreathSeconds` aux éventuelles modifications de capacité respiratoire et `HealthBase` au modèle de santé du serveur.

Le mode minimaliste conserve la vie, les besoins critiques, les jauges contextuelles, la voix et un compteur réduit selon les éléments activés. Le mode cinématique masque les modules et le radar natif. Pour placer le compteur à pied, sélectionner la scène Conduite.

## Radar et rendu

Le fond GTA est ajusté indépendamment du masque et des blips. Le préréglage de `Radar.BackdropInsets` est estimé sur la capture de New Empire Way. Les quatre marges internes sont exprimées en fractions du rectangle natif. Mettre les quatre valeurs à zéro rétablit le calcul 2.9.1.

Si un bord du fond reste en retrait, `/radarfit droite 2` étend ce bord de 2 % du côté de la carte. Utiliser gauche, droite, haut ou bas avec un entier signé. Une valeur négative rentre le bord. La correction cumulée est limitée à ±25 % par bord et enregistrée localement par serveur et résolution. `/radarfit reset` rétablit le préréglage. Utiliser la disposition Silvermoon pour ajuster.

Le masque GTA et le zoom natif sont actifs par défaut. Les options Radar.CustomMask et Radar.Zoom permettent de réactiver les personnalisations. Si la carte reste invisible, /radargta bascule sur la disposition GTA d’origine et masque le cadre. Répéter pour revenir. GTA continue de dessiner le joueur, le nord, les rues, les blips et les itinéraires. La teinte bleu nuit s'applique sur la carte existante. Les fonds de carte multicolores personnalisés et les blips gardent leurs propres couleurs. Pour une base monochrome, garder les tuiles grises de GTA. Aucune tuile propriétaire n'est livrée. La couleur modifiée est celle du point de passage GTA. Les itinéraires imposés par des missions ou d'autres scripts peuvent définir leur propre couleur.

La position est convertie depuis le cadre NUI vers les coordonnées GTA en tenant compte des zones de sécurité. `Radar.Calibration` ajuste au besoin le contenu natif par rapport au cadre. Les décalages `x` et `y` sont des fractions du côté, positives vers la droite et le bas. `width` et `height` sont des multiplicateurs. Commencer par vérifier qu'aucune autre ressource ne repositionne la carte. L'opacité du module règle le verre, le cadre et la rue. Les tuiles natives restent gérées par GTA.

`GlassBlur = false` utilise le verre simulé via dégradés, ombrages et reflets. Le navigateur NUI ne dispose pas forcément d'une image du jeu derrière la page. Pour essayer le flou CSS, activer `GlassBlur`. Revenir à `false` en cas de fond noir. Le CSS conserve le rendu simulé si le filtre est indisponible.

## Aperçu et vérifications

Ouvrir `html/index.html` directement depuis le disque dans Chrome ou Edge. La bannière et la carte illustrative sont réservées à cette démonstration et exclues des fichiers NUI du manifeste. Touche H pour les réglages, V pour le véhicule, M maintenue pour parler, K pour l’armure et O pour l'oxygène. Le stockage de démonstration est indépendant de FiveM.

Les essais hors jeu ont couvert la géométrie des modules, six formats de 1280 × 720 à 5120 × 1440, les réglages et les échanges NUI simulés. Le code Lua a été vérifié avec un interpréteur compatible Lua et des natives simulées. Aucun test sur un serveur GTA V réel ni mesure de charge en production n'a été effectué.

### Contrôles de la version 1.0.1

- Les noms des fonctions Lua ont été comparés aux déclarations natives et au planificateur de l'installation FiveM locale. Les paliers de zoom sont limités à la plage documentée de 0 à 200.
- Les tests Chromium ont simulé des échanges lents ou interrompus pendant le déplacement du radar. Les jauges automatiques se placent à gauche si l'espace à droite est insuffisant.
- Un profil produit dans Chromium a été relu par le code Lua avec le décodeur JSON de FiveM et des KVP simulés. Les tests incluent les sauvegardes successives, la reconnexion, les profils invalides, la déconnexion et l'arrêt de la ressource.
- Les scénarios Lua couvrent également les changements de véhicule, la ceinture externe, le régulateur, la mort, les rapports P/N/R, le menu pause, le retour après déconnexion du personnage et la restauration du radar.

### Validation en jeu

Avant mise en production, vérifier sur le serveur cible les points suivants.

- Définir un point GPS, vérifier les quatre angles du radar, les blips, le nord et le zoom à 40, 85 et 140 km/h. Essayer aussi le menu pause et le grand radar.
- Contrôler les besoins après connexion, la nage, le sprint, les portées pma-voice et le changement de personnage.
- Essayer la marche arrière, les phares, le carburant, la ceinture, la coupure du régulateur au freinage, puis la sortie du véhicule.
- Déplacer les modules, enregistrer, se reconnecter et vérifier leur position après changement de résolution ou de zone de sécurité.
- Observer `resmon 1` à pied et en voiture. Les fréquences de lecture sont dans `Config.Interval` en millisecondes. Les mises à jour NUI de jeu ne transmettent que les champs modifiés après initialisation.

## Compteur circulaire 2.10.0

Dans /hud → Véhicule, choisir Standard, Minimaliste ou Sport. « Simuler la conduite » anime le cadran dans l’éditeur. Revenir en direct avant de comparer au véhicule réel. Les réglages sont enregistrés avec chaque profil. Le mode global minimaliste ou immersif simplifie aussi le cadran. Le réglage de performances se trouve dans Confort. Les animations réduites priment sur l’intensité locale.

Le cadran standard mesure 135 px à 1080p. L’ancrage réserve 2,5 % à droite et 4 % en bas, sous réserve de la zone sûre GTA et des positions personnelles. La moto utilise 86 % de cette taille. Les véhicules spéciaux conservent leurs données dédiées. En vélo, couper Données spéciales pour la vitesse seule.

### Essai dans le HTML autonome

| Commande | Simulation |
|---|---|
| ↑ / ↓ | Accélérer, freiner et changer de rapport |
| I / U | Inverser le sens de marche / varier le régime seul |
| J / L / X | Clignotant gauche / droit / feux de détresse |
| B / F | Ceinture / carburant en réserve |
| D / C | Alterner 70 et 130 km/h / régulateur |
| A / E / P | Panne et alertes / électrique / ajouter 1 km |
| 0 / V / H | Catégorie / entrée et sortie / configuration |

### Branchement en jeu

- Le régime provient de GetVehicleCurrentRpm. Les flèches lisent GetVehicleIndicatorLights avec la phase du tableau de bord lorsqu’elle est disponible. La limitation provient du guidage existant, de Config.SpeedLimits ou de l’export SetSpeedLimit en km/h. Un dépassement de plus de 3 km/h par défaut colore uniquement le bord du panneau. Sans donnée, aucun panneau.
- Config.Fuel conserve son rôle. Le modèle électrique est détecté selon la native disponible, Config.ElectricModels ou l’état electric. Pour un véhicule électrique, fournir charge en pourcentage si la ressource de carburant ne l’expose pas. L’arc de puissance reste masqué sans donnée. La ressource de boîte peut publier manualTransmission dans l’état du véhicule.
- Config.ReadDashboard(v) est une fonction cliente facultative appelée environ toutes les 400 ms. Elle renvoie une table contenant les champs connus parmi km, electric, charge, power, manual, gear, limiter, temperature, batteryLow et turbo. Donner charge, power et turbo en pourcentage, temperature en °C, gear en entier positif ou R, N, P. Pour une ressource cliente, vérifier son état avant l’appel à son export. Ne pas bloquer cette fonction.
- La ceinture utilise les commandes et exports existants. L’alerte sonore est désactivée initialement. Une fois activée elle se déclenche au passage à 5 km/h sans ceinture ou au détachement en mouvement, avec un délai de 10 s entre deux sons. Le témoin reste visible à l’arrêt en Standard. Le carburant passe à l’orange à 20 %, au rouge sous 10 % et pulse sous 5 %.
- Trois voyants contextuels au maximum, en priorité moteur endommagé, surchauffe, frein à main, batterie et ouvrants. Le mode Sport indique la montée de rapport dès 90 % si le rapport supérieur est disponible. Le turbo et la température courante apparaissent si la donnée existe et qu’une place reste libre.

### Kilométrage du garage

Le compteur recherche km dans l’adaptateur puis l’état numérique du véhicule nommé par Config.OdometerKey, par défaut odometerKm. En l’absence de ces sources, le suivi serveur facultatif peut alimenter silvermoonKm. Sans source, la capsule reste masquée. Les chiffres de démonstration sont réservés au HTML et aux scènes de l’éditeur.

Pour un garage OneSync sans compteur existant, activer Config.TrackMileage et appeler côté serveur après chaque création du véhicule et après un redémarrage de la ressource, pour les véhicules encore sortis.

```lua
local ok = exports.silvermoon_hud:TrackVehicle(vehicle, tostring(vehicleId), initialKm)
```

Utiliser le handle serveur du véhicule et un identifiant unique de base de données stable, de 1 à 96 lettres, chiffres, tirets, deux-points ou soulignements. Le premier enregistrement exige un kilométrage connu, 0 uniquement pour un véhicule neuf. Un identifiant déjà utilisé par un autre véhicule est refusé. Un enregistrement existant est restauré depuis les KVP du serveur. Distance estimée par positions espacées d’une seconde avec conducteur, en ignorant les sauts de plus de 145 m/s. Sauvegarde toutes les 30 s, à la suppression ou à l’arrêt propre. Réserver cette estimation à l’affichage RP.

## Dynamic Voice V2 · 2.11.0

Dans /hud → Voix, ouvrir **Microphone et communications**. Le mode Dynamique est le réglage initial. Minimaliste garde le pictogramme, l’heure et le logo. Complet ajoute la distance au repos et le canal lorsqu’il est disponible. La position, la taille et l’opacité s’appliquent au groupe. Le format, les secondes, la couleur, les reflets, les animations, le délai de fermeture et les options de confidentialité sont propres à chaque profil.

### Essayer les états

Dans le fichier HTML ouvert dans un navigateur, H → Voix → Essai vocal donne accès à toutes les scènes, y compris les appels et la reconnexion. Hors du panneau, maintenir M pour parler et appuyer sur R pour changer la portée. Les valeurs sont simulées dans cet aperçu uniquement.

Maintenir F11 en jeu pour les détails. La commande +sm_voice_info est réassignable dans FiveM, avec Config.VoiceInfoKey pour la touche initiale. Les ressources livrées ne déclarent aucun autre usage de F11. Vérifier les raccourcis des ressources ajoutées par le serveur. Dans un navigateur, préférer « Informations » dans le simulateur pour éviter le raccourci plein écran. F7 conserve la fiche générale et F9 le dôme du laboratoire.

### Sources et priorités

L’ordre est déconnexion, émission, micro coupé, appel, changement de portée, réception, parole et repos. Une portée modifiée reste annoncée 3 s. La parole maintient la capsule ouverte 400 ms après le dernier mot, réglable de 0 à 1 200 ms. L’onde procédurale réagit à l’activité. Les neuf barres ne mesurent pas l’amplitude audio. Sans portée exploitable, la distance reste absente.

Le module lit la proximité de pma-voice ou Mumble, NetworkIsPlayerTalking et, après connexion confirmée, les interruptions prolongées de Mumble. Le silence seul ne déclenche aucune alerte. Il utilise les états radioChannel et callChannel de pma-voice ainsi que les événements radioActive, setTalkingOnRadio, syncRadioData et removePlayerFromRadio sous le préfixe pma-voice. Les canaux sont présentés en MHz. Si le serveur utilise des identifiants internes, fournir la fréquence publique via l’adaptateur radio ou désactiver son affichage. Un appel détecté par le canal seul est chronométré à partir de sa détection.

### Adaptateurs optionnels

Les exports clients ci-dessous appartiennent à silvermoon_hud. Les appeler depuis la ressource concernée à chaque changement avec l’état complet connu. Omettre les champs inconnus. Passer nil pour rendre la main à la détection automatique. Ne transmettre un indicatif ou un contact que si le personnage y a accès.

```lua
exports.silvermoon_hud:SetMicrophone({
    index = mode, distance = metres, changed = rangeChanged,
    talking = talking, muted = muted, connected = connected
})
exports.silvermoon_hud:SetRadioStatus({
    channel = frequencyMHz, transmitting = transmitting,
    receivers = count, authorized = allowed, speaker = allowed and callsign or nil
})
exports.silvermoon_hud:SetPhoneCall({
    status = status, elapsed = seconds, muted = muted,
    authorized = allowed, contact = allowed and contact or nil
})
```

Le téléphone envoie incoming, active, waiting ou ended. L’option des indicatifs radio est désactivée initialement. Aucun nom de joueur n’est recherché. Le mode streamer masque la radio, les contacts et la fiche détaillée. Le micro coupé exige un état explicite fourni par une ressource.

Config.ReadRPClock accepte une fonction cliente renvoyant une table avec hour, minute, second et date. Par défaut, le HUD lit l’heure GTA. L’heure réelle vient de l’horloge locale. Les statistiques serveur sont demandées à la pression de la touche, avec limitation des requêtes. Le serveur lit l’effectif, sv_maxclients et le ping du demandeur. Aucun flux permanent de statistiques.


## GPS et inconscience · 2.12.0

Dans le serveur local, utilisez `/trajet` puis manquez un virage. La distance routière reste visible quand GTA fournit une longueur valide, même en l’absence de consigne. Si la longueur disparaît, le HUD indique la distance horizontale « à vol d’oiseau » et retire l’heure d’arrivée. La rue de destination est celle du point GPS le plus proche identifié par GTA. L’heure locale est une estimation calculée à partir de la vitesse lissée.

### Essai rapide

- En jeu, à pied, lancez `/coma` dans le laboratoire uniquement. Le lancement utilise OneSync et désactive la réapparition automatique de spawnmanager. Gardez cette ressource de test hors production.
- G envoie la position aux EMS en service dans la même instance. La confirmation reste cinq secondes à gauche. Aucun renvoi périodique. Sans destinataire, le HUD l’indique.
- H masque ou réaffiche l’interface. La caméra reste verrouillée pendant le coma. Dans `/hud → Confort → Écran d’inconscience`, ajustez le flou, les pulsations, la taille, l’opacité et le lieu. Le mode streamer masque le lieu.
- Les deux délais commencent ensemble. Après 5 min, maintenez E pendant 3 s pour rejoindre l’hôpital. À 15 min le transfert est automatique. Les soins proches suspendent ces deux possibilités pendant 180 s maximum à partir du premier soin. Le départ du médecin lève le verrou. Les horloges continuent pendant les soins.
- Pour tester à deux, le secouriste doit avoir le métier ambulance ou ems en service, ou l’autorisation ACE `silvermoon.ems`. Après G, tapez `/ems 12 route` en remplaçant 12 par l’ID serveur du patient. Puis à moins de 7 m, utilisez `/ems 12 place`, `/ems 12 soins`, `/ems 12 stable`, `/ems 12 transport` ou `/ems 12 rea`. La commande `/ems 12 annuler` libère la prise en charge.
- Dans Silvermoon_Apercu.html, F4 ouvre la simulation. Tab affiche les états EMS, le choix du temps écoulé et la vitesse. Échap ferme. Le décor de démonstration est statique. La caméra en jeu filme le personnage et son environnement réels.

### Intégration serveur

`Config.DeathScreen` dans config.lua regroupe les délais, le rayon, les métiers, la caméra, les touches par défaut et les coordonnées de l’hôpital. Les raccourcis remappés dans FiveM peuvent différer des lettres de l’interface. Régler Enabled sur false pour laisser toute l’interface à une autre ressource.

En standalone avec OneSync, le serveur vérifie la santé du ped avant ouverture. Il conserve l’heure initiale par licence ou identifiant FiveM en KVP. La reconnexion conserve le délai mais libère l’affectation du médecin. Pour un serveur multicharacter, adapter la clé au personnage. Le HUD ne gère ni frais ni inventaire.

En mode auto, la présence d’une ressource médicale de la liste Resources bascule en mode external. **Le branchement serveur de votre script médical est alors nécessaire.** Les métiers ESX, QBCore et Qbox sont détectés séparément. Éviter deux caméras ou deux systèmes de réapparition concurrents. Un simple contexte client medical masque le HUD sans créer de dossier serveur.

1. À l’inconscience validée par le script médical, appeler côté serveur `local id = exports.silvermoon_hud:BeginComa(sourcePatient)`. Conserver cet identifiant et rétablir le lien après redémarrage.
2. Écouter l’événement serveur local `silvermoon:medical:alert` avec patient, id, coordonnées. Après réception effective du dispatch, appeler `exports.silvermoon_hud:MedicalStatus(patient,id,nil,'received')`. Utiliser ensuite l’ID serveur du médecin et les étapes de la commande EMS. Valider ses droits dans votre adaptateur.
3. Écouter `silvermoon:medical:hospital` avec patient et id. Effectuer le transfert dans votre script et appeler `exports.silvermoon_hud:FinishComa(patient,id)` après transfert ou réanimation réussie. En mode external, rea indique le début du geste. Seul le script médical rétablit la santé et termine le dossier. Prévoir un traitement idempotent et la reprise sur erreur dans ce script.
4. L’événement local serveur `silvermoon:medical:closed` fournit patient, id et motif. Ne pas exposer les appels d’autorité aux clients.

### Recette en jeu restante

Vérifier sur le build du serveur le sens et l’échelle des virages, la disparition du GPS à destination, la caméra contre un mur et dans un véhicule, le rendu du flou selon les réglages graphiques et le retour des commandes après réanimation. Tester à deux la proximité, la perte de connexion, le transport et la restauration des états métier.

## 2.12.2 · Aucun écran après la mort

Sur le serveur local, le HUD disparaissait sans message. Le test Lua reproduit un refus silencieux si la session ne fournit ni licence ni identifiant FiveM. Cette cause reste à confirmer pour la capture du joueur.

En mode autonome, le client affiche immédiatement l’inconscience. Le serveur vérifie la santé avant d’autoriser l’appel et les délais de 5 et 15 min. Sans identifiant, le dossier reste en mémoire uniquement jusqu’à la déconnexion. Une panne de caméra laisse l’écran accessible. Si l’attente se prolonge, F8 indique la dernière raison connue du serveur, ou l’absence de confirmation.

Dans le laboratoire, ouvrir F8 puis utiliser `connect 127.0.0.1:30130` pour l’instance de correction. La relancer si nécessaire avec `Silvermoon_Test/Correctif.cmd`. Le lanceur principal reste sur le port 30129. Une instance déjà démarrée doit recharger la ressource pour appliquer les fichiers mis à jour.

Vérification en jeu à terminer avec /coma puis une mort naturelle, suivies du retour à l’hôpital. Si « Serveur en attente » persiste, relever la ligne [Silvermoon] dans F8.

## 2.12.3 · Appel unique et biens conservés

G enregistre une seule alerte. Le serveur bloque les doublons, même après une minute. Si un soignant interrompt sa prise en charge, le joueur peut appeler de nouveau. La confirmation apparaît cinq secondes à gauche si les notifications sont autorisées. Le mode streamer la masque.

Sans EMS, les étapes de secours disparaissent. Le transfert volontaire reste possible après 5 minutes et le transfert automatique intervient à 15 minutes hors soins. Le mode autonome ne prélève ni objets ni argent. En mode externe, le troisième argument de `silvermoon:medical:hospital(patient, id, noLoss)` indique la protection. Si noLoss est vrai, le script médical doit ignorer les frais et la suppression de biens avant de confirmer le transfert. Le quatrième argument de `silvermoon:medical:closed` transmet la même décision. Le HUD ne peut pas annuler un retrait déjà effectué par un autre script.

Le tracé ECG s’anime pendant l’inconscience. Réduction des animations et mode performance le figent. À partir de 50 % de flou, le client ajoute le flou plein écran de GTA à la profondeur de champ. À 0 %, les effets gérés par le HUD sont désactivés. Le rendu HTML simule cet effet.


## 2.12.4 · P1 de l’écran d’inconscience

Le voile périphérique respire sur deux passages du tracé ECG sans déplacer les textes. Le décor perd ses couleurs sur 1,8 s puis retrouve sa netteté et ses couleurs sur 1,1 s au réveil. Un filtre GTA déjà actif conserve la priorité. Les modes performance et animations réduites désactivent la pulsation visuelle et les transitions de couleur.

Dans Config.DeathScreen, Breathing active le voile, Desaturation règle la perte de couleur de 0 à 1 (0,68 par défaut), HideReticle masque le viseur GTA et HideChat émet le signal médical de masquage. Depuis 2.13.0, le thème masque le chat standard en permanence. Pour un chat personnalisé, écouter l’événement client silvermoon:medical:hideChat avec un booléen. Les viseurs dessinés par une autre ressource restent indépendants.
