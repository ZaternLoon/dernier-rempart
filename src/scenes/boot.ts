import Phaser from 'phaser';
import { A, absent, ask, fxAnims, joinAtlases, loadCastle, loadCore, loadEnv, loadPortrait, loadUnit } from '../core/assets';
import { bus } from '../core/events';
import { audio } from '../audio/audio';
import { save, S } from '../systems/save';
import { envForWave } from '../data/environments';
import { tier } from '../systems/stats';
import { FONT, TITLE, txt } from '../ui/components/kit';
import { notice } from '../ui/components/notice';
import { TITLE_CAST } from './title';

/** Propose de relancer une scène dont des fichiers indispensables ne sont pas arrivés ; seuls les manquants sont redemandés. */
function complete(s: Phaser.Scene, lost: string[]) {
  if (!lost.length) return true;
  console.warn('Fichiers non chargés :', lost.join(', '));
  notice('Le chargement n’a pas abouti. Vérifiez votre connexion, puis réessayez.', 'Réessayer', () => s.scene.restart());
  return false;
}

/** Écran de chargement : n'utilise que trois petites images, le reste arrive derrière la barre. */
export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  preload() {
    const T = this.textures;
    if (!T.exists('title')) this.load.image('title', A + 'bg/title.webp');
    if (!T.exists('logo')) this.load.image('logo', A + 'ui/logo.webp');
    if (!T.exists('ui')) this.load.atlas('ui', A + 'ui/ui.webp', A + 'ui/ui.json');
    if (!this.cache.json.exists('uijson')) this.load.json('uijson', A + 'ui/slices.json');
  }
  async create() {
    const lost = absent(this, ['title', 'logo', 'ui']);
    if (!this.cache.json.exists('uijson')) lost.push('uijson');
    if (!complete(this, lost)) return;
    save.load();
    await Promise.all([document.fonts.load(`40px ${FONT}`), document.fonts.load(`900 40px ${TITLE}`)]).catch(() => 0);
    this.scene.start('Load');
  }
}

const LINES = [
  'Les gardes prennent leur poste…',
  'On affûte les épées…',
  'Les archers encochent…',
  'Le dragon fait semblant de dormir…',
];

export class Load extends Phaser.Scene {
  private keys: string[] = [];
  private fill?: Phaser.GameObjects.NineSlice;
  private v = 0;
  private line = 0;
  constructor() {
    super('Load');
  }
  preload() {
    this.v = 0;
    this.paint();
    this.scale.on('resize', this.paint, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.paint, this));
    this.time.addEvent({
      delay: 1400,
      loop: true,
      callback: () => {
        this.line++;
        (this.children.getByName('ligne') as Phaser.GameObjects.Text | null)?.setText(LINES[this.line % LINES.length]);
      },
    });
    this.load.on('progress', (v: number) => this.bar((this.v = v)));
    this.keys = ask(() => {
      loadCore(this);
      loadEnv(this, envForWave(S().wave).id);
      loadCastle(this, tier());
      ['guard1', 'guard2', 'guard3'].forEach((g) => loadUnit(this, g));
      S().slots.forEach((h) => h && loadUnit(this, h));
      TITLE_CAST.forEach((h) => loadPortrait(this, h));
    });
    audio.preload(this);
  }
  /** Redessiné si l'écran change de forme pendant le chargement. */
  private paint() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const bg = this.add.image(W / 2, 540, 'title');
    bg.setScale(Math.max(W / bg.width, 1080 / bg.height));
    this.add.image(W / 2, 400, 'logo').setScale(0.9);
    this.add.nineslice(W / 2, 800, 'ui', 'bar_back', 760, 52, 30, 30, 24, 24).setAlpha(0.95);
    this.fill = this.add.nineslice(W / 2 - 369, 800, 'ui', 'fill_gold', 30, 30, 14, 14, 14, 14).setOrigin(0, 0.5);
    this.add.nineslice(W / 2, 800, 'ui', 'bar_frame', 760, 52, 30, 30, 24, 24);
    txt(this, W / 2, 866, LINES[this.line % LINES.length], 28, { color: '#ffe9b8' }).setName('ligne');
    this.bar(this.v);
  }
  private bar(v: number) {
    this.fill?.setSize(Math.max(30, 738 * v), 30);
  }
  create() {
    const lost = absent(this, this.keys);
    if (!this.cache.json.exists('castle')) lost.push('castle');
    if (!this.cache.bitmapFont.exists('num')) lost.push('num');
    if (!complete(this, lost)) return;
    fxAnims(this);
    joinAtlases(this);
    this.scene.launch('Sys');
    this.scene.start('Title');
  }
}

/** Scène invisible et permanente : porte le son et les sauvegardes automatiques. */
export class Sys extends Phaser.Scene {
  constructor() {
    super({ key: 'Sys' });
  }
  create() {
    audio.init(this);
    audio.music('theme');
    this.time.addEvent({ delay: 8000, loop: true, callback: () => save.write() });
    const write = () => save.write();
    const seen = () => {
      if (document.hidden) {
        bus.emit('hidden');
        write();
      } else {
        save.absent();
        bus.emit('away');
      }
    };
    // deux fenêtres ouvertes s'effaceraient mutuellement la partie : la plus récente garde la main
    const taken = (e: StorageEvent) => {
      if (save.locked || !save.taken(e)) return;
      save.locked = true;
      this.sound.stopAll();
      this.game.loop.sleep();
      notice('Le jeu vient d’être ouvert dans une autre fenêtre. La partie continue là-bas.', 'Jouer ici', () =>
        location.reload(),
      );
    };
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('pagehide', write);
    window.addEventListener('storage', taken);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('pagehide', write);
      window.removeEventListener('storage', taken);
    });
  }
  update(_t: number, d: number) {
    S().stats.time += Math.min(d, 1000) / 1000;
  }
}
