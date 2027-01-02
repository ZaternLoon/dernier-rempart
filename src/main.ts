import Phaser from 'phaser';
import { MAX_W, MIN_W, VIEW_H } from './config/layout';
import { Boot, Load, Sys } from './scenes/boot';
import { Title } from './scenes/title';
import { Game } from './scenes/game';
import { Ui } from './scenes/ui';
import { notice } from './ui/components/notice';
import { bus } from './core/events';
import { searching } from './ui/components/search';
import { invite } from './app/invite';
import { worker } from './app/worker';
import './style.css';

/** Écart minimal entre deux images, en millisecondes : un peu moins que celui d'un écran à 100 images par seconde. */
const FASTEST = 9.2;
const box = document.getElementById('jeu')!;
/** Hauteur logique fixe ; la largeur suit l'écran (encoches déduites), sans bandes noires entre 4:3 et 21:9. */
const width = () => {
  const r = box.clientWidth / Math.max(1, box.clientHeight);
  return Math.round(Phaser.Math.Clamp(VIEW_H * r, MIN_W, MAX_W) / 2) * 2;
};
const webgl = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl');
  } catch {
    return false;
  }
};

function start() {
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: box,
    width: width(),
    height: VIEW_H,
    backgroundColor: '#0d0716',
    // plein écran sur toute la page : sur le seul canvas, l'invitation, les messages et le code de sauvegarde resteraient cachés dessous
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, fullscreenTarget: document.documentElement },
    render: { antialias: true, powerPreference: 'high-performance', roundPixels: false, maxTextures: 16 },
    input: { activePointers: 3 },
    // panicMax : après un changement d'onglet, Phaser bride le temps pendant ce nombre d'images
    fps: { target: 60, smoothStep: true, panicMax: 10 },
    disableContextMenu: true,
    banner: false,
    scene: [Boot, Load, Title, Game, Ui, Sys],
  });

  // Une fenêtre visible mais inactive (jeu intégré à une page, second écran) garde son rythme : sans cela,
  // Phaser y compte au plus 1/60 s par image, et un appareil lent jouerait au ralenti.
  game.loop.blur = () => {};
  // Écran à 120 images par seconde ou plus : une image sur deux suffit, l'appareil chauffe moitié moins. En dessous, rien ne change :
  // à 90, en sauter une sur deux n'en laisserait que 45. La limite de Phaser (`fps.limit`) perd des images sur un écran à 60.
  const step = game.loop.step;
  game.loop.step = function (time: number) {
    if (time - this.lastTime > FASTEST) step.call(this, time);
  };

  let t = 0;
  const fit = () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      // le clavier du téléphone réduit la fenêtre pendant la saisie d'un code ou d'une recherche : on attend qu'il se referme
      if (document.getElementById('code') || searching()) return fit();
      const w = width();
      if (w !== game.scale.width) game.scale.setGameSize(w, VIEW_H);
      game.scale.refresh();
    }, 120);
  };
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  (window as any).jeu = game;
  invite();
  // le jeu est chargé : la copie hors ligne ne lui dispute plus le réseau
  const off = bus.on('pret', () => {
    off();
    worker();
  });
}

document.addEventListener(
  'touchmove',
  (e) => {
    if (!(e.target as Element).closest?.('#code, #cherche')) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener('gesturestart', (e) => e.preventDefault());

if (webgl()) start();
else
  notice(
    'Ce navigateur n’affiche pas le WebGL, indispensable au jeu. Activez l’accélération graphique ou essayez un autre navigateur.',
  );
