import type Phaser from 'phaser';
import { TALENTS, TalentDef } from '../../data/upgrades';
import { skillCost } from '../../config/balance';
import { S, save } from '../../systems/save';
import { heroStats, ownedHeroes, tal, talentPointsLeft, talentPointsSpent, talentPointsTotal } from '../../systems/stats';
import { levelSkill } from '../../systems/economy';
import { spellText } from '../../systems/spells';
import { bus } from '../../core/events';
import { dec, full } from '../../utils/format';
import { Box, Button, fit, fitBox, icon, img, slice, stack, title, txt } from '../components/kit';
import { spellTip, tipOf, tipZone } from '../tips';
import { Menu, Tabs, row } from './menu';

const BRANCH = [
  ['guerre', 'Guerre', 'red'],
  ['magie', 'Magie', 'blue'],
  ['royaume', 'Royaume', 'gold'],
] as const;

/** Compétences : arbre de talents commun et niveaux des compétences de chaque héros. */
export class SkillsMenu extends Menu {
  private body: Box;
  private tab: number;
  private list?: ReturnType<Menu['scroll']>;
  constructor(s: Phaser.Scene, tab = 0) {
    super(s, 'Compétences', 'book');
    this.tab = tab;
    this.put(
      new Tabs(
        s,
        this.L,
        this.T + 30,
        ['Talents', 'Sorts des héros'],
        tab,
        (i) => {
          this.tab = i;
          this.draw();
        },
        260,
      ),
    );
    this.body = s.add.container(0, 0);
    this.put(this.body);
    this.draw();
    for (const e of ['hero', 'talent', 'res']) this.on(e, () => this.soon('draw', () => this.draw()));
  }
  private draw() {
    if (this.tab === 1) return this.spells();
    this.body.removeAll(true);
    this.list = undefined;
    this.talents();
  }

  private talents() {
    const s = this.s,
      left = talentPointsLeft(),
      full = TALENTS.every((t) => tal(t.id) >= t.max);
    this.body.add([
      icon(s, this.R - 330, this.T + 30, 'xp', 52),
      txt(s, this.R - 296, this.T + 30, full ? 'Talents au maximum' : `${left} point${left > 1 ? 's' : ''} à répartir`, 25, {
        ox: 0,
        color: left ? '#b6f08a' : '#c9bcd8',
      }),
    ]);
    const top = this.T + 76,
      H = this.B - top,
      cw = (this.R - this.L - 40) / 3;
    BRANCH.forEach(([id, name, col], b) => {
      const x = this.L + b * (cw + 20);
      const spent = TALENTS.filter((t) => t.branch === id).reduce((a, t) => a + tal(t.id), 0);
      this.body.add([
        slice(s, x + cw / 2, top + H / 2, cw, H, 'plate'),
        slice(s, x + cw / 2, top + 40, Math.min(420, cw - 20), 96, 'ribbon_' + col),
        title(s, x + cw / 2, top + 32, name, 30),
      ]);
      const rh = (H - 100) / 4;
      TALENTS.filter((t) => t.branch === id).forEach((t, i) =>
        this.talent(t, x + 16, top + 92 + i * rh, cw - 32, rh - 10, spent, left),
      );
    });
    if (talentPointsSpent())
      this.body.add(
        new Button(s, this.R - 480, this.T + 30, 220, 60, {
          color: 'grey',
          label: 'Redistribuer',
          size: 21,
          cb: () => {
            S().talents = {};
            save.write();
            bus.emit('talent');
            bus.emit('toast', 'Points de talent récupérés', 'xp');
          },
        }),
      );
  }
  private talent(t: TalentDef, x: number, y: number, w: number, h: number, spent: number, left: number) {
    const s = this.s,
      l = tal(t.id),
      open = spent >= t.need,
      c = row(s, x, y, w, h);
    const z = tipZone(s, w / 2, h / 2, w, h, () => ({
      name: t.name,
      icon: t.icon,
      sub: `Niveau ${l} / ${t.max}`,
      lines: [
        ...(open ? [] : [{ text: `${t.need} points dans la branche requis`, color: '#ff9a8a' }]),
        full(() => t.text(Math.max(1, l))),
        ...(l && l < t.max ? [{ head: `Au niveau ${l + 1}` }, { text: full(() => t.text(l + 1)), color: '#a8e88a' }] : []),
      ],
    }));
    c.add(z);
    // à gauche l'icône et son niveau, au centre le nom et l'effet, à droite le bouton
    c.add(img(s, 58, h / 2 - 15, 'slot_' + (l >= t.max ? 'legendaire' : l ? 'epique' : 'commun')).setDisplaySize(86, 86));
    const ic = icon(s, 58, h / 2 - 15, t.icon, 60);
    if (!open) ic.setTint(0x554a70);
    c.add([ic, txt(s, 58, h - 27, `${l} / ${t.max}`, 20, { color: '#ffd98a' })]);
    const room = w - 212,
      nt = fit(txt(s, 110, 0, t.name, 23, { ox: 0 }), room),
      tt = fitBox(
        txt(s, 110, 0, open ? t.text(Math.max(1, l)) : `${t.need} points dans la branche requis`, 17, {
          ox: 0,
          align: 'left',
          wrap: room,
          color: open ? '#d8ccf0' : '#ff9a8a',
          stroke: 3,
        }),
        room,
        h - 18 - nt.displayHeight,
      );
    stack((h - nt.displayHeight - tt.displayHeight) / 2, 0, nt, tt);
    c.add([nt, tt]);
    if (open && l < t.max)
      c.add(
        new Button(s, w - 54, h / 2, 78, 78, {
          round: true,
          color: left ? 'green' : 'grey',
          icon: 'g_plus',
          tip: { f: tipOf(z)!.f, at: z },
          sfx: 'levelup',
          cb: () => {
            if (talentPointsTotal() <= talentPointsSpent()) {
              bus.emit('toast', 'Un point de talent toutes les 2 vagues inédites, et un de plus toutes les 10');
              return;
            }
            S().talents[t.id] = l + 1;
            bus.emit('talent');
          },
        }),
      );
    else if (l >= t.max) c.add(icon(s, w - 54, h / 2, 'g_check', 50));
    else c.add(icon(s, w - 54, h / 2, 'lock', 54));
    this.body.add(c);
  }

  private spells() {
    const s = this.s,
      top = this.T + 76;
    if (!this.list) {
      this.body.removeAll(true);
      this.body.add((this.list = this.scroll(this.L, top, this.R - this.L, this.B - top)));
    }
    const sc = this.list;
    sc.clear();
    const list = ownedHeroes(),
      cols = this.w > 1500 ? 2 : 1,
      cw = (sc.w - 30 - (cols - 1) * 16) / cols,
      room = cw - 372;
    const texts = list.map((d) => {
      const hs = heroStats(d.id),
        info = `${d.name}, niv. ${S().heroes[d.id].skill}   ${d.skill.mana} mana   ${dec(hs.cd, 1)} s`;
      return [
        fit(txt(s, 150, 0, d.skill.name, 25, { ox: 0, color: '#ffd98a' }), room),
        fit(txt(s, 150, 0, info, 18, { ox: 0, color: '#c9bcd8' }), room),
        txt(s, 150, 0, d.skill.desc, 17, { ox: 0, align: 'left', wrap: room, stroke: 3 }),
        txt(s, 150, 0, spellText(hs), 17, { ox: 0, align: 'left', wrap: room, color: '#9fdcff', stroke: 3 }),
      ];
    });
    // quatre textes, dont les marges se chevauchent de 6 px ; toutes les cartes ont la hauteur de la plus remplie
    const high = (t: Phaser.GameObjects.Text[]) => t.reduce((a, q) => a + q.displayHeight - 6, 6),
      rh = Math.max(166, Math.ceil(Math.max(...texts.map(high)) + 22));
    list.forEach((d, i) => {
      const st = S().heroes[d.id],
        c = row(s, (i % cols) * (cw + 16), Math.floor(i / cols) * (rh + 12), cw, rh),
        t = texts[i],
        say = () => spellTip(heroStats(d.id), st.skill < 50 ? skillCost(st.skill, d.rarity) : undefined),
        z = tipZone(s, cw / 2, rh / 2, cw, rh, say);
      c.add(z);
      c.add(img(s, 76, rh / 2, 'slot_' + d.rarity).setDisplaySize(118, 118));
      c.add(s.add.image(76, rh / 2, 'skills', d.id).setDisplaySize(94, 94));
      stack((rh - high(t)) / 2, -6, ...t);
      c.add(t);
      if (st.skill < 50) {
        const b = new Button(s, cw - 112, rh / 2, 190, 92, {
          color: 'purple',
          label: `Niveau ${st.skill + 1}`,
          size: 22,
          cost: skillCost(st.skill, d.rarity),
          hold: 'sort:' + d.id,
          tip: { f: say, at: z },
          sfx: 'arcane',
          cb: () => levelSkill(d.id),
        });
        b.refreshCost();
        c.add(b);
      }
      sc.content.add(c);
    });
    sc.setHeight(Math.ceil(list.length / cols) * (rh + 12));
  }
}
