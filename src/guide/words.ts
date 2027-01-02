/** Mots communs à toutes les pages : ressources, distances, vitesses et prix. */
import { HEROES } from '../data/heroes';
import type { Cost, HeroDef, Resource } from '../data/types';
import { listFoes } from '../systems/bestiary';
import { full, num, pct } from '../utils/format';

export const GOOD = '#2f6b1e',
  BAD = '#9a1f14',
  BLUE = '#1d4f86';
/** Nombre en entier : un guide donne le chiffre exact, jamais l'arrondi des compteurs. */
export const n = (v: number) => full(() => num(v));
const UNIT: Record<Resource, [one: string, many: string]> = {
  gold: ['or', 'or'],
  gems: ['gemme', 'gemmes'],
  crystals: ['cristal', 'cristaux'],
  stardust: ['poussière d’étoile', 'poussières d’étoile'],
};
/** « 2 400 or, 15 cristaux » */
export const price = (c: Cost) =>
  (Object.keys(c) as Resource[])
    .filter((k) => c[k])
    .map((k) => `${n(c[k]!)} ${UNIT[k][c[k]! >= 2 ? 1 : 0]}`)
    .join(', ') || 'Gratuit';
/** Pourcentage exact : deux décimales au plus, aucune inutile. */
export const pc = (v: number) => full(() => pct(v));
/** Gain ou perte en pourcentage : « +12 % », « −40 % ». */
export const sg = (v: number) => (v < 0 ? '−' : '+') + pc(Math.abs(v));
/** Vitesse de marche en mots, puis en points par seconde. */
export const pace = (v: number) =>
  `${v < 40 ? 'Très lente' : v < 60 ? 'Lente' : v < 90 ? 'Moyenne' : v < 120 ? 'Rapide' : 'Très rapide'} (${v})`;
export const plural = (v: number, one: string, many = one + 's') => `${n(v)} ${v >= 2 ? many : one}`;
/** Ennemis en liens, pour ceux que le joueur a croisés ; les autres sont seulement comptés. */
export const foes = (l: readonly { id: string; name: string }[]) => listFoes(l, (e) => `[[foe:${e.id}]]`);
/** « a, b et c » */
export const et = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
/** Héros choisis, en liens : « Elwyn, Ragna et Fauvel ». */
export const who = (f: (d: HeroDef) => boolean) => et(HEROES.filter(f).map((d) => `[[hero:${d.id}]]`));
/** Les mêmes, après un nom : « d’Elwyn, de Ragna et de Fauvel ». */
export const whose = (f: (d: HeroDef) => boolean) =>
  et(HEROES.filter(f).map((d) => `${/^([AEIOUÉ]|Hor)/.test(d.name) ? 'd’' : 'de '}[[hero:${d.id}]]`));
/** Première lettre en capitale. */
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Numéros de vagues : « 10, 80, 150… » */
export const waves = (first: number, every: number) => `${[0, 1, 2].map((i) => first + i * every).join(', ')}…`;
