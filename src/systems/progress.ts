import type { Cost } from '../data/types';
import { ACHIEVEMENTS, AchievementDef } from '../data/achievements';
import { COLONIES } from '../data/colonies';
import { HEROES } from '../data/heroes';
import { envForWave, ENVS } from '../data/environments';
import { REWARD, isBossWave, waveBonusGold } from '../config/balance';
import { bus } from '../core/events';
import { S, ItemState } from './save';
import { gain, makeItem, rollRarity, dailyReady, colonyCap } from './economy';
import { army, heroAvailable, talentPointsSpent, talentPointsTotal, up } from './stats';

export interface WaveReward {
  wave: number;
  first: boolean;
  gold: number;
  cost: Cost;
  items: ItemState[];
  unlocked: string[];
  territory?: string;
  colonies: string[];
}

/** Résultat d'une victoire : records, récompenses de première fois, butin et déblocages. */
export function winWave(w: number, gold: number): WaveReward {
  const s = S();
  const first = w > s.best;
  const before = new Set(HEROES.filter(heroAvailable).map((h) => h.id));
  const r: WaveReward = { wave: w, first, gold, cost: {}, items: [], unlocked: [], colonies: [] };
  if (first) {
    s.best = w;
    r.cost.gems = REWARD.firstGems(w);
    if (REWARD.firstCrystals(w)) r.cost.crystals = REWARD.firstCrystals(w);
    if (REWARD.firstStardust(w)) r.cost.stardust = REWARD.firstStardust(w);
    r.unlocked = HEROES.filter((h) => heroAvailable(h) && !before.has(h.id)).map((h) => h.id);
    r.colonies = COLONIES.filter((c) => c.unlock === w).map((c) => c.name);
    const env = envForWave(w + 1);
    if (env.id !== envForWave(w).id && w < ENVS.length * 10) r.territory = env.name;
  } else if (isBossWave(w)) r.cost.crystals = REWARD.againCrystals(w);
  if (isBossWave(w)) r.items.push(makeItem(rollRarity(REWARD.luck(w), first ? 'rare' : 'commun')));
  else if (w >= REWARD.dropFrom && ((w === REWARD.dropFrom && first) || Math.random() < REWARD.drop))
    r.items.push(makeItem(rollRarity(REWARD.luck(w))));
  gain(r.cost);
  if (!s.farm) s.wave = Math.min(w + 1, s.best + 1);
  return r;
}
/** Une défaite rapporte un peu d'or de consolation, pour que chaque essai fasse progresser. */
export function loseWave(w: number) {
  const g = Math.round(waveBonusGold(w) * REWARD.defeat * army().gold);
  gain({ gold: g });
  return g;
}

// ------------------------------------------------------------------ succès
export function achValue(a: AchievementDef): number {
  const s = S();
  switch (a.stat) {
    case 'heroes':
      return Object.keys(s.heroes).length;
    case 'best':
      return s.best;
    case 'castle':
      return up('castle');
    case 'colonies':
      return Object.values(s.colonies).filter((l) => l > 0).length;
    case 'equip':
      return s.items.length;
    case 'stars':
      return Object.values(s.heroes).reduce((n, h) => n + h.stars, 0);
    default:
      return s.stats[a.stat];
  }
}
export const achStep = (a: AchievementDef) => S().ach[a.id] ?? 0;
export const achReady = (a: AchievementDef) => {
  const i = achStep(a);
  return i < a.steps.length && achValue(a) >= a.steps[i];
};
export function claimAch(a: AchievementDef): Cost | null {
  if (!achReady(a)) return null;
  const i = achStep(a);
  const c = a.reward(i);
  S().ach[a.id] = i + 1;
  gain(c);
  bus.emit('ach');
  return c;
}

/** Pastilles de la barre de navigation. */
export function alerts(): Record<string, boolean> {
  const s = S();
  return {
    succes: ACHIEVEMENTS.some(achReady),
    ressources: dailyReady(),
    competences: talentPointsTotal() > talentPointsSpent(),
    equipements: s.items.some((i) => i.isNew),
    heros: HEROES.some(
      (h) => !s.heroes[h.id] && heroAvailable(h) && Object.entries(h.cost).every(([k, v]) => s.res[k as 'gold'] >= (v ?? 0)),
    ),
    colonies: COLONIES.some(
      (c) =>
        (c.prod && s.colonies[c.id] && (s.stock[c.id] ?? 0) >= Math.max(1, colonyCap(c.id) * 0.9)) ||
        (!s.colonies[c.id] && s.best >= c.unlock && s.res.gold >= (c.cost(0).gold ?? 0)),
    ),
  };
}
