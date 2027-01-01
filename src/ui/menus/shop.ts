import type Phaser from 'phaser';
import { CHESTS, RES, TRADES, claimDaily, dailyReady, openChest, pay, gain } from '../../systems/economy';
import { S } from '../../systems/save';
import { bus } from '../../core/events';
import { num, time } from '../../utils/format';
import { loop } from '../../utils/tween';
import type { Resource } from '../../data/types';
import { Box, Button, CostView, icon, slice, title, txt } from '../components/kit';
import { Menu, row } from './menu';

const SRC: Record<Resource, string> = {
  gold: 'Ennemis, vagues, colonies',
  gems: 'Vagues inédites, boss, succès',
  crystals: 'Boss, colonies, recyclage',
  stardust: 'Boss, recyclage, observatoire',
};

/** Ressources : trésor, présent quotidien, coffres et troc. Aucun achat réel. */
export class ShopMenu extends Menu {
  private body: Box;
  constructor(s: Phaser.Scene) {
    super(s, 'Ressources', 'chest');
    this.body = s.add.container(0, 0);
    this.put(this.body);
    this.draw();
    this.on('res', () => this.soon('draw', () => this.draw()));
  }
  private draw() {
    const s = this.s,
      W = this.R - this.L,
      b = this.body;
    b.removeAll(true);
    const rw = (W - 48) / 4;
    (Object.keys(RES) as Resource[]).forEach((k, i) => {
      const c = row(s, this.L + i * (rw + 16), this.T + 6, rw, 118, 'plate');
      c.add([
        icon(s, 62, 58, RES[k].icon, 84),
        txt(s, 112, 30, RES[k].name, 20, { ox: 0, color: RES[k].css }),
        txt(s, 112, 62, num(S().res[k]), 32, { ox: 0 }),
        txt(s, 112, 95, SRC[k], 15, { ox: 0, color: '#c9bcd8', stroke: 2 }),
      ]);
      (c.list[4] as Phaser.GameObjects.Text).setScale(Math.min(1, (rw - 126) / (c.list[4] as Phaser.GameObjects.Text).width));
      b.add(c);
    });
    const y = this.T + 142,
      ch = 408,
      cw = (W - 48) / 4;
    const daily = dailyReady();
    this.card(
      this.L,
      y,
      cw,
      ch,
      'Présent du roi',
      'up_sack',
      'rare',
      'Gemmes, cristaux et or,\nune fois par jour',
      (x, yy, w) => {
        const q = new Button(s, x, yy, w, 92, {
          color: daily ? 'green' : 'grey',
          label: daily ? 'Recevoir' : 'Revenez dans',
          size: 26,
          sub: daily ? undefined : time((S().daily + 20 * 3600e3 - Date.now()) / 1000),
          sfx: 'chest',
          cb: () => {
            const g = claimDaily();
            if (g) bus.emit('gains', g);
          },
        });
        if (!daily) q.setEnabled(false);
        return q;
      },
    );
    CHESTS.forEach((c, i) =>
      this.card(
        this.L + (i + 1) * (cw + 16),
        y,
        cw,
        ch,
        c.name,
        ['chest', 'chest_royal', 'chest_astral'][i],
        ['commun', 'rare', 'epique'][i],
        c.desc,
        (x, yy, w) => {
          const q = new Button(s, x, yy, w, 92, {
            color: 'gold',
            label: 'Ouvrir',
            size: 27,
            cost: c.cost,
            sfx: 'chest',
            cb: () => {
              const r = openChest(i);
              if (r) bus.emit('reveal', r);
            },
          });
          q.refreshCost();
          return q;
        },
      ),
    );
    const ty = y + ch + 18,
      th = this.B - ty;
    b.add([slice(s, 0, ty + th / 2, W, th, 'inset'), title(s, this.L + 24, ty + 30, 'Comptoir du troqueur', 25, { ox: 0 })]);
    const tw = (W - 40 - 48) / 4;
    TRADES.forEach((t, i) => {
      const x = this.L + 20 + i * (tw + 16) + tw / 2,
        g = t.get();
      b.add(new CostView(s, x, ty + 84, g, 38));
      const q = new Button(s, x, ty + th - 52, tw - 20, 76, {
        color: 'blue',
        label: 'Échanger',
        size: 22,
        cost: t.give,
        sfx: 'buy',
        cb: () => {
          if (pay(t.give)) {
            gain(g);
            bus.emit('gains', g);
          }
        },
      });
      q.refreshCost();
      b.add(q);
    });
  }
  private card(
    x: number,
    y: number,
    w: number,
    h: number,
    name: string,
    ic: string,
    rar: string,
    desc: string,
    btn: (x: number, y: number, w: number) => Button,
  ) {
    const s = this.s,
      c = row(s, x, y, w, h, 'plate');
    const g = s.add
      .image(w / 2, 150, 'pt', 'glow')
      .setDisplaySize(w * 1.05, 330)
      .setTint({ commun: 0xcfa070, rare: 0x6ab4ff, epique: 0xc77aff }[rar] ?? 0xffffff)
      .setBlendMode('ADD')
      .setAlpha(0.6);
    const i = icon(s, w / 2, 150, ic, 184);
    loop(s, i, { y: 143, duration: 1500 + w, yoyo: true, ease: 'Sine.easeInOut' });
    c.add([
      g,
      i,
      title(s, w / 2, 36, name, 26),
      txt(s, w / 2, 272, desc, 19, { wrap: w - 30, color: '#d8ccf0', stroke: 3 }),
      btn(w / 2, h - 62, w - 44),
    ]);
    this.body.add(c);
  }
}
