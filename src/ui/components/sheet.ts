import Phaser from 'phaser';
import { freeUnit, loadBuild, loadCard, loadPortrait, loadUnit, loadView, need, unitAnims } from '../../core/assets';
import { HERO } from '../../data/heroes';
import { page } from '../../guide';
import { TIP_COUNT, tipOfDay } from '../../guide/pages/help';
import type { Block, Card, Param, Pic, Row } from '../../guide/types';
import { tier } from '../../systems/stats';
import { heroArt } from './hero';
import { Box, Button, face, fit, icon, itemSlot, kitDrag, phone, slice, title, txt } from './kit';
import { Ink, NIGHT, PAPER, Visit, glue, rich, shade } from './rich';

/**
 * Mise en page du guide (`guide/types.ts`) : chaque bloc devient un ou plusieurs conteneurs, dont `height` est la hauteur réelle,
 * marge comprise. La page les empile ; une longue liste en donne un par ligne, pour que seules les lignes visibles soient dessinées.
 */
export interface Ctx {
  s: Phaser.Scene;
  visit: Visit;
  find: () => void;
  /** ouvre un menu du jeu ; absent quand le château n'est pas à l'écran */
  menu?: (id: string, o?: unknown) => void;
  /** réglages des simulateurs, par page et par rang : ils survivent à un redimensionnement */
  set: Map<string, number[]>;
  /** clé du prochain simulateur */
  key: () => string;
  /** la hauteur d'un bloc a changé : la page se resserre */
  flow: () => void;
  /** personnages chargés pour le guide, libérés dès qu'ils ne servent plus */
  units: string[];
}
type Make = () => Box;
/** Un guide se lit longtemps : sur un téléphone, son texte est plus grand que celui des menus. */
export const big = (size: number) => (phone() ? size * 1.24 : size);

const box = (c: Ctx, w: number, h: number, l: Phaser.GameObjects.GameObject[] = []): Box => {
  const b = c.s.add.container(0, 0, l);
  return b.setSize(w, h);
};
const gem = (s: Phaser.Scene, x: number, y: number, z: number) =>
  s.add.rectangle(x, y, z, z, 0xa32a20).setStrokeStyle(2, 0x4a2a14).setAngle(45);
/** Plaque claire, liserée d'encre, pour ce qui doit ressortir du parchemin. */
const plaque = (s: Phaser.Scene, w: number, h: number, ink: Ink) =>
  s.add
    .rectangle(w / 2, h / 2, w - 4, h - 4, ink === NIGHT ? 0x120d22 : 0xfbe6b4, ink === NIGHT ? 0.6 : 0.9)
    .setStrokeStyle(3, ink === NIGHT ? 0xf0b63a : 0xb07a34, ink === NIGHT ? 0.5 : 0.9);

/** Vignette d'une page. */
export function picture(s: Phaser.Scene, x: number, y: number, size: number, p: Pic): Phaser.GameObjects.GameObject {
  if (p.atlas === 'faces') return face(s, x, y, size, p.frame, p.slot ?? 'commun');
  if (p.slot) return itemSlot(s, x, y, size, p.slot, p.frame, undefined, p.atlas);
  return icon(s, x, y, p.frame, size * 0.86, p.atlas);
}

/** Deux colonnes : intitulé, puis valeur. Renvoie la hauteur occupée. */
function pairs(c: Ctx, into: Box, x: number, y: number, w: number, l: Row[], ink: Ink, size = big(23)): number {
  const k = w < 430 ? 0.46 : 0.42;
  l.forEach(([a, v, col], i) => {
    const q = rich(c.s, x + 12, 0, a, size, w * k - 20, ink, c.visit, ink.soft),
      r = rich(c.s, x + w * k, 0, v, size, w * (1 - k) - 12, ink, c.visit, shade(col, ink) ?? ink.text),
      h = Math.max(q.h, r.h) + 10;
    if (i % 2 === 0) into.add(c.s.add.rectangle(x + w / 2, y + h / 2, w, h, ink.band, ink.bandAlpha));
    for (const o of [...q.l, ...r.l]) (o as unknown as { y: number }).y += y + 5;
    into.add([...q.l, ...r.l]);
    y += h;
  });
  return y;
}

/** Appelle `f` dès que les images sont là ; un sablier patiente, et une image introuvable laisse le cadre vide. */
function later(c: Ctx, b: Box, x: number, y: number, add: () => void, f: () => void) {
  const g = icon(c.s, x, y, 'hourglass', 70).setAlpha(0);
  b.add(g);
  const wait = c.s.time.delayedCall(150, () => g.active && g.setAlpha(0.8));
  const end = (ok: boolean) => () => {
    wait.remove();
    if (!b.active) return;
    g.destroy();
    if (ok) f();
  };
  need(c.s, add, end(true), end(false));
}

/** Décor encadré : l'image est recadrée pour remplir w × h. */
function view(s: Phaser.Scene, key: string, w: number, h: number) {
  const o = s.add.image(w / 2, h / 2, key),
    k = Math.max(w / o.width, h / o.height);
  return o.setScale(k).setCrop((o.width - w / k) / 2, (o.height - h / k) / 2, w / k, h / k);
}

const MOVES: Record<string, string> = {
  idle: 'Attente',
  walk: 'Marche',
  attack: 'Attaque',
  special: 'Spéciale',
  hit: 'Touché',
  death: 'Chute',
  victory: 'Victoire',
};
/** Personnage animé dans son décor, et un bouton par geste. */
function stage(c: Ctx, b: Box, unit: string, env: string, w: number, h: number) {
  const s = c.s;
  later(
    c,
    b,
    w / 2,
    h / 2,
    () => {
      if (!s.textures.exists('u:' + unit)) {
        // un seul personnage du guide reste en mémoire : sur un téléphone, chacun pèse plusieurs mégaoctets
        for (const u of c.units.splice(0)) freeUnit(s, u);
        c.units.push(unit);
      }
      loadUnit(s, unit);
      loadView(s, env);
    },
    () => {
      const m = unitAnims(s, unit),
        T = s.textures.get('u:' + unit),
        fr = Object.values(m.anims).length ? (T.get('idle_0') as Phaser.Textures.Frame) : undefined;
      if (!fr) return;
      // le plus grand geste doit tenir dans le cadre, des deux côtés de l'ancrage et au-dessus du sol
      let up = 1,
        side = 1;
      for (const [a, d] of Object.entries(m.anims))
        if (a !== 'death')
          for (let i = 0; i < d.frames; i++) {
            const f = T.get(`${a}_${i}`),
              ax = m.anchor.x * f.realWidth,
              ay = m.anchor.y * f.realHeight;
            up = Math.max(up, ay - f.y);
            side = Math.max(side, ax - f.x, f.x + f.cutWidth - ax);
          }
      const foot = h * 0.86,
        k = Math.min((foot - 16) / up, (w / 2 - 14) / side, (h * 0.66) / m.bodyHeight),
        sp = s.add
          .sprite(w / 2, foot, 'u:' + unit, 'idle_0')
          .setOrigin(m.anchor.x, m.anchor.y)
          .setScale(k);
      const back = view(s, 'th:' + env, w - 12, h - 12);
      const play = (a: string) => {
        sp.play(`${unit}:${a}`);
        if (!m.anims[a].loop)
          sp.once('animationcomplete', () =>
            s.time.delayedCall(a === 'death' ? 900 : 60, () => sp.active && sp.play(`${unit}:idle`)),
          );
      };
      play('idle');
      b.add([
        back.setPosition(w / 2, h / 2),
        s.add
          .image(w / 2, foot, 'pt', 'shadow')
          .setDisplaySize(Math.min(w * 0.7, m.bodyHeight * k * 1.1), m.bodyHeight * k * 0.2),
        sp,
        slice(s, w / 2, h / 2, w, h, 'pic_frame'),
      ]);
      const l = Object.keys(MOVES).filter((a) => m.anims[a]),
        per = l.length > 6 && !phone() ? 4 : 3,
        bw = (w + 8) / per;
      l.forEach((a, i) =>
        b.add(
          new Button(s, bw * (i % per) + bw / 2 - 4, h + 38 + 66 * Math.floor(i / per), bw - 8, 60, {
            color: 'blue',
            label: a === 'special' && HERO[unit] ? 'Sort' : MOVES[a],
            size: phone() ? 25 : 20,
            cb: () => play(a),
          }),
        ),
      );
    },
  );
}

/** Réglages et résultat d'un simulateur. */
function simulator(c: Ctx, q: Extract<Block, { k: 'calc' }>, w: number): Box {
  const s = c.s,
    key = c.key(),
    vals = c.set.get(key) ?? q.params.map((p) => p.value),
    b = box(c, w, 10),
    back = slice(s, w / 2, 50, w, 100, 'plate'),
    out = s.add.container(18, 0);
  b.add(back);
  const shown = (p: Param, v: number) => ('options' in p ? p.options[v] : (p.show?.(v) ?? String(v)));
  let y = 20;
  const draw = () => {
    out.removeAll(true);
    let h = 0;
    for (const m of render({ ...c, key: () => key + '>' }, q.f(vals), w - 36, NIGHT)) {
      const o = m();
      o.y = h;
      h += o.height;
      out.add(o);
    }
    const H = y + h + 14;
    back.setSize(w, H).setPosition(w / 2, H / 2);
    b.setSize(w, H + 18);
    c.flow();
  };
  let due = false;
  q.params.forEach((p, i) => {
    const max = 'options' in p ? p.options.length - 1 : p.max,
      min = 'options' in p ? 0 : p.min,
      H = 70,
      lw = w * 0.34,
      cw = w - lw - 36,
      x0 = lw + 18,
      steps = 'options' in p ? [1] : (p.steps ?? (max - min > 30 ? [1, 10] : [1])),
      bw = 'options' in p ? 70 : Math.min(Math.max(...steps) > 99 ? 124 : phone() ? 110 : 92, cw / (steps.length * 2 + 1.6));
    vals[i] = Phaser.Math.Clamp(vals[i] ?? p.value, min, max);
    const mid = txt(s, x0 + cw / 2, y + H / 2 - 2, '', 27, { color: '#ffe9b8' }),
      show = () => {
        fit(mid.setText(glue(shown(p, vals[i]))), cw - 2 * steps.length * (bw + 6) - 12);
        for (const [o, d] of l) o.setEnabled(d < 0 ? vals[i] > min : vals[i] < max);
      },
      l: [Button, number][] = [];
    const move = (d: number) => () => {
      // de dizaine en dizaine, on tombe sur des nombres ronds
      const v = Math.abs(d) > 1 && vals[i] === 1 && d > 0 ? d : vals[i] + d;
      vals[i] = Phaser.Math.Clamp(v, min, max);
      c.set.set(key, vals);
      show();
      if (due) return;
      due = true;
      s.events.once('update', () => {
        due = false;
        if (b.active) draw();
      });
    };
    steps.forEach((d, j) => {
      const far = (steps.length - 1 - j) * (bw + 6) + bw / 2,
        mk = (x: number, v: number) => {
          const o = new Button(s, x, y + H / 2, bw, 62, {
            color: 'gold',
            ...('options' in p
              ? { icon: 'g_right', iconSize: 30 }
              : { label: (v < 0 ? '−' : '+') + Math.abs(v), size: phone() ? 28 : 24 }),
            hold: `guide:${key}:${i}:${v}`,
            sfx: 'page',
            cb: move(v),
          });
          if ('options' in p && v < 0) o.ic?.setFlipX(true);
          l.push([o, v]);
          b.add(o);
        };
      mk(x0 + far, -d);
      mk(x0 + cw - far, d);
    });
    b.add([fit(txt(s, 24, y + H / 2 - 2, p.label, 24, { ox: 0, color: '#ffd98a' }), lw - 14), mid]);
    show();
    y += H;
  });
  y += 8;
  out.y = y;
  b.add(out);
  draw();
  return b;
}

/** Lignes d'un tableau : l'intitulé des colonnes, puis une bande sur deux. */
function rows(c: Ctx, head: string[], l: string[][], w: number, ink: Ink, part?: number[]): Make[] {
  const s = c.s,
    k = part ?? head.map(() => 1 / head.length),
    xs = k.map((_, i) => k.slice(0, i).reduce((a, v) => a + v, 0) * w);
  const line = (cells: string[], i: number, last: boolean) => () => {
    const q = cells.map((t, j) =>
        rich(s, xs[j] + 10, 5, t, phone() ? 26 : 22, k[j] * w - 14, ink, c.visit, j ? ink.text : ink.soft),
      ),
      h = Math.max(...q.map((r) => r.h)) + 10,
      b = box(c, w, h + (last ? 18 : 0));
    if (i % 2 === 0) b.add(s.add.rectangle(w / 2, h / 2, w, h, ink.band, ink.bandAlpha));
    b.add(q.flatMap((r) => r.l));
    return b;
  };
  const top = () => {
    const q = head.map((t, j) =>
        t ? rich(s, xs[j] + 10, 5, t, phone() ? 25 : 21, k[j] * w - 14, NIGHT, c.visit, '#ffe9b8') : { l: [], h: 0, w: 0 },
      ),
      h = Math.max(...q.map((r) => r.h)) + 10,
      b = box(c, w, h, [s.add.rectangle(w / 2, h / 2, w, h, ink === NIGHT ? 0x120d22 : 0x5a3216, ink === NIGHT ? 0.85 : 0.95)]);
    b.add(q.flatMap((r) => r.l));
    return b;
  };
  return [top, ...l.map((r, i) => line(r, i, i === l.length - 1))];
}

/** Cartes menant à d'autres pages, par rangées de même hauteur. */
function deck(c: Ctx, l: Card[], w: number): Make[] {
  const s = c.s,
    n = Math.max(1, Math.min(3, Math.floor((w + 14) / 350))),
    cw = (w - 14 * (n - 1)) / n,
    out: Make[] = [];
  for (let i = 0; i < l.length; i += n) {
    const set = l.slice(i, i + n);
    out.push(() => {
      const cells = set.map((q) => {
        const g = page(q.to)!,
          nm = txt(s, 104, 0, glue(g.name), phone() ? 28 : 25, {
            ox: 0,
            oy: 0,
            align: 'left',
            color: '#ffe9b8',
            wrap: cw - 124,
            spacing: 0,
          }),
          nt = q.note
            ? txt(s, 104, 0, glue(q.note), phone() ? 22 : 19, {
                ox: 0,
                oy: 0,
                align: 'left',
                color: '#d8ccf0',
                stroke: 3,
                wrap: cw - 124,
                spacing: 1,
              })
            : undefined;
        return { g, q, nm: fit(nm, cw - 120), nt: nt && fit(nt, cw - 120) };
      });
      const h = Math.max(104, ...cells.map((q) => q.nm.displayHeight + (q.nt?.displayHeight ?? 0) + 22)),
        b = box(c, w, h + 12);
      cells.forEach(({ g, q, nm, nt }, j) => {
        const x = j * (cw + 14),
          bg = slice(s, x + cw / 2, h / 2, cw, h, 'plate').setInteractive({ useHandCursor: true }),
          top = (h - nm.displayHeight - (nt?.displayHeight ?? 0)) / 2;
        bg.on('pointerup', () => !kitDrag.moved && c.visit(q.to))
          .on('pointerover', () => bg.setTint(0xffe6b0))
          .on('pointerout', () => bg.clearTint());
        nm.setPosition(x + 104, top);
        nt?.setPosition(x + 104, top + nm.displayHeight);
        b.add([bg, picture(s, x + 56, h / 2, 78, g.pic), nm]);
        if (nt) b.add(nt);
      });
      return b;
    });
  }
  const last = out.pop();
  if (last)
    out.push(() => {
      const b = last();
      return b.setSize(b.width, b.height + 8);
    });
  return out;
}

/** Affiche du jeu : la toile de l'écran-titre et son logo, encadrés. */
function cover(c: Ctx, w: number): Box {
  const s = c.s,
    h = 230,
    b = box(c, w, h + 16),
    sky = s.add.image(0, 0, 'title').setOrigin(0),
    k = (w - 24) / sky.width,
    top = 250;
  sky.setScale(k).setCrop(0, top, sky.width, (h - 24) / k);
  sky.setPosition(12, 12 - top * k);
  const logo = s.add.image(w / 2, h / 2 - 2, 'logo');
  return b.add([sky, logo.setScale((h - 30) / logo.height), slice(s, w / 2, h / 2, w, h, 'pic_frame')]);
}

/** Loupe dessinée : l'atlas n'en a pas. */
export const lens = (s: Phaser.Scene, x: number, y: number, r: number) =>
  s.add.container(x, y, [
    s.add
      .rectangle(r * 0.75, r * 0.75, r * 1.1, r * 0.42, 0xffe9b8)
      .setOrigin(0, 0.5)
      .setAngle(45),
    s.add.circle(0, 0, r, 0x120d22, 0.5).setStrokeStyle(r * 0.34, 0xffe9b8),
  ]);
/** Champ de recherche : il n'en a que l'apparence, la saisie se fait dans `searchBox`. */
export function field(s: Phaser.Scene, x: number, y: number, w: number, h: number, t: string, cb: () => void): Box {
  const b = s.add.container(x, y).setSize(w, h),
    bg = slice(s, w / 2, h / 2, w, h, 'inset').setInteractive({ useHandCursor: true });
  bg.on('pointerup', () => !kitDrag.moved && cb())
    .on('pointerover', () => bg.setTint(0xffe6b0))
    .on('pointerout', () => bg.clearTint());
  return b.add([bg, lens(s, 38, h / 2 - 4, h * 0.17), fit(txt(s, 70, h / 2 - 1, t, 23, { ox: 0, color: '#c9bcd8' }), w - 90)]);
}

/** Blocs d'une page, prêts à être créés l'un après l'autre. */
export function render(c: Ctx, l: Block[], w: number, ink: Ink = PAPER): Make[] {
  const s = c.s;
  return l.flatMap((q): Make[] => {
    switch (q.k) {
      case 'p':
        return [
          () => {
            const r = rich(s, 0, 0, q.t, big(25), w, ink, c.visit);
            return box(c, w, r.h + 14, r.l);
          },
        ];
      case 'h':
        return [
          () => {
            const x = q.icon ? 62 : 0,
              t = title(s, x, 20, glue(q.t), big(31), {
                ox: 0,
                oy: 0,
                align: 'left',
                color: ink.head,
                stroke: 0,
                shadow: false,
                wrap: w - x,
              }),
              h = Math.max(t.height, q.icon ? 54 : 0);
            t.y = 16 + (h - t.height) / 2;
            const b = box(c, w, h + 24, [t]);
            if (q.icon) b.add(icon(s, 26, 16 + h / 2, q.icon, 52));
            return b.setName(q.id ?? '');
          },
        ];
      case 'ul':
        return q.l.map((t, i) => () => {
          const r = rich(s, 40, 0, t, big(25), w - 40, ink, c.visit),
            mid = rowMid(r.l),
            b = box(c, w, r.h + (i === q.l.length - 1 ? 16 : 5), r.l);
          b.add(
            q.n
              ? txt(s, 30, mid, `${i + 1}.`, big(25), { ox: 1, color: ink.bold, stroke: 0, shadow: false })
              : gem(s, 18, mid, 11),
          );
          return b;
        });
      case 'kv':
        return [
          () => {
            const b = box(c, w, 0);
            let y = 0;
            if (q.name) {
              b.add(txt(s, 4, 4, q.name, big(25), { ox: 0, oy: 0, color: ink.bold, stroke: 0, shadow: false }));
              y = (b.list[0] as Phaser.GameObjects.Text).height + 6;
            }
            y = pairs(c, b, 0, y, w, q.l, ink);
            return b.setSize(w, y + 16);
          },
        ];
      case 'you':
        return [
          () => {
            const b = box(c, w, 0),
              top = txt(s, 62, 16, 'Dans votre partie', big(24), { ox: 0, oy: 0, color: '#ffd98a' }),
              y = pairs(c, b, 20, top.height + 24, w - 40, q.l, NIGHT) + 20;
            b.addAt(slice(s, w / 2, y / 2, w, y, 'plate'), 0);
            b.add([icon(s, 40, 16 + top.height / 2, 'up_tower', 40), top]);
            return b.setSize(w, y + 16);
          },
        ];
      case 'table':
        return rows(c, q.head, q.rows, w, ink, q.w);
      case 'cards':
        return deck(c, q.l, w);
      case 'links': {
        const n = Math.max(1, Math.floor(w / 300)),
          cw = w / n,
          out: Make[] = [];
        for (let i = 0; i < q.l.length; i += n)
          out.push(() => {
            const r = q.l.slice(i, i + n).map((id, j) => rich(s, j * cw + 6, 6, `[[${id}]]`, big(24), cw - 20, ink, c.visit));
            return box(
              c,
              w,
              Math.max(...r.map((t) => t.h)) + 14,
              r.flatMap((t) => t.l),
            );
          });
        return out;
      }
      case 'tip':
        return [
          () => {
            const g = c.menu && q.go,
              r = rich(s, 84, 14, q.t, big(24), w - (g ? 330 : 104), ink, c.visit),
              h = Math.max(g ? 96 : 72, r.h + 28);
            for (const o of r.l) (o as unknown as { y: number }).y += (h - 28 - r.h) / 2;
            const b = box(c, w, h + 16, [plaque(s, w, h, ink), icon(s, 44, h / 2, q.icon ?? 'book', 50), ...r.l]);
            if (g)
              b.add(
                new Button(s, w - 124, h / 2, 216, 72, { color: 'green', label: g.t, size: 23, cb: () => c.menu!(g.menu, g.o) }),
              );
            return b;
          },
        ];
      case 'daily':
        return [
          () => {
            let i = Math.floor(Math.random() * TIP_COUNT);
            const b = box(c, w, 10);
            const draw = () => {
              b.removeAll(true);
              const t = title(s, 84, 14, 'Le saviez-vous ?', 26, { ox: 0, oy: 0, color: ink.head, stroke: 0, shadow: false }),
                r = rich(s, 84, 18 + t.height, tipOfDay(i), big(24), w - 290, ink, c.visit),
                h = t.height + r.h + 34;
              b.add([plaque(s, w, h, ink), icon(s, 44, h / 2, 'up_tome', 56), t, ...r.l]);
              b.add(
                new Button(s, w - 98, h / 2, 156, 66, {
                  color: 'blue',
                  label: 'Une autre',
                  size: 22,
                  sfx: 'page',
                  cb: () => {
                    i++;
                    draw();
                    c.flow();
                  },
                }),
              );
              b.setSize(w, h + 18);
            };
            draw();
            return b;
          },
        ];
      case 'steps':
        return q.l.map((t, i) => () => {
          const r = rich(s, 62, 6, t.t, big(24), w - 70, ink, c.visit, t.done ? ink.soft : ink.text),
            h = Math.max(52, r.h + 12);
          for (const o of r.l) (o as unknown as { y: number }).y += (h - 12 - r.h) / 2;
          const b = box(c, w, h + (i === q.l.length - 1 ? 16 : 2));
          if (i % 2 === 0) b.add(s.add.rectangle(w / 2, h / 2, w, h, ink.band, ink.bandAlpha));
          return b.add([s.add.image(30, h / 2, 'ui', t.done ? 'check_on' : 'check_off').setDisplaySize(42, 42), ...r.l]);
        });
      case 'art':
        return [
          () => {
            const aw = Math.min(330, w * 0.36),
              ah = 380,
              b = box(c, w, 0);
            b.add(s.add.rectangle(aw / 2, ah / 2, aw - 16, ah - 16, 0x2a2048));
            later(
              c,
              b,
              aw / 2,
              ah / 2,
              () => {
                loadPortrait(s, q.hero);
                loadCard(s, HERO[q.hero].cls);
              },
              () => b.add([heroArt(s, aw / 2, ah / 2, aw - 16, ah - 16, q.hero), slice(s, aw / 2, ah / 2, aw, ah, 'pic_frame')]),
            );
            const y = pairs(c, b, aw + 24, 6, w - aw - 24, q.l, ink);
            return b.setSize(w, Math.max(ah, y) + 18);
          },
        ];
      case 'stage':
        return [
          () => {
            const aw = Math.min(460, q.l ? w * 0.42 : w * 0.6),
              ah = aw * 0.72,
              x = q.l ? 0 : (w - aw) / 2,
              b = box(c, w, 0),
              a = s.add.container(x, 0);
            b.add(a);
            a.add(s.add.rectangle(aw / 2, ah / 2, aw - 16, ah - 16, 0x2a2048));
            stage(c, a, q.unit, q.env, aw, ah);
            const y = q.l ? pairs(c, b, aw + 24, 4, w - aw - 24, q.l, ink) : 0;
            return b.setSize(w, Math.max(ah + (phone() && HERO[q.unit] ? 216 : 150), y) + 14);
          },
        ];
      case 'pic':
        return [
          () => {
            const aw = Math.min(620, w),
              ah = aw * 0.5,
              b = box(c, w, ah + 16),
              a = s.add.container((w - aw) / 2, 0);
            b.add(a);
            a.add(s.add.rectangle(aw / 2, ah / 2, aw - 16, ah - 16, 0x2a2048));
            later(
              c,
              a,
              aw / 2,
              ah / 2,
              () => {
                loadView(s, q.env);
                if (q.build) loadBuild(s, q.build);
              },
              () => {
                a.add(view(s, 'th:' + q.env, aw - 12, ah - 12).setPosition(aw / 2, ah / 2));
                if (q.build) {
                  const o = s.add.image(aw / 2, ah * 0.9, 'b:' + q.build).setOrigin(0.5, 1);
                  a.add([
                    s.add.image(aw / 2, ah * 0.88, 'pt', 'shadow').setDisplaySize(ah * 0.9, ah * 0.2),
                    o.setScale((ah * 0.82) / o.height),
                  ]);
                }
                a.add(slice(s, aw / 2, ah / 2, aw, ah, 'pic_frame'));
              },
            );
            return b;
          },
        ];
      case 'looks':
        return [
          () => {
            const n = w > 1000 ? 6 : 3,
              cw = w / n,
              b = box(c, w, 0),
              now = tier();
            for (let i = 0; i < 6; i++) {
              const x = cw * (i % n) + cw / 2,
                y = Math.floor(i / n) * (cw + 8);
              b.add(slice(s, x, y + cw / 2, cw - 8, cw - 8, i === now ? 'btn_gold' : 'plate'));
              b.add(icon(s, x, y + cw / 2 - 18, 'castle' + i, cw * 0.62, 'faces'));
              b.add(
                fit(
                  txt(s, x, y + cw - 42, i === now ? 'Le vôtre' : String(i + 1), 22, {
                    color: i === now ? '#ffe9b8' : '#c9bcd8',
                  }),
                  cw - 30,
                ),
              );
            }
            return b.setSize(w, Math.ceil(6 / n) * (cw + 8) + 10);
          },
        ];
      case 'calc':
        return [() => simulator(c, q, w)];
      case 'go':
        return c.menu
          ? [
              () =>
                box(c, w, 92, [
                  new Button(s, w / 2, 40, Math.min(460, w), 76, {
                    color: 'green',
                    label: q.t,
                    icon: 'g_play',
                    iconSize: 34,
                    size: 25,
                    cb: () => c.menu!(q.menu, q.o),
                  }),
                ]),
            ]
          : [];
      case 'cover':
        return [() => cover(c, w)];
      case 'find':
        return [() => box(c, w, 88, [field(s, 0, 0, w, 74, 'Chercher un héros, un ennemi, un mot…', c.find)])];
    }
  });
}
/** Milieu de la première ligne d'un texte posé par `rich`. */
const rowMid = (l: Phaser.GameObjects.GameObject[]) => {
  const t = l.find((o) => o instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text;
  return t.y + 4 + t.style.getTextMetrics().fontSize / 2;
};
