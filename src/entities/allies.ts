import { LANE_BOTTOM, LANE_TOP, UNIT, WALL_X } from '../config/layout';
import { SUMMONS } from '../data/enemies';
import type { Battle } from '../combat/battle';
import { FIGHT, MELEE_REACH, RULES, SIDE_BLOW } from '../config/balance';
import { CHILL, bonusOf } from '../systems/spells';
import { HeroStats } from '../systems/stats';
import { Actor } from './actor';
import { clamp, rnd } from '../utils/format';
import { Timed } from '../utils/timed';
import { castSkill } from '../combat/skills';
import { heroShot } from '../combat/projectiles';
import { Enemy } from './enemy';

/** Combattant allié au sol : cherche, avance, frappe, revient à son poste. */
abstract class Fighter extends Actor {
  home = 0;
  speed = 100;
  cd = 0;
  protected atkT = 0;
  protected acted = false;
  target?: Enemy;
  reachX = FIGHT.reach;
  attackHit = 0.5;
  /** coups que porte l'attaque en cours : plus d'un quand la cadence dépasse celle des images */
  protected blows = 1;
  abstract strike(t: Enemy): void;
  abstract attackRate(): number;
  /** Écoule l'attente. Le retard pris pendant un geste est gardé, sinon la cadence annoncée ne serait pas tenue ; celui d'un combattant sans cible est perdu. */
  protected wait(dt: number) {
    if (this.atkT <= 0) this.cd = Math.max(0, this.cd);
    this.cd -= dt * this.rate;
  }
  /** Commence une attaque, et compte les coups dus. */
  protected swing() {
    const r = this.attackRate();
    this.blows = 1 + Math.floor(-this.cd * r);
    this.cd += this.blows / r;
    this.acted = false;
    this.atkT = this.dur('attack') / this.atkSpeed();
    this.play('attack', this.atkSpeed(), true);
  }
  protected fight(dt: number) {
    this.wait(dt);
    if (this.atkT > 0) {
      const d = this.dur('attack') / this.atkSpeed();
      this.atkT -= dt * this.rate;
      if (!this.acted && this.atkT <= d * (1 - this.attackHit)) {
        this.acted = true;
        for (let i = 0; i < this.blows && this.target && !this.target.dead && !this.dead; i++) {
          this.strike(this.target);
          this.prick(this.target);
        }
      }
      if (this.atkT > 0 || this.dead) return;
    }
    if (!this.target || this.target.dead || this.target.x > this.home + this.reachX) this.target = this.find();
    const t = this.target;
    if (t) {
      this.face(t.x < this.x - 30 ? -1 : 1);
      if (!this.touches(t)) {
        const v = this.speed * this.rate * dt;
        this.x += Math.sign(t.x - this.x) * v;
        this.y += clamp(t.y + 3 - this.y, -v * 0.5, v * 0.5);
        this.y = clamp(this.y, LANE_TOP, LANE_BOTTOM + 6);
        this.play('walk', this.speed / 96);
      } else if (this.cd <= 0) this.swing();
      else this.play('idle');
    } else if (Math.abs(this.x - this.home) > 8) {
      const dir = Math.sign(this.home - this.x);
      this.face(dir);
      this.x += dir * Math.min(Math.abs(this.home - this.x), this.speed * this.rate * dt);
      this.play('walk', this.speed / 96);
    } else {
      this.face(1);
      this.play('idle');
    }
  }
  /** L'adversaire est-il à bout de bras ? */
  touches(t: Enemy) {
    return Math.abs(t.x - this.x) - t.w * 0.42 - this.w * 0.35 <= 14;
  }
  /** Une carapace d'épines rend une part de sa propre force à qui la frappe de près. */
  private prick(t: Enemy) {
    if (t.dead || !t.has('thorns')) return;
    this.b.hurtAlly(this, t.dmg * RULES.thorns);
    this.b.fx.burst('spark', this.x + 30, this.cy, 3);
  }
  atkSpeed() {
    return Math.max(1, this.attackRate() * this.dur('attack') * 1.15);
  }
  face(d: number) {
    this.spr.setData('flip', d < 0 !== this.flip0);
  }
  flip0 = false;
  private find() {
    let b: Enemy | undefined;
    let bs = 1e9;
    for (const e of this.b.enemies) {
      if (e.dead || e.x > this.home + this.reachX || e.x > this.b.W - 20 || e.alt > MELEE_REACH) continue;
      const s = Math.abs(e.x - this.x) + Math.abs(e.y - this.y) * 1.5 + e.x * 0.25;
      if (s < bs) {
        bs = s;
        b = e;
      }
    }
    return b;
  }
}

export class Hero extends Fighter {
  skillCd = 0;
  melee: boolean;
  slot = 0;
  /** cadence offerte par les sorts d'alliés */
  readonly haste = new Timed();
  frenzy = 0;
  /** cadence en plus pendant la frénésie, et part de vie rendue à chaque coup */
  frenzyK = { rate: 1, heal: 0 };
  down = 0;
  guard = 0;
  private casting = 0;
  private castDone = true;
  private cheered = false;
  constructor(
    b: Battle,
    public st: HeroStats,
    slot: number,
    x: number,
    y: number,
  ) {
    super(b, st.def.id, x, y);
    this.slot = slot;
    this.melee = st.def.role === 'melee';
    this.scale = UNIT;
    this.w = 78;
    this.h = 150;
    this.maxHp = this.hp = st.hp;
    this.speed = st.def.speed ?? 100;
    this.showBar = false;
    this.attackHit = st.def.hit ?? 0.52;
    this.skillCd = st.cd * FIGHT.cooldown;
    this.home = x;
    this.cd = rnd(0, 0.6);
    this.play('idle');
    this.spr.anims.setProgress(Math.random());
  }
  attackRate() {
    return this.st.rate * (1 + this.haste.k) * (this.frenzy > 0 ? 1 + this.frenzyK.rate : 1);
  }
  get ready() {
    return this.skillCd <= 0 && !this.dead && this.down <= 0 && this.castDone;
  }
  /** Poste au balcon (camp) ou au sol (bataille, mêlée). */
  seat(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.shadow.setVisible(false);
    this.spr
      .setPosition(x, y)
      .setDepth(21.5 + this.slot * 0.01)
      .setScale(this.scale, this.scale);
    this.spr.setData('flip', false);
    this.spr.anims.timeScale = 1;
  }
  leap(x: number, y: number) {
    const s = this.b.scene;
    const p = { t: 0 };
    const x0 = this.x,
      y0 = this.y;
    this.home = x;
    this.down = 0.9;
    this.play('walk', 1.4, true);
    s.tweens.add({
      targets: p,
      t: 1,
      duration: 620 / this.b.speed,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        if (this.gone) return;
        this.x = x0 + (x - x0) * p.t;
        this.y = y0 + (y - y0) * p.t;
        this.spr.setPosition(this.x, this.y - Math.sin(p.t * Math.PI) * 130).setDepth(30 + 150);
      },
      onComplete: () => {
        if (this.gone) return;
        this.down = 0;
        this.shadow.setVisible(true);
        this.b.fx.burst('dust', x, y, 8);
        this.b.sfx('wallhit', 0.3);
        this.showBar = true;
        this.barOn('hp_green');
        this.place();
      },
    });
  }
  update(dt: number) {
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.haste.tick(dt);
    if (this.frenzy > 0) this.frenzy -= dt;
    if (this.guard > 0) this.guard -= dt;
    if (this.taunt > 0) this.taunt -= dt;
    if (this.dead) {
      this.down -= dt;
      if (this.down <= 0) this.revive();
      return;
    }
    if (this.down > 0) return;
    this.status(dt);
    if (this.b.phase === 'won') {
      if (!this.cheered) this.play('victory', 1, true);
      this.cheered = true;
      if (this.melee) this.place();
      return;
    }
    if (this.casting > 0) {
      this.casting -= dt;
      if (!this.castDone && this.casting <= this.dur('special') * 0.42) {
        this.castDone = true;
        castSkill(this.b, this);
      }
      if (this.melee) this.place();
      return;
    }
    if (this.busy) {
      this.spr.anims.timeScale = 0;
      if (this.melee) this.place();
      return;
    }
    if (!this.spr.anims.timeScale) this.spr.anims.timeScale = this.b.speed * (this.atkT > 0 ? this.atkSpeed() : 1);
    if (this.melee) {
      this.fight(dt);
      this.place();
    } else this.shoot(dt);
  }
  private shoot(dt: number) {
    this.wait(dt);
    if (this.atkT > 0) {
      const d = this.dur('attack') / this.atkSpeed();
      this.atkT -= dt;
      if (!this.acted && this.atkT <= d * (1 - this.attackHit)) {
        this.acted = true;
        for (let i = 0; i < this.blows; i++) heroShot(this.b, this);
      }
      if (this.atkT > 0) return;
      this.play('idle');
    }
    if (this.cd <= 0) {
      const t = this.b.nearest(this.x);
      if (!t) {
        this.play('idle');
        return;
      }
      this.target = t;
      this.swing();
      this.b.sfx(this.st.def.cls === 'archer' ? 'bow' : 'wind', 0.25);
    }
  }
  strike(t: Enemy) {
    const b = this.b,
      d = this.st.def;
    b.sfx(d.aoe ? 'hammer' : 'sword', 0.5);
    const go = (e: Enemy, k: number) => b.hit(e, this.st.dmg * k, this.st);
    // voisins relevés avant le coup : les gelées qu'il fait naître n'ont pas à le subir
    const near = b.enemies.filter((e) => d.aoe && e !== t && !e.dead && Math.abs(e.x - t.x) < d.aoe && e.alt < MELEE_REACH);
    go(t, 1);
    near.forEach((e) => e.dead || go(e, SIDE_BLOW));
    b.fx.play(
      d.element === 'feu' || d.element === 'ombre' ? 'slash_red' : 'slash',
      this.x + 46 * (t.x < this.x ? -1 : 1),
      this.y - 70,
      { scale: d.aoe ? 0.72 : 0.56, flip: t.x < this.x, depth: this.spr.depth + 1, angle: rnd(-22, 22) },
    );
    if (this.frenzy > 0) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.frenzyK.heal);
    }
  }
  cast() {
    if (!this.ready) return false;
    this.skillCd = this.st.cd;
    this.casting = this.dur('special');
    this.castDone = false;
    this.atkT = 0;
    this.play('special', 1, true);
    return true;
  }
  fall() {
    this.dead = true;
    this.down = FIGHT.fallen * (1 - this.b.army.revive);
    this.play('death', 1, true);
    this.barOff();
    this.target = undefined;
    this.b.scene.tweens.add({ targets: [this.spr, this.shadow], alpha: 0, delay: 900 / this.b.speed, duration: 300 });
  }
  /** Se relève à pleine vie, au terme de son attente ou par un sort. */
  revive() {
    if (!this.dead) return;
    this.b.scene.tweens.killTweensOf([this.spr, this.shadow]); // relevé avant d'avoir fini de s'effacer
    this.dead = false;
    this.down = 0;
    this.hp = this.maxHp;
    this.x = WALL_X - 40;
    this.y = rnd(LANE_TOP + 20, LANE_BOTTOM - 10);
    this.freeze = this.stun = 0;
    this.slows.clear();
    this.spr.setAlpha(1);
    this.shadow.setAlpha(1);
    this.barOn('hp_green');
    this.play('idle', 1, true);
    this.b.fx.play('holy', this.x, this.y + 8, { oy: 0.965, scale: 0.5 });
    this.place();
  }
}

export class Summon extends Fighter {
  life: number;
  dmg: number;
  r: number;
  constructor(
    b: Battle,
    public kind: string,
    x: number,
    y: number,
    base: number,
    private by: HeroStats,
  ) {
    super(b, SUMMONS[kind].sprite, x, y);
    const d = SUMMONS[kind];
    this.scale = d.scale;
    this.w = d.w * 0.8;
    this.h = kind === 'golem' ? 190 : kind === 'wolf' ? 76 : kind === 'reflet' ? 142 : 126;
    this.maxHp = this.hp = base * d.hp * 3;
    this.dmg = base * d.dmg;
    this.speed = d.speed;
    this.r = d.rate;
    this.life = d.life;
    this.flip0 = d.flip;
    this.baseTint = d.tint;
    this.home = x;
    this.reachX = kind === 'wolf' ? 1100 : 640;
    this.face(1);
    this.barOn('hp_blue');
    this.play('idle');
    this.place();
  }
  /** la cadence offerte à toute l'armée compte aussi pour les invocations */
  attackRate() {
    return this.r * this.b.pace;
  }
  strike(t: Enemy) {
    const d = SUMMONS[this.kind];
    if (d.chill) t.slows.add(CHILL.time, CHILL.k);
    this.b.hurt(t, this.dmg, { elem: d.elem ?? 'arcane', big: true, ...bonusOf(this.by) });
    this.b.sfx(this.kind === 'wolf' ? 'bite' : this.kind === 'reflet' ? 'sword' : 'hammer', 0.35);
    this.b.fx.play('hit', (this.x + t.x) / 2, t.cy, { scale: 0.5 });
  }
  update(dt: number) {
    if (this.dead) return;
    this.status(dt);
    this.life -= dt;
    if (this.life <= 0 || this.hp <= 0) {
      this.fall();
      return;
    }
    if (this.busy) {
      this.place();
      return;
    }
    this.fight(dt);
    this.place();
  }
  fall() {
    if (this.dead) return;
    this.dead = true;
    this.barOff();
    this.play('death', 1, true);
    this.b.fx.burst(this.kind === 'golem' ? 'stone' : this.kind === 'reflet' ? 'snow' : 'holy', this.x, this.cy, 12);
    this.b.scene.tweens.add({
      targets: [this.spr, this.shadow],
      alpha: 0,
      delay: 500,
      duration: 300,
      onComplete: () => this.destroy(),
    });
  }
}

/** Archer du chemin de ronde. */
export class Guard {
  spr: Phaser.GameObjects.Sprite;
  private cd: number;
  private t = 0;
  private shot = true;
  /** flèches dues par le tir en cours, comme `Fighter.blows` */
  private blows = 1;
  private id: string;
  target?: Enemy;
  private d: number;
  constructor(
    private b: Battle,
    rank: number,
    public x: number,
    public y: number,
    private i: number,
    depth: number,
  ) {
    this.id = 'guard' + rank;
    const m = b.anims(this.id);
    this.spr = b.scene.add
      .sprite(x, y, 'u:' + this.id, 'idle_0')
      .setOrigin(m.anchor.x, m.anchor.y)
      .setScale(0.6)
      .setDepth(depth);
    this.spr.play(this.id + ':idle');
    this.spr.anims.setProgress(Math.random());
    this.cd = 0.2 + i * 0.13 + Math.random() * 0.3;
    this.d = m.anims.attack.frames / m.anims.attack.fps;
  }
  cheer() {
    this.spr.play(this.id + ':victory');
  }
  idle() {
    this.spr.play(this.id + ':idle', true);
  }
  update(dt: number) {
    if (this.b.phase === 'won') return;
    const r = this.b.army.archerRate * (1 + this.b.haste.k);
    const k = Math.max(1, r * this.d * 1.2);
    this.spr.anims.timeScale = this.b.speed * (this.t > 0 ? k : 1);
    if (this.t <= 0) this.cd = Math.max(0, this.cd);
    this.cd -= dt;
    if (this.t > 0) {
      this.t -= dt;
      if (!this.shot && this.t <= (this.d / k) * 0.42) {
        this.shot = true;
        for (let i = 0; i < this.blows && this.target; i++) this.b.guardArrow(this);
      }
      if (this.t > 0) return;
      this.idle();
    }
    if (this.cd <= 0) {
      const e = this.b.nearest(this.x, this.i);
      if (!e) return;
      this.target = e;
      this.blows = 1 + Math.floor(-this.cd * r);
      this.cd += this.blows / r;
      this.t = this.d / k;
      this.shot = false;
      this.spr.play(this.id + ':attack');
    }
  }
  destroy() {
    this.spr.destroy();
  }
}
