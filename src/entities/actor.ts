import Phaser from 'phaser';
import { DEPTH } from '../config/layout';
import { unitAnims, UnitMeta } from '../core/assets';
import type { Battle } from '../combat/battle';
import type { HeroStats } from '../systems/stats';
import { Timed } from '../utils/timed';

/** Base commune : sprite animé, ombre, vie, altérations d'état, barre de vie. */
export class Actor {
  spr: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  meta: UnitMeta;
  hp = 1;
  maxHp = 1;
  dead = false;
  w = 60;
  h = 120;
  alt = 0;
  scale = 1;
  anim = '';
  animLock = 0;
  /** ralentissements en cours ; `k` = part de vitesse perdue */
  readonly slows = new Timed();
  freeze = 0;
  stun = 0;
  /** brûlures et poisons en cours ; `k` = dégâts par seconde, `by` = le héros, dont les bonus comptent */
  readonly burns = new Timed<HeroStats>();
  readonly venoms = new Timed<HeroStats>();
  /** protégé par un cultiste : il encaisse mieux et vire au mauve */
  warded = 0;
  /** teinte d'un état posé par un sort (sommeil, peur, marque…) ; 0 : aucune */
  mood = 0;
  flashT = 0;
  flashGap = 0;
  /** Les grandes créatures rougissent au lieu de blanchir : un boss criblé de flèches reste lisible. */
  softFlash = false;
  baseTint = 0xffffff;
  gone = false;
  vxKnock = 0;
  /** secondes pendant lesquelles les ennemis proches s'en prennent à lui en priorité */
  taunt = 0;
  private bar?: [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  private tintNow = -1;
  private fxBurn?: Phaser.GameObjects.Sprite;
  dotAcc = 0;
  showBar = true;
  constructor(
    public b: Battle,
    public id: string,
    public x: number,
    public y: number,
  ) {
    const s = b.scene;
    this.meta = unitAnims(s, id);
    this.shadow = s.add.image(x, y, 'pt', 'shadow');
    this.spr = s.add.sprite(x, y, 'u:' + id, 'idle_0').setOrigin(this.meta.anchor.x, this.meta.anchor.y);
  }
  get cx() {
    return this.x;
  }
  get cy() {
    return this.y - this.alt - this.h * 0.5;
  }
  get top() {
    return this.y - this.alt - this.h;
  }
  get busy() {
    return this.freeze > 0 || this.stun > 0;
  }
  get rate() {
    return this.freeze > 0 ? 0 : 1 - this.slows.k;
  }

  play(a: string, rate = 1, force = false) {
    if (!this.meta.anims[a]) a = 'idle';
    if (this.anim === a && !force) {
      this.spr.anims.timeScale = rate * this.b.speed * this.rate;
      return;
    }
    this.anim = a;
    this.spr.play(`${this.id}:${a}`, !force);
    this.spr.anims.timeScale = rate * this.b.speed * this.rate;
  }
  dur(a: string) {
    const d = this.meta.anims[a];
    return d ? d.frames / d.fps : 0.5;
  }
  place() {
    const d = DEPTH.units + (this.y - 780);
    this.spr
      .setPosition(this.x, this.y - this.alt)
      .setDepth(d)
      .setScale(this.scale * (this.spr.getData('flip') ? -1 : 1), this.scale);
    this.shadow
      .setPosition(this.x, this.y + 2)
      .setDepth(DEPTH.units - 2)
      .setDisplaySize(Math.max(46, this.w * 1.15) * (1 - Math.min(0.5, this.alt / 600)), 22 + this.w * 0.07)
      .setAlpha(this.alt > 20 ? 0.55 : 1);
    if (this.bar) {
      const y = this.top - 16,
        w = Phaser.Math.Clamp(this.w * 0.9, 56, 130);
      this.bar[0]
        .setPosition(this.x, y)
        .setDisplaySize(w, 15)
        .setDepth(d + 0.5);
      this.bar[1]
        .setPosition(this.x - w / 2 + 4, y)
        .setDisplaySize(Math.max(0.01, (w - 8) * Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1)), 7)
        .setDepth(d + 0.6);
    }
    if (this.fxBurn) this.fxBurn.setPosition(this.x, this.y - this.alt + 4).setDepth(d + 0.3);
  }
  /** Éclair d'impact, espacé pour éviter un clignotement continu. */
  blink(t = 0.07) {
    if (this.flashGap > 0) return;
    this.flashT = t;
    this.flashGap = 0.26;
  }
  private tint() {
    const c =
      this.flashT > 0
        ? this.softFlash
          ? 0xff9c8c
          : -2
        : this.freeze > 0
          ? 0x8fd8ff
          : this.venoms.k > 0
            ? 0xb8f08a
            : this.slows.k > 0
              ? 0xc0e4ff
              : this.mood
                ? this.mood
                : this.warded > 0
                  ? 0xd9b8ff
                  : this.baseTint;
    if (c === this.tintNow) return;
    this.tintNow = c;
    if (c === -2) this.spr.setTintFill(0xffffff);
    else if (c === 0xffffff) this.spr.clearTint();
    else this.spr.setTint(c);
  }
  status(dt: number) {
    if (this.flashT > 0) this.flashT -= dt;
    if (this.flashGap > 0) this.flashGap -= dt;
    for (const k of ['freeze', 'stun'] as const) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    this.slows.tick(dt);
    this.burns.tick(dt);
    this.venoms.tick(dt);
    this.tint();
    const wantFire = this.burns.k > 0 && !this.dead;
    if (wantFire && !this.fxBurn)
      this.fxBurn = this.b.fx.play('flame', this.x, this.y, { oy: 0.96, scale: Math.min(1.5, this.h / 190), alpha: 0.85 });
    if (!wantFire && this.fxBurn) {
      this.b.fx.free(this.fxBurn);
      this.fxBurn = undefined;
    }
    if (this.vxKnock) {
      this.x += this.vxKnock * dt;
      this.vxKnock *= Math.max(0, 1 - dt * 7);
      if (Math.abs(this.vxKnock) < 6) this.vxKnock = 0;
    }
  }
  barOn(fill: string) {
    if (this.bar || !this.showBar) return;
    const s = this.b.scene;
    this.bar = [s.add.image(0, 0, 'ui', 'hp_back'), s.add.image(0, 0, 'ui', fill).setOrigin(0, 0.5)];
  }
  barOff() {
    this.bar?.forEach((i) => i.destroy());
    this.bar = undefined;
  }
  destroy() {
    if (this.gone) return;
    this.gone = true;
    this.barOff();
    if (this.fxBurn) this.b.fx.free(this.fxBurn);
    this.spr.destroy();
    this.shadow.destroy();
  }
}
