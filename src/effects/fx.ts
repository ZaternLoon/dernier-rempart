import Phaser from 'phaser';
import { DEPTH } from '../config/layout';
import { S } from '../systems/save';
import { num } from '../utils/format';

export interface FxOpt {
  scale?: number;
  sx?: number;
  sy?: number;
  depth?: number;
  tint?: number;
  angle?: number;
  flip?: boolean;
  alpha?: number;
  add?: boolean;
  oy?: number;
  ox?: number;
  life?: number;
  rate?: number;
}
interface Em {
  e: Phaser.GameObjects.Particles.ParticleEmitter;
}

/** Envol d'un chiffre, en millisecondes : il grossit, monte, puis s'efface. */
const NUM = { grow: 130, rise: 760, fade: 430 };
/** Sans les effets complets, au-delà de tant de chiffres à l'écran, les dégâts ordinaires ne s'affichent plus. */
const FEW = 24;

/** Flipbooks, particules, chiffres de dégâts et secousses : tout est recyclé (pools) pour tenir 60 i/s. */
export class Fx {
  private pool: Phaser.GameObjects.Sprite[] = [];
  private nums: Phaser.GameObjects.BitmapText[] = [];
  private flying: { t: Phaser.GameObjects.BitmapText; age: number; y: number; up: number; from: number }[] = [];
  private em = new Map<string, Em>();
  private live = 0;
  speed = 1;
  constructor(private s: Phaser.Scene) {}
  /** effets réduits, à la demande du joueur */
  get lite() {
    return S().settings.quality === 'legere';
  }

  play(k: string, x: number, y: number, o: FxOpt = {}): Phaser.GameObjects.Sprite {
    const a = 'fx:' + k;
    const p = this.pool.pop() ?? this.s.add.sprite(0, 0, a);
    p.setActive(true)
      .setVisible(true)
      .setPosition(x, y)
      .setTexture(a)
      .setScale(o.sx ?? o.scale ?? 1, o.sy ?? o.scale ?? 1)
      .setDepth(o.depth ?? DEPTH.fx)
      .setAngle(o.angle ?? 0)
      .setFlipX(!!o.flip)
      .setAlpha(o.alpha ?? 1)
      .setOrigin(o.ox ?? 0.5, o.oy ?? 0.5)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (o.tint !== undefined) p.setTint(o.tint);
    else p.clearTint();
    p.play(a);
    p.anims.timeScale = this.speed * (o.rate ?? 1);
    this.live++;
    // `life` : durée d'affichage d'une boucle ou d'une image fixe ; sinon l'effet s'efface à la fin de son animation
    if (!o.life) p.once('animationcomplete', () => this.free(p));
    else
      this.s.tweens.add({
        targets: p,
        alpha: 0,
        delay: (o.life * 1000) / this.speed,
        duration: 260,
        onComplete: () => this.free(p),
      });
    return p;
  }
  free(p: Phaser.GameObjects.Sprite) {
    if (!p.active) return;
    p.removeAllListeners('animationcomplete');
    this.s.tweens.killTweensOf(p);
    p.stop();
    p.setActive(false).setVisible(false);
    this.live--;
    this.pool.push(p);
  }

  private emitter(
    k: string,
    cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
    frame: string | string[],
    depth: number,
  ) {
    const e = this.em.get(k);
    if (e) return e.e;
    const n = this.s.add.particles(0, 0, 'pt', { frame, emitting: false, ...cfg }).setDepth(depth);
    this.em.set(k, { e: n });
    return n;
  }
  /** Gerbe de particules peintes. */
  burst(
    kind:
      | 'spark'
      | 'ember'
      | 'leaf'
      | 'petal'
      | 'snow'
      | 'stone'
      | 'wood'
      | 'bone'
      | 'gold'
      | 'arcane'
      | 'holy'
      | 'shadow'
      | 'poison'
      | 'dust'
      | 'feather'
      | 'elec'
      | 'blood',
    x: number,
    y: number,
    n = 8,
  ) {
    if (this.lite) n = Math.ceil(n * 0.3);
    const D = DEPTH.fx + 5;
    const add = Phaser.BlendModes.ADD;
    let e: Phaser.GameObjects.Particles.ParticleEmitter;
    const k = 'b:' + kind;
    switch (kind) {
      case 'spark':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 420 },
            angle: { min: 200, max: 340 },
            gravityY: 900,
            lifespan: { min: 220, max: 460 },
            scale: { start: 0.5, end: 0 },
            blendMode: add,
            tint: [0xffffff, 0xffe08a, 0xffb04a],
          },
          'spark',
          D,
        );
        break;
      case 'ember':
        e = this.emitter(
          k,
          {
            speed: { min: 60, max: 340 },
            gravityY: -120,
            lifespan: { min: 350, max: 900 },
            scale: { start: 0.42, end: 0 },
            blendMode: add,
          },
          'ember',
          D,
        );
        break;
      case 'leaf':
        e = this.emitter(
          k,
          {
            speed: { min: 80, max: 260 },
            gravityY: 240,
            lifespan: { min: 500, max: 1000 },
            scale: { start: 0.46, end: 0.1 },
            rotate: { min: 0, max: 360 },
          },
          'leaf_green',
          D,
        );
        break;
      case 'petal':
        e = this.emitter(
          k,
          {
            speed: { min: 80, max: 260 },
            gravityY: 160,
            lifespan: { min: 600, max: 1100 },
            scale: { start: 0.42, end: 0.1 },
            rotate: { min: 0, max: 360 },
          },
          'petal',
          D,
        );
        break;
      case 'feather':
        e = this.emitter(
          k,
          {
            speed: { min: 60, max: 240 },
            gravityY: 120,
            lifespan: { min: 700, max: 1300 },
            scale: { start: 0.5, end: 0.2 },
            alpha: { start: 1, end: 0 },
            rotate: { min: 0, max: 360 },
          },
          'feather',
          D,
        );
        break;
      case 'snow':
        e = this.emitter(
          k,
          {
            speed: { min: 60, max: 260 },
            gravityY: 150,
            lifespan: { min: 400, max: 900 },
            scale: { start: 0.42, end: 0 },
            rotate: { min: 0, max: 360 },
          },
          ['snow', 'shard'],
          D,
        );
        break;
      case 'stone':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 460 },
            angle: { min: 200, max: 340 },
            gravityY: 1300,
            lifespan: { min: 450, max: 900 },
            scale: { start: 0.5, end: 0.25 },
            rotate: { start: 0, end: 540 },
          },
          'stone',
          D,
        );
        break;
      case 'wood':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 420 },
            angle: { min: 200, max: 340 },
            gravityY: 1300,
            lifespan: { min: 450, max: 900 },
            scale: { start: 0.42, end: 0.2 },
            rotate: { start: 0, end: 540 },
          },
          'wood',
          D,
        );
        break;
      case 'bone':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 380 },
            angle: { min: 210, max: 330 },
            gravityY: 1200,
            lifespan: { min: 450, max: 900 },
            scale: { start: 0.5, end: 0.3 },
            rotate: { start: 0, end: 540 },
          },
          'bone',
          D,
        );
        break;
      case 'arcane':
        e = this.emitter(
          k,
          {
            speed: { min: 50, max: 300 },
            lifespan: { min: 350, max: 800 },
            scale: { start: 0.5, end: 0 },
            blendMode: add,
            tint: [0xd98aff, 0xff9ae8, 0xffffff],
          },
          'spark',
          D,
        );
        break;
      case 'holy':
        e = this.emitter(
          k,
          {
            speed: { min: 40, max: 220 },
            gravityY: -160,
            lifespan: { min: 450, max: 1000 },
            scale: { start: 0.5, end: 0 },
            blendMode: add,
            tint: [0xfff0b0, 0xffd75e, 0xffffff],
          },
          'spark',
          D,
        );
        break;
      case 'shadow':
        e = this.emitter(
          k,
          {
            speed: { min: 40, max: 200 },
            gravityY: -90,
            lifespan: { min: 400, max: 900 },
            scale: { start: 0.35, end: 0.85 },
            alpha: { start: 1, end: 0 },
            rotate: { start: 0, end: 260 },
            tint: [0xa05af0, 0x6a3ac0, 0x9dff9a],
          },
          'wisp',
          D,
        );
        break;
      case 'poison':
        e = this.emitter(
          k,
          {
            speed: { min: 40, max: 180 },
            gravityY: -70,
            lifespan: { min: 400, max: 900 },
            scale: { start: 0.18, end: 0.5 },
            alpha: { start: 1, end: 0 },
            tint: [0xb4ff4a, 0x7fd02a],
          },
          'bubble',
          D,
        );
        break;
      case 'elec':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 420 },
            lifespan: { min: 150, max: 380 },
            scale: { start: 0.55, end: 0 },
            blendMode: add,
            tint: [0x9fd0ff, 0xffffff, 0xffe14a],
          },
          'spark',
          D,
        );
        break;
      case 'gold':
        e = this.emitter(
          k,
          {
            speed: { min: 120, max: 320 },
            angle: { min: 230, max: 310 },
            gravityY: 900,
            lifespan: { min: 400, max: 700 },
            scale: { start: 0.36, end: 0.1 },
            tint: [0xffd75e, 0xfff0a8],
          },
          'spark',
          D,
        );
        break;
      case 'blood':
        e = this.emitter(
          k,
          {
            speed: { min: 80, max: 280 },
            angle: { min: 200, max: 340 },
            gravityY: 900,
            lifespan: { min: 220, max: 420 },
            scale: { start: 0.3, end: 0.08 },
            rotate: { min: -40, max: 40 },
            tint: [0xe04048, 0xb02030],
          },
          'drop',
          D,
        );
        break;
      default:
        e = this.emitter(
          k,
          {
            speed: { min: 20, max: 110 },
            angle: { min: 180, max: 360 },
            gravityY: -30,
            lifespan: { min: 350, max: 750 },
            scale: { start: 0.35, end: 0.9 },
            alpha: { start: 0.75, end: 0 },
            rotate: { min: 0, max: 360 },
          },
          'puff',
          DEPTH.units - 1,
        );
    }
    e.emitParticleAt(x, y, n);
  }

  number(x: number, y: number, v: number | string, kind: 'dmg' | 'crit' | 'heal' | 'gold' | 'hurt' | 'mana' | 'weak' = 'dmg') {
    if (!S().settings.numbers && kind !== 'gold') return;
    if (this.nums.length === 0 && this.live > 90) return;
    if (kind === 'dmg' && this.flying.length >= FEW && this.lite) return;
    const t = this.nums.pop() ?? this.s.add.bitmapText(0, 0, 'num', '', 40).setDepth(DEPTH.numbers).setOrigin(0.5);
    const C = { dmg: 0xffffff, crit: 0xffc43a, heal: 0x8dff7a, gold: 0xffd75e, hurt: 0xff7a6a, mana: 0x7ab8ff, weak: 0xff9a4a }[
      kind
    ];
    const big = kind === 'crit';
    t.setActive(true)
      .setVisible(true)
      .setText(
        (typeof v === 'number' && (kind === 'heal' || kind === 'gold' || kind === 'mana') ? '+' : '') +
          (typeof v === 'number' ? num(v) : v) +
          (big ? '!' : ''),
      )
      .setTint(C)
      .setFontSize(big ? 46 : kind === 'gold' ? 30 : 32)
      .setPosition(x + (Math.random() - 0.5) * 34, y)
      .setAlpha(1)
      .setScale(big ? 0.4 : 0.7);
    this.flying.push({ t, age: 0, y, up: big ? 92 : 64, from: t.scale });
  }
  /** Fait avancer tous les chiffres d'un même geste : une grosse mêlée en affiche deux cents, et une animation du moteur pour chacun pèserait lourd. */
  update(ms: number) {
    let over = 0;
    for (const n of this.flying) {
      const a = (n.age += ms),
        t = n.t;
      if (a >= NUM.rise) {
        over++;
        t.setActive(false).setVisible(false);
        this.nums.push(t);
        continue;
      }
      t.setScale(a < NUM.grow ? n.from + (1 - n.from) * Phaser.Math.Easing.Back.Out(a / NUM.grow) : 1);
      t.y = n.y - n.up * Phaser.Math.Easing.Cubic.Out(a / NUM.rise);
      if (a > NUM.fade) t.setAlpha(1 - (a - NUM.fade) / (NUM.rise - NUM.fade));
    }
    if (over) this.flying = this.flying.filter((n) => n.age < NUM.rise);
  }
  /** Pièce qui jaillit puis file vers le compteur d'or. */
  coin(x: number, y: number, tx: number, ty: number, n = 1, frame = 'gold') {
    if (this.lite) n = Math.min(n, 2);
    for (let i = 0; i < n; i++) {
      const c = this.s.add.image(x, y, 'icons', frame).setDepth(DEPTH.numbers + 2);
      c.setScale(38 / c.width);
      const mx = x + (Math.random() - 0.5) * 120,
        my = y - 40 - Math.random() * 70;
      this.s.tweens.chain({
        targets: c,
        tweens: [
          { x: mx, y: my, duration: 240, ease: 'Quad.easeOut' },
          { x: mx, y: y + 6, duration: 260, ease: 'Bounce.easeOut' },
          { x: tx, y: ty, scale: c.scale * 0.6, delay: 90 + i * 45, duration: 420, ease: 'Cubic.easeIn' },
        ],
        onComplete: () => c.destroy(),
      });
    }
  }
  shake(i = 0.004, d = 180) {
    if (S().settings.shake) this.s.cameras.main.shake(d, i);
  }
  flash(c = 0xffffff, d = 160, a = 0.5) {
    const w = this.s.scale.width;
    const r = this.s.add
      .rectangle(w / 2, 540, w * 1.2, 1300, c, a)
      .setDepth(DEPTH.fx - 5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.s.tweens.add({ targets: r, alpha: 0, duration: d, onComplete: () => r.destroy() });
  }
}
