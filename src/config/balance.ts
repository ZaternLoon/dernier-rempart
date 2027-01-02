/** Toutes les courbes d'équilibrage, en fonctions pures (testées dans tests/verifier.mjs). */
import type { Cost, Rarity } from '../data/types';

export const RARITY_MULT: Record<Rarity, number> = { commun: 1, rare: 1.6, epique: 2.6, legendaire: 4.4, mythique: 7.5 };

// ------------------------------------------------------------------ ennemis
export const enemyHp = (base: number, w: number) => base * (1 + 0.095 * (w - 1)) * Math.pow(1.053, w - 1);
export const enemyDmg = (base: number, w: number) => base * (1 + 0.05 * (w - 1)) * Math.pow(1.034, w - 1);
export const enemyGold = (base: number, w: number) => base * (1 + 0.06 * (w - 1)) * Math.pow(1.038, w - 1);
export const waveBudget = (w: number) => Math.min(7 + w * 1.1 + Math.pow(w, 1.18) * 0.18, WAVE_COST / waveDiscount(w));
/** Ce que les ennemis coûtent de moins à mesure que les vagues montent. */
export const waveDiscount = (w: number) => 1 + Math.max(0, w - 30) * 0.012;
export const waveBonusGold = (w: number) => 30 * (1 + 0.1 * (w - 1)) * Math.pow(1.04, w - 1);
export const isBossWave = (w: number) => w % 10 === 0;

/**
 * Règles du champ de bataille, lues par le combat et par les textes.
 * `weak`, `resist`, `ward` (protégé par un cultiste) : ce qu'un coup garde de sa force ; `armor` : part des coups physiques arrêtée ;
 * `dodge` : chances d'esquive d'un spectre ; `regen` : vie regagnée par seconde ; `heal` : soin d'un chaman ; `web`, `charge` : vitesse perdue, gagnée.
 * `rage`, `drum` : vitesse et force gagnées par un furieux sous `rageAt` de vie, puis par les voisins d'un tambour ; `rise` : vie d'un mort-vivant qui se relève ;
 * `leech` : vie rendue par un coup qui porte ; `chill` : vitesse que perd un héros touché ; `manaBurn` : mana brûlé par coup ; `siege` : force contre le mur ;
 * `thorns` : part d'un de ses coups rendue à qui le frappe au corps à corps ; `barrier` : secondes entre deux coups que la barrière arrête.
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
  /** portée, en points, des soins d'un chaman et de la protection d'un cultiste ; celle-ci dure `wardTime` s, renouvelée toutes les `wardEvery` s */
  aura: 300,
  wardTime: 5.5,
  wardEvery: 5,
  /** chances qu'un coup d'araignée pose une toile, et secondes qu'elle dure */
  webChance: 0.35,
  webTime: 2.5,
  /** une gelée laisse `split` petites, qui ont chacune `splitPart` de sa vie et de son or */
  split: 2,
  splitPart: 0.4,
  /** rayon de l'explosion d'un artificier sur les héros ; à moins de `blastWall` points du mur, le château la subit aussi */
  blast: 130,
  blastWall: 160,
  rage: 0.4,
  rageAt: 0.5,
  rise: 0.4,
  riseTime: 1.2,
  leech: 0.06,
  chill: 0.35,
  chillTime: 2.5,
  manaBurn: 3,
  siege: 2,
  drum: 0.3,
  drumTime: 4.5,
  drumEvery: 4,
  thorns: 0.25,
  barrier: 4,
};
/** Élites : première vague où il en vient, chances de chaque ennemi d'en être une, et ce qu'elle vaut de plus. */
export const ELITE = { from: 12, hp: 4, dmg: 1.6, gold: 4, size: 1.22, budget: 3 };
export const eliteChance = (w: number) => (w < ELITE.from ? 0 : 0.035 + Math.min(0.06, w * 0.0006));
/**
 * Boss : secondes avant sa première attaque spéciale, puis entre deux ; sous `rage` de vie, elles s'enchaînent plus vite.
 * `cycle` : vagues au bout desquelles le même boss revient, avec `again` de vie en plus à chaque tour.
 */
export const BOSS = { first: 5, every: 7.5, rage: 0.4, rageEvery: 5, cycle: 70, again: 0.8, escort: 0.55, gold: 4 };
/** Une vague ne compte jamais plus d'ennemis, boss non compris. */
export const WAVE_MAX = 70;
/** Coût total des ennemis d'une vague, au plus : passé la centième, les vagues durcissent par la force des ennemis et non par leur nombre. */
export const WAVE_COST = 250;
/** Grandes vagues : à partir de laquelle une troupe légère (coût `light` au plus) escorte les grands monstres, et à quel point les groupes penchent vers elle. */
export const HORDE = { from: 60, light: 4.2, lean: 0.5 };
/** Déroulement d'une bataille. Les parts se rapportent au maximum : réserve de mana, recharge du sort, vie du château. */
export const FIGHT = {
  mana: 0.6,
  cooldown: 0.35,
  /** écart au hasard de chaque coup, en plus ou en moins */
  spread: 0.07,
  /** secondes avant qu'un héros tombé revienne, à pleine vie */
  fallen: 9,
  /** Enchaîner : secondes entre le bilan d'une victoire et la bataille suivante */
  next: 1.7,
  /** jusqu'où un héros au sol s'éloigne de son poste, en points */
  reach: 720,
  alert: 0.25,
  /** sorts automatiques : sous quelle part de vie du château partent les soins, puis la Moisson d'âmes ; sous quelle part de mana part la source ; et à partir de combien d'ennemis les autres */
  autoHeal: 0.72,
  autoDrain: 0.85,
  autoMana: 0.6,
  autoFoes: 3,
};
/** Machines du rempart : ennemis traversés et part d'armure ignorée par la baliste, rayons d'explosion du canon et des mines. */
export const MACHINES = { pierce: 5, bolt: 0.5, cannon: 125, mine: 130 };
/** Plafonds : chances de critique d'un héros, armure ignorée, recharge retirée par l'équipement. */
export const CAPS = { crit: 0.9, armor: 0.9, cd: 0.5 };
/** Une explosion perd de sa force vers son bord ; un coup de mêlée large en donne une part aux voisins de la cible. */
export const EDGE = 0.35;
export const SIDE_BLOW = 0.55;
/** Un ennemi s'en prend au héros qui le provoque s'il en est à moins de `TAUNT_REACH` points. */
export const TAUNT_REACH = 320;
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
/**
 * Synergies : ce que vaut chacune dès `SYNERGY_NEED` héros de la classe en place. Un gain s'ajoute à 1 (cadence, dégâts, vie, soins…) ;
 * `assassin` : chances de critique ; `paladin` : part des dégâts évitée par le château ; `necromancien` : mana rendu par ennemi vaincu.
 */
export const SYNERGY_NEED = 2;
export const SYNERGY = {
  guerrier: 0.2,
  archer: 0.2,
  mage: 0.25,
  chevalier: 0.25,
  assassin: 0.15,
  invocateur: 0.5,
  guerisseur: 0.3,
  paladin: 0.15,
  necromancien: 0.6,
  legendaire: 0.2,
};
/** Archers présents avant tout recrutement, et part de Double corde gagnée par niveau. */
export const FIRST_ARCHERS = 2;
export const MULTISHOT = 0.03;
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

/** Promotions : une étoile tous les `STAR_STEP` niveaux, `STAR_MAX` au plus. Un sort s'arrête au niveau `SKILL_MAX`. */
export const STAR_MAX = 5;
export const STAR_STEP = 10;
export const SKILL_MAX = 50;

export const geo = (a: number, k: number, r: number) => (lvl: number) => Math.round(a * (1 + k * lvl) * Math.pow(r, lvl));

// ------------------------------------------------------------------ récompenses
/** Ce que rapporte une vague en plus de son or. `first` : la première fois seulement ; les autres, à chaque victoire. */
export const REWARD = {
  firstGems: (w: number) => (isBossWave(w) ? 25 + Math.floor(w / 10) * 3 : 3),
  firstCrystals: (w: number) => (isBossWave(w) ? 4 + Math.floor(w / 8) : w % 5 === 0 ? 2 + Math.floor(w / 15) : 0),
  firstStardust: (w: number) => (isBossWave(w) ? 1 + Math.floor(w / 25) : 0),
  /** boss déjà vaincu */
  againCrystals: (w: number) => (isBossWave(w) ? 1 + Math.floor(w / 30) : 0),
  /** un boss laisse toujours un objet ; une autre vague, à partir de `dropFrom`, avec ces chances ; la première victoire de `dropFrom` en donne un à coup sûr */
  drop: 0.11,
  dropFrom: 3,
  /** chances de butin rare ajoutées par la vague */
  luck: (w: number) => (isBossWave(w) ? 0.5 + w / 60 : w / 120),
  /** part de la prime de vague versée après une défaite */
  defeat: 0.25,
};
/** Points de talent : un toutes les `TALENT_STEPS[0]` vagues inédites, et un de plus toutes les `TALENT_STEPS[1]`. */
export const TALENT_STEPS = [2, 10];
export const talentPoints = (best: number) => TALENT_STEPS.reduce((a, n) => a + Math.floor(best / n), 0);

export const OFFLINE_CAP_H = 10;
export const OFFLINE_EFFICIENCY = 0.5;
/** Absence plus courte : rien n'est versé. La garnison gagne par minute `OFFLINE_GOLD` fois la prime de la meilleure vague, avant `OFFLINE_EFFICIENCY`. */
export const OFFLINE_MIN_S = 120;
export const OFFLINE_GOLD = 1.4;
/** Réserve d'une colonie, en heures de production. */
export const COLONY_HOURS = 4;
/** Présent du roi : heures entre deux, puis ce qu'il contient pour un record donné. */
export const DAILY_HOURS = 20;
export const daily = (best: number): Cost => ({
  gems: 40,
  crystals: 5 + Math.floor(best / 5),
  gold: Math.round(waveBonusGold(Math.max(1, best)) * 12),
});
