import { codeBox } from '../components/codebox';
import type Phaser from 'phaser';
import { S, save } from '../../systems/save';
import { bus } from '../../core/events';
import { Bar, Box, Button, fit, fitBox, icon, img, slice, title, txt } from '../components/kit';
import { Menu, row } from './menu';

/** Curseur peint, glissable à la souris et au doigt. */
class Slider {
  constructor(s: Phaser.Scene, c: Box, x: number, y: number, w: number, v: number, cb: (v: number) => void) {
    const b = new Bar(s, x + w / 2, y, w, 46, 'gold', false),
      k = img(s, x + 14 + (w - 28) * v, y, 'knob');
    b.set(v);
    const z = s.add.zone(x + w / 2, y, w + 50, 80).setInteractive({ draggable: true, useHandCursor: true });
    const at = (p: Phaser.Input.Pointer) => {
      const m = c.getWorldTransformMatrix();
      const n = Math.min(1, Math.max(0, ((p.worldX - m.tx) / m.scaleX - x - 14) / (w - 28)));
      k.x = x + 14 + (w - 28) * n;
      b.set(n);
      cb(n);
    };
    z.on('pointerdown', at)
      .on('drag', at)
      .on('pointerup', () => bus.emit('sfx', 'click'))
      .on('dragend', () => save.write());
    c.add([b, k, z]);
  }
}

/** Paramètres : son, confort visuel, plein écran et sauvegarde. */
export class SettingsMenu extends Menu {
  constructor(
    s: Phaser.Scene,
    private restart: () => void,
  ) {
    super(s, 'Paramètres', 'gear', 1420);
    const W = (this.R - this.L - 20) / 2,
      H = this.B - this.T,
      st = S().settings;
    const a = row(s, this.L, this.T, W, H, 'plate'),
      b = row(s, this.L + W + 20, this.T, W, H, 'plate');
    a.add([icon(s, 60, 54, 'g_music', 54), title(s, 104, 52, 'Son et confort', 30, { ox: 0 })]);
    const ch = () => {
      bus.emit('settings');
      save.write();
    };
    a.add(txt(s, 36, 124, 'Musique', 24, { ox: 0 }));
    new Slider(s, a, 220, 124, W - 270, st.music, (v) => {
      st.music = v;
      bus.emit('settings');
    });
    a.add(txt(s, 36, 204, 'Effets', 24, { ox: 0 }));
    new Slider(s, a, 220, 204, W - 270, st.sfx, (v) => {
      st.sfx = v;
    });
    const tog = (y: number, n: string, d: string, get: () => boolean, set: (v: boolean) => void) => {
      const i = img(s, W - 74, y, get() ? 'check_on' : 'check_off').setDisplaySize(68, 68),
        z = s.add.zone(W / 2, y, W - 40, 86).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        set(!get());
        i.setFrame(get() ? 'check_on' : 'check_off');
        bus.emit('sfx', 'click');
        ch();
      });
      a.add([
        slice(s, W / 2, y, W - 40, 92, 'inset'),
        txt(s, 46, y - 16, n, 23, { ox: 0 }),
        fit(txt(s, 46, y + 17, d, 17, { ox: 0, color: '#c9bcd8', stroke: 3 }), W - 174),
        i,
        z,
      ]);
    };
    tog(
      304,
      'Dégâts affichés',
      'Nombres de dégâts et de soins',
      () => st.numbers,
      (v) => {
        st.numbers = v;
      },
    );
    tog(
      406,
      'Secousses de caméra',
      'Explosions, boss et gros impacts',
      () => st.shake,
      (v) => {
        st.shake = v;
      },
    );
    tog(
      508,
      'Effets complets',
      'À désactiver si le jeu ralentit',
      () => st.quality === 'haute',
      (v) => {
        st.quality = v ? 'haute' : 'legere';
      },
    );
    a.add(
      new Button(s, W / 2, H - 187, W - 60, 86, {
        color: 'blue',
        label: 'Journal des mises à jour',
        icon: 'up_tome',
        iconSize: 54,
        size: 26,
        cb: () => bus.emit('open', 'journal', { at: 0 }),
      }),
    );
    a.add(
      new Button(s, W / 2, H - 78, W - 60, 86, {
        color: 'blue',
        label: 'Plein écran',
        icon: 'g_full',
        iconSize: 46,
        size: 26,
        cb: () => this.full(),
      }),
    );

    b.add([icon(s, 60, 54, 'map', 60), title(s, 104, 52, 'Sauvegarde', 30, { ox: 0 })]);
    b.add(
      fitBox(
        txt(
          s,
          36,
          142,
          'La partie est enregistrée dans ce navigateur, automatiquement. Le code de sauvegarde permet de la transférer sur un autre appareil.',
          20,
          { ox: 0, align: 'left', wrap: W - 72, color: '#d8ccf0', stroke: 3 },
        ),
        W - 72,
        112,
      ),
    );
    b.add(
      new Button(s, W / 2, 246, W - 60, 82, {
        color: 'green',
        label: 'Copier le code de sauvegarde',
        size: 24,
        cb: () => this.copy(),
      }),
    );
    b.add(new Button(s, W / 2, 342, W - 60, 82, { color: 'blue', label: 'Importer un code', size: 24, cb: () => this.load() }));
    b.add(new Button(s, W / 2, 438, W - 60, 82, { color: 'red', label: 'Recommencer à zéro', size: 24, cb: () => this.reset() }));
    b.add([
      slice(s, W / 2, H - 149, W - 48, 250, 'parch'),
      txt(s, W / 2, H - 236, 'Raccourcis', 22, { color: '#5a3216', stroke: 0, shadow: false }),
      fitBox(
        txt(
          s,
          W / 2,
          H - 152,
          'Espace : lancer la vague   1 à 9 : compétences\nV : vitesse   A : enchaîner   S : sorts automatiques\nP : pause   G : guide   Échap : fermer',
          19,
          { color: '#4a2a14', stroke: 0, shadow: false, wrap: W - 110, spacing: 8 },
        ),
        W - 110,
        130,
      ),
    ]);
    this.put(a, b);
  }
  private full() {
    const g = this.s.scale;
    try {
      if (g.isFullscreen) g.stopFullscreen();
      else g.startFullscreen();
    } catch {
      bus.emit('toast', 'Plein écran indisponible dans ce navigateur');
    }
  }
  private copy() {
    const t = save.export();
    const show = () => codeBox('Conservez ce code pour retrouver votre partie sur un autre appareil.', '', t);
    if (!navigator.clipboard?.writeText) return show();
    navigator.clipboard.writeText(t).then(() => bus.emit('toast', 'Code copié dans le presse-papiers', 'g_check'), show);
  }
  private load() {
    codeBox('Collez votre code de sauvegarde. Il remplacera la partie en cours.', 'Charger', '', (t) => {
      try {
        save.import(t);
        bus.emit('settings');
        this.restart();
      } catch {
        bus.emit('toast', 'Ce code n’est pas valide');
      }
    });
  }
  private reset() {
    bus.emit('confirm', {
      name: 'Tout recommencer ?',
      text: 'Votre château, vos héros et vos colonies seront perdus. Cette action est définitive.',
      action: 'Tout effacer',
      cb: () => {
        save.reset();
        this.restart();
      },
    });
  }
}
