import { DEPTH, WALL_X } from '../config/layout';
import { ENEMY } from '../data/enemies';
import type { BossSkill, EnemyDef } from '../data/types';
import { Enemy } from '../entities/enemy';
import { bus } from '../core/events';
import { rnd } from '../utils/format';
import type { Battle } from './battle';
import { arrow } from './projectiles';

const MINIONS: Record<string, [string, number]> = {
  gorrak: ['goblin', 5],
  arachnea: ['spider', 3],
  necrothus: ['skeleton', 4],
  malgorth: ['imp', 4],
};
const NAMES: Record<BossSkill, string> = {
  slam: 'Frappe titanesque',
  summon: 'Appel des serviteurs',
  web: 'Toile gluante',
  howl: 'Hurlement glacial',
  breath: 'Souffle ardent',
  souls: 'Salve d’âmes',
  flames: 'Brasier infernal',
  boulder: 'Roc en fusion',
};

/** Lance une capacité de boss et renvoie le délai avant la suivante. `rage` : moins de 40 % de vie. */
export function bossSkill(b: Battle, e: Enemy, k: BossSkill, rage: boolean): number {
  const d = e.dmg,
    f = b.fx;
  const t = e.dur('special');
  e.hold(t + 0.1);
  bus.emit('bosscast', NAMES[k]);
  const go = (fn: () => void, at = 0.5) =>
    b.after(t * at, () => {
      if (!e.dead) fn();
    });
  const front = () => b.allies.filter((a) => !a.dead && Math.abs(a.x - e.x) < 420);
  switch (k) {
    case 'slam':
      go(() => {
        f.play('shock', e.x - 120, e.y + 6, { scale: 1.5, depth: DEPTH.units - 1 });
        f.play('cracks', e.x - 120, e.y + 6, { scale: 1.2, life: 1.8, depth: DEPTH.units - 2 });
        f.burst('stone', e.x - 120, e.y, 26);
        f.shake(0.015, 500);
        b.sfx('quake');
        front().forEach((a) => {
          b.hurtAlly(a, d * 0.9, e);
          a.stun = 1.2;
        });
        if (e.x < WALL_X + 420) b.hurtCastle(d * 1.5, WALL_X, 760, true);
      }, 0.55);
      break;
    case 'summon':
      go(() => {
        const [id, n] = MINIONS[e.id] ?? ['goblin', 4];
        b.sfx('summon');
        for (let i = 0; i < n + (rage ? 2 : 0); i++) {
          const q = new Enemy(b, ENEMY[id] as EnemyDef, b.wave, false, e.x + rnd(-130, 170));
          q.reward = false;
          q.gold *= 0.3;
          b.enemies.push(q);
          f.play('shadowburst', q.x, q.y - 40, { scale: 0.5 });
        }
      });
      break;
    case 'web':
      go(() => {
        b.sfx('splat');
        b.heroes
          .filter((h) => !h.dead)
          .slice(0, 4)
          .forEach((h, i) =>
            arrow(b, 'p_rock', e.x - 90, e.y - 130, h, {
              arc: 120 + i * 40,
              speed: 760,
              scale: 0.16,
              tint: 0xffffff,
              hit: (x, y) => {
                f.play('web', x, y, { scale: 0.62, life: 2.4, depth: h.melee ? undefined : 24 });
                h.stun = Math.max(h.stun, 2.2);
              },
            }),
          );
        b.hurtCastle(d * 0.5, WALL_X, 700);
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
          h.slow = 4;
          h.slowK = 0.5;
          h.cd += 1;
          if (h.melee) b.hurtAlly(h, d * 0.5, e);
        });
        b.enemies.forEach((q) => {
          if (!q.dead && q !== e) q.speed = Math.min(q.speed * 1.12, q.def.speed * 1.5);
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
        for (let i = 0; i < 6; i++)
          b.after(i * 0.24, () => {
            if (e.dead) return;
            s.setPosition(e.x - e.w * 0.42, e.y - e.alt - e.h * 0.55);
            b.allies.forEach((a) => {
              if (!a.dead && a.x < e.x && a.x > e.x - 900) b.hurtAlly(a, d * 0.28, e);
            });
            if (e.x < WALL_X + 1000) b.hurtCastle(d * 0.4, WALL_X, rnd(620, 800), i % 2 === 0);
            f.shake(0.004, 150);
          });
      }, 0.4);
      break;
    case 'souls':
      go(() => {
        for (let i = 0; i < (rage ? 10 : 7); i++)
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
                  b.hurtCastle(d * 0.28, x, y);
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
        for (let i = 0; i < (rage ? 9 : 6); i++)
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
                    if (!a.dead && Math.abs(a.x - px) < 110) b.hurtAlly(a, d * 0.5, e);
                  });
                  if (px < WALL_X + 70) b.hurtCastle(d * 0.35, WALL_X, 780, true);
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
              b.hurtCastle(d * 1.4, WALL_X, y, true);
            },
          },
        );
        b.sfx('hammer');
      }, 0.55);
      break;
  }
  return rage ? 5 : 7.5;
}
