/**
 * Le guide du jeu : un petit site de pages reliées entre elles. Ce dossier n'en contient que le contenu, sans aucun affichage ;
 * `ui/menus/guide.ts` le met en page. Aucune page ne recopie un nombre : elle le lit là où le combat et les menus le lisent,
 * et `npm test` recalcule ceux qui comptent.
 *
 * Dans tout texte, `[[hero:aldric]]` devient un lien qui porte le nom de la page, `[[degats|le calcul]]` un lien sur d'autres mots,
 * `[[traits#fly|volent]]` un lien vers un titre de la page, et `**texte**` ressort.
 */

/** Vignette : icône, visage, ou compétence, avec ou sans cadre de rareté. */
export interface Pic {
  atlas?: 'icons' | 'faces' | 'skills';
  frame: string;
  /** rareté du cadre ; absente, l'image se pose sans cadre */
  slot?: string;
}
/** Intitulé, valeur, puis couleur de la valeur. L'intitulé et la valeur acceptent les liens. */
export type Row = [label: string, value: string, color?: string];
export interface Card {
  to: string;
  /** ligne sous le nom de la page */
  note?: string;
}
/** Réglage d'un simulateur : un nombre, ou un choix parmi des noms. */
export type Param =
  | { label: string; min: number; max: number; value: number; steps?: number[]; show?: (v: number) => string }
  | { label: string; options: string[]; value: number };

export type Block =
  | { k: 'p'; t: string }
  | { k: 'h'; t: string; id?: string; icon?: string }
  | { k: 'ul'; l: string[]; n?: boolean }
  | { k: 'kv'; l: Row[]; name?: string }
  | { k: 'table'; head: string[]; rows: string[][]; w?: number[] }
  | { k: 'cards'; l: Card[] }
  /** encadré ; `go` y ajoute un bouton vers un menu du jeu */
  | { k: 'tip'; t: string; icon?: string; go?: { menu: string; t: string; o?: unknown } }
  /** état de la partie en cours */
  | { k: 'you'; l: Row[] }
  | { k: 'steps'; l: { t: string; done: boolean }[] }
  /** illustration d'un héros et ses chiffres */
  | { k: 'art'; hero: string; l: Row[] }
  /** personnage animé, et ses gestes */
  | { k: 'stage'; unit: string; env: string; size?: number; l?: Row[] }
  | { k: 'pic'; env: string; build?: string; t?: string }
  | { k: 'calc'; params: Param[]; f: (v: number[]) => Block[] }
  | { k: 'go'; menu: string; o?: unknown; t: string }
  /** les six apparences du château, côte à côte */
  | { k: 'looks' }
  /** liste serrée de pages */
  | { k: 'links'; l: string[] }
  /** « Le saviez-vous ? » */
  | { k: 'daily' }
  | { k: 'cover' }
  | { k: 'find' };

export interface Page {
  id: string;
  name: string;
  pic: Pic;
  /** une phrase sous le titre, reprise dans les listes et la recherche */
  sub?: string;
  /** autres mots sous lesquels on peut chercher la page */
  words?: string;
  /** groupe dans le sommaire de sa partie */
  group?: string;
  /** page fermée au joueur pour l'instant : celle d'un ennemi jamais croisé. Ni liste, ni recherche, ni lien n'y mènent */
  hidden?: () => boolean;
  /** titre de la page absent pour l'instant : particularité ou attaque que n'a aucun ennemi croisé */
  secret?: (at: string) => boolean;
  blocks: () => Block[];
}
export interface Section {
  id: string;
  name: string;
  icon: string;
  intro: string;
  pages: Page[];
}

// ------------------------------------------------------------------ écriture courte
export const p = (t: string): Block => ({ k: 'p', t });
export const h = (t: string, id?: string, icon?: string): Block => ({ k: 'h', t, id, icon });
export const ul = (...l: string[]): Block => ({ k: 'ul', l });
export const ol = (...l: string[]): Block => ({ k: 'ul', l, n: true });
export const kv = (l: Row[], name?: string): Block => ({ k: 'kv', l, name });
export const you = (...l: Row[]): Block => ({ k: 'you', l });
export const table = (head: string[], rows: string[][], w?: number[]): Block => ({ k: 'table', head, rows, w });
export const cards = (...l: (Card | string)[]): Block => ({
  k: 'cards',
  l: l.map((c) => (typeof c === 'string' ? { to: c } : c)),
});
export const note = (t: string, icon?: string): Block => ({ k: 'tip', t, icon });
export const calc = (params: Param[], f: (v: number[]) => Block[]): Block => ({ k: 'calc', params, f });
export const go = (menu: string, t: string, o?: unknown): Block => ({ k: 'go', menu, t, o });
export const ic = (frame: string): Pic => ({ frame });
/** Bloc présent seulement si la condition est vraie. */
export const when = (c: unknown, ...b: Block[]): Block[] => (c ? b : []);
