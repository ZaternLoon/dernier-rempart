import Phaser from 'phaser';
import { A, fxAnims, loadCastle, loadCore, loadEnv, loadPortrait, loadUnit } from '../core/assets';
import { audio } from '../audio/audio';
import { save, S } from '../systems/save';
import { envForWave } from '../data/environments';
import { tier } from '../systems/stats';
import { FONT, TITLE, txt } from '../ui/components/kit';
import { TITLE_CAST } from './title';

/** Écran de chargement : n'utilise que trois petites images, le reste arrive derrière la barre. */
export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  preload() {
    this.load.image('title', A + 'bg/title.webp');
    this.load.image('logo', A + 'ui/logo.webp');
    this.load.atlas('ui', A + 'ui/ui.webp', A + 'ui/ui.json');
    this.load.json('uijson', A + 'ui/slices.json');
  }
  async create() {
    save.load();
    await Promise.all([document.fonts.load(`40px ${FONT}`), document.fonts.load(`900 40px ${TITLE}`)]).catch(() => 0);
    this.scene.start('Load');
  }
}

export class Load extends Phaser.Scene {
  constructor() {
    super('Load');
  }
  preload() {
    const W = this.scale.width;
    const bg = this.add.image(W / 2, 540, 'title');
    bg.setScale(Math.max(W / bg.width, 1080 / bg.height));
    this.add.image(W / 2, 400, 'logo').setScale(0.9);
    const back = this.add.nineslice(W / 2, 800, 'ui', 'bar_back', 760, 52, 30, 30, 24, 24);
    const fill = this.add.nineslice(W / 2 - 369, 800, 'ui', 'fill_gold', 30, 30, 14, 14, 14, 14).setOrigin(0, 0.5);
    this.add.nineslice(W / 2, 800, 'ui', 'bar_frame', 760, 52, 30, 30, 24, 24);
    back.setAlpha(0.95);
    const t = txt(this, W / 2, 866, 'Les gardes prennent leur poste…', 28, { color: '#ffe9b8' });
    const L = [
      'Les gardes prennent leur poste…',
      'On affûte les épées…',
      'Les archers encochent…',
      'Le dragon fait semblant de dormir…',
    ];
    let i = 0;
    this.time.addEvent({ delay: 1400, loop: true, callback: () => t.setText(L[++i % L.length]) });
    this.load.on('progress', (v: number) => fill.setSize(Math.max(30, 738 * v), 30));
    loadCore(this);
    const e = envForWave(S().wave).id;
    loadEnv(this, e);
    loadCastle(this, tier());
    ['guard1', 'guard2', 'guard3'].forEach((g) => loadUnit(this, g));
    S().slots.forEach((h) => h && loadUnit(this, h));
    TITLE_CAST.forEach((h) => loadPortrait(this, h));
    audio.preload(this);
  }
  create() {
    fxAnims(this);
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
    const w = () => save.write();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) w();
    });
    window.addEventListener('pagehide', w);
  }
  update(_t: number, d: number) {
    S().stats.time += Math.min(d, 1000) / 1000;
  }
}
