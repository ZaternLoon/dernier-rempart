/** Toutes les courbes d'équilibrage, en fonctions pures (testées dans tests/verifier.mjs). */
import type { Cost, Rarity } from '../data/types';

export const RARITY_MULT: Record<Rarity, number> = { commun: 1, rare: 1.6, epique: 2.6, legendaire: 4.4, mythique: 7.5 };

// ------------------------------------------------------------------ ennemis
export const enemyHp = (base: number, w: number) => base * (1 + 0.095 * (w - 1)) * Math.pow(1.053, w - 1);
export const enemyDmg = (base: number, w: number) => base * (1 + 0.05 * (w - 1)) * Math.pow(1.034, w - 1);
export const enemyGold = (base: number, w: number) => base * (1 + 0.06 * (w - 1)) * Math.pow(1.038, w - 1);
export const waveBudget = (w: number) => 7 + w * 1.1 + Math.pow(w, 1.18) * 0.18;
export const waveBonusGold = (w: number) => 30 * (1 + 0.1 * (w - 1)) * Math.pow(1.04, w - 1);
export const isBossWave = (w: number) => w % 10 === 0;

/**
 * Règles du champ de bataille, lues par le combat et par les textes.
 * `weak`, `resist`, `ward` (protégé par un cultiste) : ce qu'un coup garde de sa force ; `armor` : part des coups physiques arrêtée ;
 * `dodge` : chances d'esquive d'un spectre ; `regen` : vie regagnée par seconde ; `heal` : soin d'un chaman ; `web`, `charge` : vitesse perdue, gagnée.
 */
export const RULES = {
  weak: 1.5,
  resist: 0.6,
  armor: 0.3,
  dodge: 0.3,
  ward: 0.6,
  regen: 0.018,
  heal: 0.12,
  healEvery: 4,
  web: 0.5,
  charge: 0.35,
};
/** Une explosion perd de sa force vers son bord ; un coup de mêlée large en donne une part aux voisins de la cible. */
export const EDGE = 0.35;
export const SIDE_BLOW = 0.55;
/** Au-dessus de cette altitude, un ennemi volant échappe aux armes de mêlée. */
export const MELEE_REACH = 160;

// ------------------------------------------------------------------ château et archers
export const castleHp = (lvl: number) => 320 * (1 + 0.2 * (lvl - 1)) * Math.pow(1.03, lvl - 1);
export const wallRegen = (lvl: number) => lvl * 0.0008;
export const manaMax = (lvl: number) => 100 + lvl * 6;
export const manaRegen = (lvl: number) => 5 + lvl * 0.35;
export const critChance = (lvl: number) => 0.05 + lvl * 0.006;
export const TIER_LEVELS = [1, 5, 14, 28, 48, 75];
export const castleTier = (lvl: number) => {
  let t = 0;
  TIER_LEVELS.forEach((l, i) => {
    if (lvl >= l) t = i;
  });
  return t;
};
export const TIER_SLOTS = [3, 6, 9, 9, 9, 9];
export const TIER_ARCHERS = [4, 5, 6, 8, 9, 10];
export const archerDmg = (lvl: number) => 7 * (1 + 0.2 * (lvl - 1)) * Math.pow(1.028, lvl - 1);
export const archerRate = (lvl: number) => 0.62 * (1 + 0.035 * lvl);
export const ballistaDmg = (lvl: number) => 26 * (1 + 0.24 * (lvl - 1)) * Math.pow(1.03, lvl - 1);
export const cannonDmg = (lvl: number) => 44 * (1 + 0.24 * (lvl - 1)) * Math.pow(1.03, lvl - 1);
/** Secondes entre deux tirs, avant les bonus de cadence. */
export const BALLISTA_TIME = 2.6;
export const CANNON_TIME = 4.2;
export const mineDmg = (lvl: number) => 160 * (1 + 0.3 * (lvl - 1)) * Math.pow(1.05, lvl - 1);
export const mineCount = (lvl: number) => (lvl ? Math.min(6, 1 + Math.floor(lvl / 8)) : 0);

// ------------------------------------------------------------------ héros
export const heroDmg = (atk: number, lvl: number, stars: number, rarity: Rarity) =>
  atk * Math.sqrt(RARITY_MULT[rarity]) * (1 + 0.16 * (lvl - 1)) * Math.pow(1.03, lvl - 1) * (1 + 0.35 * stars);
export const heroHp = (hp: number, lvl: number, stars: number, rarity: Rarity) =>
  hp * Math.sqrt(RARITY_MULT[rarity]) * (1 + 0.14 * (lvl - 1)) * Math.pow(1.026, lvl - 1) * (1 + 0.3 * stars);
export const heroCost = (lvl: number, rarity: Rarity): Cost => ({
  gold: Math.round(42 * RARITY_MULT[rarity] * (1 + 0.28 * (lvl - 1)) * Math.pow(1.062, lvl - 1)),
});
export const heroStarCost = (stars: number, rarity: Rarity): Cost => ({
  stardust: Math.round((3 + stars * 4) * RARITY_MULT[rarity]),
  crystals: Math.round((10 + 14 * stars) * RARITY_MULT[rarity]),
});
export const skillMult = (lvl: number) => 1 + 0.22 * (lvl - 1);
/** Soins et cadence grandissent moins vite que les dégâts : `k` = puissance de compétence, deux fois l'effet au niveau 50. */
export const supportMult = (k: number) => 1 + 0.4 * Math.log(k);
export const skillCost = (lvl: number, rarity: Rarity): Cost => ({
  crystals: Math.round((2 + lvl * 1.6 + Math.pow(lvl, 1.55) * 0.5) * Math.sqrt(RARITY_MULT[rarity])),
});

export const geo = (a: number, k: number, r: number) => (lvl: number) => Math.round(a * (1 + k * lvl) * Math.pow(r, lvl));

export const OFFLINE_CAP_H = 10;
export const OFFLINE_EFFICIENCY = 0.5;
