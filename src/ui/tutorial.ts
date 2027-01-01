import type Phaser from 'phaser';
import { S, save } from '../systems/save';
import { loop } from '../utils/tween';
import { Box, icon, slice, txt } from './components/kit';

/** Aides de premiers pas : une bulle à la fois, jamais deux fois la même. */
export class Tutorial {
  private cur?: Box;
  private step = -1;
  constructor(private s: Phaser.Scene) {}
  get at() {
    return S().tuto;
  }
  /** Affiche l'étape `n` si c'est la prochaine ; la flèche pointe vers (x, y). */
  show(n: number, text: string, x: number, y: number, side: 'left' | 'right' | 'top') {
    if (S().tuto !== n || this.step === n) return;
    this.hide();
    this.step = n;
    const s = this.s,
      w = 420,
      c = s.add.container(0, 0).setDepth(95),
      t = txt(s, 0, 0, text, 23, { color: '#4a2a14', stroke: 0, shadow: false, wrap: w - 84 }),
      h = t.height + 78;
    const ar = icon(s, 0, 0, 'g_right', 64).setTint(0xffd75e);
    if (side === 'right') {
      c.setPosition(x + 78 + w / 2, y);
      ar.setPosition(-w / 2 - 32, 0).setFlipX(true);
    } else if (side === 'left') {
      c.setPosition(x - 78 - w / 2, y);
      ar.setPosition(w / 2 + 32, 0);
    } else {
      c.setPosition(Math.min(s.scale.width - w / 2 - 20, Math.max(w / 2 + 20, x)), y - 76 - h / 2);
      ar.setPosition(x - c.x, h / 2 + 32).setAngle(90);
    }
    c.add([slice(s, 0, 0, w, h, 'parch'), t, ar]);
    loop(s, ar, {
      x: ar.x + (side === 'left' ? 14 : side === 'right' ? -14 : 0),
      y: ar.y + (side === 'top' ? 14 : 0),
      duration: 420,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
    c.setAlpha(0);
    s.tweens.add({ targets: c, alpha: 1, duration: 260 });
    this.cur = c;
  }
  done(n: number) {
    if (S().tuto !== n) return;
    S().tuto = n + 1;
    save.write();
    this.hide();
  }
  hide() {
    this.cur?.destroy();
    this.cur = undefined;
    this.step = -1;
  }
}
