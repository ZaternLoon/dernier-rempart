/** Repère du jeu : hauteur fixe de 1080 px, largeur adaptée à l'écran (16:9 = 1920). */
export const VIEW_H = 1080;
export const MIN_W = 1440;
export const MAX_W = 2560;
export const GROUND_Y = 872; // ligne de sol du château
export const LANE_TOP = 842; // bande de combat
export const LANE_BOTTOM = 938;
export const CASTLE_X = 318; // axe du château
export const WALL_X = 590; // où les ennemis frappent le mur
export const UNIT = 0.86; // échelle des personnages (atlas à 88 px/unité)
export const SAFE = 26; // marge de sécurité (encoches, coins arrondis)

export const DEPTH = {
  sky: 0,
  clouds: 2,
  ground: 6,
  props: 8,
  castle: 20,
  castleFront: 2000,
  units: 30,
  projectile: 2100,
  fx: 2200,
  foreground: 2300,
  numbers: 2400,
  hud: 3000,
} as const;
