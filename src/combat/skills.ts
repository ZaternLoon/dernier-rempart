import { CASTLE_X, DEPTH, GROUND_Y, LANE_BOTTOM, LANE_TOP, WALL_X } from '../config/layout';
import type { Element, SkillKind } from '../data/types';
import { Hero, Summon } from '../entities/allies';
import {
  AREA,
  BLOWS,
  BOUNCE,
  BREATH_BURN,
  CALLS,
  CHAIN_MIN,
  CLOUD,
  DRAIN_HEAL,
  EXECUTE,
  FREEZE_BOSS,
  FREEZE_TIME,
  FRENZY_TIME,
  GUARD,
  HAMMER_HEAL,
  HASTE_TIME,
  LITANY,
  RAIN,
  RALLY,
  SHURIKEN_PIERCE,
  SLOWING,
  SPIRITS,
  STUN,
  TAUNT_HEAL,
  bonusOf,
  bulwark,
  callPower,
  frenzy,
  haste,
  litany,
  mend,
} from '../systems/spells';
import { pick, rnd } from '../utils/format';
import type { Battle } from './battle';
import { arrow, straight } from './projectiles';

const GY = (LANE_TOP + LANE_BOTTOM) / 2 + 10;
/** Point d'impact : là où les ennemis sont les plus serrés, sinon devant le château. */
const spot = (b: Battle, r = 200) => {
  const e = b.densest(r);
  return { x: e ? e.x : WALL_X + 420, y: e ? e.cy : GY - 60, e };
};
const randomFoe = (b: Battle) => {
  const v = b.visible();
  return v.length ? pick(v) : undefined;
};

/** Cadence offerte à toute l'armée : si deux sorts se croisent, le plus fort l'emporte. */
const rally = (b: Battle, t: number, k: number) => {
  b.haste.add(t, k);
  b.heroes.forEach((q) => q.dead || q.haste.add(t, k));
};

/** Averse : projectiles tombant du ciel pendant d secondes. */
function rain(
  b: Battle,
  h: Hero,
  { n, k: share }: { n: number; k: number },
  d: number,
  k: string,
  elem: Element,
  r: number,
  o: {
    scale?: number;
    trail?: string;
    fx?: string;
    fxScale?: number;
    slow?: number;
    isFx?: boolean;
    spin?: number;
    sfx?: string;
    speed?: number;
    shake?: number;
  } = {},
) {
  const dmg = h.st.skillDmg * share;
  for (let i = 0; i < n; i++)
    b.after((i / n) * d, () => {
      const t = randomFoe(b);
      const x = (t ? t.x : rnd(WALL_X + 120, b.W - 120)) + rnd(-70, 70);
      // visée haute sur un ennemi en vol : le projectile éclate sur lui, pas au sol sous ses pattes
      const y = t && t.alt > 40 ? t.cy + rnd(-30, 30) : GY - rnd(-10, 50);
      if (h.st.def.cls === 'archer') b.arrows();
      arrow(
        b,
        k,
        x - rnd(260, 420),
        -60,
        { x, y },
        {
          arc: 0,
          speed: o.speed ?? 1500,
          scale: o.scale ?? 0.38,
          trail: o.trail,
          fx: o.isFx,
          spin: o.spin,
          hit: (px, py) => {
            b.blast(px, py, r, dmg, elem, {
              st: h.st,
              fx: o.fx,
              scale: o.fxScale,
              slow: o.slow,
              sfx: o.sfx ?? '',
              sky: true,
            });
            if (o.shake) b.fx.shake(o.shake, 110);
          },
        },
      );
    });
}
function summon(b: Battle, h: Hero, { kind, n, k }: { kind: string; n: number; k: number }) {
  const base = callPower(h.st, b.army, k);
  for (let i = 0; i < n; i++)
    b.after(i * 0.16, () => {
      const x = WALL_X + 50 + i * 54,
        y = LANE_TOP + 10 + ((i * 41) % 84);
      b.fx.play(
        kind === 'skeleton' ? 'shadowburst' : kind === 'golem' ? 'shock' : 'hit_ice',
        x,
        y - (kind === 'golem' ? 0 : 50),
        { scale: kind === 'golem' ? 0.9 : 0.8 },
      );
      b.fx.burst(kind === 'golem' ? 'stone' : kind === 'skeleton' ? 'bone' : 'leaf', x, y - 30, 12);
      b.allies.push(new Summon(b, kind, x, y, base, h.st));
    });
  b.sfx('summon');
}

type Cast = (b: Battle, h: Hero, dmg: number) => void;
const melee = (b: Battle, h: Hero, r: number) => b.visible().filter((e) => Math.abs(e.x - h.x) < r + e.w * 0.4);

const CASTS: Record<SkillKind, Cast> = {
  whirlwind: (b, h, d) => {
    const z = b.fx.play('tornado', h.x, h.y + 10, { oy: 0.95, scale: 0.8, life: 2.0, depth: DEPTH.units + 160 });
    b.sfx('wind');
    for (let i = 0; i < BLOWS.whirlwind.n; i++)
      b.after(i * 0.25, () => {
        z.x = h.x;
        melee(b, h, AREA.whirlwind).forEach((e) => b.hit(e, d * BLOWS.whirlwind.k, h.st));
      });
  },
  frenzy: (b, h) => {
    h.frenzy = FRENZY_TIME;
    h.frenzyK = frenzy(h.st, b.army);
    b.fx.play('buff', h.x, h.y + 10, { oy: 0.86, tint: 0xff8a7a });
    b.sfx('roar', 0.6, 1.3);
  },
  quake: (b, h, d) => {
    const x = h.x + 190;
    b.fx.play('cracks', x, h.y + 6, { scale: 1.3, life: 1.6, depth: DEPTH.units - 1 });
    b.fx.play('shock', x, h.y + 4, { scale: 1.25, depth: DEPTH.units - 0.5 });
    b.fx.burst('stone', x, h.y, 26);
    b.blast(x, h.y - 50, AREA.quake, d, 'physique', { st: h.st, stun: STUN.quake, knock: 260, sfx: 'quake' });
    b.fx.shake(0.012, 420);
  },
  arrowRain: (b, h) => {
    rain(b, h, BLOWS.arrowRain, RAIN.arrowRain, 'p_arrow', 'physique', AREA.arrowRain, {
      trail: 'streak',
      fx: 'hit',
      fxScale: 0.4,
      sfx: 'arrowhit',
    });
    b.sfx('bow');
  },
  iceRain: (b, h) =>
    rain(b, h, BLOWS.iceRain, RAIN.iceRain, 'p_arrowIce', 'glace', AREA.iceRain, {
      trail: 'snow',
      fx: 'hit_ice',
      fxScale: 0.6,
      slow: SLOWING.iceRain.time,
      sfx: 'ice',
    }),
  fireRain: (b, h) =>
    rain(b, h, BLOWS.fireRain, RAIN.fireRain, 'p_arrowFire', 'feu', AREA.fireRain, {
      trail: 'ember',
      fx: 'explosion',
      fxScale: 0.5,
      sfx: 'fire',
    }),
  volley: (b, h, d) => {
    for (let i = 0; i < BLOWS.volley.n; i++)
      b.after(i * 0.12, () => {
        const t = b.nearest(0, i) ?? b.nearest(0);
        b.sfx('ballista', 0.5);
        b.arrows();
        straight(b, 'p_bolt', h.x + 46, h.y - 54, 1900, {
          dmg: d * BLOWS.volley.k,
          pierce: 99,
          armor: 1,
          scale: 0.55,
          st: h.st,
          aimY: (t ? t.cy : GY - 60) + (i - 2) * 18,
          trail: 'streak',
          band: 90,
        });
      });
  },
  fireball: (b, h, d) => {
    const p = spot(b);
    b.sfx('fire');
    arrow(
      b,
      'meteor',
      p.x - 620,
      -140,
      { x: p.x, y: GY - 40 },
      {
        arc: 0,
        speed: 980,
        scale: 1.15,
        fx: true,
        trail: 'ember',
        hit: (x, y) => {
          b.fx.play('explosion', x, y - 50, { scale: 1.9 });
          b.fx.play('shock', x, GY, { scale: 1.1, depth: DEPTH.units - 1 });
          b.fx.play('cracks', x, GY, { scale: 1, life: 1.4, depth: DEPTH.units - 2 });
          b.fx.flash(0xff9a3a, 260, 0.35);
          b.fx.shake(0.013, 420);
          b.blast(x, y - 40, AREA.fireball, d, 'feu', { st: h.st, knock: 200 });
        },
      },
    );
  },
  freeze: (b, h, d) => {
    b.fx.flash(0xa8e8ff, 420, 0.45);
    b.sfx('ice');
    for (const e of b.visible()) {
      b.fx.play('ice', e.x, e.y + 12, { oy: 0.86, scale: 0.45 + e.w / 260, depth: e.spr.depth + 1 });
      e.freeze = Math.max(e.freeze, e.boss ? FREEZE_BOSS : FREEZE_TIME);
      b.hit(e, d * BLOWS.freeze.k, h.st);
    }
  },
  chain: (b, h, d) => {
    let x = h.x + 40,
      y = h.y - 90;
    const v = b.visible().sort((p, q) => p.x - q.x);
    if (!v.length) return;
    b.sfx('thunder');
    for (let i = 0; i < Math.min(BLOWS.chain.n, Math.max(CHAIN_MIN, v.length * 2)); i++) {
      const t = v[i % v.length];
      b.after(i * 0.07, () => {
        if (t.gone) return;
        zap(b, x, y, t.x, t.cy);
        x = t.x;
        y = t.cy;
        if (!t.dead) b.hit(t, d * BLOWS.chain.k * Math.pow(BOUNCE, i), h.st);
        b.fx.burst('elec', x, y, 6);
      });
    }
  },
  arcaneBlast: (b, h, d) => {
    const p = spot(b, 260);
    const c = b.fx.play('circle', p.x, GY - 70, { scale: 0.9, tint: 0xd98aff, add: true, life: 1.0 });
    b.scene.tweens.add({ targets: c, angle: 240, scale: 0.35, duration: 1000 / b.speed });
    b.sfx('arcane');
    for (let i = 0; i < 8; i++)
      b.after(i * 0.11, () =>
        b.visible().forEach((e) => {
          if (!e.boss && Math.abs(e.x - p.x) < AREA.pull) e.x += (p.x - e.x) * 0.2;
        }),
      );
    b.after(0.95, () => {
      b.fx.play('arcane', p.x, GY - 90, { scale: 2 });
      b.fx.flash(0xc86aff, 240, 0.3);
      b.fx.shake(0.011, 360);
      b.blast(p.x, GY - 70, AREA.arcaneBlast, d, 'arcane', { st: h.st, stun: STUN.arcaneBlast });
    });
  },
  bulwark: (b, h) => {
    b.shieldMax = b.shield = Math.max(b.shield, bulwark(h.st, b.army));
    h.guard = GUARD.time;
    b.castle.dome(1);
    b.fx.play('buff', h.x, h.y + 10, { oy: 0.86, tint: 0x9ad0ff });
    b.sfx('holy', 0.8);
  },
  pierce: (b, h, d) => {
    b.sfx('sword');
    b.sfx('wind', 0.7);
    const p = straight(b, 'slash_red', h.x + 30, h.y - 60, 1500, {
      dmg: d,
      scale: 1.25,
      st: h.st,
      band: 260,
      aimY: h.y - 70,
      isFx: true,
      fx: 'slash_red',
      fxScale: 0.7,
    });
    (p.spr as any).anims.stop();
    p.spr.setFrame('slash_red_3').setOrigin(0.5);
    b.fx.flash(0xff6a5a, 160, 0.25);
  },
  taunt: (b, h, d) => {
    h.guard = h.taunt = GUARD.time;
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * TAUNT_HEAL * b.army.heal);
    b.fx.play('shock', h.x + 30, h.y + 4, { scale: 1, depth: DEPTH.units - 1 });
    b.sfx('hammer');
    b.sfx('horn', 0.5);
    b.blast(h.x + 60, h.y - 50, AREA.taunt, d, 'physique', { st: h.st, stun: STUN.taunt, sfx: '' });
    b.fx.shake(0.008, 260);
  },
  dash: (b, h, d) => {
    const x0 = h.x,
      x1 = Math.min(b.W - 160, (b.densest(260)?.x ?? x0 + 300) + 150);
    b.sfx('sword');
    b.sfx('wind', 0.6);
    for (let i = 0; i <= 6; i++)
      b.after(i * 0.05, () => {
        const x = x0 + (x1 - x0) * (i / 6);
        h.x = x;
        b.fx.play('slash_red', x, h.y - 66, { scale: 0.9, angle: rnd(-40, 40) });
        b.fx.burst('petal', x, h.y - 50, 5);
      });
    b.after(0.3, () => {
      b.enemies.forEach((e) => {
        if (!e.dead && e.x > x0 - 40 && e.x < x1 + 60) b.hit(e, d, h.st);
      });
    });
  },
  execute: (b, h, d) => {
    const t = b.strongest();
    if (!t) return;
    b.fx.burst('shadow', h.x, h.y - 60, 16);
    h.x = Math.max(WALL_X, t.x - t.w * 0.5 - 20);
    b.fx.burst('shadow', h.x, h.y - 60, 16);
    b.sfx('dark');
    b.after(0.12, () => {
      b.fx.play('slash_red', t.x, t.cy, { scale: 1.3, angle: 30 });
      b.fx.play('slash_red', t.x, t.cy, { scale: 1.3, angle: -60 });
      b.sfx('sword');
      b.fx.shake(0.008, 180);
      if (t.hp < t.maxHp * EXECUTE && !t.boss) b.hurt(t, t.hp, { elem: h.st.def.element, kill: true, big: true });
      else b.hit(t, d, h.st);
    });
  },
  poison: (b, h, d) => {
    const p = spot(b, 260);
    b.sfx('poison');
    const spr = b.fx.play('poison', p.x, GY + 14, { oy: 0.84, scale: 1.25, alpha: 0.9 });
    b.zones.push({
      x: p.x,
      w: AREA.poison * 2,
      t: CLOUD.time,
      tick: CLOUD.tick,
      acc: 0.4,
      spr,
      fn: (e) => {
        b.hurt(e, d * CLOUD.k, { elem: 'poison', dot: true, ...bonusOf(h.st) });
        e.venoms.add(CLOUD.after, d * CLOUD.dps, h.st);
        e.slows.add(SLOWING.poison.time, SLOWING.poison.k);
      },
    });
  },
  shurikens: (b, h, d) => {
    for (let i = 0; i < BLOWS.shurikens.n; i++)
      b.after(i * 0.05, () => {
        straight(b, 'p_shuriken', h.x + 30, h.y - 70, 1500, {
          dmg: d * BLOWS.shurikens.k,
          pierce: SHURIKEN_PIERCE,
          scale: 0.26,
          spin: 30,
          st: h.st,
          aimY: GY - rnd(0, 320),
          band: 60,
          fx: 'hit_magic',
          fxScale: 0.35,
        });
        if (i % 3 === 0) b.sfx('sword2', 0.25, 1.5);
      });
  },
  summonWolves: (b, h) => summon(b, h, CALLS.summonWolves),
  summonDead: (b, h) => summon(b, h, CALLS.summonDead),
  summonGolem: (b, h) => summon(b, h, CALLS.summonGolem),
  summonSpirits: (b, h) => {
    const dmg = callPower(h.st, b.army, SPIRITS.k);
    b.sfx('summon');
    for (let i = 0; i < SPIRITS.n; i++)
      b.after(i * 0.07, () => {
        const t = randomFoe(b);
        if (!t) return;
        arrow(b, 'orb_spirit', h.x + rnd(-10, 40), h.y - 90, t, {
          arc: rnd(120, 420),
          speed: 620,
          scale: 0.55,
          fx: true,
          tint: i % 2 ? 0xffc49a : undefined,
          hit: (x, y, e) => {
            b.fx.play('hit_ice', x, y, { scale: 0.6 });
            if (e) b.hit(e, dmg, h.st);
          },
        });
      });
  },
  heal: (b, h) => {
    const k = mend(h.st);
    b.healCastle(k.castle);
    b.fx.play('heal', CASTLE_X, GROUND_Y, { oy: 0.86, sx: 2.2, sy: 2.3, depth: 26 });
    b.fx.play('holy', CASTLE_X, GROUND_Y + 10, { oy: 0.965, sx: 1.7, sy: 1.1, alpha: 0.6, depth: 26 });
    b.heroes.forEach((q) => {
      if (q.melee && !q.dead) {
        q.hp = Math.min(q.maxHp, q.hp + q.maxHp * k.hero * b.army.heal);
        b.fx.play('heal', q.x, q.y + 8, { oy: 0.86, scale: 0.8 });
      }
    });
    b.sfx('heal');
  },
  regen: (b, h) => {
    b.regenT = LITANY.time;
    b.regenK = litany(h.st);
    b.sfx('heal');
    for (let i = 0; i < 5; i++)
      b.after(i * 2, () =>
        b.fx.play('heal', CASTLE_X + rnd(-90, 90), GROUND_Y - rnd(0, 120), { oy: 0.86, scale: 1.5, depth: 26 }),
      );
  },
  haste: (b, h) => {
    rally(b, HASTE_TIME, haste(h.st));
    b.sfx('lute');
    b.heroes.forEach((q) => {
      if (q.dead) return;
      b.fx.play('buff', q.x, q.y + 8, { oy: 0.86, scale: 0.75, depth: q.melee ? undefined : 24 });
    });
    b.fx.burst('arcane', CASTLE_X, 320, 24);
  },
  hammer: (b, h, d) => {
    const p = spot(b);
    const s = b.scene.add.image(p.x, -260, 'icons', 'p_hammer').setDepth(DEPTH.fx);
    s.setScale(330 / s.width);
    b.scene.tweens.chain({
      targets: s,
      tweens: [
        { y: GY - 150, duration: 380 / b.speed, ease: 'Cubic.easeIn' },
        { alpha: 0, duration: 350, onComplete: () => s.destroy() },
      ],
    });
    b.after(0.38, () => {
      b.fx.play('holy', p.x, GY + 20, { oy: 0.965, sx: 1.6, sy: 1.1 });
      b.fx.play('shock', p.x, GY, { scale: 1.2, depth: DEPTH.units - 1 });
      b.fx.burst('holy', p.x, GY - 40, 30);
      b.fx.shake(0.013, 380);
      b.blast(p.x, GY - 60, AREA.hammer, d, 'sacre', { st: h.st, stun: STUN.hammer });
      b.healCastle(HAMMER_HEAL);
    });
  },
  judgement: (b, h, d) => {
    b.fx.flash(0xfff0b8, 420, 0.4);
    const v = b.visible(),
      gap = Math.min(0.08, 1.12 / v.length); // une foule est frappée dans le même temps que quatorze ennemis
    v.forEach((e, i) =>
      b.after(gap * i, () => {
        if (e.gone) return;
        b.fx.play('holy', e.x, e.y + 14, { oy: 0.965, scale: 0.9 + e.w / 500 });
        b.fx.burst('feather', e.x, e.cy, 4);
        b.sfx('holy', 0.5);
        b.hit(e, d * BLOWS.judgement.k, h.st);
      }),
    );
  },
  drain: (b, h, d) => {
    b.sfx('dark');
    // seize âmes au plus traversent le champ ; au-delà, chacune porte le soin de plusieurs ennemis
    const v = b.visible(),
      souls = Math.min(16, v.length),
      share = (DRAIN_HEAL * v.length) / souls;
    v.forEach((e, i) => {
      b.hit(e, d * BLOWS.drain.k, h.st);
      if (i < souls) {
        const p = arrow(
          b,
          'orb_soul',
          e.x,
          e.cy,
          { x: CASTLE_X, y: GROUND_Y - 300 },
          {
            arc: rnd(60, 220),
            speed: 620,
            scale: 0.5,
            fx: true,
            hit: () => {
              b.hp = Math.min(b.army.castleHp, b.hp + b.army.castleHp * share * b.army.heal);
              b.fx.burst('shadow', CASTLE_X, GROUND_Y - 300, 4);
            },
          },
        );
        p.spin = 0;
      }
    });
  },
  kingStrike: (b, h, d) => {
    b.sfx('hammer');
    b.sfx('horn', 0.6);
    b.fx.flash(0xffe08a, 260, 0.35);
    for (let i = 0; i < BLOWS.kingStrike.n; i++)
      b.after(i * 0.08, () => {
        const x = h.x + 90 + i * 130;
        b.fx.play('holy', x, GY + 16, { oy: 0.965, sx: 0.9, sy: 0.7, tint: i % 2 ? 0xffb0ff : undefined });
        b.fx.play('cracks', x, GY, { scale: 0.6, life: 1, depth: DEPTH.units - 2 });
        b.fx.burst('stone', x, GY, 7);
        b.fx.shake(0.006, 120);
        b.enemies.forEach((e) => {
          if (!e.dead && Math.abs(e.x - x) < 100 + e.w * 0.3) b.hit(e, d * BLOWS.kingStrike.k, h.st);
        });
      });
    rally(b, RALLY.time, RALLY.k);
  },
  dragonBreath: (b, h, d) => {
    // la flamme s'étire jusqu'au bord de l'écran : sur un téléphone, le champ est bien plus large
    const s = b.fx.play('breath', h.x + 40, h.y - 76, {
      ox: 0.02,
      sx: 1.25 * Math.max(1, (b.W - h.x) / 1130),
      sy: 1.25,
      life: 1.5,
    });
    b.sfx('fire');
    b.sfx('roar', 0.8);
    for (let i = 0; i < BLOWS.dragonBreath.n; i++)
      b.after(i * 0.17, () => {
        s.setPosition(h.x + 40, h.y - 76);
        b.fx.shake(0.003, 120);
        b.enemies.forEach((e) => {
          if (!e.dead && e.x > h.x - 20 && e.x < Math.max(h.x + 1130, b.W + 20)) {
            b.hurt(e, d * BLOWS.dragonBreath.k, {
              elem: 'feu',
              ...bonusOf(h.st),
              big: true,
            });
            e.burns.add(BREATH_BURN.time, d * BREATH_BURN.k, h.st);
          }
        });
      });
  },
  starfall: (b, h) => {
    b.fx.flash(0x6a7aff, 500, 0.3);
    rain(b, h, BLOWS.starfall, RAIN.starfall, 'p_star', 'arcane', AREA.starfall, {
      scale: 0.5,
      trail: 'holy',
      spin: 9,
      fx: 'arcane',
      fxScale: 0.62,
      sfx: 'star',
      speed: 1250,
      shake: 0.003,
    });
  },
  thunder: (b, h, d) => {
    b.fx.flash(0xbfd8ff, 340, 0.55);
    b.sfx('thunder');
    const v = b.visible(),
      gap = Math.min(0.045, 0.63 / v.length); // une foule est foudroyée dans le même temps que quatorze ennemis
    for (let w = 0; w < BLOWS.thunder.n; w++)
      v.forEach((e, i) =>
        b.after(w * 0.42 + i * gap, () => {
          if (e.gone) return;
          b.fx.play('lightning', e.x, e.y + 20, { oy: 0.945, sx: 1.1, sy: 1.18 });
          b.fx.burst('elec', e.x, e.cy, 7);
          if (i % 3 === 0) b.sfx('thunder', 0.5);
          b.fx.shake(0.005, 90);
          b.hit(e, d * BLOWS.thunder.k, h.st);
        }),
      );
  },
  spear: (b, h, d) => {
    b.sfx('thunder');
    b.sfx('wind');
    straight(b, 'p_spear', h.x + 40, h.y - 90, 1700, {
      dmg: d,
      scale: 1.5,
      st: h.st,
      band: 220,
      aimY: GY - 90,
      trail: 'elec',
      fx: 'hit_ice',
      fxScale: 0.9,
    });
    b.fx.flash(0xa8d8ff, 200, 0.35);
    b.fx.shake(0.007, 200);
  },
};
/** Arc électrique tendu entre deux points, brisé en tronçons pour ne jamais étirer le dessin. */
export function zap(b: Battle, x0: number, y0: number, x1: number, y1: number) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(L / 290));
  const nx = -(y1 - y0) / (L || 1);
  const ny = (x1 - x0) / (L || 1);
  let px = x0;
  let py = y0;
  for (let i = 1; i <= n; i++) {
    const k = i < n ? (Math.random() - 0.5) * 84 : 0;
    const qx = x0 + ((x1 - x0) * i) / n + nx * k;
    const qy = y0 + ((y1 - y0) * i) / n + ny * k;
    const l = Math.hypot(qx - px, qy - py);
    b.fx.play('chain', px, py, {
      ox: 0,
      sx: (l + 10) / 320,
      sy: 0.95,
      angle: Math.atan2(qy - py, qx - px) * 57.2958,
      life: 0.2,
      rate: 1.3,
    });
    px = qx;
    py = qy;
  }
}
export function castSkill(b: Battle, h: Hero) {
  CASTS[h.st.def.skill.kind](b, h, h.st.skillDmg);
}
