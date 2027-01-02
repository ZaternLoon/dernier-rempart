import Phaser from 'phaser';
import { bus } from '../../core/events';
import { Button, fit, Box, Scroll, Window, slice, txt, veil } from '../components/kit';

type GO = Phaser.GameObjects.GameObject;

/** Base des écrans : voile, fenêtre peinte, abonnements aux évènements et nettoyage. */
export abstract class Menu {
  win: Window;
  protected shade: Phaser.GameObjects.Rectangle;
  private off: (() => void)[] = [];
  closed = false;
  readonly w: number;
  readonly h: number;
  onClose?: () => void;

  constructor(
    public s: Phaser.Scene,
    name: string,
    ic: string,
    maxW = 1720,
    h = 956,
  ) {
    this.w = Math.min(maxW, s.scale.width - 56);
    this.h = h;
    this.shade = veil(s, 0.66);
    this.win = new Window(s, this.w, h, name, () => this.close(), ic);
    this.shade.setDepth(100);
    this.win.setDepth(101);
  }
  /** Place la fenêtre au-dessus des menus. */
  above(depth: number) {
    this.shade.setDepth(depth);
    this.win.setDepth(depth + 1);
    return this;
  }
  /** Bords intérieurs utiles, en coordonnées de la fenêtre : le cadre peint occupe 53 px, le contenu garde 12 px d'air. */
  get L() {
    return -this.w / 2 + 65;
  }
  get R() {
    return this.w / 2 - 65;
  }
  get T() {
    return -this.h / 2 + 84;
  }
  get B() {
    return this.h / 2 - 65;
  }

  protected on(e: string, f: (...a: any[]) => void) {
    this.off.push(bus.on(e, f));
  }
  private later = new Set<string>();
  /** Redessine une seule fois par image, même si un achat annonce plusieurs évènements. */
  protected soon(key: string, f: () => void) {
    if (this.later.has(key)) return;
    this.later.add(key);
    this.s.events.once('update', () => {
      this.later.delete(key);
      if (!this.closed) f();
    });
  }
  /** page du guide qui correspond à ce que le menu montre en ce moment ; à défaut, celle du menu */
  topic?: string;
  /** Bouton « ? », à côté de la croix : ouvre le guide à la page du menu. */
  help(f: () => void) {
    this.win.add(
      new Button(this.s, this.w / 2 - 118, -this.h / 2 + 22, 76, 76, {
        round: true,
        color: 'blue',
        mark: '?',
        cb: f,
        tip: { f: () => ({ name: 'Guide', lines: ['Tout savoir sur ce menu'] }) },
      }),
    );
    return this;
  }
  protected put(...o: GO[]) {
    this.win.put(...o);
  }
  protected scroll(x: number, y: number, w: number, h: number) {
    const c = new Scroll(this.s, x, y, w, h);
    this.put(c);
    return c;
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.off.forEach((f) => f());
    bus.emit('sfx', 'close', 0.5);
    this.shade.destroy();
    this.s.tweens.add({ targets: this.win, alpha: 0, scale: 0.95, duration: 110, onComplete: () => this.win.destroy() });
    this.onClose?.();
  }
  destroy() {
    this.closed = true;
    this.off.forEach((f) => f());
    this.shade.destroy();
    this.win.destroy();
  }
}

/** Onglets peints. */
export class Tabs extends Phaser.GameObjects.Container {
  constructor(
    s: Phaser.Scene,
    x: number,
    y: number,
    names: string[],
    public cur: number,
    cb: (i: number) => void,
    tw = 230,
  ) {
    super(s, x, y - 14);
    s.add.existing(this);
    const draw = () => {
      this.removeAll(true);
      names.forEach((n, i) => {
        const on = i === this.cur;
        const g = slice(s, i * (tw + 8) + tw / 2, on ? 0 : 4, tw, 74, on ? 'tab_on' : 'tab_off').setInteractive({
          useHandCursor: true,
        });
        g.on('pointerup', () => {
          if (this.cur === i) return;
          this.cur = i;
          bus.emit('sfx', 'page', 0.6);
          draw();
          cb(i);
        });
        this.add([g, txt(s, g.x, on ? -2 : 4, n, 25, { color: on ? '#fff3cf' : '#b9a58e' })]);
      });
    };
    draw();
  }
}

/** Ligne encadrée, brique des listes. */
export function row(s: Phaser.Scene, x: number, y: number, w: number, h: number, frame = 'inset'): Box {
  const c = s.add.container(x, y);
  c.add(slice(s, w / 2, h / 2, w, h, frame));
  c.setSize(w, h);
  return c;
}
/** Libellé + valeur alignés aux deux bords. */
export function kv(s: Phaser.Scene, x: number, y: number, w: number, k: string, v: string, size = 23, color = '#ffe9b8') {
  const t = txt(s, x, y, k, size, { ox: 0, color: '#c9bcd8' });
  // une grande valeur se resserre au lieu de recouvrir son intitulé
  return [t, fit(txt(s, x + w, y, v, size, { ox: 1, color }), w - t.width)];
}
