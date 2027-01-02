import type Phaser from 'phaser';
import type { Cost, Resource } from '../../data/types';
import { SAFE } from '../../config/layout';
import { RES } from '../../systems/economy';
import { S } from '../../systems/save';
import { num } from '../../utils/format';
import { Box, icon, SAY, slice, txt } from '../components/kit';
import { resTip, tipZone } from '../tips';

/** Pas entre deux compteurs, puis bord droit de leur rangée : le bouton d'angle occupe la suite. */
const STEP = 212;
export const resRight = (W: number) => W - SAFE - 92;
/** Bord gauche de la rangée complète, icône de l'or comprise. */
export const resLeft = (W: number) => resRight(W) - 3 * STEP - 96 - 109;

/** Compteurs de ressources en haut à droite, avec défilement doux des valeurs. */
export class ResourceBar {
  box: Box;
  private t = {} as Record<Resource, Phaser.GameObjects.Text>;
  private v = {} as Record<Resource, number>;
  private cells = {} as Record<Resource, Box>;
  /** gains acquis mais pas encore montrés : ils s'ajoutent à l'affichage quand le joueur les accepte */
  held: Cost = {};
  private said = 0;
  constructor(
    private s: Phaser.Scene,
    private right: number,
  ) {
    this.box = s.add.container(0, 0);
    (Object.keys(RES) as Resource[]).forEach((k) => {
      const c = s.add.container(0, SAFE + 30);
      const t = txt(s, 78, -2, '0', 27, { ox: 1 });
      c.add([slice(s, 0, 0, 186, 58, 'pill'), icon(s, -76, -2, RES[k].icon, 66), t]);
      c.add(
        tipZone(
          s,
          -10,
          0,
          200,
          66,
          resTip(k, () => this.shown(k)),
        ),
      );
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
      this.cells[k].x = this.right - (on ? 0 : (ks.length - 1 - i) * STEP) - 96;
    });
  }
  get gold() {
    return { x: this.cells.gold.x - 76, y: this.cells.gold.y };
  }
  /** Montant affiché : il rejoint en douceur ce que le joueur possède. */
  private shown(k: Resource) {
    return Math.floor(this.v[k] + 0.01);
  }
  refresh(k = 0.2) {
    const now = this.s.time.now,
      say = k === 1 || now - this.said >= SAY;
    if (say) this.said = now;
    for (const r of Object.keys(RES) as Resource[]) {
      const g = Math.max(0, S().res[r] - (this.held[r] ?? 0)),
        o = this.v[r];
      if (Math.abs(g - o) < 0.5) this.v[r] = g;
      else this.v[r] = o + (g - o) * k;
      if (!say) continue;
      const n = num(this.shown(r));
      if (this.t[r].text !== n) {
        this.t[r].setText(n);
        this.t[r].setScale(Math.min(1, 104 / this.t[r].width));
      }
    }
  }
}
