import Phaser from 'phaser';
import { CASTLE_X, DEPTH, GROUND_Y, LANE_TOP, WALL_X } from '../config/layout';
import {
  BALLISTA_TIME,
  BOSS,
  CANNON_TIME,
  EDGE,
  FIGHT,
  MACHINES,
  RULES,
  ballistaDmg,
  cannonDmg,
  isBossWave,
  mineCount,
  mineDmg,
  waveBonusGold,
} from '../config/balance';
import { unitAnims } from '../core/assets';
import { bus } from '../core/events';
import type { Element, SkillKind } from '../data/types';
import { Enemy } from '../entities/enemy';
import { Guard, Hero, Summon } from '../entities/allies';
import type { Actor } from '../entities/actor';
import type { CastleView } from '../entities/castle';
import type { Fx } from '../effects/fx';
import { meet } from '../systems/bestiary';
import { S } from '../systems/save';
import { BURN, CHILL, FROZEN, GUARD, LITANY, SHIELD_FADE, SLOWING, VENOM, bonusOf } from '../systems/spells';
import { Army, HeroStats, army, heroStats, up } from '../systems/stats';
import { Spawn, buildWave } from '../systems/waves';
import { rnd } from '../utils/format';
import { Timed } from '../utils/timed';
import { Proj, arrow, foeShot, straight, updateProj } from './projectiles';
import { inReach, riposte, riseAgain } from './skills';

export interface HitOpt {
  elem?: Element;
  dot?: boolean;
  big?: boolean;
  crit?: number;
  critDmg?: number;
  boss?: number;
  pierce?: number;
  quiet?: boolean;
  /** mise à mort : le coup prend exactement la vie restante */
  kill?: boolean;
}
export interface Zone {
  x: number;
  w: number;
  t: number;
  tick: number;
  acc: number;
  fn: (e: Enemy) => void;
  each?: () => void;
  spr?: Phaser.GameObjects.Sprite;
  /** vitesse d'une zone qui avance, en points par seconde ; son image la suit */
  v?: number;
}
/** Décor posé par un sort : piège, bobine, étendard, tronc, dragon… */
export interface Prop {
  o: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  t: number;
  vx: number;
  vy: number;
  spin: number;
}
export interface PropOpt {
  size?: number;
  depth?: number;
  tint?: number;
  alpha?: number;
  angle?: number;
  oy?: number;
  vx?: number;
  vy?: number;
  spin?: number;
  add?: boolean;
}
/** Ce qui saigne quand un ennemi meurt, s'il ne saigne pas. */
const GORE: Record<string, Parameters<Fx['burst']>[0]> = {
  skeleton: 'bone',
  skel_archer: 'bone',
  necrothus: 'bone',
  dragon_os: 'bone',
  momie: 'dust',
  golem: 'stone',
  titanoth: 'stone',
  gargouille: 'stone',
  golem_lave: 'ember',
  colosse_cristal: 'snow',
  slime: 'poison',
  sporeux: 'poison',
  scorpion: 'poison',
  hydre: 'poison',
  wraith: 'shadow',
  cultist: 'shadow',
  rodeur: 'shadow',
  oeil: 'shadow',
  horreur: 'shadow',
  archimage: 'arcane',
  elementaire: 'elec',
  feufollet: 'ember',
  ange_dechu: 'feather',
  harpie: 'feather',
  chevalier_givre: 'snow',
  yeti: 'snow',
  treant: 'wood',
  belier: 'wood',
  mimique: 'gold',
};
export type Phase = 'camp' | 'fight' | 'won' | 'lost';

/** Simulation de la bataille : vagues, ciblage, dégâts, récompenses. Ne connaît ni menus ni sauvegarde directe. */
export class Battle {
  enemies: Enemy[] = [];
  allies: Actor[] = [];
  heroes: Hero[] = [];
  guards: Guard[] = [];
  proj: Proj[] = [];
  zones: Zone[] = [];
  timers: { t: number; fn: () => void }[] = [];
  phase: Phase = 'camp';
  speed = 1;
  wave = 1;
  army: Army = army();
  hp = 1;
  mana = 0;
  shield = 0;
  shieldMax = 1;
  queue: Spawn[] = [];
  total = 1;
  killed = 0;
  time = 0;
  goldWon = 0;
  /** fraction de pièce en attente : les bonus d'or sont payés au plus juste, sans arrondi à chaque ennemi */
  private change = 0.5;
  /** cadence offerte par les sorts aux archers, aux machines et aux invocations */
  readonly haste = new Timed();
  /** litanie : secondes restantes et part de vie réparée par seconde ; les murs sont renforcés tant qu'elle dure */
  regenT = 0;
  regenK = 0;
  /** tambours, étendard : part de dégâts ajoutée à tout ce qui blesse l'ennemi */
  readonly might = new Timed();
  /** pacte de sang : chances de critique ajoutées */
  readonly edge = new Timed();
  /** miroir, étendard, égide : part des coups que ni le château ni ses défenseurs n'encaissent ; 1 = invulnérables */
  readonly cover = new Timed();
  /** la foudre du miroir répond à chaque coup reçu */
  mirror?: { t: number; dmg: number; by: HeroStats };
  /** source : mana rendu par seconde */
  spring?: { t: number; v: number };
  /** danse macabre : secondes restantes, relevés encore possibles, et leur force */
  macabre?: { t: number; n: number; base: number; by: HeroStats };
  props: Prop[] = [];
  boss?: Enemy;
  lootX = 0;
  lootY = 0;
  private cdBal = 1;
  private cdCan = 2;
  private mines: { x: number; y: number; o: Phaser.GameObjects.Image }[] = [];
  private lowWarn = 0;
  constructor(
    public scene: Phaser.Scene,
    public fx: Fx,
    public castle: CastleView,
  ) {}
  get W() {
    return this.scene.scale.width;
  }
  anims(id: string) {
    return unitAnims(this.scene, id);
  }
  sfx(k: string, v = 1, r = 1) {
    bus.emit('sfx', k, v, r);
  }
  after(t: number, fn: () => void) {
    this.timers.push({ t, fn });
  }
  /** cadence de ce qui n'est ni héros ni archer : machines et invocations */
  get pace() {
    return this.army.rate * (1 + this.haste.k);
  }
  /** Pose l'image `k` (une icône) pour `t` secondes ; elle apparaît d'un bond, puis s'efface. */
  prop(k: string, x: number, y: number, t: number, o: PropOpt = {}) {
    const i = this.scene.add.image(x, y, 'icons', k);
    const s = (o.size ?? 90) / i.width;
    i.setOrigin(0.5, o.oy ?? 0.86).setScale(s * 0.3);
    this.scene.tweens.add({ targets: i, scale: s, duration: 240 / this.speed, ease: 'Back.easeOut' });
    return this.place(i, t, o);
  }
  /** Confie une image à la bataille : elle avance, tourne, et disparaît à l'heure dite ou à la fin du combat. */
  place<T extends Prop['o']>(i: T, t: number, o: PropOpt = {}) {
    i.setDepth(o.depth ?? DEPTH.units + i.y - 780)
      .setAlpha(o.alpha ?? 1)
      .setAngle(o.angle ?? 0);
    if (o.tint !== undefined) i.setTint(o.tint);
    if (o.add) i.setBlendMode(Phaser.BlendModes.ADD);
    const p: Prop = { o: i, t, vx: o.vx ?? 0, vy: o.vy ?? 0, spin: o.spin ?? 0 };
    this.props.push(p);
    return p;
  }
  private updateProps(dt: number) {
    for (const p of this.props) {
      p.t -= dt;
      p.o.x += p.vx * dt;
      p.o.y += p.vy * dt;
      p.o.angle += p.spin * dt;
      if (p.t > 0) continue;
      const o = p.o;
      this.scene.tweens.killTweensOf(o);
      this.scene.tweens.add({ targets: o, alpha: 0, duration: 260 / this.speed, onComplete: () => o.destroy() });
    }
    if (this.props.some((p) => p.t <= 0)) this.props = this.props.filter((p) => p.t > 0);
  }
  /** Compte les flèches tirées, du rempart comme des héros archers. */
  arrows(n = 1) {
    S().stats.arrows += n;
  }
  setSpeed(v: number) {
    this.speed = v;
    this.fx.speed = v;
  }

  // ---------------------------------------------------------------- mise en place
  /** Poste héros et archers d'après la sauvegarde. `keep` : au camp, ceux qui n'ont pas bougé restent en place. */
  garrison(keep = false) {
    this.army = army();
    const S2 = S().slots;
    const c = this.castle;
    const old = keep
      ? this.heroes.filter((h) => h.id === S2[h.slot] && h.x === c.slots[h.slot]?.x && h.y === c.slots[h.slot].y)
      : [];
    this.heroes.forEach((h) => old.includes(h) || h.destroy());
    this.heroes = [];
    c.slots.forEach((p, i) => {
      const id = S2[i];
      const same = old.find((h) => h.slot === i);
      if (same) this.heroes.push(same);
      if (same || !id || !this.scene.textures.exists('u:' + id)) return;
      const h = new Hero(this, heroStats(id, this.army), i, p.x, p.y);
      h.seat(p.x, p.y);
      this.heroes.push(h);
    });
    const n = this.army.archers,
      rank = c.tier < 2 ? 1 : c.tier < 4 ? 2 : 3;
    if (!keep || this.guards.length !== n) {
      this.guards.forEach((g) => g.destroy());
      this.guards = [];
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        this.guards.push(new Guard(this, rank, c.deck.x + t * c.deckHalf * 0.84 + 4, c.deck.y, i, 21 + 0.002 * i));
      }
    }
    if (this.phase === 'camp') {
      this.hp = this.army.castleHp;
      this.mana = this.army.mana;
    }
    c.defenses(up('ballista'), up('cannon'));
  }
  start(w: number) {
    this.wave = w;
    this.phase = 'fight';
    this.queue = buildWave(w);
    this.total = this.queue.length;
    this.killed = 0;
    this.time = 0;
    this.goldWon = 0;
    this.change = 0.5;
    this.hp = this.army.castleHp;
    this.mana = Math.min(this.army.mana, Math.max(this.mana, this.army.mana * FIGHT.mana));
    this.shield = 0;
    this.regenT = this.lowWarn = 0;
    this.calm();
    this.boss = undefined;
    this.castle.repair();
    // ligne de front en quinconce devant la porte
    const front = this.heroes.filter((h) => h.melee);
    front.forEach((h, n) => {
      h.leap(WALL_X + 38 + n * (front.length > 3 ? 72 : 100), LANE_TOP + (n % 2 ? 74 : 12));
      this.allies.push(h);
    });
    this.layMines();
    bus.emit('wave', w);
  }
  /** Éteint tout ce que les sorts ont laissé sur l'armée. */
  private calm() {
    for (const q of [this.haste, this.might, this.edge, this.cover]) q.clear();
    this.mirror = this.spring = this.macabre = undefined;
  }
  private layMines() {
    const l = up('bombs');
    if (!l) return;
    const n = mineCount(l);
    for (let i = 0; i < n; i++) {
      const x = 860 + (this.W - 1060) * ((i + 0.5) / n),
        y = rnd(LANE_TOP + 12, LANE_TOP + 86);
      const o = this.scene.add.image(x, y, 'icons', 'up_bomb').setDepth(DEPTH.units + y - 790);
      o.setScale(44 / o.width);
      this.mines.push({ x, y, o });
    }
  }
  /** Nettoie le terrain et ramène tout le monde au château. */
  reset(phase: Phase = 'camp') {
    this.phase = phase;
    this.enemies.forEach((e) => e.destroy());
    this.allies.forEach((a) => a instanceof Summon && a.destroy());
    this.enemies = [];
    this.allies = [];
    this.proj.forEach((p) => p.spr.destroy());
    this.proj = [];
    this.zones.forEach((z) => z.spr && this.fx.free(z.spr));
    this.zones = [];
    this.props.forEach((p) => {
      this.scene.tweens.killTweensOf(p.o);
      p.o.destroy();
    });
    this.props = [];
    this.calm();
    this.timers = [];
    this.mines.forEach((m) => m.o.destroy());
    this.mines = [];
    this.boss = undefined;
    this.shield = 0;
    this.castle.dome(0);
    this.garrison();
  }

  // ---------------------------------------------------------------- boucle
  /** Avance d'une image, en plusieurs petits pas si elle est longue : à x3 ou sur un appareil lent, les tirs ne sautent personne. */
  step(raw: number) {
    if (this.phase === 'camp') return;
    const n = Math.max(1, Math.ceil((raw * this.speed) / 0.034));
    for (let i = 0; i < n; i++) this.tick((raw * this.speed) / n);
    this.castle.damage(this.hp / this.army.castleHp, raw);
  }
  private tick(dt: number) {
    this.time += dt;
    const live = this.phase === 'fight';
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.timers.splice(i, 1);
        t.fn();
      }
    }
    while (live && this.queue.length && this.queue[0].at <= this.time) this.spawn(this.queue.shift()!);
    if (live && this.queue.length && !this.enemies.some((e) => !e.dead) && this.queue[0].at > this.time + 0.5) {
      const d = this.queue[0].at - this.time - 0.4;
      this.queue.forEach((q) => {
        q.at -= d;
      });
    }
    if (live) {
      this.mana = Math.min(this.army.mana, this.mana + this.army.manaRegen * dt);
      const heal = this.army.castleHp * (this.army.regen + (this.regenT > 0 ? this.regenK : 0)) * dt * this.army.heal;
      if (this.hp > 0) this.hp = Math.min(this.army.castleHp, this.hp + heal);
      if (this.regenT > 0) this.regenT -= dt;
      for (const q of [this.haste, this.might, this.edge, this.cover]) q.tick(dt);
      if (this.mirror && (this.mirror.t -= dt) <= 0) this.mirror = undefined;
      if (this.macabre && (this.macabre.t -= dt) <= 0) this.macabre = undefined;
      if (this.spring) {
        this.mana = Math.min(this.army.mana, this.mana + this.spring.v * dt);
        if ((this.spring.t -= dt) <= 0) this.spring = undefined;
      }
      if (this.shield > 0) {
        this.shield = Math.max(0, this.shield - this.shieldMax * SHIELD_FADE * dt);
        this.castle.dome(this.shield / this.shieldMax);
      }
    }
    for (const e of this.enemies) e.update(dt);
    for (const h of this.heroes) h.update(dt);
    for (const a of this.allies) if (a instanceof Summon) a.update(dt);
    for (const g of this.guards) g.update(dt);
    updateProj(this, dt);
    this.updateZones(dt);
    this.updateProps(dt);
    if (live) this.defenses(dt);
    this.checkMines();
    this.enemies = this.enemies.filter((e) => !e.gone);
    this.allies = this.allies.filter((a) => !a.gone);
    if (this.lowWarn > 0) this.lowWarn -= dt;
    if (live && S().autoSkill) this.auto();
    if (live && this.hp <= 0) this.lose();
    else if (live && !this.queue.length && !this.enemies.some((e) => !e.dead)) this.win();
  }
  private spawn(s: Spawn) {
    const e = new Enemy(this, s.def, this.wave, s.elite);
    this.enemies.push(e);
    meet(e.id);
    if (e.boss) {
      this.boss = e;
      this.sfx('bossroar');
      this.fx.shake(0.008, 500);
      bus.emit('boss', e);
    }
  }
  private updateZones(dt: number) {
    for (const z of this.zones) {
      z.t -= dt;
      z.acc += dt;
      if (z.v) {
        z.x += z.v * dt;
        z.spr?.setX(z.x);
      }
      if (z.acc >= z.tick) {
        z.acc -= z.tick;
        z.each?.();
        this.enemies.forEach((e) => !e.dead && this.inside(e, z.x, z.w) && z.fn(e));
      }
      if (z.t <= 0 && z.spr) {
        const sp = z.spr;
        z.spr = undefined;
        this.scene.tweens.add({ targets: sp, alpha: 0, duration: 350, onComplete: () => this.fx.free(sp) });
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0);
  }
  private checkMines() {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      const e = this.enemies.find((q) => !q.dead && q.alt < 40 && Math.abs(q.x - m.x) < q.w * 0.4 + 14);
      if (!e) continue;
      m.o.destroy();
      this.mines.splice(i, 1);
      this.blast(m.x, m.y - 30, MACHINES.mine, mineDmg(up('bombs')) * this.army.machines, 'feu', { fx: 'explosion', scale: 0.8 });
    }
  }
  private defenses(dt: number) {
    const b = up('ballista'),
      c = up('cannon');
    const mob = this.nearest(0);
    if (!mob || mob.x > this.W - 60) return;
    this.cdBal -= dt * this.pace;
    this.cdCan -= dt * this.pace;
    const all = this.army.machines;
    if (b && this.cdBal <= 0) {
      this.cdBal = Math.max(0, this.cdBal + BALLISTA_TIME);
      const p = this.castle.fire('ballista');
      this.sfx('ballista', 0.6);
      straight(this, 'p_bolt', p.x, p.y, 1350, {
        dmg: ballistaDmg(b) * all,
        pierce: MACHINES.pierce,
        scale: 0.62,
        elem: 'physique',
        armor: MACHINES.bolt,
        band: 150,
        aimY: mob.cy,
      });
    }
    if (c && this.cdCan <= 0) {
      this.cdCan = Math.max(0, this.cdCan + CANNON_TIME);
      const p = this.castle.fire('cannon');
      this.sfx('cannon', 0.8);
      this.fx.play('smoke', p.x + 20, p.y - 6, { scale: 0.7 });
      this.fx.shake(0.002, 90);
      const t = this.densest(150) ?? mob;
      const dmg = cannonDmg(c) * all;
      arrow(this, 'p_cannonball', p.x, p.y, t, {
        arc: 150,
        speed: 820,
        scale: 0.22,
        spin: 6,
        hit: (x, y) => this.blast(x, y, MACHINES.cannon, dmg, 'feu', { fx: 'explosion', scale: 0.72 }),
      });
    }
  }

  // ---------------------------------------------------------------- ciblage
  /** Ennemi le plus avancé ; `spread` répartit les tirs sur les trois premiers. */
  nearest(x: number, spread = 0): Enemy | undefined {
    const l: Enemy[] = [];
    for (const e of this.enemies) if (!e.dead && e.x < this.W - 10 && e.x > x - 200) l.push(e);
    if (!l.length) return;
    l.sort((a, b) => a.x - b.x);
    return l[Math.min(l.length - 1, spread % 3)];
  }
  strongest() {
    let b: Enemy | undefined;
    for (const e of this.enemies) if (!e.dead && e.x < this.W && (!b || e.hp > b.hp)) b = e;
    return b;
  }
  /** Centre du groupe le plus dense dans un rayon r. */
  densest(r: number): Enemy | undefined {
    let b: Enemy | undefined;
    let n = -1;
    for (const e of this.enemies) {
      if (e.dead || e.x > this.W - 30) continue;
      let k = e.boss ? 2 : 0;
      for (const f of this.enemies) if (!f.dead && Math.abs(f.x - e.x) < r) k++;
      if (k > n) {
        n = k;
        b = e;
      }
    }
    return b;
  }
  visible() {
    return this.enemies.filter((e) => !e.dead && e.x < this.W + 20);
  }

  // ---------------------------------------------------------------- dégâts
  /** Coup d'un héros : applique critique, passifs d'altération et bonus de boss. */
  hit(e: Enemy, dmg: number, st: HeroStats, pierce?: number) {
    const p = st.def.passiveId;
    if (!e.dead) {
      if (p === 'burn') e.burns.add(BURN.time, dmg * BURN.k, st);
      if (p === 'slow') e.slows.add(CHILL.time, CHILL.k);
      if (p === 'poisonHit') e.venoms.add(VENOM.time, dmg * VENOM.k, st);
    }
    this.hurt(e, dmg, { elem: st.def.element, ...bonusOf(st), pierce, big: true });
  }
  hurt(e: Enemy, dmg: number, o: HitOpt = {}) {
    if (e.dead || e.rising > 0) return;
    const el = o.elem ?? 'physique';
    let k = 1;
    let weak = false;
    if (e.def.weak === el) {
      k *= RULES.weak;
      weak = true;
    }
    if (e.def.resist === el) k *= RULES.resist;
    if (e.has('armor') && el === 'physique') k *= 1 - RULES.armor * (1 - Math.max(this.army.armorBreak, o.pierce ?? 0));
    if (e.has('ghost') && el === 'physique' && !o.dot && Math.random() < RULES.dodge) {
      this.fx.number(e.x, e.top, 'Esquive', 'mana');
      return;
    }
    if (!o.dot && !o.kill && e.blocks()) {
      this.fx.number(e.x, e.top, 'Bloqué', 'mana');
      this.fx.play('hit_ice', e.x, e.cy, { scale: 0.7 });
      return;
    }
    k *= e.wounds * (1 + this.might.k);
    if (e.warded > 0) k *= RULES.ward;
    if (e.boss) k *= o.boss ?? this.army.boss;
    if (e.freeze > 0) k *= FROZEN;
    const cr = (!o.dot || o.crit !== undefined) && Math.random() < (o.crit ?? this.army.crit) + this.edge.k;
    if (cr) {
      k *= o.critDmg ?? this.army.critDmg;
      if (!o.dot) S().stats.crits++;
    }
    const v = o.kill ? e.hp : dmg * k * rnd(1 - FIGHT.spread, 1 + FIGHT.spread);
    const st = S().stats;
    st.damage += Math.min(v, e.hp); // ce qui dépasse la vie restante n'est infligé à personne
    e.hp -= v;
    if (v > st.maxHit) st.maxHit = v;
    if (!o.dot) e.onHit(!!o.big && v > e.maxHp * 0.06);
    if (!o.quiet) this.fx.number(e.x, e.top - 6, v, cr || o.kill ? 'crit' : weak ? 'weak' : 'dmg');
    if (e.hp <= 0) this.kill(e);
  }
  private kill(e: Enemy) {
    if (e.has('undying') && !e.risen) {
      e.rise();
      this.fx.burst('shadow', e.x, e.cy, 12);
      return;
    }
    const s = S();
    e.die();
    if (e.reward) this.killed++;
    s.stats.kills++;
    this.loot(e, 1, e.boss ? 14 : e.elite ? 5 : e.w > 90 ? 3 : 1);
    if (this.army.manaOnKill) this.mana = Math.min(this.army.mana, this.mana + this.army.manaOnKill);
    this.fx.burst(GORE[e.id] ?? 'blood', e.x, e.cy, e.boss ? 30 : 8);
    const mark = e.mark.top;
    if (mark)
      this.after(0.15, () => {
        const q = this.strongest();
        q?.mark.add(mark.t, mark.k);
        if (q) this.fx.burst('poison', q.x, q.cy, 10);
      });
    if (this.macabre && this.macabre.n > 0) {
      this.macabre.n--;
      riseAgain(this, e.x, e.y, this.macabre);
    }
    if (e.has('split') && e.reward)
      for (let i = 0; i < RULES.split; i++) {
        const n = new Enemy(this, e.def, this.wave, false, e.x + (i ? 34 : -20), RULES.splitPart);
        n.reward = false;
        n.y = e.y + (i ? 10 : -10);
        this.enemies.push(n);
      }
    if (e.has('explode')) this.fx.play('explosion', e.x, e.cy, { scale: 0.55 });
    if (e.boss) {
      s.stats.bosses++;
      this.boss = undefined;
      this.sfx('explosion');
      this.fx.shake(0.014, 700);
      this.fx.flash(0xffe2a0, 420, 0.45);
      for (let i = 0; i < 6; i++)
        this.after(i * 0.13, () => this.fx.play('explosion', e.x + rnd(-130, 130), e.cy + rnd(-120, 90), { scale: rnd(0.5, 1) }));
      bus.emit('bossdead', e);
    }
  }
  /** Verse une part `k` de l'or d'un ennemi, bonus compris ; `n` : pièces qui jaillissent. */
  loot(e: Enemy, k: number, n: number) {
    const s = S(),
      due = e.gold * k * this.army.gold + this.change,
      g = Math.floor(due);
    this.change = due - g;
    this.goldWon += g;
    s.res.gold += g;
    s.stats.gold += g;
    bus.emit('goldfx', e.x, e.cy, g, n);
  }
  /** Une explosion de rayon r atteint-elle cet ennemi ? */
  caught(e: Enemy, x: number, y: number, r: number, sky = false) {
    return Math.abs(e.x - x) - e.w * 0.35 <= r && (sky || Math.abs(e.cy - y) <= r + e.h * 0.6);
  }
  /** Cet ennemi se tient-il dans une zone de largeur w ? */
  inside(e: Enemy, x: number, w: number) {
    return Math.abs(e.x - x) < w / 2 + e.w * 0.3;
  }
  /** Explosion de zone. */
  blast(
    x: number,
    y: number,
    r: number,
    dmg: number,
    elem: Element,
    o: {
      fx?: string;
      scale?: number;
      st?: HeroStats;
      stun?: number;
      slow?: number;
      freeze?: number;
      knock?: number;
      sfx?: string;
      depth?: number;
      quiet?: boolean;
      /** tombe du ciel : touche à toutes les hauteurs, ennemis volants compris */
      sky?: boolean;
    } = {},
  ) {
    if (o.fx) this.fx.play(o.fx, x, y, { scale: o.scale ?? r / 130, depth: o.depth });
    if (o.sfx !== '')
      this.sfx(
        o.sfx ??
          (elem === 'feu'
            ? 'explosion'
            : elem === 'glace'
              ? 'ice'
              : elem === 'foudre'
                ? 'thunder'
                : elem === 'sacre'
                  ? 'holy'
                  : elem === 'arcane'
                    ? 'arcane'
                    : elem === 'ombre'
                      ? 'dark'
                      : 'hammer'),
        0.6,
      );
    // forEach s'arrête aux ennemis présents au départ : les petits d'un gluant tué par l'explosion y survivent
    this.enemies.forEach((e) => {
      if (e.dead || !this.caught(e, x, y, r, o.sky)) return;
      const k = 1 - EDGE * (Math.max(0, Math.abs(e.x - x) - e.w * 0.35) / r);
      if (o.stun && !e.boss) e.stun = Math.max(e.stun, o.stun);
      if (o.slow) e.slows.add(o.slow, SLOWING.iceRain.k);
      if (o.freeze) e.freeze = Math.max(e.freeze, o.freeze * (e.boss ? 0.25 : 1));
      if (o.knock && !e.boss) e.vxKnock = o.knock;
      if (o.st) this.hit(e, dmg * k, o.st);
      else this.hurt(e, dmg * k, { elem, big: true });
    });
  }
  guardArrow(g: Guard) {
    const t = g.target!;
    const sh = (tt: Enemy, j: number) => {
      const l = up('arrow');
      const look = l >= 100 ? 'p_arrowIce' : l >= 50 ? 'p_arrowFire' : 'p_arrow';
      const dmg = this.army.archerDmg;
      this.arrows();
      arrow(this, look, g.x + 16, g.y - 62, tt, {
        arc: 60 + rnd(0, 50) + j * 20,
        speed: 1050,
        scale: l >= 20 ? 0.34 : 0.29,
        trail: l >= 100 ? 'snow' : l >= 50 ? 'ember' : l >= 20 ? 'streak' : undefined,
        hit: (x, y, e) => {
          if (e) this.hurt(e, dmg, { elem: 'physique' });
          this.fx.play('hit', x, y, { scale: 0.28, angle: rnd(0, 90) });
          this.sfx('arrowhit', 0.25);
        },
      });
    };
    this.sfx('bow', 0.22);
    sh(t, 0);
    if (Math.random() < this.army.multishot) sh(this.nearest(0, 1) ?? t, 1);
  }

  // ---------------------------------------------------------------- coups reçus
  hurtAlly(a: Actor, dmg: number, from?: Enemy) {
    if (a.dead) return;
    if (from) this.answer(from);
    dmg *= 1 - this.cover.k;
    if (dmg <= 0) {
      this.fx.play('hit_ice', a.x + 24, a.cy, { scale: 0.35 });
      return;
    }
    if (a instanceof Hero) {
      dmg *= 1 - this.army.guard;
      if (a.guard > 0) {
        dmg *= 1 - GUARD.k;
        this.fx.play('hit', a.x + 30, a.cy, { scale: 0.35 });
      }
      a.hp -= dmg;
      a.blink(0.06);
      if (a.hp <= 0) a.fall();
    } else {
      a.hp -= dmg;
      a.blink(0.06);
    }
    if (from && Math.random() < 0.6) this.fx.burst('spark', a.x + 20, a.cy, 3);
  }
  /** Le miroir d'orage foudroie l'auteur d'un coup, une fois ce coup porté. */
  private answer(e: Enemy) {
    const m = this.mirror;
    if (m && !e.dead) this.after(0, () => riposte(this, e, m));
  }
  hurtCastle(dmg: number, x: number, y: number, big = false, from?: Enemy) {
    if (this.phase !== 'fight') return;
    if (from) this.answer(from);
    dmg *= this.army.reduce * (this.regenT > 0 ? 1 - LITANY.guard : 1) * (1 - this.cover.k);
    if (dmg <= 0) {
      this.fx.play('hit_ice', x, y, { scale: 0.45 });
      return;
    }
    if (this.shield > 0) {
      const q = Math.min(this.shield, dmg);
      this.shield -= q;
      dmg -= q;
      this.castle.dome(this.shield / this.shieldMax, true);
      if (dmg <= 0) {
        this.fx.play('hit_ice', x, y, { scale: 0.45 });
        return;
      }
    }
    this.hp -= dmg;
    this.fx.number(Math.min(x, WALL_X) - rnd(0, 40), y - 30, dmg, 'hurt');
    this.fx.burst('stone', Math.min(x, WALL_X), y, big ? 12 : 4);
    this.fx.burst('dust', Math.min(x, WALL_X), y, big ? 6 : 2);
    this.castle.shock(big);
    this.sfx('wallhit', big ? 0.9 : 0.35);
    bus.emit('castlehit', dmg);
    if (this.hp < this.army.castleHp * FIGHT.alert && this.lowWarn <= 0) {
      this.lowWarn = 9;
      bus.emit('danger');
    }
  }
  boom(e: Enemy) {
    if (e.dead) return;
    const x = e.x,
      y = e.cy;
    this.fx.play('explosion', x, y, { scale: 0.9 });
    this.sfx('explosion', 0.9);
    this.fx.shake(0.005, 200);
    const near = this.allies.filter((a) => !a.dead && Math.abs(a.x - x) < RULES.blast);
    near.forEach((a) => this.hurtAlly(a, e.dmg));
    if (x < WALL_X + RULES.blastWall) this.hurtCastle(e.dmg, WALL_X, y, true);
    e.hp = 0;
    e.die();
    if (e.reward) this.killed++;
  }
  foeShot(e: Enemy, t?: Actor) {
    foeShot(this, e, t);
  }
  healCastle(k: number) {
    const v = this.army.castleHp * k * this.army.heal;
    this.hp = Math.min(this.army.castleHp, this.hp + v);
    this.fx.number(CASTLE_X, GROUND_Y - 420, v, 'heal');
    return v;
  }

  // ---------------------------------------------------------------- compétences
  cast(h: Hero): boolean {
    const m = h.st.def.skill.mana;
    if (this.phase !== 'fight' || !h.ready) return false;
    if (this.mana < m) {
      bus.emit('nomana');
      return false;
    }
    if (!h.cast()) return false;
    this.mana -= m;
    S().stats.skills++;
    this.fx.play('circle', h.x, h.melee ? h.y - 4 : h.y + 2, {
      sx: 0.5,
      sy: 0.14,
      tint: h.st.def.color,
      add: true,
      life: 0.7,
      depth: h.melee ? DEPTH.units - 1 : 21.4,
    });
    bus.emit('cast', h);
    return true;
  }
  /** Un sort de soutien part au bon moment, un sort d'attaque dès qu'il y a du monde ; s'il porte court, `auto` attend en plus un ennemi à portée. */
  private wise(k: SkillKind, n: number) {
    const life = this.hp / this.army.castleHp;
    switch (k) {
      case 'heal':
      case 'regen':
      case 'bulwark':
      case 'feast':
      case 'mirror':
      case 'aegis':
        return life < FIGHT.autoHeal;
      case 'drain':
        return life < FIGHT.autoDrain;
      case 'manaSpring':
        return this.mana < this.army.mana * FIGHT.autoMana;
    }
    return n >= FIGHT.autoFoes || !!this.boss || this.queue.length === 0;
  }
  private auto() {
    const n = this.visible().length;
    if (!n) return;
    for (const h of this.heroes) {
      if (!h.ready || this.mana < h.st.def.skill.mana) continue;
      if (this.wise(h.st.def.skill.kind, n) && inReach(this, h)) {
        this.cast(h);
        return;
      }
    }
  }

  // ---------------------------------------------------------------- fin de vague
  private win() {
    this.phase = 'won';
    const bonus = Math.round(waveBonusGold(this.wave) * this.army.gold * (isBossWave(this.wave) ? BOSS.gold : 1));
    S().res.gold += bonus;
    S().stats.gold += bonus;
    this.goldWon += bonus;
    S().stats.waves++;
    for (const g of this.guards) g.cheer();
    this.sfx('victory', 0.7);
    bus.emit('won', this.wave, this.goldWon);
  }
  private lose() {
    this.phase = 'lost';
    this.hp = 0;
    S().stats.defeats++;
    this.castle.collapse(this.fx);
    this.sfx('defeat', 0.9);
    this.fx.shake(0.016, 900);
    bus.emit('lost', this.wave, this.goldWon);
  }
}
