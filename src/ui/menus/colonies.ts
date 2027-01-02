import type Phaser from 'phaser';
import { COLONIES, COLONY_MAX, ColonyDef } from '../../data/colonies';
import { ENVS } from '../../data/environments';
import { S } from '../../systems/save';
import { RES, buyColony, collect, colonyCap, colonyMult, colonyRate } from '../../systems/economy';
import { bus } from '../../core/events';
import { dec, full, num } from '../../utils/format';
import { Bar, Box, Button, fit, icon, img, phone, slice, tallest, title, txt } from '../components/kit';
import { Line, Tip, price, tip, tipZone } from '../tips';
import { Menu } from './menu';
import type { Resource } from '../../data/types';

/** Fiche : hauteur des boutons du bas, de la jauge de réserve et d'une ligne de production. */
const LOW = 196;
const STOCK = 54;
const LINE = 66;

/** Production par minute : deux décimales quand elle est faible, trois quand elle l'est encore plus. */
const rate = (v: number) => (v < 10 ? dec(v, v < 0.1 ? 3 : 2) : num(v));
/** Contenance d'une réserve : on ne récolte que des unités entières, jamais l'arrondi du dessus. */
const room = (v: number) => (v < 10 ? full(() => dec(v, 2)) : num(Math.floor(v)));

/** Carte du royaume : huit colonies à fonder, développer et récolter. */
export class ColoniesMenu extends Menu {
  private map: Box;
  private det: Box;
  private sel: string;
  private readonly dw = phone() ? 540 : 470;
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

  /** Réserve d'une colonie : ce qui attend, ce qu'elle peut contenir, ce qu'elle produit. */
  private reserve(q: ColonyDef): Tip {
    const v = Math.floor(S().stock[q.id] ?? 0),
      r = q.prod!.res;
    return {
      name: q.name,
      icon: RES[r].icon,
      sub: 'En réserve',
      big: full(() => num(v)),
      lines: [
        ['Réserve pleine', full(() => room(colonyCap(q.id)))],
        ['Par minute', full(() => rate(colonyRate(q.id)))],
      ],
    };
  }
  private drawMap() {
    const s = this.s,
      c = this.map,
      W = this.R - this.L - this.dw - 26,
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
      const pick = () => {
        this.sel = q.id;
        bus.emit('sfx', 'click', 0.6);
        this.drawMap();
        this.detail();
      };
      b.setScale(z * (on ? 1.12 : 1))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', pick);
      if (!l) b.setTint(open ? 0xb8a8c8 : 0x3a3050).setAlpha(open ? 0.85 : 0.9);
      c.add(b);
      if (!open) c.add(icon(s, x, y, 'lock', 62 * f));
      else if (!l) c.add(img(s, x, y - 46 * f, 'pin').setScale(f));
      const t = fit(
        txt(s, x, y + r + 5, l ? `${q.name}  ${l}` : open ? q.name : `Vague ${q.unlock}`, 19, {
          color: open ? '#fff3cf' : '#ff9a8a',
          stroke: 3,
          wrap: phone() ? 300 : undefined, // texte plus gros sur téléphone : un nom long passe sur deux lignes
        }),
        phone() ? 300 : 176,
      );
      const ph = Math.max(42, t.displayHeight + 8),
        half = t.displayWidth / 2 + 30;
      t.setPosition(Math.min(W - half, Math.max(half, x)), y + r - 16 + ph / 2);
      c.add([slice(s, t.x, t.y + 2, t.displayWidth + 34, ph, 'pill'), t]);
      if (l && q.prod) {
        const bb = s.add.container(x, Math.max(44, y - r - 13)), // jamais sous le cadre de la carte
          pw = phone() ? 158 : 140,
          t = txt(s, pw / 2 - 48, -2, '', 20).setData('w', pw - 54);
        // l'étiquette recouvre le haut du bâtiment : elle le sélectionne aussi
        const lab = tip(s.add.zone(pw / 2 - 66, 0, pw, 46).setInteractive({ useHandCursor: true }), () => this.reserve(q)).on(
          'pointerup',
          pick,
        );
        bb.add([lab, slice(s, pw / 2 - 66, 0, pw, 46, 'pill'), icon(s, -40, -2, RES[q.prod.res].icon, 38), t]);
        c.add(bb);
        this.bubbles.push({ c: q, t, b: bb });
      }
    }
    const all = new Button(s, W - 147, H - 50, 264, 76, {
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
      fit(b.t.setText(num(Math.floor(v))), b.t.getData('w'));
      b.b.setAlpha(v >= 1 ? 1 : 0.55);
    }
    const q = COLONIES.find((c) => c.id === this.sel)!;
    if (this.stock?.active && q.prod) {
      const v = S().stock[q.id] ?? 0,
        m = colonyCap(q.id);
      this.stock.set(v / m, `${num(Math.floor(v))} / ${room(m)}`);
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
    // le paysage prend la hauteur que laisse la colonie la plus fournie : deux lignes, une réserve, deux boutons
    const dh = tallest(
        s,
        20,
        W - 60,
        COLONIES.map((d) => d.desc),
        { stroke: 3 },
      ),
      art = Math.min(260, H - LOW - STOCK - 2 * LINE - dh - 110),
      foot = 20 + art;
    const th = s.add.image(W / 2, 20 + art / 2, 'th:' + q.env);
    const k = Math.max((W - 52) / th.width, art / th.height);
    th.setScale(k).setCrop((th.width - (W - 52) / k) / 2, (th.height - art / k) / 2, (W - 52) / k, art / k);
    const b = s.add.image(W / 2, 20 + art * 0.52, 'b:' + q.image);
    b.setScale((art * 0.92) / Math.max(b.width, b.height));
    if (!open) {
      b.setTint(0x3a3050);
      th.setTint(0x6a6080);
    }
    c.add([th, slice(s, W / 2, 20 + art / 2, W - 32, art + 16, 'pic_frame'), b]);
    c.add([slice(s, W / 2, foot + 14, W - 14, 88, 'ribbon_blue'), fit(title(s, W / 2, foot + 6, q.name, 28), W - 170)]);
    const place = ENVS.find((e) => e.id === q.env)!.name + (l ? `, niveau ${l}` : '');
    c.add(fit(txt(s, W / 2, foot + 65, place, 20, { color: '#ffd98a' }), W - 60));
    c.add(txt(s, W / 2, foot + 82 + dh / 2, q.desc, 20, { wrap: W - 60, color: '#e6dcf4', stroke: 3 }));
    let y = foot + 86 + dh + LINE / 2;
    const line = (ic: string, a: string, n: string | undefined, say: () => Tip) => {
      c.add([
        tipZone(s, W / 2, y, W - 44, LINE - 6, say),
        slice(s, W / 2, y, W - 44, LINE - 6, 'inset'),
        icon(s, 56, y - 1, ic, 44),
        fit(txt(s, 88, y - 1, a, 21, { ox: 0 }), n ? W - 246 : W - 126),
      ]);
      if (n) c.add(fit(txt(s, W - 38, y - 1, n, 20, { ox: 1, color: '#a8e88a' }), 112));
      y += LINE;
    };
    const more = l > 0 && l < COLONY_MAX;
    const next = (): Line[] =>
      open && l < COLONY_MAX ? [{ head: l ? `Prix du niveau ${l + 1}` : 'Prix de la fondation' }, ...price(q.cost(l))] : [];
    if (q.prod) {
      const r = q.prod.res,
        m = colonyMult();
      const now = q.prod.perMin(Math.max(1, l)) * m,
        then = q.prod.perMin(l + 1) * m;
      line(RES[r].icon, `${rate(now)} par minute`, l ? '→ ' + rate(then) : undefined, () => ({
        name: 'Production',
        icon: RES[r].icon,
        sub: `${RES[r].name}, par minute`,
        big: full(() => rate(now)),
        lines: [...(more ? [[`Au niveau ${l + 1}`, full(() => rate(then)), '#a8e88a'] as Line] : []), ...next()],
      }));
    }
    if (q.buff) {
      const b = q.buff;
      line('up_tome', b.text(Math.max(1, l)), undefined, () => ({
        name: 'Bonus de la colonie',
        icon: 'up_tome',
        lines: [
          full(() => b.text(Math.max(1, l))),
          ...(more ? ([{ head: `Au niveau ${l + 1}` }, { text: full(() => b.text(l + 1)), color: '#a8e88a' }] as Line[]) : []),
          ...next(),
        ],
      }));
    }
    if (l && q.prod) {
      this.stock = new Bar(s, W / 2, y - LINE / 2 + STOCK / 2, W - 52, 46, 'gold');
      c.add([tipZone(s, W / 2, this.stock.y, W - 52, 46, () => this.reserve(q)), this.stock]);
      this.refresh();
      c.add(
        new Button(s, W / 2, H - 156, W - 44, 72, {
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
        icon(s, W / 2, H - 126, 'lock', 74),
        txt(s, W / 2, H - 62, `Repoussez la vague ${q.unlock}`, 23, { color: '#ffb39a' }),
      ]);
      return;
    }
    if (l < COLONY_MAX) {
      const u = new Button(s, W / 2, H - 66, W - 44, 92, {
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
    } else c.add(txt(s, W / 2, H - 66, 'Développement maximal', 24, { color: '#ffd98a' }));
  }
}
