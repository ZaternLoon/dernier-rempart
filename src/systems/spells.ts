/** Chiffres des 33 compétences, lus à la fois par le combat et par les menus : ce qui est écrit est ce qui se passe. */
import { supportMult } from '../config/balance';
import { SUMMONS } from '../data/enemies';
import type { SkillKind } from '../data/types';
import { num, pct } from '../utils/format';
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
/** Nuage : durée, intervalle entre deux morsures, part de chacune, puis part du poison par seconde. */
export const CLOUD = { time: 6, tick: 0.5, k: 1 / 8, dps: 1 / 16 };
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

const full = (v: number) => pct(Math.min(1, v));
const x = (v: number) => v.toFixed(1).replace('.', ',');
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
      return `${d} dégâts, −10 % à chaque bond`;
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
