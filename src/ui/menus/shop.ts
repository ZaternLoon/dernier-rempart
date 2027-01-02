import type Phaser from 'phaser';
import { DAILY_HOURS } from '../../config/balance';
import { CHESTS, RES, TRADES, claimDaily, dailyReady, openChest, pay, gain } from '../../systems/economy';
import { S } from '../../systems/save';
import { bus } from '../../core/events';
import { full, num, time } from '../../utils/format';
import { loop } from '../../utils/tween';
import type { Cost, Resource } from '../../data/types';
import { Box, Button, CostView, fit, fitBox, icon, phone, slice, stack, title, txt } from '../components/kit';
import { Tip, chestTip, gains, price, resTip, tipZone } from '../tips';
import { Menu, row } from './menu';

const SRC: Record<Resource, string> = {
  gold: 'Batailles, garnison, colonies',
  gems: 'Vagues inédites, succès, présent',
  crystals: 'Boss, colonies, recyclage',
  stardust: 'Boss, recyclage, observatoire',
};

/** Échange : ce que l'on donne, ce que l'on reçoit. */
const swap = (give: Cost, get: Cost) => (): Tip => ({
  name: 'Échange',
  lines: [{ head: 'Vous donnez' }, ...price(give), { head: 'Vous recevez' }, ...gains(get)],
});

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
    // compteurs en haut, comptoir en bas et ses boutons, tous plus hauts sur téléphone ; les coffres prennent le reste
    const [TOP, LOW, TRADE] = phone() ? [164, 230, 100] : [122, 216, 84];
    b.removeAll(true);
    const rw = (W - 48) / 4;
    (Object.keys(RES) as Resource[]).forEach((k, i) => {
      const c = row(s, this.L + i * (rw + 16), this.T + 4, rw, TOP, 'plate');
      const t = [
        txt(s, 112, 0, RES[k].name, 20, { ox: 0, color: RES[k].css }),
        txt(s, 112, 0, num(S().res[k]), phone() ? 29 : 32, { ox: 0 }),
        txt(s, 112, 0, SRC[k], 15, {
          ox: 0,
          align: 'left',
          color: '#c9bcd8',
          stroke: 2,
          wrap: phone() ? rw - 126 : undefined, // deux lignes sur téléphone, au lieu d'un texte écrasé
        }),
      ].map((q) => fit(q, rw - 126));
      stack((TOP - t.reduce((a, q) => a + q.displayHeight - 10, 10)) / 2 - 1, -10, ...t);
      c.add([
        icon(s, 62, TOP / 2 - 1, RES[k].icon, 84),
        ...t,
        tipZone(
          s,
          rw / 2,
          TOP / 2,
          rw,
          TOP,
          resTip(k, () => Math.floor(S().res[k] + 0.01)),
        ),
      ]);
      b.add(c);
    });
    const y = this.T + 4 + TOP + 14,
      ch = this.B - y - 14 - LOW,
      cw = (W - 48) / 4;
    const daily = dailyReady(),
      left = () => time((S().daily + DAILY_HOURS * 3600e3 - Date.now()) / 1000),
      gift = (): Tip => ({
        name: 'Présent du roi',
        icon: 'up_sack',
        ...(daily ? { lines: ['Votre présent vous attend.'] } : { sub: 'Prochain présent dans', big: full(left) }),
      });
    this.card(
      this.L,
      y,
      cw,
      ch,
      'Présent du roi',
      'up_sack',
      'rare',
      `Gemmes, cristaux et or,\ntoutes les ${DAILY_HOURS} heures`,
      gift,
      (x, yy, w) => {
        const q = new Button(s, x, yy, w, 92, {
          color: daily ? 'green' : 'grey',
          label: daily ? 'Recevoir' : 'Revenez dans',
          size: 26,
          sub: daily ? undefined : left(),
          tip: { f: gift },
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
        () => chestTip(i),
        (x, yy, w) => {
          const q = new Button(s, x, yy, w, 92, {
            color: 'gold',
            label: 'Ouvrir',
            size: 27,
            cost: c.cost,
            tip: { f: () => chestTip(i) },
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
    const ty = y + ch + 14,
      th = LOW;
    b.add([slice(s, 0, ty + th / 2, W, th, 'inset'), title(s, this.L + 24, ty + 31, 'Comptoir du troqueur', 25, { ox: 0 })]);
    const tw = (W - 40 - 48) / 4;
    TRADES.forEach((t, i) => {
      const x = this.L + 20 + i * (tw + 16) + tw / 2,
        g = t.get(),
        deal = swap(t.give, g);
      b.add(tipZone(s, x, ty + 86, tw - 20, 64, deal));
      b.add(new CostView(s, x, ty + 86, g, 38, false, tw - 20));
      const q = new Button(s, x, ty + th - 14 - TRADE / 2, tw - 20, TRADE, {
        color: 'blue',
        label: 'Échanger',
        size: 22,
        cost: t.give,
        tip: { f: deal },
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
    say: () => Tip,
    btn: (x: number, y: number, w: number) => Button,
  ) {
    const s = this.s,
      c = row(s, x, y, w, h, 'plate'),
      pic = Math.min(176, h - 261), // l'illustration laisse deux lignes de texte et le bouton dessous
      py = 64 + pic / 2;
    const g = s.add
      .image(w / 2, py, 'pt', 'glow')
      .setDisplaySize(w * 1.05, 330)
      .setTint({ commun: 0xcfa070, rare: 0x6ab4ff, epique: 0xc77aff }[rar] ?? 0xffffff)
      .setBlendMode('ADD')
      .setAlpha(0.6);
    const i = icon(s, w / 2, py, ic, pic);
    loop(s, i, { y: py - 6, duration: 1500 + w, yoyo: true, ease: 'Sine.easeInOut' });
    c.add([
      g,
      i,
      tipZone(s, w / 2, h / 2, w, h, say),
      fit(title(s, w / 2, 36, name, 26), w - 40),
      // entre l'illustration et le bouton
      fitBox(
        txt(s, w / 2, (py + pic / 2 + 6 + h - 112) / 2, desc, 19, { wrap: w - 40, color: '#d8ccf0', stroke: 3 }),
        w - 40,
        h - 112 - py - pic / 2 + 2,
      ),
      btn(w / 2, h - 62, w - 44),
    ]);
    this.body.add(c);
  }
}
