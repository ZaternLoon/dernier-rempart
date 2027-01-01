<p align="center">
  <a href="https://claude.ai/artifact/Air3XB5ZsLxbcRb7JFLd9M"><img src="docs/captures/titre.jpg" alt="Écran-titre de Dernier Rempart" width="100%"></a>
</p>

<h1 align="center">Dernier Rempart</h1>

<p align="center">
  <b>La horde approche. Il ne reste que vous.</b><br>
  Un jeu de défense de château en temps réel, avec 33 héros et des vagues sans fin.<br>
  Il se joue dans le navigateur, sur ordinateur et sur téléphone.
</p>

<p align="center">
  <a href="https://claude.ai/artifact/Air3XB5ZsLxbcRb7JFLd9M"><img src="docs/captures/jouer.png" alt="Jouer dans le navigateur" width="380"></a><br>
  <sub>Page privée : connectez-vous à claude.ai avec le compte du propriétaire. Sur téléphone, tenez l'écran à l'horizontale.</sub>
</p>

<p align="center">
  <img src="docs/captures/combat.gif" alt="Combat contre le dragon Vharaxis à la vague 60" width="100%">
</p>

## Le jeu

Votre château est la dernière défense du royaume. Les archers tirent seuls depuis les remparts. À vous de choisir les héros à poster dans les tours, de lancer leurs sorts au bon moment et de dépenser l'or gagné pour tenir une vague de plus.

- **33 héros, 10 classes.** Chacun a son illustration, ses animations, son arme et sa compétence.
- **19 ennemis et 7 boss.** Gobelins, trolls, dragonnets, chevaliers corrompus, puis des géants aux attaques dévastatrices.
- **6 territoires.** Prairie du Rempart, Bois Flamboyant, Dunes d'Ambre, Marches Gelées, Marais des Soupirs et Terres de Cendre.
- **Un château qui grandit.** Six apparences, du petit fort de pierre à la citadelle aux toits d'or, avec des dégâts visibles au combat.
- **Une progression continue.** Équipements à forger et à fusionner, talents, succès, et 8 colonies qui produisent même quand vous ne jouez pas.
- **Une bande-son originale.** 5 musiques et 44 effets sonores.

## Les héros

![Les 33 héros](docs/planches/heros.jpg)

## Les ennemis et les boss

![Les ennemis et les boss](docs/planches/ennemis.jpg)

## En images

| | |
|---|---|
| ![Combat de boss](docs/captures/boss.jpg) | ![Camp entre deux vagues](docs/captures/camp.jpg) |
| **Boss** : Vharaxis, Fléau écarlate | **Camp** : préparer la vague suivante |
| ![Menu des héros](docs/captures/heros.jpg) | ![Carte des colonies](docs/captures/colonies.jpg) |
| **Héros** : recruter, améliorer, promouvoir | **Colonies** : étendre le royaume |
| ![Équipements](docs/captures/equipements.jpg) | ![Améliorations](docs/captures/ameliorations.jpg) |
| **Équipements** : armes, armures et reliques | **Améliorations** : château, archers et défenses |

## Commandes

Tout se joue à la souris ou au doigt. Au clavier :

| Touche | Action |
|---|---|
| Espace | Lancer la vague |
| 1 à 9 | Compétences des héros |
| V, A, S | Vitesse, enchaîner les vagues, sorts automatiques |
| P, Échap | Pause, fermer |

La partie est enregistrée dans le navigateur. Un code, dans les Paramètres, permet de la transférer sur un autre appareil.

## Lancer le jeu sur son ordinateur

Il faut [Node.js](https://nodejs.org/) 20 ou plus récent.

```
npm install
npm run dev
```

Ouvrez ensuite http://localhost:5173/. La galerie de tous les assets est sur http://localhost:5173/galerie.html.

## Mettre le jeu en ligne

Le dossier `dist/` est un site complet, prêt à déposer chez un hébergeur (Netlify, Cloudflare Pages, GitHub Pages, Nginx…), même dans un sous-dossier. Ouvrir `index.html` par un double-clic ne fonctionne pas : le jeu doit être servi en HTTP(S).

```
npm run build      # vérifie les types, puis recrée dist/
npm run preview    # sert dist/ pour vérification
npm test           # contrôle les fichiers, les planches et les règles du jeu
```

Un jeu mis en ligne de cette façon est visible par toute personne qui a l'adresse, même si ce dépôt reste privé.

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| `src/` | Code du jeu (Phaser 3, TypeScript) |
| `public/assets/` | Images et sons utilisés par le jeu, compressés |
| `dist/` | Version prête à mettre en ligne |
| `art-source/` | Images originales en haute qualité : personnages, planches d'animation, décors, châteaux, icônes, effets |
| `docs/` | Documentation, planches de référence et captures |
| `tools/` | Programmes qui ont fabriqué les images et les sons |
| `tests/` | Contrôles automatiques et simulation d'équilibrage |

Chaque personnage a un fichier JSON dans `public/assets/units/` qui décrit ses animations : images, ancrage au sol, échelle, cadence et boucle.

## Documentation

- [Bible artistique](docs/BIBLE_ARTISTIQUE.md)
- [Documentation technique](docs/TECHNIQUE.md)
- [Provenance et licences des assets](ASSET_LICENSES.md)
