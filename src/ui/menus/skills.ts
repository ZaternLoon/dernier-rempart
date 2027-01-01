import type Phaser from 'phaser';
import { HERO } from '../../data/heroes';
import { TALENTS, TalentDef } from '../../data/upgrades';
import { skillCost, skillMult } from '../../config/balance';
import { S, save } from '../../systems/save';
import { heroStats, ownedHeroes, tal, talentPointsSpent, talentPointsTotal } from '../../systems/stats';
import { levelSkill } from '../../systems/economy';
import { bus } from '../../core/events';
import { num } from '../../utils/format';
import { Box, Button, fit, icon, img, slice, title, txt } from '../components/kit';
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
  private y0 = 0;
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
          this.y0 = 0;
          this.draw();
        },
        260,
      ),
    );
    this.body = s.add.container(0, 0);
    this.put(this.body);
    this.draw();
    this.on('hero', () => this.draw());
    this.on('talent', () => this.draw());
  }
  private draw() {
    this.body.removeAll(true);
    if (this.tab === 0) this.talents();
    else this.spells();
  }

  private talents() {
    const s = this.s,
      left = talentPointsTotal() - talentPointsSpent();
    this.body.add([
      icon(s, this.R - 330, this.T + 30, 'xp', 52),
      txt(s, this.R - 296, this.T + 30, `${left} point${left > 1 ? 's' : ''} à répartir`, 25, {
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
    const r = new Button(s, this.R - 620, this.T + 30, 240, 60, {
      color: 'grey',
      label: 'Redistribuer',
      size: 21,
      sub: undefined,
      cb: () => {
        S().talents = {};
        save.write();
        bus.emit('talent');
        bus.emit('upgrade', '');
        bus.emit('toast', 'Points de talent récupérés', 'xp');
      },
    });
    if (this.w > 1500 && talentPointsSpent()) this.body.add(r);
    else r.destroy();
  }
  private talent(t: TalentDef, x: number, y: number, w: number, h: number, spent: number, left: number) {
    const s = this.s,
      l = tal(t.id),
      open = spent >= t.need,
      c = row(s, x, y, w, h);
    c.add(img(s, 58, h / 2, 'slot_' + (l >= t.max ? 'legendaire' : l ? 'epique' : 'commun')).setDisplaySize(90, 90));
    const ic = icon(s, 58, h / 2, t.icon, 62);
    if (!open) ic.setTint(0x554a70);
    c.add([
      ic,
      fit(txt(s, 116, h / 2 - 38, t.name, 23, { ox: 0 }), w - 210),
      txt(s, 116, h / 2 - 8, `${l} / ${t.max}`, 20, { ox: 0, color: '#ffd98a' }),
    ]);
    c.add(
      txt(s, 116, h / 2 + 32, open ? t.text(Math.max(1, l)) : `${t.need} points dans la branche requis`, 17, {
        ox: 0,
        align: 'left',
        wrap: w - 220,
        color: open ? '#d8ccf0' : '#ff9a8a',
        stroke: 3,
      }),
    );
    if (open && l < t.max)
      c.add(
        new Button(s, w - 54, h / 2, 78, 78, {
          round: true,
          color: left ? 'green' : 'grey',
          icon: 'g_plus',
          sfx: 'levelup',
          cb: () => {
            if (talentPointsTotal() <= talentPointsSpent()) {
              bus.emit('toast', 'Un point de talent toutes les deux vagues inédites');
              return;
            }
            S().talents[t.id] = l + 1;
            bus.emit('talent');
            bus.emit('upgrade', '');
          },
        }),
      );
    else if (l >= t.max) c.add(icon(s, w - 54, h / 2, 'g_check', 50));
    else c.add(icon(s, w - 54, h / 2, 'lock', 54));
    this.body.add(c);
  }

  private spells() {
    const s = this.s,
      top = this.T + 76,
      sc = this.scroll(this.L, top, this.R - this.L, this.B - top);
    this.body.add(sc);
    const list = ownedHeroes(),
      cols = this.w > 1500 ? 2 : 1,
      cw = (sc.w - 30 - (cols - 1) * 16) / cols,
      rh = 148;
    list.forEach((d, i) => {
      const st = S().heroes[d.id],
        hs = heroStats(d.id),
        c = row(s, (i % cols) * (cw + 16), Math.floor(i / cols) * (rh + 12), cw, rh);
      c.add(img(s, 76, rh / 2, 'slot_' + d.rarity).setDisplaySize(118, 118));
      c.add(s.add.image(76, rh / 2, 'skills', d.id).setDisplaySize(94, 94));
      c.add(fit(txt(s, 150, 28, `${d.skill.name}`, 25, { ox: 0, color: '#ffd98a' }), cw - 370));
      c.add(txt(s, 150, 56, `${d.name}, niveau ${st.skill}`, 18, { ox: 0, color: '#c9bcd8' }));
      c.add(txt(s, 150, 88, d.skill.desc, 17, { ox: 0, align: 'left', wrap: cw - 372, stroke: 3 }));
      c.add(
        txt(
          s,
          150,
          126,
          `${d.skill.mana} mana   ${hs.cd.toFixed(1).replace('.', ',')} s   puissance ×${(HERO[d.id].skill.power * skillMult(st.skill)).toFixed(1).replace('.', ',')}`,
          17,
          { ox: 0, color: '#9fdcff', stroke: 3 },
        ),
      );
      if (st.skill < 50) {
        const b = new Button(s, cw - 112, rh / 2, 190, 92, {
          color: 'purple',
          label: `Niveau ${st.skill + 1}`,
          size: 22,
          cost: skillCost(st.skill, d.rarity),
          hold: true,
          sfx: 'arcane',
          cb: () => {
            this.y0 = sc.content.y;
            levelSkill(d.id);
          },
        });
        b.refreshCost();
        c.add(b);
      }
      c.add(txt(s, cw - 112, rh - 14, `${num(hs.skillDmg)} dégâts`, 1, {}).setVisible(false));
      sc.content.add(c);
    });
    sc.content.y = this.y0;
    sc.setHeight(Math.ceil(list.length / cols) * (rh + 12));
  }
}
