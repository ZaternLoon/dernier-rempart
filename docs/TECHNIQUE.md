# Documentation technique

## Organisation du code
```
src/
  main.ts              création du jeu Phaser, adaptation à l'écran
  config/              dimensions, profondeurs, formules d'équilibrage
  data/                tables : héros, ennemis, territoires, améliorations, colonies, équipements, succès, journal
  core/                bus d'évènements, chargement des assets
  app/                 application installée : invitation au plein écran, copie hors ligne
  systems/             sauvegarde, statistiques, économie, vagues, progression
  entities/            acteur, ennemi, héros, invocation, archer, château
  combat/              simulation, projectiles, 66 compétences, 8 attaques de boss
  effects/             effets, particules, décor à plusieurs plans
  audio/               musique en fondu, effets avec limite de voix
  scenes/              Boot, Load, Title, Game (combat), Ui (par-dessus), Sys (sauvegarde, son, arrivée des effets)
  ui/                  composants, affichage de combat et de camp, 11 menus, fenêtres, infobulles, tutoriel
  guide/               contenu du guide : pages, recherche, liens (l'écran est dans ui/menus/guide.ts)
  gallery/             galerie des assets (galerie.html)
```
Les systèmes communiquent par `core/events.ts`. La simulation (`combat/battle.ts`) ne connaît pas les menus : elle annonce `won`, `lost`, `boss`, `wave`, et l'interface réagit.

## Repère et écrans
Hauteur logique fixe de 1080. La largeur suit l'écran, de 1440 (4:3) à 2560 (21:9), sans bandes noires. Les encoches sont évitées par `env(safe-area-inset-*)`. Sous 520 px de haut, les petits textes grossissent.
Sur un téléphone tenu debout, l'affiche `#tourner` (`index.html`, `style.css`, `app/invite.ts`) couvre le jeu. Un appui demande le plein écran, puis le verrou en paysage : les navigateurs exigent un geste du joueur et n'acceptent le verrou qu'en plein écran. Rien n'est demandé au chargement. Là où le verrou n'existe pas (iPhone, iPad, Firefox pour Android avant la version 144) ou reste sans effet, l'affiche invite à tourner le téléphone et propose de jouer sans le tourner. Le plein écran porte sur toute la page, et non sur le seul canvas, pour que l'affiche, les messages et la fenêtre du code de sauvegarde restent visibles.

## Fluidité et mémoire
- **Premier chargement :** la scène « Load » n'attend que ce que montrent l'écran-titre et le camp. Les effets de combat (`loadFx()`, un tiers du poids) et la musique arrivent ensuite par « Sys ». Si le joueur entre avant leur arrivée, une barre remplace le bouton du titre. Un effet qui manque est redemandé par « Game », qui ne s'ouvre jamais sans eux.
- **Cadence :** à partir de 110 images par seconde environ, `main.ts` n'affiche qu'une image sur deux (60 sur un écran à 120). `fps.limit` de Phaser ne convient pas : il perd des images sur un écran à 60.
- **Textes :** `setText` et `setColor` redessinent le texte et le renvoient à la carte graphique, même sans changement. En bataille, comparer avant d'appeler, et ne pas écrire un nombre qui défile plus d'une fois toutes les `SAY` millisecondes (`kit.ts`).
- **Chiffres de dégâts :** `Fx.update()` les fait tous avancer, sans animation Phaser par chiffre.
- **Effets complets décochés** (`Fx.lite`) : moins de particules, de traînées et de chiffres à la fois, et les illustrations des menus sont rendues à chaque combat (`releasePictures()`).

## Infobulles et nombres entiers
À l'écran, `num()` abrège : « 35,4K ». `full(() => texte)` (`utils/format.ts`) évalue le même texte en écrivant ses nombres en entier : « 35 412 ». L'affichage et l'infobulle partagent donc une seule fonction et ne peuvent pas se contredire. Un nombre à décimales s'écrit avec `dec()` ou `pct()`, jamais avec `toFixed()`, pour en profiter.

`ui/tips.ts` décrit le contenu, `ui/components/bubble.ts` l'affiche. Pour expliquer un nombre : `tipZone(scène, x, y, largeur, hauteur, () => ({ name, big, lines }))`, posée avant les boutons qu'elle entoure ; ou `tip(objet, …)` sur un objet déjà sensible. Le contenu est relu tant que la bulle est ouverte.
- À la souris, la bulle s'ouvre au survol. Au doigt, un appui l'ouvre, le suivant la ferme.
- Un bouton garde son rôle : au doigt, il n'explique son prix que s'il est éteint ou trop cher (`tap`). La carte qui l'entoure donne toujours ce prix.
- La fiche d'un objet (`itemTip`) compare avant et après avec les calculs du jeu (`wearing`, `systems/stats.ts`), sans formule à part.

`npm run test:affichage` ouvre et mesure toutes les infobulles de chaque écran.

## Application installée
`public/manifest.webmanifest` donne le nom, les icônes (`public/icones`, fabriquées par `tools/ui/app.py`), le plein écran et le paysage. Ses adresses sont relatives : il fonctionne dans n'importe quel sous-dossier. Il n'a pas de champ `id` : l'identité de l'application est alors son adresse de départ. Changer `start_url` en ferait une autre application pour ceux qui l'ont installée.

`src/app/sw.js` est le modèle du service worker. La compilation y inscrit l'empreinte de chaque fichier publié et écrit `dist/sw.js`. Règles :
- le réseau d'abord, la copie locale seulement hors ligne ou si le serveur est en panne : une nouvelle version n'est jamais masquée par une ancienne ;
- la page et ses scripts sont copiés ensemble ou pas du tout ; les autres fichiers le sont à mesure que le jeu les charge ;
- à chaque nouvelle version, les copies des fichiers modifiés sont renouvelées, celles des fichiers disparus supprimées ;
- rien n'est enregistré en développement, ni quand le jeu est intégré à une autre page.

Pour retirer un jour la copie hors ligne chez tous les joueurs, ne plus appeler `worker()` et publier ce fichier sous le nom `sw.js` :
```
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('dernier-rempart ')).map((k) => caches.delete(k)))).then(() => self.registration.unregister())));
```

## Publier une nouvelle version
1. Dans `src/data/changelog.ts`, ajouter un bloc en tête de `RELEASES` : numéro, titre court, accroche, paragraphes, listes. Un exemple est donné dans le fichier.
2. Reporter le même numéro dans `package.json`.
3. `npm test` vérifie l'ordre des versions, les textes et les icônes.

Le journal s'ouvre depuis l'écran-titre et depuis les paramètres ; sa liste et sa mise en page s'adaptent seules.

## Version de test
`npm run build:essai` compile le même code dans `dist-essai/` (jamais versionné), à essayer avant toute mise en ligne. Elle se distingue du jeu public par :
- sa partie, sous la clé `dernier-rempart.essai` : deux adresses d'un même domaine partagent le même stockage, et avec la même clé elle écraserait celle du joueur ;
- son nom, ses icônes barrées d'un bandeau « TEST » (`tools/ui/essai.py`, `src/app/essai/`) et une mention sur l'écran-titre : installées côte à côte, les deux applications ne se confondent pas ;
- ses codes de sauvegarde, précédés de `ESSAI.` : elle accepte une copie de la vraie partie, mais le jeu public refuse les siens, dont il effacerait les héros et objets qu'il ne connaît pas encore.

Tout passe par la constante `TEST` (`src/config/edition.ts`), connue à la compilation : rien n'en reste dans la version publique, ce que vérifie `npm run test:essai`.

La page qui héberge la version de test n'accepte pas plus de 512 fichiers. `vite.config.ts` y range donc les descriptions des personnages dans le programme (`src/core/sheets.ts`) au lieu d'un fichier JSON par personnage. Le jeu public garde un fichier par personnage.

Une mise à jour se développe sur une branche, s'essaie dans la version de test, puis rejoint `main` une fois validée : seule `main` est mise en ligne.

## Format des planches
JSON Phaser « hash » et image WebP. Images nommées `<animation>_<n>`. Les métadonnées ajoutent :
```json
"meta": {
  "anchor": { "x": 0.5, "y": 0.80886 },
  "ppu": 88, "bodyHeight": 176,
  "anims": { "idle": { "frames": 6, "loop": true, "fps": 7 } }
}
```
Les icônes, les illustrations de sorts et les visages sont répartis dans deux atlas : `ui/icons` et `ui/icons2`, et ainsi de suite. Le second contient ce que la 1.1.0 a ajouté. Ils sont réunis au chargement (`joinAtlases()`, `core/assets.ts`) : le code demande `icons` sans se soucier du fichier. Une prochaine série d'images ira dans le second atlas, ou dans un troisième inscrit dans `SEQUELS`, jamais dans le premier : le recompresser abîmerait les images déjà en ligne.

`anchor` est le point posé au sol, en fraction du cadre complet. Toutes les images d'une planche partagent le même cadre (`sourceSize`), donc rien ne tremble d'une image à l'autre.

## Ajouter un héros
1. `tools/blender/heroes.py` : une fonction qui assemble le modèle et nomme son style d'animation.
2. `src/data/heroes.ts` : une entrée (statistiques, rareté, compétence, coût, vague de déblocage).
3. `src/combat/skills.ts` : une fonction si la compétence est nouvelle, sinon réutiliser une `kind` existante. Ses nombres (coups, puissance, durée) et la phrase qui les annonce vont dans `src/systems/spells.ts`.
4. Lancer la fabrication ci-dessous pour ce nom, puis `npm test`.

Menus, recrutement, synergies et sauvegarde lisent la table : aucun autre fichier à modifier. Rien ne limite le nombre de héros. `tools/blender/heroes2.py`, `enemies2.py` et `tools/prompts2.py` contiennent les modèles et les descriptions des personnages de la 1.1.0.

## Ajouter un ennemi
1. `tools/blender/enemies.py` : le modèle. 2. `src/data/enemies.ts` : une entrée, rangée par vague d'apparition (`from`). 3. Un pouvoir nouveau s'ajoute à `Trait` (`data/types.ts`), à `RULES`, à `entities/enemy.ts`, puis à `ui/tips.ts` et au guide.

`cost` est le prix de l'ennemi dans une vague, `waveBudget()` ce que la vague peut dépenser. Un prix trop bas rend les vagues trop dures : environ `0,17 × vie^0,52 × dégâts par seconde^0,28`, vie et dégâts augmentés de ce que valent ses pouvoirs. Au-delà d'un certain point, le budget ne monte plus (`WAVE_COST`), et une troupe légère escorte les grands monstres (`HORDE`).

## Statistiques annoncées
Un texte ne recopie jamais un nombre : il le lit là où le combat le lit.
- `bonuses()` (`systems/stats.ts`) réunit synergies, passifs, talents et colonies ; `army()` et le menu Améliorations s'en servent tous les deux.
- `systems/spells.ts` tient les nombres des 66 compétences, leurs formules et `spellText()`, l'effet affiché dans le menu Compétences. Dégâts, bouclier et cadence suivent le niveau du sort ; les soins, exprimés en part de la vie, suivent `supportMult` et doublent au niveau 50.
- `spellNotes()` et `passiveNotes()`, dans le même fichier, disent ce que ces nombres ne disent pas : étourdissement, durée, exceptions pour les boss.
- `RULES` (`config/balance.ts`) tient les règles communes du champ de bataille : faiblesse, résistance, armure, esquive, soins des ennemis. Le combat et les fiches du bestiaire (`foeTip()`, `ui/tips.ts`) y lisent les mêmes valeurs.
- `bonusOf()` donne les critiques et le bonus contre les boss d'un héros. Tout ce qui vient de lui le passe à `hurt()` : coups, sorts, brûlures, poisons, nuage, invocations.
- `Timed` (`utils/timed.ts`) gère les effets de durée (élan, ralentissement, brûlure, poison) : le plus fort s'applique, un plus faible prend le relais s'il dure davantage. Un coup faible ne prolonge donc jamais une forte brûlure.
- `odds()` (`systems/economy.ts`) donne les chances de butin ; le tirage et l'infobulle des coffres s'en servent tous les deux.
- Une cadence plus rapide que les images du jeu est tenue : `Fighter.swing()` compte les coups dus et les porte ensemble.
- Les bonus d'or valent pour les ennemis, les vagues gagnées ou perdues et la garnison pendant l'absence ; ni pour les colonies, ni pour le présent, ni pour le troc.

`npm test` compare chaque texte au calcul du jeu, et les scénarios `effets_des_sorts` et `promesses_en_bataille` de `npm run test:jeu` comparent les sorts, les objets, la cadence et l'or à ce qui se passe en bataille. `guide_en_bataille` fait de même pour le calcul des dégâts et les attaques des boss du guide.

## Guide du Rempart
Le guide est un petit site dans le jeu : 363 pages réparties en parties, des liens, une recherche, des simulateurs. Son contenu (`src/guide/`) ne dessine rien ; son écran (`ui/menus/guide.ts`, `ui/components/sheet.ts`, `rich.ts`, `search.ts`) ne connaît aucun texte.
- Une page (`Page`, `guide/types.ts`) a un identifiant, un nom, une image, des mots de recherche et `blocks()`, relu à chaque ouverture : il peut donc parler de la partie en cours. Les blocs sont des fonctions courtes : `p`, `h`, `ul`, `ol`, `kv`, `table`, `you` (encadré « Chez vous »), `calc` (simulateur), `cards`, `go` (bouton vers un menu), `note`.
- Un texte peut contenir `**gras**` et des liens : `[[mana]]`, `[[hero:aldric]]`, `[[etats#gel|le gel]]`. Le lien sans texte prend le nom de la page.
- Un héros, un ennemi, un objet, un talent, une amélioration, une colonie ou un territoire ajouté aux tables reçoit sa page tout seul. `npm test` signale ce qui manque autour : conseil, explication, icône.
- Le guide suit la règle des statistiques annoncées : un nombre se lit là où le combat le lit. `tests/guide.mjs` refuse tout nombre écrit à la main, sauf ceux de sa liste `JUSTES`, qui vérifie chacun contre les règles du jeu.
- `MENU_PAGE` (`guide/index.ts`) relie chaque menu à la page qu'ouvre son « ? ». Un menu peut préciser la sienne avec `topic`.
- Un ennemi ou un boss jamais croisé reste inconnu partout, guide compris. `systems/bestiary.ts` est la seule source : `met` (l'a-t-on croisé ?), `meet` (il entre en bataille), `known` et `listFoes` (les noms que l'on peut écrire, et le nombre des autres). Une page cachée répond à `hidden()`, un passage caché à `secret()`. Un texte, un conseil ou une astuce ne nomme donc jamais un ennemi en dur : `tests/guide.mjs` relit tout le guide avec plusieurs bestiaires incomplets.
- Ouvrir ou lire le guide n'écrit jamais dans la sauvegarde.
- Un sort qui ne porte pas partout s'inscrit dans `CLOSE` (`systems/spells.ts`) et reçoit sa mesure dans `REACH` (`combat/skills.ts`), la même que celle du sort : en automatique, il attend un ennemi à portée, et le guide le dit.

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
python tools/fx/skills.py W                      illustrations des 66 compétences
python tools/fx/fx.py W/fx ; python tools/ui/ui.py W/gen W/ui ; python tools/ui/logo.py …
python tools/ui/app.py                           icônes de l'application, pièces de l'affiche d'invitation
python tools/audio/music.py public/assets/audio/music
python tools/audio/sfx.py public/assets/audio/sfx
python tools/pack_assets.py W public/assets <sections>    assemblage final
```
`pack_assets.py` signale par « EN ATTENTE » tout élément dont la version peinte manque.

## Contrôles
- `npm test` : présence de chaque fichier cité par les données, animations complètes, cadres identiques, sol stable, règles de vagues et d'achats, sauvegarde et réparation, affichage des nombres, textes des passifs. Puis le guide (`tests/guide.mjs`) : une page par élément du jeu, liens, icônes, simulateurs et nombres, sur douze parties différentes.
- `npm run typecheck` : typage strict.
- `npm run test:jeu` : scénarios joués dans Chromium par de vrais clics (combat, pause, redimensionnement, coupure du réseau, sauvegardes abîmées, deux fenêtres, clavier, tactile, lisibilité des menus…). Adresse du jeu dans `URL`, navigateurs en parallèle dans `VOIES` (4 par défaut), chemin du navigateur dans `CHROMIUM` si besoin. On peut nommer un ou plusieurs scénarios :
```
npm run build && npx vite preview --port 4173 &
URL=http://localhost:4173/ npm run test:jeu
URL=http://localhost:4173/ node tests/jeu/regression.mjs defaite_et_revanche clavier
```
- `npm run build && npm run test:application` : la version compilée, servie dans un sous-dossier comme en ligne. Chromium juge si elle est installable, l'installe et l'ouvre ; le jeu est relancé sans réseau, pendant une panne du serveur, après une nouvelle version et après une publication incomplète.
- `npm run build && npm run build:essai && npm run test:essai` : le jeu public et la version de test dans un même navigateur et sur un même domaine. Jouer, tout effacer ou échanger des codes dans l'une ne change rien à la partie de l'autre ; les deux s'installent côte à côte. Pour jouer les autres scénarios sur la version de test : `CLE=dernier-rempart.essai`.
- `npm run test:affichage` : ouvre plus d'un millier d'états d'écran (chaque page du guide, menus, fiches, fenêtres, messages, bataille, cas extrêmes) et mesure chaque texte, bouton et image réellement peints : chevauchements, débordements de cadre, textes trop petits ou écrasés, images déformées, éléments hors de l'écran. À lancer sur le serveur de développement (`npm run dev`). Options : tailles dans `TAILLES` (`m` = tactile), captures dans `PHOTOS`, partage du travail dans `PART` :
```
TAILLES=1920x1200,667x375m PHOTOS=captures node tests/jeu/affichage.mjs heros colonies
PART=1/3 TAILLES=1280x720 npm run test:affichage
```
- `python tools/verifier_pixels.py public/assets` : images coupées, vides, floues, pieds mal posés.
- `galerie.html` : contrôle visuel, avec affichage des ancrages.
