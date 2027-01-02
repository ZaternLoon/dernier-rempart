import { LANE_BOTTOM, LANE_TOP, WALL_X } from '../config/layout';
import { RULES, enemyDmg, enemyGold, enemyHp } from '../config/balance';
import type { BossDef, Element, EnemyDef, Trait } from '../data/types';
import { bonusOf } from '../systems/spells';
import { rnd } from '../utils/format';
import type { HeroStats } from '../systems/stats';
import type { Battle } from '../combat/battle';
import { bossSkill } from '../combat/bossSkills';
import { Actor } from './actor';

const VOICE: Record<string, string> = {
  goblin: 'goblin',
  gob_archer: 'goblin',
  gob_bomber: 'goblin',
  skeleton: 'skeleton',
  skel_archer: 'skeleton',
  slime: 'splat',
};

/** dégâts en attente, et leur auteur */
type Ache = { v: number; by?: HeroStats };

export class Enemy extends Actor {
  cd = 0;
  dmg: number;
  gold: number;
  speed: number;
  boss: boolean;
  stop: number;
  target?: Actor;
  private acted = false;
  private atkT = 0;
  private bossT = 5;
  private bi = 0;
  private auraT = 0;
  private hitT = 0;
  reward = true;
  private phase = 0;
  private age = Math.random() * 9;
  private fire: Ache = { v: 0 };
  private venom: Ache = { v: 0 };
  constructor(
    b: Battle,
    public def: EnemyDef | BossDef,
    wave: number,
    public elite = false,
    x?: number,
    k = 1,
  ) {
    super(b, def.id, x ?? b.W + 90 + def.w * 0.5, rnd(LANE_TOP, LANE_BOTTOM));
    this.boss = def.traits.includes('boss');
    this.softFlash = this.boss || def.h > 200;
    const e = elite ? 1 : 0;
    this.scale = def.scale * 0.98 * (1 + e * 0.22) * (k < 1 ? 0.68 : 1);
    this.maxHp = this.hp =
      enemyHp(def.hp, wave) * (1 + e * 3) * k * (this.boss ? 1 + Math.floor((wave - def.from) / 70) * 0.8 : 1);
    this.dmg = enemyDmg(def.dmg, wave) * (1 + e * 0.6) * Math.sqrt(k);
    this.gold = enemyGold(def.gold, wave) * (1 + e * 3) * k;
    this.speed = def.speed * rnd(0.92, 1.08);
    this.w = def.w * this.scale;
    this.h = def.h * this.scale;
    this.alt = def.alt ?? 0;
    this.stop = WALL_X + this.w * 0.42 + rnd(0, this.boss ? 10 : 78) + (def.range ? def.range + rnd(-60, 60) : 0);
    if (this.boss) {
      this.y = (LANE_TOP + LANE_BOTTOM) / 2 + 8;
      this.showBar = false;
    }
    if (elite) {
      this.baseTint = 0xffc0b0;
      this.barOn('hp_red');
    }
    this.play('walk', this.boss ? 0.9 : 1);
    this.spr.anims.setProgress(Math.random());
    this.place();
  }
  has(t: Trait) {
    return this.def.traits.includes(t);
  }

  update(dt: number) {
    if (this.dead) return;
    this.age += dt;
    this.status(dt);
    this.dots(dt);
    if (this.dead) return;
    if (this.warded > 0) this.warded -= dt;
    if (this.has('regen') && !this.burns.k) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * RULES.regen * dt);
    if (this.has('fly')) this.alt = (this.def.alt ?? 120) + Math.sin(this.age * 2.3) * 10;
    if (this.busy) {
      this.spr.anims.timeScale = this.freeze > 0 ? 0 : 0.3 * this.b.speed;
      this.place();
      return;
    }
    this.cd -= dt * this.rate;
    this.aura(dt);
    if (this.hitT > 0 && !this.boss) {
      this.hitT -= dt;
      this.place();
      return;
    }
    if (this.atkT > 0) {
      this.atkT -= dt * this.rate;
      if (!this.acted && this.atkT <= this.dur('attack') * 0.45) {
        this.acted = true;
        this.strike();
      }
      this.spr.anims.timeScale = this.b.speed * this.rate;
      this.place();
      return;
    }
    if (this.boss && this.x < this.b.W - 120) {
      this.bossT -= dt;
      if (this.bossT <= 0) {
        const sk = (this.def as BossDef).skills;
        this.bossT = bossSkill(this.b, this, sk[this.bi++ % sk.length], this.hp < this.maxHp * 0.4);
        this.place();
        return;
      }
    }
    if (this.phase > 0) {
      this.phase -= dt;
      this.place();
      return;
    }
    this.target = this.seek();
    const reach = this.target
      ? this.target.x + this.target.w * 0.4 + this.w * 0.4 + (this.def.range ? this.def.range * 0.8 : 6)
      : this.stop;
    if (this.x > reach) {
      const ch = this.has('charge') && this.x < this.b.W - 200 && this.x > reach + 90 ? 1 + RULES.charge : 1;
      this.x = Math.max(reach, this.x - this.speed * ch * this.rate * dt);
      this.play('walk', Math.max(0.6, (this.speed * ch) / 62) * (this.boss ? 1.3 : 0.9));
    } else if (this.cd <= 0) {
      this.cd = 1 / this.def.rate;
      this.attack();
    } else this.play(this.has('fly') ? 'walk' : 'idle');
    this.place();
  }
  /** Immobilise l'ennemi pendant qu'il incante. */
  hold(t: number, a = 'special') {
    this.phase = t;
    this.play(a, 1, true);
  }
  private seek(): Actor | undefined {
    if (this.has('fly') && !this.def.range) return undefined;
    let best: Actor | undefined;
    for (const a of this.b.allies) {
      if (a.dead || a.x > this.x + 30) continue;
      const gap = this.x - a.x;
      if (gap > Math.max(this.def.range || 130, a.taunt > 0 ? 320 : 0) + this.w) continue;
      if (a.taunt > 0) return a;
      if (!best || a.x > best.x) best = a;
    }
    return best;
  }
  private attack() {
    if (this.has('explode')) {
      this.b.boom(this);
      return;
    }
    this.acted = false;
    this.atkT = this.dur('attack');
    this.play('attack', 1, true);
  }
  private strike() {
    const t = this.target && !this.target.dead ? this.target : undefined;
    const b = this.b;
    if (this.def.projectile) {
      b.foeShot(this, t);
      return;
    }
    b.sfx(
      this.boss
        ? 'hammer'
        : this.w > 90
          ? 'hammer'
          : this.id === 'wolf' || this.id === 'spider' || this.id === 'bat'
            ? 'bite'
            : 'sword2',
      0.5,
    );
    if (t) {
      b.hurtAlly(t, this.dmg, this);
      if (this.has('web') && Math.random() < 0.35) {
        t.slows.add(2.5, RULES.web);
      }
    } else b.hurtCastle(this.dmg, this.x - this.w * 0.4, this.cy + rnd(-20, 30), this.boss);
    if (this.boss) {
      b.fx.play('shock', this.x - this.w * 0.5, this.y + 4, { scale: 0.7 });
      b.fx.burst('dust', this.x - this.w * 0.5, this.y, 8);
      b.fx.shake(0.005, 160);
    }
  }
  private aura(dt: number) {
    if (!this.has('healer') && !this.has('shield')) return;
    this.auraT -= dt;
    if (this.auraT > 0 || this.x > this.b.W - 60) return;
    this.auraT = this.has('healer') ? RULES.healEvery : 5;
    let n = 0;
    for (const e of this.b.enemies)
      if (!e.dead && Math.abs(e.x - this.x) < 300) {
        if (this.has('healer') && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * RULES.heal);
          this.b.fx.play('heal', e.x, e.y + 8, { oy: 0.86, scale: 0.55, depth: 2050 });
          n++;
        } else if (this.has('shield') && e !== this && !e.boss) {
          e.warded = 5.5;
          n++;
        }
      }
    if (n && this.atkT <= 0) this.hold(this.dur('attack') * 0.8, 'attack');
  }
  /** Brûlure et poison : les dégâts s'accumulent et tombent toutes les demi-secondes. */
  private dots(dt: number) {
    for (const [d, q] of [
      [this.fire, this.burns],
      [this.venom, this.venoms],
    ] as const) {
      const now = q.top;
      if (!now) continue;
      d.v += now.k * dt;
      d.by = now.by;
    }
    this.dotAcc += dt;
    if (this.dotAcc < 0.5) return;
    this.dotAcc = 0;
    if (this.fire.v) this.bite(this.fire, 'feu');
    if (!this.dead && this.venom.v) {
      this.bite(this.venom, 'poison');
      if (Math.random() < 0.5) this.b.fx.burst('poison', this.x, this.cy, 2);
    }
  }
  private bite(d: Ache, elem: Element) {
    const v = d.v;
    d.v = 0;
    this.b.hurt(this, v, { elem, dot: true, ...bonusOf(d.by) });
  }
  onHit(big: boolean) {
    this.blink();
    if (!this.boss && !this.elite) this.barOn('hp_red');
    if (big && !this.boss && this.w < 110 && this.freeze <= 0 && this.atkT <= 0) {
      this.hitT = 0.18;
      this.play('hit', 1, true);
      this.vxKnock = Math.max(this.vxKnock, 90);
    }
  }
  die() {
    this.dead = true;
    this.barOff();
    this.status(0);
    const b = this.b;
    this.spr.clearTint();
    if (this.freeze > 0) {
      b.fx.burst('snow', this.x, this.cy, 12);
    }
    this.play('death', 1, true);
    this.spr.anims.timeScale = b.speed * (this.boss ? 0.7 : 1);
    const v = VOICE[this.id] ?? (this.w > 100 ? 'roar' : 'goblin');
    b.sfx(v, this.boss ? 1 : 0.35);
    const s = b.scene;
    const d = (this.dur('death') * 1000) / b.speed;
    if (this.alt > 0)
      s.tweens.add({ targets: this, alt: 0, duration: d * 0.7, ease: 'Quad.easeIn', onUpdate: () => !this.gone && this.place() });
    s.time.delayedCall(d * (this.boss ? 1.4 : 0.9), () => {
      if (this.gone) return;
      b.fx.burst('dust', this.x, this.y - 10, this.boss ? 24 : 5);
    });
    s.tweens.add({
      targets: [this.spr, this.shadow],
      alpha: 0,
      delay: d + 420 / b.speed,
      duration: 380 / b.speed,
      onComplete: () => {
        this.destroy();
      },
    });
  }
}
