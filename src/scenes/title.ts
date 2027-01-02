import Phaser from 'phaser';
import { TEST } from '../config/edition';
import { fxReady } from '../core/assets';
import { bus } from '../core/events';
import { Button, txt } from '../ui/components/kit';
import { Bubble } from '../ui/components/bubble';
import { loadingBar } from '../ui/components/loading';
import { GuideMenu, guideView } from '../ui/menus/guide';
import { JournalMenu } from '../ui/menus/journal';
import type { Menu } from '../ui/menus/menu';
import { S } from '../systems/save';
import { rnd } from '../utils/format';

/** Affiche du titre : [personnage, place dans la marge (0 = bord, 1 = logo), pied, hauteur, flottement]. */
const LEFT: Pose[] = [
  ['sigrun', 0.1, 900, 430, 0],
  ['elwyn', 0.92, 930, 400, 0],
  ['aldric', 0.48, 1060, 560, 0],
];
const RIGHT: Pose[] = [
  ['vharaxis', 0.5, 560, 460, 16],
  ['gorrak', 0.5, 1066, 600, 0],
];
type Pose = [string, number, number, number, number];
export const TITLE_CAST = [...LEFT, ...RIGHT].map((p) => p[0]);

/** Écran-titre : toile peinte en parallaxe, braises, logo et lancement. */
export class Title extends Phaser.Scene {
  private bg!: Phaser.GameObjects.Image;
  private logo!: Phaser.GameObjects.Image;
  /** journal ou guide ouvert */
  private menu?: Menu;
  /** ce qui se lisait, retrouvé après un redimensionnement : version du journal, ou guide */
  private reading?: { at: number } | 'guide';
  private view = guideView();
  /** le joueur veut entrer, mais les effets de combat arrivent encore : une barre remplace le bouton */
  private eager = false;
  private bar?: ReturnType<typeof loadingBar>;
  private leave!: () => void;
  constructor() {
    super('Title');
  }
  create() {
    const W = this.scale.width;
    let leaving = false;
    const relayout = () => !leaving && this.scene.restart();
    this.scale.on('resize', relayout);
    this.events.once('shutdown', () => this.scale.off('resize', relayout));
    this.bg = this.add.image(W / 2, 540, 'title');
    this.bg.setScale(Math.max((W + 80) / this.bg.width, 1120 / this.bg.height));
    this.add.particles(0, 0, 'pt', {
      frame: 'ember',
      x: { min: 0, max: W },
      y: 1100,
      speedY: { min: -170, max: -60 },
      speedX: { min: -40, max: 50 },
      lifespan: 9000,
      scale: { start: 0.34, end: 0 },
      blendMode: 'ADD',
      frequency: 80,
      advance: 5000,
    });
    // marges étroites (16:10, 4:3) : les personnages rapetissent au lieu de passer derrière le logo
    const gap = Math.max(330, (W - 800) / 2),
      k = Math.min(1, Math.max(0.68, gap / 560));
    // écran large : le personnage du bord s'avance pour ne pas être coupé ; ailleurs il passerait derrière son voisin
    LEFT.forEach((p, i) => this.pose(p, Math.max(p[1] * gap, Math.min(p[3] * 0.4, gap - 600)), i, k));
    RIGHT.forEach((p, i) => this.pose(p, W - p[1] * gap, i + 3, k));
    const gl = this.add
      .image(W / 2, 390, 'pt', 'glow')
      .setDisplaySize(1700, 900)
      .setTint(0xffb04a)
      .setAlpha(0.35)
      .setBlendMode('ADD');
    this.tweens.add({ targets: gl, alpha: 0.2, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.logo = this.add.image(W / 2, 400, 'logo').setScale(0.9);
    this.tweens.add({ targets: this.logo, y: 410, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (let i = 0; i < 6; i++) this.time.delayedCall(600 + i * 900, () => this.glint(W));
    this.time.addEvent({ delay: 1600, loop: true, callback: () => this.glint(W) });
    this.leave = () => {
      if (leaving || this.menu) return;
      leaving = true;
      this.eager = false;
      bus.emit('sfx', 'horn', 0.8);
      this.cameras.main.fadeOut(350, 10, 5, 18);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('Game');
      });
    };
    const go = () => {
      if (leaving || this.menu || this.eager) return;
      if (!this.coming()) return this.leave();
      this.eager = true;
      wait();
    };
    const b = new Button(this, W / 2, 830, 440, 124, {
      color: 'gold',
      label: S().best ? 'Reprendre la garde' : 'Défendre le rempart',
      size: 38,
      cb: go,
    });
    this.input.keyboard
      ?.on('keydown-SPACE', go)
      .on('keydown-ENTER', go)
      .on('keydown-ESC', () => this.menu?.close())
      .on('keydown-G', (e: KeyboardEvent) => {
        if (leaving || e.repeat) return;
        if (!this.menu) this.guide();
        else if (this.reading === 'guide') this.menu.close();
      });
    this.tweens.add({ targets: b, scale: 1.035, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const under = txt(this, W / 2, 930, S().best ? `Meilleure vague : ${S().best}` : 'La horde approche. Il ne reste que vous.', 28, {
      color: '#ffe6b0',
    });
    const wait = () => {
      b.setVisible(false);
      under.setVisible(false);
      this.bar = loadingBar(this, 830);
    };
    this.bar = undefined;
    if (this.eager) wait(); // l'écran a changé de forme pendant l'attente
    if (TEST) txt(this, W / 2, 1008, 'Version de test, partie séparée', 32, { color: '#9fe8ff' });
    new Button(this, 176, 84, 280, 104, {
      color: 'blue',
      label: 'Journal',
      icon: 'up_tome',
      iconSize: 66,
      size: 32,
      cb: () => this.read(),
    });
    new Button(this, 176, 200, 280, 104, {
      color: 'blue',
      label: 'Guide',
      icon: 'map',
      iconSize: 66,
      size: 32,
      cb: () => this.guide(),
    });
    new Bubble(this);
    this.menu = undefined;
    if (this.reading === 'guide') this.guide();
    else if (this.reading) this.read(this.reading);
    this.cameras.main.fadeIn(400, 10, 5, 18);
  }
  /** Des effets sont-ils encore en route ? S'ils n'arrivent plus (réseau coupé), le camp les redemandera. */
  private coming() {
    return fxReady(this) < 1 && this.scene.get('Sys').load.isLoading();
  }
  private read(view = { at: 0 }) {
    this.reading = view;
    this.show(new JournalMenu(this, view));
  }
  private guide() {
    this.reading = 'guide';
    this.show(new GuideMenu(this, this.view));
  }
  private show(m: Menu) {
    this.menu = m;
    m.onClose = () => (this.menu = this.reading = undefined);
  }
  /** Personnage peint, posé au sol et animé d'une respiration (ou d'un vol plané). */
  private pose([id, , y, h0, fly]: Pose, x: number, i: number, size: number) {
    const h = h0 * size;
    if (!fly) this.add.image(x, y - 6, 'pt', 'shadow').setDisplaySize(h * 0.95, h * 0.2);
    const o = this.add.image(x, y, 'p:' + id).setOrigin(0.5, 1);
    const k = h / o.height;
    o.setScale(k);
    this.tweens.add({
      targets: o,
      ...(fly ? { y: y - fly, angle: 1.5 } : { scaleY: k * 1.014, scaleX: k * 0.994 }),
      duration: 1500 + i * 170,
      delay: i * 230,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
  private glint(W: number) {
    const s = this.add
      .image(W / 2 + rnd(-470, 470), 400 + rnd(-130, 90), 'pt', 'spark')
      .setBlendMode('ADD')
      .setScale(0)
      .setTint(0xfff3c0);
    this.tweens.add({ targets: s, scale: rnd(0.7, 1.4), angle: 90, duration: 320, yoyo: true, onComplete: () => s.destroy() });
  }
  update() {
    const p = this.input.activePointer;
    const W = this.scale.width;
    const k = (p.x / W - 0.5) * 2;
    this.bg.x += (W / 2 - k * 30 - this.bg.x) * 0.05;
    if (!this.eager) return;
    this.bar?.fill(fxReady(this));
    if (!this.coming()) this.leave();
  }
}
