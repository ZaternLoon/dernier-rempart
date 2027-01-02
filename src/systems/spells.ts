/** Chiffres des 33 compétences, lus à la fois par le combat et par les menus : ce qui est écrit est ce qui se passe. */
import { MELEE_REACH, supportMult } from '../config/balance';
import { ENEMIES, SUMMONS } from '../data/enemies';
import type { SkillKind } from '../data/types';
import { dec, num, pct } from '../utils/format';
import { Army, HeroStats, army } from './stats';

/** Sorts d'attaque : nombre de coups, et part des dégâts du sort portée par chacun. */
export const BLOWS = {
  whirlwind: { n: 8, k: 1 / 6 },
  quake: { n: 1, k: 1 },
  arrowRain: { n: 22, k: 3.2 / 22 },
  iceRain: { n: 20, k: 3.2 / 20 },
  fireRain: { n: 20, k: 3.2 / 20 },
  volley: { n: 5, k: 1 / 2.6 },
  fireball: { n: 1, k: 1 },
  freeze: { n: 1, k: 1 / 2.2 },
  chain: { n: 12, k: 0.55 },
  arcaneBlast: { n: 1, k: 1 },
  pierce: { n: 1, k: 1 },
  taunt: { n: 1, k: 1 },
  dash: { n: 1, k: 1 },
  execute: { n: 1, k: 1 },
  shurikens: { n: 22, k: 1 / 7 },
  hammer: { n: 1, k: 1 },
  judgement: { n: 1, k: 1 / 2 },
  drain: { n: 1, k: 1 / 2.4 },
  kingStrike: { n: 7, k: 1 / 1.7 },
  dragonBreath: { n: 9, k: 1 / 5 },
  starfall: { n: 26, k: 3.2 / 26 },
  thunder: { n: 3, k: 1 / 4.2 },
  spear: { n: 1, k: 1 },
} satisfies Partial<Record<SkillKind, { n: number; k: number }>>;

/** Invocations : nombre, et part des dégâts du sort qui fait leur force. */
export const CALLS = {
  summonWolves: { kind: 'wolf', n: 3, k: 0.34 },
  summonDead: { kind: 'skeleton', n: 5, k: 0.28 },
  summonGolem: { kind: 'golem', n: 1, k: 0.34 },
};
/** Esprits-renards : ils comptent comme des invocations. */
export const SPIRITS = { n: 14, k: 1 / 4.5 };
/** Nuage : durée, intervalle entre deux morsures, part de chacune, puis part du poison par seconde, et secondes que celui-ci dure une fois dehors. */
export const CLOUD = { time: 6, tick: 0.5, k: 1 / 8, dps: 1 / 16, after: 2 };
/** Litanie : durée, et part des coups que les murs renforcés n'encaissent plus. */
export const LITANY = { time: 10, guard: 0.2 };
export const FRENZY_TIME = 7;
export const HASTE_TIME = 9;
/** Cadence que la lame d'Arthéon donne à toute l'armée. */
export const RALLY = { time: 6, k: 0.4 };
export const TAUNT_HEAL = 0.4;
export const HAMMER_HEAL = 0.08;
export const DRAIN_HEAL = 0.022;
export const FREEZE_TIME = 3.4;
/** Un boss résiste mieux au gel, et rien ne l'étourdit. */
export const FREEZE_BOSS = 0.9;
/** Distance, en points, jusqu'où porte un sort qui ne couvre pas tout l'écran ; `pull` : celle où la Singularité attire. */
export const AREA = {
  whirlwind: 190,
  quake: 330,
  arrowRain: 62,
  iceRain: 74,
  fireRain: 84,
  starfall: 110,
  fireball: 280,
  arcaneBlast: 300,
  pull: 360,
  taunt: 260,
  hammer: 270,
  poison: 240,
};
/** Secondes que dure une averse. */
export const RAIN = { arrowRain: 1.5, iceRain: 1.5, fireRain: 1.6, starfall: 2.2 };
/** Ralentissements posés par un sort : durée, et part de vitesse perdue. Le nuage le renouvelle tant qu'on y reste. */
export const SLOWING = { iceRain: { time: 3, k: 0.5 }, poison: { time: 0.7, k: 0.3 } };
/** Arc en chaîne : part de force gardée à chaque bond. */
export const BOUNCE = 0.9;
/** L'éclair frappe deux fois chaque ennemi, et au moins ce nombre de fois en tout. */
export const CHAIN_MIN = 4;
/** Ennemis que traverse chaque shuriken du sort de Kage. */
export const SHURIKEN_PIERCE = 4;
/** Secondes d'étourdissement. */
export const STUN = { quake: 2, arcaneBlast: 1, hammer: 1.4, taunt: 1.8 } satisfies Partial<Record<SkillKind, number>>;
/** Garde d'Aldric et de Godefroy : durée, et part des coups qu'elle arrête. */
export const GUARD = { time: 8, k: 0.65 };
/** Part du bouclier d'Aldric qui s'use chaque seconde, même sans coup reçu. */
export const SHIELD_FADE = 0.06;
/** Sous cette part de vie, le Coup de grâce tue net ; un boss y échappe. */
export const EXECUTE = 0.25;
/** Ce que laissent les coups d'un héros : durée, et part du coup infligée chaque seconde, ou de vitesse perdue. */
export const BURN = { time: 3, k: 0.22 };
export const VENOM = { time: 4, k: 0.25 };
export const CHILL = { time: 2.2, k: 0.4 };
/** Brûlure du souffle de Drakonis : part des dégâts du sort par seconde. */
export const BREATH_BURN = { time: 4, k: 1 / 20 };
/** Bonus d'un héros qui suivent tout ce qu'il inflige : coups, brûlures, poisons et invocations. */
export const bonusOf = (h?: HeroStats) => h && { crit: h.crit, critDmg: h.critDmg, boss: h.boss };
/** Un ennemi gelé encaisse davantage ; le gel de Nivéa le touche avant la blessure. */
export const FROZEN = 1.15;

const support = (h: HeroStats) => h.def.skill.power * supportMult(h.skillK);
/** Points absorbés par le bouclier d'Aldric. */
export const bulwark = (h: HeroStats, a: Army) => a.castleHp * 0.34 * a.heal * (1 + (h.def.skill.power * h.skillK) / 40);
/** Frénésie : cadence ajoutée, et part de vie rendue à chaque coup. */
export const frenzy = (h: HeroStats, a: Army) => ({ rate: support(h) - 1, heal: 0.035 * supportMult(h.skillK) * a.heal });
/** Lumière : part de vie rendue au château et aux héros au sol, avant la synergie des guérisseurs. */
export const mend = (h: HeroStats) => ({ castle: support(h), hero: 0.5 * supportMult(h.skillK) });
/** Litanie : part de vie réparée par seconde. */
export const litany = (h: HeroStats) => support(h) / LITANY.time;
export const haste = (h: HeroStats) => support(h);
/** Force d'une invocation, dont SUMMONS tire ses dégâts et sa vie. */
export const callPower = (h: HeroStats, a: Army, k: number) => h.skillDmg * k * a.summon;

const both = { bulwark: 'Aldric', taunt: 'Godefroy' };
/** Règles d'un sort que son effet chiffré ne dit pas : étourdissement, durée, exceptions. */
export function spellNotes(h: HeroStats): string[] {
  const k = h.def.skill.kind,
    out: string[] = [];
  if (k in STUN) out.push(`Étourdit ${dec(STUN[k as keyof typeof STUN], 1)} s, sauf les boss.`);
  if (k === 'freeze') out.push(`Un boss ne gèle que ${dec(FREEZE_BOSS, 1)} s.`);
  if (k === 'execute') out.push(`Tue net sous ${pct(EXECUTE)} de vie, sauf les boss.`);
  if (k === 'bulwark') out.push(`Le bouclier perd ${pct(SHIELD_FADE)} de sa force par seconde.`);
  if (k in both) out.push(`${both[k as keyof typeof both]} subit ${pct(GUARD.k)} de dégâts en moins pendant ${GUARD.time} s.`);
  if (k === 'dragonBreath')
    out.push(`Puis brûlure : ${num(h.skillDmg * BREATH_BURN.k)} dégâts par seconde pendant ${BREATH_BURN.time} s.`);
  if (k in CALLS) out.push('Critiques et bonus contre les boss du héros comptent aussi pour ses invocations.');
  return out;
}
/** Détail chiffré des passifs qui marquent l'ennemi. */
export function passiveNotes(h: HeroStats): string[] {
  const p = h.def.passiveId,
    d = p === 'burn' ? BURN : p === 'poisonHit' ? VENOM : undefined;
  if (d)
    return [
      `${pct(d.k)} du coup par seconde, pendant ${d.time} s.`,
      'Seul le coup le plus fort compte : les suivants ne s’ajoutent pas.',
    ];
  if (p === 'slow') return [`−${pct(CHILL.k)} de vitesse pendant ${dec(CHILL.time, 1)} s.`];
  return [];
}
/** Ennemis qui volent trop haut pour les héros au sol. */
export const HIGH = ENEMIES.filter((e) => (e.alt ?? 0) > MELEE_REACH).map((e) => e.name.toLowerCase());

const full = (v: number) => pct(Math.min(1, v));
const x = (v: number) => dec(v, 1);
/** Effet réel d'une compétence, en chiffres, pour le héros tel qu'il est. */
export function spellText(h: HeroStats, a = army()): string {
  const k = h.def.skill.kind;
  const b = k in BLOWS ? BLOWS[k as keyof typeof BLOWS] : undefined;
  const d = b ? num(h.skillDmg * b.k) : '';
  switch (k) {
    case 'whirlwind':
      return `${b!.n} coups de ${d} dégâts`;
    case 'quake':
    case 'fireball':
    case 'arcaneBlast':
      return `${d} dégâts de zone`;
    case 'arrowRain':
    case 'fireRain':
      return `${b!.n} flèches de ${d} dégâts`;
    case 'iceRain':
      return `${b!.n} traits de ${d} dégâts`;
    case 'volley':
      return `${b!.n} carreaux de ${d} dégâts, armure ignorée`;
    case 'freeze':
      return `${num(h.skillDmg * BLOWS.freeze.k * FROZEN)} dégâts, gel de ${x(FREEZE_TIME)} s`;
    case 'chain':
      return `${d} dégâts, −${pct(1 - BOUNCE)} à chaque bond`;
    case 'pierce':
    case 'dash':
    case 'judgement':
    case 'spear':
      return `${d} dégâts par ennemi`;
    case 'execute':
      return `${d} dégâts`;
    case 'taunt':
      return `${d} dégâts de zone, soin de ${full(TAUNT_HEAL * a.heal)}`;
    case 'hammer':
      return `${d} dégâts de zone, soin de ${full(HAMMER_HEAL * a.heal)}`;
    case 'shurikens':
      return `${b!.n} shurikens de ${d} dégâts`;
    case 'drain':
      return `${d} dégâts, soin de ${pct(DRAIN_HEAL * a.heal, 1)} par ennemi`;
    case 'kingStrike':
      return `${b!.n} ondes de ${d} dégâts, cadence +${pct(RALLY.k)}`;
    case 'dragonBreath':
      return `${b!.n} souffles de ${d} dégâts`;
    case 'starfall':
      return `${b!.n} étoiles de ${d} dégâts`;
    case 'thunder':
      return `${b!.n} éclairs de ${d} dégâts par ennemi`;
    case 'poison':
      return `${num(h.skillDmg * (CLOUD.k / CLOUD.tick + CLOUD.dps))} dégâts par seconde (${CLOUD.time} s)`;
    case 'summonWolves':
    case 'summonDead':
    case 'summonGolem': {
      const c = CALLS[k],
        p = callPower(h, a, c.k),
        u = SUMMONS[c.kind];
      return k === 'summonGolem'
        ? `Golem : ${num(p * u.hp * 3)} de vie, ${num(p * u.dmg)} dégâts par coup`
        : `${c.n} ${k === 'summonDead' ? 'squelettes' : 'loups'}, ${num(p * u.dmg)} dégâts par coup`;
    }
    case 'summonSpirits':
      return `${SPIRITS.n} esprits de ${num(callPower(h, a, SPIRITS.k))} dégâts`;
    case 'bulwark':
      return `Bouclier de ${num(bulwark(h, a))} points`;
    case 'frenzy': {
      const f = frenzy(h, a);
      return `Cadence ×${x(1 + f.rate)}, soin de ${pct(f.heal, 1)} par coup (${FRENZY_TIME} s)`;
    }
    case 'heal': {
      const m = mend(h);
      return `Soigne ${full(m.castle * a.heal)} du château, ${full(m.hero * a.heal)} des héros`;
    }
    case 'regen':
      return `Répare ${pct(litany(h) * LITANY.time * a.heal)} en ${LITANY.time} s, coups reçus −${pct(LITANY.guard)}`;
    case 'haste':
      return `Cadence +${pct(haste(h))} (${HASTE_TIME} s)`;
  }
}
