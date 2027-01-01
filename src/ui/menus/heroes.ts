import type Phaser from 'phaser';
import { CLASS_INFO, ELEMENT, HERO, HEROES, RARITY } from '../../data/heroes';
import { EQUIP } from '../../data/equipment';
import { heroCost, heroStarCost } from '../../config/balance';
import type { HeroClass } from '../../data/types';
import { S } from '../../systems/save';
import { heroAvailable, heroStats, slotCount, synergies } from '../../systems/stats';
import { levelHero, place, recruit, starHero } from '../../systems/economy';
import { num, pct } from '../../utils/format';
import { Box, Button, fit, icon, img, itemSlot, slice, stars, title, txt } from '../components/kit';
import { heroArt, heroCard } from '../components/hero';
import { Menu, kv } from './menu';
import { bus } from '../../core/events';

const CLASSES = Object.keys(CLASS_INFO) as HeroClass[];

/** Galerie des héros : collection filtrable à gauche, fiche détaillée à droite. */
export class HeroesMenu extends Menu {
  private filter: HeroClass | null = null;
  private grid!: ReturnType<Menu['scroll']>;
  private det!: Box;
  private chips!: Box;
  private sel: string;
  private readonly dw = 500;
  private owned = new Set<string>();
  private at: Record<string, { x: number; y: number; w: number; c?: Box }> = {};

  constructor(s: Phaser.Scene, sel?: string) {
    super(s, 'Héros', 'helmet');
    this.sel = sel ?? S().slots.find((x) => x) ?? 'aldric';
    this.chips = s.add.container(0, 0);
    this.put(this.chips);
    this.grid = this.scroll(this.L, this.T + 84, this.w - 104 - this.dw - 26, this.B - this.T - 84);
    this.put(slice(s, this.R - this.dw / 2, (this.T + this.B) / 2, this.dw, this.B - this.T, 'plate'));
    this.det = s.add.container(this.R - this.dw, this.T);
    this.put(this.det);
    this.drawChips();
    this.drawGrid();
    this.drawDetail();
    // un niveau gagné ne redessine qu'une carte ; une recrue ou un changement de place, toute la grille
    this.on('hero', (id: string) =>
      this.owned.has(id) ? this.soon('card:' + id, () => this.card(id)) : this.soon('grid', () => this.drawGrid()),
    );
    this.on('slots', () => this.soon('grid', () => this.drawGrid()));
    for (const e of ['hero', 'slots', 'items', 'res']) this.on(e, () => this.soon('detail', () => this.drawDetail()));
  }

  private drawChips() {
    this.chips.removeAll(true);
    const n = CLASSES.length + 1;
    const step = Math.min(80, (this.w - 104 - this.dw - 26) / n);
    ([null, ...CLASSES] as (HeroClass | null)[]).forEach((c, i) => {
      const x = this.L + step * (i + 0.5),
        y = this.T + 36;
      const on = this.filter === c;
      const b = img(this.s, x, y, on ? 'round_gold' : 'round_blue')
        .setDisplaySize(step * 0.92, step * 0.92)
        .setInteractive({ useHandCursor: true });
      b.on('pointerup', () => {
        this.filter = c;
        bus.emit('sfx', 'page', 0.5);
        this.drawChips();
        this.grid.setHeight(0, false);
        this.drawGrid();
      });
      this.chips.add([b, icon(this.s, x, y - 2, c ? CLASS_INFO[c].icon : 'helmet', step * 0.58)]);
    });
  }

  private drawGrid() {
    const g = this.grid;
    g.clear();
    this.owned = new Set(Object.keys(S().heroes));
    this.at = {};
    const order = (id: string) => (S().heroes[id] ? 0 : heroAvailable(HERO[id]) ? 1000 : 2000) + HERO[id].unlockWave;
    const list = HEROES.filter((h) => !this.filter || h.cls === this.filter).sort((a, b) => order(a.id) - order(b.id));
    const cols = Math.max(3, Math.floor(g.w / 204));
    const w = Math.min(206, (g.w - 24) / cols - 14);
    const h = (w * 340) / 260;
    const gap = (g.w - 24 - cols * w) / cols;
    list.forEach((d, i) => {
      const x = (w + gap) * (i % cols) + w / 2 + gap / 2,
        y = Math.floor(i / cols) * (h + 14) + h / 2 + 8;
      this.at[d.id] = { x, y, w };
      this.card(d.id);
    });
    g.setHeight(Math.ceil(list.length / cols) * (h + 14) + 16);
  }
  /** (Re)dessine une carte de la grille, à sa place. */
  private card(id: string) {
    const a = this.at[id],
      g = this.grid;
    if (!a) return;
    a.c?.destroy();
    a.c = heroCard(
      this.s,
      a.x,
      a.y,
      a.w,
      id,
      () => {
        const old = this.sel;
        this.sel = id;
        bus.emit('sfx', 'click', 0.6);
        this.card(old);
        this.card(id);
        this.drawDetail();
      },
      id === this.sel,
    );
    g.content.add(a.c);
    g.fence(a.c);
  }

  private drawDetail() {
    const s = this.s,
      c = this.det,
      d = HERO[this.sel],
      W = this.dw,
      H = this.B - this.T;
    c.removeAll(true);
    const st = S().heroes[d.id];
    const avail = heroAvailable(d);
    c.add([heroArt(s, W / 2, 168, W - 48, 300, d.id, !avail && !st), slice(s, W / 2, 168, W - 30, 316, 'pic_frame')]);
    c.add(slice(s, W / 2, 334, W - 10, 92, 'ribbon_' + (d.rarity === 'legendaire' || d.rarity === 'mythique' ? 'gold' : 'blue')));
    c.add(fit(title(s, W / 2, 326, d.name, 36), W - 190));
    c.add(txt(s, W / 2, 382, d.title, 21, { color: '#e6d8f4' }));
    const rt = txt(s, 48, 46, RARITY[d.rarity].name, 21, { ox: 0, color: RARITY[d.rarity].css });
    const ct = txt(s, W - 84, 46, CLASS_INFO[d.cls].name, 20, { ox: 1 });
    c.add([slice(s, 48 + rt.width / 2, 47, rt.width + 34, 44, 'pill'), rt]);
    c.add([slice(s, W - 76 - ct.width / 2, 47, ct.width + 66, 44, 'pill'), ct]);
    c.add([img(s, W - 56, 47, 'round_blue').setDisplaySize(56, 56), icon(s, W - 56, 46, CLASS_INFO[d.cls].icon, 34)]);
    if (st) c.add(stars(s, W / 2, 280, st.stars, 34));
    const hs = heroStats(d.id);
    const nx = heroStats(d.id, undefined, 1);
    let y = 414;
    const line = (k1: string, v1: string, k2: string, v2: string) => {
      c.add(kv(s, 26, y, W / 2 - 40, k1, v1, 20));
      c.add(kv(s, W / 2 + 14, y, W / 2 - 40, k2, v2, 20));
      y += 29;
    };
    line(
      'Dégâts',
      num(hs.dmg) + (st ? ` (+${num(nx.dmg - hs.dmg)})` : ''),
      'Cadence',
      hs.rate.toFixed(2).replace('.', ',') + '/s',
    );
    line(d.role === 'melee' ? 'Vie' : 'Portée', d.role === 'melee' ? num(hs.hp) : 'Totale', 'Critique', pct(hs.crit));
    line('Élément', ELEMENT[d.element].name, 'Puissance', num(hs.power));
    y += 6;
    c.add(slice(s, W / 2, y + 50, W - 30, 112, 'inset'));
    c.add(img(s, 70, y + 50, 'slot_' + d.rarity).setDisplaySize(88, 88));
    c.add(s.add.image(70, y + 50, 'skills', d.id).setDisplaySize(70, 70));
    c.add(fit(txt(s, 126, y + 20, d.skill.name + (st ? `  niv. ${st.skill}` : ''), 22, { ox: 0, color: '#ffd98a' }), W - 160));
    c.add(txt(s, 126, y + 66, d.skill.desc, 17, { ox: 0, align: 'left', wrap: W - 156, color: '#eee6ff', stroke: 3 }));
    y += 116;
    c.add(txt(s, W / 2, y + 14, 'Passif : ' + d.passive, 18, { color: '#b9f0a0', wrap: W - 40 }));
    y += 38;
    if (!st) {
      this.recruitArea(c, d.id, avail, H);
      return;
    }
    // équipement
    (['arme', 'armure', 'relique'] as const).forEach((sl, i) => {
      const it = S().items.find((q) => q.uid === st.gear[sl]);
      const x = 74,
        yy = 112 + i * 80;
      const o = itemSlot(
        s,
        x,
        yy,
        76,
        it?.rarity ?? 'commun',
        it ? EQUIP[it.base].icon : { arme: 'w_epee', armure: 'a_tunique', relique: 'r_anneau' }[sl],
        it?.lvl,
      );
      if (!it) {
        (o.list[1] as Phaser.GameObjects.Image).setTint(0x1c1830).setAlpha(0.7);
        o.add(icon(s, 20, 20, 'g_plus', 28));
      }
      (o.list[0] as Phaser.GameObjects.Image).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        this.close();
        bus.emit('open', 'equipements', { hero: d.id, slot: sl });
      });
      c.add(o);
    });
    const bw = (W - 50) / 2;
    const placed = S().slots.indexOf(d.id);
    const lv = new Button(s, 20 + bw / 2, H - 116, bw, 88, {
      color: 'green',
      label: `Niveau ${st.lvl + 1}`,
      size: 24,
      cost: heroCost(st.lvl, d.rarity),
      hold: 'heros:' + d.id,
      sfx: 'levelup',
      cb: () => levelHero(d.id),
    });
    lv.refreshCost();
    c.add(lv);
    if (st.stars < 5) {
      const need = (st.stars + 1) * 10;
      const pr = new Button(s, 30 + bw * 1.5, H - 116, bw, 88, {
        color: 'purple',
        label: st.lvl >= need ? 'Promouvoir' : `Niv. ${need} requis`,
        size: 22,
        cost: heroStarCost(st.stars, d.rarity),
        sfx: 'star',
        cb: () => starHero(d.id),
      });
      pr.refreshCost();
      if (st.lvl < need) pr.setColor('grey');
      c.add(pr);
    } else c.add(txt(s, 30 + bw * 1.5, H - 116, 'Promotion maximale', 20, { color: '#ffd98a' }));
    c.add(
      new Button(
        s,
        W / 2,
        H - 40,
        W - 40,
        66,
        placed >= 0
          ? { color: 'red', label: 'Retirer du château', size: 24, cb: () => place(placed, null) }
          : { color: 'gold', label: 'Placer sur le château', size: 24, sfx: 'equip', cb: () => this.put2(d.id) },
      ),
    );
  }
  private put2(id: string) {
    const free = S().slots.findIndex((x, i) => !x && i < slotCount());
    if (free >= 0) {
      const b = synergies().length;
      place(free, id);
      if (synergies().length > b)
        bus.emit('toast', 'Synergie activée : ' + CLASS_INFO[HERO[id].cls].synergy, CLASS_INFO[HERO[id].cls].icon);
      return;
    }
    this.close();
    bus.emit('toast', 'Choisissez la place à remplacer');
    bus.emit('replace', id);
  }
  private recruitArea(c: Box, id: string, avail: boolean, H: number) {
    const s = this.s,
      d = HERO[id],
      W = this.dw;
    c.add(txt(s, W / 2, H - 172, `« ${d.lore} »`, 18, { color: '#d9cbe8', wrap: W - 60, stroke: 3 }));
    if (!avail) {
      c.add([
        icon(s, W / 2 - 130, H - 66, 'lock', 60),
        txt(s, W / 2 + 26, H - 66, `Atteignez la vague ${d.unlockWave}`, 25, { color: '#ffb39a' }),
      ]);
      return;
    }
    const b = new Button(s, W / 2, H - 66, W - 60, 104, {
      color: 'gold',
      label: 'Recruter',
      size: 32,
      cost: d.cost,
      sfx: 'recruit',
      cb: () => recruit(id),
    });
    b.refreshCost();
    c.add(b);
  }
}
