import type Phaser from 'phaser';
import { RELEASES } from '../../data/changelog';
import { Button, Scroll, fit, icon, slice, title, txt, type TxtOpt } from '../components/kit';
import { Menu, row } from './menu';

/** Encres du parchemin. */
const INK = { color: '#4a2a14', stroke: 0, shadow: false } satisfies TxtOpt,
  RED = { ...INK, color: '#8a2018' };
const SIDE = 350,
  CARD = 116;

/** Journal des mises à jour (`data/changelog.ts`) : versions à gauche, publication choisie sur le parchemin. */
export class JournalMenu extends Menu {
  private list: Scroll;
  private page: Scroll;
  /** `view` appartient à l'appelant : la version lue est retrouvée quand un redimensionnement rouvre le journal. */
  constructor(
    s: Phaser.Scene,
    private view = { at: 0 },
  ) {
    super(s, 'Journal des mises à jour', 'up_tome', 1560);
    const H = this.B - this.T,
      x = this.L + SIDE + 20,
      w = this.R - x,
      side = row(s, this.L, this.T, SIDE, H, 'plate'),
      room = H - 110 - RELEASES.length * (CARD + 10);
    side.add(title(s, SIDE / 2, 50, 'Versions', 30));
    // le chevalier garde la place libre ; il la cède quand la liste s'allonge
    if (room > 330 && s.textures.exists('p:aldric')) {
      const a = s.add.image(SIDE / 2, H - 34, 'p:aldric').setOrigin(0.5, 1);
      a.setScale(Math.min(430, room - 40) / a.height);
      side.add([s.add.image(SIDE / 2, H - 40, 'pt', 'shadow').setDisplaySize(300, 64), a]);
    }
    this.put(side, slice(s, x + w / 2, this.T + H / 2, w, H, 'parch'));
    this.list = this.scroll(this.L + 20, this.T + 90, SIDE - 40, H - 110);
    this.page = this.scroll(x + 46, this.T + 34, w - 80, H - 68);
    this.draw();
  }
  private draw() {
    const s = this.s,
      w = this.list.w;
    this.list.clear();
    RELEASES.forEach((r, i) => {
      this.list.content.add(
        new Button(s, w / 2, i * (CARD + 10) + CARD / 2, w - 12, CARD, {
          color: i === this.view.at ? 'gold' : 'blue',
          label: 'Version ' + r.version,
          sub: r.name,
          size: 32,
          sfx: 'page',
          cb: () => {
            if (i === this.view.at) return;
            this.view.at = i;
            this.draw();
          },
        }),
      );
    });
    this.list.setHeight(RELEASES.length * (CARD + 10));
    this.publication();
  }
  /** Met en page la publication choisie ; chaque bloc se pose sous le précédent, d'après sa hauteur réelle. */
  private publication() {
    const s = this.s,
      r = RELEASES[this.view.at],
      p = this.page.clear(),
      w = p.w - 34,
      c = p.content;
    let y = 6;
    const text = (t: Phaser.GameObjects.Text, gap: number) => {
      c.add(t);
      t.y = y + t.originY * t.displayHeight;
      y += t.displayHeight + gap;
    };
    const gem = (x: number, at: number, z: number) => s.add.rectangle(x, at, z, z, 0xa32a20).setStrokeStyle(2, 0x4a2a14).setAngle(45);
    const para = (t: string, gap = 18) => text(txt(s, 0, 0, t, 25, { ...INK, ox: 0, align: 'left', wrap: w, spacing: 7 }), gap);
    if (r.cover) {
      const h = 250;
      c.add(this.cover(w, h));
      y += h + 22;
    }
    text(fit(title(s, w / 2, 0, 'Version ' + r.version, 54, RED), w), -6);
    text(fit(title(s, w / 2, 0, r.name, 34, { ...INK, color: '#6b3a16' }), w), 4);
    if (r.date) text(txt(s, w / 2, 0, r.date, 22, INK), 4);
    c.add(s.add.rectangle(w / 2, (y += 8), w * 0.62, 3, 0x8a5a2a, 0.55));
    c.add(gem(w / 2, y, 15));
    y += 22;
    text(title(s, w / 2, 0, r.headline, 36, { ...INK, wrap: w }), 16);
    r.intro.forEach((t) => para(t));
    for (const n of r.notes ?? []) {
      const h = title(s, 74, y + 46, n.title, 31, { ...RED, ox: 0, align: 'left' });
      c.add([icon(s, 30, y + 42, n.icon, 62), fit(h, w - 74)]);
      y += 88;
      for (const t of n.items) {
        const q = txt(s, 44, y, t, 25, { ...INK, ox: 0, oy: 0, align: 'left', wrap: w - 44, spacing: 7 });
        c.add([gem(20, y + 4 + q.style.getTextMetrics().fontSize / 2, 11), q]);
        y += q.height + 8;
      }
      y += 20;
    }
    r.outro?.forEach((t) => para(t));
    if (r.cry) text(title(s, w / 2, 0, r.cry, 34, { ...RED, wrap: w }), 10);
    p.setHeight(y + 14, false);
  }
  /** Affiche du jeu : la toile de l'écran-titre et son logo, encadrés. */
  private cover(w: number, h: number) {
    const s = this.s,
      b = s.add.container(0, 6).setSize(w, h),
      sky = s.add.image(0, 0, 'title').setOrigin(0),
      k = (w - 24) / sky.width,
      top = 250;
    sky.setScale(k).setCrop(0, top, sky.width, (h - 24) / k);
    sky.setPosition(12, 12 - top * k);
    const logo = s.add.image(w / 2, h / 2 - 2, 'logo');
    b.add([sky, logo.setScale((h - 30) / logo.height), slice(s, w / 2, h / 2, w, h, 'pic_frame')]);
    return b;
  }
}
