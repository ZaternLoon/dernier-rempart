/** Sommaire du guide, adresses des pages, liens et recherche. */
import { S } from '../systems/save';
import { BATTLE } from './pages/battle';
import { CASTLE } from './pages/castle';
import { BOSS_PAGES, FOES, WAVES } from './pages/foes';
import { CLASS_PAGES, ELEMENT_PAGES, HEROES_PAGES, SPELL_PAGES } from './pages/heroes';
import { HELP, PROGRESS } from './pages/help';
import { COLONY_PAGES, GEAR, RESOURCE_PAGES, TALENT_PAGES } from './pages/kingdom';
import { CONTROLS, START, milestones } from './pages/start';
import { Block, Card, Page, Section, cards, h, note, p } from './types';

export type { Block, Page, Section } from './types';

const SEC: Section[] = [
  {
    id: 'debut',
    name: 'Premiers pas',
    icon: 'horn',
    intro: 'Tout ce qu’il faut pour bien commencer, dans l’ordre.',
    pages: START,
  },
  {
    id: 'commandes',
    name: 'Commandes et réglages',
    icon: 'gear',
    intro: 'Jouer au doigt, à la souris ou au clavier, régler le jeu et garder sa partie.',
    pages: CONTROLS,
  },
  {
    id: 'bataille',
    name: 'La bataille',
    icon: 'arms',
    intro: 'Les règles du combat, telles que le jeu les applique.',
    pages: BATTLE,
  },
  {
    id: 'chateau',
    name: 'Château et améliorations',
    icon: 'up_tower',
    intro: 'Vos murs, vos archers, vos machines : tout ce qui s’achète avec de l’or.',
    pages: CASTLE,
  },
  {
    id: 'heros',
    name: 'Les héros',
    icon: 'helmet',
    intro: 'Soixante-six héros, d’Aldric à Umbriel.',
    pages: HEROES_PAGES,
  },
  {
    id: 'classes',
    name: 'Classes et synergies',
    icon: 'cls_guerrier',
    intro: 'Dix classes, et le bonus que donnent deux héros de la même.',
    pages: CLASS_PAGES,
  },
  {
    id: 'sorts',
    name: 'Sorts et passifs',
    icon: 'book',
    intro: 'Ce que chaque héros sait faire, avec ses vrais chiffres.',
    pages: SPELL_PAGES,
  },
  {
    id: 'elements',
    name: 'Éléments et raretés',
    icon: 'r_orbe',
    intro: 'Qui est faible à quoi, et ce que valent les couleurs.',
    pages: ELEMENT_PAGES,
  },
  {
    id: 'bestiaire',
    name: 'Le bestiaire',
    icon: 'boss',
    intro: 'Cinquante-deux ennemis, leurs forces et leurs faiblesses.',
    pages: FOES,
  },
  {
    id: 'boss',
    name: 'Les boss',
    icon: 'cls_necromancien',
    intro: 'Sept titans, leurs attaques, et comment les faire tomber.',
    pages: BOSS_PAGES,
  },
  {
    id: 'vagues',
    name: 'Vagues et territoires',
    icon: 'wave',
    intro: 'Ce qui vous attend, et ce que vous y gagnerez.',
    pages: WAVES,
  },
  {
    id: 'equipement',
    name: 'Équipement',
    icon: 'w_epee',
    intro: 'Quatre-vingt-un objets à trouver, à forger et à fusionner.',
    pages: GEAR,
  },
  {
    id: 'talents',
    name: 'Talents',
    icon: 'xp',
    intro: 'Douze talents en trois branches, à répartir et à redistribuer gratuitement.',
    pages: TALENT_PAGES,
  },
  {
    id: 'colonies',
    name: 'Colonies',
    icon: 'house',
    intro: 'Huit colonies : cinq produisent, même jeu fermé, et trois renforcent votre armée.',
    pages: COLONY_PAGES,
  },
  {
    id: 'ressources',
    name: 'Ressources',
    icon: 'chest',
    intro: 'D’où viennent vos richesses, et où les dépenser.',
    pages: RESOURCE_PAGES,
  },
  {
    id: 'succes',
    name: 'Succès et statistiques',
    icon: 'trophy',
    intro: 'Vos exploits, et ce que disent les compteurs.',
    pages: PROGRESS,
  },
  {
    id: 'aide',
    name: 'Aide et conseils',
    icon: 'up_tome',
    intro: 'Des réponses, des conseils pour votre partie, et tout le vocabulaire.',
    pages: HELP,
  },
];

/** Ce qu'il faut faire pour ouvrir `x` pages encore fermées. */
const closed = (x: number, none = false) =>
  none
    ? 'Vous n’en avez encore croisé aucun. Leur page s’ouvre dès que vous les croisez en bataille.'
    : x > 1
      ? `${x} sont encore inconnus. Leur page s’ouvre dès que vous les croisez en bataille.`
      : 'Un seul est encore inconnu. Sa page s’ouvre dès que vous le croisez en bataille.';
/** Page d'entrée d'une partie : ses pages, par groupes. */
const landing = (s: Section): Page => ({
  id: 'sec:' + s.id,
  name: s.name,
  pic: { frame: s.icon },
  sub: s.intro,
  blocks: () => {
    const out: Block[] = [];
    let g: string | undefined = '',
      run: Card[] = [];
    let shut = 0;
    const end = () => {
      if (run.length) out.push(cards(...run));
      if (shut) out.push(note(closed(shut, !run.length), 'lock'));
      run = [];
      shut = 0;
    };
    for (const q of s.pages) {
      if ((q.group ?? '') !== g) {
        end();
        g = q.group ?? '';
        if (g) out.push(h(g));
      }
      if (q.hidden?.()) shut++;
      else run.push({ to: q.id, note: q.sub });
    }
    end();
    return out;
  },
});

/** Accueil : la couverture, la recherche, ce qu'il y a à faire, puis le sommaire. */
const HOME: Page = {
  id: 'accueil',
  name: 'Le guide du Rempart',
  pic: { frame: 'map' },
  blocks: () => {
    const l = milestones(),
      next = l.find((q) => !q.done);
    return [
      { k: 'cover' },
      { k: 'find' },
      ...(next
        ? [h('Votre prochaine étape', undefined, 'trophy'), note(`${next.t}. [[parcours|Voir tout le parcours]]`, 'map')]
        : []),
      h('Par où commencer', undefined, 'map'),
      cards(
        ...(S().best < 10
          ? ['but', 'premieres-vagues', 'conseiller', 'sorts-lancer']
          : ['conseiller', 'explorateur', 'comparer', 'parcours']
        ).map((id) => ({
          to: id,
          note: page(id)?.sub,
        })),
      ),
      h('Toutes les parties', undefined, 'book'),
      cards(...SEC.map((s) => ({ to: 'sec:' + s.id, note: s.intro }))),
      { k: 'daily' },
      p(
        `Ce guide compte ${open().length} pages${PAGES.length > open().length ? `, et ${PAGES.length - open().length} de plus s’ouvriront quand vous croiserez de nouveaux ennemis` : ''}. Ses nombres sont calculés par le jeu lui-même : ce qui est écrit ici est ce qui se passe en bataille.`,
      ),
    ];
  },
};
const KIND: Record<string, string> = {
  hero: 'héros',
  elem: 'élément',
  cls: 'classe',
  foe: 'ennemi',
  item: 'objet',
  up: 'amélioration',
  tal: 'talent',
};
const ALPHA: Page = {
  id: 'index',
  name: 'L’index, de A à Z',
  pic: { frame: 'up_tome' },
  sub: 'Toutes les pages, par ordre alphabétique.',
  words: 'liste alphabétique toutes les pages sommaire',
  blocks: () => {
    const out: Block[] = [],
      l = open().filter((q) => q.id !== 'accueil').sort((a, b) => plain(a.name).localeCompare(plain(b.name)));
    let c = '',
      run: string[] = [];
    const end = () => {
      if (run.length) out.push(h(c), { k: 'links', l: run });
      run = [];
    };
    for (const q of l) {
      const a = plain(q.name).charAt(0).toUpperCase(),
        k = /[A-Z]/.test(a) ? a : '0 à 9';
      if (k !== c) {
        end();
        c = k;
      }
      // deux pages de même nom, comme le héros et l'élément Ombre : on précise laquelle
      const twin = l.some((o) => o !== q && o.name === q.name);
      run.push(twin ? `${q.id}|${q.name} (${KIND[q.id.split(':')[0]] ?? sectionOf(q.id)?.name.toLowerCase()})` : q.id);
    }
    end();
    const x = PAGES.length - open().length;
    return x ? [note(`Parmi les ennemis et les boss, ${closed(x).replace(/^Un seul/, 'un seul')}`, 'lock'), ...out] : out;
  },
};
SEC.at(-1)!.pages.push(ALPHA);

export const SECTIONS: readonly Section[] = SEC;
const MAP = new Map<string, { page: Page; section?: Section }>();
MAP.set(HOME.id, { page: HOME });
for (const s of SEC) {
  MAP.set('sec:' + s.id, { page: landing(s), section: s });
  for (const q of s.pages) MAP.set(q.id, { page: q, section: s });
}
/** Toutes les pages, même celles que le joueur ne peut pas encore lire. */
export const PAGES: readonly Page[] = [...MAP.values()].map((q) => q.page);
/** Pages que le joueur peut lire. */
export const open = () => PAGES.filter((q) => !q.hidden?.());
/** Page à afficher. Celle d'un ennemi jamais croisé ne dit que cela, comme au bestiaire. */
export function page(id: string): Page | undefined {
  const q = MAP.get(id)?.page;
  return q?.hidden?.()
    ? {
        id,
        name: 'Inconnu',
        pic: { frame: 'lock' },
        sub: 'Vous ne l’avez pas encore croisé.',
        blocks: () => [note('Cette page s’ouvrira dès que vous aurez croisé cet ennemi en bataille, en même temps que sa fiche au bestiaire.', 'lock')],
      }
    : q;
}
export const sectionOf = (id: string): Section | undefined => MAP.get(id)?.section;
/** Pages voisines dans la même partie. */
export function around(id: string): [Page | undefined, Page | undefined] {
  const s = sectionOf(id);
  if (!s) return [undefined, undefined];
  const l = s.pages.filter((q) => q.id === id || !q.hidden?.()),
    i = l.findIndex((q) => q.id === id);
  return i < 0 ? [undefined, l[0]] : [l[i - 1], l[i + 1]];
}

/** Texte découpé en morceaux : ordinaire, en relief, ou lien. */
export interface Bit {
  t: string;
  to?: string;
  /** titre visé dans la page */
  at?: string;
  bold?: boolean;
}
/** Nom d'une page au milieu d'une phrase : « le [[present]] » se lit « le présent du roi », et non « le Le présent du roi ». */
const SHORT: Record<string, string> = {
  absence: 'absence',
  archers: 'archers',
  armure: 'armure',
  camp: 'camp',
  coffres: 'coffres',
  conseiller: 'conseiller',
  critiques: 'coups critiques',
  defaite: 'défaite',
  elites: 'élites',
  etoiles: 'étoiles',
  explorateur: 'explorateur de vagues',
  faiblesses: 'faiblesses',
  forge: 'forge',
  fusion: 'fusion',
  invocations: 'invocations',
  mana: 'mana',
  parametres: 'paramètres',
  present: 'présent du roi',
  puissance: 'puissance',
  recyclage: 'recyclage',
  succes: 'succès',
  synergies: 'synergies',
  troc: 'comptoir du troqueur',
};
/** Un nom entier après « Voir », deux-points, une virgule, ou au début ; le nom court ailleurs. */
const alone = (before: string) => !before || /(?:voir|[:.,»])\s*$/i.test(before);
export function parse(t: string): Bit[] {
  const out: Bit[] = [];
  let before = '';
  for (const q of t.split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*)/)) {
    if (!q) continue;
    if (q.startsWith('[[')) {
      const [to, name] = q.slice(2, -2).split('|'),
        [id, at] = to.split('#'),
        g = MAP.get(id)?.page,
        t = name ?? (alone(before) ? undefined : SHORT[id]) ?? page(id)?.name ?? id;
      // un lien ne mène jamais à ce que le joueur n'a pas encore découvert : il en reste les mots
      out.push(g?.hidden?.() || (at && g?.secret?.(at)) ? { t } : { t, to: id, at });
    } else if (q.startsWith('**')) for (const b of parse(q.slice(2, -2))) out.push({ ...b, bold: true });
    else out.push({ t: q });
    before += q;
  }
  return out;
}
/** Le même texte, sans ses liens ni ses marques. */
export const bare = (t: string) =>
  parse(t)
    .map((b) => b.t)
    .join('');

// ------------------------------------------------------------------ recherche
/** Sans accents, sans capitales, apostrophes et œ simplifiés : « Éclat d’étoile » se trouve en tapant « eclat d'etoile ». */
export const plain = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9%+ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Tout le texte d'une page, pour la recherche et pour les contrôles. */
export function textOf(l: Block[]): string[] {
  return l.flatMap((b): string[] => {
    switch (b.k) {
      case 'p':
      case 'h':
      case 'tip':
      case 'go':
        return [b.t];
      case 'ul':
        return b.l;
      case 'kv':
        return [...(b.name ? [b.name] : []), ...b.l.flatMap(([a, v]) => [a, v])];
      case 'you':
      case 'art':
        return b.l.flatMap(([a, v]) => [a, v]);
      case 'stage':
        return (b.l ?? []).flatMap(([a, v]) => [a, v]);
      case 'table':
        return [...b.head, ...b.rows.flat()];
      case 'steps':
        return b.l.map((q) => q.t);
      case 'cards':
        return b.l.flatMap((c) => [`[[${c.to}]]`, c.note ?? '']);
      case 'links':
        return b.l.map((q) => `[[${q}]]`);
      case 'calc':
        return [...b.params.map((q) => q.label), ...textOf(b.f(b.params.map((q) => q.value)))];
      default:
        return [];
    }
  });
}
export interface Hit {
  page: Page;
  section?: Section;
  /** titre le plus proche du mot trouvé, s'il n'est ni dans le nom ni dans la présentation de la page */
  at?: { id: string; t: string };
}
interface Entry {
  page: Page;
  section?: Section;
  name: string;
  words: string;
  heads: { id: string; t: string; plain: string }[];
  text: string;
}
let entries: Entry[] | undefined,
  seen = -1;
/** Le texte des pages dépend de la partie, mais pas ses mots : il est relevé à la première recherche, puis à chaque nouvel ennemi croisé. */
const book = () => {
  if (seen !== S().seen.length) entries = undefined;
  seen = S().seen.length;
  return (entries ??= [...MAP.values()]
    .filter((q) => !['accueil', 'index'].includes(q.page.id) && !q.page.id.startsWith('sec:') && !q.page.hidden?.())
    .map(({ page: q, section }) => {
      const b = q.blocks();
      return {
        page: q,
        section,
        name: plain(q.name),
        words: plain(`${q.sub ?? ''} ${q.words ?? ''} ${q.group ?? ''}`),
        heads: b.flatMap((x) => (x.k === 'h' && x.id ? [{ id: x.id, t: x.t, plain: plain(x.t) }] : [])),
        text: plain(textOf(b).map(bare).join(' ')),
      };
    }));
};
/** Nouvelle partie, nouveaux textes. */
export const forget = () => (entries = undefined);

/** Mots vides : ils n'aident à trouver aucune page. */
const EMPTY = new Set(
  'a ai au aux avoir c ca ce ces comment d dans de des dois du elle en est et faire faut il ils j je l la le les leur ma mes mon n ne on ont ou par pas peut peux plus pour pourquoi puis qu quand que quel quelle quelles quels qui quoi s sa se ses si son sont sur un une veut y'.split(
    ' ',
  ),
);
/** Pages qui contiennent tous les mots cherchés, les meilleures d'abord. Un mot peut n'être que commencé ; s'il n'existe nulle part, sa fin est laissée de côté (« brûler » trouve « brûlure »). */
export function search(q: string, max = 24): Hit[] {
  const all = plain(q).split(' ').filter(Boolean),
    w = all.length > 1 ? all.filter((k) => !EMPTY.has(k)) : all;
  const out: Hit[] = [];
  for (let cut = 0; cut < 4 && out.length < 6; cut++)
    for (const h of find(
      w.map((k) => (k.length - cut >= 4 ? k.slice(0, k.length - cut) : k)),
      max,
    ))
      if (!out.some((o) => o.page === h.page)) out.push(h);
  return out.slice(0, max);
}
function find(w: string[], max: number): Hit[] {
  if (!w.length) return [];
  const start = (t: string, k: string) => t.startsWith(k) || t.includes(' ' + k);
  const out: { hit: Hit; v: number }[] = [];
  for (const e of book()) {
    let v = 0,
      at: Hit['at'];
    for (const k of w) {
      const one = k.length < 3; // un mot si court n'a de sens qu'au début d'un autre
      const g = e.heads.find((x) => start(x.plain, k));
      const s =
        e.name === k
          ? 120
          : e.name.startsWith(k)
            ? 80
            : start(e.name, k)
              ? 60
              : start(e.words, k)
                ? 30
                : g
                  ? 24
                  : start(e.text, k)
                    ? 8
                    : !one && e.text.includes(k)
                      ? 3
                      : 0;
      if (!s) {
        v = 0;
        break;
      }
      if (s === 24) at = { id: g!.id, t: g!.t };
      v += s;
    }
    if (!v) continue;
    if (e.name === w.join(' ')) v += 200;
    out.push({ hit: { page: e.page, section: e.section, at }, v: v - e.name.length * 0.05 });
  }
  return out
    .sort((a, b) => b.v - a.v)
    .slice(0, max)
    .map((q) => q.hit);
}
/** Page du guide qui explique chaque menu. */
export const MENU_PAGE: Record<string, string> = {
  heros: 'sec:heros',
  competences: 'talents-regles',
  ameliorations: 'ameliorations',
  equipements: 'equip-regles',
  colonies: 'colonies-regles',
  ressources: 'ressources',
  succes: 'succes',
  statistiques: 'statistiques',
  parametres: 'parametres',
  camp: 'camp',
  bataille: 'ecran-bataille',
};
