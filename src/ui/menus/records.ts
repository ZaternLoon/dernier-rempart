import type Phaser from 'phaser';
import { ACHIEVEMENTS } from '../../data/achievements';
import { BOSSES, ENEMIES } from '../../data/enemies';
import { ELEMENT } from '../../data/heroes';
import { S } from '../../systems/save';
import { achReady, achStep, achValue, claimAch } from '../../systems/progress';
import { armyPower, army, arrowRate } from '../../systems/stats';
import { bus } from '../../core/events';
import { dec, full, num, pct, time } from '../../utils/format';
import { Bar, Box, Button, CostView, fit, fitBox, icon, img, phone, stack, title, txt } from '../components/kit';
import { POWER_NOTE, foeTip, gains, tipOf, tipZone, traitsOf } from '../tips';
import { Menu, Tabs, kv, row } from './menu';

/** Succès à paliers, avec récompenses à réclamer. */
export class AchievementsMenu extends Menu {
  private sc: ReturnType<Menu['scroll']>;
  constructor(s: Phaser.Scene) {
    super(s, 'Succès', 'trophy');
    this.sc = this.scroll(this.L, this.T, this.R - this.L, this.B - this.T);
    this.draw();
    this.on('ach', () => this.draw());
  }
  private draw() {
    const s = this.s,
      sc = this.sc;
    sc.clear();
    const cols = this.w > 1400 ? 2 : 1,
      cw = (sc.w - 30 - (cols - 1) * 16) / cols,
      rh = 148;
    const list = [...ACHIEVEMENTS].sort(
      (a, b) =>
        Number(achReady(b)) - Number(achReady(a)) || Number(achStep(a) >= a.steps.length) - Number(achStep(b) >= b.steps.length),
    );
    list.forEach((a, i) => {
      const st = achStep(a),
        done = st >= a.steps.length,
        n = a.steps[Math.min(st, a.steps.length - 1)],
        v = achValue(a),
        ready = achReady(a);
      const c = row(s, (i % cols) * (cw + 16), 6 + Math.floor(i / cols) * (rh + 12), cw, rh, ready ? 'plate' : 'inset'),
        z = tipZone(s, cw / 2, rh / 2, cw, rh, () => ({
          name: a.name,
          icon: a.icon,
          sub: done ? 'Tous les paliers sont atteints' : a.desc(n),
          big: done ? full(() => num(v)) : full(() => `${num(Math.min(v, n))} / ${num(n)}`),
          lines: done ? [] : [{ head: 'Récompense' }, ...gains(a.reward(st))],
        }));
      c.add([
        z,
        img(s, 74, rh / 2, 'slot_' + ['commun', 'rare', 'epique', 'legendaire', 'mythique'][Math.min(4, st)]).setDisplaySize(
          116,
          116,
        ),
        icon(s, 74, rh / 2 - 2, a.icon, 80),
      ]);
      c.add(fit(title(s, 148, 32, a.name, 25, { ox: 0 }), cw - 390));
      c.add(
        fit(
          txt(s, 148, 67, done ? 'Tous les paliers sont atteints' : a.desc(n), 20, { ox: 0, color: '#d8ccf0', stroke: 3 }),
          cw - 390,
        ),
      );
      const bar = new Bar(s, 148 + (cw - 400) / 2, 110, cw - 400, 40, ready || done ? 'green' : 'blue');
      bar.set(done ? 1 : v / n, done ? 'Terminé' : `${num(Math.min(v, n))} / ${num(n)}`);
      c.add(bar);
      if (done) c.add(icon(s, cw - 118, rh / 2, 'g_check', 64));
      else if (ready)
        c.add(
          new Button(s, cw - 122, rh / 2, 204, 104, {
            color: 'green',
            label: 'Réclamer',
            size: 25,
            cost: a.reward(st),
            tip: { f: tipOf(z)!.f, at: z },
            sfx: 'levelup',
            cb: () => {
              const g = claimAch(a);
              if (g) bus.emit('gains', g);
            },
          }),
        );
      else
        c.add([
          txt(s, cw - 122, 42, 'Récompense', 18, { color: '#c9bcd8' }),
          new CostView(s, cw - 122, 86, a.reward(st), 24, false, 200),
        ]);
      sc.content.add(c);
    });
    sc.content.list.forEach((c) =>
      (c as Box).list.forEach((q) => {
        if (q instanceof Button && q.costBox) q.costBox.each((o: any) => o.name && o.setColor('#ffffff'));
        if (q instanceof CostView) q.each((o: any) => o.name && o.setColor('#ffffff'));
      }),
    );
    sc.setHeight(Math.ceil(list.length / cols) * (rh + 12) + 10);
  }
}

const OWN = 'Pour toute l’armée. L’équipement d’un héros s’ajoute sur sa fiche.';
const GOLD_NOTE =
  'Sur les ennemis, les vagues et la garnison pendant votre absence. Ni sur les colonies, ni sur le présent, ni sur le troc.';

/** Statistiques de la partie et bestiaire. */
export class StatsMenu extends Menu {
  private body: Box;
  constructor(s: Phaser.Scene, tab = 0) {
    super(s, 'Statistiques', 'stats');
    this.put(new Tabs(s, this.L, this.T + 30, ['Chroniques', 'Bestiaire'], tab, (i) => this.draw(i), 240));
    this.body = s.add.container(0, 0);
    this.put(this.body);
    this.draw(tab);
  }
  private draw(tab: number) {
    this.body.removeAll(true);
    this.topic = tab ? 'lire-fiche' : undefined;
    if (tab) this.beasts();
    else this.figures();
  }
  private figures() {
    const s = this.s,
      t = S().stats,
      a = army(),
      W = (this.R - this.L - 32) / 3,
      top = this.T + 80,
      H = this.B - top;
    const pages: [string, string, [string, () => string, string?][]][] = [
      [
        'Campagne',
        'wave',
        [
          ['Meilleure vague', () => String(S().best), 'La plus haute vague gagnée.'],
          ['Vagues repoussées', () => num(t.waves), 'Toutes vos victoires, vagues rejouées comprises.'],
          ['Défaites', () => num(t.defeats)],
          ['Ennemis vaincus', () => num(t.kills), 'Ceux qui explosent d’eux-mêmes ne comptent pas.'],
          ['Boss terrassés', () => num(t.bosses)],
          ['Or gagné', () => num(t.gold)],
          ['Coffres ouverts', () => num(t.chests)],
          ['Fusions réussies', () => num(t.merges)],
          ['Temps de jeu', () => time(t.time)],
        ],
      ],
      [
        'Combat',
        'arms',
        [
          ['Puissance de l’armée', () => num(armyPower()), POWER_NOTE],
          ['Dégâts infligés', () => num(t.damage), 'La vie réellement retirée aux ennemis.'],
          ['Plus gros coup', () => num(t.maxHit), 'La force du coup, même si l’ennemi avait moins de vie.'],
          ['Coups critiques', () => num(t.crits)],
          ['Flèches tirées', () => num(t.arrows), 'Celles des archers du rempart et des héros archers.'],
          ['Compétences lancées', () => num(t.skills)],
          ['Chances de critique', () => pct(a.crit, 1), OWN],
          ['Dégâts critiques', () => pct(a.critDmg), OWN],
          ['Bonus contre les boss', () => '+' + pct(a.boss - 1), OWN],
        ],
      ],
      [
        'Royaume',
        'up_tower',
        [
          ['Vie du château', () => num(a.castleHp)],
          ['Réparation par seconde', () => pct(a.regen * a.heal, 2)],
          ['Mana maximum', () => num(a.mana)],
          ['Mana par seconde', () => dec(a.manaRegen, 1)],
          ['Archers en poste', () => String(a.archers)],
          ['Dégâts par flèche', () => num(a.archerDmg)],
          ['Tirs par seconde', () => dec(arrowRate(a), 1), 'Toutes les flèches du rempart, Double corde comprise.'],
          ['Bonus d’or', () => '+' + pct(a.gold - 1), GOLD_NOTE],
          ['Début de la garde', () => new Date(t.started).toLocaleDateString('fr-FR')],
        ],
      ],
    ];
    pages.forEach(([n, ic, l], i) => {
      const c = row(s, this.L + i * (W + 16), top, W, H, 'plate');
      c.add([icon(s, 62, 54, ic, 68), title(s, 108, 52, n, 31, { ox: 0 })]);
      const st = (H - 120) / l.length;
      l.forEach(([k, v, note], j) => {
        const y = 124 + j * st;
        if (j % 2 === 0)
          c.add(
            s.add
              .image(W / 2, y, 'pt', 'glow')
              .setDisplaySize(W * 1.3, st * 2.1)
              .setTint(0x7a8cff)
              .setAlpha(0.1),
          );
        c.add(kv(s, 28, y, W - 56, k, v(), 23));
        c.add(tipZone(s, W / 2, y, W - 30, st, () => ({ name: k, big: full(v), lines: note ? [note] : [] })));
      });
      this.body.add(c);
    });
  }
  private beasts() {
    const s = this.s,
      top = this.T + 78,
      sc = this.scroll(this.L, top, this.R - this.L, this.B - top);
    this.body.add(sc);
    const all = [...ENEMIES, ...BOSSES],
      cols = Math.max(2, Math.floor(sc.w / (phone() ? 700 : 500))), // texte plus gros sur téléphone : deux colonnes
      cw = (sc.w - 30 - (cols - 1) * 14) / cols,
      rh = phone() ? 216 : 158;
    all.forEach((e, i) => {
      const seen = S().seen.includes(e.id),
        boss = e.traits.includes('boss'),
        c = row(s, (i % cols) * (cw + 14), 4 + Math.floor(i / cols) * (rh + 12), cw, rh, boss ? 'plate' : 'inset');
      if (seen) c.add(tipZone(s, cw / 2, rh / 2, cw, rh, () => foeTip(e)));
      c.add(img(s, 78, rh / 2, 'slot_' + (boss ? 'mythique' : 'commun')).setDisplaySize(128, 128));
      const f = s.add.image(78, rh / 2, 'faces', e.id).setDisplaySize(106, 106);
      if (!seen) f.setTint(0x120c1e);
      const t = [
        fit(title(s, 158, 0, seen ? e.name : 'Inconnu', 23, { ox: 0 }), cw - 180),
        fitBox(
          txt(s, 158, 0, seen ? e.desc : 'Vous ne l’avez pas encore croisé.', 17, {
            ox: 0,
            align: 'left',
            wrap: cw - 180,
            color: '#d8ccf0',
            stroke: 3,
          }),
          cw - 180,
          78,
        ),
      ];
      if (seen) {
        const marks = txt(
          s,
          158,
          0,
          [
            e.weak ? 'Faible : ' + ELEMENT[e.weak].name : '',
            e.resist ? 'Résiste : ' + ELEMENT[e.resist].name : '',
            ...traitsOf(e).map((t) => t.name),
          ]
            .filter(Boolean)
            .map((t) => t.replace(/ /g, '\u00a0')) // jamais de coupure au milieu d'un trait
            .join('   '),
          17,
          { ox: 0, align: 'left', color: '#ffd98a', stroke: 3, wrap: phone() ? cw - 180 : undefined },
        );
        // trop long pour se resserrer : deux lignes, sauf sous une description qui en prend déjà deux
        if (marks.width > (cw - 180) * 1.25 && t[1].height < marks.height * 1.5) marks.setWordWrapWidth(cw - 180);
        t.push(fitBox(marks, cw - 180, 78));
      }
      stack((rh - t.reduce((a, q) => a + q.displayHeight - 4, 4)) / 2, -4, ...t);
      c.add([f, ...t]);
      sc.content.add(c);
    });
    sc.setHeight(Math.ceil(all.length / cols) * (rh + 12) + 8);
  }
}
