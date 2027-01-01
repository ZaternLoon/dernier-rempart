import type Phaser from 'phaser';
import type { Resource } from '../../data/types';
import { SAFE } from '../../config/layout';
import { RES } from '../../systems/economy';
import { S } from '../../systems/save';
import { num } from '../../utils/format';
import { Box, icon, slice, txt } from '../components/kit';

/** Compteurs de ressources en haut à droite, avec défilement doux des valeurs. */
export class ResourceBar {
  box: Box;
  private t = {} as Record<Resource, Phaser.GameObjects.Text>;
  private v = {} as Record<Resource, number>;
  private cells = {} as Record<Resource, Box>;
  constructor(
    private s: Phaser.Scene,
    private right: number,
  ) {
    this.box = s.add.container(0, 0);
    (Object.keys(RES) as Resource[]).forEach((k) => {
      const c = s.add.container(0, SAFE + 30);
      const t = txt(s, 78, -2, '0', 27, { ox: 1 });
      c.add([slice(s, 0, 0, 186, 58, 'pill'), icon(s, -76, -2, RES[k].icon, 66), t]);
      this.t[k] = t;
      this.v[k] = S().res[k];
      this.cells[k] = c;
      this.box.add(c);
    });
    this.compact(false);
    this.refresh(1);
  }
  /** En bataille seul l'or reste affiché. */
  compact(on: boolean) {
    const ks = Object.keys(RES) as Resource[];
    ks.forEach((k, i) => {
      this.cells[k].setVisible(!on || k === 'gold');
      this.cells[k].x = this.right - (on ? 0 : (ks.length - 1 - i) * 212) - 96;
    });
  }
  get gold() {
    return { x: this.cells.gold.x - 76, y: this.cells.gold.y };
  }
  refresh(k = 0.2) {
    for (const r of Object.keys(RES) as Resource[]) {
      const g = S().res[r],
        o = this.v[r];
      if (Math.abs(g - o) < 0.5) this.v[r] = g;
      else this.v[r] = o + (g - o) * k;
      const n = num(Math.floor(this.v[r] + 0.01));
      if (this.t[r].text !== n) {
        this.t[r].setText(n);
        this.t[r].setScale(Math.min(1, 104 / this.t[r].width));
      }
    }
  }
  pulse(k: Resource) {
    const c = this.cells[k];
    this.s.tweens.killTweensOf(c);
    c.setScale(1.12);
    this.s.tweens.add({ targets: c, scale: 1, duration: 180 });
  }
}
