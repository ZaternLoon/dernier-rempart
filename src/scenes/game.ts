import Phaser from 'phaser';
import { fxAnims, loadCastle, loadEnv, loadFx, loadUnit, need, release, releasePictures } from '../core/assets';
import { bus } from '../core/events';
import { envForWave } from '../data/environments';
import { HERO } from '../data/heroes';
import type { SkillKind } from '../data/types';
import { Battle } from '../combat/battle';
import { DRAGON } from '../combat/skills';
import { Backdrop } from '../effects/backdrop';
import { Fx } from '../effects/fx';
import { CastleView } from '../entities/castle';
import { S, save } from '../systems/save';
import { notice } from '../ui/components/notice';
import { tier } from '../systems/stats';
import { waveEnemies } from '../systems/waves';
import { isBossWave } from '../config/balance';
import type { EnvDef } from '../data/environments';
import { audio } from '../audio/audio';
import { tickColonies } from '../systems/economy';
import type { WaveReward } from '../systems/progress';
import { TITLE_CAST } from './title';

/** Personnages nécessaires à une vague : garnison, ennemis, créatures invoquées par un héros ou par un boss. */
const cast = (w: number) => {
  const heroes = S().slots.filter((h): h is string => !!h);
  const spell = (...k: SkillKind[]) => heroes.some((h) => k.includes(HERO[h].skill.kind));
  const summons = isBossWave(w) || spell('summonWolves', 'summonDead', 'summonGolem', 'macabre');
  return new Set([
    ...['guard1', 'guard2', 'guard3'],
    ...heroes,
    ...waveEnemies(w),
    ...(summons ? ['wolf', 'skeleton', 'golem', 'goblin', 'spider', 'imp'] : []),
    ...(spell('dragonFly') ? [DRAGON] : []),
  ]);
};

/** Scène de jeu : décor + château + bataille. L'interface vit dans la scène « Ui », au-dessus. */
export class Game extends Phaser.Scene {
  fx!: Fx;
  back!: Backdrop;
  castle!: CastleView;
  battle!: Battle;
  /** un combat se prépare : du clic sur « Combattre » jusqu'à l'apparition de la vague */
  busy = false;
  /** bilan de la dernière bataille, gardé jusqu'au retour au camp pour survivre à un changement de taille d'écran */
  outcome?: { wave: number; reward: WaveReward | null; gold: number };
  goldTarget = { x: 1400, y: 50 };
  private pan = 0;
  private stale = false;
  private off: (() => void)[] = [];
  private colT = 0;
  constructor() {
    super('Game');
  }
  create() {
    this.busy = this.stale = false;
    this.outcome = undefined;
    this.fx = new Fx(this);
    this.back = new Backdrop(this);
    this.castle = new CastleView(this, this.fx);
    this.battle = new Battle(this, this.fx, this.castle);
    this.cameras.main.fadeIn(400, 10, 5, 18);
    audio.music('theme');
    const begin = () => {
      fxAnims(this);
      this.back.build(envForWave(S().wave));
      this.castle.build(tier());
      this.battle.setSpeed(S().speed);
      this.battle.garrison();
      this.scene.launch('Ui');
    };
    // déjà en mémoire au premier lancement ; rechargé si une autre partie vient d'être importée
    const env = envForWave(S().wave);
    need(
      this,
      () => {
        loadFx(this);
        loadEnv(this, env.id);
        loadCastle(this, tier());
        S().slots.forEach((h) => h && loadUnit(this, h));
      },
      begin,
      () =>
        notice('Le chargement n’a pas abouti. Vérifiez votre connexion, puis réessayez.', 'Réessayer', () =>
          this.scene.restart(),
        ),
    );
    const regar = () => {
      this.stale = true;
    };
    this.off = [
      bus.on('slots', regar),
      bus.on('upgrade', regar),
      bus.on('hero', regar),
      bus.on('items', regar),
      bus.on('talent', regar),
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
  private relayout() {
    if (this.back.env) this.back.build(this.back.env);
  }
  /** Charge les héros manquants puis met la garnison à jour. */
  private sync() {
    const show = () => {
      if (this.battle.phase === 'camp') this.battle.garrison(true);
    };
    need(
      this,
      () => S().slots.forEach((h) => h && loadUnit(this, h)),
      show,
      () => {
        show();
        bus.emit('toast', 'Chargement impossible : vérifiez votre connexion', 'hourglass');
      },
    );
  }
  private evolve(t: number) {
    need(
      this,
      () => loadCastle(this, t),
      () => {
        if (this.battle.phase !== 'camp') return;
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
      () => bus.emit('toast', 'Chargement impossible : vérifiez votre connexion', 'hourglass'),
    );
  }

  /** Prépare et lance la vague en cours ; renvoie faux si rien ne part. */
  launch(): boolean {
    if (this.busy || this.battle.phase !== 'camp') return false;
    if (!S().slots.some((x) => x)) {
      bus.emit('toast', 'Placez au moins un héros sur le château');
      return false;
    }
    this.busy = true;
    bus.emit('launching');
    const w = S().wave;
    const env = envForWave(w);
    const units = cast(w);
    const go = () => {
      this.busy = false;
      if (this.castle.tier !== tier()) this.castle.build(tier());
      this.battle.garrison();
      this.battle.start(w);
      audio.music(isBossWave(w) ? 'boss' : env.music);
      bus.emit('sfx', 'horn', 0.7);
      this.lighten(w);
      if (this.fx.lite) releasePictures(this, TITLE_CAST);
    };
    need(
      this,
      () => {
        units.forEach((u) => loadUnit(this, u));
        loadEnv(this, env.id);
        loadCastle(this, tier());
      },
      () => (env.id !== this.back.env.id ? this.travel(env, go) : go()),
      () => {
        this.busy = false;
        bus.emit('stranded');
      },
    );
    return true;
  }
  /** Transition peinte entre deux territoires. */
  private travel(env: EnvDef, go: () => void) {
    const c = this.cameras.main;
    c.fadeOut(300, 8, 4, 16);
    c.once('camerafadeoutcomplete', () => {
      this.back.build(env);
      c.fadeIn(420, 8, 4, 16);
      go();
      bus.emit('env', env);
    });
  }
  /** Retour au camp après victoire, défaite ou abandon ; `next` : la vague suivante part aussitôt. */
  camp(next: boolean) {
    this.outcome = undefined;
    this.battle.reset('camp');
    save.write();
    if (next) return;
    audio.music('theme');
    const env = envForWave(S().wave);
    if (env.id !== this.back.env.id)
      need(
        this,
        () => loadEnv(this, env.id),
        () => this.battle.phase === 'camp' && !this.busy && this.back.build(env),
        () => {}, // l'ancien décor reste en place ; le prochain combat retentera le chargement
      );
    this.time.delayedCall(1200, () => this.battle.phase === 'camp' && !this.busy && this.lighten(S().wave));
  }
  /** Libère les images devenues inutiles : un téléphone ne garde qu'un territoire et une quinzaine de personnages. */
  private lighten(w: number) {
    if (this.load.isLoading()) return;
    release(this, [this.back.env.id, envForWave(w).id], [this.castle.tier, tier()], cast(w));
  }

  update(_t: number, ms: number) {
    if (!this.back.env) return;
    const dt = Math.min(0.1, ms / 1000);
    const b = this.battle;
    const p = this.input.activePointer;
    const W = this.scale.width;
    const want = b.phase === 'fight' ? 0.35 : (p.x / W - 0.5) * 1.1;
    this.pan += (want - this.pan) * (1 - Math.exp(-2.45 * dt));
    this.back.update(dt, this.pan);
    // un achat en série émet plusieurs évènements par image : la garnison n'est refaite qu'une fois
    if (this.stale && b.phase === 'camp' && !this.busy) {
      this.stale = false;
      this.sync();
    }
    this.fx.update(ms);
    b.step(dt);
    this.colT += dt;
    if (this.colT > 1) {
      tickColonies(this.colT);
      this.colT = 0;
    }
  }
}
