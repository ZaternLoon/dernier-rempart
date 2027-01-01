import type Phaser from 'phaser';
import { UPGRADES, UpgradeDef } from '../../data/upgrades';
import { TIER_ARCHERS, TIER_LEVELS } from '../../config/balance';
import { S } from '../../systems/save';
import { buyUpgrade, upgradeMax } from '../../systems/economy';
import { tier, up } from '../../systems/stats';
import { Box, Button, fit, icon, img, slice, title, txt } from '../components/kit';
import { Menu, Tabs, row } from './menu';

const GROUPS = [
  ['chateau', 'Château'],
  ['archers', 'Archers'],
  ['defenses', 'Défenses'],
  ['armee', 'Armée'],
] as const;
const TIER_NAMES = [
  'Fortin de bois',
  'Donjon de pierre',
  'Château fort',
  'Citadelle royale',
  'Forteresse des arcanes',
  'Bastion céleste',
];

/** Améliorations permanentes achetées avec l'or. */
export class UpgradesMenu extends Menu {
  private body: Box;
  private tab: number;
  constructor(s: Phaser.Scene, tab = 0) {
    super(s, 'Améliorations', 'anvil', 1500);
    this.tab = tab;
    this.put(
      new Tabs(
        s,
        this.L,
        this.T + 30,
        GROUPS.map((g) => g[1]),
        tab,
        (i) => {
          this.tab = i;
          this.draw();
        },
        250,
      ),
    );
    this.body = s.add.container(0, 0);
    this.put(this.body);
    this.draw();
    this.on('upgrade', () => this.draw());
    this.on('res', () => this.costs());
  }
  private btns: Button[] = [];
  private costs() {
    this.btns.forEach((b) => b.active && b.refreshCost());
  }
  private draw() {
    const top = this.T + 76,
      W = this.R - this.L;
    this.body.removeAll(true);
    this.btns = [];
    const list = UPGRADES.filter((u) => u.group === GROUPS[this.tab][0]);
    const head = this.tab === 0 ? 176 : 0;
    if (head) this.castleHead(top, W);
    const rh = Math.min(168, (this.B - top - head) / list.length - 10);
    list.forEach((u, i) => this.body.add(this.line(u, this.L, top + head + i * (rh + 10), W, rh)));
  }
  private castleHead(top: number, W: number) {
    const s = this.s,
      t = tier(),
      c = row(s, this.L, top, W, 166, 'plate');
    TIER_LEVELS.forEach((l, i) => {
      const x = 96 + i * Math.min(150, (W - 420) / 5.6);
      const g = img(s, x, 74, 'slot_' + (i === t ? 'legendaire' : i < t ? 'rare' : 'commun')).setDisplaySize(124, 124);
      c.add(g);
      const th = s.add.image(x, 72, 'faces', 'castle' + i).setDisplaySize(100, 100);
      if (i > t) th.setTint(0x4a4464);
      c.add([th, txt(s, x, 144, 'Niv. ' + l, 17, { color: i <= t ? '#ffe9b8' : '#9a8fb0' })]);
    });
    c.add(txt(s, W - 24, 46, TIER_NAMES[t], 27, { ox: 1, color: '#ffd98a' }));
    c.add(
      txt(
        s,
        W - 24,
        96,
        t < 5
          ? `Prochain aspect au niveau ${TIER_LEVELS[t + 1]}\n${[6, 9, 9, 9, 9][t]} héros, ${TIER_ARCHERS[t + 1]} archers`
          : 'Apparence ultime atteinte',
        19,
        { ox: 1, align: 'right', color: '#d8ccf0', stroke: 3 },
      ),
    );
    this.body.add(c);
  }
  private line(u: UpgradeDef, x: number, y: number, w: number, h: number) {
    const s = this.s,
      l = up(u.id),
      max = upgradeMax(u.id),
      c = row(s, x, y, w, h),
      open = S().best + 1 >= (u.unlock ?? 0);
    const sz = Math.min(124, h - 20);
    c.add(
      img(
        s,
        20 + sz / 2,
        h / 2,
        'slot_' + (l >= 50 ? 'legendaire' : l >= 25 ? 'epique' : l >= 10 ? 'rare' : 'commun'),
      ).setDisplaySize(sz, sz),
    );
    const ic = icon(s, 20 + sz / 2, h / 2 - 2, u.icon, sz * 0.72);
    if (!open) ic.setTint(0x554a70);
    c.add([ic, title(s, sz + 44, h * 0.24, u.name, 28, { ox: 0 })]);
    const nt = c.list[c.list.length - 1] as Phaser.GameObjects.Text;
    if (open && u.id !== 'archers') c.add(txt(s, sz + 62 + nt.width, h * 0.25, 'Niv. ' + l, 21, { ox: 0, color: '#c9bcd8' }));
    if (!open) {
      c.add([
        txt(s, sz + 44, h * 0.62, `Disponible à la vague ${u.unlock}`, 22, { ox: 0, color: '#ffb39a' }),
        icon(s, w - 90, h / 2, 'lock', 64),
      ]);
      return c;
    }
    c.add(txt(s, sz + 44, h * 0.52, u.text(l), 23, { ox: 0, color: '#ffe9b8' }));
    const capped = l >= max;
    c.add(
      fit(
        txt(
          s,
          sz + 44,
          h * 0.79,
          capped && u.id === 'archers' && max < 8
            ? 'Agrandissez le château pour loger plus d’archers.'
            : capped
              ? 'Niveau maximal atteint.'
              : `Ensuite : ${u.text(l + 1)}`,
          19,
          { ox: 0, color: capped ? '#ff9a8a' : '#a8e88a', stroke: 3 },
        ),
        w - sz - 330,
      ),
    );
    if (!capped) {
      const b = new Button(s, w - 134, h / 2, 228, Math.min(104, h - 24), {
        color: 'green',
        label: l ? 'Améliorer' : 'Construire',
        size: 25,
        cost: u.cost(l),
        hold: true,
        sfx: 'levelup',
        cb: () => {
          buyUpgrade(u.id);
        },
      });
      b.refreshCost();
      this.btns.push(b);
      c.add(b);
    } else c.add(icon(s, w - 134, h / 2, 'g_check', 60));
    void slice;
    return c;
  }
}
