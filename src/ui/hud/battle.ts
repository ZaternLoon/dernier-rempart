import type Phaser from 'phaser';
import { SAFE } from '../../config/layout';
import { isBossWave } from '../../config/balance';
import type { Battle } from '../../combat/battle';
import type { Hero } from '../../entities/allies';
import type { Enemy } from '../../entities/enemy';
import type { BossDef } from '../../data/types';
import { bus } from '../../core/events';
import { S, save } from '../../systems/save';
import { num } from '../../utils/format';
import { Bar, Box, Button, fit, icon, img, slice, title, txt } from '../components/kit';

interface SkillBtn {
  h: Hero;
  c: Box;
  dark: Phaser.GameObjects.Image;
  cd: Phaser.GameObjects.Text;
  glow: Phaser.GameObjects.Image;
  mana: Phaser.GameObjects.Text;
  was: boolean;
  hp?: Phaser.GameObjects.Image;
  art: Phaser.GameObjects.Image;
}

const HUD_X = 640;

/** ATH de bataille : vie, mana, progression de vague, boss, compétences et réglages rapides. */
export class BattleHud {
  box: Box;
  private hp: Bar;
  private mana: Bar;
  private wave: Box;
  private prog: Bar;
  private waveT: Phaser.GameObjects.Text;
  private dock: Box;
  private sk: SkillBtn[] = [];
  private bossBox?: { c: Box; b: Bar; e: Enemy };
  private opts: Box;
  constructor(
    private s: Phaser.Scene,
    private b: Battle,
  ) {
    const W = s.scale.width;
    this.box = s.add.container(0, 0);
    // les jauges se tiennent à droite du château, pour ne jamais masquer ses tours
    const narrow = W < 1700,
      x0 = HUD_X,
      bw = Math.min(380, W * 0.2);
    this.hp = new Bar(s, x0 + 46 + bw / 2, SAFE + 30, bw, 56, 'green');
    this.mana = new Bar(s, x0 + 46 + (bw - 40) / 2, SAFE + 92, bw - 40, 48, 'blue');
    this.box.add([this.hp, icon(s, x0 + 30, SAFE + 30, 'heart', 78), this.mana, icon(s, x0 + 30, SAFE + 94, 'mana', 66)]);
    this.wave = s.add.container(narrow ? W - 215 : (x0 + 60 + bw + W - 330) / 2, narrow ? 92 : 0);
    this.prog = new Bar(s, 0, 104, 330, 30, 'gold', false);
    this.waveT = title(s, 0, 46, '', 38);
    this.wave.add([this.prog, slice(s, 0, 54, 430, 104, 'ribbon_blue'), this.waveT]);
    this.box.add(this.wave);
    this.dock = s.add.container(0, 0);
    this.opts = s.add.container(0, 0);
    this.box.add([s.add.tileSprite(W / 2, 1080 - 68, W + 20, 150, 'ui', 'dock'), this.dock, this.opts]);
    this.drawOpts();
  }
  private drawOpts() {
    const s = this.s,
      W = s.scale.width,
      c = this.opts,
      y = 1080 - 58;
    c.removeAll(true);
    const mk = (i: number, ic: string, on: boolean, lab: string, cb: () => void) => {
      const q = new Button(s, W - SAFE - 46 - i * 104, y - 12, 88, 88, {
        round: true,
        color: on ? 'green' : 'blue',
        icon: ic,
        iconSize: 48,
        cb: () => {
          cb();
          save.write();
          this.drawOpts();
        },
      });
      c.add([q, fit(txt(s, q.x, y + 42, lab, 18), 100)]);
    };
    mk(0, 'g_fast', S().speed > 1, 'Vitesse ×' + S().speed, () => {
      S().speed = (S().speed % 3) + 1;
      this.b.setSpeed(S().speed);
    });
    mk(1, 'g_auto', S().auto, 'Enchaîner', () => {
      S().auto = !S().auto;
    });
    mk(2, 'book', S().autoSkill, 'Sorts auto', () => {
      S().autoSkill = !S().autoSkill;
    });
  }
  redraw() {
    this.drawOpts();
  }
  begin(w: number) {
    this.waveT.setText(`Vague ${w}`);
    this.bossBox?.c.destroy();
    this.bossBox = undefined;
    this.skills();
    void isBossWave;
  }
  private skills() {
    const s = this.s,
      c = this.dock,
      W = s.scale.width,
      hs = [...this.b.heroes].sort((a, b) => a.slot - b.slot),
      room = W - 2 * SAFE - 330,
      st = Math.min(122, room / Math.max(1, hs.length)),
      z = Math.min(108, st - 8);
    c.removeAll(true);
    this.sk = hs.map((h, i) => {
      const x = SAFE + z / 2 + 6 + i * st,
        y = 1080 - 62,
        q = s.add.container(x, y),
        d = h.st.def;
      const glow = s.add
        .image(0, 0, 'pt', 'glow')
        .setDisplaySize(z * 1.8, z * 1.8)
        .setTint(0xffe08a)
        .setBlendMode('ADD')
        .setVisible(false);
      const art = s.add.image(0, -1, 'skills', d.id).setDisplaySize(z * 0.82, z * 0.82),
        dark = s.add
          .image(0, -1, 'skills', d.id)
          .setDisplaySize(z * 0.82, z * 0.82)
          .setTint(0x07040f)
          .setAlpha(0.74);
      const face = s.add.image(-z * 0.33, -z * 0.35, 'faces', d.id).setDisplaySize(z * 0.44, z * 0.44),
        cd = txt(s, 0, 0, '', z * 0.34),
        mana = txt(s, z * 0.44, z * 0.36, String(d.skill.mana), z * 0.22, { ox: 1, color: '#9fdcff' });
      const fr = img(s, 0, 0, 'slot_' + d.rarity)
        .setDisplaySize(z, z)
        .setInteractive({ useHandCursor: true });
      fr.on('pointerdown', () => {
        if (this.b.cast(h)) s.tweens.add({ targets: q, scale: 0.88, duration: 70, yoyo: true });
        else bus.emit('sfx', 'deny', 0.5);
      });
      q.add([glow, fr, art, dark, cd, face, mana]);
      if (!s.sys.game.device.input.touch && i < 9)
        q.add(txt(s, -z * 0.4, z * 0.36, String(i + 1), z * 0.19, { color: '#ffe9b8' }));
      let hp: Phaser.GameObjects.Image | undefined;
      if (h.melee) {
        q.add([
          img(s, 0, z * 0.56, 'hp_back').setDisplaySize(z * 0.86, 14),
          (hp = img(s, -z * 0.39, z * 0.56, 'hp_green')
            .setOrigin(0, 0.5)
            .setDisplaySize(z * 0.78, 7)),
        ]);
        hp.setData('w', z * 0.78);
      }
      c.add(q);
      return { h, c: q, dark, cd, glow, mana, was: false, hp, art };
    });
  }
  castIndex(i: number) {
    const k = this.sk[i];
    if (k && !this.b.cast(k.h)) bus.emit('sfx', 'deny', 0.5);
  }
  boss(e: Enemy) {
    const s = this.s,
      d = e.def as BossDef,
      W = s.scale.width,
      c = s.add.container((HUD_X + W) / 2, W < 1700 ? 256 : 190),
      b = new Bar(s, 30, 20, Math.min(820, W - HUD_X - 180), 50, 'red');
    c.add([
      b,
      title(s, 30, -26, `${d.name}, ${d.title}`, 27, { color: '#ffb8a8' }),
      img(s, -b.w / 2 - 6, 4, 'slot_mythique').setDisplaySize(108, 108),
      s.add.image(-b.w / 2 - 6, 2, 'faces', d.id).setDisplaySize(90, 90),
    ]);
    c.setAlpha(0);
    s.tweens.add({ targets: c, alpha: 1, duration: 400 });
    this.box.add(c);
    this.bossBox = { c, b, e };
  }
  update() {
    const b = this.b;
    if (!this.box.visible) return;
    const mx = b.army.castleHp,
      h = Math.max(0, b.hp);
    this.hp.set(
      h / mx,
      `${num(Math.min(Math.round(h), Math.round(mx)))} / ${num(Math.round(mx))}${b.shield > 0 ? '  +' + num(b.shield) : ''}`,
    );
    this.mana.set(b.mana / b.army.mana, `${Math.floor(b.mana)} / ${Math.round(b.army.mana)}`);
    this.prog.set(b.total ? Math.min(1, b.killed / b.total) : 0);
    for (const k of this.sk) {
      const r = k.h.skillCd / k.h.st.cd,
        off = k.h.dead,
        ok = k.h.ready && b.mana >= k.h.st.def.skill.mana && b.phase === 'fight';
      const f = k.dark.frame;
      k.dark
        .setVisible(off || r > 0.001 || b.mana < k.h.st.def.skill.mana)
        .setCrop(0, 0, f.width, f.height * (off || r <= 0.001 ? 1 : r));
      const t = off
        ? Math.ceil(Math.max(0, k.h.down)) + ''
        : r > 0.001
          ? k.h.skillCd < 3
            ? k.h.skillCd.toFixed(1).replace('.', ',')
            : String(Math.ceil(k.h.skillCd))
          : '';
      if (k.cd.text !== t) k.cd.setText(t);
      k.glow.setVisible(ok);
      if (ok) k.glow.setAlpha(0.65 + 0.35 * Math.sin(this.s.time.now / 180));
      if (ok && !k.was) this.s.tweens.add({ targets: k.c, scale: 1.1, duration: 110, yoyo: true });
      k.was = ok;
      if (k.hp) k.hp.displayWidth = Math.max(0.1, k.hp.getData('w') * Math.max(0, k.h.hp / k.h.maxHp));
      k.mana.setColor(b.mana >= k.h.st.def.skill.mana ? '#9fdcff' : '#ff9a8a');
    }
    const q = this.bossBox;
    if (q) {
      q.b.set(q.e.hp / q.e.maxHp, `${num(Math.max(0, q.e.hp))} / ${num(q.e.maxHp)}`);
      if (q.e.dead) {
        this.bossBox = undefined;
        this.s.tweens.add({ targets: q.c, alpha: 0, delay: 500, duration: 400, onComplete: () => q.c.destroy() });
      }
    }
  }
}
