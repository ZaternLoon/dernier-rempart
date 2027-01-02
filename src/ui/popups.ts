import type Phaser from 'phaser';
import { FIGHT, OFFLINE_CAP_H } from '../config/balance';
import { EQUIP } from '../data/equipment';
import { CLASS_INFO, HERO, RARITY } from '../data/heroes';
import type { Cost, Resource } from '../data/types';
import { RES, OfflineGain, place } from '../systems/economy';
import { ItemState, S } from '../systems/save';
import { ownedHeroes } from '../systems/stats';
import type { WaveReward } from '../systems/progress';
import { bus } from '../core/events';
import { num, time } from '../utils/format';
import { loop } from '../utils/tween';
import {
  Box,
  Button,
  face,
  fit,
  fitBox,
  icon,
  img,
  itemSlot,
  phone,
  quote,
  slice,
  stack,
  title,
  txt,
  veil,
} from './components/kit';
import { heroArt } from './components/hero';
import { resTip, tipZone } from './tips';
import { Menu } from './menus/menu';

/** Gloire tournante : douze faisceaux peints autour d'un halo. */
export function rays(s: Phaser.Scene, x: number, y: number, size: number, tint = 0xffd98a) {
  const c = s.add.container(x, y);
  c.add(
    s.add
      .image(0, 0, 'pt', 'glow')
      .setBlendMode('ADD')
      .setTint(tint)
      .setAlpha(0.55)
      .setDisplaySize(size * 0.8, size * 0.8),
  );
  for (let i = 0; i < 12; i++)
    c.add(
      s.add
        .image(0, 0, 'pt', 'ray')
        .setOrigin(0.5, 0)
        .setBlendMode('ADD')
        .setTint(tint)
        .setAlpha(i % 2 ? 0.3 : 0.5)
        .setDisplaySize(size * (i % 2 ? 0.14 : 0.22), size * (i % 2 ? 0.46 : 0.55))
        .setAngle(i * 30),
    );
  loop(s, c, { angle: 360, duration: 26000 });
  return c;
}
function gainRow(s: Phaser.Scene, c: Cost, size = 78): Box {
  const b = s.add.container(0, 0),
    k = (Object.keys(c) as Resource[]).filter((q) => c[q]);
  k.forEach((q, i) => {
    const x = (i - (k.length - 1) / 2) * size * 1.75;
    b.add([
      itemSlot(
        s,
        x,
        0,
        size * 1.35,
        { gold: 'legendaire', gems: 'mythique', crystals: 'rare', stardust: 'epique' }[q],
        RES[q].icon,
      ),
      txt(s, x, size * 0.9, '+' + num(c[q]!), size * 0.34),
      tipZone(
        s,
        x,
        size * 0.2,
        size * 1.7,
        size * 1.9,
        resTip(q, () => c[q]!, '+'),
      ),
    ]);
  });
  return b;
}

/** Choix du héros pour un emplacement du château. */
export class SlotPicker extends Menu {
  constructor(s: Phaser.Scene, slot: number) {
    super(s, 'Poste de garde', 'up_tower', 1180, 700);
    const cur = S().slots[slot],
      sc = this.scroll(this.L, this.T, this.R - this.L, this.B - this.T - 88),
      own = ownedHeroes().sort((a, b) => S().heroes[b.id].lvl - S().heroes[a.id].lvl),
      cols = 6,
      st = sc.w / cols;
    own.forEach((h, i) => {
      const x = st * ((i % cols) + 0.5),
        y = 84 + Math.floor(i / cols) * 196,
        at = S().slots.indexOf(h.id),
        f = face(s, x, y, 140, h.id, h.rarity, S().heroes[h.id].lvl);
      if (at >= 0) f.add([img(s, 54, -52, 'round_gold').setDisplaySize(52, 52), icon(s, 54, -53, 'up_tower', 34)]);
      if (h.id === cur)
        f.addAt(s.add.image(0, 0, 'pt', 'glow').setDisplaySize(250, 250).setTint(0xffe08a).setBlendMode('ADD'), 0);
      f.add([
        fit(txt(s, 0, 88, h.name, 21, { color: RARITY[h.rarity].css }), st - 16),
        img(s, -54, -52, 'round_blue').setDisplaySize(52, 52),
        icon(s, -54, -53, CLASS_INFO[h.cls].icon, 33),
      ]);
      (f.list[h.id === cur ? 1 : 0] as Phaser.GameObjects.Image).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        bus.emit('sfx', 'equip');
        place(slot, h.id);
        this.close();
      });
      f.setSize(st, 190);
      sc.content.add(f);
    });
    sc.setHeight(Math.ceil(own.length / cols) * 196 + 20);
    const by = this.B - 38;
    if (cur)
      this.put(
        new Button(s, -360, by, 320, 76, {
          color: 'red',
          label: 'Libérer la place',
          size: 23,
          cb: () => {
            place(slot, null);
            this.close();
          },
        }),
        new Button(s, 0, by, 320, 76, {
          color: 'blue',
          label: 'Fiche du héros',
          size: 23,
          cb: () => {
            this.close();
            bus.emit('open', 'heros', cur);
          },
        }),
      );
    this.put(
      new Button(s, cur ? 360 : 0, by, 320, 76, {
        color: 'gold',
        label: 'Recruter',
        size: 23,
        cb: () => {
          this.close();
          bus.emit('open', 'heros');
        },
      }),
    );
  }
}

/** Demande un accord avant une action qu'on ne peut pas annuler. */
export interface Question {
  name: string;
  text: string;
  action: string;
  cb: () => void;
}
export class ConfirmPopup extends Menu {
  constructor(s: Phaser.Scene, q: Question) {
    super(s, q.name, 'horn', 780, 430);
    const by = this.B - 42,
      room = by - 54 - this.T;
    this.put(
      fitBox(txt(s, 0, this.T + room / 2, q.text, 27, { wrap: 630 }), 630, room),
      new Button(s, -170, by, 300, 84, { color: 'grey', label: 'Annuler', size: 25, cb: () => this.close() }),
      new Button(s, 170, by, 300, 84, {
        color: 'red',
        label: q.action,
        size: 25,
        cb: () => {
          this.close();
          q.cb();
        },
      }),
    );
  }
}

/** Annonce les gains de l'absence ; ils sont déjà acquis, fermer la fenêtre suffit. */
export class OfflinePopup extends Menu {
  constructor(s: Phaser.Scene, g: OfflineGain) {
    super(s, 'Bon retour, commandant', 'hourglass', 980, 560);
    const won = gainRow(s, g.cost, 92).setY(-12);
    this.put(
      rays(s, 0, -12, 620),
      txt(s, 0, -152, `Le rempart a tenu ${time(g.sec)} sans vous${g.sec >= OFFLINE_CAP_H * 3600 ? ', le maximum' : ''}.`, 28),
      won,
    );
    this.put(
      new Button(s, 0, this.B - 48, 420, 96, {
        color: 'green',
        label: 'Récupérer',
        size: 32,
        sfx: 'coin',
        cb: () => this.close(),
      }),
    );
  }
}

/** Coffre ouvert ou fusion : les objets apparaissent un à un. */
export class RevealPopup extends Menu {
  constructor(s: Phaser.Scene, items: ItemState[]) {
    const step = Math.min(phone() ? 336 : 280, (s.scale.width - 200) / items.length - 20); // noms plus gros sur téléphone
    const w = Math.max(820, items.length * (step + 20) + 120);
    super(s, items.length > 1 ? 'Trésor découvert' : 'Nouvel équipement', 'chest', w, 600);
    items.forEach((it, i) => {
      const b = EQUIP[it.base],
        x = (i - (items.length - 1) / 2) * step,
        c = s.add.container(x, -66),
        nt = fit(title(s, 0, 0, b.name, 25), step - 14),
        rt = txt(s, 0, 0, RARITY[it.rarity].name, 22, { color: RARITY[it.rarity].css });
      stack(112, phone() ? 0 : -4, nt, rt); // sous la vignette
      c.add([rays(s, 0, 0, 420, RARITY[it.rarity].color), itemSlot(s, 0, 0, 190, it.rarity, b.icon), nt, rt]);
      c.setScale(0);
      s.tweens.add({
        targets: c,
        scale: 1,
        delay: 180 + i * 210,
        duration: 380,
        ease: 'Back.easeOut',
        onStart: () => bus.emit('sfx', it.rarity === 'commun' ? 'equip' : 'star'),
      });
      this.put(c);
    });
    this.put(new Button(s, 0, this.B - 44, 340, 88, { color: 'green', label: 'Continuer', size: 28, cb: () => this.close() }));
  }
}

/** Arrivée d'un nouveau héros. */
export class RecruitPopup extends Menu {
  constructor(s: Phaser.Scene, id: string) {
    super(s, 'Un héros vous rejoint', 'horn', 1060, 780);
    const d = HERO[id];
    const H = this.B - this.T,
      mid = (this.T + this.B) / 2,
      aw = 440, // panneau de l'illustration, à gauche
      x0 = this.L + aw + 20,
      rw = this.R - x0, // colonne de droite
      x = x0 + rw / 2,
      by = this.B - 46,
      nt = fit(title(s, x, 0, d.name, 52, { color: RARITY[d.rarity].css }), rw),
      tt = fit(txt(s, x, 0, d.title, 26), rw),
      ct = txt(s, x, 0, `${CLASS_INFO[d.cls].name}, ${RARITY[d.rarity].name.toLowerCase()}`, 22, { color: RARITY[d.rarity].css }),
      top = stack(this.T + 14, -2, nt, tt, ct) + 8,
      sn = fit(txt(s, x0 + 146, 0, d.skill.name, 25, { ox: 0, color: '#ffd98a' }), rw - 164),
      sd = fitBox(txt(s, x0 + 146, 0, d.skill.desc, 19, { ox: 0, align: 'left', wrap: rw - 164, stroke: 3 }), rw - 164, 140),
      bh = Math.max(150, sn.displayHeight + sd.displayHeight + 18),
      room = by - 56 - (top + bh);
    stack(top + (bh - sn.displayHeight - sd.displayHeight) / 2, 0, sn, sd);
    this.put(
      slice(s, this.L + aw / 2, mid, aw, H, 'plate'),
      heroArt(s, this.L + aw / 2, mid - 1, aw - 24, H - 26, id),
      nt,
      tt,
      ct,
      slice(s, x, top + bh / 2, rw, bh, 'inset'),
      s.add.image(x0 + 76, top + bh / 2, 'skills', id).setDisplaySize(112, 112),
      sn,
      sd,
      fitBox(txt(s, x, top + bh + 6 + room / 2, quote(d.lore), 20, { wrap: rw - 10, color: '#d9cbe8', stroke: 3 }), rw, room),
    );
    this.put(new Button(s, x, by, 420, 92, { color: 'gold', label: 'À nos côtés !', size: 30, cb: () => this.close() }));
  }
}

/** Bilan de vague. `next` vrai = enchaîner directement. */
export class ResultPopup {
  private o: Phaser.GameObjects.GameObject[] = [];
  closed = false;
  constructor(
    s: Phaser.Scene,
    r: WaveReward | null,
    wave: number,
    gold: number,
    private done: (next: boolean) => void,
    /** enchaînement automatique, relu au dernier moment : le joueur a pu le couper entre-temps */
    auto: () => boolean,
  ) {
    const W = s.scale.width,
      v = veil(s, r ? 0.34 : 0.6),
      c = s.add.container(W / 2, 470).setDepth(102);
    v.setDepth(101);
    this.o = [v, c];
    const extra = r ? r.items.length + Math.min(5, r.unlocked.length) : 0,
      news = r
        ? [
            r.unlocked.length > 5 ? `Et ${r.unlocked.length - 5} autres héros à recruter` : '',
            r.territory ? `Nouveau territoire : ${r.territory}` : '',
            ...r.colonies.map((c) => `Nouvelle colonie à fonder : ${c}`),
          ].filter(Boolean)
        : [],
      h = 430 + (extra ? 130 : 0) + news.length * 40;
    c.add([
      rays(s, 0, -h / 2 + 20, 900, r ? 0xffd98a : 0xff6a5a),
      slice(s, 0, 20, 860, h, 'plate'),
      slice(s, 0, -h / 2 + 26, 820, 130, r ? 'ribbon_gold' : 'ribbon_red'),
      title(s, 0, -h / 2 + 14, r ? 'Victoire' : 'Le rempart est tombé', r ? 56 : 42),
    ]);
    let y = -h / 2 + 122;
    c.add(
      txt(
        s,
        0,
        y,
        r
          ? r.first
            ? `Vague ${wave} repoussée pour la première fois`
            : `Vague ${wave} repoussée`
          : 'Renforcez vos murs et vos héros, puis revenez en découdre.',
        24,
        { color: '#ffe9b8', wrap: 760 },
      ),
    );
    y += 100;
    const g = gainRow(s, { gold, ...(r?.cost ?? {}) }, 72);
    g.y = y;
    c.add(g);
    y += 138;
    if (r && extra) {
      // les petits écrans grossissent les textes : deux étiquettes voisines demandent un peu plus de place
      const gap = phone() && r.unlocked.length > 1 ? 130 : 120;
      let x = -((extra - 1) * gap) / 2;
      r.items.forEach((i) => {
        c.add([itemSlot(s, x, y, 100, i.rarity, EQUIP[i.base].icon)]);
        x += gap;
      });
      r.unlocked.slice(0, 5).forEach((q) => {
        const f = face(s, x, y, 100, q, HERO[q].rarity);
        f.add(txt(s, 0, 60, 'Recrutable', 17, { color: '#b6f08a' }));
        c.add(f);
        x += gap;
      });
      y += r.unlocked.length ? 104 : 84;
    } else y -= 32;
    news.forEach((t, i) => c.add(txt(s, 0, y + i * 40, t, 25, { color: '#b6f08a' })));
    const by = h / 2 - 46;
    if (r)
      c.add([
        new Button(s, -190, by, 330, 92, { color: 'blue', label: 'Au château', size: 27, cb: () => this.close(false) }),
        new Button(s, 190, by, 330, 92, { color: 'green', label: S().farm ? 'Rejouer la vague' : 'Vague suivante', size: 27, cb: () => this.close(true) }),
      ]);
    else
      c.add([
        new Button(s, -190, by, 330, 92, { color: 'gold', label: 'Se renforcer', size: 27, cb: () => this.close(false) }),
        new Button(s, 190, by, 330, 92, { color: 'red', label: 'Réessayer', size: 27, cb: () => this.close(true) }),
      ]);
    c.setScale(0.7).setAlpha(0);
    s.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    if (r) s.time.delayedCall(FIGHT.next * 1000, () => auto() && this.close(true));
  }
  close(next: boolean) {
    if (this.closed) return;
    this.closed = true;
    this.o.forEach((q) => q.destroy());
    this.done(next);
  }
}

/** Annonce plein écran : boss, nouveau territoire, nouvelle forteresse. */
export function announce(
  s: Phaser.Scene,
  big: string,
  small: string,
  col: 'red' | 'blue' | 'gold' = 'gold',
  face2?: string,
  y = 330,
  /** bord à ne pas dépasser à droite : au camp, le panneau de la vague */
  right = s.scale.width,
) {
  const t = title(s, face2 ? 50 : 0, -8, big, 58),
    rw = Math.min(Math.max(760, t.width + 420), right - 40),
    c = s.add.container(Math.min(s.scale.width / 2, right - 20 - rw / 2), y).setDepth(90);
  fit(t, rw - 180);
  c.add([slice(s, 0, 0, rw, 168, 'ribbon_' + col), t, txt(s, 0, 104, small, 30, { color: '#ffe9b8' })]);
  if (face2)
    c.add([
      itemSlot(s, -t.displayWidth / 2 - 64, -6, 150, 'mythique'),
      s.add.image(-t.displayWidth / 2 - 64, -8, 'faces', face2).setDisplaySize(124, 124),
    ]);
  c.setAlpha(0).setScale(1.5, 0.2);
  s.tweens.chain({
    targets: c,
    tweens: [
      { alpha: 1, scaleX: 1, scaleY: 1, duration: 280, ease: 'Back.easeOut' },
      { y: y - 8, duration: 1500 },
      { alpha: 0, scaleY: 0.3, duration: 260, onComplete: () => c.destroy() },
    ],
  });
  return c;
}
