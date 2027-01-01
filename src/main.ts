import Phaser from 'phaser';
import { MAX_W, MIN_W, VIEW_H } from './config/layout';
import { Boot, Load, Sys } from './scenes/boot';
import { Title } from './scenes/title';
import { Game } from './scenes/game';
import { Ui } from './scenes/ui';
import './style.css';

/** Hauteur logique fixe ; la largeur suit l'écran, sans bandes noires entre 4:3 et 21:9. */
const width = () => {
  const r = window.innerWidth / Math.max(1, window.innerHeight);
  return Math.round(Phaser.Math.Clamp(VIEW_H * r, MIN_W, MAX_W) / 2) * 2;
};

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'jeu',
  width: width(),
  height: VIEW_H,
  backgroundColor: '#0d0716',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, powerPreference: 'high-performance', roundPixels: false, maxTextures: 16 },
  input: { activePointers: 3 },
  fps: { target: 60, smoothStep: true },
  disableContextMenu: true,
  banner: false,
  scene: [Boot, Load, Title, Game, Ui, Sys],
});

let t = 0;
const fit = () => {
  clearTimeout(t);
  t = window.setTimeout(() => {
    const w = width();
    if (w !== game.scale.width) game.scale.setGameSize(w, VIEW_H);
    game.scale.refresh();
  }, 120);
};
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
(window as any).jeu = game;
