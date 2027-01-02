import type Phaser from 'phaser';
import { CLASS_INFO, ELEMENT, HERO, HEROES, RARITY } from '../../data/heroes';
import { EQUIP } from '../../data/equipment';
import { heroCost, heroStarCost, skillCost } from '../../config/balance';
import type { HeroClass, HeroDef } from '../../data/types';
import { S } from '../../systems/save';
import { high as tooHigh, passiveNotes } from '../../systems/spells';
import { heroAvailable, heroStats, slotCount, synergies } from '../../systems/stats';
import { levelHero, place, recruit, starHero } from '../../systems/economy';
import { dec, full, num, pct } from '../../utils/format';
import { Box, Button, fit, icon, img, itemSlot, phone, quote, slice, stack, stars, tall, tallest, title, txt } from '../components/kit';
import { heroArt, heroCard } from '../components/hero';
import { Line, Tip, costTip, itemTip, price, spellTip, tip, tipZone } from '../tips';
import { Menu, kv } from './menu';
import { bus } from '../../core/events';

/** Pas des lignes de chiffres. */
const STAT = () => (phone() ? 33 : 29);
/** Hauteur réservée aux boutons en bas de la fiche : héros possédé, héros à recruter. */
const LOW_OWNED = 182;
const LOW_RECRUIT = 124;
const CLASSES = Object.keys(CLASS_INFO) as HeroClass[];

/** Galerie des héros : collection filtrable à gauche, fiche détaillée à droite. */
export class HeroesMenu extends Menu {
  private filter: HeroClass | null = null;
  private grid!: ReturnType<Menu['scroll']>;
  private det!: Box;
  private chips!: Box;
  private sel: string;
  private readonly dw = phone() ? 640 : 500;
  private readonly fiche: { box: number; passive: number; owned: number; hire: number };
  private owned = new Set<string>();
  private at: Record<string, { x: number; y: number; w: number; c?: Box }> = {};

  constructor(s: Phaser.Scene, sel?: string) {
    super(s, 'Héros', 'helmet');
    this.sel = sel ?? S().slots.find((x) => x) ?? 'aldric';
    this.chips = s.add.container(0, 0);
    this.put(this.chips);
    this.grid = this.scroll(this.L, this.T + 84, this.R - this.L - this.dw - 26, this.B - this.T - 84);
    this.put(slice(s, this.R - this.dw / 2, (this.T + this.B) / 2, this.dw, this.B - this.T, 'plate'));
    this.det = s.add.container(this.R - this.dw, this.T);
    this.put(this.det);
    this.fiche = this.measure();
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
    const step = Math.min(80, (this.R - this.L - this.dw - 26) / n);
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
    // téléphone : des cartes plus grandes, pour que leur nom reste lisible
    const big = phone() ? 262 : 206,
      cols = Math.max(3, Math.floor(g.w / (big - 6)));
    const w = Math.min(big, (g.w - 24) / cols - 14);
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

  /**
   * Partage de la fiche, de haut en bas : illustration, nom, chiffres, compétence, passif, promotion ou présentation, boutons.
   * Chaque bloc reçoit la hauteur de son texte le plus long, tous héros confondus, et l'illustration prend le reste :
   * rien ne se recouvre, et la fiche ne bouge pas quand on passe d'un héros à l'autre. Sur téléphone, où la place manque,
   * un héros possédé récupère pour son illustration et ses équipements la hauteur de la présentation, qu'il n'affiche pas.
   */
  private measure() {
    const W = this.dw,
      H = this.B - this.T,
      high = (size: number, wrap: number, text: (d: HeroDef) => string) =>
        tallest(this.s, size, wrap, HEROES.map(text), { stroke: 3 });
    const box = Math.max(112, high(22, W, () => 'A') + high(17, W - 164, (d) => d.skill.desc) + 14),
      passive = high(18, W, () => 'A'),
      lore = high(18, W - 60, (d) => quote(d.lore)),
      promo = passive * 0.375, // serrée sous le passif : l'illustration garde sa taille
      // sous l'illustration : nom et titre (82), chiffres (3 lignes), compétence, passif, puis les boutons
      room = H - passive - box - 3 * STAT() - 82 - 32,
      hire = Math.min(300, room - LOW_RECRUIT - lore),
      owned = Math.min(300, room - LOW_OWNED - promo);
    const both = Math.min(owned, hire);
    return { box, passive, owned: phone() ? owned : both, hire: phone() ? hire : both };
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
    const { box, passive, owned, hire } = this.fiche,
      art = st ? owned : hire,
      foot = 20 + art; // bas de l'illustration
    c.add([
      heroArt(s, W / 2, 20 + art / 2, W - 52, art, d.id, !avail && !st),
      slice(s, W / 2, 20 + art / 2, W - 32, art + 16, 'pic_frame'),
    ]);
    c.add(
      slice(
        s,
        W / 2,
        foot + 14,
        W - 14,
        98,
        'ribbon_' + (d.rarity === 'legendaire' || d.rarity === 'mythique' ? 'gold' : 'blue'),
      ),
    );
    const high = tall(d.name);
    c.add(fit(title(s, W / 2, foot + (high ? 8 : 5.5), d.name, high ? 30 : 34), W - 190));
    c.add(fit(txt(s, W / 2, foot + 63, d.title, 21, { color: '#e6d8f4' }), W - 120));
    const rt = txt(s, 48, 46, RARITY[d.rarity].name, 21, { ox: 0, color: RARITY[d.rarity].css });
    const ct = txt(s, W - 84, 46, CLASS_INFO[d.cls].name, 20, { ox: 1 });
    const ph = Math.max(44, rt.height + 11);
    c.add([slice(s, 48 + rt.width / 2, 47, rt.width + 34, ph, 'pill'), rt]);
    c.add([slice(s, W - 76 - ct.width / 2, 47, ct.width + 66, ph, 'pill'), ct]);
    c.add([img(s, W - 56, 47, 'round_blue').setDisplaySize(56, 56), icon(s, W - 56, 46, CLASS_INFO[d.cls].icon, 34)]);
    if (st) c.add(stars(s, W / 2, foot - 46, st.stars, 34));
    const hs = heroStats(d.id);
    const nx = heroStats(d.id, undefined, 1);
    let y = foot + 96;
    /** intitulé, valeur, puis pour les nombres le détail de l'infobulle, et son grand chiffre s'il diffère de la valeur */
    type Cell = [string, () => string, (() => Line[])?, (() => string)?];
    const cell = (x: number, w: number, [k, v, more, big = v]: Cell) => {
      c.add(kv(s, x, y, w, k, v(), 20));
      if (more) c.add(tipZone(s, x + w / 2, y, w + 12, STAT(), () => ({ name: k, big: full(big), lines: more() })));
    };
    const line = (a: Cell, b: Cell) => {
      cell(26, W / 2 - 24, a);
      cell(W / 2 + 24, W / 2 - 50, b);
      y += STAT();
    };
    /** ce que rapporte le niveau suivant, et son prix */
    const next = (v: string) => (): Line[] =>
      st
        ? [
            [`Au niveau ${st.lvl + 1}`, v, '#a8e88a'],
            { head: `Prix du niveau ${st.lvl + 1}` },
            ...price(heroCost(st.lvl, d.rarity)),
          ]
        : [];
    line(
      ['Dégâts', () => num(hs.dmg) + (st ? ` (+${num(nx.dmg - hs.dmg)})` : ''), next(full(() => num(nx.dmg))), () => num(hs.dmg)],
      [
        'Cadence',
        () => dec(hs.rate, 2) + '/s',
        () => ['Attaques par seconde.', ...(d.role === 'melee' ? [`Hors de portée, car trop haut : ${tooHigh()}.`] : [])],
      ],
    );
    line(d.role === 'melee' ? ['Vie', () => num(hs.hp), next(full(() => num(nx.hp)))] : ['Portée', () => 'Totale'], [
      'Critique',
      () => pct(hs.crit),
      () => ['Chances de porter un coup critique.', ['Dégâts d’un critique', full(() => pct(hs.critDmg))]],
    ]);
    line(['Élément', () => ELEMENT[d.element].name], ['Puissance', () => num(hs.power), next(full(() => num(nx.power)))]);
    y -= STAT() - 18; // bas de la dernière ligne de chiffres
    const mid = y + box / 2;
    c.add(slice(s, W / 2, mid, W - 32, box, 'inset'));
    c.add(
      tipZone(s, W / 2, mid, W - 32, box, () => spellTip(hs, st && st.skill < 50 ? skillCost(st.skill, d.rarity) : undefined)),
    );
    c.add(img(s, 72, mid, 'slot_' + d.rarity).setDisplaySize(88, 88));
    c.add(s.add.image(72, mid, 'skills', d.id).setDisplaySize(70, 70));
    const sn = fit(txt(s, 128, 0, d.skill.name + (st ? `  niv. ${st.skill}` : ''), 22, { ox: 0, color: '#ffd98a' }), W - 160),
      sd = txt(s, 128, 0, d.skill.desc, 17, { ox: 0, align: 'left', wrap: W - 164, color: '#eee6ff', stroke: 3 });
    stack(mid - (sn.displayHeight + sd.height - 4) / 2, -4, sn, sd);
    c.add([sn, sd]);
    y += box + 3;
    const two = !!st && st.stars < 5; // une deuxième ligne annonce la promotion
    const mark = passiveNotes(hs);
    if (mark.length)
      c.add(
        tipZone(s, W / 2, y + passive * (two ? 0.3 : 0.5), W - 48, passive * (two ? 0.6 : 1), () => ({
          name: 'Passif',
          lines: [{ text: d.passive, color: '#b9f0a0' }, ...mark],
        })),
      );
    c.add(
      fit(txt(s, W / 2, y + passive * (two ? 0.4 : 0.5), 'Passif : ' + d.passive, 18, { color: '#b9f0a0', stroke: 3 }), W - 48),
    );
    y += passive;
    if (!st) {
      this.recruitArea(c, d.id, avail, y, H);
      return;
    }
    const up = heroStats(d.id, undefined, 0, 1),
      gain = () => `+${pct(up.dmg / hs.dmg - 1)} de dégâts` + (d.role === 'melee' ? ` et +${pct(up.hp / hs.hp - 1)} de vie` : ''),
      promo = (): Tip => ({
        name: 'Promotion',
        icon: 'xp',
        sub: `${st.stars + 1} étoile${st.stars ? 's' : ''}, à partir du niveau ${(st.stars + 1) * 10}`,
        lines: [full(gain), { head: 'Prix' }, ...price(heroStarCost(st.stars, d.rarity))],
      });
    if (two) {
      c.add(tipZone(s, W / 2, y + passive * 0.1, W - 48, passive * 0.8, promo));
      c.add(fit(txt(s, W / 2, y + passive * 0.1, 'Promotion : ' + gain(), 18, { color: '#ffd98a', stroke: 3 }), W - 48));
    }
    // équipement : trois cases en colonne sous la rareté ; illustration trop basse, elles encadrent le personnage
    const col = Math.min(76, (foot - 114) / 3), // entre la rareté et le ruban du nom
      row = col < 52,
      z = row ? Math.min(96, foot - 112) : col;
    (['arme', 'armure', 'relique'] as const).forEach((sl, i) => {
      const it = S().items.find((q) => q.uid === st.gear[sl]);
      const x = row ? [34 + z / 2, 42 + z * 1.5, W - 34 - z / 2][i] : 74,
        yy = row ? 76 + z / 2 : 76 + z / 2 + (z + 4) * i;
      const o = itemSlot(
        s,
        x,
        yy,
        z,
        it?.rarity ?? 'commun',
        it ? EQUIP[it.base].icon : { arme: 'w_epee', armure: 'a_tunique', relique: 'r_anneau' }[sl],
        it?.lvl,
      );
      if (!it) {
        (o.list[1] as Phaser.GameObjects.Image).setTint(0x1c1830).setAlpha(0.7);
        o.add(icon(s, z * 0.27, z * 0.27, 'g_plus', 28));
      }
      (o.list[0] as Phaser.GameObjects.Image).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        this.close();
        bus.emit('open', 'equipements', { hero: d.id, slot: sl });
      });
      if (it) tip(o.list[0] as Phaser.GameObjects.Image, () => itemTip(it, d.id), { tap: () => false }); // un appui ouvre les équipements
      c.add(o);
    });
    const bw = (W - 50) / 2;
    const placed = S().slots.indexOf(d.id);
    const lv = new Button(s, 20 + bw / 2, H - 134, bw, 88, {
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
      const pr = new Button(s, 30 + bw * 1.5, H - 134, bw, 88, {
        color: 'purple',
        label: st.lvl >= need ? 'Promouvoir' : `Niv. ${need} requis`,
        size: 22,
        cost: heroStarCost(st.stars, d.rarity),
        tip: { f: promo },
        sfx: 'star',
        cb: () => starHero(d.id),
      });
      pr.refreshCost();
      if (st.lvl < need) pr.setColor('grey');
      c.add(pr);
    } else c.add(fit(txt(s, 30 + bw * 1.5, H - 134, 'Promotion maximale', 20, { color: '#ffd98a' }), bw));
    c.add(
      new Button(
        s,
        W / 2,
        H - 51,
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
  private recruitArea(c: Box, id: string, avail: boolean, y: number, H: number) {
    const s = this.s,
      d = HERO[id],
      W = this.dw;
    // la présentation se centre entre le passif et le bouton
    if (avail)
      c.add(
        tipZone(s, W / 2, (y + H - LOW_RECRUIT) / 2, W - 50, H - LOW_RECRUIT - y, () => costTip('Recruter ' + d.name, d.cost)),
      );
    c.add(txt(s, W / 2, (y + H - LOW_RECRUIT) / 2, quote(d.lore), 18, { color: '#d9cbe8', wrap: W - 60, stroke: 3 }));
    if (!avail) {
      c.add([
        icon(s, W / 2 - 146, H - 70, 'lock', 60),
        txt(s, W / 2 + 26, H - 70, `Atteignez la vague ${d.unlockWave}`, 25, { color: '#ffb39a' }),
      ]);
      return;
    }
    const b = new Button(s, W / 2, H - 70, W - 40, 100, {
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
