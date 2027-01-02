import type Phaser from 'phaser';
import { MELEE_REACH, RULES } from '../config/balance';
import { EQUIP, EQUIP_MAX, EquipStat, STAT_NAME, equipCost, equipValue } from '../data/equipment';
import { ELEMENT, HERO, RARITY } from '../data/heroes';
import { UPGRADE } from '../data/upgrades';
import type { BossDef, Cost, EnemyDef, Resource, Trait } from '../data/types';
import { CHESTS, RES, odds, ownerOf, salvageValue, upgradeMax } from '../systems/economy';
import { ItemState, S } from '../systems/save';
import { FREEZE_BOSS, spellNotes, spellText } from '../systems/spells';
import { HeroStats, army, bonuses, heroStats, squad, up, wearing } from '../systems/stats';
import { dec, full, num, pct } from '../utils/format';

/**
 * Contenu des infobulles : les nombres en entier, et le détail des objets. Leur affichage est dans `components/bubble.ts`.
 * Une zone sensible déclare son contenu avec `tip()` ; il est relu tant que la bulle est ouverte, donc toujours à jour.
 */
export type Line = string | { head: string } | [label: string, value: string, color?: string] | { text: string; color: string };
export interface Tip {
  name: string;
  /** icône de l'atlas `icons`, à gauche du nom */
  icon?: string;
  color?: string;
  /** sous-titre, puis valeur en grand */
  sub?: string;
  big?: string;
  lines?: Line[];
}
type GO = Phaser.GameObjects.GameObject;
export interface TipRef {
  f: () => Tip;
  /** élément près duquel la bulle se pose, s'il est plus grand que la zone sensible */
  at?: GO;
  /** au doigt : l'appui ouvre-t-il la bulle ? Non sur ce qui réagit déjà à l'appui ; la souris, elle, n'a qu'à survoler */
  tap?: () => boolean;
}
const refs = new WeakMap<GO, TipRef>();
export const tipOf = (o?: GO) => o && refs.get(o);
/** Donne une infobulle à un objet, rendu sensible au besoin. */
export function tip<T extends GO>(o: T, f: () => Tip, more: Omit<TipRef, 'f'> = {}): T {
  if (!o.input) o.setInteractive();
  refs.set(o, { f, ...more });
  return o;
}
/** Zone invisible portant une infobulle : à poser avant les boutons qu'elle entoure, pour rester dessous. */
export const tipZone = (s: Phaser.Scene, x: number, y: number, w: number, h: number, f: () => Tip) =>
  tip(s.add.zone(x, y, w, h), f);

/** Ce que compte la puissance affichée au camp et dans les statistiques. */
export const POWER_NOTE = 'Héros en poste, archers, machines, mines et château réunis. Le mana ne compte pas.';

const GOOD = '#a8e88a',
  BAD = '#ff9a8a',
  SOFT = '#c9bcd8',
  BLUE = '#9fdcff';
const keys = (c: Cost) => (Object.keys(c) as Resource[]).filter((k) => (c[k] ?? 0) > 0);
/** Ce que le joueur possède, comme l'affiche le compteur. */
const owned = (k: Resource) => Math.floor(S().res[k] + 0.01);

/** Montant d'une ressource, en grand. */
export const resTip =
  (k: Resource, n: () => number, sign = ''): (() => Tip) =>
  () => ({ name: RES[k].name, icon: RES[k].icon, color: RES[k].css, big: sign + full(() => num(n())) });
/** Prix, et ce qui manque pour le payer ; `say` précède le nom de la ressource quand aucun titre n'annonce le prix. */
export const price = (c: Cost, say = ''): Line[] =>
  keys(c).length
    ? keys(c).flatMap((k): Line[] => {
        const lack = c[k]! - S().res[k];
        return [
          [say ? say + RES[k].name.toLowerCase() : RES[k].name, full(() => num(c[k]!)), RES[k].css],
          ...(lack > 1e-6 ? [['Il vous manque', full(() => num(Math.ceil(lack))), BAD] as Line] : []),
        ];
      })
    : ['Gratuit'];
export const gains = (c: Cost): Line[] => keys(c).map((k) => [RES[k].name, '+' + full(() => num(c[k]!)), RES[k].css]);
/** Bouton d'achat : prix exact, puis ce que le joueur possède. */
export const costTip = (name: string, c: Cost): Tip => ({
  name,
  lines: [
    { head: 'Prix' },
    ...price(c),
    ...(keys(c).length ? [{ head: 'Vous avez' }] : []),
    ...keys(c).map((k): Line => [RES[k].name, full(() => num(owned(k))), RES[k].css]),
  ],
});

/** Coffre : ses chances, objet par objet, talent compris, puis son prix. */
export function chestTip(i: number): Tip {
  const c = CHESTS[i],
    t = costTip(c.name, c.cost);
  return {
    ...t,
    lines: [
      { head: c.n > 1 ? 'Chances, pour chaque objet' : 'Chances' },
      ...odds(c.bonus, c.floor)
        .reverse()
        .filter(([, p]) => p > 0)
        .map(([r, p]): Line => [RARITY[r].name, pct(p, 1), RARITY[r].css]),
      ...t.lines!,
    ],
  };
}

// ------------------------------------------------------------------ bestiaire
/** Nom de chaque trait, et ce qu'il fait en bataille. `boss` n'a pas de nom : le cadre de la fiche le dit déjà. */
export const TRAIT: Record<Exclude<Trait, 'boss'>, { name: string; text: (e: EnemyDef | BossDef) => string }> = {
  armor: { name: 'Armure', text: () => `Les dégâts physiques baissent de ${pct(RULES.armor)}.` },
  fly: {
    name: 'Vol',
    text: (e) =>
      (e.alt ?? 0) > MELEE_REACH
        ? 'Hors de portée des coups des héros au sol. Les mines n’explosent pas sous lui.'
        : 'Les mines n’explosent pas sous lui.',
  },
  split: { name: 'Se divise', text: () => 'Libère deux petites créatures en mourant.' },
  explode: { name: 'Explosif', text: () => 'S’il explose de lui-même, il ne rapporte rien et ne compte pas comme vaincu.' },
  healer: { name: 'Soigneur', text: () => `Rend ${pct(RULES.heal)} de vie à ses voisins et à lui-même toutes les ${RULES.healEvery} s.` },
  shield: { name: 'Protecteur', text: () => `Ses voisins subissent ${pct(1 - RULES.ward)} de dégâts en moins.` },
  ghost: { name: 'Spectral', text: () => `Esquive ${pct(RULES.dodge)} des coups physiques.` },
  web: { name: 'Toiles', text: () => `Ralentit parfois vos héros de ${pct(RULES.web)}.` },
  regen: { name: 'Régénération', text: () => `Regagne ${pct(RULES.regen, 1)} de vie par seconde, sauf s’il brûle.` },
  charge: { name: 'Charge', text: () => `Avance ${pct(RULES.charge)} plus vite tant qu’il est loin de sa cible.` },
  ranged: { name: 'À distance', text: () => 'Attaque de loin.' },
  summoner: { name: 'Invocateur', text: () => 'Appelle des renforts.' },
  fireBreath: { name: 'Souffle de feu', text: () => 'Son souffle blesse vos héros au sol et le château.' },
  enrage: {
    name: 'Rage',
    text: () => `Sous ${pct(RULES.rageAt)} de vie, avance plus vite et frappe plus fort : +${pct(RULES.rage)}.`,
  },
  undying: { name: 'Mort-vivant', text: () => `Se relève une fois, avec ${pct(RULES.rise)} de sa vie.` },
  leech: { name: 'Vol de vie', text: () => `Chacun de ses coups lui rend ${pct(RULES.leech)} de vie.` },
  chill: { name: 'Coups glacés', text: () => `Ralentit le héros touché de ${pct(RULES.chill)}.` },
  manaBurn: { name: 'Brûle-mana', text: () => `Chacun de ses coups vous retire ${RULES.manaBurn} points de mana.` },
  siege: { name: 'Siège', text: () => `Ses dégâts sont multipliés par ${RULES.siege} contre le mur.` },
  drummer: { name: 'Tambour', text: () => `Ses voisins avancent plus vite et frappent plus fort : +${pct(RULES.drum)}.` },
  thorns: { name: 'Épines', text: () => `Rend ${pct(RULES.thorns)} de la force de ses coups à qui le frappe de près.` },
  warding: { name: 'Barrière', text: () => `Arrête un coup entier, puis revient en ${RULES.barrier} s.` },
};
/** Traits d'un ennemi qui portent un nom. */
export const traitsOf = (e: EnemyDef | BossDef) =>
  e.traits.filter((t) => t !== 'boss').map((t) => TRAIT[t as keyof typeof TRAIT]);
/** Fiche d'un ennemi déjà croisé : ce que valent ses forces et ses faiblesses. */
export const foeTip = (e: EnemyDef | BossDef): Tip => ({
  name: e.name,
  lines: [
    ...(e.weak ? [[`Faible : ${ELEMENT[e.weak].name}`, `+${pct(RULES.weak - 1)} de dégâts`, GOOD] as Line] : []),
    ...(e.resist ? [[`Résiste : ${ELEMENT[e.resist].name}`, `−${pct(1 - RULES.resist)} de dégâts`, BAD] as Line] : []),
    ...traitsOf(e).flatMap((t): Line[] => [{ head: t.name }, t.text(e)]),
    ...(e.traits.includes('boss')
      ? [{ head: 'Boss' }, `Rien ne l’étourdit, et un sort de gel ne le retient que ${dec(FREEZE_BOSS, 1)} s.`]
      : []),
  ],
});

/** Amélioration : la carte du menu et l'achat rapide du camp disent la même chose. */
export const upgradeTip =
  (id: string): (() => Tip) =>
  () => {
    const u = UPGRADE[id],
      l = up(id),
      max = l >= upgradeMax(id),
      b = bonuses();
    return {
      name: u.name,
      icon: u.icon,
      sub: 'Niveau ' + full(() => num(l)),
      lines: [
        full(() => u.text(l, b)),
        ...(max
          ? []
          : [
              { head: `Au niveau ${l + 1}` },
              { text: full(() => u.text(l + 1, b)), color: GOOD },
              { head: l ? 'Prix' : 'Prix de la construction' },
              ...price(u.cost(l)),
            ]),
      ],
    };
  };

/** Sort d'un héros : coût, recharge et effet réel. */
export const spellTip = (h: HeroStats, cost?: Cost): Tip => ({
  name: h.def.skill.name,
  color: '#ffd98a',
  sub: `${h.def.name}, niveau ${S().heroes[h.def.id]?.skill ?? 1}`,
  lines: [
    ['Mana', String(h.def.skill.mana), BLUE],
    ['Recharge', `${full(() => dec(h.cd, 1))} s`],
    { text: full(() => spellText(h)), color: BLUE },
    ...full(() => spellNotes(h)),
    ...(cost ? [{ head: `Prix du niveau ${S().heroes[h.def.id].skill + 1}` }, ...price(cost)] : []),
  ],
});

// ------------------------------------------------------------------ objets
/** Ce que fait chaque bonus, en une phrase. */
const EFFECT: Record<EquipStat, string> = {
  dmg: 'Les attaques et les sorts d’attaque du héros frappent plus fort.',
  hp: 'Le héros encaisse plus de coups avant de tomber.',
  rate: 'Le héros attaque plus souvent.',
  crit: 'Ses coups et ses sorts ont plus de chances d’être critiques.',
  critDmg: 'Ses coups critiques font plus mal.',
  skill: 'Son sort est plus puissant.',
  cd: 'Son sort revient plus vite.',
  boss: 'Il blesse davantage les boss.',
  gold: 'Vous gagnez plus d’or tant que le héros est sur le château.',
};
/** « +21 % de cadence », « −7 % de temps de recharge », « +5 % d’or en bataille » */
export const bonusText = (k: EquipStat, v: number) =>
  k === 'cd'
    ? `−${full(() => pct(v, 1))} de temps de recharge`
    : `+${full(() => pct(v, 1))} ${k === 'gold' ? 'd’' : 'de '}${STAT_NAME[k]}`;

/** Chiffres d'un héros que son équipement peut changer : intitulé, valeur, texte ; `down` = plus c'est bas, mieux c'est. */
const COMPARE: [string, (h: HeroStats, gold: number) => number, (v: number) => string, down?: boolean][] = [
  ['Dégâts', (h) => h.dmg, num],
  ['Attaques par seconde', (h) => h.rate, (v) => dec(v, 2)],
  ['Vie', (h) => (h.def.role === 'melee' ? h.hp : 0), num], // un tireur reste à l'abri : sa vie ne sert pas
  ['Chances de critique', (h) => h.crit, (v) => pct(v)],
  ['Dégâts critiques', (h) => h.critDmg, (v) => pct(v)],
  ['Recharge du sort', (h) => h.cd, (v) => `${dec(v, 0)} s`, true],
  ['Bonus contre les boss', (h) => h.boss - 1, (v) => `+${pct(v)}`],
  ['Bonus d’or du château', (_, g) => g - 1, (v) => `+${pct(v)}`],
  ['Puissance', (h) => h.power, num],
];
/** Avant et après : ce qui change pour `hero` si l'objet `it` prend la place de ce qu'il porte, ou quitte sa place s'il le porte déjà. */
function change(it: ItemState, hero: string): Line[] {
  const slot = EQUIP[it.base].slot,
    worn = S().heroes[hero].gear[slot],
    old = S().items.find((q) => q.uid === worn && q.uid !== it.uid),
    see = (uid?: number) =>
      wearing(hero, slot, uid, () => {
        const a = army(),
          h = heroStats(hero, a);
        return { h, gold: a.gold, spell: full(() => spellText(h, a)) };
      }),
    a = see(old?.uid),
    z = see(it.uid),
    out: Line[] = [];
  for (const [name, get, text, down] of COMPARE) {
    const v = get(a.h, a.gold),
      w = get(z.h, z.gold);
    if (Math.abs(w - v) > 1e-9 * Math.max(1, Math.abs(v)))
      out.push([name, `${full(() => text(v))} → ${full(() => text(w))}`, w > v === !down ? GOOD : BAD]);
  }
  if (a.spell !== z.spell)
    out.push({ text: `Sort avant : ${a.spell}`, color: SOFT }, { text: `Sort après : ${z.spell}`, color: BLUE });
  const n = HERO[hero].name,
    head = {
      head: old ? `Pour ${n}, à la place de : ${EQUIP[old.base].name}` : worn === it.uid ? `Ce que ${n} y gagne` : `Pour ${n}`,
    };
  if (HERO[hero].role === 'ranged' && (EQUIP[it.base].stat === 'hp' || EQUIP[it.base].sub === 'hp'))
    out.push({ text: `${n} tire à l’abri des tours : la vie ne lui sert pas.`, color: BAD });
  if ((EQUIP[it.base].stat === 'gold' || EQUIP[it.base].sub === 'gold') && !squad().includes(hero))
    out.push({ text: `${n} n’est pas sur le château : pas d’or en plus pour l’instant.`, color: BAD });
  return out.length ? [head, ...out] : [head, 'Aucun changement.'];
}
/** Fiche complète d'un objet : ses bonus, leur calcul, la forge, et ce qui change pour le héros choisi. */
export function itemTip(it: ItemState, hero: string): Tip {
  const b = EQUIP[it.base],
    r = RARITY[it.rarity],
    o = ownerOf(it.uid),
    list: [EquipStat, number][] = [[b.stat, b.value], ...(b.sub ? [[b.sub, b.subValue!] as [EquipStat, number]] : [])],
    at = (l: number) => list.map(([k, v]) => bonusText(k, equipValue(v, it.rarity, l, k))).join('\n'),
    lines: Line[] = [];
  for (const [k, v] of list) {
    const rare = equipValue(1, it.rarity, 1, k),
      forge = equipValue(1, it.rarity, it.lvl, k) / rare;
    lines.push({ head: bonusText(k, equipValue(v, it.rarity, it.lvl, k)) }, EFFECT[k], {
      text:
        `Calcul : ${full(() => pct(v, 1))} de base` +
        (rare > 1 ? `, ×${full(() => dec(rare, 1))} (${r.name.toLowerCase()})` : '') +
        (forge > 1 ? `, ×${full(() => dec(forge, 1))} (forge)` : ''),
      color: SOFT,
    });
  }
  lines.push(...change(it, hero));
  if (it.lvl < EQUIP_MAX)
    lines.push(
      { head: `Forge au niveau ${it.lvl + 1}` },
      { text: at(it.lvl + 1), color: GOOD },
      ...price(equipCost(it.rarity, it.lvl), 'Prix en '),
      ...(it.lvl + 1 < EQUIP_MAX
        ? [{ head: `Forge au maximum, niveau ${EQUIP_MAX}` }, { text: at(EQUIP_MAX), color: GOOD }]
        : []),
    );
  lines.push({ head: 'Recyclage' }, ...gains(salvageValue(it)));
  return {
    name: b.name,
    icon: b.icon,
    color: r.css,
    sub: `${r.name}, ${b.slot}, niveau ${it.lvl}` + (o ? `, porté par ${HERO[o].name}` : ''),
    lines,
  };
}
