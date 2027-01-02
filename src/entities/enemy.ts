import { LANE_BOTTOM, LANE_TOP, WALL_X } from '../config/layout';
import { BOSS, ELITE, RULES, TAUNT_REACH } from '../config/balance';
import type { BossDef, Element, EnemyDef, Trait } from '../data/types';
import { CHARM, SAND, SHRINK, SLEEP, bonusOf } from '../systems/spells';
import { rnd } from '../utils/format';
import { Timed } from '../utils/timed';
import type { HeroStats } from '../systems/stats';
import type { Battle } from '../combat/battle';
import { foeAt } from '../systems/waves';
import { bossSkill } from '../combat/bossSkills';
import { Actor } from './actor';

const VOICE: Record<string, string> = {
  goblin: 'goblin',
  gob_archer: 'goblin',
  gob_bomber: 'goblin',
  skeleton: 'skeleton',
  skel_archer: 'skeleton',
  slime: 'splat',
  rat: 'goblin',
  sporeux: 'splat',
  harpie: 'goblin',
  gnoll: 'goblin',
  momie: 'skeleton',
  feufollet: 'splat',
  vampire: 'skeleton',
  dragon_os: 'skeleton',
};
/** Créatures qui mordent : leurs coups n'ont pas le bruit d'une arme. */
const BITES = new Set(['wolf', 'spider', 'bat', 'rat', 'sporeux', 'harpie', 'sanglier', 'hydre', 'mimique', 'vampire', 'manticore']);

/** dégâts en attente, et leur auteur */
type Ache = { v: number; by?: HeroStats };

export class Enemy extends Actor {
  cd = 0;
  /** force d'un coup, avant ce que les sorts et les tambours y changent */
  force: number;
  gold: number;
  speed: number;
  boss: boolean;
  stop: number;
  target?: Actor;
  private acted = false;
  private atkT = 0;
  private bossT = BOSS.first;
  private bi = 0;
  private auraT = 0;
  private hitT = 0;
  reward = true;
  private phase = 0;
  private age = Math.random() * 9;
  private fire: Ache = { v: 0 };
  private venom: Ache = { v: 0 };
  // états posés par un sort ou par un voisin, en secondes restantes
  sleep = 0;
  fear = 0;
  small = 0;
  blind = 0;
  /** porté par un tambour : il avance et frappe plus fort */
  hurry = 0;
  /** marque du scorpion ; `k` = part de dégâts subis en plus */
  readonly mark = new Timed();
  /** envoûté : il frappe les siens */
  charm?: { t: number; dmg: number; by: HeroStats };
  private charmT = 0;
  /** secondes avant que la barrière d'un gardien ne revienne */
  private barrier = 0;
  /** mort-vivant à terre, qui va se relever ; `risen` : il l'a déjà fait */
  rising = 0;
  risen = false;
  /** taille d'origine, et part qu'il en garde */
  private full: { scale: number; w: number; h: number };
  private size = 1;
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
    const v = foeAt(def, wave, elite);
    this.scale = def.scale * 0.98 * (elite ? ELITE.size : 1) * (k < 1 ? 0.68 : 1);
    this.maxHp = this.hp = v.hp * k;
    this.force = v.dmg * Math.sqrt(k);
    this.gold = v.gold * k;
    this.speed = def.speed * rnd(0.92, 1.08);
    this.w = def.w * this.scale;
    this.h = def.h * this.scale;
    this.full = { scale: this.scale, w: this.w, h: this.h };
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
  get busy() {
    return this.freeze > 0 || this.stun > 0 || this.sleep > 0;
  }
  /** ce que la rage et les tambours ajoutent à sa vitesse et à sa force */
  get fury() {
    return (this.has('enrage') && this.hp < this.maxHp * RULES.rageAt ? RULES.rage : 0) + (this.hurry > 0 ? RULES.drum : 0);
  }
  get dmg() {
    return this.force * (1 + this.fury) * (this.small > 0 ? 1 - SHRINK.dmg : 1);
  }
  /** part des dégâts qu'il subit, selon les sorts qui l'affaiblissent */
  get wounds() {
    return (1 + this.mark.k) * (this.small > 0 ? 1 + SHRINK.wound : 1) * (this.sleep > 0 ? 1 + SLEEP.wound : 1);
  }
  /** La barrière arrête un coup entier, puis met quelques secondes à revenir. */
  blocks() {
    if (!this.has('warding') || this.barrier > 0) return false;
    this.barrier = RULES.barrier;
    return true;
  }
  /** Un mort-vivant tombe une première fois, puis se relève. */
  rise() {
    this.risen = true;
    this.rising = RULES.riseTime;
    this.hp = this.maxHp * RULES.rise;
    this.freeze = this.stun = this.sleep = this.fear = this.atkT = this.phase = 0;
    this.charm = undefined;
    this.fire.v = this.venom.v = 0;
    this.burns.clear();
    this.venoms.clear();
    this.play('death', 1, true);
  }
  /** Écoule les états, choisit la teinte du plus marquant et ajuste la taille. */
  private moods(dt: number) {
    for (const k of ['sleep', 'fear', 'small', 'blind', 'hurry', 'barrier'] as const) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    this.mark.tick(dt);
    this.mood = this.charm
      ? 0xffb0e4
      : this.sleep > 0
        ? 0xcdb4ff
        : this.mark.k
          ? 0xffcf8a
          : this.fear > 0
            ? 0xb4f0e4
            : this.small > 0
              ? 0xd8ffb0
              : this.blind > 0
                ? 0xf0dca8
                : this.fury > 0
                  ? 0xffa898
                  : 0;
    const to = this.small > 0 ? SHRINK.size : 1;
    if (this.size !== to) {
      this.size = Math.abs(to - this.size) < 0.01 ? to : this.size + (to - this.size) * Math.min(1, dt * 9);
      this.scale = this.full.scale * this.size;
      this.w = this.full.w * this.size;
      this.h = this.full.h * this.size;
    }
  }
  /** Tourne le dos au château : il fuit, ou se bat contre les siens. */
  private turn(back: boolean) {
    this.spr.setData('flip', back);
  }
  /** Envoûté : il marche vers le plus proche des siens et le frappe. */
  private rebel(c: { t: number; dmg: number; by: HeroStats }, dt: number) {
    c.t -= dt;
    if (c.t <= 0) {
      this.charm = undefined;
      this.turn(false);
      return;
    }
    let foe: Enemy | undefined;
    for (const e of this.b.enemies)
      if (e !== this && !e.dead && !e.charm && e.x < this.b.W && (!foe || Math.abs(e.x - this.x) < Math.abs(foe.x - this.x))) foe = e;
    this.charmT -= dt * this.rate;
    if (!foe) {
      this.play('idle');
      return;
    }
    const d = foe.x - this.x;
    this.turn(d > 0);
    if (Math.abs(d) > (this.w + foe.w) * 0.42 + 20) {
      this.x += Math.sign(d) * Math.max(90, this.speed * 1.5) * this.rate * dt;
      this.play('walk', 1.4);
    } else if (this.charmT <= 0) {
      this.charmT = CHARM.every;
      this.play('attack', 1.3, true);
      this.b.fx.play('hit', (this.x + foe.x) / 2, foe.cy, { scale: 0.5 });
      this.b.sfx('sword2', 0.35);
      this.b.hurt(foe, c.dmg, { elem: c.by.def.element, big: true, ...bonusOf(c.by) });
    }
  }

  update(dt: number) {
    if (this.dead) return;
    this.age += dt;
    this.moods(dt);
    this.status(dt);
    if (this.rising > 0) {
      this.rising -= dt;
      if (this.rising <= 0) {
        this.b.fx.play('shadowburst', this.x, this.cy, { scale: 0.7 });
        this.b.fx.burst('bone', this.x, this.cy, 10);
        this.play('walk', 1, true);
      }
      this.place();
      return;
    }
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
    if (this.charm) {
      this.rebel(this.charm, dt);
      this.place();
      return;
    }
    this.turn(this.fear > 0);
    if (this.fear > 0) {
      this.atkT = this.phase = 0;
      this.x = Math.min(this.b.W + 60, this.x + Math.max(80, this.speed * 1.3) * this.rate * dt);
      this.play('walk', 1.5);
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
        this.bossT = bossSkill(this.b, this, sk[this.bi++ % sk.length], this.hp < this.maxHp * BOSS.rage);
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
      const v = this.speed * ch * (1 + this.fury);
      this.x = Math.max(reach, this.x - v * this.rate * dt);
      this.play('walk', Math.max(0.6, v / 62) * (this.boss ? 1.3 : 0.9));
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
      if (gap > Math.max(this.def.range || 130, a.taunt > 0 ? TAUNT_REACH : 0) + this.w) continue;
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
    if (this.blind > 0 && Math.random() < SAND.miss) {
      b.fx.number(this.x, this.top, 'Raté', 'mana');
      return;
    }
    if (this.def.projectile) {
      b.foeShot(this, t);
      return;
    }
    b.sfx(
      this.boss
        ? 'hammer'
        : this.w > 90
          ? 'hammer'
          : BITES.has(this.id)
            ? 'bite'
            : 'sword2',
      0.5,
    );
    if (t) {
      b.hurtAlly(t, this.dmg, this);
      if (this.has('web') && Math.random() < RULES.webChance) {
        t.slows.add(RULES.webTime, RULES.web);
      }
    } else
      b.hurtCastle(
        this.dmg * (this.has('siege') ? RULES.siege : 1),
        this.x - this.w * 0.4,
        this.cy + rnd(-20, 30),
        this.boss || this.has('siege'),
        this,
      );
    this.landed(t);
    if (this.boss) {
      b.fx.play('shock', this.x - this.w * 0.5, this.y + 4, { scale: 0.7 });
      b.fx.burst('dust', this.x - this.w * 0.5, this.y, 8);
      b.fx.shake(0.005, 160);
    }
  }
  /** Ce qu'un coup qui porte lui rend, ou fait perdre. */
  landed(t?: Actor) {
    if (this.dead) return;
    if (this.has('leech') && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * RULES.leech);
      this.b.fx.burst('blood', this.x, this.cy, 5);
    }
    if (this.has('manaBurn') && this.b.mana > 0) {
      this.b.mana = Math.max(0, this.b.mana - RULES.manaBurn);
      this.b.fx.burst('arcane', t ? t.x : WALL_X - 40, t ? t.cy : this.cy, 6);
    }
    if (this.has('chill') && t) {
      t.slows.add(RULES.chillTime, RULES.chill);
      this.b.fx.burst('snow', t.x, t.cy, 6);
    }
  }
  private aura(dt: number) {
    const drum = this.has('drummer');
    if (!this.has('healer') && !this.has('shield') && !drum) return;
    this.auraT -= dt;
    if (this.auraT > 0 || this.x > this.b.W - 60) return;
    this.auraT = this.has('healer') ? RULES.healEvery : drum ? RULES.drumEvery : RULES.wardEvery;
    let n = 0;
    for (const e of this.b.enemies)
      if (!e.dead && Math.abs(e.x - this.x) < RULES.aura) {
        if (this.has('healer') && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * RULES.heal);
          this.b.fx.play('heal', e.x, e.y + 8, { oy: 0.86, scale: 0.55, depth: 2050 });
          n++;
        } else if (this.has('shield') && e !== this && !e.boss) {
          e.warded = RULES.wardTime;
          n++;
        } else if (drum && e !== this && !e.boss) {
          e.hurry = RULES.drumTime;
          n++;
        }
      }
    if (n && drum) {
      this.b.fx.play('shock', this.x, this.y + 4, { scale: 0.6, tint: 0xffa070, depth: 1050 });
      this.b.sfx('hammer', 0.3, 0.7);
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
