import type { Cost, Rarity, Resource } from '../data/types';
import { bus } from '../core/events';
import { EQUIPMENT, RARITIES, EQUIP, EQUIP_MAX, equipCost } from '../data/equipment';
import { COLONIES, COLONY_MAX } from '../data/colonies';
import { HERO } from '../data/heroes';
import { UPGRADE } from '../data/upgrades';
import {
  COLONY_HOURS,
  DAILY_HOURS,
  FIRST_ARCHERS,
  OFFLINE_CAP_H,
  OFFLINE_EFFICIENCY,
  OFFLINE_GOLD,
  OFFLINE_MIN_S,
  SKILL_MAX,
  STAR_MAX,
  STAR_STEP,
  TIER_ARCHERS,
  castleTier,
  daily,
  heroCost,
  heroStarCost,
  skillCost,
  waveBonusGold,
} from '../config/balance';
import { S, save, ItemState } from './save';
import { army, tal, tier } from './stats';

export const RES: Record<Resource, { name: string; icon: string; css: string }> = {
  gold: { name: 'Or', icon: 'gold', css: '#ffd75e' },
  gems: { name: 'Gemmes', icon: 'gems', css: '#ff8ab8' },
  crystals: { name: 'Cristaux', icon: 'crystals', css: '#7fe6ff' },
  stardust: { name: 'Poussière d’étoile', icon: 'stardust', css: '#fff0a0' },
};

export const canPay = (c: Cost) => (Object.keys(c) as Resource[]).every((k) => S().res[k] + 1e-6 >= (c[k] ?? 0));
export const missing = (c: Cost) => (Object.keys(c) as Resource[]).find((k) => S().res[k] + 1e-6 < (c[k] ?? 0));
export function pay(c: Cost) {
  if (!canPay(c)) {
    const m = missing(c)!;
    bus.emit('toast', `Il manque : ${RES[m].name.toLowerCase()}`, RES[m].icon);
    bus.emit('sfx', 'deny');
    return false;
  }
  (Object.keys(c) as Resource[]).forEach((k) => {
    S().res[k] -= c[k] ?? 0;
  });
  bus.emit('res');
  return true;
}
export function gain(c: Cost) {
  (Object.keys(c) as Resource[]).forEach((k) => {
    S().res[k] += c[k] ?? 0;
    if (k === 'gold') S().stats.gold += c[k] ?? 0;
  });
  bus.emit('res');
}

// ------------------------------------------------------------------ améliorations
export const upgradeMax = (id: string) => (id === 'archers' ? TIER_ARCHERS[tier()] - FIRST_ARCHERS : UPGRADE[id].max);
export function buyUpgrade(id: string) {
  const u = UPGRADE[id],
    l = S().upgrades[id] ?? 0;
  if (l >= upgradeMax(id)) return false;
  if (!pay(u.cost(l))) return false;
  const t = castleTier(S().upgrades.castle);
  S().upgrades[id] = l + 1;
  bus.emit('upgrade', id);
  if (id === 'castle' && castleTier(l + 1) > t) bus.emit('tier', castleTier(l + 1));
  return true;
}

// ------------------------------------------------------------------ héros
export function recruit(id: string) {
  const h = HERO[id];
  if (S().heroes[id] || !pay(h.cost)) return false;
  S().heroes[id] = { lvl: 1, stars: 0, skill: 1, gear: {} };
  bus.emit('hero', id);
  bus.emit('recruit', id);
  return true;
}
export function levelHero(id: string, n = 1) {
  let k = 0;
  for (; k < n; k++) {
    const h = S().heroes[id];
    const c = heroCost(h.lvl, HERO[id].rarity);
    if (k && !canPay(c)) break;
    if (!pay(c)) break;
    h.lvl++;
  }
  if (k) bus.emit('hero', id);
  return k > 0;
}
export function starHero(id: string) {
  const h = S().heroes[id];
  if (h.stars >= STAR_MAX || h.lvl < (h.stars + 1) * STAR_STEP) {
    bus.emit('toast', `Niveau ${(h.stars + 1) * STAR_STEP} requis`);
    return false;
  }
  if (!pay(heroStarCost(h.stars, HERO[id].rarity))) return false;
  h.stars++;
  bus.emit('hero', id);
  return true;
}
export function levelSkill(id: string) {
  const h = S().heroes[id];
  if (h.skill >= SKILL_MAX || !pay(skillCost(h.skill, HERO[id].rarity))) return false;
  h.skill++;
  bus.emit('hero', id);
  return true;
}
export function place(slot: number, id: string | null) {
  const s = S().slots;
  if (id) {
    const o = s.indexOf(id);
    if (o >= 0) s[o] = s[slot];
  }
  s[slot] = id;
  bus.emit('slots');
}

// ------------------------------------------------------------------ équipements
/** Part des tirages qui ne choisissent que parmi les modèles les plus rares possibles. */
export const TOP_PICK = 0.6;
const LUCK: [Rarity, number][] = [
  ['mythique', 0.002],
  ['legendaire', 0.016],
  ['epique', 0.075],
  ['rare', 0.28],
];
/** Chances de chaque rareté, de la plus haute à `floor` : leur somme vaut 1. `bonus` vient du coffre ou de la vague ; le talent multiplie le tout. */
export function odds(bonus = 0, floor: Rarity = 'commun'): [Rarity, number][] {
  const k = (1 + bonus) * (1 + tal('t_loot') * 0.06),
    least = RARITIES.indexOf(floor);
  let left = 1;
  const l = LUCK.filter(([n]) => RARITIES.indexOf(n) > least).map(([n, p]): [Rarity, number] => {
    const q = Math.min(left, p * k);
    left -= q;
    return [n, q];
  });
  return [...l, [floor, left]];
}
export function rollRarity(bonus = 0, floor: Rarity = 'commun'): Rarity {
  let r = Math.random();
  for (const [n, p] of odds(bonus, floor)) if ((r -= p) < 0) return n;
  return floor;
}
/** Modèles qui existent dans une rareté, et les plus rares d'entre eux, favorisés au tirage. */
export function models(rarity: Rarity, slot?: string) {
  const r = RARITIES.indexOf(rarity),
    pool = EQUIPMENT.filter((e) => RARITIES.indexOf(e.min) <= r && (!slot || e.slot === slot));
  return { pool, top: pool.filter((e) => RARITIES.indexOf(e.min) >= r - 1) };
}
export function makeItem(rarity: Rarity, slot?: string): ItemState {
  const { pool, top } = models(rarity, slot);
  const src = top.length && Math.random() < TOP_PICK ? top : pool;
  const it: ItemState = { uid: S().uid++, base: src[Math.floor(Math.random() * src.length)].id, rarity, lvl: 1, isNew: true };
  S().items.push(it);
  bus.emit('items');
  return it;
}
export const ownerOf = (uid: number) => Object.keys(S().heroes).find((h) => Object.values(S().heroes[h].gear).includes(uid));
export function equip(hero: string, uid: number) {
  const it = S().items.find((i) => i.uid === uid)!;
  const o = ownerOf(uid);
  const sl = EQUIP[it.base].slot;
  if (o) delete S().heroes[o].gear[sl];
  S().heroes[hero].gear[sl] = uid;
  it.isNew = false;
  bus.emit('hero', hero);
  bus.emit('items');
}
export function unequip(hero: string, slot: 'arme' | 'armure' | 'relique') {
  delete S().heroes[hero].gear[slot];
  bus.emit('hero', hero);
  bus.emit('items');
}
export function levelItem(uid: number) {
  const it = S().items.find((i) => i.uid === uid)!;
  if (it.lvl >= EQUIP_MAX || !pay(equipCost(it.rarity, it.lvl))) return false;
  it.lvl++;
  bus.emit('items');
  return true;
}
export const salvageValue = (it: { rarity: Rarity }): Cost => {
  const r = RARITIES.indexOf(it.rarity);
  return r >= 3 ? { crystals: [0, 1, 4, 14, 45][r], stardust: r - 2 } : { crystals: [1, 2, 6][r] };
};
export function salvage(uid: number) {
  const i = S().items.findIndex((q) => q.uid === uid);
  if (i < 0 || ownerOf(uid)) return false;
  gain(salvageValue(S().items[i]));
  S().items.splice(i, 1);
  bus.emit('items');
  return true;
}
/** Fusion : trois objets non équipés de même rareté en donnent un de la rareté supérieure, au même emplacement que le premier. */
export function mergeCandidates(it: ItemState) {
  return S()
    .items.filter((q) => q.uid !== it.uid && q.rarity === it.rarity && !ownerOf(q.uid))
    .sort(
      (a, b) =>
        (EQUIP[a.base].slot === EQUIP[it.base].slot ? -1 : 0) - (EQUIP[b.base].slot === EQUIP[it.base].slot ? -1 : 0) ||
        a.lvl - b.lvl,
    );
}
export function merge(uid: number): ItemState | null {
  const it = S().items.find((i) => i.uid === uid)!;
  const r = RARITIES.indexOf(it.rarity);
  const c = mergeCandidates(it).slice(0, 2);
  if (r >= 4 || c.length < 2 || ownerOf(uid)) return null;
  const kill = new Set([uid, ...c.map((q) => q.uid)]);
  S().items = S().items.filter((i) => !kill.has(i.uid));
  S().stats.merges++;
  return makeItem(RARITIES[r + 1], EQUIP[it.base].slot);
}

// ------------------------------------------------------------------ coffres
export const CHESTS = [
  {
    id: 'bois',
    name: 'Coffre de voyage',
    cost: { gems: 30 } as Cost,
    n: 1,
    floor: 'commun' as Rarity,
    bonus: 0,
    tint: 0xffffff,
    desc: '1 équipement, parfois rare',
  },
  {
    id: 'royal',
    name: 'Coffre royal',
    cost: { gems: 130 } as Cost,
    n: 3,
    floor: 'rare' as Rarity,
    bonus: 0.6,
    tint: 0x9ad0ff,
    desc: '3 équipements rares ou mieux',
  },
  {
    id: 'astral',
    name: 'Coffre astral',
    cost: { gems: 420 } as Cost,
    n: 4,
    floor: 'epique' as Rarity,
    bonus: 2,
    tint: 0xe0a0ff,
    desc: '4 équipements épiques ou mieux',
  },
];
export function openChest(i: number, free = false): ItemState[] | null {
  const c = CHESTS[i];
  if (!free && !pay(c.cost)) return null;
  S().stats.chests++;
  return Array.from({ length: c.n }, () => makeItem(rollRarity(c.bonus, c.floor)));
}

// ------------------------------------------------------------------ colonies et temps hors ligne
export const colonyMult = () => 1 + tal('t_colony') * 0.08;
export const colonyRate = (id: string) => {
  const c = COLONIES.find((q) => q.id === id)!;
  return c.prod ? c.prod.perMin(S().colonies[id] ?? 0) * colonyMult() : 0;
};
export const colonyCap = (id: string) => colonyRate(id) * 60 * COLONY_HOURS;
export function buyColony(id: string) {
  const c = COLONIES.find((q) => q.id === id)!;
  const l = S().colonies[id] ?? 0;
  if (S().best < c.unlock || l >= COLONY_MAX || !pay(c.cost(l))) return false;
  S().colonies[id] = l + 1;
  bus.emit('colony', id);
  return true;
}
export function tickColonies(sec: number) {
  for (const c of COLONIES)
    if (c.prod && S().colonies[c.id]) {
      const cap = colonyCap(c.id);
      S().stock[c.id] = Math.min(cap, (S().stock[c.id] ?? 0) + (colonyRate(c.id) * sec) / 60);
    }
}
export function collect(id?: string): Cost {
  const out: Cost = {};
  for (const c of COLONIES)
    if (c.prod && (!id || id === c.id)) {
      const q = S().stock[c.id] ?? 0;
      const v = c.prod.res === 'gold' ? Math.floor(q) : Math.floor(q * 100) / 100;
      const whole = Math.floor(v);
      if (whole > 0) {
        out[c.prod.res] = (out[c.prod.res] ?? 0) + whole;
        S().stock[c.id] = q - whole;
      }
    }
  if (Object.keys(out).length) gain(out);
  return out;
}
export interface OfflineGain {
  sec: number;
  cost: Cost;
}
export function offline(): OfflineGain | null {
  const sec = Math.min(save.away, OFFLINE_CAP_H * 3600);
  save.away = 0;
  if (sec < OFFLINE_MIN_S) return null;
  const out: Cost = {};
  const gold = (S().best ? waveBonusGold(S().best) * OFFLINE_GOLD * army().gold : 0) * (sec / 60) * OFFLINE_EFFICIENCY;
  if (gold > 1) out.gold = Math.floor(gold);
  for (const c of COLONIES)
    if (c.prod && S().colonies[c.id]) {
      const v = Math.floor((colonyRate(c.id) * sec) / 60);
      if (v > 0) out[c.prod.res] = (out[c.prod.res] ?? 0) + v;
    }
  return Object.keys(out).length ? { sec, cost: out } : null;
}
export const dailyReady = () => Date.now() - S().daily > DAILY_HOURS * 3600 * 1000;
export function claimDaily(): Cost | null {
  if (!dailyReady()) return null;
  S().daily = Date.now();
  const c = daily(S().best);
  gain(c);
  return c;
}

/** Échoppe : conversions dont le taux suit la progression. */
export const TRADES = [
  { id: 'g1', give: { gems: 20 } as Cost, get: (): Cost => ({ gold: Math.round(waveBonusGold(Math.max(1, S().best)) * 14) }) },
  { id: 'g2', give: { gems: 50 } as Cost, get: (): Cost => ({ crystals: 12 + Math.floor(S().best / 6) }) },
  { id: 'g3', give: { crystals: 40 } as Cost, get: (): Cost => ({ stardust: 2 }) },
  {
    id: 'g4',
    give: { crystals: 15 } as Cost,
    get: (): Cost => ({ gold: Math.round(waveBonusGold(Math.max(1, S().best)) * 10) }),
  },
];
