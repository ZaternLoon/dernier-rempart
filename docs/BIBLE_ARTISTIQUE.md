# Bible artistique

## L'intention
Un conte de fantasy lumineux, peint et encré, où le danger est réel mais jamais sordide. Le joueur doit reconnaître un héros à sa silhouette sur un téléphone, à 60 pixels de haut, au milieu de trente ennemis.

## Règles de dessin
- **Proportions** : héros de 2 unités de haut, tête comprise, tête égale au tiers du corps. Mains et armes agrandies de 20 %. Un boss mesure 4 à 5 unités.
- **Contour** : encre violet très sombre (`#150c1c`), jamais noir pur. Trait extérieur deux fois plus épais que les traits internes.
- **Lumière** : clé chaude en haut à gauche, ombre froide (bleu-violet), liseré clair à droite. Cette direction vaut pour les personnages, le château, les objets et l'interface.
- **Matières** : trois valeurs franches (ombre, ton, lumière) puis texture peinte. Le métal reçoit un reflet net, le tissu des plis larges, la fourrure des mèches.
- **Silhouette** : chaque héros porte un signe unique au-dessus des épaules (plumet, oreilles, peau d'ours, couronne de glace, halo, cornes, masque).
- **Vue** : trois-quarts face, tourné vers la droite pour le camp du joueur, vers la gauche pour les ennemis.

## Palette
| Rôle | Couleurs |
|---|---|
| Interface | velours `#1c1a44`, encre `#150c1c`, or `#f0b63a`, crème `#fff3cf` |
| Raretés | commun acier `#c9d2e0`, rare bleu `#5ab4ff`, épique violet `#b46bff`, légendaire or `#ffb02a`, mythique rubis `#ff4a6a` |
| Éléments | feu `#ff7a1a`, glace `#7fe0ff`, foudre `#ffe14a`, sacré `#ffe9a0`, ombre `#8a5ad8`, poison `#9fe04a`, arcane `#c77aff` |
| Camp du joueur | bleus, blancs, ors |
| Ennemis | verts acides, rouges sombres, violets malades |

## Territoires
| Vagues | Territoire | Lumière | Éléments en mouvement |
|---|---|---|---|
| 1 à 10 | Prairie du Rempart | matin clair, vert et turquoise | pétales, feuilles |
| 11 à 20 | Bois Flamboyant | fin de jour, orange et rose | feuilles mortes |
| 21 à 30 | Dunes d'Ambre | midi, ocre et bleu dur | sable |
| 31 à 40 | Marches Gelées | aube froide, bleu pâle | flocons |
| 41 à 50 | Marais des Soupirs | nuit violette et verte | lucioles, brume |
| 51 à 60 | Terres de Cendre | braise et noir | braises, fumée |

Les territoires reviennent ensuite en boucle, avec des ennemis plus forts. L'ordre exact se lit dans `src/data/environments.ts`.

## Château
Six paliers qui changent de forme et pas seulement de couleur : fortin à toit de bois, donjon d'ardoise bleue, château fort à trois étages, forteresse pourpre, citadelle violette, palais doré. Chaque palier a sa version endommagée et ses drapeaux.

## Animation
| Mouvement | Images | Vitesse |
|---|---|---|
| Attente | 6 | 7 images/s, en boucle |
| Marche | 8 | 12 images/s, en boucle |
| Attaque | 9 | 16 images/s, coup porté à mi-course |
| Spéciale | 10 | 13 images/s |
| Touché | 3 | 14 images/s |
| Mort | 6 | 11 images/s |
| Victoire | 6 | 9 images/s, en boucle |

Anticipation sur deux images, impact sur une seule, retour lent. Les pieds restent sur la même ligne dans toutes les planches.

## Interface
Bois sombre, velours bleu nuit, cadres d'or relevés, rubans pour les titres, parchemin pour les conseils. Un bouton vert fait progresser, un bouton or engage l'action principale, un bouton rouge retire ou quitte, un bouton bleu est neutre, un bouton violet promeut. Titres en Cinzel Decorative, tout le reste en Lilita One.

## Ce qui est refusé
Aplats rectangulaires visibles, emojis, formes géométriques en guise de sprite, bords de découpe, image étirée, texte sans contour posé sur le décor, mélange de styles.
