import type Phaser from 'phaser';
import { EQUIP, EQUIP_MAX, EquipSlot, RARITIES, STAT_NAME, equipCost, equipValue } from '../../data/equipment';
import { HERO, RARITY } from '../../data/heroes';
import { ItemState, S } from '../../systems/save';
import { equip, levelItem, merge, mergeCandidates, ownerOf, salvage, salvageValue, unequip } from '../../systems/economy';
import { ownedHeroes } from '../../systems/stats';
import { bus } from '../../core/events';
import { pct } from '../../utils/format';
import { Box, Button, face, fit, icon, img, itemSlot, phone, slice, stack, title, txt } from '../components/kit';
import { itemTip, tip, tipZone } from '../tips';
import { Menu, Tabs } from './menu';

const SLOTS: [EquipSlot | null, string][] = [
  [null, 'Tout'],
  ['arme', 'Armes'],
  ['armure', 'Armures'],
  ['relique', 'Reliques'],
];
export interface GearOpen {
  hero?: string;
  slot?: EquipSlot;
}

/** Coffre d'équipements : tri, forge, fusion, recyclage et attribution aux héros. */
export class GearMenu extends Menu {
  private slot: EquipSlot | null;
  private hero: string;
  private sel?: number;
  private grid!: ReturnType<Menu['scroll']>;
  private det: Box;
  private strip: Box;
  private readonly dw = phone() ? 600 : 500;
  constructor(s: Phaser.Scene, o: GearOpen = {}) {
    super(s, 'Équipements', 'arms');
    this.slot = o.slot ?? null;
    this.hero = o.hero ?? S().slots.find((x) => x) ?? ownedHeroes()[0].id;
    const gw = this.R - this.L - this.dw - 26;
    this.put(
      new Tabs(
        s,
        this.L,
        this.T + 30,
        SLOTS.map((q) => q[1]),
        SLOTS.findIndex((q) => q[0] === this.slot),
        (i) => {
          this.slot = SLOTS[i][0];
          this.sel = undefined;
          this.grid.setHeight(0, false);
          this.all();
        },
        Math.min(190, gw / 4 - 8),
      ),
    );
    this.grid = this.scroll(this.L, this.T + 80, gw, this.B - this.T - 80 - 132);
    this.strip = s.add.container(this.L, this.B - 61);
    this.det = s.add.container(this.R - this.dw, this.T);
    this.put(this.strip, slice(s, this.R - this.dw / 2, (this.T + this.B) / 2, this.dw, this.B - this.T, 'plate'), this.det);
    this.all();
    this.on('items', () => this.soon('all', () => this.all()));
    this.on('res', () => this.soon('detail', () => this.detail()));
  }
  private list() {
    const r = (i: ItemState) => RARITIES.indexOf(i.rarity) * 100 + i.lvl;
    return S()
      .items.filter((i) => !this.slot || EQUIP[i.base].slot === this.slot)
      .sort((a, b) => r(b) - r(a) || a.uid - b.uid);
  }
  private all() {
    const l = this.list();
    if (!l.some((i) => i.uid === this.sel)) {
      const g = this.slot && S().heroes[this.hero].gear[this.slot];
      this.sel = g || l[0]?.uid;
    }
    this.cells(l);
    this.heroes();
    this.detail();
  }

  private cells(l: ItemState[]) {
    const s = this.s,
      g = this.grid;
    g.clear();
    if (!l.length) {
      g.content.add([
        icon(s, g.w / 2, 150, 'chest', 170).setTint(0x8f86ad),
        txt(s, g.w / 2, 290, 'Votre râtelier est vide.\nLes boss, certaines vagues et les coffres donnent de l’équipement.', 24, {
          wrap: g.w - 80,
          color: '#c9bcd8',
        }),
      ]);
      g.setHeight(0);
      return;
    }
    const cols = Math.floor((g.w - 20) / 118),
      step = (g.w - 20) / cols;
    l.forEach((it, i) => {
      const x = step * ((i % cols) + 0.5),
        y = 62 + Math.floor(i / cols) * 120,
        o = ownerOf(it.uid);
      if (it.uid === this.sel)
        g.content.add(s.add.image(x, y, 'pt', 'glow').setDisplaySize(190, 190).setTint(0xffe08a).setBlendMode('ADD'));
      const c = itemSlot(s, x, y, 108, it.rarity, EQUIP[it.base].icon, it.lvl);
      const cell = c.list[0] as Phaser.GameObjects.Image;
      cell.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        this.sel = it.uid;
        it.isNew = false;
        bus.emit('sfx', 'click', 0.6);
        this.all();
      });
      tip(cell, () => itemTip(it, this.hero), { tap: () => false }); // un appui choisit l'objet
      if (o) c.add(s.add.image(-34, 32, 'faces', o).setDisplaySize(44, 44));
      if (it.isNew) c.add(img(s, 42, -42, 'dot'));
      c.setSize(108, 108);
      g.content.add(c);
    });
    g.setHeight(Math.ceil(l.length / cols) * 120 + 10);
  }
  private heroes() {
    const s = this.s,
      c = this.strip,
      gw = this.R - this.L - this.dw - 26;
    c.removeAll(true);
    c.add(slice(s, gw / 2, 0, gw, 122, 'inset'));
    const own = ownedHeroes().sort((a, b) => S().heroes[b.id].lvl - S().heroes[a.id].lvl),
      n = Math.min(own.length, Math.floor((gw - 30) / 104));
    let list = own.slice(0, n);
    if (!list.some((h) => h.id === this.hero)) list = [HERO[this.hero], ...list.slice(0, n - 1)];
    list.forEach((h, i) => {
      const f = face(s, 66 + i * 104, 0, 96, h.id, h.rarity, S().heroes[h.id].lvl);
      if (h.id === this.hero)
        f.addAt(s.add.image(0, 0, 'pt', 'glow').setDisplaySize(170, 170).setTint(0xffe08a).setBlendMode('ADD'), 0);
      (f.list[h.id === this.hero ? 1 : 0] as Phaser.GameObjects.Image)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.hero = h.id;
          bus.emit('sfx', 'click', 0.6);
          this.heroes();
          this.detail();
        });
      c.add(f);
    });
  }
  private detail() {
    const s = this.s,
      c = this.det,
      W = this.dw,
      H = this.B - this.T,
      it = S().items.find((i) => i.uid === this.sel);
    // du bas vers le haut : fusion et recyclage, forge, équiper ; sur téléphone les boutons à deux lignes grandissent et l'objet recule
    const h1 = phone() ? 102 : 88,
      h2 = phone() ? 102 : 92,
      y1 = H - 22 - h1 / 2,
      y2 = y1 - h1 / 2 - 12 - h2 / 2,
      y3 = y2 - h2 / 2 - 12 - 41,
      up = phone() ? 30 : 0;
    c.removeAll(true);
    if (!it) {
      c.add(txt(s, W / 2, H / 2, 'Sélectionnez un objet', 24, { color: '#c9bcd8' }));
      return;
    }
    const b = EQUIP[it.base],
      o = ownerOf(it.uid),
      v = (l: number) => equipValue(b.value, it.rarity, l, b.stat),
      sv = (l: number) => equipValue(b.subValue!, it.rarity, l, b.sub!);
    // toute la description, de la vignette à la dernière phrase, ouvre la fiche complète de l'objet
    const top = y3 - 41 - 8;
    c.add(tipZone(s, W / 2, (18 + top) / 2, W - 30, top - 18, () => itemTip(it, this.hero)));
    c.add([
      s.add
        .image(W / 2, 134 - up / 2, 'pt', 'glow')
        .setDisplaySize(430, 430)
        .setTint(RARITY[it.rarity].color)
        .setAlpha(0.55)
        .setBlendMode('ADD'),
      itemSlot(s, W / 2, 134 - up / 2, 206 - up, it.rarity, b.icon),
    ]);
    c.add([
      fit(title(s, W / 2, 268 - up, b.name, 32), W - 50),
      txt(s, W / 2, 308 - up, `${RARITY[it.rarity].name}, niveau ${it.lvl}`, 22, { color: RARITY[it.rarity].css }),
    ]);
    c.add(slice(s, W / 2, 384 - up, W - 40, b.sub ? 112 : 78, 'inset'));
    const sg = (st: string) => (st === 'cd' ? '−' : '+');
    const stat = (y: number, k: typeof b.stat, n: number, size: number, color: string) =>
      c.add(fit(txt(s, W / 2, y, `${sg(k)}${pct(n, 1)} ${STAT_NAME[k]}`, size, { color }), W - 72));
    stat((b.sub ? 362 : 384) - up, b.stat, v(it.lvl), 25, '#ffe9b8');
    if (b.sub) stat(404 - up, b.sub, sv(it.lvl), 22, '#bfe6ff');
    const cur = S().items.find((q) => q.uid === S().heroes[this.hero].gear[b.slot]);
    const hn = HERO[this.hero].name;
    const worn = fit(
      txt(
        s,
        W / 2,
        462 - up,
        o
          ? `Porté par ${HERO[o].name}`
          : cur
            ? `${hn} porte : ${EQUIP[cur.base].name}, ${RARITY[cur.rarity].name.toLowerCase()}`
            : `${hn} n’a rien à cet emplacement`,
        19,
        { color: '#c9bcd8' },
      ),
      W - 50,
    );
    c.add(worn);
    // les tireurs restent à l'abri : autant le dire avant de leur donner de la vie
    if (HERO[this.hero].role === 'ranged' && (b.stat === 'hp' || b.sub === 'hp')) {
      const n = fit(txt(s, W / 2, 0, `${hn} tire à l’abri des tours : la vie ne lui sert pas`, 19, { color: '#ffb39a' }), W - 50);
      stack(462 - up - (worn.displayHeight + n.displayHeight - 8) / 2, -8, worn, n);
      c.add(n);
    }
    c.add(
      new Button(
        s,
        W / 2,
        y3,
        W - 44,
        82,
        o === this.hero
          ? { color: 'grey', label: 'Retirer', size: 26, cb: () => unequip(this.hero, b.slot) }
          : { color: 'gold', label: `Équiper ${hn}`, size: 26, sfx: 'equip', cb: () => equip(this.hero, it.uid) },
      ),
    );
    if (it.lvl < EQUIP_MAX) {
      const u = new Button(s, W / 2, y2, W - 44, h2, {
        color: 'green',
        label: `Forger au niveau ${it.lvl + 1}`,
        size: 25,
        cost: equipCost(it.rarity, it.lvl),
        hold: 'forge:' + it.uid,
        sfx: 'hammer',
        cb: () => levelItem(it.uid),
      });
      u.refreshCost();
      c.add(u);
    } else c.add(txt(s, W / 2, y2, 'Forge maximale atteinte', 23, { color: '#ffd98a' }));
    const bw = (W - 54) / 2,
      n = mergeCandidates(it).length,
      r = RARITIES.indexOf(it.rarity);
    const m = new Button(s, 22 + bw / 2, y1, bw, h1, {
      color: r < 4 && n >= 2 && !o ? 'purple' : 'grey',
      label: 'Fusionner',
      size: 24,
      sub:
        r >= 4
          ? 'rareté maximale'
          : o
            ? 'retirez-le d’abord'
            : `${Math.min(3, n + 1)} / 3 ${RARITY[it.rarity].name.toLowerCase()}s`,
      sfx: 'merge',
      cb: () => {
        const go = () => {
          const x = merge(it.uid);
          if (!x) return bus.emit('toast', o ? 'Cet objet est porté par un héros' : 'Il faut trois objets libres de même rareté');
          this.sel = x.uid;
          bus.emit('reveal', [x]);
        };
        const spent = [it, ...mergeCandidates(it).slice(0, 2)];
        if (o || r >= 4 || spent.length < 3 || spent.every((q) => q.lvl === 1)) return go();
        bus.emit('confirm', {
          name: 'Fusionner ?',
          text: `Ces trois objets disparaîtront, avec les niveaux de forge déjà payés : ${spent.map((q) => `${EQUIP[q.base].name} (niv. ${q.lvl})`).join(', ')}.`,
          action: 'Fusionner',
          cb: go,
        });
      },
    });
    c.add(m);
    const sal = salvageValue(it);
    c.add(
      new Button(s, 32 + bw * 1.5, y1, bw, h1, {
        color: o ? 'grey' : 'red',
        label: 'Recycler',
        size: 24,
        gain: sal,
        cb: () => {
          const go = () => salvage(it.uid) || bus.emit('toast', 'Cet objet est porté par un héros');
          if (o || (r < 2 && it.lvl === 1)) return go();
          bus.emit('confirm', {
            name: 'Recycler ?',
            text: `${b.name}, ${RARITY[it.rarity].name.toLowerCase()} de niveau ${it.lvl}, sera détruit contre quelques ressources.`,
            action: 'Recycler',
            cb: go,
          });
        },
      }),
    );
  }
}
