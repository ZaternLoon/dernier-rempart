/** Statistiques dérivées : réunit niveaux, équipements, talents, colonies, passifs et synergies en un seul instantané. */
import { HERO, HEROES } from '../data/heroes';
import { COLONIES } from '../data/colonies';
import { EQUIP, EquipSlot, EquipStat, equipValue } from '../data/equipment';
import type { Bonus } from '../data/upgrades';
import type { HeroDef, HeroClass } from '../data/types';
import {
  BALLISTA_TIME,
  CANNON_TIME,
  CAPS,
  FIRST_ARCHERS,
  MULTISHOT,
  TIER_ARCHERS,
  SYNERGY,
  SYNERGY_NEED,
  TIER_SLOTS,
  archerDmg,
  archerRate,
  ballistaDmg,
  cannonDmg,
  castleHp,
  castleTier,
  critChance,
  heroDmg,
  heroHp,
  manaMax,
  manaRegen,
  mineCount,
  mineDmg,
  skillMult,
  talentPoints,
  wallRegen,
} from '../config/balance';
import { S } from './save';

export const up = (id: string) => S().upgrades[id] ?? 0;
export const tal = (id: string) => S().talents[id] ?? 0;
export const tier = () => castleTier(up('castle'));
export const slotCount = () => TIER_SLOTS[tier()];
export const squad = () =>
  S()
    .slots.slice(0, slotCount())
    .filter((x): x is string => !!x);

function colonyBuff(id: string) {
  return COLONIES.reduce((a, c) => a + (c.buff?.id === id ? c.buff.value(S().colonies[c.id] ?? 0) : 0), 0);
}
function classCount() {
  const n: Partial<Record<HeroClass, number>> = {};
  for (const h of squad()) {
    const c = HERO[h].cls;
    n[c] = (n[c] ?? 0) + 1;
  }
  return n;
}
export const synergies = () => {
  const n = classCount();
  return (Object.keys(n) as HeroClass[]).filter((c) => (n[c] ?? 0) >= SYNERGY_NEED);
};

export function gear(id: string): Record<EquipStat, number> {
  const o: Record<EquipStat, number> = { dmg: 0, hp: 0, rate: 0, crit: 0, critDmg: 0, skill: 0, cd: 0, boss: 0, gold: 0 };
  const h = S().heroes[id];
  if (!h) return o;
  for (const uid of Object.values(h.gear)) {
    const it = S().items.find((i) => i.uid === uid);
    if (!it) continue;
    const b = EQUIP[it.base];
    o[b.stat] += equipValue(b.value, it.rarity, it.lvl, b.stat);
    if (b.sub) o[b.sub] += equipValue(b.subValue!, it.rarity, it.lvl, b.sub);
  }
  return o;
}
/**
 * Évalue `f` comme si le héros portait l'objet `uid` (rien si absent) à cet emplacement, puis lui rend son équipement.
 * La comparaison passe ainsi par les calculs du jeu, sans formule à part.
 */
export function wearing<T>(id: string, slot: EquipSlot, uid: number | undefined, f: () => T): T {
  const h = S().heroes[id],
    own = h.gear;
  h.gear = { ...own };
  if (uid === undefined) delete h.gear[slot];
  else h.gear[slot] = uid;
  try {
    return f();
  } finally {
    h.gear = own;
  }
}

export const PASSIVE: Partial<Record<string, Record<string, number>>> = {
  castleHp: { aldric: 0.12, godefroy: 0.2, koru: 0.14, auguste: 0.18 },
  allDmg: { mirabel: 0.12, seraphine: 0.16, artheon: 0.22 },
  archerRate: { elwyn: 0.12 },
  mana: { voltar: 0.15, morwen: 0.2, astraea: 0.25 },
  crit: { isaure: 0.08, ombre: 0.1 },
  critDmg: { kenji: 0.3, kage: 0.35 },
  bossDmg: { sigrun: 0.25, odrak: 0.35 },
  regen: { sylvan: 0.0025, celeste: 0.00375 },
  goldBonus: { brunhart: 0.1, anselme: 0.12, mortis: 0.2 },
  rate: { ragna: 0.08, fauvel: 0.08 },
  summonPower: { zahra: 0.4 },
  armorBreak: { gaspard: 0.3, gromm: 0.3 },
};
/** Somme d'un passif sur les héros placés. */
export const passive = (id: string) => squad().reduce((a, h) => a + (HERO[h].passiveId === id ? (PASSIVE[id]?.[h] ?? 0) : 0), 0);

/** Ce que passifs, synergies, talents et colonies ajoutent aux améliorations : le menu et le combat lisent les mêmes chiffres. */
export function bonuses(syn = synergies()): Bonus {
  const all = 1 + passive('allDmg') + (syn.includes('legendaire') ? SYNERGY.legendaire : 0);
  return {
    castleHp: (1 + tal('t_wall') * 0.06) * (1 + passive('castleHp')),
    regen: passive('regen'),
    heal: syn.includes('guerisseur') ? 1 + SYNERGY.guerisseur : 1,
    mana: 1 + passive('mana'),
    manaRegen: 1 + tal('t_mana') * 0.05,
    archerDmg: (1 + tal('t_archer') * 0.06) * (1 + colonyBuff('archerDmg')) * all,
    archerRate: 1 + passive('archerRate') + passive('rate'),
    crit: passive('crit') + (syn.includes('assassin') ? SYNERGY.assassin : 0),
    all,
  };
}

export interface Army {
  castleHp: number;
  regen: number;
  mana: number;
  manaRegen: number;
  archers: number;
  archerDmg: number;
  archerRate: number;
  multishot: number;
  crit: number;
  critDmg: number;
  boss: number;
  gold: number;
  skill: number;
  cd: number;
  summon: number;
  armorBreak: number;
  reduce: number;
  heal: number;
  manaOnKill: number;
  all: number;
  rate: number;
}
export function army(): Army {
  const syn = synergies();
  const b = bonuses(syn);
  const gearGold = squad().reduce((a, h) => a + gear(h).gold, 0);
  return {
    castleHp: castleHp(up('castle')) * b.castleHp,
    regen: wallRegen(up('regen')) + b.regen,
    mana: manaMax(up('mana')) * b.mana,
    manaRegen: manaRegen(up('manaRegen')) * b.manaRegen,
    archers: Math.min(TIER_ARCHERS[tier()], FIRST_ARCHERS + up('archers')),
    archerDmg: archerDmg(up('arrow')) * b.archerDmg,
    archerRate: archerRate(up('rate')) * b.archerRate,
    multishot: up('multishot') * MULTISHOT,
    crit: critChance(up('crit')) + b.crit,
    critDmg: 2 + tal('t_critdmg') * 0.1 + passive('critDmg'),
    boss: 1 + tal('t_boss') * 0.06 + passive('bossDmg'),
    gold: (1 + up('gold') * 0.03) * (1 + tal('t_gold') * 0.05) * (1 + colonyBuff('gold')) * (1 + passive('goldBonus') + gearGold),
    skill: (1 + tal('t_skill') * 0.07) * (1 + colonyBuff('skill')) * (syn.includes('mage') ? 1 + SYNERGY.mage : 1),
    cd: 1 - tal('t_cd') * 0.03,
    summon:
      (1 + tal('t_summon') * 0.1) * (1 + passive('summonPower')) * (syn.includes('invocateur') ? 1 + SYNERGY.invocateur : 1),
    armorBreak: Math.min(CAPS.armor, passive('armorBreak')),
    reduce: syn.includes('paladin') ? 1 - SYNERGY.paladin : 1,
    heal: b.heal,
    manaOnKill: syn.includes('necromancien') ? SYNERGY.necromancien : 0,
    all: b.all,
    rate: 1 + passive('rate'),
  };
}

export interface HeroStats {
  def: HeroDef;
  lvl: number;
  stars: number;
  dmg: number;
  rate: number;
  hp: number;
  crit: number;
  critDmg: number;
  /** puissance de compétence : niveau du sort, équipement, talent, colonie et synergie */
  skillK: number;
  skillDmg: number;
  cd: number;
  boss: number;
  dps: number;
  power: number;
}
/** Un héros tout juste recruté. */
const NEW = { lvl: 1, stars: 0, skill: 1 };
/** `st` : niveau, étoiles et sort à considérer ; ceux du héros, sauf dans le simulateur du guide. */
export function heroStats(
  id: string,
  a = army(),
  lvlAdd = 0,
  starAdd = 0,
  st: { lvl: number; stars: number; skill: number } = S().heroes[id] ?? NEW,
): HeroStats {
  const def = HERO[id];
  const g = gear(id);
  const syn = synergies();
  const lvl = st.lvl + lvlAdd;
  const stars = st.stars + starAdd;
  const melee = def.role === 'melee';
  const glob =
    (1 + up('heroDmg') * 0.04) *
    (1 + colonyBuff('heroDmg')) *
    a.all *
    (melee ? (1 + tal('t_melee') * 0.07) * (syn.includes('guerrier') ? 1 + SYNERGY.guerrier : 1) : 1);
  const dmg = heroDmg(def.atk, lvl, stars, def.rarity) * (1 + g.dmg) * glob;
  const rate = def.rate * (1 + g.rate) * a.rate * (!melee && syn.includes('archer') ? 1 + SYNERGY.archer : 1);
  const crit = Math.min(CAPS.crit, a.crit + g.crit),
    critDmg = a.critDmg + g.critDmg;
  const hp =
    heroHp(def.hp ?? 220, lvl, stars, def.rarity) *
    (1 + g.hp) *
    (1 + up('heroHp') * 0.05) *
    (syn.includes('chevalier') ? 1 + SYNERGY.chevalier : 1);
  const skillK = skillMult(st.skill) * (1 + g.skill) * a.skill;
  const skillDmg = dmg * def.skill.power * skillK;
  const cd = def.skill.cd * a.cd * (1 - Math.min(CAPS.cd, g.cd));
  const dps = dmg * rate * (def.multi ?? 1) * (1 + crit * (critDmg - 1));
  return {
    def,
    lvl,
    stars,
    dmg,
    rate,
    hp,
    crit,
    critDmg,
    skillK,
    skillDmg,
    cd,
    boss: a.boss + g.boss,
    dps,
    power: Math.round(dps * 2.2 + (melee ? hp * 0.12 : 0) + (skillDmg / cd) * 1.4),
  };
}
export const heroUnlocked = (id: string) => !!S().heroes[id];
export const heroAvailable = (h: HeroDef) => S().best + 1 >= h.unlockWave;
export const ownedHeroes = () => HEROES.filter((h) => heroUnlocked(h.id));
/** Flèches que le rempart tire chaque seconde, Double corde comprise. */
export const arrowRate = (a = army()) => a.archers * a.archerRate * (1 + a.multishot);
/** Durée type d'une vague : elle ramène à la seconde ce qui ne sert qu'une fois, et compte la vie que les maçons réparent. */
const WAVE_TIME = 30;
/** Héros, archers, machines, mines, et vie du château avec ce qui s'en répare. Le mana n'y entre pas. */
export const armyPower = () => {
  const a = army(),
    b = up('ballista'),
    c = up('cannon'),
    m = up('bombs'),
    machines =
      (b ? ballistaDmg(b) / BALLISTA_TIME : 0) * a.rate +
      (c ? cannonDmg(c) / CANNON_TIME : 0) * a.rate +
      (m ? (mineDmg(m) * mineCount(m)) / WAVE_TIME : 0);
  return Math.round(
    squad().reduce((s, h) => s + heroStats(h, a).power, 0) +
      (arrowRate(a) * a.archerDmg + machines * a.all) * (1 + a.crit * (a.critDmg - 1)) * 2.2 +
      a.castleHp * 0.05 * (1 + a.regen * a.heal * WAVE_TIME),
  );
};

export const talentPointsTotal = () => talentPoints(S().best);
export const talentPointsSpent = () => Object.values(S().talents).reduce((a, b) => a + b, 0);
