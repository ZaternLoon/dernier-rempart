import Phaser from 'phaser';
import { freeUnit } from '../../core/assets';
import { bus } from '../../core/events';
import { Page, SECTIONS, around, open, page, sectionOf } from '../../guide';
import { Box, Button, Scroll, fit, icon, kitDrag, slice, title, txt } from '../components/kit';
import { PAPER, glue, rich } from '../components/rich';
import { closeSearch, searchBox, searching } from '../components/search';
import { Ctx, field, picture, render } from '../components/sheet';
import { Menu } from './menu';

/** Où en est le lecteur. Cet objet appartient à l'appelant : le guide se rouvre à la même page, même après un redimensionnement. */
export interface GuideView {
  page: string;
  scroll: number;
  /** pages lues avant celle-ci, la plus récente à la fin */
  back: { page: string; scroll: number }[];
  set: Map<string, number[]>;
  /** dernière recherche */
  text: string;
  /** défilement du sommaire */
  side: number;
}
export const guideView = (): GuideView => ({ page: 'accueil', scroll: 0, back: [], set: new Map(), text: '', side: 0 });
/** Change de page en gardant le chemin du retour. */
export function turn(v: GuideView, id: string) {
  if (v.page === id) return;
  v.back.push({ page: v.page, scroll: v.scroll });
  if (v.back.length > 60) v.back.shift();
  v.page = id;
  v.scroll = 0;
}

const ROW = 74;
/** Temps qu'une image peut consacrer à la suite d'une longue page, en millisecondes. */
const SLICE = 7;

/** Guide du jeu : sommaire à gauche, page sur le parchemin à droite, comme un petit site. Le contenu est dans `guide/`. */
export class GuideMenu extends Menu {
  private side: Scroll;
  private sheet: Scroll;
  private bar: Box;
  private units: string[] = [];
  /** blocs posés, et ceux qui attendent leur tour */
  private laid: Box[] = [];
  private queue: (() => Box)[] = [];
  private end = 0;
  private goal?: string;
  private x0: number;
  constructor(
    s: Phaser.Scene,
    private view: GuideView,
    /** ouvre un menu du jeu à la place du guide ; absent hors du camp */
    private menu?: (id: string, o?: unknown) => void,
  ) {
    super(s, 'Guide du Rempart', 'map', 1720, 980);
    const H = this.B - this.T,
      SIDE = this.w > 1500 ? 340 : 300,
      x = (this.x0 = this.L + SIDE + 18),
      w = this.R - x;
    if (!page(view.page)) view.page = 'accueil';
    this.put(
      slice(s, this.L + SIDE / 2, this.T + H / 2, SIDE, H, 'plate'),
      slice(s, x + w / 2, this.T + 84 + (H - 84) / 2, w, H - 84, 'parch'),
    );
    this.side = this.scroll(this.L + 16, this.T + 16, SIDE - 32, H - 32);
    this.bar = s.add.container(x, this.T);
    this.put(this.bar);
    this.sheet = this.scroll(x + 40, this.T + 84 + 26, w - 62, H - 84 - 52);
    const more = () => this.build(SLICE);
    s.events.on('update', more);
    const keys = (e: KeyboardEvent) => this.key(e);
    s.input.keyboard?.on('keydown', keys);
    this.win.once('destroy', () => {
      s.events.off('update', more);
      s.input.keyboard?.off('keydown', keys);
      closeSearch();
      for (const u of this.units) freeUnit(s, u);
    });
    this.contents(true);
    this.open();
  }
  close() {
    this.keep();
    super.close();
  }
  destroy() {
    if (!this.closed) this.keep();
    super.destroy();
  }
  /** Retient la place du lecteur. */
  private keep() {
    this.view.scroll = -this.sheet.content.y;
    this.view.side = -this.side.content.y;
  }

  // ---------------------------------------------------------------- navigation
  visit(id: string, at?: string) {
    if (!page(id)) return;
    this.keep();
    bus.emit('sfx', 'page', 0.6);
    const same = id === this.view.page;
    turn(this.view, id);
    if (same) this.view.scroll = 0;
    this.goal = at;
    this.contents();
    this.open();
  }
  private back() {
    const q = this.view.back.pop();
    if (!q) return;
    bus.emit('sfx', 'page', 0.6);
    this.view.page = q.page;
    this.view.scroll = q.scroll;
    this.goal = undefined;
    this.contents();
    this.open();
  }
  private find() {
    searchBox(
      this.view.text,
      (id, at) => this.visit(id, at),
      (t) => (this.view.text = t),
    );
  }
  private key(e: KeyboardEvent) {
    if (this.closed || searching() || e.ctrlKey || e.altKey || e.metaKey) return;
    const [a, z] = around(this.view.page),
      f = {
        ArrowDown: () => this.sheet.by(-90),
        ArrowUp: () => this.sheet.by(90),
        PageDown: () => this.sheet.by(-this.sheet.h * 0.85),
        PageUp: () => this.sheet.by(this.sheet.h * 0.85),
        ArrowLeft: () => a && !e.repeat && this.visit(a.id),
        ArrowRight: () => z && !e.repeat && this.visit(z.id),
        Backspace: () => !e.repeat && this.back(),
        Home: () => !e.repeat && this.visit('accueil'),
        r: () => !e.repeat && this.find(),
      }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!f) return;
    e.preventDefault();
    f();
  }

  // ---------------------------------------------------------------- sommaire
  private contents(first = false) {
    const s = this.s,
      sc = this.side.clear(),
      w = sc.w - 16,
      now = sectionOf(this.view.page)?.id ?? 'accueil';
    let at = 0,
      size = ROW,
      y = 0;
    [{ id: 'accueil', name: 'Accueil', icon: 'g_home' }, ...SECTIONS].forEach((q, i) => {
      const on = q.id === now,
        t = txt(s, 70, 0, q.name, 22, { ox: 0, align: 'left', wrap: w - 84, spacing: -4, color: on ? '#fff3cf' : '#e6dcf2' }),
        H = Math.max(ROW, t.height + 34), // un nom sur deux lignes, plus gros sur un téléphone, agrandit sa case
        c = s.add.container(0, y).setSize(w, H),
        bg = slice(s, w / 2, H / 2, w, H, on ? 'btn_gold' : 'inset').setInteractive({ useHandCursor: true });
      if (on) {
        at = y;
        size = H;
      }
      y += H + 4;
      bg.on('pointerup', () => !kitDrag.moved && this.visit(i ? 'sec:' + q.id : 'accueil'))
        .on('pointerover', () => bg.setTint(0xffe6b0))
        .on('pointerout', () => bg.clearTint());
      c.add([bg, icon(s, 38, H / 2 - 2, q.icon, 44), fit(t.setY(H / 2 - 2), w - 80)]);
      sc.content.add(c);
    });
    sc.setHeight(y);
    if (first) sc.by(-this.view.side - sc.content.y);
    // la partie lue reste visible dans le sommaire
    const top = -sc.content.y;
    if (at < top) sc.by(top - at);
    else if (at + size > top + sc.h) sc.by(top + sc.h - at - size);
  }
  /** Barre du haut : retour, chemin de la page, recherche. */
  private top() {
    const s = this.s,
      b = this.bar,
      w = this.R - this.x0,
      q = page(this.view.page)!,
      sec = sectionOf(q.id),
      fw = Math.min(330, w * 0.34);
    b.removeAll(true);
    const back = new Button(s, 36, 36, 70, 70, {
      round: true,
      color: this.view.back.length ? 'gold' : 'grey',
      icon: 'g_right',
      iconSize: 32,
      cb: () => this.back(),
    }).setEnabled(!!this.view.back.length);
    back.ic?.setFlipX(true);
    b.add([back, field(s, w - fw, 2, fw, 68, 'Rechercher…', () => this.find())]);
    // « Accueil › Les héros › Aldric » : chaque étape se touche, la page elle-même exceptée
    const room = w - fw - 88 - 20,
      path = s.add.container(88, 36),
      step = (t: string, to?: string) => {
        const o = txt(s, path.width, 0, t, 23, { ox: 0, color: to ? '#9fdcff' : '#ffe9b8' });
        if (to)
          o.setInteractive({
            hitArea: new Phaser.Geom.Rectangle(-8, -16, o.width + 16, o.height + 32),
            hitAreaCallback: Phaser.Geom.Rectangle.Contains,
            useHandCursor: true,
          }).on('pointerup', () => this.visit(to));
        path.add(o);
        path.setSize(path.width + o.width + 2, 40);
      };
    const walk = (l: [name: string, to?: string][]) => {
      path.removeAll(true).setSize(0, 40);
      l.forEach(([t, to], i) => {
        if (i) step('›');
        step(t, to);
      });
    };
    if (q.id === 'accueil') walk([[`${open().length} pages sur tout le jeu`]]);
    else {
      const l: [string, string?][] = [['Accueil', 'accueil']];
      if (sec && q.id !== 'sec:' + sec.id) l.push([sec.name, 'sec:' + sec.id]);
      l.push([sec && q.id === 'sec:' + sec.id ? sec.name : q.name]);
      walk(l);
      // un chemin trop long perd son début, que le sommaire montre déjà, plutôt que de devenir illisible
      while (l.length > 1 && path.width > room * 1.04) {
        l.shift();
        walk(l);
      }
    }
    path.setScale(Math.min(1, room / path.width));
    b.add(path);
  }

  // ---------------------------------------------------------------- page
  private open() {
    const q = page(this.view.page)!,
      w = this.sheet.w - 26;
    let n = 0;
    const c: Ctx = {
      s: this.s,
      visit: (id, at) => this.visit(id, at),
      find: () => this.find(),
      menu: this.menu,
      set: this.view.set,
      key: () => `${q.id}:${n++}`,
      flow: () => this.flow(),
      units: this.units,
    };
    this.top();
    this.sheet.clear();
    this.sheet.content.y = 0;
    this.laid = [];
    this.end = 4;
    const body = render(c, q.blocks(), w);
    this.queue = q.id === 'accueil' ? body : [() => this.header(c, q, w), ...body, () => this.footer(q, w)];
    // ce qui se voit d'abord est posé tout de suite, la suite au fil des images
    this.build(Infinity, this.view.scroll + this.sheet.h + 60);
    this.sheet.content.setAlpha(0.2);
    this.s.tweens.add({ targets: this.sheet.content, alpha: 1, duration: 140 });
  }
  /** Pose des blocs pendant `ms` au plus, ou jusqu'à la hauteur `until`. */
  private build(ms: number, until = Infinity) {
    if (!this.queue.length || this.closed) return;
    const t0 = performance.now(),
      seek = this.goal;
    while (this.queue.length && performance.now() - t0 < ms) {
      const b = this.queue.shift()!();
      b.y = this.end;
      this.end += b.height;
      this.laid.push(b);
      this.sheet.content.add(b);
      if (seek && b.name === seek) {
        this.view.scroll = b.y;
        until = b.y + this.sheet.h + 60;
        this.goal = undefined;
      }
      if (!this.goal && this.end > until) break;
    }
    this.sheet.setHeight(this.end + 10);
    if (ms === Infinity) this.sheet.by(-this.view.scroll - this.sheet.content.y);
  }
  /** Un bloc a changé de hauteur : tout ce qui le suit se replace. */
  private flow() {
    let y = 4;
    for (const b of this.laid) {
      b.y = y;
      y += b.height;
    }
    if (y === this.end || !this.laid.length) return this.laid.forEach((b) => this.sheet.fence(b));
    this.end = y;
    this.sheet.setHeight(y + 10);
  }
  private header(c: Ctx, q: Page, w: number): Box {
    const s = this.s,
      t = title(s, 122, 0, glue(q.name), 44, {
        ox: 0,
        oy: 0,
        align: 'left',
        color: PAPER.head,
        stroke: 0,
        shadow: false,
        wrap: w - 130,
        spacing: -6,
      }),
      sub = q.sub ? rich(s, 122, 0, q.sub, 24, w - 130, PAPER, c.visit, PAPER.soft) : undefined,
      h = Math.max(104, t.height + (sub?.h ?? 0)),
      b = s.add.container(0, 0).setSize(w, h + 30);
    t.y = (h - t.height - (sub?.h ?? 0)) / 2;
    for (const o of sub?.l ?? []) (o as unknown as { y: number }).y += t.y + t.height;
    b.add([picture(s, 52, h / 2, 100, q.pic), t, ...(sub?.l ?? [])]);
    return b.add([
      s.add.rectangle(w / 2, h + 12, w * 0.96, 3, 0x8a5a2a, 0.55),
      s.add
        .rectangle(w / 2, h + 12, 13, 13, 0xa32a20)
        .setStrokeStyle(2, 0x4a2a14)
        .setAngle(45),
    ]);
  }
  /** Page précédente et page suivante de la même partie. */
  private footer(q: Page, w: number): Box {
    const s = this.s,
      [a, z] = around(q.id),
      bw = (w - 20) / 2,
      b = s.add.container(0, 0).setSize(w, 112);
    b.add(s.add.rectangle(w / 2, 10, w * 0.96, 3, 0x8a5a2a, 0.35));
    const mk = (g: Page, x: number, left: boolean) => {
      const o = new Button(s, x, 66, bw, 80, {
        color: 'blue',
        label: g.name,
        icon: 'g_right',
        iconSize: 30,
        size: 24,
        cb: () => this.visit(g.id),
      });
      if (left) o.ic?.setFlipX(true);
      else if (o.ic && o.label) {
        // la flèche suit le nom de la page suivante
        const tw = o.label.displayWidth,
          r = (tw + 38) / 2;
        o.label.x = -r + tw / 2;
        o.ic.x = r - 15;
      }
      b.add(o);
    };
    if (a) mk(a, bw / 2, true);
    if (z) mk(z, w - bw / 2, false);
    return b;
  }
}
