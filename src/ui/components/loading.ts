import type Phaser from 'phaser';
import { txt } from './kit';

/** Ce que font les défenseurs pendant que le joueur attend. */
const LINES = [
  'Les gardes prennent leur poste…',
  'On affûte les épées…',
  'Les archers encochent…',
  'Le dragon fait semblant de dormir…',
];
export const line = (i: number) => LINES[i % LINES.length];

/** Barre de chargement peinte, centrée, et sa phrase d'attente ; `fill(v)` la remplit, de 0 à 1. */
export function loadingBar(s: Phaser.Scene, y: number, i = 0) {
  const W = s.scale.width;
  const back = s.add.nineslice(W / 2, y, 'ui', 'bar_back', 760, 52, 30, 30, 24, 24).setAlpha(0.95),
    bar = s.add.nineslice(W / 2 - 369, y, 'ui', 'fill_gold', 30, 30, 14, 14, 14, 14).setOrigin(0, 0.5),
    frame = s.add.nineslice(W / 2, y, 'ui', 'bar_frame', 760, 52, 30, 30, 24, 24),
    text = txt(s, W / 2, y + 66, line(i), 28, { color: '#ffe9b8' });
  return { text, parts: [back, bar, frame, text], fill: (v: number) => bar.setSize(Math.max(30, 738 * v), 30) };
}
