import { BOSSES, ENEMIES } from '../data/enemies';
import type { BossDef, EnemyDef } from '../data/types';
import { BOSS, ELITE, HORDE, WAVE_MAX, eliteChance, enemyDmg, enemyGold, enemyHp, isBossWave, waveBudget, waveDiscount } from '../config/balance';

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
  let budget = waveBudget(w) * (isBossWave(w) ? BOSS.escort : 1);
  const pool = ENEMIES.filter((e) => e.from <= w);
  const fresh = pool.filter((e) => w - e.from < 4);
  // 2 à 5 familles par vague ; les nouveautés sont mises en avant
  const kinds: EnemyDef[] = [];
  const n = Math.min(pool.length, 2 + Math.floor(r() * 2) + (w > 20 ? 1 : 0));
  if (fresh.length) kinds.push(fresh[fresh.length - 1]);
  const draw = (src: EnemyDef[], share: (e: EnemyDef) => number) => {
    let q = r() * src.reduce((a, e) => a + share(e), 0);
    return src.find((e) => (q -= share(e)) <= 0) ?? src[0];
  };
  // passé HORDE.from, des troupes légères escortent toujours les grands monstres : la horde reste une horde
  const horde = w >= HORDE.from;
  if (horde) kinds.push(draw(pool.filter((e) => e.cost <= HORDE.light), (e) => e.weight));
  let guard = 0;
  while (kinds.length < n + (horde ? 1 : 0) && guard++ < 60) {
    const near = pool.filter((e) => e.from > w - 42 || w < 42 || r() < 0.25);
    const k = draw(near.length ? near : pool, (e) => e.weight);
    if (!kinds.includes(k)) kinds.push(k);
  }
  let t = 0.6;
  const scaleCost = waveDiscount(w);
  let count = 0;
  while (budget > 0 && count < WAVE_MAX) {
    const k = horde ? draw(kinds, (e) => e.cost ** -HORDE.lean) : kinds[Math.floor(r() * kinds.length)];
    const group = Math.max(1, Math.min(6, Math.round((1 + r() * 3.2) * (k.cost < 2 ? 1.3 : k.cost > 6 ? 0.45 : 0.9))));
    for (let i = 0; i < group && budget > 0; i++) {
      const elite = w >= ELITE.from && r() < eliteChance(w);
      out.push({ def: k, at: t, elite });
      budget -= k.cost * (elite ? ELITE.budget : 1) * (1 / scaleCost) * 1.0;
      t += 0.28 + r() * 0.42;
      count++;
    }
    t += Math.max(0.5, 2.1 - w * 0.012) * (0.6 + r() * 0.8);
  }
  if (isBossWave(w)) out.push({ def: bossForWave(w), at: Math.max(3, t * 0.45), elite: false });
  return out.sort((a, b) => a.at - b.at);
}
/** Vie, dégâts et or d'un ennemi à une vague donnée : le combat et le guide lisent les mêmes. */
export const foeAt = (def: EnemyDef | BossDef, w: number, elite = false) => ({
  hp:
    enemyHp(def.hp, w) *
    (elite ? ELITE.hp : 1) *
    (def.traits.includes('boss') ? 1 + Math.max(0, Math.floor((w - def.from) / BOSS.cycle)) * BOSS.again : 1),
  dmg: enemyDmg(def.dmg, w) * (elite ? ELITE.dmg : 1),
  gold: enemyGold(def.gold, w) * (elite ? ELITE.gold : 1),
});
export const waveEnemies = (w: number) => [...new Set(buildWave(w).map((s) => s.def.id))];
