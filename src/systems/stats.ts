/** Statistiques dérivées : réunit niveaux, équipements, talents, colonies, passifs et synergies en un seul instantané. */
import { HERO, HEROES } from '../data/heroes';
import { COLONIES } from '../data/colonies';
import { EQUIP, EquipStat, equipValue } from '../data/equipment';
import type { HeroDef, HeroClass } from '../data/types';
import {
  TIER_ARCHERS,
  TIER_SLOTS,
  archerDmg,
  archerRate,
  castleHp,
  castleTier,
  heroDmg,
  heroHp,
  skillMult,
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
  return (Object.keys(n) as HeroClass[]).filter((c) => (n[c] ?? 0) >= 2);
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

const PASSIVE: Partial<Record<string, Record<string, number>>> = {
  castleHp: { aldric: 0.12, godefroy: 0.2, koru: 0.14, auguste: 0.18 },
  allDmg: { mirabel: 0.12, seraphine: 0.16, artheon: 0.22 },
  archerRate: { elwyn: 0.12 },
  mana: { voltar: 0.15, morwen: 0.2, astraea: 0.25 },
  crit: { isaure: 0.08, ombre: 0.1 },
  critDmg: { kenji: 0.3, kage: 0.35 },
  bossDmg: { sigrun: 0.25, odrak: 0.35 },
  regen: { sylvan: 0.01, celeste: 0.015 },
  goldBonus: { brunhart: 0.1, anselme: 0.12, mortis: 0.2 },
  rate: { ragna: 0.08, fauvel: 0.08 },
  summonPower: { zahra: 0.4 },
  armorBreak: { gaspard: 0.3, gromm: 0.3 },
};
/** Somme d'un passif sur les héros placés. */
export const passive = (id: string) => squad().reduce((a, h) => a + (HERO[h].passiveId === id ? (PASSIVE[id]?.[h] ?? 0) : 0), 0);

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
  const syn = new Set(synergies());
  const all = 1 + passive('allDmg') + (syn.has('legendaire') ? 0.2 : 0);
  const gearGold = squad().reduce((a, h) => a + gear(h).gold, 0);
  return {
    castleHp: castleHp(up('castle')) * (1 + tal('t_wall') * 0.06) * (1 + passive('castleHp')),
    regen: up('regen') * 0.0008 + passive('regen') * 0.25,
    mana: (100 + up('mana') * 6) * (1 + passive('mana')),
    manaRegen: (5 + up('manaRegen') * 0.35) * (1 + tal('t_mana') * 0.05),
    archers: Math.min(TIER_ARCHERS[tier()], 2 + up('archers')),
    archerDmg: archerDmg(up('arrow')) * (1 + tal('t_archer') * 0.06) * (1 + colonyBuff('archerDmg')) * all,
    archerRate: archerRate(up('rate')) * (1 + passive('archerRate') + passive('rate')),
    multishot: up('multishot') * 0.03,
    crit: 0.05 + up('crit') * 0.006 + passive('crit') + (syn.has('assassin') ? 0.15 : 0),
    critDmg: 2 + tal('t_critdmg') * 0.1 + passive('critDmg'),
    boss: 1 + tal('t_boss') * 0.06 + passive('bossDmg'),
    gold: (1 + up('gold') * 0.03) * (1 + tal('t_gold') * 0.05) * (1 + colonyBuff('gold')) * (1 + passive('goldBonus') + gearGold),
    skill: (1 + tal('t_skill') * 0.07) * (1 + colonyBuff('skill')) * (syn.has('mage') ? 1.25 : 1),
    cd: 1 - tal('t_cd') * 0.03,
    summon: (1 + tal('t_summon') * 0.1) * (1 + passive('summonPower')) * (syn.has('invocateur') ? 1.5 : 1),
    armorBreak: Math.min(0.9, passive('armorBreak')),
    reduce: syn.has('paladin') ? 0.85 : 1,
    heal: syn.has('guerisseur') ? 1.3 : 1,
    manaOnKill: syn.has('necromancien') ? 0.6 : 0,
    all,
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
  skillDmg: number;
  cd: number;
  boss: number;
  dps: number;
  power: number;
}
export function heroStats(id: string, a = army(), lvlAdd = 0): HeroStats {
  const def = HERO[id];
  const st = S().heroes[id] ?? { lvl: 1, stars: 0, skill: 1, gear: {} };
  const g = gear(id);
  const syn = synergies();
  const lvl = st.lvl + lvlAdd;
  const melee = def.role === 'melee';
  const glob =
    (1 + up('heroDmg') * 0.04) *
    (1 + colonyBuff('heroDmg')) *
    a.all *
    (melee ? (1 + tal('t_melee') * 0.07) * (syn.includes('guerrier') ? 1.2 : 1) : 1);
  const dmg = heroDmg(def.atk, lvl, st.stars, def.rarity) * (1 + g.dmg) * glob;
  const rate = def.rate * (1 + g.rate) * a.rate * (!melee && syn.includes('archer') ? 1.2 : 1);
  const crit = Math.min(0.9, a.crit + g.crit),
    critDmg = a.critDmg + g.critDmg;
  const hp =
    heroHp(def.hp ?? 220, lvl, st.stars, def.rarity) *
    (1 + g.hp) *
    (1 + up('heroHp') * 0.05) *
    (syn.includes('chevalier') ? 1.25 : 1);
  const skillDmg = dmg * def.skill.power * skillMult(st.skill) * (1 + g.skill) * a.skill;
  const cd = def.skill.cd * a.cd * (1 - Math.min(0.5, g.cd));
  const dps = dmg * rate * (def.multi ?? 1) * (1 + crit * (critDmg - 1));
  return {
    def,
    lvl,
    stars: st.stars,
    dmg,
    rate,
    hp,
    crit,
    critDmg,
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
export const armyPower = () => {
  const a = army();
  return Math.round(
    squad().reduce((s, h) => s + heroStats(h, a).power, 0) + a.archers * a.archerDmg * a.archerRate * 2.2 + a.castleHp * 0.05,
  );
};

export const talentPointsTotal = () => Math.floor(S().best / 2) + Math.floor(S().best / 10);
export const talentPointsSpent = () => Object.values(S().talents).reduce((a, b) => a + b, 0);
