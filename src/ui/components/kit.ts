import Phaser from 'phaser';
import { bus } from '../../core/events';
import type { Cost, Resource } from '../../data/types';
import { RES, canPay } from '../../systems/economy';
import { num } from '../../utils/format';

/** Briques d'interface : toutes reposent sur l'atlas `ui` (9-slice peints) et l'atlas `icons`. */
type GO = Phaser.GameObjects.GameObject;
export type Box = Phaser.GameObjects.Container;
export const FONT = '"Lilita One", "Arial Black", sans-serif';
export const TITLE = '"Cinzel", Georgia, serif';
export interface TxtOpt {
  color?: string;
  stroke?: number;
  strokeColor?: string;
  align?: 'left' | 'center' | 'right';
  ox?: number;
  oy?: number;
  wrap?: number;
  font?: string;
  weight?: string;
  shadow?: boolean;
  spacing?: number;
}

/** Sur un écran de téléphone, les petits textes grossissent (15 px logiques deviennent 21) pour rester lisibles. */
const phone = () => Math.min(window.innerHeight, window.innerWidth) < 520;
export const legible = (size: number) => (phone() && size < 27 ? size + (27 - size) * 0.5 : size);

export function txt(s: Phaser.Scene, x: number, y: number, t: string, size: number, o: TxtOpt = {}) {
  size = legible(size);
  const T = s.add.text(x, y, t, {
    fontFamily: o.font ?? FONT,
    fontSize: size + 'px',
    color: o.color ?? '#fff6e0',
    align: o.align ?? 'center',
    fontStyle: o.weight,
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: false } : undefined,
    lineSpacing: o.spacing ?? 2,
    padding: { x: 4, y: 4 },
  });
  const st = o.stroke ?? Math.max(3, size * 0.16);
  if (st) T.setStroke(o.strokeColor ?? '#1a0f1e', st);
  if (o.shadow !== false) T.setShadow(0, Math.max(2, size * 0.07), '#0a0610', 0, true, true);
  return T.setOrigin(o.ox ?? 0.5, o.oy ?? 0.5);
}
/** Réduit un texte pour qu'il tienne dans `w`. */
export const fit = (t: Phaser.GameObjects.Text, w: number) => {
  t.setScale(1);
  if (t.width > w) t.setScale(w / t.width);
  return t;
};
export const title = (s: Phaser.Scene, x: number, y: number, t: string, size: number, o: TxtOpt = {}) =>
  txt(s, x, y, t, size, { font: TITLE, weight: '900', color: '#fff3cf', ...o });

export function icon(s: Phaser.Scene, x: number, y: number, frame: string, size: number, atlas = 'icons') {
  const i = s.add.image(x, y, atlas, frame);
  return i.setScale(size / Math.max(i.width, i.height));
}
const MARG: Record<string, [number, number, number, number]> = {};
export function slice(s: Phaser.Scene, x: number, y: number, w: number, h: number, frame: string) {
  if (!MARG[frame]) {
    const d = s.cache.json.get('uijson')?.[frame];
    MARG[frame] = d?.slice ?? [20, 20, 20, 20];
  }
  const m = MARG[frame];
  const f = s.textures.getFrame('ui', frame);
  const kx = Math.min(1, w / (m[0] + m[1] + 1)),
    ky = Math.min(1, h / (m[2] + m[3] + 1)),
    k = Math.min(kx, ky);
  // cadre plus petit que ses marges : on dessine à l'échelle 1/k puis on réduit, pour garder des coins intacts
  const n = s.add.nineslice(
    x,
    y,
    'ui',
    frame,
    k < 1 ? w / k : w,
    k < 1 ? h / k : h,
    m[0],
    Math.min(m[1], f.realWidth - m[0] - 1),
    m[2],
    Math.min(m[3], f.realHeight - m[2] - 1),
  );
  return k < 1 ? n.setScale(k) : n;
}
export const img = (s: Phaser.Scene, x: number, y: number, frame: string) => s.add.image(x, y, 'ui', frame);

// ------------------------------------------------------------------ boutons
export type BtnColor = 'green' | 'gold' | 'blue' | 'red' | 'grey' | 'purple';
export interface BtnOpt {
  color?: BtnColor;
  label?: string;
  icon?: string;
  size?: number;
  iconSize?: number;
  sub?: string;
  cb?: () => void;
  sfx?: string;
  /** achat en série tant que le doigt reste posé ; la clé reconnaît le bouton quand l'écran se redessine après chaque achat */
  hold?: string;
  cost?: Cost;
  /** ressources rendues par l'action, affichées avec un « + » */
  gain?: Cost;
  round?: boolean;
  atlas?: string;
  costSize?: number;
}

/**
 * Appui prolongé. Chaque achat redessine l'écran, donc détruit le bouton pressé : c'est ici, et non dans le bouton,
 * que vit la répétition, et le bouton recréé sous la même clé prend le relais.
 */
const held = {
  key: '',
  n: 0,
  b: undefined as Button | undefined,
  p: undefined as Phaser.Input.Pointer | undefined,
  t: undefined as Phaser.Time.TimerEvent | undefined,
  start(b: Button, p: Phaser.Input.Pointer) {
    this.stop();
    this.key = b.o.hold!;
    this.b = b;
    this.p = p;
    this.n = 0;
    this.next(380);
  },
  next(ms: number) {
    // le bouton peut disparaître avec l'achat : niveau maximal atteint, menu refermé
    if (!this.b?.active) return this.stop();
    this.t = this.b.scene.time.delayedCall(ms, () => this.beat());
  },
  beat() {
    const b = this.b,
      p = this.p;
    if (!b?.active || !p?.isDown || !b.enabled || !b.under(p) || kitDrag.moved || !(b.costBox?.refresh() ?? true))
      return this.stop();
    this.n++;
    bus.emit('sfx', b.o.sfx ?? 'click', 0.5);
    b.o.cb?.();
    this.next(85);
  },
  stop() {
    this.t?.remove();
    this.t = this.b = undefined;
    this.key = '';
  },
};

export class Button extends Phaser.GameObjects.Container {
  bg: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
  ic?: Phaser.GameObjects.Image;
  private body2: Box;
  enabled = true;
  color: BtnColor;
  costBox?: CostView;
  private down = false;
  constructor(
    s: Phaser.Scene,
    x: number,
    y: number,
    public w: number,
    public h: number,
    public o: BtnOpt,
  ) {
    super(s, x, y);
    s.add.existing(this);
    this.color = o.color ?? 'green';
    this.body2 = s.add.container(0, 0);
    this.add(this.body2);
    this.bg = o.round ? img(s, 0, 0, 'round_' + this.color).setDisplaySize(w, h) : slice(s, 0, 0, w, h, 'btn_' + this.color);
    this.body2.add(this.bg);
    const fs = o.size ?? Math.min(34, h * 0.38);
    const hasCost = !!(o.cost ?? o.gain);
    if (o.round) {
      if (o.icon) this.body2.add((this.ic = icon(s, 0, -2, o.icon, o.iconSize ?? w * 0.56, o.atlas)));
      if (o.label) this.body2.add((this.label = txt(s, 0, h * 0.5 + 6, o.label, o.size ?? 20)));
    } else {
      const ly = hasCost ? -h * 0.15 : o.sub ? -h * 0.1 : -2;
      if (o.label) this.body2.add((this.label = txt(s, 0, ly, o.label, fs)));
      if (o.icon) {
        const is = o.iconSize ?? h * 0.62;
        this.body2.add((this.ic = icon(s, 0, -2, o.icon, is, o.atlas)));
        if (this.label) {
          const tw = Math.min(this.label.width, w - is - 46);
          fit(this.label, w - is - 46);
          const tot = tw + is + 8;
          this.ic.x = -tot / 2 + is / 2;
          this.label.x = -tot / 2 + is + 8 + tw / 2;
        }
      } else if (this.label) fit(this.label, w - 40);
      if (hasCost) {
        this.costBox = new CostView(s, 0, h * 0.2, (o.cost ?? o.gain)!, o.costSize ?? Math.min(24, h * 0.28), !!o.gain);
        this.body2.add(this.costBox);
      }
      if (o.sub) this.body2.add(txt(s, 0, h * 0.22, o.sub, fs * 0.6, { color: '#ffeebb' }));
    }
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.enabled) {
        bus.emit('sfx', 'deny');
        return;
      }
      this.down = true;
      s.tweens.add({ targets: this.body2, scale: 0.92, y: 3, duration: 60 });
      if (o.hold) held.start(this, p);
    });
    const release = (fire: boolean) => {
      if (!this.down) return;
      const series = !!o.hold && held.key === o.hold && held.n > 0;
      this.down = false;
      if (o.hold) held.stop();
      s.tweens.add({ targets: this.body2, scale: 1, y: 0, duration: 130, ease: 'Back.easeOut' });
      if (fire && !series && !kitDrag.moved) {
        bus.emit('sfx', o.sfx ?? 'click');
        o.cb?.();
      }
    };
    this.on('pointerup', () => release(true));
    this.on('pointerout', () => {
      release(false);
      this.body2.setScale(1);
    });
    this.on('pointerover', () => {
      if (this.enabled && !s.sys.game.device.input.touch) s.tweens.add({ targets: this.body2, scale: 1.04, duration: 90 });
    });
    // recréé sous le doigt pendant un appui prolongé : il reprend l'état enfoncé de son prédécesseur
    if (o.hold && held.key === o.hold && held.p?.isDown) {
      held.b = this;
      this.down = true;
      this.body2.setScale(0.92).y = 3;
    }
  }
  /** Le pointeur est-il encore au-dessus du bouton ? */
  under(p: Phaser.Input.Pointer) {
    const m = this.getWorldTransformMatrix();
    return (
      Math.abs(p.worldX - m.tx) < (this.w / 2) * Math.abs(m.scaleX) + 12 &&
      Math.abs(p.worldY - m.ty) < (this.h / 2) * Math.abs(m.scaleY) + 12
    );
  }
  setColor(c: BtnColor) {
    if (c === this.color) return this;
    this.color = c;
    if (this.o.round) (this.bg as Phaser.GameObjects.Image).setFrame('round_' + c);
    else this.bg.setTexture('ui', 'btn_' + c);
    return this;
  }
  setLabel(t: string) {
    this.label?.setText(t);
    if (this.label && !this.o.icon) fit(this.label, this.w - 40);
    return this;
  }
  setEnabled(v: boolean) {
    this.enabled = v;
    this.body2.setAlpha(v ? 1 : 0.55);
    return this;
  }
  setCost(c: Cost) {
    this.costBox?.set(c);
    return this;
  }
  refreshCost() {
    const ok = this.costBox?.refresh() ?? true;
    this.setColor(ok ? (this.o.color ?? 'green') : 'grey');
    return ok;
  }
}
/** État partagé du glisser : évite de déclencher un bouton en faisant défiler une liste. */
export const kitDrag = { moved: false };

export class CostView extends Phaser.GameObjects.Container {
  constructor(
    s: Phaser.Scene,
    x: number,
    y: number,
    public cost: Cost,
    public size: number,
    public gain = false,
  ) {
    super(s, x, y);
    s.add.existing(this);
    this.set(cost);
  }
  set(c: Cost) {
    this.cost = c;
    this.removeAll(true);
    const ks = (Object.keys(c) as Resource[]).filter((k) => (c[k] ?? 0) > 0);
    if (!ks.length) {
      this.add(txt(this.scene, 0, 0, 'Gratuit', this.size));
      return this;
    }
    let x = 0;
    const ob: GO[] = [];
    for (const k of ks) {
      const i = icon(this.scene, x + this.size * 0.65, 0, RES[k].icon, this.size * 1.35);
      const t = txt(this.scene, x + this.size * 1.45, 0, (this.gain ? '+' : '') + num(c[k]!), this.size, { ox: 0 });
      t.setName(k);
      ob.push(i, t);
      x += this.size * 1.5 + t.width + 8;
    }
    ob.forEach((o: any) => {
      o.x -= (x - 8) / 2;
    });
    this.add(ob);
    this.refresh();
    return this;
  }
  refresh() {
    this.each((o: any) => {
      if (o.name) {
        const k = o.name as Resource;
        o.setColor(this.gain || canPay({ [k]: this.cost[k] }) ? '#ffffff' : '#ff9a8a');
      }
    });
    return this.gain || canPay(this.cost);
  }
}

// ------------------------------------------------------------------ barres
export class Bar extends Phaser.GameObjects.Container {
  private f: Phaser.GameObjects.NineSlice;
  private v = 1;
  label?: Phaser.GameObjects.Text;
  private iw: number;
  constructor(
    s: Phaser.Scene,
    x: number,
    y: number,
    public w: number,
    h: number,
    fill: string,
    text = true,
  ) {
    super(s, x, y);
    s.add.existing(this);
    const back = slice(s, 0, 0, w, h, 'bar_back');
    const k = h / 52;
    this.iw = w - 22 * k;
    this.f = s.add
      .nineslice(-this.iw / 2, 0, 'ui', 'fill_' + fill, Math.max(30, this.iw / k), 30, 14, 14, 14, 14)
      .setOrigin(0, 0.5)
      .setScale(k);
    this.add([back, this.f, slice(s, 0, 0, w, h, 'bar_frame')]);
    if (text) this.add((this.label = txt(s, 0, -1, '', h * 0.44)));
    this.set(1);
    (this as any).k = k;
  }
  set(v: number, t?: string) {
    v = Phaser.Math.Clamp(v, 0, 1);
    this.v = v;
    const k = this.f.scaleY;
    const w = Math.max(30, (this.iw / k) * v);
    this.f.setVisible(v > 0.004);
    this.f.setSize(w, 30);
    if (t !== undefined) this.label?.setText(t);
    return this;
  }
  get value() {
    return this.v;
  }
}

// ------------------------------------------------------------------ zone défilante
export class Scroll extends Phaser.GameObjects.Container {
  content: Box;
  private vy = 0;
  private max = 0;
  private mask2: Phaser.GameObjects.Graphics;
  private drag = false;
  private lastY = 0;
  private thumb: Phaser.GameObjects.NineSlice;
  private zone: Phaser.GameObjects.Zone;
  private subs: (() => void)[] = [];
  private startY = 0;
  constructor(
    s: Phaser.Scene,
    x: number,
    y: number,
    public w: number,
    public h: number,
  ) {
    super(s, x, y);
    s.add.existing(this);
    this.zone = s.add.zone(0, 0, w, h).setOrigin(0).setInteractive();
    this.content = s.add.container(0, 0);
    this.add([this.zone, this.content]);
    this.mask2 = s.make.graphics({}, false);
    this.content.setMask(this.mask2.createGeometryMask());
    this.thumb = slice(s, w - 2, 0, 14, 60, 'btn_gold').setOrigin(0.5, 0);
    this.add(this.thumb);
    const pd = (p: Phaser.Input.Pointer) => {
      if (!this.active || !this.visible || !this.inside(p)) return;
      this.drag = true;
      kitDrag.moved = false;
      this.lastY = p.y;
      this.startY = p.y;
      this.vy = 0;
    };
    const pm = (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      const d = (p.y - this.lastY) / this.sy();
      this.lastY = p.y;
      if (Math.abs(p.y - this.startY) > 9) kitDrag.moved = true;
      if (kitDrag.moved) {
        this.by(d);
        this.vy = d;
      }
    };
    const pu = () => {
      this.drag = false;
      s.time.delayedCall(1, () => {
        kitDrag.moved = false;
      });
    };
    const wh = (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.active && this.visible && this.inside(p)) {
        this.vy = 0;
        this.by(-dy * 0.7);
      }
    };
    const up = () => {
      if (!this.active) return;
      if (!this.drag && Math.abs(this.vy) > 0.2) {
        this.by(this.vy);
        this.vy *= 0.93;
      }
      this.place();
    };
    s.input.on('pointerdown', pd);
    s.input.on('pointermove', pm);
    s.input.on('pointerup', pu);
    s.input.on('wheel', wh);
    s.events.on('update', up);
    this.subs = [
      () => s.input.off('pointerdown', pd),
      () => s.input.off('pointermove', pm),
      () => s.input.off('pointerup', pu),
      () => s.input.off('wheel', wh),
      () => s.events.off('update', up),
    ];
    this.once('destroy', () => {
      this.subs.forEach((f) => f());
      this.mask2.destroy();
    });
  }
  private sy() {
    return this.getWorldTransformMatrix().scaleY * this.scene.cameras.main.zoom;
  }
  private inside(p: Phaser.Input.Pointer) {
    const m = this.getWorldTransformMatrix();
    return p.worldX >= m.tx && p.worldX <= m.tx + this.w * m.scaleX && p.worldY >= m.ty && p.worldY <= m.ty + this.h * m.scaleY;
  }
  private place() {
    const m = this.getWorldTransformMatrix();
    this.mask2
      .clear()
      .fillStyle(0xffffff)
      .fillRect(m.tx, m.ty, this.w * m.scaleX, this.h * m.scaleY);
    const y0 = -this.content.y;
    for (const o of this.content.list as any[]) {
      const h = o.height || 200;
      o.setVisible(o.y + h > y0 - 20 && o.y - h < y0 + this.h + 20);
    }
  }
  by(d: number) {
    this.content.y = Phaser.Math.Clamp(this.content.y + d, -this.max, 0);
    this.bar();
  }
  private bar() {
    const show = this.max > 4;
    this.thumb.setVisible(show);
    if (show) {
      const th = Math.max(50, (this.h * this.h) / (this.h + this.max));
      this.thumb.setScale(1);
      this.thumb.setSize(60, th / 0.24).setScale(0.24);
      this.thumb.y = (this.h - th) * (-this.content.y / this.max);
    }
  }
  setHeight(h: number, keep = true) {
    this.max = Math.max(0, h - this.h);
    this.content.y = keep ? Phaser.Math.Clamp(this.content.y, -this.max, 0) : 0;
    this.bar();
    this.place();
    this.content.list.forEach((o) => this.fence(o));
    return this;
  }
  /** Le masque cache les éléments qui dépassent mais ne bloque pas les clics : chaque zone sensible vérifie donc qu'elle est visible. */
  fence(o: GO) {
    (o as Box).list?.forEach((q) => this.fence(q));
    const i = o.input as (Phaser.Types.Input.InteractiveObject & { fenced?: boolean }) | null;
    if (!i || i.fenced) return;
    i.fenced = true;
    const test = i.hitAreaCallback;
    i.hitAreaCallback = (area: any, x: number, y: number, g: any) => {
      const m = g.getWorldTransformMatrix(),
        wy = m.transformPoint(x - g.displayOriginX, y - g.displayOriginY).y,
        z = this.getWorldTransformMatrix();
      return wy >= z.ty && wy <= z.ty + this.h * z.scaleY && test(area, x, y, g);
    };
  }
  clear() {
    this.content.removeAll(true);
    return this;
  }
}

// ------------------------------------------------------------------ fenêtre
export class Window extends Phaser.GameObjects.Container {
  body2: Box;
  constructor(
    s: Phaser.Scene,
    public w: number,
    public h: number,
    name: string,
    onClose?: () => void,
    ic?: string,
  ) {
    super(s, s.scale.width / 2, s.scale.height / 2 + 14);
    s.add.existing(this);
    const t = s.add.tileSprite(0, 0, w - 50, h - 50, 'tex_velvet').setTint(0xb8c0e8);
    const sh = s.add
      .image(0, 0, 'pt', 'glow')
      .setDisplaySize(w * 1.5, h * 1.5)
      .setTint(0x8fa8ff)
      .setAlpha(0.1);
    this.add([t, sh, slice(s, 0, 0, w + 10, h + 10, 'win_frame')]);
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      this.add(img(s, sx * (w / 2 - 58), sy * (h / 2 - 58), 'win_corner').setFlip(sx > 0, sy > 0));
    this.body2 = s.add.container(0, 0);
    this.add(this.body2);
    const nt = title(s, 0, -h / 2 + 6 + 2, name, 42);
    const rw = Math.max(460, nt.width + 260);
    this.add(slice(s, 0, -h / 2 + 14, rw, 110, 'ribbon_red'));
    this.add(nt);
    if (ic) {
      this.add(icon(s, -nt.width / 2 - 44, -h / 2 + 6, ic, 66));
    }
    if (onClose)
      this.add(
        new Button(s, w / 2 - 22, -h / 2 + 22, 84, 84, {
          round: true,
          color: 'red',
          icon: 'g_close',
          iconSize: 36,
          cb: onClose,
          sfx: 'close',
        }),
      );
    this.setAlpha(0).setScale(0.94);
    s.tweens.add({ targets: this, alpha: 1, scale: 1, duration: 190, ease: 'Back.easeOut' });
  }
  put(...o: GO[]) {
    this.body2.add(o);
    return this;
  }
}
export function veil(s: Phaser.Scene, a = 0.62, cb?: () => void) {
  const g = s.add.rectangle(0, 0, s.scale.width, s.scale.height, 0x07040f, a).setOrigin(0).setInteractive();
  if (cb) g.on('pointerup', cb);
  return g;
}

/** Vignette de rareté + icône + niveau (équipements, butin). */
export function itemSlot(
  s: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  rarity: string,
  ic?: string,
  lvl?: number,
  atlas = 'icons',
) {
  const c = s.add.container(x, y);
  c.add(img(s, 0, 0, 'slot_' + rarity).setDisplaySize(size, size));
  if (ic) c.add(icon(s, 0, -1, ic, size * 0.66, atlas));
  if (lvl) c.add(txt(s, size * 0.36, size * 0.32, String(lvl), size * 0.22, { ox: 1 }));
  return c;
}
/** Portrait rond-carré d'un héros (visage recadré) dans son cadre de rareté. */
export function face(s: Phaser.Scene, x: number, y: number, size: number, id: string, rarity: string, lvl?: number) {
  const c = s.add.container(x, y);
  c.add(img(s, 0, 0, 'slot_' + rarity).setDisplaySize(size, size));
  c.add(s.add.image(0, -size * 0.01, 'faces', id).setDisplaySize(size * 0.8, size * 0.8));
  if (lvl) {
    c.add(txt(s, 0, size * 0.36, 'Niv. ' + lvl, size * 0.17));
  }
  return c;
}
export function stars(s: Phaser.Scene, x: number, y: number, n: number, size: number, max = 5) {
  const c = s.add.container(x, y);
  for (let i = 0; i < max; i++)
    c.add(
      icon(s, (i - (max - 1) / 2) * size * 0.92, 0, 'xp', size)
        .setTint(i < n ? 0xffffff : 0x2a2440)
        .setAlpha(i < n ? 1 : 0.75),
    );
  return c;
}
