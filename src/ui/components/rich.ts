import Phaser from 'phaser';
import { page, parse, sectionOf } from '../../guide';
import { tip } from '../tips';
import { FONT, fit, kitDrag, legible, txt, type TxtOpt } from './kit';

/** Encres d'une page : sur parchemin, ou sur fond sombre. */
export interface Ink {
  text: string;
  /** intitulés et textes secondaires */
  soft: string;
  link: string;
  bold: string;
  head: string;
  /** bande qui alterne une ligne sur deux */
  band: number;
  bandAlpha: number;
}
export const PAPER: Ink = {
  text: '#4a2a14',
  soft: '#6b3a16',
  link: '#1d4f86',
  bold: '#8a2018',
  head: '#8a2018',
  band: 0x8a5a2a,
  bandAlpha: 0.12,
};
export const NIGHT: Ink = {
  text: '#fff0d0',
  soft: '#c9bcd8',
  link: '#8fd4ff',
  bold: '#ffd98a',
  head: '#ffe9b8',
  band: 0xffffff,
  bandAlpha: 0.05,
};
/** Couleurs de valeurs écrites pour le parchemin, éclaircies sur fond sombre. */
const LIGHT: Record<string, string> = { '#2f6b1e': '#a8e88a', '#9a1f14': '#ff9a8a', '#1d4f86': '#9fdcff' };
export const shade = (c: string | undefined, ink: Ink) => (c && ink === NIGHT ? (LIGHT[c] ?? c) : c);

/** Un nombre ne quitte ni son unité ni ses milliers, une ponctuation ne commence jamais une ligne. */
export const glue = (t: string) =>
  t
    .replace(/ ([%:;!?»])/g, '\u00a0$1')
    .replace(/« /g, '«\u00a0')
    .replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0')
    .replace(/(\d) (s|h|min)(?![\p{L}])/gu, '$1\u00a0$2');

const plainOpt = (color: string): TxtOpt => ({ color, stroke: 0, shadow: false, ox: 0, oy: 0, align: 'left', spacing: 6 });
let pen: CanvasRenderingContext2D | undefined;
const measure = (t: string, size: number) => {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = `${legible(size)}px ${FONT}`;
  return pen.measureText(t).width;
};
/** Hauteur d'une ligne seule, et écart entre deux lignes, à une taille donnée. */
const lines = new Map<number, [one: number, step: number]>();
function metrics(s: Phaser.Scene, size: number) {
  const k = legible(size);
  let m = lines.get(k);
  if (!m) {
    const t = txt(s, 0, 0, 'Ag', size, plainOpt('#000')),
      one = t.height;
    lines.set(k, (m = [one, t.setText('Ag\nAg').height - one]));
    t.destroy();
  }
  return m;
}

/** Ce qu'une souris voit en passant sur un lien : le nom et la présentation de la page. */
export const preview = <T extends Phaser.GameObjects.GameObject>(o: T, id: string) => {
  const q = page(id);
  return q?.sub ? tip(o, () => ({ name: q.name, sub: sectionOf(id)?.name, lines: [q.sub!] }), { tap: () => false }) : o;
};

export type Visit = (id: string, at?: string) => void;
export interface Laid {
  l: Phaser.GameObjects.GameObject[];
  h: number;
  w: number;
}
/** Texte du guide posé à partir de son coin haut gauche, coupé à la largeur `w` : ses liens se touchent, ses mots forts ressortent. */
export function rich(
  s: Phaser.Scene,
  x: number,
  y: number,
  t: string,
  size: number,
  w: number,
  ink: Ink,
  visit: Visit,
  color = ink.text,
): Laid {
  const bits = parse(t).map((b) => ({ ...b, t: glue(b.t) }));
  if (bits.every((b) => !b.to && !b.bold)) {
    const q = fit(txt(s, x, y, bits.map((b) => b.t).join(''), size, { ...plainOpt(color), wrap: w }), w + 8);
    return { l: [q], h: q.displayHeight, w: q.displayWidth };
  }
  // mots, chacun fait d'un ou plusieurs morceaux qui ne se séparent pas (« l’ » et le lien qui le suit)
  const words: { t: string; b: (typeof bits)[number] }[][] = [[]];
  for (const b of bits)
    b.t.split(' ').forEach((q, i) => {
      if (i) words.push([]);
      if (q) words.at(-1)!.push({ t: q, b });
    });
  const [one, step] = metrics(s, size),
    gap = measure(' ', size),
    runs: { x: number; row: number; t: string; b: (typeof bits)[number] }[] = [];
  let cx = 0,
    row = 0,
    wide = 0;
  for (const word of words) {
    if (!word.length) continue;
    const ww = word.reduce((a, q) => a + measure(q.t, size), 0);
    let lead = cx ? gap : 0;
    if (cx && cx + lead + ww > w - 8) {
      row++;
      cx = lead = 0;
    }
    word.forEach((q, i) => {
      const last = runs.at(-1),
        sp = i ? 0 : lead;
      if (last && last.row === row && last.b === q.b) last.t += (sp ? ' ' : '') + q.t;
      else runs.push({ x: cx + sp, row, t: q.t, b: q.b });
      cx += sp + measure(q.t, size);
    });
    wide = Math.max(wide, cx);
  }
  const l: Phaser.GameObjects.GameObject[] = [];
  for (const r of runs) {
    const ry = y + r.row * step,
      q = txt(s, x + r.x, ry, r.t, size, plainOpt(r.b.to ? ink.link : r.b.bold ? ink.bold : color));
    if (r.b.to) {
      const u = s.add
          .rectangle(x + r.x + 4, ry + one - 6, q.width - 8, 2, parseInt(ink.link.slice(1), 16), 0.75)
          .setOrigin(0, 0.5),
        padY = Math.max(4, (step - one) / 2 + 6);
      q.setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-8, -padY, q.width + 16, q.height + 2 * padY),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      preview(q, r.b.to)
        .on('pointerup', () => !kitDrag.moved && visit(r.b.to!, r.b.at))
        .on('pointerover', () => u.setAlpha(1).setSize(u.width, 4))
        .on('pointerout', () => u.setAlpha(1).setSize(u.width, 2));
      l.push(u);
    }
    l.push(q);
  }
  return { l, h: one + row * step, w: wide + 8 };
}
