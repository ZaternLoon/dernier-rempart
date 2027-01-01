import Phaser from 'phaser';
import { DEPTH, GROUND_Y } from '../config/layout';
import type { EnvDef } from '../data/environments';
import { S } from '../systems/save';
import { rnd } from '../utils/format';

/** Décor vivant : toile peinte, nuages, sol, accessoires semés, météo et premier plan, avec parallaxe. */
export class Backdrop {
  private layers: { o: Phaser.GameObjects.Components.Transform; x: number; y: number; k: number }[] = [];
  private all: Phaser.GameObjects.GameObject[] = [];
  private clouds: { o: Phaser.GameObjects.Image; v: number }[] = [];
  private sway: { o: Phaser.GameObjects.Image; p: number; a: number }[] = [];
  private t = 0;
  private px = 0;
  env!: EnvDef;
  constructor(private s: Phaser.Scene) {}
  private add<T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform>(o: T, k: number) {
    this.all.push(o);
    this.layers.push({ o, x: o.x, y: o.y, k });
    return o;
  }
  destroy() {
    this.all.forEach((o) => o.destroy());
    this.all = [];
    this.layers = [];
    this.clouds = [];
    this.sway = [];
  }

  build(env: EnvDef) {
    this.destroy();
    this.env = env;
    const s = this.s,
      W = s.scale.width;
    const bg = s.add
      .image(W / 2, -10, 'bg:' + env.id)
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.sky);
    const k = Math.max((W + 80) / bg.width, 1000 / bg.height);
    bg.setScale(k);
    this.add(bg, 0.55);
    const cf = s.textures.get('clouds').getFrameNames();
    if (env.cloud > 0)
      for (let i = 0, n = Math.round(4 * env.cloud) + 1; i < n; i++) {
        const c = s.add
          .image(((i + rnd(0.1, 0.7)) / n) * (W + 300) - 100, i % 2 ? rnd(70, 150) : rnd(200, 330), 'clouds', cf[i % cf.length])
          .setDepth(DEPTH.clouds)
          .setAlpha(env.cloud * 0.8)
          .setTint(0xfff6e2)
          .setScale(i % 2 ? rnd(0.75, 1.05) : rnd(0.4, 0.62));
        this.all.push(c);
        this.clouds.push({ o: c, v: rnd(5, 16) * c.scale });
      }
    const g = s.add
      .image(W / 2, 1100, 'ground:' + env.id)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.ground);
    g.setScale(Math.max((W + 60) / g.width, 1), 1);
    this.add(g, 0);
    const pf = s.textures.get('props:' + env.id).getFrameNames();
    const r = new Phaser.Math.RandomDataGenerator([env.id + 'v1']);
    // du fond vers l'avant : les éléments lointains sont plus petits, aucun ne se touche
    const n = 7;
    const near = [0.1, 0.85, 0.35, 0.95, 0, 0.6, 0.2];
    for (let i = 0; i < n; i++) {
      const f = pf[i % pf.length];
      const d = near[i];
      const x = 690 + (W - 720) * ((i + 0.2 + r.frac() * 0.5) / n);
      const y = GROUND_Y - 138 + d * 92;
      const p = s.add
        .image(x, y, 'props:' + env.id, f)
        .setOrigin(0.5, 0.97)
        .setDepth(DEPTH.props + d * 0.5);
      p.setScale((0.56 + 0.2 * d) * Math.min(1, 250 / p.height)).setFlipX(r.frac() < 0.5);
      this.add(p, 0.04);
      const sh = s.add
        .image(x, y - 2, 'pt', 'shadow')
        .setDisplaySize(p.displayWidth * 1.1, 14 + 10 * d)
        .setAlpha(0.7)
        .setDepth(DEPTH.props - 1);
      this.add(sh, 0.04);
    }
    // premier plan : quelques sommets dépassent du bas de l'écran et glissent plus vite que le sol
    for (const [x, f, h] of [
      [W - 70, 3, 118],
      [W * 0.6, 1, 84],
      [W * 0.38, 5, 74],
    ] as const) {
      const p = s.add
        .image(x, 958 + 46, 'props:' + env.id, pf[f % pf.length])
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.foreground)
        .setTint(0xb4aac6);
      p.setScale(h / p.height);
      this.add(p, -1.5);
      this.sway.push({ o: p, p: rnd(0, 6), a: 0.006 });
    }
    this.weather(env, W);
    const v = s.add
      .image(W / 2, 540, 'pt', 'glow')
      .setDisplaySize(W * 1.1, 900)
      .setTint(env.ambient)
      .setAlpha(0.1)
      .setDepth(DEPTH.foreground + 5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.all.push(v);
  }
  private weather(env: EnvDef, W: number) {
    const q = S().settings.quality === 'legere' ? 2.4 : 1;
    const zone = { x: { min: -50, max: W + 200 }, y: -20 };
    const mk = (
      frame: string | string[],
      c: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
      d: number = DEPTH.foreground - 2,
    ) => {
      const e = this.s.add
        .particles(0, 0, 'pt', { frame, ...c, frequency: ((c.frequency as number) ?? 200) * q, advance: 6000 })
        .setDepth(d);
      this.all.push(e);
      return e;
    };
    switch (env.weather) {
      case 'petals':
        mk(['petal', 'leaf_green'], {
          ...zone,
          speedX: { min: -70, max: -20 },
          speedY: { min: 40, max: 90 },
          lifespan: 13000,
          rotate: { start: 0, end: 720 },
          scale: { min: 0.16, max: 0.34 },
          frequency: 480,
        });
        break;
      case 'leaves':
        mk(['leaf_orange', 'leaf_red'], {
          ...zone,
          speedX: { min: -130, max: -40 },
          speedY: { min: 50, max: 120 },
          lifespan: 11000,
          rotate: { start: 0, end: 900 },
          scale: { min: 0.24, max: 0.5 },
          frequency: 210,
        });
        break;
      case 'dust':
        mk('puff', {
          x: W + 120,
          y: { min: 620, max: 980 },
          speedX: { min: -190, max: -90 },
          lifespan: 15000,
          scale: { min: 1.2, max: 3.2 },
          alpha: { start: 0.16, end: 0 },
          tint: 0xf0c890,
          frequency: 420,
        });
        mk('flake', {
          x: W + 20,
          y: { min: 300, max: 1000 },
          speedX: { min: -420, max: -240 },
          speedY: { min: -20, max: 30 },
          lifespan: 8000,
          scale: { min: 0.05, max: 0.12 },
          tint: 0xffe2a8,
          frequency: 90,
        });
        break;
      case 'snow':
        mk('flake', {
          ...zone,
          speedX: { min: -70, max: 10 },
          speedY: { min: 60, max: 150 },
          lifespan: 12000,
          scale: { min: 0.08, max: 0.26 },
          alpha: { min: 0.5, max: 1 },
          frequency: 48,
        });
        mk('snow', {
          ...zone,
          speedX: { min: -60, max: 10 },
          speedY: { min: 50, max: 90 },
          lifespan: 15000,
          scale: { min: 0.12, max: 0.3 },
          rotate: { start: 0, end: 300 },
          frequency: 420,
        });
        break;
      case 'fog':
        mk('puff', {
          x: { min: -100, max: W + 200 },
          y: { min: 760, max: 980 },
          speedX: { min: -26, max: 26 },
          lifespan: 12000,
          scale: { min: 2.6, max: 5.4 },
          alpha: { onEmit: () => 0, onUpdate: (_p: any, _k: any, t: number) => Math.sin(t * Math.PI) * 0.18 },
          tint: 0x9a8ad8,
          frequency: 330,
        });
        mk('glow', {
          x: { min: 0, max: W },
          y: { min: 560, max: 960 },
          speed: { min: 6, max: 26 },
          lifespan: 5000,
          scale: { min: 0.12, max: 0.3 },
          alpha: { onEmit: () => 0, onUpdate: (_p: any, _k: any, t: number) => Math.sin(t * Math.PI) },
          tint: [0x9dff6a, 0xd98aff],
          blendMode: 'ADD',
          frequency: 330,
        });
        break;
      case 'embers':
        mk('ember', {
          x: { min: 0, max: W + 100 },
          y: 1060,
          speedX: { min: -60, max: 20 },
          speedY: { min: -150, max: -60 },
          lifespan: 9000,
          scale: { start: 0.3, end: 0 },
          blendMode: 'ADD',
          frequency: 95,
        });
        mk('ash', {
          ...zone,
          speedX: { min: -60, max: 20 },
          speedY: { min: 40, max: 80 },
          lifespan: 15000,
          scale: { min: 0.1, max: 0.3 },
          alpha: 0.7,
          rotate: { start: 0, end: 360 },
          frequency: 260,
        });
        break;
    }
  }
  /** pan ∈ [-1, 1] : décalage demandé par le pointeur ou l'action. */
  update(dt: number, pan: number) {
    this.t += dt;
    this.px += (pan - this.px) * Math.min(1, dt * 2.5);
    const W = this.s.scale.width;
    for (const l of this.layers) l.o.x = l.x - this.px * 26 * l.k;
    for (const c of this.clouds) {
      c.o.x -= c.v * dt;
      if (c.o.x < -c.o.displayWidth) c.o.x = W + c.o.displayWidth;
    }
    for (const w of this.sway) w.o.rotation = Math.sin(this.t * 1.1 + w.p) * w.a;
  }
  get shift() {
    return -this.px * 26 * 0.8;
  }
}
