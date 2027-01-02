import type { Cost, Resource } from './types';
import { geo } from '../config/balance';
import { pct } from '../utils/format';

export interface ColonyDef {
  id: string;
  name: string;
  image: string;
  env: string;
  unlock: number;
  cost: (lvl: number) => Cost;
  /** production par minute au niveau donné */
  prod?: { res: Resource; perMin: (lvl: number) => number };
  buff?: { id: string; text: (lvl: number) => string; value: (lvl: number) => number };
  desc: string;
  /** position sur la carte (fraction de l'image) */
  x: number;
  y: number;
}
const c = (a: number, k: number, r: number) => {
  const f = geo(a, k, r);
  return (l: number): Cost => ({ gold: f(l) });
};
const gp = (a: number) => (l: number) => (l ? a * l * Math.pow(1.055, l - 1) : 0);

export const COLONY_MAX = 50;
export const COLONIES: ColonyDef[] = [
  {
    id: 'ferme',
    name: 'Ferme des Blés',
    image: 'ferme',
    env: 'prairie',
    unlock: 3,
    cost: c(250, 0.6, 1.11),
    prod: { res: 'gold', perMin: gp(14) },
    desc: 'Nourrit la garnison et remplit les caisses.',
    x: 0.235,
    y: 0.57,
  },
  {
    id: 'caserne',
    name: 'Caserne Royale',
    image: 'caserne',
    env: 'prairie',
    unlock: 8,
    cost: c(900, 0.7, 1.14),
    buff: { id: 'archerDmg', value: (l) => l * 0.03, text: (l) => `+${pct(l * 0.03)} de dégâts des archers du rempart` },
    desc: 'Entraîne les archers du rempart.',
    x: 0.53,
    y: 0.46,
  },
  {
    id: 'marche',
    name: 'Marché Flamboyant',
    image: 'marche',
    env: 'automne',
    unlock: 14,
    cost: c(2600, 0.7, 1.13),
    prod: { res: 'gold', perMin: gp(70) },
    buff: { id: 'gold', value: (l) => l * 0.01, text: (l) => `+${pct(l * 0.01)} d’or en bataille` },
    desc: 'On y vend de tout, même des cartes fausses.',
    x: 0.125,
    y: 0.3,
  },
  {
    id: 'mine',
    name: 'Mine d’Ambre',
    image: 'mine',
    env: 'desert',
    unlock: 22,
    cost: c(9000, 0.7, 1.13),
    prod: { res: 'gold', perMin: gp(260) },
    desc: 'Le désert cache ses filons sous les dunes.',
    x: 0.655,
    y: 0.77,
  },
  {
    id: 'cristal',
    name: 'Sanctuaire de Cristal',
    image: 'cristal',
    env: 'neige',
    unlock: 32,
    cost: c(24000, 0.8, 1.16),
    prod: { res: 'crystals', perMin: (l) => l * 0.06 },
    desc: 'Les cristaux y chantent à la tombée du jour.',
    x: 0.46,
    y: 0.2,
  },
  {
    id: 'academie',
    name: 'Académie des Arcanes',
    image: 'academie',
    env: 'marais',
    unlock: 42,
    cost: c(90000, 0.8, 1.16),
    buff: { id: 'skill', value: (l) => l * 0.03, text: (l) => `+${pct(l * 0.03)} de puissance des compétences` },
    desc: 'Les étudiants y disparaissent parfois. Rarement longtemps.',
    x: 0.8,
    y: 0.49,
  },
  {
    id: 'forge',
    name: 'Forge Primordiale',
    image: 'forge',
    env: 'cendres',
    unlock: 52,
    cost: c(260000, 0.8, 1.16),
    buff: { id: 'heroDmg', value: (l) => l * 0.03, text: (l) => `+${pct(l * 0.03)} de dégâts des héros` },
    desc: 'Alimentée par la lave. Inspectée par personne.',
    x: 0.81,
    y: 0.24,
  },
  {
    id: 'observatoire',
    name: 'Observatoire Céleste',
    image: 'observatoire',
    env: 'neige',
    unlock: 66,
    cost: c(1.4e6, 0.9, 1.18),
    prod: { res: 'stardust', perMin: (l) => l * 0.008 },
    desc: 'Récolte la poussière des étoiles filantes.',
    x: 0.626,
    y: 0.145,
  },
];
