# Provenance et licences des assets

Tous les personnages, décors, icônes, effets, interfaces, musiques et sons ont été fabriqués pour ce projet par les programmes du dossier `tools/`. Aucun fichier du jeu Grow Castle, ni d'un autre jeu commercial, n'a été téléchargé, copié ou utilisé comme source. Le seul point commun est le genre : un château à gauche, des vagues à droite.

Aucun service payant n'a été utilisé.

## Ce que contient `public/assets/`

| Dossier | Contenu | Fabrication | Source éditable |
|---|---|---|---|
| `units/` | Planches d'animation : 33 héros, 19 ennemis, 7 boss, 3 rangs d'archers | Modèle 3D procédural (Blender), rendu encré, peinture img2img (SDXL), reprojection sur le squelette, rendu de chaque pose | `tools/blender/heroes.py`, `enemies.py`, `units.py`, `anim.py`, `paint.py`, `sheets.py` |
| `portraits/` | Illustrations de présentation des héros, et des deux boss de l’écran-titre | Même modèle, peinture en 1024 px | `tools/blender/`, `tools/diffusion/paint_jobs.py` |
| `castle/` | 6 paliers du château, version intacte et endommagée | Blender (rendu peint par le shader du projet) ; fissures et suie calculées | `tools/blender/castle.py` |
| `bg/`, `build/`, `cards/` | Arrière-plans, terrains, végétation, rochers, nuages, carte, colonies, fonds de cartes | Images SDXL (texte vers image pour les fonds ; gabarits dessinés par programme puis repeints pour les terrains, la végétation et les nuages), agrandissement Real-ESRGAN, détourage par programme | `tools/diffusion/*_jobs.py` |
| `ui/icons`, `ui/skills`, `ui/faces` | Objets, ressources, équipements, compétences, visages | Blender puis peinture pour les objets ; compétences composées avec les armes, créatures et effets du jeu ; visages découpés dans les illustrations | `tools/blender/items.py`, `tools/diffusion/item_jobs.py`, `tools/fx/skills.py` |
| `ui/ui`, `ui/logo`, `ui/num` | Cadres, boutons, rubans, jauges, logo, chiffres de dégâts | Reliefs calculés (champs de distance), textures peintes SDXL, polices OFL | `tools/ui/ui.py`, `tools/ui/logo.py` |
| `fx/` | Explosions, glace, foudre, soins, projectiles, drapeaux, particules | Simulation et dessin numériques (NumPy) | `tools/fx/fx.py` |
| `audio/music/` | 5 morceaux | Composition originale en notation, jouée par FluidSynth avec la banque FluidR3 GM | `tools/audio/music.py` |
| `audio/sfx/` | 44 effets | Synthèse sonore ; quelques fanfares avec FluidR3 GM | `tools/audio/sfx.py` |

## Composants tiers

| Composant | Rôle | Licence | Obligations et restrictions |
|---|---|---|---|
| Stable Diffusion XL 1.0 (Stability AI) | Peinture des images | CreativeML Open RAIL++-M | Usage commercial des images permis. Les usages interdits par l'annexe A de la licence (contenu illégal, trompeur, nuisible…) restent interdits. Le modèle n'est pas redistribué ici. |
| Real-ESRGAN, modèle anime 6B | Agrandissement des décors | BSD 3 clauses | Modèle non redistribué. |
| Blender (module bpy) | Modélisation et rendu | GPL v3 | La GPL porte sur le logiciel, pas sur les images produites. Les scripts de `tools/blender` utilisent l'API Blender. |
| FluidR3 GM (Frank Wen) | Banque d'instruments | MIT | Texte dans `licences/FluidR3-GM.txt`. Banque non redistribuée. |
| FluidSynth | Lecture des partitions | LGPL 2.1 | Outil de fabrication, non redistribué. |
| Lilita One, Cinzel, Cinzel Decorative | Polices | SIL Open Font License 1.1 | Embarquées dans `public/fonts` avec leur licence. Interdiction de vendre les polices seules. |
| Phaser 3 | Moteur de jeu | MIT | Texte dans `licences/Phaser-MIT.md`, à conserver. |
| Vite, TypeScript, esbuild, Playwright | Développement et tests | MIT, Apache 2.0 | Absents du jeu publié. |

## À savoir avant une exploitation commerciale

- Dans plusieurs pays, une image produite par un modèle génératif sans intervention humaine suffisante n'est pas protégée par le droit d'auteur. Ici les silhouettes, les poses et la composition viennent de modèles écrits pour le projet, mais l'étendue de la protection doit être vérifiée par un juriste.
- Le titre « Dernier Rempart » n'a pas fait l'objet d'une recherche d'antériorité de marque.
