import { CASTLE_X, DEPTH, GROUND_Y, LANE_BOTTOM, LANE_TOP, WALL_X } from '../config/layout';
import type { Element, SkillKind } from '../data/types';
import { Hero, Summon } from '../entities/allies';
import type { Enemy } from '../entities/enemy';
import { unitAnims } from '../core/assets';
import {
  AREA,
  BLESS,
  BLOWS,
  BOUNCE,
  BREATH_BURN,
  CALLS,
  CHAIN_MIN,
  CHARM,
  CLOSE,
  CLOUD,
  COILS,
  COVER,
  DRAIN_HEAL,
  EXECUTE,
  FEAR,
  FIELD,
  FREEZES,
  FREEZE_BOSS,
  FREEZE_TIME,
  FRENZY_TIME,
  GUARD,
  HAMMER_HEAL,
  HASTE_TIME,
  HOLE,
  LITANY,
  MACABRE,
  MARK,
  PACT,
  PLAGUE,
  RAIN,
  RALLY,
  SAND,
  SEAR,
  SHRINK,
  SHURIKEN_PIERCE,
  SLEEP,
  SLOWING,
  SPIRITS,
  SPRING_TIME,
  STUN,
  SWARM,
  TAUNT_HEAL,
  THEFT,
  TRAP_TIME,
  WARCRY_TIME,
  WARP,
  bonusOf,
  bulwark,
  callPower,
  feast,
  frenzy,
  haste,
  litany,
  mend,
  might,
  pact,
  spring,
  warp,
} from '../systems/spells';
import type { HeroStats } from '../systems/stats';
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
/** Fait jaillir le fantôme d'une créature : fumée, éclats, puis elle se bat. */
const PUFF: Record<string, [string, string]> = {
  skeleton: ['shadowburst', 'bone'],
  golem: ['shock', 'stone'],
  wolf: ['hit_ice', 'leaf'],
  reflet: ['ice', 'snow'],
};
function summon(b: Battle, h: Hero, { kind, n, k }: { kind: string; n: number; k: number }) {
  const base = callPower(h.st, b.army, k);
  for (let i = 0; i < n; i++)
    b.after(i * 0.16, () => {
      const x = WALL_X + 50 + i * 54,
        y = LANE_TOP + 10 + ((i * 41) % 84);
      b.fx.play(
        PUFF[kind][0],
        x,
        y - (kind === 'golem' ? 0 : 50),
        { scale: kind === 'golem' ? 0.9 : 0.8 },
      );
      b.fx.burst(PUFF[kind][1] as 'bone', x, y - 30, 12);
      b.allies.push(new Summon(b, kind, x, y, base, h.st));
    });
  b.sfx('summon');
}

/** Morsure d'une zone : ni étourdit, ni ne fait broncher ; les bonus du héros comptent. */
const sting = (b: Battle, h: Hero, e: Enemy, dmg: number) =>
  b.hurt(e, dmg, { elem: h.st.def.element, dot: true, ...bonusOf(h.st) });
/** Gel posé par un sort : un boss y résiste mieux. */
const chill = (e: Enemy, t: number) => {
  e.freeze = Math.max(e.freeze, e.boss ? FREEZE_BOSS : t);
};
const daze = (e: Enemy, t: number) => {
  if (!e.boss) e.stun = Math.max(e.stun, t);
};
/** Bouffée de lumière sur chaque défenseur debout. */
const bless = (b: Battle, k: string, tint?: number) =>
  b.heroes.forEach(
    (q) => q.dead || b.fx.play(k, q.x, q.y + 8, { oy: 0.86, scale: 0.75, tint, depth: q.melee ? undefined : 24 }),
  );
/** La foudre du miroir répond à l'auteur d'un coup. */
export function riposte(b: Battle, e: Enemy, m: { dmg: number; by: HeroStats }) {
  if (e.dead) return;
  zap(b, WALL_X - 30, 700, e.x, e.cy);
  b.fx.burst('elec', e.x, e.cy, 6);
  b.sfx('thunder', 0.25, 1.4);
  b.hit(e, m.dmg, m.by);
}
/** Un ennemi vaincu se relève dans le camp du château. */
export function riseAgain(b: Battle, x: number, y: number, m: { base: number; by: HeroStats; n: number }) {
  b.after(0.45, () => {
    const s = new Summon(b, CALLS.macabre.kind, Math.max(WALL_X + 40, Math.min(b.W - 80, x)), Math.min(LANE_BOTTOM, Math.max(LANE_TOP, y)), m.base, m.by);
    s.home = WALL_X + 60 + (m.n % 6) * 62;
    b.fx.play('shadowburst', s.x, s.y - 40, { scale: 0.8 });
    b.fx.burst('bone', s.x, s.y - 30, 10);
    b.allies.push(s);
  });
}
/** Dragon de Vaelis : le modèle d'un grand dragon, retourné et doré, qui traverse le ciel. */
export const DRAGON = 'vharaxis';

type Cast = (b: Battle, h: Hero, dmg: number) => void;
/** Autour de Brunhart, autour d'Ushna : ce que touchent le tourbillon et les tambours. */
const whirled = (h: Hero, e: Enemy) => Math.abs(e.x - h.x) < AREA.whirlwind + e.w * 0.4;
const drummed = (h: Hero, e: Enemy) => Math.abs(e.x - h.x) < AREA.warcry + e.w * 0.3;
/** Centres du séisme, de la provocation, des lances et de la terre bénie. */
const quakeX = (h: Hero) => h.x + 190;
const tauntX = (h: Hero) => h.x + 60;
const SPEARS_X = WALL_X + 150;
const holyX = (h: Hero) => Math.max(WALL_X + FIELD.consecrate.w / 2 - 40, h.x + 110);
/** Sorts qui portent court : cet ennemi serait-il touché si le sort partait maintenant ? Mêmes mesures que le sort lui-même. */
const REACH: Record<(typeof CLOSE)[number], (b: Battle, h: Hero, e: Enemy) => boolean> = {
  whirlwind: (_, h, e) => whirled(h, e),
  quake: (b, h, e) => b.caught(e, quakeX(h), h.y - 50, AREA.quake),
  taunt: (b, h, e) => b.caught(e, tauntX(h), h.y - 50, AREA.taunt),
  spearWall: (b, _, e) => b.inside(e, SPEARS_X, FIELD.spearWall.w),
  consecrate: (b, h, e) => b.inside(e, holyX(h), FIELD.consecrate.w),
  warcry: (_, h, e) => drummed(h, e),
  // la frénésie ne sert qu'à bout de bras, contre l'adversaire que Ragna a choisi
  frenzy: (_, h, e) => e === h.target && h.touches(e),
};
/** Le sort de ce héros toucherait-il quelqu'un ? Toujours vrai pour un sort qui porte partout. */
export function inReach(b: Battle, h: Hero) {
  const f = (REACH as Partial<Record<SkillKind, (typeof REACH)['quake']>>)[h.st.def.skill.kind];
  return !f || b.visible().some((e) => f(b, h, e));
}

const CASTS: Record<SkillKind, Cast> = {
  whirlwind: (b, h, d) => {
    const z = b.fx.play('tornado', h.x, h.y + 10, { oy: 0.95, scale: 0.8, life: 2.0, depth: DEPTH.units + 160 });
    b.sfx('wind');
    for (let i = 0; i < BLOWS.whirlwind.n; i++)
      b.after(i * 0.25, () => {
        z.x = h.x;
        b.visible().forEach((e) => whirled(h, e) && b.hit(e, d * BLOWS.whirlwind.k, h.st));
      });
  },
  frenzy: (b, h) => {
    h.frenzy = FRENZY_TIME;
    h.frenzyK = frenzy(h.st, b.army);
    b.fx.play('buff', h.x, h.y + 10, { oy: 0.86, tint: 0xff8a7a });
    b.sfx('roar', 0.6, 1.3);
  },
  quake: (b, h, d) => {
    const x = quakeX(h);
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
    b.blast(tauntX(h), h.y - 50, AREA.taunt, d, 'physique', { st: h.st, stun: STUN.taunt, sfx: '' });
    b.fx.shake(0.008, 260);
  },
  dash: (b, h, d) => {
    const x0 = h.x,
      goal = b.densest(260)?.x ?? x0 + 300,
      x1 = Math.min(b.W - 160, goal + 150),
      // la charge s'arrête avant le bord de l'écran, mais elle touche toujours le groupe qu'elle vise
      from = Math.min(x0, goal) - 40,
      to = Math.max(x1, goal) + 60;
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
        if (!e.dead && e.x > from && e.x < to) b.hit(e, d, h.st);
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
  // ---------------------------------------------------------------- version 1.1.0
  spearWall: (b, h, d) => {
    const F = FIELD.spearWall,
      x = SPEARS_X;
    b.sfx('hammer', 0.7);
    for (let i = 0; i < 7; i++) {
      const px = x - 108 + i * 36,
        y = LANE_TOP + 20 + ((i * 47) % 86);
      b.after(i * 0.05, () => {
        b.prop('p_spear', px, y, F.time - i * 0.05, { size: 150, angle: 42, oy: 0.5, depth: DEPTH.units + y - 780 });
        b.fx.burst('dust', px - 30, y + 20, 3);
      });
    }
    b.zones.push({
      x,
      w: F.w,
      t: F.time,
      tick: F.tick,
      acc: F.tick * 0.9,
      fn: (e) => {
        e.slows.add(SLOWING.spearWall.time, SLOWING.spearWall.k);
        b.hit(e, d * BLOWS.spearWall.k, h.st);
      },
    });
  },
  mirror: (b, h, d) => {
    b.cover.add(COVER.mirror.time, COVER.mirror.k);
    b.mirror = { t: COVER.mirror.time, dmg: d * BLOWS.mirror.k, by: h.st };
    b.sfx('thunder', 0.6);
    b.sfx('holy', 0.6);
    bless(b, 'buff', 0x9ab8ff);
    b.fx.play('lightning', h.x, h.y + 16, { oy: 0.945, sx: 1, sy: 1.1 });
    b.fx.flash(0xa8c0ff, 260, 0.35);
    for (let i = 0; i < COVER.mirror.time; i++)
      b.after(i, () => b.fx.burst('elec', WALL_X - 20, rnd(520, 820), 6));
  },
  glacier: (b, h, d) => {
    const n = BLOWS.glacier.n,
      x0 = WALL_X + 40,
      step = (b.W - x0) / n;
    b.sfx('quake', 0.6);
    for (let i = 0; i < n; i++)
      b.after(0.1 + i * 0.13, () => {
        const x = x0 + step * (i + 0.5);
        for (const [dx, dy, s] of [
          [-step * 0.3, -26, 0.9],
          [step * 0.22, 14, 1.15],
        ])
          b.fx.play('ice', x + dx, GY + dy, { oy: 0.86, scale: s, depth: DEPTH.units + GY + dy - 780 });
        b.fx.play('cracks', x, GY, { scale: 0.7, life: 1, depth: DEPTH.units - 2, tint: 0xbfe8ff });
        b.fx.burst('snow', x, GY - 30, 9);
        b.fx.shake(0.005, 120);
        if (i % 2 === 0) b.sfx('ice', 0.6);
        b.enemies.forEach((e) => {
          if (e.dead || Math.abs(e.x - x) > step * 0.55 + e.w * 0.3) return;
          chill(e, FREEZES.glacier);
          b.hit(e, d * BLOWS.glacier.k, h.st);
        });
      });
  },
  traps: (b, h, d) => {
    const n = BLOWS.traps.n,
      x0 = WALL_X + 130,
      step = Math.min(150, (b.W - x0 - 60) / n);
    b.sfx('equip', 0.6);
    for (let i = 0; i < n; i++)
      b.after(i * 0.09, () => {
        const x = x0 + step * (i + 0.5),
          y = LANE_TOP + 22 + ((i * 53) % 78);
        const p = b.prop('p_trap', x, y, TRAP_TIME, { size: 88, oy: 0.72, depth: DEPTH.units + y - 790 });
        let armed = true;
        const z = {
          x,
          w: 50,
          t: TRAP_TIME,
          tick: 0.05,
          acc: 0,
          fn: (e: Enemy) => {
            if (!armed || e.alt >= 40) return;
            armed = false;
            z.t = 0;
            p.t = 0.5;
            b.scene.tweens.add({ targets: p.o, scaleX: p.o.scaleX * 0.55, scaleY: p.o.scaleY * 1.25, duration: 90, yoyo: true });
            b.fx.play('hit', x, y - 30, { scale: 0.7 });
            b.fx.burst('spark', x, y - 20, 10);
            b.sfx('hammer', 0.7, 1.4);
            daze(e, STUN.traps);
            b.hit(e, d * BLOWS.traps.k, h.st);
          },
        };
        b.zones.push(z);
      });
  },
  brambles: (b, h, d) => {
    const F = FIELD.brambles,
      p = spot(b, 210);
    b.sfx('splat');
    b.fx.burst('leaf', p.x, GY - 30, 24);
    for (const [dx, dy, s] of [
      [-90, -30, 0.78],
      [70, 4, 0.9],
      [-20, 34, 0.86],
    ])
      b.fx.play('brambles', p.x + dx, GY + dy, { oy: 0.97, scale: s, life: F.time - 0.2, depth: DEPTH.units + GY + dy - 776 });
    b.visible().forEach((e) => Math.abs(e.x - p.x) < F.w / 2 + e.w * 0.3 && daze(e, STUN.brambles));
    b.zones.push({
      x: p.x,
      w: F.w,
      t: F.time,
      tick: F.tick,
      acc: F.tick * 0.9,
      each: () => b.fx.burst('petal', p.x + rnd(-180, 180), GY - rnd(20, 90), 2),
      fn: (e) => {
        e.slows.add(SLOWING.brambles.time, SLOWING.brambles.k);
        sting(b, h, e, d * BLOWS.brambles.k);
      },
    });
  },
  sandstorm: (b, h, d) => {
    b.sfx('wind');
    b.sfx('wind', 0.6, 0.7);
    b.fx.flash(0xe8b860, 500, 0.3);
    for (let i = 0; i < SAND.time * 7; i++)
      b.after(i / 7, () => {
        const y = rnd(300, GY + 40);
        b.place(b.scene.add.image(WALL_X - rnd(120, 420), y, 'pt', i % 3 ? 'puff' : 'wisp').setScale(rnd(2.2, 4.4), rnd(1.1, 2)), (b.W - WALL_X + 500) / 980, {
          depth: DEPTH.fx - 2,
          tint: i % 2 ? 0xe8bc6a : 0xc8924a,
          alpha: 0.5,
          vx: rnd(900, 1250),
          vy: rnd(-30, 30),
          spin: rnd(-50, 50),
        });
      });
    for (let i = 0; i < BLOWS.sandstorm.n; i++)
      b.after(0.15 + i * SAND.every, () =>
        b.visible().forEach((e) => {
          e.blind = Math.max(e.blind, SAND.every + 0.4);
          e.slows.add(SLOWING.sandstorm.time, SLOWING.sandstorm.k);
          b.hit(e, d * BLOWS.sandstorm.k, h.st);
        }),
      );
  },
  moonbeam: (b, h, d) => {
    const x0 = WALL_X + 20,
      x1 = b.W + 20,
      T = 0.95;
    b.fx.flash(0x7a90ff, 900, 0.3);
    b.sfx('star');
    b.sfx('ice', 0.6);
    for (let w = 0; w < BLOWS.moonbeam.n; w++)
      b.after(w * T, () => {
        const from = w % 2 ? x1 : x0,
          v = ((w % 2 ? -1 : 1) * (x1 - x0)) / T;
        // le rayon : une longue lueur dressée, et son cœur
        for (const [sy, a, c] of [
          [7, 0.55, 0x8fb0ff],
          [2.6, 0.95, 0xffffff],
        ])
          b.place(b.scene.add.image(from, 430, 'pt', 'streak').setScale(22, sy), T, {
            angle: 90,
            vx: v,
            alpha: a,
            tint: c,
            add: true,
            depth: DEPTH.fx,
          });
        b.place(b.scene.add.image(from, GY + 6, 'pt', 'glow').setScale(4.4, 1), T, { vx: v, tint: 0xcfe0ff, add: true, depth: DEPTH.units - 1 });
        const seen = new Set<Enemy>();
        b.zones.push({
          x: from,
          w: 120,
          t: T,
          tick: 0.03,
          acc: 0,
          v,
          fn: (e) => {
            if (seen.has(e)) return;
            seen.add(e);
            b.fx.play('hit_ice', e.x, e.cy, { scale: 0.7 });
            chill(e, FREEZES.moonbeam);
            b.hit(e, d * BLOWS.moonbeam.k, h.st);
          },
        });
      });
  },
  tidalWave: (b, h, d) => {
    const F = FIELD.tidalWave,
      x = WALL_X - 120,
      seen = new Set<Enemy>();
    b.sfx('wind');
    b.sfx('splat', 0.8, 0.6);
    b.fx.shake(0.006, 900);
    b.zones.push({
      x,
      w: F.w,
      t: (b.W - x + 160) / F.v,
      tick: F.tick,
      acc: 0,
      v: F.v,
      spr: b.fx.play('wave', x, GY + 50, { ox: 0.72, oy: 1, scale: 1.05, depth: DEPTH.units + 170 }),
      fn: (e) => {
        if (seen.has(e)) return;
        seen.add(e);
        b.fx.burst('snow', e.x, e.cy, 8);
        b.hit(e, d * BLOWS.tidalWave.k, h.st);
        e.slows.add(SLOWING.tidalWave.time, SLOWING.tidalWave.k);
        if (!e.boss) e.vxKnock = 1000;
      },
    });
  },
  timeWarp: (b, h) => {
    b.sfx('arcane');
    b.sfx('lute', 0.5, 0.6);
    b.fx.flash(0xffe0a0, 600, 0.35);
    const x = (WALL_X + b.W) / 2;
    b.prop('p_gear', x - 60, 470, WARP.time, { size: 520, oy: 0.5, alpha: 0.34, spin: -40, depth: DEPTH.units - 3 });
    b.prop('p_gear', x + 270, 330, WARP.time, { size: 320, oy: 0.5, alpha: 0.34, spin: 66, depth: DEPTH.units - 3 });
    b.visible().forEach((e) => {
      e.slows.add(WARP.time, e.boss ? WARP.boss : WARP.k);
      b.fx.play('circle', e.x, e.y + 2, { sx: 0.32, sy: 0.1, tint: 0xffd070, add: true, life: 0.8, depth: DEPTH.units - 1 });
    });
    const s = warp(h.st);
    b.heroes.forEach((q) => {
      if (q === h || q.dead) return;
      q.skillCd = Math.max(0, q.skillCd - s);
      b.fx.burst('holy', q.x, q.y - 80, 8);
    });
  },
  shrink: (b, h, d) => {
    const p = spot(b, AREA.shrink);
    b.sfx('poison');
    b.sfx('arcane', 0.6, 1.5);
    b.fx.play('arcane', p.x, GY - 90, { scale: 1.9, tint: 0xb8ff8a });
    b.fx.burst('poison', p.x, GY - 70, 26);
    b.visible().forEach((e) => {
      if (Math.abs(e.x - p.x) > AREA.shrink + e.w * 0.3) return;
      b.hit(e, d * BLOWS.shrink.k, h.st);
      if (e.boss || e.dead) return;
      e.small = SHRINK.time;
      b.fx.burst('dust', e.x, e.y - 20, 4);
    });
  },
  fireWall: (b, h, d) => {
    const F = FIELD.fireWall,
      x = spot(b, 120).x;
    b.sfx('fire');
    b.fx.flash(0xff9a3a, 260, 0.3);
    for (let i = 0; i < 6; i++) {
      const y = LANE_TOP - 4 + i * 20;
      b.after(i * 0.05, () =>
        b.fx.play('flame', x + (i % 2 ? 26 : -26), y, { oy: 0.96, scale: rnd(1.25, 1.6), life: F.time - 0.3, depth: DEPTH.units + y - 780 }),
      );
    }
    b.zones.push({
      x,
      w: F.w,
      t: F.time,
      tick: F.tick,
      acc: F.tick * 0.9,
      each: () => b.fx.burst('ember', x + rnd(-40, 40), GY - 40, 4),
      fn: (e) => {
        sting(b, h, e, d * BLOWS.fireWall.k);
        e.burns.add(SEAR.time, d * SEAR.k, h.st);
      },
    });
  },
  log: (b, h, d) => {
    b.sfx('hammer');
    b.sfx('quake', 0.5);
    b.fx.shake(0.005, 1000);
    const p = straight(b, 'p_log', h.x + 50, GY - 34, 640, {
      dmg: d * BLOWS.log.k,
      scale: 0.86,
      spin: 7,
      st: h.st,
      band: 90,
      aimY: GY - 34,
      trail: 'wood',
      pass: (e) => {
        daze(e, STUN.log);
        if (!e.boss) e.vxKnock = 620;
        b.fx.burst('wood', e.x, e.cy, 8);
        b.sfx('hammer', 0.4);
      },
    });
    p.spr.setDepth(DEPTH.units + GY - 776);
  },
  harpoon: (b, h, d) => {
    b.visible()
      .filter((e) => e.x < b.W - 20)
      .sort((p, q) => q.x - p.x)
      .slice(0, BLOWS.harpoon.n)
      .forEach((t, i) =>
        b.after(i * 0.12, () => {
          if (t.gone) return;
          b.sfx('ballista', 0.6);
          arrow(b, 'p_harpoon', h.x + 40, h.y - 80, t, {
            arc: 30,
            speed: 1700,
            scale: 0.62,
            trail: 'streak',
            hit: (x, y, e) => {
              b.fx.play('hit', x, y, { scale: 0.7 });
              b.sfx('sword2', 0.6);
              if (!e) return;
              b.hit(e, d * BLOWS.harpoon.k, h.st);
              if (e.boss || e.dead) return;
              daze(e, STUN.harpoon);
              const to = h.x + 80 + i * 46,
                from = e.x;
              if (to >= from) return;
              for (let k = 1; k <= 12; k++)
                b.after(k * 0.03, () => {
                  if (e.dead) return;
                  e.x = Math.min(e.x, from + (to - from) * (k / 12));
                  if (k % 3 === 0) b.fx.burst('dust', e.x, e.y, 2);
                });
            },
          });
        }),
      );
  },
  warcry: (b, h) => {
    b.might.add(WARCRY_TIME, might(h.st));
    b.fx.shake(0.008, 500);
    for (let i = 0; i < 3; i++)
      b.after(i * 0.24, () => {
        b.sfx('hammer', 0.9, 0.6);
        b.fx.play('shock', h.x + 20, h.y + 4, { scale: 1 + i * 0.45, depth: DEPTH.units - 1, tint: 0xb8a0ff });
        b.fx.burst('elec', h.x + 30, h.y - 60, 8);
      });
    b.sfx('roar', 0.6);
    b.visible().forEach((e) => drummed(h, e) && daze(e, STUN.warcry));
    bless(b, 'buff', 0xffa070);
  },
  fireTornado: (b, h, d) => {
    const F = FIELD.fireTornado,
      x = h.x + 60,
      t = Math.min(8, (b.W - x + 140) / F.v);
    b.sfx('wind');
    b.sfx('fire');
    b.fx.flash(0xff9a3a, 320, 0.3);
    const spr = b.fx.play('tornado', x, GY + 20, { oy: 0.95, scale: 1.25, tint: 0xff9a4a, life: t, depth: DEPTH.units + 172 });
    b.zones.push({
      x,
      w: F.w,
      t,
      tick: F.tick,
      acc: F.tick * 0.9,
      v: F.v,
      spr,
      each: () => {
        b.fx.burst('ember', spr.x, GY - rnd(20, 220), 7);
        if (Math.random() < 0.3) b.fx.play('flame', spr.x - 50, GY + rnd(-20, 30), { oy: 0.96, scale: 0.8, life: 0.7 });
      },
      fn: (e) => {
        sting(b, h, e, d * BLOWS.fireTornado.k);
        e.burns.add(SEAR.time, d * SEAR.k, h.st);
      },
    });
  },
  steal: (b, h, d) => {
    for (let i = 0; i < BLOWS.steal.n; i++)
      b.after(i * 0.16, () => {
        const v = b.visible().filter((e) => e.x < b.W - 60);
        if (!v.length) return;
        const t = v.sort((p, q) => p.x - q.x)[i % v.length];
        b.fx.burst('shadow', h.x, h.y - 60, 8);
        h.x = Math.max(WALL_X, t.x - t.w * 0.45 - 22);
        b.fx.play('slash', t.x, t.cy, { scale: 0.8, angle: rnd(-60, 60) });
        b.sfx('sword2', 0.5, 1.3);
        b.loot(t, t.boss ? THEFT.boss : THEFT.k, 2);
        b.hit(t, d * BLOWS.steal.k, h.st);
      });
  },
  mark: (b, h, d) => {
    const t = b.strongest();
    if (!t) return;
    b.fx.burst('shadow', h.x, h.y - 60, 12);
    h.x = Math.max(WALL_X, t.x - t.w * 0.5 - 20);
    b.sfx('poison');
    b.after(0.1, () => {
      b.fx.play('slash', t.x, t.cy, { scale: 1.2, angle: -40, tint: 0xc8ff8a });
      b.fx.play('circle', t.x, t.y + 4, { sx: 0.7, sy: 0.2, tint: 0xffb83a, add: true, life: 1.4, depth: DEPTH.units - 1 });
      b.fx.burst('poison', t.x, t.cy, 20);
      b.sfx('sword');
      t.mark.add(MARK.time, MARK.k);
      b.hit(t, d * BLOWS.mark.k, h.st);
    });
  },
  clones: (b, h) => {
    summon(b, h, CALLS.clones);
    b.sfx('ice', 0.6);
  },
  swarm: (b, h) => {
    const dmg = callPower(h.st, b.army, SWARM.k);
    b.sfx('summon', 0.7, 1.5);
    const fly = (x: number, y: number, left: number, last?: Enemy) => {
      const v = b.visible(),
        near = v.filter((e) => e !== last && Math.hypot(e.x - x, e.cy - y) < 520),
        t = last ? (near.length ? pick(near) : last.dead ? pick(v) : last) : randomFoe(b);
      if (!t) return;
      arrow(b, 'p_bee', x, y, t, {
        arc: rnd(40, 170),
        speed: 560,
        scale: 0.27,
        spin: 0.01,
        wob: 15,
        hit: (px, py, e) => {
          b.fx.play('hit', px, py, { scale: 0.34, tint: 0xffe08a });
          b.sfx('arrowhit', 0.2, 1.7);
          if (e) b.hit(e, dmg, h.st);
          if (left > 1) fly(px, py, left - 1, e ?? t);
        },
      });
    };
    for (let i = 0; i < SWARM.n; i++) b.after(i * 0.09, () => fly(h.x + rnd(-10, 40), h.y - rnd(70, 130), SWARM.stings));
  },
  charm: (b, h) => {
    const dmg = callPower(h.st, b.army, CHARM.k);
    b.sfx('lute');
    b.sfx('arcane', 0.5);
    for (let i = 0; i < 4; i++) b.after(i * 0.12, () => b.fx.burst('petal', h.x + 30, h.y - 90, 8));
    b.visible()
      .filter((e) => !e.boss && !e.charm)
      .sort((p, q) => q.hp - p.hp)
      .slice(0, CHARM.n)
      .forEach((e, i) =>
        arrow(b, 'p_note', h.x + 30, h.y - 90, e, {
          arc: 120 + i * 50,
          speed: 800,
          scale: 0.32,
          spin: 0.01,
          wob: 12,
          trail: 'arcane',
          hit: (x, y, t) => {
            b.fx.burst('petal', x, y, 14);
            if (!t) return;
            t.charm = { t: CHARM.time, dmg, by: h.st };
            b.fx.play('circle', t.x, t.y + 4, { sx: 0.5, sy: 0.15, tint: 0xff8ad0, add: true, life: 1.2, depth: DEPTH.units - 1 });
          },
        }),
      );
  },
  turrets: (b, h) => {
    const dmg = callPower(h.st, b.army, COILS.k);
    b.sfx('hammer', 0.6);
    for (let i = 0; i < COILS.n; i++) {
      const x = WALL_X + 190 + i * 300,
        y = LANE_TOP + 24 + i * 46;
      b.prop('p_coil', x, y, COILS.time, { size: 168, oy: 0.9 });
      b.fx.burst('dust', x, y, 8);
      for (let k = 0; k * COILS.every < COILS.time - 0.3; k++)
        b.after(0.35 + i * 0.4 + k * COILS.every, () => {
          const v = b
            .visible()
            .filter((e) => Math.abs(e.x - x) < COILS.reach)
            .sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))
            .slice(0, COILS.targets);
          if (!v.length) return;
          b.sfx('thunder', 0.16, 1.7);
          b.fx.burst('elec', x, y - 132, 5);
          v.forEach((e) => {
            zap(b, x, y - 132, e.x, e.cy);
            b.hit(e, dmg, h.st);
          });
        });
    }
  },
  feast: (b, h) => {
    const k = feast(h.st),
      up = b.heroes.filter((q) => q.dead);
    b.prop('p_cauldron', WALL_X + 6, LANE_TOP + 24, 3.2, { size: 128 });
    b.sfx('heal');
    b.sfx('lute', 0.5);
    up.forEach((q) => q.revive());
    b.healCastle(k.castle);
    b.fx.play('heal', CASTLE_X, GROUND_Y, { oy: 0.86, sx: 2, sy: 2, depth: 26 });
    b.heroes.forEach((q) => {
      if (!q.melee || q.dead) return;
      q.hp = Math.min(q.maxHp, q.hp + q.maxHp * k.hero * b.army.heal);
      b.fx.play('heal', q.x, q.y + 8, { oy: 0.86, scale: 0.8 });
    });
  },
  manaSpring: (b, h) => {
    const v = b.army.mana * spring(h.st);
    b.spring = { t: SPRING_TIME, v: v / SPRING_TIME };
    b.sfx('heal', 0.8, 1.2);
    b.sfx('star', 0.5);
    b.fx.number(CASTLE_X, GROUND_Y - 400, v, 'mana');
    for (let i = 0; i < SPRING_TIME / 2; i++)
      b.after(i * 2, () =>
        b.fx.play('heal', CASTLE_X + rnd(-80, 80), GROUND_Y - rnd(0, 100), { oy: 0.86, scale: 1.5, depth: 26, tint: 0x8ac4ff }),
      );
  },
  plague: (b, h, d) => {
    const ill = new Set<Enemy>();
    const catchIt = (e: Enemy) => {
      if (ill.has(e) || e.dead) return;
      ill.add(e);
      e.venoms.add(PLAGUE.time, d * PLAGUE.k, h.st);
      b.fx.burst('poison', e.x, e.cy, 12);
      b.fx.play('hit_magic', e.x, e.cy, { scale: 0.6, tint: 0xb8ff6a });
      // tant que le mal dure, il passe aux voisins
      for (let k = 1; k * PLAGUE.wait < PLAGUE.time; k++)
        b.after(k * PLAGUE.wait, () => {
          if (!e.dead) b.visible().forEach((q) => Math.abs(q.x - e.x) < PLAGUE.reach && catchIt(q));
        });
    };
    b.sfx('poison');
    const v = b.visible(),
      c = spot(b, PLAGUE.reach).x;
    v.sort((p, q) => Math.abs(p.x - c) - Math.abs(q.x - c))
      .slice(0, PLAGUE.n)
      .forEach((e, i) =>
        arrow(b, 'p_flask', h.x + 30, h.y - 90, e, {
          arc: 180 + i * 50,
          speed: 800,
          scale: 0.3,
          spin: 9,
          trail: 'poison',
          hit: (x, y, t) => {
            b.fx.burst('poison', x, y, 10);
            b.sfx('splat', 0.4);
            if (t) catchIt(t);
          },
        }),
      );
  },
  consecrate: (b, h) => {
    const F = FIELD.consecrate,
      d = h.st.skillDmg,
      x = holyX(h);
    b.sfx('holy');
    b.fx.play('circle', x, GY, { sx: 1.35, sy: 0.3, tint: 0xffd070, add: true, life: F.time - 0.2, depth: DEPTH.units - 2 });
    b.fx.play('circle', x, GY, { sx: 1, sy: 0.22, tint: 0xffa04a, add: true, life: F.time - 0.2, depth: DEPTH.units - 2 });
    let k = 0;
    b.zones.push({
      x,
      w: F.w,
      t: F.time,
      tick: F.tick,
      acc: F.tick * 0.9,
      each: () => {
        b.fx.burst('holy', x + rnd(-200, 200), GY + rnd(-30, 30), 5);
        if (k++ % 3 === 0) b.fx.play('holy', x + rnd(-170, 170), GY + 14, { oy: 0.965, scale: 0.6, alpha: 0.7 });
        b.heroes.forEach((q) => {
          if (q.melee && !q.dead && Math.abs(q.x - x) < F.w / 2 + 40)
            q.hp = Math.min(q.maxHp, q.hp + q.maxHp * BLESS * F.tick * b.army.heal);
        });
      },
      fn: (e) => sting(b, h, e, d * BLOWS.consecrate.k),
    });
  },
  banner: (b, h) => {
    const C = COVER.banner;
    b.might.add(C.time, might(h.st));
    b.cover.add(C.time, C.k);
    b.prop('p_banner', h.x + 56, h.y + 2, C.time, { size: 210, oy: 0.95 });
    b.fx.play('holy', h.x + 56, h.y + 12, { oy: 0.965, scale: 0.8 });
    b.sfx('horn');
    bless(b, 'buff', 0xffe08a);
  },
  aegis: (b, h, d) => {
    const t = COVER.aegis.time;
    b.cover.add(t, 1);
    b.castle.dome(1);
    b.sfx('holy');
    b.fx.flash(0xfff0b8, 360, 0.35);
    bless(b, 'buff', 0xfff0b0);
    for (let i = 1; i < t; i++)
      b.after(i, () => {
        b.castle.dome(1, true);
        bless(b, 'hit_ice', 0xffe9a0);
      });
    b.after(t, () => {
      if (b.shield <= 0) b.castle.dome(0);
      b.fx.flash(0xfff0b8, 420, 0.5);
      b.fx.shake(0.01, 400);
      b.sfx('holy');
      const v = b.visible(),
        gap = Math.min(0.05, 0.6 / v.length);
      v.forEach((e, i) =>
        b.after(gap * i, () => {
          if (e.gone) return;
          b.fx.play('holy', e.x, e.y + 14, { oy: 0.965, scale: 0.85 + e.w / 500 });
          b.fx.burst('feather', e.x, e.cy, 4);
          b.hit(e, d * BLOWS.aegis.k, h.st);
        }),
      );
    });
  },
  macabre: (b, h) => {
    summon(b, h, CALLS.macabre);
    b.sfx('dark');
    b.fx.flash(0x9a7ad0, 400, 0.3);
    b.macabre = { t: MACABRE.time, n: MACABRE.n, base: callPower(h.st, b.army, CALLS.macabre.k), by: h.st };
  },
  bloodPact: (b, h) => {
    const cost = b.hp * PACT.cost;
    b.hp -= cost;
    b.edge.add(PACT.time, pact(h.st));
    b.fx.number(CASTLE_X, GROUND_Y - 380, cost, 'hurt');
    b.fx.burst('blood', CASTLE_X, GROUND_Y - 320, 30);
    b.fx.flash(0xff4058, 360, 0.35);
    b.sfx('dark');
    b.sfx('bite', 0.6);
    bless(b, 'buff', 0xff5a6a);
  },
  fear: (b, h, d) => {
    b.sfx('dark');
    b.sfx('wind');
    b.sfx('roar', 0.5, 1.9);
    b.fx.flash(0x9af0e4, 420, 0.4);
    b.fx.shake(0.008, 500);
    for (let i = 0; i < 3; i++)
      b.after(i * 0.14, () => {
        const r = b.scene.add.image(h.x + 30, h.y - 90, 'pt', 'ring').setScale(0.6);
        b.place(r, 0.5, { tint: 0x9af0e4, add: true, depth: DEPTH.fx });
        b.scene.tweens.add({ targets: r, scale: 15, alpha: 0, duration: 700 / b.speed, ease: 'Quad.easeOut' });
      });
    b.visible().forEach((e) =>
      b.after(Math.min(0.5, Math.abs(e.x - h.x) / 2400), () => {
        if (e.dead) return;
        b.fx.burst('shadow', e.x, e.cy, 4);
        b.hit(e, d * BLOWS.fear.k, h.st);
        if (e.dead) return;
        if (e.boss) e.slows.add(FEAR.time, FEAR.slow);
        else e.fear = FEAR.time;
      }),
    );
  },
  dragonFly: (b, h, d) => {
    const n = BLOWS.dragonFly.n,
      x0 = WALL_X - 260,
      x1 = b.W + 320,
      v = 980,
      T = (x1 - x0) / v,
      m = unitAnims(b.scene, DRAGON);
    b.sfx('bossroar', 0.8);
    b.sfx('wing');
    const s = b.scene.add
      .sprite(x0, 430, 'u:' + DRAGON, 'walk_0')
      .setOrigin(m.anchor.x, m.anchor.y)
      .setScale(-0.86, 0.86);
    s.play(DRAGON + ':walk');
    s.anims.timeScale = 1.5 * b.speed;
    b.place(s, T, { vx: v, vy: 26, tint: 0xffd28a, depth: DEPTH.fx - 3 });
    // un brasier tous les huitièmes du terrain, au passage du dragon
    for (let i = 0; i < n; i++) {
      const x = WALL_X + 70 + ((b.W - WALL_X - 70) * (i + 0.5)) / n;
      b.after((x - x0) / v, () =>
        arrow(
          b,
          'fireball',
          x - 40,
          400,
          { x: x + 40, y: GY - 30 },
          {
            arc: 0,
            speed: 1500,
            scale: 0.9,
            fx: true,
            trail: 'ember',
            hit: (px, py) => {
              b.fx.play('flame', px, GY + 8, { oy: 0.96, scale: 1.2, life: 0.9 });
              b.fx.shake(0.006, 140);
              b.blast(px, py, AREA.dragonFly, d * BLOWS.dragonFly.k, 'feu', { st: h.st, fx: 'explosion', scale: 1.3, sky: true });
            },
          },
        ),
      );
    }
  },
  sleep: (b, h, d) => {
    b.sfx('star');
    b.sfx('lute', 0.6);
    b.fx.flash(0xffb8f0, 600, 0.35);
    b.visible().forEach((e, i, l) =>
      b.after(Math.min(0.6, i * (0.6 / l.length)), () => {
        if (e.dead) return;
        b.fx.play('hit_magic', e.x, e.cy, { scale: 0.7, tint: 0xffb8f0 });
        b.fx.burst('arcane', e.x, e.cy, 7);
        b.hit(e, d * BLOWS.sleep.k, h.st);
        if (!e.dead) e.sleep = Math.max(e.sleep, e.boss ? SLEEP.boss : SLEEP.time);
      }),
    );
    for (let i = 0; i < 9; i++)
      b.after(i * 0.07, () =>
        b.place(b.scene.add.image(rnd(WALL_X + 40, b.W - 40), rnd(300, 520), 'icons', 'p_butterfly').setScale(rnd(0.28, 0.46)), 2.4, {
          vx: rnd(-50, 50),
          vy: rnd(40, 110),
          alpha: 0.95,
          depth: DEPTH.fx,
        }),
      );
  },
  blackHole: (b, h, d) => {
    const p = spot(b, 260),
      y = GY - 190;
    b.sfx('dark');
    b.sfx('quake', 0.6);
    b.fx.flash(0x2a0a4a, 500, 0.4);
    const spr = b.fx.play('vortex', p.x, y, { scale: 0.2, life: HOLE.time, depth: DEPTH.units - 1 });
    b.scene.tweens.add({ targets: spr, scale: 1.35, duration: 420 / b.speed, ease: 'Back.easeOut' });
    const near = (r: number) => b.visible().filter((e) => Math.abs(e.x - p.x) < r + e.w * 0.3);
    for (let i = 0; i < HOLE.time / 0.05; i++)
      b.after(i * 0.05, () =>
        near(HOLE.pull).forEach((e) => {
          if (!e.boss) e.x += (p.x - e.x) * 0.045;
        }),
      );
    for (let i = 0; i < BLOWS.blackHole.n; i++)
      b.after(0.2 + i * HOLE.tick, () => {
        b.fx.shake(0.003, 120);
        near(HOLE.pull).forEach((e) => sting(b, h, e, d * BLOWS.blackHole.k));
      });
    b.after(HOLE.time + 0.1, () => {
      b.fx.play('shadowburst', p.x, y + 40, { scale: 2.6 });
      b.fx.play('shock', p.x, GY, { scale: 1.5, depth: DEPTH.units - 1, tint: 0xc08aff });
      b.fx.burst('shadow', p.x, y, 26);
      b.fx.flash(0xb07aff, 320, 0.45);
      b.fx.shake(0.016, 500);
      b.blast(p.x, GY - 70, HOLE.r, d * HOLE.end, 'ombre', { st: h.st, sky: true });
    });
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
