import type Phaser from 'phaser';
import { COLONIES, COLONY_MAX, ColonyDef } from '../../data/colonies';
import { ENVS } from '../../data/environments';
import { S } from '../../systems/save';
import { RES, buyColony, collect, colonyCap, colonyRate } from '../../systems/economy';
import { bus } from '../../core/events';
import { num } from '../../utils/format';
import { Bar, Box, Button, fit, icon, img, slice, title, txt } from '../components/kit';
import { Menu } from './menu';
import type { Resource } from '../../data/types';

/** Carte du royaume : huit colonies à fonder, développer et récolter. */
export class ColoniesMenu extends Menu {
  private map: Box;
  private det: Box;
  private sel: string;
  private readonly dw = 470;
  private stock?: Bar;
  private bubbles: { c: ColonyDef; t: Phaser.GameObjects.Text; b: Box }[] = [];
  constructor(s: Phaser.Scene) {
    super(s, 'Colonies', 'house');
    this.sel = COLONIES.find((c) => !S().colonies[c.id])?.id ?? 'ferme';
    this.map = s.add.container(this.L, this.T);
    this.det = s.add.container(this.R - this.dw, this.T);
    this.put(this.map, slice(s, this.R - this.dw / 2, (this.T + this.B) / 2, this.dw, this.B - this.T, 'plate'), this.det);
    this.drawMap();
    this.detail();
    this.on('colony', () => this.soon('map', () => this.drawMap()));
    for (const e of ['colony', 'res']) this.on(e, () => this.soon('detail', () => this.detail()));
    const tick = s.time.addEvent({ delay: 1000, loop: true, callback: () => this.refresh() });
    this.win.once('destroy', () => tick.remove());
  }

  private drawMap() {
    const s = this.s,
      c = this.map,
      W = this.w - 104 - this.dw - 26,
      H = this.B - this.T;
    c.removeAll(true);
    this.bubbles = [];
    const m = s.add.image(0, 0, 'map').setOrigin(0);
    const k = Math.max(W / m.width, H / m.height),
      cw = W / k,
      ch = H / k,
      cx = (m.width - cw) / 2,
      cy = (m.height - ch) / 2;
    m.setScale(k)
      .setCrop(cx, cy, cw, ch)
      .setPosition(-cx * k, -cy * k);
    c.add([m, slice(s, W / 2, H / 2, W + 20, H + 20, 'pic_frame')]);
    // carte étroite (4:3) : bâtiments plus petits, pour que les étiquettes restent lisibles
    const f = Math.min(1, W / 1000),
      r = 75 * f;
    for (const q of COLONIES) {
      const x = Math.min(W - 90, Math.max(90, q.x * W)),
        y = Math.min(H - 96, Math.max(96, q.y * H)),
        l = S().colonies[q.id] ?? 0,
        open = S().best >= q.unlock,
        on = q.id === this.sel;
      if (on)
        c.add(
          s.add
            .image(x, y + 30, 'pt', 'glow')
            .setDisplaySize(300, 230)
            .setTint(0xffe9a0)
            .setBlendMode('ADD'),
        );
      const b = s.add.image(x, y, 'b:' + q.image);
      const z = (2 * r) / Math.max(b.width, b.height);
      b.setScale(z * (on ? 1.12 : 1))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.sel = q.id;
          bus.emit('sfx', 'click', 0.6);
          this.drawMap();
          this.detail();
        });
      if (!l) b.setTint(open ? 0xb8a8c8 : 0x3a3050).setAlpha(open ? 0.85 : 0.9);
      c.add(b);
      if (!open) c.add(icon(s, x, y, 'lock', 62 * f));
      else if (!l) c.add(img(s, x, y - 46, 'pin'));
      const t = fit(
        txt(s, x, y + r + 5, l ? `${q.name}  ${l}` : open ? q.name : `Vague ${q.unlock}`, 19, {
          color: open ? '#fff3cf' : '#ff9a8a',
          stroke: 3,
        }),
        176,
      );
      c.add([slice(s, x, y + r + 7, t.displayWidth + 34, 42, 'pill'), t]);
      if (l && q.prod) {
        const bb = s.add.container(x, y - r - 13),
          t = txt(s, 14, -2, '', 20);
        bb.add([slice(s, 0, 0, 128, 46, 'pill'), icon(s, -38, -2, RES[q.prod.res].icon, 40), t]);
        c.add(bb);
        this.bubbles.push({ c: q, t, b: bb });
      }
    }
    const all = new Button(s, W - 160, H - 50, 290, 76, {
      color: 'green',
      label: 'Tout récolter',
      icon: 'up_sack',
      size: 25,
      sfx: 'coin',
      cb: () => this.take(),
    });
    c.add(all);
    this.refresh();
  }
  private take(id?: string) {
    const g = collect(id),
      k = Object.keys(g) as Resource[];
    if (!k.length) {
      bus.emit('toast', 'Rien à récolter pour l’instant');
      return;
    }
    bus.emit('gains', g);
    this.refresh();
  }
  private refresh() {
    if (this.closed) return;
    for (const b of this.bubbles) {
      const v = S().stock[b.c.id] ?? 0;
      b.t.setText(num(Math.floor(v)));
      b.b.setAlpha(v >= 1 ? 1 : 0.55);
    }
    const q = COLONIES.find((c) => c.id === this.sel)!;
    if (this.stock?.active && q.prod) {
      const v = S().stock[q.id] ?? 0,
        m = colonyCap(q.id);
      this.stock.set(v / m, `${num(Math.floor(v))} / ${num(Math.round(m))}`);
    }
  }
  private detail() {
    const s = this.s,
      c = this.det,
      W = this.dw,
      H = this.B - this.T,
      q = COLONIES.find((d) => d.id === this.sel)!,
      l = S().colonies[q.id] ?? 0,
      open = S().best >= q.unlock;
    c.removeAll(true);
    this.stock = undefined;
    const th = s.add.image(W / 2, 150, 'th:' + q.env);
    const k = Math.max((W - 48) / th.width, 236 / th.height);
    th.setScale(k).setCrop((th.width - (W - 48) / k) / 2, (th.height - 236 / k) / 2, (W - 48) / k, 236 / k);
    const b = s.add.image(W / 2, 168, 'b:' + q.image);
    b.setScale(230 / Math.max(b.width, b.height));
    if (!open) {
      b.setTint(0x3a3050);
      th.setTint(0x6a6080);
    }
    c.add([th, slice(s, W / 2, 150, W - 30, 252, 'pic_frame'), b]);
    c.add([slice(s, W / 2, 290, W, 88, 'ribbon_blue'), fit(title(s, W / 2, 282, q.name, 28), W - 170)]);
    c.add(txt(s, W / 2, 342, ENVS.find((e) => e.id === q.env)!.name + (l ? `, niveau ${l}` : ''), 20, { color: '#ffd98a' }));
    c.add(txt(s, W / 2, 396, q.desc, 20, { wrap: W - 60, color: '#e6dcf4', stroke: 3 }));
    let y = 468;
    const line = (ic: string, a: string, n?: string) => {
      c.add([
        slice(s, W / 2, y, W - 44, 62, 'inset'),
        icon(s, 56, y - 1, ic, 44),
        fit(txt(s, 88, y - 1, a, 21, { ox: 0 }), n ? W - 236 : W - 130),
      ]);
      if (n) c.add(txt(s, W - 36, y - 1, n, 20, { ox: 1, color: '#a8e88a' }));
      y += 70;
    };
    const f = (v: number) => (v < 10 ? v.toFixed(2).replace('.', ',') : num(v));
    if (q.prod) {
      const r = q.prod.res,
        m = l ? colonyRate(q.id) / q.prod.perMin(l) : 1;
      line(RES[r].icon, `${f(q.prod.perMin(Math.max(1, l)) * m)} par minute`, l ? '→ ' + f(q.prod.perMin(l + 1) * m) : undefined);
    }
    if (q.buff) line('up_tome', q.buff.text(Math.max(1, l)));
    if (l && q.prod) {
      this.stock = new Bar(s, W / 2, y + 2, W - 60, 46, 'gold');
      c.add(this.stock);
      this.refresh();
      c.add(
        new Button(s, W / 2, H - 150, W - 50, 72, {
          color: 'gold',
          label: 'Récolter',
          size: 25,
          sfx: 'coin',
          cb: () => this.take(q.id),
        }),
      );
    }
    if (!open) {
      c.add([
        icon(s, W / 2, H - 120, 'lock', 74),
        txt(s, W / 2, H - 56, `Repoussez la vague ${q.unlock}`, 23, { color: '#ffb39a' }),
      ]);
      return;
    }
    if (l < COLONY_MAX) {
      const u = new Button(s, W / 2, H - 60, W - 50, 92, {
        color: 'green',
        label: l ? `Développer au niveau ${l + 1}` : 'Fonder la colonie',
        size: 25,
        cost: q.cost(l),
        hold: l ? 'colonie:' + q.id : undefined,
        sfx: 'levelup',
        cb: () => buyColony(q.id),
      });
      u.refreshCost();
      c.add(u);
    } else c.add(txt(s, W / 2, H - 60, 'Développement maximal', 24, { color: '#ffd98a' }));
  }
}
