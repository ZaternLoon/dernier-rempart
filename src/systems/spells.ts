/** Chiffres des compétences, lus à la fois par le combat et par les menus : ce qui est écrit est ce qui se passe. */
import { MELEE_REACH, supportMult } from '../config/balance';
import { SUMMONS } from '../data/enemies';
import type { SkillKind } from '../data/types';
import { dec, num, pct } from '../utils/format';
import { FOES, listFoes } from './bestiary';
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
  spearWall: { n: 12, k: 1 / 8 },
  mirror: { n: 1, k: 1 / 2.5 },
  glacier: { n: 7, k: 1 / 2 },
  traps: { n: 5, k: 1 },
  brambles: { n: 12, k: 1 / 10 },
  sandstorm: { n: 8, k: 1 / 8 },
  moonbeam: { n: 2, k: 1 / 2 },
  tidalWave: { n: 1, k: 1 },
  shrink: { n: 1, k: 1 },
  fireWall: { n: 20, k: 1 / 7 },
  log: { n: 1, k: 1 },
  harpoon: { n: 3, k: 1 },
  fireTornado: { n: 20, k: 1 / 6 },
  steal: { n: 5, k: 1 / 1.6 },
  mark: { n: 1, k: 1 },
  consecrate: { n: 14, k: 1 / 10 },
  aegis: { n: 1, k: 1 / 2 },
  fear: { n: 1, k: 1 / 2.5 },
  dragonFly: { n: 8, k: 1 / 2.2 },
  sleep: { n: 1, k: 1 / 2.4 },
  blackHole: { n: 10, k: 1 / 14 },
} satisfies Partial<Record<SkillKind, { n: number; k: number }>>;

/** Invocations : nombre, et part des dégâts du sort qui fait leur force. */
export const CALLS = {
  summonWolves: { kind: 'wolf', n: 3, k: 0.34 },
  summonDead: { kind: 'skeleton', n: 5, k: 0.28 },
  summonGolem: { kind: 'golem', n: 1, k: 0.34 },
  macabre: { kind: 'skeleton', n: 2, k: 0.26 },
  clones: { kind: 'reflet', n: 3, k: 0.3 },
};
/** Esprits-renards : ils comptent comme des invocations. */
export const SPIRITS = { n: 14, k: 1 / 4.5 };
/** Essaim d'Aurel : abeilles, piqûres de chacune. Il compte comme une invocation, comme les bobines et les envoûtés qui suivent. */
export const SWARM = { n: 8, stings: 3, k: 1 / 7 };
/** Bobines d'Ozwald : nombre, durée, secondes entre deux éclairs, ennemis touchés par chacun, et jusqu'où ils portent. */
export const COILS = { n: 2, time: 12, every: 0.8, targets: 2, k: 1 / 5, reach: 460 };
/** Envoûtés de Mélusine : nombre, durée, et secondes entre deux de leurs coups. */
export const CHARM = { n: 3, time: 6, every: 0.9, k: 0.6 };
/** Danse macabre : secondes pendant lesquelles les vaincus se relèvent, et combien au plus. */
export const MACABRE = { time: 9, n: 6 };
/** Nuage : durée, intervalle entre deux morsures, part de chacune, puis part du poison par seconde, et secondes que celui-ci dure une fois dehors. */
export const CLOUD = { time: 6, tick: 0.5, k: 1 / 8, dps: 1 / 16, after: 2 };
/** Litanie : durée, et part des coups que les murs renforcés n'encaissent plus. */
export const LITANY = { time: 10, guard: 0.2 };
export const FRENZY_TIME = 7;
export const HASTE_TIME = 9;
/** Cadence que la lame d'Arthéon donne à toute l'armée. */
export const RALLY = { time: 6, k: 0.4 };
/** Zones posées par un sort : largeur, durée, secondes entre deux coups ; `v` : vitesse de celles qui avancent. Le nombre de coups est dans `BLOWS`. */
export const FIELD = {
  spearWall: { w: 260, time: 6, tick: 0.5 },
  brambles: { w: 420, time: 6, tick: 0.5 },
  fireWall: { w: 150, time: 8, tick: 0.4 },
  consecrate: { w: 460, time: 7, tick: 0.5 },
  fireTornado: { w: 240, tick: 0.2, v: 260 },
  tidalWave: { w: 170, tick: 0.05, v: 560 },
};
/** Miroir de Mahaut, étendard d'Éloïse, égide d'Ambroise : durée, et part des coups que plus personne n'encaisse. */
export const COVER = { mirror: { time: 7, k: 0.4 }, banner: { time: 10, k: 0.25 }, aegis: { time: 5, k: 1 } };
/** Pièges de Colin : secondes avant qu'ils ne rouillent. */
export const TRAP_TIME = 16;
/** Tempête de sable : secondes entre deux rafales, puis durée et part des coups ennemis qui se perdent. */
export const SAND = { every: 0.75, time: 6, miss: 0.5 };
/** Contretemps : durée du ralentissement, part de vitesse perdue par un ennemi et par un boss. */
export const WARP = { time: 6, k: 0.6, boss: 0.3 };
/** Rapetissement : durée, force perdue, dégâts subis en plus, taille gardée. */
export const SHRINK = { time: 7, dmg: 0.45, wound: 0.25, size: 0.62 };
/** Sommeil : durée, durée pour un boss, dégâts subis en plus. */
export const SLEEP = { time: 5, boss: 1.2, wound: 0.35 };
/** Marque du scorpion : durée, dégâts subis en plus. */
export const MARK = { time: 8, k: 0.35 };
/** Cri de la banshee : secondes de fuite ; un boss ralentit seulement. */
export const FEAR = { time: 3, slow: 0.5 };
/** Contagion : ennemis touchés d'abord, durée, part des dégâts par seconde, secondes avant de se transmettre, et distance. */
export const PLAGUE = { n: 3, time: 6, k: 1 / 7, wait: 1, reach: 190 };
/** Trou noir : durée, secondes entre deux morsures, distance où il attire, puis part des dégâts et rayon de l'effondrement. */
export const HOLE = { time: 4, tick: 0.4, pull: 560, end: 1 / 2.2, r: 330 };
export const WARCRY_TIME = 8;
export const PACT = { time: 7, cost: 0.08 };
export const SPRING_TIME = 8;
/** Main leste : part de l'or de l'ennemi prise à chaque coup ; celle d'un boss est plus petite. */
export const THEFT = { k: 0.6, boss: 0.05 };
/** Terre consacrée : part de vie que les héros au sol regagnent chaque seconde. */
export const BLESS = 0.04;
/** Brûlure laissée par le mur de flammes et par le simoun. */
export const SEAR = { time: 3, k: 1 / 12 };
/** Secondes de gel des sorts de Hjalmor et de Selenia ; un boss gèle moins longtemps, comme avec Nivéa. */
export const FREEZES = { glacier: 2, moonbeam: 1.5 };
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
  shrink: 300,
  warcry: 430,
  dragonFly: 170,
};
/** Sorts qui ne portent pas partout : en automatique, ils attendent un ennemi à portée. `combat/skills` dit jusqu'où va chacun. */
export const CLOSE = ['whirlwind', 'quake', 'taunt', 'spearWall', 'consecrate', 'warcry', 'frenzy'] as const satisfies readonly SkillKind[];
/** Secondes que dure une averse. */
export const RAIN = { arrowRain: 1.5, iceRain: 1.5, fireRain: 1.6, starfall: 2.2 };
/** Ralentissements posés par un sort : durée, et part de vitesse perdue. Le nuage le renouvelle tant qu'on y reste. */
export const SLOWING = {
  iceRain: { time: 3, k: 0.5 },
  poison: { time: 0.7, k: 0.3 },
  spearWall: { time: 0.7, k: 0.6 },
  brambles: { time: 0.7, k: 0.5 },
  sandstorm: { time: 1, k: 0.35 },
  tidalWave: { time: 3, k: 0.5 },
};
/** Arc en chaîne : part de force gardée à chaque bond. */
export const BOUNCE = 0.9;
/** L'éclair frappe deux fois chaque ennemi, et au moins ce nombre de fois en tout. */
export const CHAIN_MIN = 4;
/** Ennemis que traverse chaque shuriken du sort de Kage. */
export const SHURIKEN_PIERCE = 4;
/** Secondes d'étourdissement. */
export const STUN = {
  quake: 2,
  arcaneBlast: 1,
  hammer: 1.4,
  taunt: 1.8,
  traps: 2.5,
  brambles: 1.6,
  log: 1,
  harpoon: 1.2,
  warcry: 1,
} satisfies Partial<Record<SkillKind, number>>;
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
/** Tambours, étendard : dégâts ajoutés à toute l'armée. */
export const might = (h: HeroStats) => support(h);
/** Pacte de sang : chances de critique ajoutées. */
export const pact = (h: HeroStats) => support(h);
/** Contretemps : secondes de recharge gagnées par les autres sorts. */
export const warp = (h: HeroStats) => support(h);
/** Source de l'aurore : part du mana maximum rendue en tout. */
export const spring = (h: HeroStats) => support(h);
/** Grand festin : part de vie rendue au château et aux héros au sol, avant les bonus de soin. */
export const feast = (h: HeroStats) => ({ castle: support(h), hero: 0.4 * supportMult(h.skillK) });
/** Force d'une invocation, dont SUMMONS tire ses dégâts et sa vie. */
export const callPower = (h: HeroStats, a: Army, k: number) => h.skillDmg * k * a.summon;

const both = { bulwark: 'Aldric', taunt: 'Godefroy' };
/** Règles d'un sort que son effet chiffré ne dit pas : étourdissement, durée, exceptions. */
export function spellNotes(h: HeroStats): string[] {
  const k = h.def.skill.kind,
    out: string[] = [];
  if (k in STUN) out.push(`Étourdit ${dec(STUN[k as keyof typeof STUN], 1)} s, sauf les boss.`);
  if (k === 'freeze' || k in FREEZES) out.push(`Un boss ne gèle que ${dec(FREEZE_BOSS, 1)} s.`);
  if (k === 'execute') out.push(`Tue net sous ${pct(EXECUTE)} de vie, sauf les boss. Ceux qui se relèvent le font quand même.`);
  if (k === 'bulwark') out.push(`Le bouclier s’use tout seul : sans un coup, il disparaît en ${Math.round(1 / SHIELD_FADE)} s.`);
  if (k in both) out.push(`${both[k as keyof typeof both]} subit ${pct(GUARD.k)} de dégâts en moins pendant ${GUARD.time} s.`);
  if (k === 'dragonBreath')
    out.push(`Brûlure en plus : ${num(h.skillDmg * BREATH_BURN.k)} dégâts par seconde, jusqu’à ${BREATH_BURN.time} s après le souffle.`);
  if (k === 'fireWall' || k === 'fireTornado')
    out.push(`Brûlure en plus : ${num(h.skillDmg * SEAR.k)} dégâts par seconde, jusqu’à ${SEAR.time} s après en être sorti.`);
  if (k === 'consecrate') out.push(`Les héros au sol y regagnent ${pct(BLESS * army().heal, 1)} de vie par seconde.`);
  if (k === 'timeWarp') out.push(`Un boss ne ralentit que de ${pct(WARP.boss)}.`);
  if (k === 'shrink') out.push('Un boss est blessé, mais ne rapetisse pas : il n’est pas affaibli.');
  if (k === 'charm') out.push('Les boss y résistent.');
  if (k === 'fear') out.push(`Un boss ne fuit pas : il perd ${pct(FEAR.slow)} de vitesse.`);
  if (k === 'sleep') out.push(`Un endormi subit ${pct(SLEEP.wound)} de dégâts en plus. Un boss ne dort que ${dec(SLEEP.boss, 1)} s.`);
  if (k === 'steal') out.push(`Sur un boss, chaque coup ne rapporte que ${pct(THEFT.boss)} de son or.`);
  if (k === 'mark') out.push('À la mort du marqué, la marque passe au plus solide des autres.');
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
/** Ennemis qui volent trop haut pour les héros au sol : ceux que le joueur a croisés, et le nombre des autres. */
export const high = () =>
  listFoes(
    FOES.filter((e) => (e.alt ?? 0) > MELEE_REACH),
    (e) => e.name.toLowerCase(),
  );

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
    case 'tidalWave':
    case 'log':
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
    case 'summonGolem':
    case 'macabre':
    case 'clones': {
      const c = CALLS[k],
        p = callPower(h, a, c.k),
        u = SUMMONS[c.kind];
      return k === 'summonGolem'
        ? `Golem : ${num(p * u.hp * 3)} de vie, ${num(p * u.dmg)} dégâts par coup`
        : k === 'macabre'
          ? `${c.n} squelettes, puis ${MACABRE.n} au plus : ${num(p * u.dmg)} dégâts par coup`
          : `${c.n} ${{ summonDead: 'squelettes', summonWolves: 'loups', clones: 'reflets' }[k]}, ${num(p * u.dmg)} dégâts par coup`;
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
    case 'spearWall':
    case 'brambles':
    case 'fireWall':
    case 'consecrate':
      return `${num((h.skillDmg * b!.k) / FIELD[k].tick)} dégâts par seconde (${FIELD[k].time} s)`;
    case 'fireTornado':
      return `${num((h.skillDmg * b!.k) / FIELD[k].tick)} dégâts par seconde au passage`;
    case 'mirror':
      return `Coups reçus −${pct(COVER.mirror.k)}, riposte de ${d} (${COVER.mirror.time} s)`;
    case 'glacier':
      return `${b!.n} vagues de ${d} dégâts, gel de ${x(FREEZES.glacier)} s`;
    case 'moonbeam':
      return `${b!.n} passages de ${d} dégâts, gel de ${x(FREEZES.moonbeam)} s`;
    case 'traps':
      return `${b!.n} pièges de ${d} dégâts`;
    case 'sandstorm':
      return `${b!.n} rafales de ${d} dégâts`;
    case 'timeWarp':
      return `Ennemis −${pct(WARP.k)} (${WARP.time} s), sorts avancés de ${dec(warp(h), 2)} s`;
    case 'shrink':
      return `${d} dégâts, force −${pct(SHRINK.dmg)}, blessures +${pct(SHRINK.wound)} (${SHRINK.time} s)`;
    case 'harpoon':
      return `${b!.n} harpons de ${d} dégâts`;
    case 'warcry':
      return `Dégâts +${pct(might(h))} (${WARCRY_TIME} s)`;
    case 'banner':
      return `Dégâts +${pct(might(h))}, coups reçus −${pct(COVER.banner.k)} (${COVER.banner.time} s)`;
    case 'steal':
      return `${b!.n} coups de ${d} dégâts, ${pct(THEFT.k)} de leur or`;
    case 'mark':
      // la marque est posée avant le coup, qui en profite donc déjà
      return `${num(h.skillDmg * b!.k * (1 + MARK.k))} dégâts, blessures +${pct(MARK.k)} (${MARK.time} s)`;
    case 'swarm':
      return `${SWARM.n} abeilles, ${SWARM.stings} piqûres de ${num(callPower(h, a, SWARM.k))} dégâts`;
    case 'charm':
      return `${CHARM.n} ennemis, ${num(callPower(h, a, CHARM.k))} dégâts par coup (${CHARM.time} s)`;
    case 'turrets':
      return `${COILS.n} bobines, éclairs de ${num(callPower(h, a, COILS.k))} dégâts (${COILS.time} s)`;
    case 'feast': {
      const m = feast(h);
      return `Soigne ${full(m.castle * a.heal)} du château, ${full(m.hero * a.heal)} des héros`;
    }
    case 'manaSpring':
      return `Rend ${pct(spring(h))} du mana en ${SPRING_TIME} s`;
    case 'plague':
      return `${num(h.skillDmg * PLAGUE.k)} dégâts par seconde (${PLAGUE.time} s)`;
    case 'aegis':
      return `Invulnérable ${COVER.aegis.time} s, puis ${d} dégâts à tous`;
    case 'bloodPact':
      return `Critique +${full(pact(h))} (${PACT.time} s), pour ${pct(PACT.cost)} de la vie restante`;
    case 'fear':
      return `${d} dégâts, fuite de ${FEAR.time} s`;
    case 'dragonFly':
      return `${b!.n} brasiers de ${d} dégâts`;
    case 'sleep':
      return `${d} dégâts, sommeil de ${SLEEP.time} s`;
    case 'blackHole':
      return `${num((h.skillDmg * b!.k) / HOLE.tick)} dégâts par seconde, puis ${num(h.skillDmg * HOLE.end)}`;
  }
}
