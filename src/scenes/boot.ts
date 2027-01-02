import Phaser from 'phaser';
import { A, absent, ask, joinAtlases, loadCastle, loadCore, loadEnv, loadFx, loadPortrait, loadUnit, need } from '../core/assets';
import { bus } from '../core/events';
import { audio } from '../audio/audio';
import { save, S } from '../systems/save';
import { envForWave } from '../data/environments';
import { tier } from '../systems/stats';
import { FONT, TITLE } from '../ui/components/kit';
import { line, loadingBar } from '../ui/components/loading';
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

export class Load extends Phaser.Scene {
  private keys: string[] = [];
  private bar?: ReturnType<typeof loadingBar>;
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
        this.bar?.text.setText(line(++this.line));
      },
    });
    this.load.on('progress', (v: number) => this.bar?.fill((this.v = v)));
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
    this.bar = loadingBar(this, 800, this.line);
    this.bar.fill(this.v);
  }
  create() {
    const lost = absent(this, this.keys);
    if (!this.cache.json.exists('castle')) lost.push('castle');
    if (!this.cache.bitmapFont.exists('num')) lost.push('num');
    if (!complete(this, lost)) return;
    joinAtlases(this);
    this.scene.launch('Sys');
    this.scene.start('Title');
  }
}

/** Scène invisible et permanente : porte le son, les sauvegardes automatiques et l'arrivée des effets de combat. */
export class Sys extends Phaser.Scene {
  constructor() {
    super({ key: 'Sys' });
  }
  create() {
    audio.init(this);
    audio.music('theme');
    // un effet qui manquerait sera redemandé à l'entrée au camp
    const done = () => bus.emit('pret');
    need(this, () => loadFx(this), done, done);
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
