import Phaser from 'phaser';
import { DEPTH, WALL_X } from '../config/layout';
import type { Element, ProjectileId } from '../data/types';
import type { Actor } from '../entities/actor';
import type { Enemy } from '../entities/enemy';
import type { Hero } from '../entities/allies';
import type { HeroStats } from '../systems/stats';
import { rnd } from '../utils/format';
import type { Battle } from './battle';

export interface Proj {
  spr: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  arc: number;
  target?: Actor;
  hit?: (x: number, y: number, e?: any) => void;
  spin: number;
  trail?: string;
  acc: number;
  /** tir tendu perforant */
  vx?: number;
  left?: number;
  seen?: Set<Enemy>;
  band?: number;
  onPass?: (e: Enemy) => void;
  wob?: number;
  px: number;
  py: number;
}
/** Rotation si lente qu'elle ne se voit pas : l'image garde son sens au lieu de suivre la trajectoire. */
const UPRIGHT = 0.01;
/** Projectiles qui ondulent en vol. */
const FLUTTER: Partial<Record<ProjectileId, number>> = { note: 12, bee: 15, bat: 15, butterfly: 14 };
const LOOK: Record<
  ProjectileId,
  { k: string; fx?: boolean; scale: number; spin?: number; trail?: string; arc: number; speed: number; burst?: string }
> = {
  arrow: { k: 'p_arrow', scale: 0.34, arc: 55, speed: 1100, trail: 'streak' },
  arrowFire: { k: 'p_arrowFire', scale: 0.38, arc: 55, speed: 1100, trail: 'ember' },
  arrowIce: { k: 'p_arrowIce', scale: 0.38, arc: 55, speed: 1100, trail: 'snow' },
  bolt: { k: 'p_bolt', scale: 0.4, arc: 0, speed: 1700, trail: 'streak' },
  fireball: { k: 'fireball', fx: true, scale: 0.72, arc: 40, speed: 760 },
  iceShard: { k: 'p_iceShard', scale: 0.4, arc: 20, speed: 980, trail: 'snow' },
  spark: { k: 'orb_spark', fx: true, scale: 0.52, arc: 20, speed: 1000 },
  arcane: { k: 'orb_arcane', fx: true, scale: 0.66, arc: 40, speed: 780 },
  holy: { k: 'orb_holy', fx: true, scale: 0.5, arc: 30, speed: 860 },
  leaf: { k: 'p_leaf', scale: 0.26, arc: 70, speed: 760, spin: 9, trail: 'leaf' },
  spirit: { k: 'orb_spirit', fx: true, scale: 0.5, arc: 90, speed: 700 },
  skull: { k: 'p_skull', scale: 0.3, arc: 40, speed: 760, trail: 'shadow' },
  star: { k: 'p_star', scale: 0.32, arc: 60, speed: 860, spin: 7, trail: 'holy' },
  note: { k: 'p_note', scale: 0.26, arc: 60, speed: 640, trail: 'arcane' },
  shuriken: { k: 'p_shuriken', scale: 0.26, arc: 0, speed: 1350, spin: 26 },
  rock: { k: 'p_rock', scale: 0.4, arc: 200, speed: 620, spin: 4 },
  bomb: { k: 'p_bomb', scale: 0.28, arc: 160, speed: 620, spin: 7 },
  cannonball: { k: 'p_cannonball', scale: 0.24, arc: 150, speed: 820 },
  ballista: { k: 'p_bolt', scale: 0.62, arc: 0, speed: 1350 },
  soul: { k: 'orb_soul', fx: true, scale: 0.5, arc: 40, speed: 620 },
  goblinArrow: { k: 'p_arrow', scale: 0.32, arc: 80, speed: 820 },
  scythe: { k: 'w_faux', scale: 0.55, arc: 0, speed: 900, spin: 15, trail: 'shadow' },
  arrowThorn: { k: 'p_arrowThorn', scale: 0.38, arc: 55, speed: 1100, trail: 'leaf' },
  arrowMoon: { k: 'p_arrowMoon', scale: 0.4, arc: 55, speed: 1150, trail: 'snow' },
  bubble: { k: 'p_bubble', scale: 0.34, arc: 60, speed: 720, spin: 2 },
  gear: { k: 'p_gear', scale: 0.32, arc: 60, speed: 800, spin: 10 },
  flask: { k: 'p_flask', scale: 0.3, arc: 170, speed: 660, spin: 8, trail: 'poison' },
  flake: { k: 'p_flake', scale: 0.28, arc: 0, speed: 1350, spin: 16, trail: 'snow' },
  // une aile battante ne pique pas du nez : le dessin reste droit
  bee: { k: 'p_bee', scale: 0.27, arc: 50, speed: 680, spin: UPRIGHT },
  bat: { k: 'p_bat', scale: 0.34, arc: 70, speed: 740, spin: UPRIGHT, trail: 'shadow' },
  butterfly: { k: 'p_butterfly', scale: 0.38, arc: 80, speed: 760, spin: UPRIGHT, trail: 'arcane' },
  venom: { k: 'orb_soul', fx: true, scale: 0.5, arc: 60, speed: 740 },
  wail: { k: 'orb_spirit', fx: true, scale: 0.66, arc: 40, speed: 800 },
};
const sprite = (b: Battle, k: string, fx?: boolean) => {
  const s = b.scene;
  if (fx) {
    const o = s.add
      .sprite(0, 0, 'fx:' + k)
      .play('fx:' + k)
      .setOrigin(0.72, 0.5);
    return o;
  }
  return s.add.image(0, 0, 'icons', k);
};
const SIZE = 168; // côté des icônes dans l'atlas

export interface ArrowOpt {
  arc?: number;
  speed?: number;
  scale?: number;
  spin?: number;
  trail?: string;
  hit: (x: number, y: number, e?: Enemy) => void;
  fx?: boolean;
  wob?: number;
  tint?: number;
}
/** Tir balistique qui suit sa cible en douceur ; l'impact est garanti au point d'arrivée. */
export function arrow(b: Battle, k: string, x: number, y: number, t: Actor | { x: number; y: number }, o: ArrowOpt): Proj {
  const spr = sprite(b, k, o.fx).setDepth(DEPTH.projectile);
  const sc = o.scale ?? 0.34;
  spr.setScale(o.fx ? sc : sc * (SIZE / (spr.width || SIZE)));
  if (o.tint) spr.setTint(o.tint);
  const a = 'cy' in t ? t : undefined;
  const x1 = t.x,
    y1 = a ? a.cy : t.y;
  const d = Math.hypot(x1 - x, y1 - y);
  const p: Proj = {
    spr,
    x0: x,
    y0: y,
    x1,
    y1,
    t: 0,
    dur: Math.max(0.1, d / (o.speed ?? 1000)),
    arc: (o.arc ?? 60) * Math.min(1.4, d / 700),
    target: a,
    hit: o.hit,
    spin: o.spin ?? 0,
    trail: o.trail,
    acc: 0,
    wob: o.wob,
    px: x,
    py: y,
  };
  spr.setPosition(x, y);
  b.proj.push(p);
  return p;
}
export interface StraightOpt {
  dmg: number;
  pierce?: number;
  scale?: number;
  spin?: number;
  elem?: Element;
  armor?: number;
  band?: number;
  aimY?: number;
  trail?: string;
  st?: HeroStats;
  fx?: string;
  fxScale?: number;
  tint?: number;
  isFx?: boolean;
  /** ce que le tir fait de plus à chaque ennemi traversé */
  pass?: (e: Enemy) => void;
}
/** Tir tendu qui traverse plusieurs ennemis. */
export function straight(b: Battle, k: string, x: number, y: number, v: number, o: StraightOpt): Proj {
  const spr = sprite(b, k, o.isFx).setDepth(DEPTH.projectile);
  spr.setScale(o.isFx ? (o.scale ?? 1) : (o.scale ?? 0.4) * (SIZE / (spr.width || SIZE)));
  if (o.tint) spr.setTint(o.tint);
  const p: Proj = {
    spr,
    x0: x,
    y0: y,
    x1: b.W + 200,
    y1: o.aimY ?? y,
    t: 0,
    dur: (b.W + 200 - x) / v,
    arc: 0,
    spin: o.spin ?? 0,
    trail: o.trail,
    acc: 0,
    vx: v,
    left: o.pierce ?? 99,
    seen: new Set(),
    band: o.band ?? 110,
    px: x,
    py: y,
    onPass: (e) => {
      if (o.st) b.hit(e, o.dmg, o.st, o.armor);
      else b.hurt(e, o.dmg, { elem: o.elem, pierce: o.armor, big: true });
      b.fx.play(o.fx ?? 'hit', e.x, e.cy, { scale: o.fxScale ?? 0.5, angle: rnd(0, 90) });
      o.pass?.(e);
    },
  };
  spr.setPosition(x, y);
  b.proj.push(p);
  return p;
}

export function updateProj(b: Battle, dt: number) {
  const gap = b.fx.lite ? 0.07 : 0.03; // secondes entre deux éclats de traînée
  for (const p of b.proj) {
    p.t += dt / p.dur;
    if (p.target && !p.target.dead && !p.target.gone) {
      p.x1 = p.target.x;
      p.y1 = p.target.cy;
    }
    const t = Math.min(1, p.t);
    let x: number, y: number;
    if (p.vx) {
      x = p.x0 + (p.x1 - p.x0) * t;
      const k = Math.min(1, (x - p.x0) / 420);
      y = p.y0 + (p.y1 - p.y0) * k;
    } else {
      x = p.x0 + (p.x1 - p.x0) * t;
      y = p.y0 + (p.y1 - p.y0) * t - p.arc * 4 * t * (1 - t) + (p.wob ? Math.sin(p.t * 16) * p.wob : 0);
    }
    if (p.spin) p.spr.rotation += p.spin * dt;
    else p.spr.rotation = Math.atan2(y - p.py || 0.0001, x - p.px || 0.0001);
    p.px = x;
    p.py = y;
    p.spr.setPosition(x, y);
    if (p.trail) {
      p.acc += dt;
      if (p.acc > gap) {
        p.acc = 0;
        trail(b, p.trail, x, y, p.spr.rotation);
      }
    }
    if (p.vx && p.seen) {
      for (let i = 0, n = b.enemies.length; i < n; i++) {
        const e = b.enemies[i];
        if (e.dead || p.seen.has(e) || Math.abs(e.x - x) > e.w * 0.4 + 30 || Math.abs(e.cy - y) > p.band! + e.h * 0.4) continue;
        p.seen.add(e);
        p.onPass!(e);
        if (--p.left! <= 0) {
          p.t = 2;
          break;
        }
      }
    }
    if (p.t >= 1) {
      p.hit?.(x, y, p.target && !p.target.dead ? p.target : undefined);
      p.spr.destroy();
      p.dur = -1;
    }
  }
  b.proj = b.proj.filter((p) => p.dur > 0);
}
function trail(b: Battle, k: string, x: number, y: number, a: number) {
  if (k === 'streak') {
    const s = b.scene.add
      .image(x - Math.cos(a) * 26, y - Math.sin(a) * 26, 'pt', 'streak')
      .setRotation(a)
      .setAlpha(0.55)
      .setDepth(DEPTH.projectile - 1)
      .setScale(0.8, 0.5);
    b.scene.tweens.add({ targets: s, alpha: 0, scaleX: 0.3, duration: 130, onComplete: () => s.destroy() });
  } else b.fx.burst(k as any, x, y, 1);
}

// ------------------------------------------------------------------ tirs des héros
const MUZZLE: Partial<Record<string, [number, number]>> = {
  bow: [34, -62],
  crossbow: [56, -62],
  cast: [44, -104],
  book: [40, -80],
};
export function heroShot(b: Battle, h: Hero) {
  const d = h.st.def,
    L = LOOK[d.projectile ?? 'arrow'];
  const m =
    d.cls === 'archer'
      ? d.projectile === 'bolt'
        ? MUZZLE.crossbow!
        : MUZZLE.bow!
      : d.projectile === 'shuriken' || d.projectile === 'flake'
        ? [40, -70]
        : MUZZLE.cast!;
  const x = h.x + m[0] * h.scale,
    y = h.y + m[1] * h.scale;
  const n = d.multi ?? 1;
  const st = h.st;
  if (d.cls === 'archer') b.arrows(n);
  if (d.pierce) {
    const t = h.target && !h.target.dead ? h.target : b.nearest(h.x);
    if (!t) return;
    for (let i = 0; i < n; i++)
      straight(b, L.k, x, y, L.speed, {
        dmg: st.dmg,
        pierce: d.pierce,
        scale: L.scale,
        spin: L.spin,
        st,
        aimY: t.cy + (i - (n - 1) / 2) * 40,
        trail: L.trail,
        band: 70,
        fx: d.element === 'ombre' ? 'hit_magic' : d.element === 'glace' ? 'hit_ice' : 'hit',
        fxScale: 0.4,
        isFx: L.fx,
      });
    return;
  }
  for (let i = 0; i < n; i++) {
    const t = i === 0 && h.target && !h.target.dead ? h.target : b.nearest(h.x, i);
    if (!t) continue;
    const hit = (px: number, py: number, e?: Enemy) => {
      impact(b, d.projectile!, px, py, d.aoe ?? 0);
      if (d.aoe) b.blast(px, py, d.aoe, st.dmg, d.element, { st, sfx: '' });
      else if (e) b.hit(e, st.dmg, st);
      else {
        const q = b.enemies.find((z) => !z.dead && Math.abs(z.x - px) < 70);
        if (q) b.hit(q, st.dmg, st);
      }
    };
    arrow(b, L.k, x, y - i * 10, t, {
      arc: L.arc + i * 46,
      speed: L.speed,
      scale: L.scale,
      spin: L.spin,
      trail: L.trail,
      fx: L.fx,
      hit,
      wob: FLUTTER[d.projectile ?? 'arrow'] ?? 0,
    });
  }
}
function impact(b: Battle, p: ProjectileId, x: number, y: number, aoe: number) {
  const f = b.fx;
  switch (p) {
    case 'fireball':
      f.play('explosion', x, y, { scale: aoe ? aoe / 170 : 0.5 });
      b.sfx('fire', 0.5);
      break;
    case 'arrowFire':
      f.play('explosion', x, y, { scale: 0.36 });
      b.sfx('fire', 0.25);
      break;
    case 'iceShard':
    case 'arrowIce':
    case 'arrowMoon':
      f.play('hit_ice', x, y, { scale: 0.55 });
      f.burst('snow', x, y, 6);
      b.sfx('ice', 0.25);
      break;
    case 'arcane':
      f.play('arcane', x, y, { scale: aoe ? aoe / 190 : 0.4 });
      b.sfx('arcane', 0.3);
      break;
    case 'spark':
      f.play('hit', x, y, { scale: 0.5, tint: 0xbfd8ff });
      f.burst('elec', x, y, 6);
      b.sfx('thunder', 0.14, 1.6);
      break;
    case 'holy':
      f.play('hit', x, y, { scale: 0.45 });
      f.burst('holy', x, y, 6);
      break;
    case 'leaf':
      f.burst('leaf', x, y, 7);
      break;
    case 'skull':
      f.play('shadowburst', x, y, { scale: 0.45 });
      b.sfx('dark', 0.25);
      break;
    case 'star':
      f.play('hit', x, y, { scale: 0.8 });
      f.burst('holy', x, y, 10);
      b.sfx('star', 0.3);
      break;
    case 'note':
      f.burst('arcane', x, y, 7);
      break;
    case 'spirit':
      f.play('hit_ice', x, y, { scale: 0.45 });
      break;
    case 'arrowThorn':
      f.play('hit', x, y, { scale: 0.34, tint: 0xd0ff9a });
      f.burst('leaf', x, y, 5);
      b.sfx('arrowhit', 0.3);
      break;
    case 'bubble':
      f.play('hit_ice', x, y, { scale: aoe ? aoe / 110 : 0.5 });
      f.burst('snow', x, y, 8);
      b.sfx('splat', 0.25, 1.4);
      break;
    case 'gear':
      f.play('arcane', x, y, { scale: aoe ? aoe / 190 : 0.4, tint: 0xffe09a });
      f.burst('spark', x, y, 8);
      b.sfx('hammer', 0.25, 1.6);
      break;
    case 'flask':
      f.play('hit_magic', x, y, { scale: aoe ? aoe / 110 : 0.5, tint: 0xb8ff7a });
      f.burst('poison', x, y, 10);
      b.sfx('splat', 0.3);
      break;
    case 'bee':
      f.play('hit', x, y, { scale: 0.34, tint: 0xffe08a });
      b.sfx('arrowhit', 0.2, 1.7);
      break;
    case 'venom':
      f.play('hit_magic', x, y, { scale: 0.45, tint: 0xa8ff8a });
      f.burst('poison', x, y, 5);
      b.sfx('poison', 0.18);
      break;
    case 'bat':
      f.play('shadowburst', x, y, { scale: 0.42 });
      f.burst('blood', x, y, 6);
      b.sfx('bite', 0.2);
      break;
    case 'butterfly':
      f.play('arcane', x, y, { scale: aoe ? aoe / 190 : 0.4, tint: 0xffc0f0 });
      f.burst('petal', x, y, 6);
      b.sfx('star', 0.2, 1.3);
      break;
    case 'wail':
      f.play('hit_ice', x, y, { scale: aoe ? aoe / 110 : 0.5, tint: 0xa8fff0 });
      f.burst('shadow', x, y, 4);
      b.sfx('dark', 0.25, 1.4);
      break;
    default:
      f.play('hit', x, y, { scale: 0.34, angle: rnd(0, 90) });
      b.sfx('arrowhit', 0.3);
  }
}
/** Bruit d'un tir ennemi ; « dark » sinon. */
const SHOT: Partial<Record<ProjectileId, string>> = { goblinArrow: 'bow2', fireball: 'fire', iceShard: 'ice', rock: 'hammer', spark: 'thunder', arcane: 'arcane' };
/** Tir ennemi vers un allié ou vers le mur. */
export function foeShot(b: Battle, e: Enemy, t?: Actor) {
  const p = e.def.projectile!,
    L = LOOK[p];
  const tx = t ? t : { x: WALL_X - rnd(20, 90), y: 560 + rnd(0, 240) };
  const y = e.y - e.alt - e.h * (e.boss ? 0.62 : 0.55);
  b.sfx(SHOT[p] ?? 'dark', 0.3);
  const q = arrow(b, L.k, e.x - e.w * 0.45, y, tx as any, {
    arc: L.arc,
    speed: L.speed,
    scale: L.scale * (e.boss ? 1.6 : 1),
    trail: L.trail,
    fx: L.fx,
    hit: (x, yy) => {
      if (p === 'fireball') {
        b.fx.play('explosion', x, yy, { scale: e.boss ? 0.8 : 0.45 });
        b.sfx('explosion', 0.35);
      } else if (p === 'soul') b.fx.play('shadowburst', x, yy, { scale: e.boss ? 0.6 : 0.36 });
      else if (p === 'iceShard') b.fx.play('hit_ice', x, yy, { scale: 0.5 });
      else if (p === 'arcane') b.fx.play('arcane', x, yy, { scale: 0.42 });
      else if (p === 'rock') {
        b.fx.play('hit', x, yy, { scale: 0.7 });
        b.fx.burst('stone', x, yy, 10);
        b.sfx('hammer', 0.4);
      } else if (p === 'spark') {
        b.fx.play('hit', x, yy, { scale: 0.5, tint: 0xbfd8ff });
        b.fx.burst('elec', x, yy, 6);
      }
      else b.fx.play('hit', x, yy, { scale: 0.3 });
      if (t && !t.dead) b.hurtAlly(t, e.dmg, e);
      else if (!t || x < WALL_X + 60) b.hurtCastle(e.dmg, x + 10, yy, e.boss, e);
      else return; // la cible est tombée entre-temps : le tir se perd
      e.landed(t && !t.dead ? t : undefined);
    },
  });
  q.target = t;
}
