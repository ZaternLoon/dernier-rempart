import Phaser from 'phaser';
import { SAFE } from '../config/layout';
import { isBossWave } from '../config/balance';
import { loadAllPortraits, loadMap, loadPortrait, loadCard, need } from '../core/assets';
import { audio } from '../audio/audio';
import { bus } from '../core/events';
import { HERO } from '../data/heroes';
import { TIER_NAMES } from '../data/upgrades';
import type { BossDef, Cost, Resource } from '../data/types';
import type { Enemy } from '../entities/enemy';
import { OfflineGain, RES, gain, offline, place } from '../systems/economy';
import { ItemState, S, save } from '../systems/save';
import { loseWave, winWave } from '../systems/progress';
import { slotCount } from '../systems/stats';
import { num } from '../utils/format';
import { loop } from '../utils/tween';
import { Box, Button, fit, icon, slice, txt, veil, title } from '../ui/components/kit';
import { Bubble } from '../ui/components/bubble';
import { BattleHud, bossY } from '../ui/hud/battle';
import { CampHud, waveLeft } from '../ui/hud/camp';
import { ResourceBar, resRight } from '../ui/hud/resources';
import { ColoniesMenu } from '../ui/menus/colonies';
import { GearMenu, GearOpen } from '../ui/menus/gear';
import { HeroesMenu } from '../ui/menus/heroes';
import { GuideMenu, guideView, turn } from '../ui/menus/guide';
import { MENU_PAGE } from '../guide';
import { JournalMenu } from '../ui/menus/journal';
import { Menu } from '../ui/menus/menu';
import { AchievementsMenu, StatsMenu } from '../ui/menus/records';
import { SettingsMenu } from '../ui/menus/settings';
import { ShopMenu } from '../ui/menus/shop';
import { SkillsMenu } from '../ui/menus/skills';
import { UpgradesMenu } from '../ui/menus/upgrades';
import { ConfirmPopup, OfflinePopup, Question, RecruitPopup, ResultPopup, RevealPopup, SlotPicker, announce } from '../ui/popups';
import { Tutorial } from '../ui/tutorial';
import type { Game } from './game';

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
  bubble!: Bubble;
  private toasts: Box[] = [];
  private off: (() => void)[] = [];
  private corner!: Button;
  private paused?: Phaser.GameObjects.GameObject[];
  private replacing?: string;
  private danger!: Phaser.GameObjects.Image[];
  private acc = 0;
  /** menu demandé en dernier : rouvert si l'écran change de forme */
  private asked?: [string, any];
  /** numéro de la dernière ouverture : un chargement dépassé n'affiche plus son menu */
  private turn = 0;
  private said?: Phaser.GameObjects.Container;
  private banner?: Phaser.GameObjects.Container;
  private unveil?: () => void;
  private back?: OfflineGain;
  private dirty = false;
  private wait?: Phaser.GameObjects.GameObject[];
  /** guide ouvert, au-dessus de tout le reste */
  private book?: GuideMenu;
  /** page où le lecteur s'est arrêté ; `reading` : le guide est à rouvrir après un changement de forme de l'écran */
  private view = guideView();
  private reading = false;
  constructor() {
    super('Ui');
  }

  create() {
    this.g = this.scene.get('Game') as Game;
    const W = this.scale.width,
      b = this.g.battle;
    this.menu = this.popup = this.book = undefined;
    this.result = undefined;
    this.toasts = [];
    this.paused = this.wait = this.unveil = undefined;
    this.dirty = false;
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
    this.res = new ResourceBar(this, resRight(W));
    this.corner = new Button(this, W - SAFE - 40, SAFE + 32, 78, 78, {
      round: true,
      color: 'blue',
      icon: 'gear',
      iconSize: 50,
      cb: () => (b.phase === 'camp' ? this.open('parametres') : this.pause()),
    });
    this.tuto = new Tutorial(this);
    this.bubble = new Bubble(this);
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
    on('launching', () => this.hold());
    on('stranded', () => {
      this.release();
      this.toast('Chargement impossible : vérifiez votre connexion', 'hourglass');
      this.mode(false);
    });
    on('wave', (w: number) => this.begin(w));
    on('boss', (e: Enemy) => {
      const d = e.def as BossDef;
      this.proclaim(d.name, d.title, 'red', d.id, bossY(this.scale.width) + 140);
      this.hud.boss(e);
    });
    on('bosscast', (n: string) => this.caption(n));
    on('won', (w: number, gold: number) => this.settle(w, gold, true, 950 / S().speed));
    on('lost', (w: number, gold: number) => this.settle(w, gold, false, 1700));
    on('hidden', () => !S().auto && this.pause());
    on('away', () => this.greet());
    on('confirm', (q: Question) => this.pop(new ConfirmPopup(this, q)));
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
        this.dirty = true;
      });
    on('evolved', (t: number) => {
      const small = t <= 2 ? 'De nouveaux postes de garde sont disponibles' : 'Vos murs n’ont jamais été aussi hauts';
      this.proclaim(TIER_NAMES[t], small, 'gold');
      this.camp.refresh();
    });
    on('env', (e: { name: string }) => this.proclaim(e.name, 'Nouveau champ de bataille', 'blue'));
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
        () => this.pop(new RecruitPopup(this, id)),
      );
    });
    on('reveal', (l: ItemState[]) => this.pop(new RevealPopup(this, l)));
    this.events.once('shutdown', () => {
      this.off.forEach((f) => f());
      this.scale.off('resize', this.relayout, this);
      // les menus écoutent le bus global : sans cela, chaque reconstruction en laisserait un actif derrière elle
      this.menu?.destroy();
      this.popup?.destroy();
      this.book?.destroy();
    });
    this.scale.on('resize', this.relayout, this);
    this.keys();
    this.mode(b.phase !== 'camp');
    if (b.phase === 'fight') {
      this.hud.begin(b.wave);
      if (b.boss) this.hud.boss(b.boss);
    }
    this.g.goldTarget = this.res.gold;
    this.resume0();
  }
  /** Retrouve l'état en cours : à l'ouverture comme après un changement de forme de l'écran. */
  private resume0() {
    if (this.g.scene.isPaused()) this.pausePanel();
    if (this.g.outcome) this.report();
    else if (this.g.busy) this.hold();
    else if (this.asked) this.open(...this.asked);
    if (this.reading) this.guide();
    this.greet();
    if (!this.popup) this.time.delayedCall(600, () => this.hints());
  }
  private relayout() {
    if (this.scene.isActive() || this.scene.isPaused()) this.scene.restart();
  }
  /** Gains d'absence : crédités et enregistrés tout de suite, puis annoncés ; les compteurs montent à la fermeture. */
  private greet() {
    if (this.g.battle.phase !== 'camp' || this.g.busy) return;
    const o = this.back ?? offline();
    if (!o) return;
    if (!this.back) {
      gain(o.cost);
      save.write();
    }
    this.back = o;
    this.res.held = o.cost;
    this.pop(new OfflinePopup(this, o), () => {
      this.back = undefined;
      this.res.held = {};
    });
  }
  /** Chargement d'une bataille : plus rien n'est cliquable, et un sablier apparaît si l'attente se prolonge. */
  private hold() {
    this.release();
    this.closeAll();
    const v = veil(this, 0.001).setDepth(140);
    this.wait = [v];
    this.time.delayedCall(250, () => {
      if (this.wait?.[0] === v && v.active) this.wait.push(this.glass(141));
    });
  }
  private release() {
    this.wait?.forEach((o) => o.destroy());
    this.wait = undefined;
  }
  private glass(depth: number) {
    const i = icon(this, this.scale.width / 2, 540, 'hourglass', 120).setDepth(depth);
    loop(this, i, { angle: 180, duration: 700, repeatDelay: 250, ease: 'Cubic.easeInOut' });
    return i;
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
    this.release();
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
  /** Fin de bataille : récompenses et progression sont acquises à l'instant, le bilan s'affiche ensuite. */
  private settle(w: number, gold: number, win: boolean, delay: number) {
    this.tuto.done(1);
    this.meet();
    this.g.outcome = { wave: w, reward: win ? winWave(w, gold) : null, gold: win ? gold : gold + loseWave(w) };
    save.write();
    this.time.delayedCall(delay, () => this.report());
  }
  private report() {
    const o = this.g.outcome;
    if (!o || this.result) return;
    this.result = new ResultPopup(
      this,
      o.reward,
      o.wave,
      o.gold,
      (next) => {
        this.result = undefined;
        this.g.camp(next);
        if (next && this.g.launch()) return;
        this.mode(false);
        this.greet();
        this.hints();
      },
      () => S().auto,
    );
  }
  /** Inscrit au bestiaire les ennemis présents. */
  private meet() {
    const s = S().seen;
    for (const e of this.g.battle.enemies) if (!s.includes(e.id)) s.push(e.id);
  }
  private hints() {
    if (this.menu || this.popup || this.book || this.g.battle.phase !== 'camp') return;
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
        622,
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
    this.turn++;
    this.unveil?.();
    this.asked = this.replacing = undefined;
    this.menu?.destroy();
    this.menu = undefined;
    this.popup?.destroy();
    this.popup = undefined;
    this.book?.destroy();
    this.book = undefined;
    this.reading = false;
    this.tuto.hide();
  }
  private pop(m: Menu, closed?: () => void) {
    this.popup?.destroy();
    this.popup = m;
    this.tuto.hide();
    m.above(150);
    m.onClose = () => {
      if (this.popup === m) this.popup = undefined;
      closed?.();
      this.hints();
    };
  }
  /**
   * Ouvre le guide par-dessus tout le reste : menu, bataille mise en pause. Sans page demandée, il reprend où le lecteur l'avait laissé.
   * Depuis le camp, ses boutons mènent aux menus du jeu.
   */
  guide(id?: string) {
    const ph = this.g.battle.phase;
    if (this.book || this.result || this.g.busy || (ph !== 'camp' && ph !== 'fight')) return;
    if (ph === 'fight' && !this.paused) this.pause();
    if (id) turn(this.view, id);
    this.tuto.hide();
    this.reading = true;
    const m = new GuideMenu(
      this,
      this.view,
      ph === 'camp'
        ? (menu, o) => {
            m.destroy();
            this.shut();
            this.popup?.close();
            this.open(menu, o);
          }
        : undefined,
    );
    this.book = m;
    m.above(170);
    m.onClose = () => {
      this.shut();
      this.hints();
    };
  }
  private shut() {
    this.book = undefined;
    this.reading = false;
  }
  open(id: string, o?: any) {
    if (id === 'guide') return this.guide(o);
    if (this.g.battle.phase !== 'camp' || this.g.busy) return;
    this.menu?.destroy();
    this.menu = undefined;
    this.replacing = undefined;
    this.tuto.hide();
    this.asked = [id, o];
    this.unveil?.();
    const turn = ++this.turn;
    const show = (m: Menu) => {
      this.menu = m;
      if (MENU_PAGE[id]) m.help(() => this.guide(m.topic ?? MENU_PAGE[id]));
      m.onClose = () => {
        if (this.menu === m) this.menu = this.asked = undefined;
        this.camp.refresh();
        this.hints();
      };
    };
    const wait = (add: () => void, mk: () => Menu, partial: boolean) => {
      let sp: Phaser.GameObjects.GameObject[] | undefined;
      const t = this.time.delayedCall(120, () => {
        sp = [veil(this, 0.4).setDepth(98), this.glass(99)];
      });
      // retiré à l'arrivée des images, ou aussitôt si le joueur passe à autre chose
      this.unveil = () => {
        t.remove();
        sp?.forEach((q) => q.destroy());
        this.unveil = undefined;
      };
      const end = (f: () => void) => () => {
        if (turn !== this.turn) return;
        this.unveil?.();
        f();
      };
      const ok = end(() => show(mk()));
      const ko = end(() => {
        this.asked = undefined;
        this.toast('Chargement impossible : vérifiez votre connexion', 'hourglass');
      });
      need(this, add, ok, partial ? ok : ko);
    };
    switch (id) {
      case 'heros':
        wait(
          () => loadAllPortraits(this),
          () => new HeroesMenu(this, o),
          true, // un portrait manquant laisse la carte vide, sans gêner le reste
        );
        break;
      case 'competences':
        show(new SkillsMenu(this, o ?? 0));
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
          false,
        );
        break;
      case 'ressources':
        show(new ShopMenu(this));
        break;
      case 'succes':
        show(new AchievementsMenu(this));
        break;
      case 'statistiques':
        show(new StatsMenu(this, o));
        break;
      case 'journal':
        show(new JournalMenu(this, o));
        break;
      case 'parametres':
        show(
          new SettingsMenu(this, () => {
            this.closeAll();
            this.back = this.g.outcome = undefined;
            this.scene.stop();
            this.scene.stop('Game');
            this.scene.start('Title');
          }),
        );
        break;
    }
  }
  private slot(i: number) {
    if (this.g.battle.phase !== 'camp' || this.g.busy || this.menu || this.popup) return;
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
    this.g.scene.pause();
    save.write();
    this.pausePanel();
  }
  private pausePanel() {
    const W = this.scale.width,
      c = this.add.container(W / 2, 540).setDepth(161),
      v = veil(this, 0.6).setDepth(160);
    c.add([
      slice(this, 0, 0, 620, 530, 'plate'),
      slice(this, 0, -240, 600, 110, 'ribbon_blue'),
      title(this, 0, -248, 'Pause', 46),
    ]);
    c.add(
      new Button(this, 0, -116, 440, 100, {
        color: 'green',
        label: 'Reprendre',
        icon: 'g_play',
        size: 32,
        cb: () => this.resume(),
      }),
    );
    c.add(
      new Button(this, 0, -6, 440, 88, {
        color: 'blue',
        label: 'Guide',
        icon: 'map',
        iconSize: 54,
        size: 28,
        cb: () => this.guide(this.view.page === 'accueil' ? MENU_PAGE.bataille : undefined),
      }),
    );
    c.add(
      new Button(this, 0, 98, 440, 88, {
        color: 'red',
        label: 'Abandonner la vague',
        size: 26,
        cb: () => {
          this.resume();
          this.g.camp(false);
          this.mode(false);
          this.tuto.hide();
          this.greet();
          this.hints();
        },
      }),
    );
    const mk = (x: number, k: 'music' | 'sfx', a: string, z: string) => {
      const q = new Button(this, x, 198, 84, 84, {
        round: true,
        color: 'blue',
        icon: a,
        iconSize: 42,
        cb: () => {
          audio.toggle(k);
          show();
        },
      });
      const show = () => {
        const on = S().settings[k] > 0;
        q.setColor(on ? 'blue' : 'grey');
        q.ic?.setTexture('icons', on ? a : z).setAlpha(on ? 1 : 0.45);
      };
      show();
      c.add(q);
    };
    mk(-60, 'music', 'g_music', 'g_music');
    mk(60, 'sfx', 'g_sound', 'g_mute');
    this.paused = [v, c];
  }
  private resume() {
    this.paused?.forEach((o) => o.destroy());
    this.paused = undefined;
    this.g.scene.resume();
  }
  private caption(t: string) {
    this.said?.destroy(); // deux attaques rapprochées : la nouvelle annonce remplace la précédente
    const y = bossY(this.scale.width) + 110,
      c = (this.said = this.add.container(this.scale.width / 2, y).setDepth(88)),
      q = title(this, 0, 0, t, 46);
    c.add(q);
    c.setAlpha(0).setScale(1.3);
    this.tweens.chain({
      targets: c,
      tweens: [
        { alpha: 1, scale: 1, duration: 220 },
        { alpha: 0, y: y - 30, delay: 900, duration: 380, onComplete: () => c.destroy() },
      ],
    });
  }
  /** Grande annonce, à côté du panneau de la vague s'il est affiché ; les messages en cours lui laissent la place. */
  private proclaim(big: string, small: string, col: 'red' | 'blue' | 'gold', face?: string, y?: number) {
    const W = this.scale.width;
    this.banner = announce(this, big, small, col, face, y, this.g.battle.phase === 'camp' ? waveLeft(W) : W);
    this.stackToasts();
  }
  /** Une annonce est-elle visible ? Un menu ouvert la cache. */
  private get proclaiming() {
    return !!this.banner?.active && !this.menu && !this.popup && !this.book;
  }
  /** Premier message : sous l'annonce en cours ; en bataille, sous la barre de boss et le titre de la vague. */
  private toastY() {
    if (this.proclaiming) return this.banner!.y + 165;
    return this.g.battle.phase === 'camp' ? 250 : bossY(this.scale.width) + 180;
  }
  /** Range les messages du plus récent au plus ancien ; la place est calculée, même s'ils sont encore en mouvement. */
  private stackToasts() {
    const l = this.toasts.filter((o) => o.active),
      y = this.toastY();
    l.splice(0, l.length - (this.proclaiming ? 2 : 4)).forEach((o) => o.destroy()); // les plus anciens cèdent la place
    l.forEach((o, i) => this.tweens.add({ targets: o, y: y + 74 * (l.length - 1 - i), duration: 140 }));
    this.toasts = l;
  }
  toast(t: string, ic?: string) {
    const c = this.add.container(this.scale.width / 2, this.toastY()).setDepth(300),
      q = fit(txt(this, ic ? 26 : 0, -1, t, 25), this.scale.width - 240),
      w = q.displayWidth + (ic ? 150 : 96);
    c.add([slice(this, 0, 0, w, 66, 'pill'), q]);
    if (ic) c.add(icon(this, -w / 2 + 46, -2, ic, 50));
    this.toasts.push(c);
    this.stackToasts();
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
        top = this.book ?? this.popup ?? this.menu,
        c = e.key.toLowerCase();
      if (e.repeat) return;
      if (c === 'escape') {
        if (top) top.close();
        else if (this.replacing) {
          this.replacing = undefined;
          this.toast('Remplacement annulé');
        } else if (this.paused) this.resume();
        else this.pause();
        return;
      }
      if (c === 'g') {
        if (this.book) this.book.close();
        else if (!this.popup) this.guide(this.menu && (this.menu.topic ?? MENU_PAGE[this.asked?.[0] ?? '']));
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
    // un menu ouvert couvre le camp : il sera rafraîchi à la fermeture
    if (this.dirty && this.camp.box.visible && !this.menu) {
      this.dirty = false;
      this.camp.refresh();
    }
    this.hud.update();
    this.res.refresh(1 - Math.pow(0.002, ms / 1000));
    this.acc += ms;
    if (this.acc > 1500) {
      this.acc = 0;
      if (this.camp.box.visible && !this.menu) this.camp.badges();
      this.meet();
    }
  }
}
