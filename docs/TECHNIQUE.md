# Documentation technique

## Organisation du code
```
src/
  main.ts              création du jeu Phaser, adaptation à l'écran
  config/              dimensions, profondeurs, formules d'équilibrage
  data/                tables : héros, ennemis, territoires, améliorations, colonies, équipements, succès
  core/                bus d'évènements, chargement des assets
  systems/             sauvegarde, statistiques, économie, vagues, progression
  entities/            acteur, ennemi, héros, invocation, archer, château
  combat/              simulation, projectiles, 33 compétences, 8 attaques de boss
  effects/             effets, particules, décor à plusieurs plans
  audio/               musique en fondu, effets avec limite de voix
  scenes/              Boot, Load, Title, Game (combat), Ui (par-dessus), Sys (sauvegarde, son)
  ui/                  composants, affichage de combat et de camp, 9 menus, fenêtres, tutoriel
  gallery/             galerie des assets (galerie.html)
```
Les systèmes communiquent par `core/events.ts`. La simulation (`combat/battle.ts`) ne connaît pas les menus : elle annonce `won`, `lost`, `boss`, `wave`, et l'interface réagit.

## Repère et écrans
Hauteur logique fixe de 1080. La largeur suit l'écran, de 1440 (4:3) à 2560 (21:9), sans bandes noires. Les encoches sont évitées par `env(safe-area-inset-*)`. Sous 520 px de haut, les petits textes grossissent. En portrait, le jeu demande de tourner le téléphone.

## Format des planches
JSON Phaser « hash » et image WebP. Images nommées `<animation>_<n>`. Les métadonnées ajoutent :
```json
"meta": {
  "anchor": { "x": 0.5, "y": 0.80886 },
  "ppu": 88, "bodyHeight": 176,
  "anims": { "idle": { "frames": 6, "loop": true, "fps": 7 } }
}
```
`anchor` est le point posé au sol, en fraction du cadre complet. Toutes les images d'une planche partagent le même cadre (`sourceSize`), donc rien ne tremble d'une image à l'autre.

## Ajouter un héros
1. `tools/blender/heroes.py` : une fonction qui assemble le modèle et nomme son style d'animation.
2. `src/data/heroes.ts` : une entrée (statistiques, rareté, compétence, coût, vague de déblocage).
3. `src/combat/skills.ts` : une fonction si la compétence est nouvelle, sinon réutiliser une `kind` existante.
4. Lancer la fabrication ci-dessous pour ce nom, puis `npm test`.

Menus, recrutement, synergies et sauvegarde lisent la table : aucun autre fichier à modifier. Rien ne limite le nombre de héros.

## Équilibrage
Tout est dans `src/config/balance.ts`. `npm run simulation` fait jouer un joueur automatique et affiche chaque vague : résultat, durée, vie du mur, puissance, or. Serveur de développement requis, adresse dans la variable `URL`.
```
URL=http://localhost:5173/ node tests/simulation.mjs 50 0 1
#                                                   │  │ └ vague de départ
#                                                   │  └ irrégularité des achats
#                                                   └ durée réelle en secondes
```

## Sauvegarde
`localStorage`, clé `dernier-rempart.sauvegarde`, avec copie de secours. Écriture toutes les 8 secondes, après chaque vague et à la fermeture. Les champs manquants d'une ancienne version sont complétés au chargement. Pendant une absence, 10 heures au plus, les colonies produisent normalement et la garnison rapporte la moitié de l'or d'une vague par minute environ ; une absence reste due tant qu'elle n'a pas été créditée. Un code permet de transférer la partie.

Chaque lecture passe par `repair()` (`systems/save.ts`) : valeurs ramenées dans leurs bornes, identifiants inconnus écartés, objets portés une seule fois. Une sauvegarde illisible est mise de côté sous `dernier-rempart.sauvegarde.illisible` et la copie de secours prend le relais. Une seule fenêtre écrit à la fois : ouvrir le jeu ailleurs met la première en attente.

## Refabriquer les assets
Aucune étape n'est nécessaire pour jouer ou compiler : les fichiers finis sont dans `public/assets`. Pour les refaire, il faut Python 3.13 avec `bpy`, `numpy`, `scipy`, `pillow`, et un second environnement avec `torch` et `diffusers`. `W` désigne un dossier de travail.
```
python tools/blender/paint.py W/paint <nom>      rendu de base, 1024 px, et carte des pièces
python tools/blender/facemask.py W/paint <nom>   masque des yeux, du nez et de la bouche à protéger
python tools/diffusion/*_jobs.py …        files de peinture (JSON)
python tools/diffusion/props_layout.py W W/gen/q      gabarits de la végétation, des ruines et des nuages
python tools/diffusion/serve.py <modèle> W/gen/q      peinture SDXL
python tools/diffusion/upscale.py <modèle.pth> W      agrandissement des décors
python tools/blender/prep.py W/paint/<nom>       peinture nettoyée, visage d'origine fondu dedans
python tools/blender/sheets.py W/paint W/atlas 88 <nom>   planche animée
python tools/fx/skills.py W                      illustrations des 33 compétences
python tools/fx/fx.py W/fx ; python tools/ui/ui.py W/gen W/ui ; python tools/ui/logo.py …
python tools/audio/music.py public/assets/audio/music
python tools/audio/sfx.py public/assets/audio/sfx
python tools/pack_assets.py W public/assets <sections>    assemblage final
```
`pack_assets.py` signale par « EN ATTENTE » tout élément dont la version peinte manque.

## Contrôles
- `npm test` : présence de chaque fichier cité par les données, animations complètes, cadres identiques, sol stable, règles de vagues et d'achats, sauvegarde et réparation, affichage des nombres, textes des passifs.
- `npm run typecheck` : typage strict.
- `npm run test:jeu` : scénarios joués dans Chromium par de vrais clics (combat, pause, redimensionnement, coupure du réseau, sauvegardes abîmées, deux fenêtres, clavier, tactile, lisibilité des menus…). Adresse du jeu dans `URL`, navigateurs en parallèle dans `VOIES` (4 par défaut), chemin du navigateur dans `CHROMIUM` si besoin. On peut nommer un ou plusieurs scénarios :
```
npm run build && npx vite preview --port 4173 &
URL=http://localhost:4173/ npm run test:jeu
URL=http://localhost:4173/ node tests/jeu/regression.mjs defaite_et_revanche clavier
```
- `npm run test:affichage` : ouvre plus de 350 états d'écran (menus, fiches, fenêtres, messages, bataille, cas extrêmes) et mesure chaque texte, bouton et image réellement peints : chevauchements, débordements de cadre, textes trop petits ou écrasés, images déformées, éléments hors de l'écran. À lancer sur le serveur de développement (`npm run dev`). Options : tailles dans `TAILLES` (`m` = tactile), captures dans `PHOTOS`, partage du travail dans `PART` :
```
TAILLES=1920x1200,667x375m PHOTOS=captures node tests/jeu/affichage.mjs heros colonies
PART=1/3 TAILLES=1280x720 npm run test:affichage
```
- `python tools/verifier_pixels.py public/assets` : images coupées, vides, floues, pieds mal posés.
- `galerie.html` : contrôle visuel, avec affichage des ancrages.
