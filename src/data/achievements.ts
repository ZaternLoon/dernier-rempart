import type { Cost } from './types';
import type { Stats } from '../systems/save';

export interface AchievementDef {
  id: string;
  name: string;
  desc: (n: number) => string;
  icon: string;
  stat: keyof Stats | 'heroes' | 'best' | 'castle' | 'colonies' | 'equip' | 'stars';
  steps: number[];
  reward: (i: number) => Cost;
}
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'kills',
    name: 'Nettoyage de printemps',
    icon: 'boss',
    desc: (n) => `Vaincre ${n} ennemis`,
    stat: 'kills',
    steps: [50, 500, 2500, 10000, 50000, 200000],
    reward: (i) => ({ gems: 10 + i * 15 }),
  },
  {
    id: 'waves',
    name: 'Toujours debout',
    icon: 'wave',
    desc: (n) => `Repousser la vague ${n}`,
    stat: 'best',
    steps: [10, 25, 50, 75, 100, 150, 200],
    reward: (i) => ({ gems: 20 + i * 20, crystals: 2 + i * 4 }),
  },
  {
    id: 'bosses',
    name: 'Chasseur de titans',
    icon: 'cls_necromancien',
    desc: (n) => `Terrasser ${n} boss`,
    stat: 'bosses',
    steps: [1, 5, 15, 40, 100],
    reward: (i) => ({ gems: 20 + i * 20, stardust: 1 + i }),
  },
  {
    id: 'heroes',
    name: 'Recruteur',
    icon: 'helmet',
    desc: (n) => `Réunir ${n} héros`,
    stat: 'heroes',
    steps: [3, 6, 12, 20, 33, 66],
    reward: (i) => ({ gems: 15 + i * 25 }),
  },
  {
    id: 'skills',
    name: 'Maître des arcanes',
    icon: 'book',
    desc: (n) => `Lancer ${n} compétences`,
    stat: 'skills',
    steps: [20, 200, 1000, 5000],
    reward: (i) => ({ crystals: 4 + i * 6 }),
  },
  {
    id: 'gold',
    name: 'Coffres pleins',
    icon: 'gold',
    desc: (n) => `Gagner ${n.toLocaleString('fr-FR')} pièces d’or`,
    stat: 'gold',
    steps: [1000, 50000, 1e6, 5e7, 1e9],
    reward: (i) => ({ gems: 15 + i * 15 }),
  },
  {
    id: 'castle',
    name: 'Architecte',
    icon: 'up_tower',
    desc: (n) => `Château niveau ${n}`,
    stat: 'castle',
    steps: [10, 25, 50, 90, 140],
    reward: (i) => ({ crystals: 5 + i * 8, gems: 10 + i * 10 }),
  },
  {
    id: 'colonies',
    name: 'Bâtisseur d’empire',
    icon: 'house',
    desc: (n) => `Fonder ${n} colonie${n > 1 ? 's' : ''}`,
    stat: 'colonies',
    steps: [1, 3, 5, 8],
    reward: (i) => ({ gems: 15 + i * 20 }),
  },
  {
    id: 'chests',
    name: 'Curieux de nature',
    icon: 'chest',
    desc: (n) => `Ouvrir ${n} coffre${n > 1 ? 's' : ''}`,
    stat: 'chests',
    steps: [1, 10, 50, 200],
    reward: (i) => ({ crystals: 3 + i * 6 }),
  },
  {
    id: 'merges',
    name: 'Alchimie',
    icon: 'anvil',
    desc: (n) => `Réussir ${n} fusion${n > 1 ? 's' : ''} d’équipements`,
    stat: 'merges',
    steps: [1, 10, 40, 120],
    reward: (i) => ({ gems: 15 + i * 15 }),
  },
  {
    id: 'arrows',
    name: 'Pluie d’acier',
    icon: 'up_arrow',
    desc: (n) => `Tirer ${n} flèches`,
    stat: 'arrows',
    steps: [500, 5000, 50000, 500000],
    reward: (i) => ({ gems: 10 + i * 12 }),
  },
  {
    id: 'stars',
    name: 'Étoiles montantes',
    icon: 'stardust',
    desc: (n) => `Obtenir ${n} étoile${n > 1 ? 's' : ''} de promotion`,
    stat: 'stars',
    steps: [1, 5, 15, 40],
    reward: (i) => ({ stardust: 2 + i * 3 }),
  },
];
