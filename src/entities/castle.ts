import Phaser from 'phaser';
import { CASTLE_X, GROUND_Y, UNIT, WALL_X } from '../config/layout';
import type { Fx } from '../effects/fx';
import { rnd } from '../utils/format';

interface CastleJson {
  k: number;
  w: number;
  h: number;
  ground: [number, number];
  slots: [number, number][];
  deck: [number, number];
  deckHalf: number;
  flags: [number, number][];
  torches: [number, number][];
}
const P = Phaser.Math;

/** Château : image peinte, rambardes au premier plan, drapeaux, torches, lézardes progressives et effondrement. */
export class CastleView {
  tier = -1;
  slots: { x: number; y: number }[] = [];
  deck = { x: 0, y: 0 };
  deckHalf = 100;
  top = 200;
  k = 1;
  private o: Phaser.GameObjects.GameObject[] = [];
  private main!: Phaser.GameObjects.Image;
  private front!: Phaser.GameObjects.Image;
  private dmgA!: Phaser.GameObjects.Image;
  private dmgF!: Phaser.GameObjects.Image;
  private bub?: Phaser.GameObjects.Image;
  private smokeT = 0;
  private hurtK = 0;
  private bal?: Phaser.GameObjects.Image;
  private can?: Phaser.GameObjects.Image;
  private fxRef: Fx;
  constructor(
    private s: Phaser.Scene,
    fx: Fx,
  ) {
    this.fxRef = fx;
  }
  build(t: number) {
    this.o.forEach((q) => q.destroy());
    this.o = [];
    this.tier = t;
    this.bub = undefined;
    const s = this.s;
    const j = (s.cache.json.get('castle') as CastleJson[])[t];
    const tex = s.textures.get('castle' + t).getSourceImage() as HTMLImageElement;
    const r = j.w / tex.width;
    const k = UNIT / j.k;
    this.k = k;
    const X = (px: number) => CASTLE_X + (px - j.ground[0]) * k,
      Y = (py: number) => GROUND_Y + 14 + (py - j.ground[1]) * k;
    const put = (key: string, d: number) => {
      const i = s.add
        .image(X(0), Y(0), key)
        .setOrigin(0)
        .setScale(k * r)
        .setDepth(d);
      this.o.push(i);
      return i;
    };
    const sh = s.add
      .image(CASTLE_X + 10, GROUND_Y + 22, 'pt', 'shadow')
      .setDisplaySize(700, 90)
      .setDepth(19);
    this.o.push(sh);
    this.main = put('castle' + t, 20);
    this.dmgA = put(`castle${t}d`, 20.2).setAlpha(0);
    this.front = put(`castle${t}f`, 25);
    this.dmgF = put(`castle${t}df`, 25.1).setAlpha(0);
    this.slots = j.slots.map(([x, y]) => ({ x: X(x), y: Y(y) }));
    this.deck = { x: X(j.deck[0]), y: Y(j.deck[1]) };
    this.deckHalf = j.deckHalf * k;
    this.top = Y(Math.min(...j.flags.map((f) => f[1])));
    for (const [x, y] of j.flags) {
      const px = X(x),
        py = Math.max(Y(y) + 10, 126), // sur les plus hauts paliers, la hampe part de derrière le toit
        pole = s.add.image(px, py, 'icons', 'd_pole').setOrigin(0.5, 0.97).setScale(0.74).setDepth(19.8);
      const f = s.add
        .sprite(px + 2, py - 96, 'fx:flag' + t)
        .setOrigin(0.04, 0.16)
        .setScale(0.66)
        .setDepth(19.9);
      f.play('fx:flag' + t);
      f.anims.setProgress(Math.random());
      this.o.push(pole, f);
    }
    for (const [x, y] of j.torches) {
      const tx = X(x),
        ty = Y(y) + 6,
        h = s.add
          .image(tx, ty - 4, 'icons', 'd_torch')
          .setOrigin(0.5, 0.12)
          .setScale(0.36)
          .setDepth(25.3);
      const g = s.add
        .image(tx, ty - 20, 'pt', 'glow')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xff9a3a)
        .setScale(2.6)
        .setAlpha(0.5)
        .setDepth(25.4);
      s.tweens.add({ targets: g, alpha: 0.32, scale: 2.2, duration: rnd(260, 420), yoyo: true, repeat: -1 });
      const f = s.add
        .sprite(tx, ty + 2, 'fx:flame')
        .setOrigin(0.5, 0.95)
        .setScale(0.26)
        .setDepth(25.5);
      f.play('fx:flame');
      f.anims.setProgress(Math.random());
      this.o.push(h, g, f);
    }
    return this;
  }
  /** Machines de guerre posées au pied des murs. */
  defenses(b: number, c: number) {
    const s = this.s;
    if (b && !this.bal?.active) {
      this.bal = s.add.image(WALL_X - 72, GROUND_Y - 32, 'icons', 'up_ballista').setDepth(26);
      this.bal.setScale(104 / this.bal.width);
      this.o.push(this.bal);
    }
    if (c && !this.can?.active) {
      this.can = s.add.image(WALL_X - 6, GROUND_Y + 6, 'icons', 'up_cannon').setDepth(27);
      this.can.setScale(104 / this.can.width);
      this.o.push(this.can);
    }
  }
  fire(k: 'ballista' | 'cannon') {
    const m = k === 'ballista' ? this.bal : this.can;
    if (!m?.active) return { x: WALL_X, y: GROUND_Y - 60 };
    const x0 = m.getData('x0') ?? m.x;
    m.setData('x0', x0);
    this.s.tweens.killTweensOf(m);
    m.x = x0;
    this.s.tweens.add({ targets: m, x: x0 - 16, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
    return { x: x0 + 42, y: m.y - 32 };
  }
  damage(hp: number) {
    const d = P.Clamp((0.72 - hp) / 0.5, 0, 1);
    const n = this.dmgA.alpha + (d - this.dmgA.alpha) * 0.06;
    this.dmgA.setAlpha(n);
    this.dmgF.setAlpha(n);
    if (hp < 0.45 && hp > 0) {
      this.smokeT -= 0.016;
      if (this.smokeT <= 0) {
        this.smokeT = 0.25 + hp;
        this.fxRef.play('smoke', CASTLE_X + rnd(-150, 190), rnd(this.top + 240, GROUND_Y - 120), {
          scale: rnd(0.5, 1),
          depth: 26,
          alpha: 0.7,
        });
      }
    }
  }
  repair() {
    this.dmgA.setAlpha(0);
    this.dmgF.setAlpha(0);
    [this.main, this.front, this.dmgA, this.dmgF].forEach((i) => {
      i.setVisible(true);
      i.y = this.main.y;
    });
  }
  shock(big: boolean) {
    if (this.hurtK > 0) return;
    this.hurtK = 1;
    const t = [this.main, this.front, this.dmgA, this.dmgF];
    t.forEach((i) => i.setTint(0xffb0a0));
    this.s.tweens.add({
      targets: t,
      x: `-=${big ? 7 : 3}`,
      duration: 45,
      yoyo: true,
      onComplete: () => {
        t.forEach((i) => i.clearTint());
        this.hurtK = 0;
      },
    });
  }
  /** Bouclier magique : v = 0..1. */
  dome(v: number, hit = false) {
    if (v <= 0) {
      if (this.bub) {
        const b = this.bub;
        this.bub = undefined;
        this.s.tweens.add({ targets: b, alpha: 0, scale: b.scale * 1.08, duration: 250, onComplete: () => b.destroy() });
      }
      return;
    }
    if (!this.bub) {
      this.bub = this.s.add
        .image(CASTLE_X, GROUND_Y + 30, 'fx:dome', 'dome_0')
        .setOrigin(0.5, 1)
        .setDepth(28)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.bub.setDisplaySize(720, 860).setAlpha(0);
      this.s.tweens.add({ targets: this.bub, alpha: 0.85, duration: 300 });
    } else this.bub.setAlpha(hit ? 1 : Math.max(0.35, 0.4 + 0.5 * v));
  }
  collapse(fx: Fx) {
    this.dmgA.setAlpha(1);
    this.dmgF.setAlpha(1);
    for (let i = 0; i < 12; i++)
      this.s.time.delayedCall(i * 110, () => {
        const x = CASTLE_X + rnd(-210, 230),
          y = rnd(this.top + 120, GROUND_Y - 20);
        fx.play(i % 3 ? 'smoke' : 'explosion', x, y, { scale: rnd(0.8, 1.6), depth: 29 });
        fx.burst('stone', x, y, 10);
      });
  }
}
