import { BOSSES, ENEMIES } from '../data/enemies';
import type { BossDef, EnemyDef } from '../data/types';
import { S } from './save';

/**
 * Ce que le joueur connaît des ennemis. Un ennemi, boss compris, se découvre en bataille : avant cela, le bestiaire, le camp,
 * les infobulles et le guide taisent son nom, son visage et ses chiffres. Tous passent par ici.
 */
export const FOES: readonly (EnemyDef | BossDef)[] = [...ENEMIES, ...BOSSES];
export const met = (id: string) => S().seen.includes(id);
/** Inscrit un ennemi au bestiaire, dès qu'il entre en bataille. */
export function meet(id: string) {
  if (!met(id)) S().seen.push(id);
}
export const known = <T extends { id: string }>(l: readonly T[]) => l.filter((e) => met(e.id));
/** « Gobelin, Loup et 3 inconnus » : les noms des ennemis croisés, puis le nombre des autres. Vide si la liste l'est. */
export function listFoes(l: readonly { id: string; name: string }[], name = (e: { id: string; name: string }) => e.name) {
  const k = known(l).map(name).join(', '),
    x = l.length - known(l).length,
    rest = x ? `${x} inconnu${x > 1 ? 's' : ''}` : '';
  return k && rest ? `${k} et ${rest}` : k || rest;
}
