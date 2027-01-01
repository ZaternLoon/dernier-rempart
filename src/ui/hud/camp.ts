import type Phaser from 'phaser';
import { SAFE } from '../../config/layout';
import { isBossWave } from '../../config/balance';
import { BOSSES, ENEMY } from '../../data/enemies';
import { envForWave } from '../../data/environments';
import { UPGRADE } from '../../data/upgrades';
import { CLASS_INFO } from '../../data/heroes';
import { bus } from '../../core/events';
import { buyUpgrade, upgradeMax } from '../../systems/economy';
import { alerts } from '../../systems/progress';
import { S } from '../../systems/save';
import { armyPower, synergies, up } from '../../systems/stats';
import { bossForWave, waveEnemies } from '../../systems/waves';
import { num } from '../../utils/format';
import { Box, Button, fit, icon, img, slice, title, txt } from '../components/kit';
import type { CastleView } from '../../entities/castle';

const NAV: [string, string, string][] = [
  ['heros', 'Héros', 'helmet'],
  ['competences', 'Compétences', 'book'],
  ['ameliorations', 'Améliorations', 'anvil'],
  ['equipements', 'Équipements', 'arms'],
  ['colonies', 'Colonies', 'house'],
  ['ressources', 'Ressources', 'chest'],
  ['succes', 'Succès', 'trophy'],
  ['statistiques', 'Statistiques', 'stats'],
  ['parametres', 'Paramètres', 'gear'],
];

/** Écran du camp : navigation, prochaine vague, emplacements et achats rapides. */
export class CampHud {
  box: Box;
  private dots: Record<string, Phaser.GameObjects.Image> = {};
  private wave: Box;
  private quick: Box;
  private slots: Box;
  private bonus: Box;
  fight!: Button;
  private quickBtns: Button[] = [];
  navX: Record<string, number> = {};
  constructor(
    private s: Phaser.Scene,
    private castle: CastleView,
  ) {
    this.box = s.add.container(0, 0);
    this.slots = s.add.container(0, 0);
    this.quick = s.add.container(0, 0);
    this.wave = s.add.container(s.scale.width - SAFE - 220, 400);
    this.bonus = s.add.container(SAFE, SAFE);
    this.box.add([this.slots, this.quick, this.wave, this.bonus]);
    this.nav();
    this.refresh();
  }
  private nav() {
    const s = this.s,
      W = s.scale.width,
      y = 1080 - 62;
    this.box.add(s.add.tileSprite(W / 2, y - 6, W + 20, 150, 'ui', 'dock'));
    const st = Math.min(178, (W - 2 * SAFE) / NAV.length),
      x0 = W / 2 - (st * (NAV.length - 1)) / 2;
    NAV.forEach(([id, n, ic], i) => {
      const x = x0 + i * st,
        c = s.add.container(x, y + 4),
        i2 = icon(s, 0, -16, ic, 84),
        t = fit(txt(s, 0, 40, n, 21), st - 10),
        z = s.add.zone(0, 0, st - 4, 122).setInteractive({ useHandCursor: true }),
        d = img(s, 36, -44, 'dot');
      z.on('pointerover', () => s.tweens.add({ targets: i2, y: -24, duration: 90 }))
        .on('pointerout', () => s.tweens.add({ targets: i2, y: -16, duration: 120 }))
        .on('pointerup', () => {
          bus.emit('sfx', 'click');
          bus.emit('open', id);
        });
      s.tweens.add({ targets: d, scale: 1.18, duration: 480, yoyo: true, repeat: -1 });
      c.add([i2, t, d, z]);
      this.dots[id] = d;
      this.navX[id] = x;
      this.box.add(c);
    });
  }
  refresh() {
    this.drawWave();
    this.drawQuick();
    this.drawSlots();
    this.badges();
  }
  badges() {
    const a = alerts();
    for (const k of Object.keys(this.dots)) this.dots[k].setVisible(!!a[k]);
    this.quickBtns.forEach((b) => b.active && b.refreshCost());
  }

  private drawWave() {
    const s = this.s,
      c = this.wave,
      w = S().wave,
      boss = isBossWave(w),
      env = envForWave(w);
    c.removeAll(true);
    c.add(slice(s, 0, 0, 440, 560, 'plate'));
    c.add([slice(s, 0, -262, 460, 104, boss ? 'ribbon_red' : 'ribbon_blue'), title(s, 0, -270, `Vague ${w}`, 42)]);
    c.add(txt(s, 0, -200, env.name, 24, { color: '#ffd98a' }));
    const go = (d: number) => {
      S().wave = Math.min(S().best + 1, Math.max(1, S().wave + d));
      bus.emit('sfx', 'page', 0.5);
      this.drawWave();
    };
    const L = new Button(s, -186, -266, 64, 64, {
        round: true,
        color: w > 1 ? 'gold' : 'grey',
        icon: 'g_right',
        iconSize: 30,
        hold: true,
        cb: () => go(-1),
      }),
      R = new Button(s, 186, -266, 64, 64, {
        round: true,
        color: w <= S().best ? 'gold' : 'grey',
        icon: 'g_right',
        iconSize: 30,
        hold: true,
        cb: () => go(1),
      });
    L.ic?.setFlipX(true);
    c.add([L, R]);
    const foes = waveEnemies(w)
      .filter((e) => !BOSSES.some((b) => b.id === e))
      .slice(0, 5);
    c.add(txt(s, 0, -158, boss ? 'Un titan marche sur le château' : 'Éclaireurs : ennemis repérés', 20, { color: '#c9bcd8' }));
    if (boss) {
      const b = bossForWave(w);
      const g = s.add.image(-118, -50, 'pt', 'glow').setDisplaySize(290, 290).setTint(0xff5a4a).setBlendMode('ADD').setAlpha(0.6);
      c.add([
        g,
        img(s, -118, -50, 'slot_mythique').setDisplaySize(166, 166),
        s.add.image(-118, -52, 'faces', b.id).setDisplaySize(138, 138),
        fit(title(s, 84, -88, b.name, 32, { color: '#ffb0a0' }), 220),
        fit(txt(s, 84, -48, b.title, 20), 220),
      ]);
      foes.slice(0, 3).forEach((e, i) => this.foe(e, 20 + i * 66, 6, 60));
    } else foes.forEach((e, i) => this.foe(e, (i - (foes.length - 1) / 2) * 82, -84, 76));
    if (!boss) {
      c.add([
        slice(s, 0, 4, 390, 58, 'inset'),
        icon(s, -158, 3, 'up_hero', 46),
        txt(s, -126, 3, 'Puissance', 21, { ox: 0, color: '#c9bcd8' }),
        txt(s, 178, 3, num(armyPower()), 25, { ox: 1, color: '#ffe9b8' }),
      ]);
    }
    const tog = (x: number, y: number, n: string, v: boolean, cb: () => void) => {
      const z = s.add.zone(x + 92, y, 196, 54).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        cb();
        bus.emit('sfx', 'click');
        this.drawWave();
      });
      c.add([img(s, x + 20, y, v ? 'check_on' : 'check_off').setDisplaySize(48, 48), txt(s, x + 50, y, n, 20, { ox: 0 }), z]);
    };
    tog(-200, 74, 'Enchaîner', S().auto, () => {
      S().auto = !S().auto;
    });
    tog(0, 74, 'Rejouer', S().farm, () => {
      S().farm = !S().farm;
    });
    this.fight = new Button(s, 0, 178, 396, 132, {
      color: boss ? 'red' : 'gold',
      label: 'Combattre',
      icon: 'arms',
      iconSize: 84,
      size: 40,
      sfx: 'equip',
      cb: () => bus.emit('fight'),
    });
    c.add(this.fight);
    s.tweens.add({ targets: this.fight, scale: 1.03, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private foe(id: string, x: number, y: number, z: number) {
    const s = this.s,
      seen = S().seen.includes(id),
      f = s.add.image(x, y - 1, 'faces', id).setDisplaySize(z * 0.82, z * 0.82);
    if (!seen) f.setTint(0x1a1226);
    this.wave.add([img(s, x, y, 'slot_commun').setDisplaySize(z, z), f]);
    if (!seen) this.wave.add(txt(s, x, y, '?', z * 0.5));
    void ENEMY;
  }

  private drawQuick() {
    const s = this.s,
      c = this.quick;
    c.removeAll(true);
    this.quickBtns = [];
    const x = 800,
      top = 690;
    (
      [
        ['castle', 'Château'],
        ['arrow', 'Archers'],
      ] as const
    ).forEach(([id, n], i) => {
      const y = top + i * 106,
        l = up(id);
      if (l >= upgradeMax(id)) return;
      c.add([
        slice(s, x, y, 300, 98, 'plate'),
        icon(s, x - 104, y - 2, UPGRADE[id].icon, 74),
        txt(s, x - 62, y - 24, n, 23, { ox: 0 }),
        txt(s, x + 134, y - 24, 'Niv. ' + l, 19, { ox: 1, color: '#c9bcd8' }),
      ]);
      const b = new Button(s, x + 38, y + 18, 204, 54, {
        color: 'green',
        label: '',
        size: 1,
        cost: UPGRADE[id].cost(l),
        costSize: 25,
        hold: true,
        sfx: 'levelup',
        cb: () => buyUpgrade(id),
      });
      b.label?.setVisible(false);
      b.costBox!.y = -2;
      b.refreshCost();
      this.quickBtns.push(b);
      c.add(b);
    });
  }
  private drawSlots() {
    const s = this.s;
    this.slots.removeAll(true);
    this.castle.slots.forEach((p, i) => {
      const id = S().slots[i],
        z = s.add.zone(p.x, p.y - 62, 104, 136).setInteractive({ useHandCursor: true });
      if (!id) {
        const g = img(s, p.x, p.y - 62, 'pin');
        s.tweens.add({ targets: g, y: p.y - 72, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.slots.add(g);
      }
      z.on('pointerup', () => {
        bus.emit('sfx', 'click');
        bus.emit('slot', i);
      });
      this.slots.add(z);
    });
    this.bonus.removeAll(true);
    synergies().forEach((k, i) => {
      const x = 648 + i * 74,
        y0 = s.scale.width < 1700 ? 112 : 34,
        z = s.add.zone(x, y0, 70, 70).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => bus.emit('toast', CLASS_INFO[k].synergy, CLASS_INFO[k].icon));
      this.bonus.add([img(s, x, y0, 'round_purple').setDisplaySize(68, 68), icon(s, x, y0 - 2, CLASS_INFO[k].icon, 44), z]);
    });
  }
  setVisible(v: boolean) {
    this.box.setVisible(v);
    if (v) this.refresh();
  }
}
