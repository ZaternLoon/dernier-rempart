import { BOSSES, ENEMIES } from '../data/enemies';
import type { BossDef, EnemyDef } from '../data/types';
import { isBossWave, waveBudget } from '../config/balance';

export interface Spawn {
  def: EnemyDef | BossDef;
  at: number;
  elite: boolean;
}
/** Générateur déterministe : la même vague produit toujours la même composition. */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const bossForWave = (w: number): BossDef => BOSSES[(Math.floor(w / 10) - 1) % BOSSES.length];

export function buildWave(w: number): Spawn[] {
  const r = rng(w * 7919 + 13);
  const out: Spawn[] = [];
  let budget = waveBudget(w) * (isBossWave(w) ? 0.55 : 1);
  const pool = ENEMIES.filter((e) => e.from <= w);
  const fresh = pool.filter((e) => w - e.from < 4);
  // 3 à 5 familles par vague ; les nouveautés sont mises en avant
  const kinds: EnemyDef[] = [];
  const n = Math.min(pool.length, 2 + Math.floor(r() * 2) + (w > 20 ? 1 : 0));
  if (fresh.length) kinds.push(fresh[fresh.length - 1]);
  let guard = 0;
  while (kinds.length < n && guard++ < 60) {
    const near = pool.filter((e) => e.from > w - 42 || w < 42 || r() < 0.25);
    const src = near.length ? near : pool;
    const tot = src.reduce((a, e) => a + e.weight, 0);
    let q = r() * tot;
    const k = src.find((e) => (q -= e.weight) <= 0) ?? src[0];
    if (!kinds.includes(k)) kinds.push(k);
  }
  let t = 0.6;
  const scaleCost = 1 + Math.max(0, w - 30) * 0.012;
  let count = 0;
  while (budget > 0 && count < 70) {
    const k = kinds[Math.floor(r() * kinds.length)];
    const group = Math.max(1, Math.min(6, Math.round((1 + r() * 3.2) * (k.cost < 2 ? 1.3 : k.cost > 6 ? 0.45 : 0.9))));
    for (let i = 0; i < group && budget > 0; i++) {
      const elite = w >= 12 && r() < 0.035 + Math.min(0.06, w * 0.0006);
      out.push({ def: k, at: t, elite });
      budget -= k.cost * (elite ? 3 : 1) * (1 / scaleCost) * 1.0;
      t += 0.28 + r() * 0.42;
      count++;
    }
    t += Math.max(0.5, 2.1 - w * 0.012) * (0.6 + r() * 0.8);
  }
  if (isBossWave(w)) out.push({ def: bossForWave(w), at: Math.max(3, t * 0.45), elite: false });
  return out.sort((a, b) => a.at - b.at);
}
export const waveEnemies = (w: number) => [...new Set(buildWave(w).map((s) => s.def.id))];
