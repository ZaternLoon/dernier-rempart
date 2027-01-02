import { DEPTH, WALL_X } from '../config/layout';
import { BOSS } from '../config/balance';
import { BOSS_SKILL, MINIONS, SKILL } from '../data/bossSkills';
import { ENEMY } from '../data/enemies';
import type { BossSkill, EnemyDef } from '../data/types';
import { Enemy } from '../entities/enemy';
import { meet } from '../systems/bestiary';
import { bus } from '../core/events';
import { rnd } from '../utils/format';
import type { Battle } from './battle';
import { arrow } from './projectiles';

/** Lance une capacité de boss et renvoie le délai avant la suivante. `rage` : vie sous `BOSS.rage`. */
export function bossSkill(b: Battle, e: Enemy, k: BossSkill, rage: boolean): number {
  const d = e.dmg,
    f = b.fx;
  const t = e.dur('special');
  e.hold(t + 0.1);
  bus.emit('bosscast', BOSS_SKILL[k].name);
  const go = (fn: () => void, at = 0.5) =>
    b.after(t * at, () => {
      if (!e.dead) fn();
    });
  const front = () => b.allies.filter((a) => !a.dead && Math.abs(a.x - e.x) < SKILL.slam.reach);
  switch (k) {
    case 'slam':
      go(() => {
        f.play('shock', e.x - 120, e.y + 6, { scale: 1.5, depth: DEPTH.units - 1 });
        f.play('cracks', e.x - 120, e.y + 6, { scale: 1.2, life: 1.8, depth: DEPTH.units - 2 });
        f.burst('stone', e.x - 120, e.y, 26);
        f.shake(0.015, 500);
        b.sfx('quake');
        front().forEach((a) => {
          b.hurtAlly(a, d * SKILL.slam.ally, e);
          a.stun = SKILL.slam.stun;
        });
        if (e.x < WALL_X + SKILL.slam.reach) b.hurtCastle(d * SKILL.slam.wall, WALL_X, 760, true, e);
      }, 0.55);
      break;
    case 'summon':
      go(() => {
        const [id, n] = MINIONS[e.id] ?? ['goblin', 4];
        b.sfx('summon');
        for (let i = 0; i < n + (rage ? SKILL.summon.rage : 0); i++) {
          const q = new Enemy(b, ENEMY[id] as EnemyDef, b.wave, false, e.x + rnd(-130, 170));
          q.reward = false;
          q.gold *= SKILL.summon.gold;
          b.enemies.push(q);
          meet(id);
          f.play('shadowburst', q.x, q.y - 40, { scale: 0.5 });
        }
      });
      break;
    case 'web':
      go(() => {
        b.sfx('splat');
        b.heroes
          .filter((h) => !h.dead)
          .slice(0, SKILL.web.heroes)
          .forEach((h, i) =>
            arrow(b, 'p_rock', e.x - 90, e.y - 130, h, {
              arc: 120 + i * 40,
              speed: 760,
              scale: 0.16,
              tint: 0xffffff,
              hit: (x, y) => {
                f.play('web', x, y, { scale: 0.62, life: 2.4, depth: h.melee ? undefined : 24 });
                h.stun = Math.max(h.stun, SKILL.web.stun);
              },
            }),
          );
        b.hurtCastle(d * SKILL.web.wall, WALL_X, 700, false, e);
      });
      break;
    case 'howl':
      go(() => {
        b.sfx('roar');
        f.shake(0.01, 700);
        f.flash(0xbfe8ff, 500, 0.4);
        f.play('ice', e.x - 150, e.y + 12, { oy: 0.86, scale: 1.3 });
        b.heroes.forEach((h) => {
          if (h.dead) return;
          h.slows.add(SKILL.howl.time, SKILL.howl.slow);
          h.cd += SKILL.howl.wait;
          if (h.melee) b.hurtAlly(h, d * SKILL.howl.ally, e);
        });
        b.enemies.forEach((q) => {
          if (!q.dead && q !== e) q.speed = Math.min(q.speed * (1 + SKILL.howl.haste), q.def.speed * SKILL.howl.hasteMax);
        });
      });
      break;
    case 'breath':
      go(() => {
        const s = f.play('breath', e.x - e.w * 0.42, e.y - e.alt - e.h * 0.55, {
          ox: 0.98,
          flip: true,
          scale: 1.05,
          angle: -14,
          life: 1.5,
        });
        b.sfx('fire');
        for (let i = 0; i < SKILL.breath.n; i++)
          b.after(i * 0.24, () => {
            if (e.dead) return;
            s.setPosition(e.x - e.w * 0.42, e.y - e.alt - e.h * 0.55);
            b.allies.forEach((a) => {
              if (!a.dead && a.x < e.x && a.x > e.x - SKILL.breath.reach) b.hurtAlly(a, d * SKILL.breath.ally, e);
            });
            if (e.x < WALL_X + SKILL.breath.wallReach) b.hurtCastle(d * SKILL.breath.wall, WALL_X, rnd(620, 800), i % 2 === 0, e);
            f.shake(0.004, 150);
          });
      }, 0.4);
      break;
    case 'souls':
      go(() => {
        for (let i = 0; i < (rage ? SKILL.souls.rage : SKILL.souls.n); i++)
          b.after(i * 0.11, () => {
            if (e.dead) return;
            arrow(
              b,
              'orb_soul',
              e.x - 40,
              e.y - 250,
              { x: WALL_X - rnd(20, 200), y: rnd(420, 800) },
              {
                arc: rnd(80, 340),
                speed: 620,
                scale: 0.7,
                fx: true,
                hit: (x, y) => {
                  f.play('shadowburst', x, y, { scale: 0.5 });
                  b.hurtCastle(d * SKILL.souls.wall, x, y, false, e);
                },
              },
            );
          });
        b.sfx('dark');
      });
      break;
    case 'flames':
      go(() => {
        b.sfx('fire');
        for (let i = 0; i < (rage ? SKILL.flames.rage : SKILL.flames.n); i++)
          b.after(i * 0.14, () => {
            const x = rnd(WALL_X - 60, Math.max(WALL_X + 100, e.x - 120));
            arrow(
              b,
              'meteor',
              x + 320,
              -100,
              { x, y: 880 },
              {
                arc: 0,
                speed: 900,
                scale: 0.55,
                fx: true,
                trail: 'ember',
                hit: (px, py) => {
                  f.play('explosion', px, py - 30, { scale: 0.9 });
                  b.sfx('explosion', 0.5);
                  f.shake(0.005, 140);
                  b.allies.forEach((a) => {
                    if (!a.dead && Math.abs(a.x - px) < SKILL.flames.radius) b.hurtAlly(a, d * SKILL.flames.ally, e);
                  });
                  if (px < WALL_X + 70) b.hurtCastle(d * SKILL.flames.wall, WALL_X, 780, true, e);
                },
              },
            );
          });
      });
      break;
    case 'boulder':
      go(() => {
        arrow(
          b,
          'meteor',
          e.x - 60,
          e.y - 330,
          { x: WALL_X - 60, y: 660 },
          {
            arc: 260,
            speed: 700,
            scale: 0.95,
            fx: true,
            trail: 'ember',
            hit: (x, y) => {
              f.play('explosion', x, y, { scale: 1.6 });
              b.sfx('explosion');
              f.shake(0.014, 420);
              b.hurtCastle(d * SKILL.boulder.wall, WALL_X, y, true, e);
            },
          },
        );
        b.sfx('hammer');
      }, 0.55);
      break;
  }
  return rage ? BOSS.rageEvery : BOSS.every;
}
