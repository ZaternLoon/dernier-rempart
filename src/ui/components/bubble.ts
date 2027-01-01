import type Phaser from 'phaser';
import { Tip, tipOf } from '../tips';
import { Box, fit, icon, kitDrag, phone, slice, title, txt } from './kit';

type GO = Phaser.GameObjects.GameObject;
type Rect = [x0: number, y0: number, x1: number, y1: number];
const DEPTH = 320, // au-dessus des fenêtres et des messages
  EDGE = 10, // distance minimale au bord de l'écran
  GAP = 12, // distance à l'élément décrit
  PAD = 28,
  BEAT = 70; // ms entre deux lectures

/** Rectangle occupé par un objet, à l'écran. */
function bounds(o: any): Rect {
  const m = o.getWorldTransformMatrix(),
    a = m.transformPoint(-o.displayOriginX, -o.displayOriginY),
    z = m.transformPoint(o.width - o.displayOriginX, o.height - o.displayOriginY);
  return [a.x, a.y, z.x, z.y];
}

/**
 * Infobulles (`tips.ts`) : au survol avec une souris, à l'appui avec un doigt, puis jusqu'à l'appui suivant.
 * La zone sous le pointeur est relue en continu et non à ses seuls mouvements : un menu redessiné après un achat
 * retrouve sa bulle, avec les nouveaux chiffres, et une fenêtre qui s'ouvre par-dessus la fait disparaître.
 * En revanche, ce qui vient se placer sous une souris immobile n'ouvre rien : il faut la déplacer.
 * La bulle elle-même ne reçoit aucun clic.
 */
export class Bubble {
  private box?: Box;
  private p?: Phaser.Input.Pointer;
  private finger = false;
  private pressed?: GO;
  /** élément décrit, sa place et le contenu déjà dessiné */
  private at = '';
  private said = '';
  private x = 0;
  private wait = '';
  private since = 0;
  /** temps écoulé depuis que la souris a bougé ou que la liste a défilé ; un clic le met à l'infini */
  private idle = 0;
  private acc = 0;
  constructor(private s: Phaser.Scene) {
    const i = s.input;
    i.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      if (this.finger) this.hide();
      this.finger = false;
      this.p = p;
      this.idle = 0;
    });
    i.on('wheel', () => (this.idle = 0));
    i.on('gameout', () => {
      if (!this.finger) this.leave();
    });
    i.on('pointerdown', (p: Phaser.Input.Pointer, over: GO[]) => {
      if (!p.wasTouch) {
        this.idle = Infinity;
        return;
      }
      const was = this.box && this.at,
        t = tipOf(over[0]);
      this.leave();
      // décidé avant que l'appui n'agisse : un achat réussi ne doit pas ouvrir la bulle du suivant
      this.pressed = t && (t.tap?.() ?? true) && this.place(over[0]) !== was ? over[0] : undefined;
    });
    i.on('pointerup', (p: Phaser.Input.Pointer, over: GO[]) => {
      if (!p.wasTouch || !this.pressed || over[0] !== this.pressed || kitDrag.moved || p.getDistance() > 24) return;
      this.pressed = undefined;
      this.p = p;
      this.finger = true;
      this.acc = BEAT;
    });
    // en début d'image : ce que l'image précédente a redessiné est alors peint et sensible
    const beat = (_t: number, ms: number) => this.update(ms);
    s.events.on('preupdate', beat);
    s.events.once('shutdown', () => s.events.off('preupdate', beat));
  }
  /** Clé d'un élément : sa position. Un menu redessiné à l'identique garde ainsi la bulle au même endroit. */
  private place(o: GO) {
    const t = tipOf(o)!;
    return bounds(t.at?.active ? t.at : o)
      .map((v) => Math.round(v / 2))
      .join();
  }
  private leave() {
    this.p = this.pressed = undefined;
    this.hide();
  }
  hide() {
    this.box?.destroy();
    this.box = undefined;
    this.at = this.said = this.wait = '';
  }
  get open() {
    return !!this.box;
  }
  private update(ms: number) {
    this.acc += ms;
    this.since += ms;
    this.idle += ms;
    if (!this.p || this.acc < BEAT) return;
    // élément recréé par le dernier clic et pas encore peint : son rang est inconnu, l'image suivante le donnera
    const over = this.s.input.hitTestPointer(this.p),
      rank = new Map(over.map((o) => [o, this.p!.camera.renderList.indexOf(o)]));
    if (over.some((o) => rank.get(o)! < 0) && this.acc < 4 * BEAT) return;
    this.acc = 0;
    this.look(over.sort((a, b) => rank.get(b)! - rank.get(a)!)[0]);
  }
  private look(o?: GO) {
    const p = this.p!,
      t = tipOf(o);
    if (!o || !t || (p.isDown && kitDrag.moved)) return this.finger ? this.leave() : this.hide();
    const at = this.place(o);
    // la souris qui ne fait que passer n'ouvre rien ; d'un élément à son voisin, la bulle suit sans attendre
    if (!this.finger && at !== this.at) {
      if (at !== this.wait) {
        if (this.idle > 400) return this.hide();
        this.wait = at;
        this.since = 0;
      }
      if (!this.box && this.since < 120) return;
    }
    this.describe(o, p.worldX, p.worldY);
  }
  /** Ouvre ou met à jour la bulle d'un élément, pour un pointeur en (x, y). */
  describe(o: GO, x: number, y: number) {
    const t = tipOf(o)!,
      at = this.place(o),
      c = t.f(),
      said = JSON.stringify(c),
      fresh = at !== this.at;
    if (!fresh && said === this.said) return;
    if (fresh) this.x = x; // la bulle ne suit pas les petits mouvements de la souris
    this.show(c, bounds(t.at?.active ? t.at : o), this.x, y, fresh);
    this.at = at;
    this.said = said;
  }

  /** Dessine la bulle près du rectangle `r`, à la verticale du pointeur (x, y). */
  private show(t: Tip, r: Rect, x: number, y: number, fresh: boolean) {
    const s = this.s,
      big = phone(),
      W = s.scale.width,
      H = s.scale.height,
      max = Math.min(big ? 720 : 600, W - 2 * (EDGE + PAD));
    this.box?.destroy();
    const c = (this.box = s.add.container(0, 0).setDepth(DEPTH).setName('bulle'));
    // chaque ligne : ses textes, sa largeur naturelle, et sa mise en place une fois la largeur de la bulle connue
    const rows: { h: number; w: number; put: (y: number, w: number) => void }[] = [];
    const centered = (q: Phaser.GameObjects.Text, ic?: Phaser.GameObjects.Image) => {
      const iw = ic ? ic.displayWidth + 8 : 0;
      fit(q, max - iw);
      rows.push({
        h: q.displayHeight - 8,
        w: q.displayWidth + iw,
        put: (y) => {
          q.setPosition(iw / 2, y);
          ic?.setPosition(-q.displayWidth / 2 - 4, y);
          c.add(ic ? [ic, q] : q);
        },
      });
    };
    centered(title(s, 0, 0, t.name, 27, { color: t.color ?? '#ffd98a' }), t.icon ? icon(s, 0, 0, t.icon, 44) : undefined);
    if (t.sub) centered(txt(s, 0, 0, t.sub, 19, { color: '#c9bcd8', stroke: 3 }));
    if (t.big) centered(txt(s, 0, 0, t.big, 38));
    const list = (t.lines ?? []).some((l) => Array.isArray(l) || (typeof l === 'object' && 'head' in l));
    for (const l of t.lines ?? []) {
      if (Array.isArray(l)) {
        const k = txt(s, 0, 0, l[0], 21, { ox: 0, color: '#c9bcd8', stroke: 3 }),
          v = fit(txt(s, 0, 0, l[1], 21, { ox: 1, color: l[2] ?? '#ffe9b8', stroke: 3 }), max - k.width - 26);
        rows.push({
          h: k.height - 9,
          w: k.width + v.displayWidth + 26,
          put: (y, w) => {
            k.setPosition(-w / 2, y);
            v.setPosition(w / 2, y);
            c.add([k, v]);
          },
        });
      } else {
        const head = typeof l === 'object' && 'head' in l,
          q = txt(s, 0, 0, typeof l === 'string' ? l : 'head' in l ? l.head : l.text, head ? 21 : 20, {
            ox: list ? 0 : 0.5,
            align: list ? 'left' : 'center',
            wrap: max,
            color: typeof l === 'string' ? '#fff6e0' : 'head' in l ? '#ffd98a' : l.color,
            stroke: 3,
          });
        rows.push({
          h: q.height - 9 + (head ? 12 : 0),
          w: q.width,
          put: (y, w) => {
            q.setPosition(list ? -w / 2 : 0, y + (head ? 6 : 0));
            c.add(q);
          },
        });
      }
    }
    const w = Math.max(190, ...rows.map((q) => q.w)),
      h = rows.reduce((a, q) => a + q.h, 0) + 2 * PAD - 10,
      bw = w + 2 * PAD;
    c.add(slice(s, 0, 0, bw, h, 'plate'));
    let yy = -h / 2 + PAD - 5;
    for (const q of rows) {
      q.put(yy + q.h / 2, w);
      yy += q.h;
    }
    // au-dessus, au-dessous, sinon sur un côté ; faute de place, du côté du pointeur où il en reste le plus
    const k = Math.min(1, (H - 2 * EDGE) / h),
      hw = (bw * k) / 2,
      hh = (h * k) / 2,
      cx = Math.min(W - EDGE - hw, Math.max(EDGE + hw, x)),
      cy = Math.min(H - EDGE - hh, Math.max(EDGE + hh, y));
    const at =
      r[1] - GAP - 2 * hh >= EDGE
        ? [cx, r[1] - GAP - hh]
        : r[3] + GAP + 2 * hh <= H - EDGE
          ? [cx, r[3] + GAP + hh]
          : r[0] - GAP - 2 * hw >= EDGE
            ? [r[0] - GAP - hw, cy]
            : r[2] + GAP + 2 * hw <= W - EDGE
              ? [r[2] + GAP + hw, cy]
              : [x > W / 2 ? Math.max(EDGE + hw, x - 40 - hw) : Math.min(W - EDGE - hw, x + 40 + hw), cy];
    c.setPosition(at[0], at[1]).setScale(k);
    if (fresh) {
      c.setAlpha(0);
      s.tweens.add({ targets: c, alpha: 1, duration: 110 });
    }
  }
}
