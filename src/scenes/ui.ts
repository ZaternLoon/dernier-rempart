import Phaser from 'phaser';
import { SAFE } from '../config/layout';
import { isBossWave } from '../config/balance';
import { loadAllPortraits, loadMap, loadPortrait, loadCard, need } from '../core/assets';
import { bus } from '../core/events';
import { HERO } from '../data/heroes';
import type { BossDef, Cost, Resource } from '../data/types';
import type { Enemy } from '../entities/enemy';
import { RES, offline, place } from '../systems/economy';
import { ItemState, S, save } from '../systems/save';
import { loseWave, winWave } from '../systems/progress';
import { slotCount } from '../systems/stats';
import { num } from '../utils/format';
import { Box, Button, icon, slice, txt, veil, title } from '../ui/components/kit';
import { BattleHud } from '../ui/hud/battle';
import { CampHud } from '../ui/hud/camp';
import { ResourceBar } from '../ui/hud/resources';
import { ColoniesMenu } from '../ui/menus/colonies';
import { GearMenu, GearOpen } from '../ui/menus/gear';
import { HeroesMenu } from '../ui/menus/heroes';
import { Menu } from '../ui/menus/menu';
import { AchievementsMenu, StatsMenu } from '../ui/menus/records';
import { SettingsMenu } from '../ui/menus/settings';
import { ShopMenu } from '../ui/menus/shop';
import { SkillsMenu } from '../ui/menus/skills';
import { UpgradesMenu } from '../ui/menus/upgrades';
import { OfflinePopup, RecruitPopup, ResultPopup, RevealPopup, SlotPicker, announce } from '../ui/popups';
import { Tutorial } from '../ui/tutorial';
import type { Game } from './game';

const TIERS = [
  'Fortin de bois',
  'Donjon de pierre',
  'Château fort',
  'Citadelle royale',
  'Forteresse des arcanes',
  'Bastion céleste',
];

/** Interface : aiguille les évènements du jeu vers l'ATH, les menus et les fenêtres. */
export class Ui extends Phaser.Scene {
  private g!: Game;
  private res!: ResourceBar;
  private camp!: CampHud;
  private hud!: BattleHud;
  private menu?: Menu;
  private popup?: Menu;
  private result?: ResultPopup;
  private tuto!: Tutorial;
  private toasts: Box[] = [];
  private off: (() => void)[] = [];
  private corner!: Button;
  private paused?: Phaser.GameObjects.GameObject[];
  private replacing?: string;
  private danger!: Phaser.GameObjects.Image[];
  private acc = 0;
  constructor() {
    super('Ui');
  }

  create() {
    this.g = this.scene.get('Game') as Game;
    const W = this.scale.width,
      b = this.g.battle;
    this.menu = this.popup = undefined;
    this.result = undefined;
    this.toasts = [];
    this.paused = undefined;
    this.danger = [0, 1].map((i) =>
      this.add
        .image(i ? W : 0, 540, 'pt', 'glow')
        .setDisplaySize(900, 2200)
        .setTint(0xff1a1a)
        .setBlendMode('ADD')
        .setAlpha(0),
    );
    this.hud = new BattleHud(this, b);
    this.camp = new CampHud(this, this.g.castle);
    this.res = new ResourceBar(this, W - SAFE - 92);
    this.corner = new Button(this, W - SAFE - 40, SAFE + 32, 78, 78, {
      round: true,
      color: 'blue',
      icon: 'gear',
      iconSize: 50,
      cb: () => (b.phase === 'camp' ? this.open('parametres') : this.pause()),
    });
    this.tuto = new Tutorial(this);
    const on = (e: string, f: (...a: any[]) => void) => this.off.push(bus.on(e, f));
    this.off = [];
    on('open', (id: string, o?: any) => this.open(id, o));
    on('fight', () => {
      this.tuto.done(0);
      this.g.launch();
    });
    on('slot', (i: number) => this.slot(i));
    on('replace', (id: string) => {
      this.replacing = id;
    });
    on('wave', (w: number) => this.begin(w));
    on('boss', (e: Enemy) => {
      const d = e.def as BossDef;
      announce(this, d.name, d.title, 'red', d.id);
      this.hud.boss(e);
    });
    on('bosscast', (n: string) => this.caption(n));
    on('won', (w: number, gold: number) => this.time.delayedCall(950 / S().speed, () => this.finish(w, gold, true)));
    on('lost', (w: number, gold: number) => this.time.delayedCall(1700, () => this.finish(w, gold, false)));
    on('danger', () => {
      this.toast('Le rempart va céder !', 'heart');
      this.tweens.add({ targets: this.danger, alpha: 0.5, duration: 260, yoyo: true, repeat: 3 });
    });
    on('castlehit', () => {
      if (b.hp < b.army.castleHp * 0.5) this.tweens.add({ targets: this.danger, alpha: 0.28, duration: 80, yoyo: true });
    });
    on('nomana', () => this.toast('Pas assez de mana', 'mana'));
    on('toast', (t: string, ic?: string) => this.toast(t, ic));
    on('gains', (c: Cost) => {
      const k = (Object.keys(c) as Resource[]).filter((q) => c[q]);
      k.forEach((q, i) =>
        this.time.delayedCall(i * 160, () => this.toast(`+${num(c[q]!)} ${RES[q].name.toLowerCase()}`, RES[q].icon)),
      );
      bus.emit('sfx', 'coin');
    });
    on('res', () => this.camp.box.visible && this.camp.badges());
    for (const e of ['upgrade', 'slots', 'hero', 'items', 'ach', 'talent', 'colony'])
      on(e, () => {
        if (this.camp.box.visible) this.time.delayedCall(1, () => this.camp.box.visible && this.camp.refresh());
      });
    on('evolved', (t: number) => {
      announce(
        this,
        TIERS[t],
        t <= 2 ? 'De nouveaux postes de garde sont disponibles' : 'Vos murs n’ont jamais été aussi hauts',
        'gold',
      );
      this.camp.refresh();
    });
    on('env', (e: { name: string }) => announce(this, e.name, 'Nouveau champ de bataille', 'blue'));
    on('recruit', (id: string) => {
      const free = S().slots.findIndex((x, i) => !x && i < slotCount());
      if (free >= 0) place(free, id);
      need(
        this,
        () => {
          loadPortrait(this, id);
          loadCard(this, HERO[id].cls);
        },
        () => this.pop(new RecruitPopup(this, id)),
      );
    });
    on('reveal', (l: ItemState[]) => this.pop(new RevealPopup(this, l)));
    this.events.once('shutdown', () => {
      this.off.forEach((f) => f());
      this.scale.off('resize', this.relayout, this);
    });
    this.scale.on('resize', this.relayout, this);
    this.keys();
    this.mode(b.phase !== 'camp');
    if (b.phase === 'fight') {
      this.hud.begin(b.wave);
      if (b.boss) this.hud.boss(b.boss);
    }
    this.g.goldTarget = this.res.gold;
    const o = offline();
    if (o) this.time.delayedCall(500, () => this.pop(new OfflinePopup(this, o)));
    else this.time.delayedCall(600, () => this.hints());
  }
  private relayout() {
    if (this.scene.isActive() || this.scene.isPaused()) {
      const ph = this.g.battle.phase;
      if (ph === 'won' || ph === 'lost') this.g.camp(false);
      this.scene.restart();
    }
  }

  // ---------------------------------------------------------------- modes
  private mode(fight: boolean) {
    this.camp.setVisible(!fight);
    this.hud.box.setVisible(fight);
    this.res.compact(fight);
    this.corner.ic?.setTexture('icons', fight ? 'g_pause' : 'gear');
    this.corner.ic?.setScale(50 / Math.max(this.corner.ic.width, this.corner.ic.height));
    this.g.goldTarget = this.res.gold;
  }
  private begin(w: number) {
    this.closeAll();
    this.mode(true);
    this.hud.begin(w);
    if (!isBossWave(w)) this.caption(`Vague ${w}`);
    if (S().tuto === 1)
      this.time.delayedCall(
        4200,
        () =>
          this.g.battle.phase === 'fight' &&
          this.tuto.show(
            1,
            'Touchez une compétence dès qu’elle brille. Elle consomme du mana, qui se recharge tout seul.',
            SAFE + 20 + 122 * Math.max(1, this.g.battle.heroes.length),
            985,
            'right',
          ),
      );
  }
  private finish(w: number, gold: number, win: boolean) {
    const b = this.g.battle;
    if (b.phase !== 'won' && b.phase !== 'lost') return;
    this.tuto.done(1);
    b.enemies.forEach((e) => {
      if (!S().seen.includes(e.id)) S().seen.push(e.id);
    });
    let r = null,
      g = gold;
    if (win) r = winWave(w, gold);
    else g += loseWave(w);
    save.write();
    this.result?.close(false);
    this.result = new ResultPopup(
      this,
      r,
      w,
      g,
      (next) => {
        this.result = undefined;
        this.g.camp(next);
        if (next) this.g.launch();
        else {
          this.mode(false);
          this.hints();
        }
      },
      S().auto,
    );
  }
  private hints() {
    if (this.menu || this.popup || this.g.battle.phase !== 'camp') return;
    const W = this.scale.width,
      t = this.tuto;
    if (t.at === 0)
      t.show(
        0,
        'La horde approche ! Vos archers tirent seuls, vos héros aussi. Lancez la première vague.',
        W - SAFE - 430,
        578,
        'left',
      );
    else if (t.at === 2) {
      t.show(
        2,
        'Dépensez votre or ici : château plus solide ou flèches plus redoutables. Maintenez pour acheter en série.',
        800,
        640,
        'top',
      );
      this.time.delayedCall(6500, () => {
        t.done(2);
        this.hints();
      });
    } else if (t.at === 3 && S().best >= 2) {
      t.show(
        3,
        'De nouveaux héros peuvent être recrutés. Deux héros de la même classe créent une synergie.',
        this.camp.navX.heros,
        950,
        'top',
      );
      this.time.delayedCall(8000, () => t.done(3));
    } else if (t.at === 4 && S().best >= 4) {
      t.show(
        4,
        'Votre première colonie attend : elle produit de l’or même quand vous n’êtes pas là.',
        this.camp.navX.colonies,
        950,
        'top',
      );
      this.time.delayedCall(8000, () => t.done(4));
    }
  }

  // ---------------------------------------------------------------- menus
  private closeAll() {
    this.menu?.destroy();
    this.menu = undefined;
    this.popup?.destroy();
    this.popup = undefined;
    this.tuto.hide();
  }
  private pop(m: Menu) {
    this.popup?.destroy();
    this.popup = m;
    m.win.setDepth(151);
    (m as any).shade.setDepth(150);
    m.onClose = () => {
      if (this.popup === m) this.popup = undefined;
      this.hints();
    };
  }
  open(id: string, o?: any) {
    if (this.g.battle.phase !== 'camp') return;
    this.menu?.destroy();
    this.menu = undefined;
    this.tuto.hide();
    const show = (m: Menu) => {
      this.menu = m;
      m.onClose = () => {
        if (this.menu === m) this.menu = undefined;
        this.camp.refresh();
        this.hints();
      };
    };
    const wait = (add: () => void, mk: () => Menu) => {
      let sp: Phaser.GameObjects.GameObject[] | undefined;
      const t = this.time.delayedCall(120, () => {
        const i = icon(this, this.scale.width / 2, 540, 'hourglass', 120).setDepth(99);
        this.tweens.add({ targets: i, angle: 180, duration: 700, repeat: -1, repeatDelay: 250, ease: 'Cubic.easeInOut' });
        sp = [veil(this, 0.4).setDepth(98), i];
      });
      need(this, add, () => {
        t.remove();
        sp?.forEach((q) => q.destroy());
        show(mk());
      });
    };
    switch (id) {
      case 'heros':
        wait(
          () => loadAllPortraits(this),
          () => new HeroesMenu(this, o),
        );
        break;
      case 'competences':
        show(new SkillsMenu(this));
        break;
      case 'ameliorations':
        show(new UpgradesMenu(this, o ?? 0));
        break;
      case 'equipements':
        show(new GearMenu(this, o as GearOpen));
        break;
      case 'colonies':
        wait(
          () => loadMap(this),
          () => new ColoniesMenu(this),
        );
        break;
      case 'ressources':
        show(new ShopMenu(this));
        break;
      case 'succes':
        show(new AchievementsMenu(this));
        break;
      case 'statistiques':
        show(new StatsMenu(this));
        break;
      case 'parametres':
        show(
          new SettingsMenu(this, () => {
            this.scene.stop();
            this.scene.stop('Game');
            this.scene.start('Title');
          }),
        );
        break;
    }
  }
  private slot(i: number) {
    if (this.g.battle.phase !== 'camp' || this.menu || this.popup) return;
    if (this.replacing) {
      const id = this.replacing;
      this.replacing = undefined;
      place(i, id);
      bus.emit('sfx', 'equip');
      return;
    }
    this.pop(new SlotPicker(this, i));
  }

  // ---------------------------------------------------------------- pause, messages
  private pause() {
    if (this.paused || this.g.battle.phase !== 'fight') return;
    const W = this.scale.width,
      c = this.add.container(W / 2, 540).setDepth(161),
      v = veil(this, 0.6).setDepth(160);
    this.g.scene.pause();
    c.add([
      slice(this, 0, 0, 620, 430, 'plate'),
      slice(this, 0, -190, 600, 110, 'ribbon_blue'),
      title(this, 0, -198, 'Pause', 46),
    ]);
    c.add(
      new Button(this, 0, -66, 440, 100, {
        color: 'green',
        label: 'Reprendre',
        icon: 'g_play',
        size: 32,
        cb: () => this.resume(),
      }),
    );
    c.add(
      new Button(this, 0, 52, 440, 88, {
        color: 'red',
        label: 'Abandonner la vague',
        size: 26,
        cb: () => {
          this.resume();
          this.g.camp(false);
          this.mode(false);
        },
      }),
    );
    const st = S().settings;
    const mk = (x: number, k: 'music' | 'sfx', a: string, z: string, d: number) => {
      const q = new Button(this, x, 150, 84, 84, {
        round: true,
        color: st[k] > 0 ? 'blue' : 'grey',
        icon: st[k] > 0 ? a : z,
        iconSize: 42,
        cb: () => {
          st[k] = st[k] > 0 ? 0 : d;
          q.setColor(st[k] > 0 ? 'blue' : 'grey');
          q.ic?.setTexture('icons', st[k] > 0 ? a : z);
          bus.emit('settings');
        },
      });
      c.add(q);
    };
    mk(-60, 'music', 'g_music', 'g_music', 0.6);
    mk(60, 'sfx', 'g_sound', 'g_mute', 0.8);
    this.paused = [v, c];
  }
  private resume() {
    this.paused?.forEach((o) => o.destroy());
    this.paused = undefined;
    this.g.scene.resume();
  }
  private caption(t: string) {
    const c = this.add.container(this.scale.width / 2, 300).setDepth(88),
      q = title(this, 0, 0, t, 46);
    c.add(q);
    c.setAlpha(0).setScale(1.3);
    this.tweens.chain({
      targets: c,
      tweens: [
        { alpha: 1, scale: 1, duration: 220 },
        { alpha: 0, y: 270, delay: 900, duration: 380, onComplete: () => c.destroy() },
      ],
    });
  }
  toast(t: string, ic?: string) {
    const c = this.add.container(this.scale.width / 2, 250).setDepth(300),
      q = txt(this, ic ? 26 : 0, -1, t, 25),
      w = q.width + (ic ? 150 : 96);
    c.add([slice(this, 0, 0, w, 66, 'pill'), q]);
    if (ic) c.add(icon(this, -w / 2 + 46, -2, ic, 50));
    this.toasts.forEach((o) => o.active && this.tweens.add({ targets: o, y: o.y + 74, duration: 140 }));
    this.toasts = [...this.toasts.filter((o) => o.active).slice(-3), c];
    c.setScale(0.7).setAlpha(0);
    this.tweens.chain({
      targets: c,
      tweens: [
        { scale: 1, alpha: 1, duration: 170, ease: 'Back.easeOut' },
        { alpha: 0, delay: 1700, duration: 280, onComplete: () => c.destroy() },
      ],
    });
  }
  private keys() {
    const k = this.input.keyboard;
    if (!k) return;
    k.on('keydown', (e: KeyboardEvent) => {
      const b = this.g.battle,
        top = this.popup ?? this.menu,
        c = e.key.toLowerCase();
      if (e.repeat) return;
      if (c === 'escape') {
        if (top) top.close();
        else if (this.paused) this.resume();
        else this.pause();
        return;
      }
      if (top) return;
      if (c === 'p') {
        if (this.paused) this.resume();
        else this.pause();
      }
      if (this.paused) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.result) this.result.close(true);
        else if (b.phase === 'camp') bus.emit('fight');
      }
      if (b.phase === 'fight') {
        const n = /^Digit([1-9])$/.exec(e.code);
        if (n) {
          this.hud.castIndex(Number(n[1]) - 1);
          this.tuto.done(1);
        }
        if (c === 'v') {
          S().speed = (S().speed % 3) + 1;
          b.setSpeed(S().speed);
        }
        if (c === 'a') S().auto = !S().auto;
        if (c === 's') S().autoSkill = !S().autoSkill;
        this.hud.redraw();
      }
    });
    this.off.push(bus.on('cast', () => this.tuto.done(1)));
    this.events.once('shutdown', () => k.removeAllListeners());
  }
  update(_t: number, ms: number) {
    this.hud.update();
    this.res.refresh(1 - Math.pow(0.002, ms / 1000));
    this.acc += ms;
    if (this.acc > 1500) {
      this.acc = 0;
      if (this.camp.box.visible && !this.menu) this.camp.badges();
      const s = S().seen;
      for (const e of this.g.battle.enemies) if (!s.includes(e.id)) s.push(e.id);
    }
  }
}
