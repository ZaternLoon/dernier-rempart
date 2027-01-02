import type Phaser from 'phaser';
import { TIER_NAMES, UPGRADES, UpgradeDef } from '../../data/upgrades';
import { TIER_ARCHERS, TIER_LEVELS, TIER_SLOTS } from '../../config/balance';
import { S } from '../../systems/save';
import { buyUpgrade, upgradeMax } from '../../systems/economy';
import { bonuses, tier, up } from '../../systems/stats';
import { Box, Button, fit, fitBox, icon, img, phone, stack, title, txt } from '../components/kit';
import { tipZone, upgradeTip } from '../tips';
import { Menu, Tabs, row } from './menu';

const GROUPS = [
  ['chateau', 'Château'],
  ['archers', 'Archers'],
  ['defenses', 'Défenses'],
  ['armee', 'Armée'],
] as const;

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
    this.on('upgrade', () => this.soon('draw', () => this.draw()));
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
      c = row(s, this.L, top, W, 166, 'plate'),
      step = Math.min(140, (W - (phone() ? 530 : 470)) / 5),
      room = W - 24 - (80 + 5 * step + 70); // place laissée au texte, à droite des six vignettes
    TIER_LEVELS.forEach((l, i) => {
      const x = 80 + i * step;
      const g = img(s, x, 69, 'slot_' + (i === t ? 'legendaire' : i < t ? 'rare' : 'commun')).setDisplaySize(108, 108);
      c.add(g);
      const th = s.add.image(x, 68, 'faces', 'castle' + i).setDisplaySize(88, 88);
      if (i > t) th.setTint(0x4a4464);
      c.add([th, txt(s, x, 138, 'Niv. ' + l, 17, { color: i <= t ? '#ffe9b8' : '#9a8fb0' })]);
    });
    c.add(fit(txt(s, W - 24, 46, TIER_NAMES[t], 27, { ox: 1, color: '#ffd98a' }), room));
    c.add(
      fitBox(
        txt(
          s,
          W - 24,
          100,
          t < 5
            ? `Prochain aspect au niveau ${TIER_LEVELS[t + 1]}\nJusqu’à ${TIER_SLOTS[t + 1]} héros et ${TIER_ARCHERS[t + 1]} archers`
            : 'Apparence ultime atteinte',
          19,
          { ox: 1, align: 'right', color: '#d8ccf0', stroke: 3 },
        ),
        room,
        88,
      ),
    );
    this.body.add(c);
  }
  private line(u: UpgradeDef, x: number, y: number, w: number, h: number) {
    const s = this.s,
      l = up(u.id),
      max = upgradeMax(u.id),
      c = row(s, x, y, w, h),
      b = bonuses(),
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
    const nt = title(s, sz + 44, h * 0.24, u.name, 28, { ox: 0 });
    c.add([ic, nt]);
    if (!open) {
      c.add([
        txt(s, sz + 44, h * 0.62, `Disponible à la vague ${u.unlock}`, 22, { ox: 0, color: '#ffb39a' }),
        icon(s, w - 90, h / 2, 'lock', 64),
      ]);
      return c;
    }
    const z = tipZone(s, w / 2, h / 2, w, h, upgradeTip(u.id));
    c.add(z);
    const capped = l >= max,
      now = fit(txt(s, sz + 44, 0, u.text(l, b), 23, { ox: 0, color: '#ffe9b8' }), w - sz - 310),
      next = fit(
        txt(
          s,
          sz + 44,
          0,
          capped && u.id === 'archers' && max < 8
            ? 'Agrandissez le château pour loger plus d’archers.'
            : capped
              ? 'Niveau maximal atteint.'
              : `Ensuite : ${u.text(l + 1, b)}`,
          19,
          { ox: 0, color: capped ? '#ff9a8a' : '#a8e88a', stroke: 3 },
        ),
        w - sz - 310,
      );
    // trois lignes réparties sur la hauteur de la plaque, bordure exclue
    const sum = nt.height + now.displayHeight + next.displayHeight,
      gap = Math.min(0, (h - 18 - sum) / 2);
    stack((h - sum - 2 * gap) / 2, gap, nt, now, next);
    c.add([now, next]);
    if (u.id !== 'archers') c.add(txt(s, sz + 62 + nt.width, nt.y + 1, 'Niv. ' + l, 21, { ox: 0, color: '#c9bcd8' }));
    if (!capped) {
      const o = new Button(s, w - 134, h / 2, 228, Math.min(104, h - 24), {
        color: 'green',
        label: l ? 'Améliorer' : 'Construire',
        size: 25,
        cost: u.cost(l),
        hold: 'up:' + u.id,
        tip: { f: upgradeTip(u.id), at: z },
        sfx: 'levelup',
        cb: () => {
          buyUpgrade(u.id);
        },
      });
      o.refreshCost();
      this.btns.push(o);
      c.add(o);
    } else c.add(icon(s, w - 134, h / 2, 'g_check', 60));
    return c;
  }
}
