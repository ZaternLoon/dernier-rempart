import { geo } from '../config/balance';
import type { Cost } from './types';
import { num, pct } from '../utils/format';

export interface UpgradeDef {
  id: string;
  group: 'chateau' | 'archers' | 'defenses' | 'armee';
  name: string;
  icon: string;
  max: number;
  cost: (lvl: number) => Cost;
  text: (lvl: number) => string;
  unlock?: number;
  note: string;
}

import { archerDmg, archerRate, castleHp } from '../config/balance';
const g = (a: number, k: number, r: number) => {
  const f = geo(a, k, r);
  return (l: number): Cost => ({ gold: f(l) });
};

/** `lvl` = niveau actuel. Les niveaux du château et des dégâts d'archers commencent à 1. */
export const UPGRADES: UpgradeDef[] = [
  {
    id: 'castle',
    group: 'chateau',
    name: 'Château',
    icon: 'up_tower',
    max: 999,
    cost: g(46, 0.3, 1.06),
    text: (l) => `${num(castleHp(l))} points de vie`,
    note: 'Nouvelle apparence aux niveaux 5, 14, 28, 48 et 75.',
  },
  {
    id: 'regen',
    group: 'chateau',
    name: 'Maçons',
    icon: 'up_wall',
    max: 60,
    cost: g(180, 0.6, 1.13),
    text: (l) => `${pct(l * 0.0008, 2)} de vie réparée par seconde`,
    note: 'Réparent le mur en plein combat.',
  },
  {
    id: 'mana',
    group: 'chateau',
    name: 'Puits de mana',
    icon: 'up_manaflask',
    max: 80,
    cost: g(120, 0.5, 1.11),
    text: (l) => `${100 + l * 6} points de mana`,
    note: 'Réserve commune à toutes les compétences.',
  },
  {
    id: 'manaRegen',
    group: 'chateau',
    name: 'Source vive',
    icon: 'up_regen',
    max: 60,
    cost: g(150, 0.5, 1.12),
    text: (l) => `${(5 + l * 0.35).toFixed(1).replace('.', ',')} mana par seconde`,
    note: 'Le mana revient plus vite.',
  },
  {
    id: 'arrow',
    group: 'archers',
    name: 'Pointes acérées',
    icon: 'up_arrow',
    max: 999,
    cost: g(30, 0.28, 1.058),
    text: (l) => `${num(archerDmg(l))} dégâts par flèche`,
    note: 'Aux niveaux 20, 50 et 100, les flèches changent d’aspect.',
  },
  {
    id: 'rate',
    group: 'archers',
    name: 'Cadence de tir',
    icon: 'up_rate',
    max: 50,
    cost: g(70, 0.5, 1.125),
    text: (l) => `${archerRate(l).toFixed(2).replace('.', ',')} tir par seconde`,
    note: 'Plus de flèches dans le ciel.',
  },
  {
    id: 'archers',
    group: 'archers',
    name: 'Recrutement',
    icon: 'up_archer',
    max: 8,
    cost: (l) => ({ gold: [140, 700, 4200, 26000, 160000, 900000, 6e6, 4e7][l] ?? 9e99 }),
    text: (l) => `${2 + l} archers sur les remparts`,
    note: 'Un château plus grand accueille plus d’archers.',
  },
  {
    id: 'multishot',
    group: 'archers',
    name: 'Double corde',
    icon: 'cls_archer',
    max: 20,
    unlock: 15,
    cost: g(1200, 0.9, 1.34),
    text: (l) => `${pct(l * 0.03)} de chances de tirer deux flèches`,
    note: 'Une flèche de plus, sans supplément de salaire.',
  },
  {
    id: 'ballista',
    group: 'defenses',
    name: 'Baliste',
    icon: 'up_ballista',
    max: 200,
    unlock: 5,
    cost: g(260, 0.5, 1.072),
    text: (l) => (l ? `${num(26 * (1 + 0.24 * (l - 1)) * Math.pow(1.03, l - 1))} dégâts perforants` : 'À construire'),
    note: 'Traverse plusieurs ennemis en ligne.',
  },
  {
    id: 'cannon',
    group: 'defenses',
    name: 'Canon',
    icon: 'up_cannon',
    max: 200,
    unlock: 12,
    cost: g(900, 0.5, 1.074),
    text: (l) => (l ? `${num(44 * (1 + 0.24 * (l - 1)) * Math.pow(1.03, l - 1))} dégâts de zone` : 'À construire'),
    note: 'Lent, bruyant, convaincant.',
  },
  {
    id: 'bombs',
    group: 'defenses',
    name: 'Mines enfouies',
    icon: 'up_bomb',
    max: 60,
    unlock: 20,
    cost: g(2400, 0.6, 1.14),
    text: (l) =>
      l
        ? `${Math.min(6, 1 + Math.floor(l / 8))} mines par vague, ${num(160 * (1 + 0.3 * (l - 1)) * Math.pow(1.05, l - 1))} dégâts`
        : 'À enterrer',
    note: 'Posées avant chaque bataille.',
  },
  {
    id: 'heroDmg',
    group: 'armee',
    name: 'Maîtrise des armes',
    icon: 'up_hero',
    max: 150,
    cost: g(200, 0.45, 1.088),
    text: (l) => `+${pct(l * 0.04)} de dégâts des héros`,
    note: 'Profite à tous les héros.',
  },
  {
    id: 'heroHp',
    group: 'armee',
    name: 'Forge d’armures',
    icon: 'up_plate',
    max: 150,
    cost: g(160, 0.45, 1.086),
    text: (l) => `+${pct(l * 0.05)} de vie des héros`,
    note: 'Pour ceux qui combattent au pied du mur.',
  },
  {
    id: 'crit',
    group: 'armee',
    name: 'Œil du faucon',
    icon: 'up_crit',
    max: 40,
    cost: g(400, 0.8, 1.16),
    text: (l) => `${pct(0.05 + l * 0.006, 1)} de chances de critique`,
    note: 'Un critique inflige au moins le double.',
  },
  {
    id: 'gold',
    group: 'armee',
    name: 'Trésorerie',
    icon: 'up_sack',
    max: 100,
    cost: g(300, 0.6, 1.105),
    text: (l) => `+${pct(l * 0.03)} d’or gagné`,
    note: 'Chaque pièce compte, surtout les autres.',
  },
];
/** Aspects successifs du château, aux niveaux `TIER_LEVELS`. */
export const TIER_NAMES = [
  'Fortin de pierre',
  'Donjon de pierre',
  'Château fort',
  'Citadelle royale',
  'Forteresse des arcanes',
  'Bastion céleste',
];
export const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<string, UpgradeDef>;

export interface TalentDef {
  id: string;
  name: string;
  icon: string;
  max: number;
  text: (l: number) => string;
  branch: 'guerre' | 'magie' | 'royaume';
  need: number;
}
/** Talents : 1 point toutes les 2 vagues inédites. `need` = points déjà dépensés dans la branche. */
export const TALENTS: TalentDef[] = [
  {
    id: 't_archer',
    name: 'Tir groupé',
    icon: 'up_rate',
    max: 10,
    branch: 'guerre',
    need: 0,
    text: (l) => `+${pct(l * 0.06)} de dégâts des archers`,
  },
  {
    id: 't_melee',
    name: 'Mêlée furieuse',
    icon: 'cls_guerrier',
    max: 10,
    branch: 'guerre',
    need: 0,
    text: (l) => `+${pct(l * 0.07)} de dégâts de mêlée`,
  },
  {
    id: 't_critdmg',
    name: 'Point faible',
    icon: 'up_crit',
    max: 10,
    branch: 'guerre',
    need: 6,
    text: (l) => `+${pct(l * 0.1)} de dégâts critiques`,
  },
  {
    id: 't_boss',
    name: 'Tueur de géants',
    icon: 'boss',
    max: 10,
    branch: 'guerre',
    need: 14,
    text: (l) => `+${pct(l * 0.06)} de dégâts contre les boss`,
  },
  {
    id: 't_skill',
    name: 'Arcanes majeurs',
    icon: 'book',
    max: 10,
    branch: 'magie',
    need: 0,
    text: (l) => `+${pct(l * 0.07)} de dégâts des compétences`,
  },
  {
    id: 't_mana',
    name: 'Esprit clair',
    icon: 'mana',
    max: 10,
    branch: 'magie',
    need: 0,
    text: (l) => `+${pct(l * 0.05)} de mana récupéré`,
  },
  {
    id: 't_cd',
    name: 'Incantation vive',
    icon: 'hourglass',
    max: 8,
    branch: 'magie',
    need: 6,
    text: (l) => `−${pct(l * 0.03)} de temps de recharge`,
  },
  {
    id: 't_summon',
    name: 'Pacte ancien',
    icon: 'cls_invocateur',
    max: 10,
    branch: 'magie',
    need: 14,
    text: (l) => `+${pct(l * 0.1)} de puissance des invocations`,
  },
  {
    id: 't_gold',
    name: 'Collecteur royal',
    icon: 'gold',
    max: 10,
    branch: 'royaume',
    need: 0,
    text: (l) => `+${pct(l * 0.05)} d’or gagné`,
  },
  {
    id: 't_wall',
    name: 'Fondations',
    icon: 'up_wall',
    max: 10,
    branch: 'royaume',
    need: 0,
    text: (l) => `+${pct(l * 0.06)} de vie du château`,
  },
  {
    id: 't_colony',
    name: 'Administration',
    icon: 'house',
    max: 10,
    branch: 'royaume',
    need: 6,
    text: (l) => `+${pct(l * 0.08)} de production des colonies`,
  },
  {
    id: 't_loot',
    name: 'Œil du pilleur',
    icon: 'chest',
    max: 10,
    branch: 'royaume',
    need: 14,
    text: (l) => `+${pct(l * 0.06)} de chances de butin rare`,
  },
];
