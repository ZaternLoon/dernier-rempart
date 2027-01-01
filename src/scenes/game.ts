import Phaser from 'phaser';
import { loadCastle, loadEnv, loadUnit, need, release } from '../core/assets';
import { bus } from '../core/events';
import { envForWave } from '../data/environments';
import { Battle } from '../combat/battle';
import { Backdrop } from '../effects/backdrop';
import { Fx } from '../effects/fx';
import { CastleView } from '../entities/castle';
import { S, save } from '../systems/save';
import { tier } from '../systems/stats';
import { waveEnemies } from '../systems/waves';
import { isBossWave } from '../config/balance';
import { audio } from '../audio/audio';
import { tickColonies } from '../systems/economy';

/** Scène de jeu : décor + château + bataille. L'interface vit dans la scène « Ui », au-dessus. */
export class Game extends Phaser.Scene {
  fx!: Fx;
  back!: Backdrop;
  castle!: CastleView;
  battle!: Battle;
  private pan = 0;
  busy = false;
  private off: (() => void)[] = [];
  private colT = 0;
  constructor() {
    super('Game');
  }
  create() {
    this.fx = new Fx(this);
    this.back = new Backdrop(this);
    this.castle = new CastleView(this, this.fx);
    this.battle = new Battle(this, this.fx, this.castle);
    this.back.build(envForWave(S().wave));
    this.castle.build(tier());
    this.battle.setSpeed(S().speed);
    this.battle.garrison();
    this.cameras.main.fadeIn(400, 10, 5, 18);
    this.scene.launch('Ui');
    audio.music('theme');
    const regar = () => {
      if (this.battle.phase === 'camp') this.sync();
    };
    this.off = [
      bus.on('slots', regar),
      bus.on('upgrade', regar),
      bus.on('hero', regar),
      bus.on('items', regar),
      bus.on('tier', (t: number) => this.evolve(t)),
      bus.on('goldfx', (x: number, y: number, g: number, n: number) => {
        const t = this.goldTarget;
        this.fx.coin(x, y, t.x, t.y, n);
        this.fx.number(x, y - 70, g, 'gold');
        this.time.delayedCall(700, () => {
          bus.emit('res');
          bus.emit('sfx', 'coin', 0.3);
        });
      }),
    ];
    this.events.once('shutdown', () => this.off.forEach((f) => f()));
    this.scale.on('resize', this.relayout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.relayout, this));
  }
  goldTarget = { x: 1400, y: 50 };
  private relayout() {
    if (!this.scene.isActive()) return;
    this.back.build(this.back.env);
  }
  /** Charge les héros manquants puis replace la garnison. */
  sync() {
    need(
      this,
      () => S().slots.forEach((h) => h && loadUnit(this, h)),
      () => {
        if (this.battle.phase === 'camp') this.battle.garrison();
      },
    );
  }
  private evolve(t: number) {
    need(
      this,
      () => loadCastle(this, t),
      () => {
        this.fx.flash(0xfff0c0, 700, 0.8);
        this.fx.shake(0.008, 500);
        bus.emit('sfx', 'levelup');
        this.castle.build(t);
        this.battle.garrison();
        for (let i = 0; i < 10; i++)
          this.time.delayedCall(i * 70, () => {
            this.fx.burst('holy', 318 + (Math.random() - 0.5) * 460, 300 + Math.random() * 560, 12);
            this.fx.play('smoke', 318 + (Math.random() - 0.5) * 480, 860, { scale: 1, depth: 29 });
          });
        bus.emit('evolved', t);
      },
    );
  }

  launch() {
    if (this.busy || this.battle.phase !== 'camp') return;
    if (!S().slots.some((x) => x)) {
      bus.emit('toast', 'Placez au moins un héros sur le château');
      return;
    }
    this.busy = true;
    const w = S().wave;
    const env = envForWave(w);
    need(
      this,
      () => {
        waveEnemies(w).forEach((e) => loadUnit(this, e));
        ['wolf', 'skeleton', 'golem', 'goblin', 'spider', 'imp'].forEach((e) => {
          if (isBossWave(w) || S().slots.some((h) => h && ['sylvan', 'mortis', 'gromm'].includes(h))) loadUnit(this, e);
        });
        if (env.id !== this.back.env.id) loadEnv(this, env.id);
        S().slots.forEach((h) => h && loadUnit(this, h));
      },
      () => {
        this.busy = false;
        const go = () => {
          this.battle.garrison();
          this.battle.start(w);
          audio.music(isBossWave(w) ? 'boss' : env.music);
          bus.emit('sfx', 'horn', 0.7);
        };
        if (env.id !== this.back.env.id) this.travel(env.id, go);
        else go();
      },
    );
  }
  /** Transition peinte entre deux territoires. */
  private travel(_id: string, go: () => void) {
    const c = this.cameras.main;
    c.fadeOut(300, 8, 4, 16);
    c.once('camerafadeoutcomplete', () => {
      this.back.build(envForWave(S().wave));
      c.fadeIn(420, 8, 4, 16);
      bus.emit('env', this.back.env);
      go();
    });
  }
  /** Retour au camp après victoire ou défaite. */
  camp(next: boolean) {
    this.battle.reset('camp');
    const env = envForWave(S().wave);
    save.write();
    if (!next) {
      audio.music('theme');
    }
    if (env.id !== this.back.env.id)
      need(
        this,
        () => loadEnv(this, env.id),
        () => this.back.build(env),
      );
    this.time.delayedCall(1200, () => this.lighten());
  }
  /** Libère les images devenues inutiles : un téléphone ne garde qu'un territoire et une quinzaine de personnages. */
  private lighten() {
    if (this.battle.phase !== 'camp' || this.busy || this.load.isLoading()) return;
    const w = S().wave;
    const units = new Set(['guard1', 'guard2', 'guard3', ...S().slots.filter((h): h is string => !!h), ...waveEnemies(w)]);
    release(this, [this.back.env.id, envForWave(w).id], tier(), units);
  }

  update(_t: number, ms: number) {
    const dt = Math.min(0.1, ms / 1000);
    const b = this.battle;
    const p = this.input.activePointer;
    const W = this.scale.width;
    const want = b.phase === 'fight' ? 0.35 : (p.x / W - 0.5) * 1.1;
    this.pan += (want - this.pan) * 0.04;
    this.back.update(dt, this.pan);
    b.step(dt);
    if (b.phase === 'camp') for (const h of b.heroes) h.spr.anims.timeScale = 1;
    this.colT += dt;
    if (this.colT > 1) {
      tickColonies(this.colT);
      this.colT = 0;
    }
  }
}
