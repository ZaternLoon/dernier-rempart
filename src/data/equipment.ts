import type { HeroClass, Rarity } from './types';
import { RARITY_MULT, geo } from '../config/balance';
import type { Cost } from './types';

export type EquipSlot = 'arme' | 'armure' | 'relique';
export interface EquipBase {
  id: string;
  name: string;
  icon: string;
  slot: EquipSlot;
  stat: EquipStat;
  value: number;
  sub?: EquipStat;
  subValue?: number;
  min: Rarity;
  cls?: HeroClass[];
}
export type EquipStat = 'dmg' | 'hp' | 'rate' | 'crit' | 'critDmg' | 'skill' | 'cd' | 'boss' | 'gold';
export const STAT_NAME: Record<EquipStat, string> = {
  dmg: 'dégâts',
  hp: 'vie',
  rate: 'cadence',
  crit: 'chances de critique',
  critDmg: 'dégâts critiques',
  skill: 'puissance de compétence',
  cd: 'recharge',
  boss: 'dégâts contre les boss',
  gold: 'or en bataille',
};
export const RARITIES: Rarity[] = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];
const W = (
  id: string,
  name: string,
  stat: EquipStat,
  value: number,
  min: Rarity = 'commun',
  sub?: EquipStat,
  subValue?: number,
): EquipBase => ({ id, name, icon: id, slot: 'arme', stat, value, min, sub, subValue });
const A = (
  id: string,
  name: string,
  stat: EquipStat,
  value: number,
  min: Rarity = 'commun',
  sub?: EquipStat,
  subValue?: number,
): EquipBase => ({ id, name, icon: id, slot: 'armure', stat, value, min, sub, subValue });
const R = (
  id: string,
  name: string,
  stat: EquipStat,
  value: number,
  min: Rarity = 'commun',
  sub?: EquipStat,
  subValue?: number,
): EquipBase => ({ id, name, icon: id, slot: 'relique', stat, value, min, sub, subValue });

export const EQUIPMENT: EquipBase[] = [
  W('w_epee', 'Épée de garde', 'dmg', 0.2),
  W('w_hache', 'Hache de bûcheron', 'dmg', 0.24),
  W('w_arc', 'Arc de chasse', 'rate', 0.12),
  W('w_baton', 'Bâton noueux', 'skill', 0.2),
  W('w_dague', 'Dague courbe', 'crit', 0.05),
  W('w_marteau', 'Marteau runique', 'dmg', 0.22, 'rare', 'boss', 0.1),
  W('w_lance', 'Lance de veille', 'dmg', 0.2, 'commun'),
  W('w_katana', 'Lame du couchant', 'crit', 0.06, 'rare', 'critDmg', 0.2),
  W('w_masse', 'Masse d’armes', 'dmg', 0.23),
  W('w_arbalete', 'Arbalète lourde', 'dmg', 0.22, 'rare', 'boss', 0.08),
  W('w_givre', 'Sceptre de givre', 'skill', 0.24, 'rare', 'dmg', 0.1),
  W('w_foudre', 'Bâton d’orage', 'rate', 0.13, 'rare', 'skill', 0.14),
  W('w_faux', 'Faux du trépas', 'dmg', 0.28, 'epique', 'crit', 0.04),
  W('w_arcfeu', 'Arc de braise', 'rate', 0.15, 'epique', 'dmg', 0.14),
  W('w_royale', 'Lame du Roi', 'dmg', 0.32, 'legendaire', 'critDmg', 0.25),
  W('w_dragon', 'Hache draconique', 'dmg', 0.34, 'legendaire', 'boss', 0.16),
  W('w_fleau', 'Fléau d’armes', 'dmg', 0.25),
  W('w_cimeterre', 'Cimeterre du désert', 'rate', 0.11),
  W('w_serpe', 'Serpe du druide', 'skill', 0.18),
  W('w_javelots', 'Javelots de chasse', 'dmg', 0.18, 'commun', 'rate', 0.05),
  W('w_trident', 'Trident des abysses', 'dmg', 0.24, 'rare', 'skill', 0.1),
  W('w_fouet', 'Fouet du dompteur', 'rate', 0.14, 'rare', 'crit', 0.02),
  W('w_lanterne', 'Lanterne des morts', 'skill', 0.26, 'epique', 'boss', 0.1),
  W('w_ancre', 'Ancre du capitaine', 'dmg', 0.3, 'epique', 'hp', 0.16),
  W('w_eventail', 'Éventail d’acier', 'crit', 0.06, 'epique', 'rate', 0.08),
  W('w_aiguille', 'Aiguille d’horloge', 'cd', 0.09, 'legendaire', 'skill', 0.16),
  W('w_vide', 'Lame du vide', 'dmg', 0.34, 'mythique', 'crit', 0.05),
  A('a_tunique', 'Tunique de voyage', 'hp', 0.2),
  A('a_cuir', 'Cuirasse de cuir', 'hp', 0.24),
  A('a_fer', 'Plastron de fer', 'hp', 0.28),
  A('a_acier', 'Harnois d’acier', 'hp', 0.32, 'rare', 'dmg', 0.08),
  A('a_robe', 'Robe d’érudit', 'skill', 0.16, 'commun'),
  A('a_fourrure', 'Manteau de fourrure', 'hp', 0.26, 'commun'),
  A('a_noire', 'Armure d’ombre', 'hp', 0.3, 'epique', 'crit', 0.04),
  A('a_or', 'Armure solaire', 'hp', 0.36, 'legendaire', 'skill', 0.18),
  A('a_dragon', 'Écailles de dragon', 'hp', 0.38, 'legendaire', 'dmg', 0.16),
  A('a_casque', 'Chapel de fer', 'hp', 0.18),
  A('a_heaume', 'Grand heaume', 'hp', 0.26, 'rare', 'boss', 0.08),
  A('a_viking', 'Casque cornu', 'dmg', 0.14, 'rare', 'hp', 0.14),
  A('a_bouclier', 'Rondache', 'hp', 0.24),
  A('a_pavois', 'Pavois royal', 'hp', 0.34, 'epique', 'cd', 0.05),
  A('a_gants', 'Gantelets', 'rate', 0.09, 'commun'),
  A('a_bottes', 'Bottes de sept lieues', 'rate', 0.1, 'rare'),
  A('a_mailles', 'Cotte de mailles', 'hp', 0.25),
  A('a_cape', 'Cape de voyageur', 'rate', 0.09),
  A('a_ceinture', 'Ceinture de lutteur', 'dmg', 0.12),
  A('a_tablier', 'Tablier de forgeron', 'hp', 0.22, 'commun', 'dmg', 0.05),
  A('a_kimono', 'Kimono de soie', 'crit', 0.05, 'rare'),
  A('a_casqueaile', 'Casque ailé', 'rate', 0.11, 'rare', 'hp', 0.12),
  A('a_epaulieres', 'Épaulières à pointes', 'hp', 0.28, 'rare', 'critDmg', 0.12),
  A('a_masque', 'Masque de démon', 'skill', 0.2, 'epique', 'hp', 0.16),
  A('a_givre', 'Bouclier de givre', 'hp', 0.34, 'epique', 'skill', 0.12),
  A('a_diademe', 'Diadème de lune', 'skill', 0.24, 'legendaire', 'cd', 0.05),
  A('a_constellation', 'Armure des astres', 'skill', 0.26, 'mythique', 'hp', 0.3),
  R('r_anneau', 'Anneau de rubis', 'dmg', 0.14),
  R('r_anneau2', 'Anneau de saphir', 'skill', 0.16),
  R('r_anneau3', 'Anneau d’émeraude', 'gold', 0.05),
  R('r_anneau4', 'Anneau des ombres', 'crit', 0.05, 'rare'),
  R('r_amulette', 'Amulette du brasier', 'dmg', 0.17, 'rare'),
  R('r_lune', 'Pendentif lunaire', 'cd', 0.07, 'rare'),
  R('r_croc', 'Collier de crocs', 'critDmg', 0.28, 'rare'),
  R('r_croix', 'Croix du gardien', 'hp', 0.22),
  R('r_orbe', 'Orbe de vision', 'skill', 0.24, 'epique', 'cd', 0.04),
  R('r_cor', 'Cor de guerre', 'rate', 0.11, 'rare'),
  R('r_livre', 'Grimoire d’orage', 'skill', 0.22, 'epique', 'crit', 0.03),
  R('r_potion', 'Élixir de rage', 'rate', 0.1),
  R('r_couronne', 'Couronne oubliée', 'gold', 0.1, 'legendaire', 'dmg', 0.16),
  R('r_plume', 'Plume de phénix', 'cd', 0.1, 'legendaire', 'hp', 0.25),
  R('r_coeur', 'Cœur de titan', 'hp', 0.34, 'epique', 'boss', 0.12),
  R('r_etoile', 'Éclat d’étoile', 'dmg', 0.26, 'mythique', 'skill', 0.26),
  R('r_trefle', 'Trèfle porte-bonheur', 'gold', 0.05, 'commun', 'crit', 0.02),
  R('r_clochette', 'Clochette de veille', 'skill', 0.17),
  R('r_scarabee', 'Scarabée doré', 'hp', 0.2, 'commun', 'gold', 0.03),
  R('r_boussole', 'Boussole du corsaire', 'boss', 0.1, 'rare'),
  R('r_des', 'Dés du joueur', 'critDmg', 0.24, 'rare', 'crit', 0.02),
  R('r_sablier', 'Sablier du temps', 'cd', 0.08, 'epique', 'rate', 0.06),
  R('r_masque', 'Masque de carnaval', 'crit', 0.06, 'epique', 'critDmg', 0.18),
  R('r_coeurglace', 'Cœur de glace', 'skill', 0.25, 'epique', 'hp', 0.14),
  R('r_oeuf', 'Œuf de dragon', 'boss', 0.16, 'legendaire', 'dmg', 0.14),
  R('r_larme', 'Larme de sirène', 'skill', 0.26, 'legendaire', 'cd', 0.05),
  R('r_soleil', 'Éclat de soleil', 'dmg', 0.28, 'mythique', 'boss', 0.16),
];
export const EQUIP = Object.fromEntries(EQUIPMENT.map((e) => [e.id, e])) as Record<string, EquipBase>;
const SQ: Record<Rarity, number> = { commun: 1, rare: 1.45, epique: 2.1, legendaire: 3, mythique: 4.3 };
export const equipValue = (base: number, rarity: Rarity, lvl: number, stat: EquipStat) =>
  base *
  (stat === 'crit' || stat === 'cd' ? 1 + (SQ[rarity] - 1) * 0.45 : SQ[rarity]) *
  (1 + 0.1 * (lvl - 1) * (stat === 'cd' || stat === 'crit' ? 0.3 : 1));
const f = geo(120, 0.5, 1.16);
export const equipCost = (rarity: Rarity, lvl: number): Cost => ({
  gold: Math.round(f(lvl) * Math.pow(RARITY_MULT[rarity], 1.8)),
});
export const EQUIP_MAX = 30;
