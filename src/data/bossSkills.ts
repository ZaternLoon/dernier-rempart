import type { BossSkill } from './types';
import { ENEMY } from './enemies';
import { dec, full, num, pct } from '../utils/format';

/**
 * Attaques spéciales des boss, lues par le combat (`combat/bossSkills.ts`) et par le guide.
 * `ally`, `wall` : part des dégâts du boss subie par un héros au sol ou par le château ; `reach`, `radius` : distances en points ;
 * `rage` : nombre atteint quand le boss enrage.
 */
export const SKILL = {
  slam: { reach: 420, ally: 0.9, stun: 1.2, wall: 1.5 },
  summon: { rage: 2, gold: 0.3 },
  web: { heroes: 4, stun: 2.2, wall: 0.5 },
  howl: { time: 4, slow: 0.5, wait: 1, ally: 0.5, haste: 0.12, hasteMax: 1.5 },
  breath: { n: 6, reach: 900, ally: 0.28, wallReach: 1000, wall: 0.4 },
  souls: { n: 7, rage: 10, wall: 0.28 },
  flames: { n: 6, rage: 9, radius: 110, ally: 0.5, wall: 0.35 },
  boulder: { wall: 1.4 },
};
/** Renforts appelés par chaque boss invocateur : créature et nombre. */
export const MINIONS: Record<string, [string, number]> = {
  gorrak: ['goblin', 5],
  arachnea: ['spider', 3],
  necrothus: ['skeleton', 4],
  malgorth: ['imp', 4],
};
/** Nom annoncé en bataille, et ce que fait l'attaque, phrase par phrase ; `foe` nomme les renforts. */
export const BOSS_SKILL: Record<BossSkill, { name: string; text: (boss?: string, foe?: (id: string) => string) => string[] }> = {
  slam: {
    name: 'Frappe titanesque',
    text: () => [
      `Les héros au sol et les invocations à moins de ${SKILL.slam.reach} points subissent ${pct(SKILL.slam.ally)} de ses dégâts et restent étourdis ${dec(SKILL.slam.stun, 1)} s.`,
      `Si le mur est lui aussi à moins de ${SKILL.slam.reach} points, le château subit ${pct(SKILL.slam.wall)} de ses dégâts.`,
    ],
  },
  summon: {
    name: 'Appel des serviteurs',
    text: (boss, foe = (id) => ENEMY[id].name) => [
      boss && MINIONS[boss]
        ? `Appelle ${MINIONS[boss][1]} renforts (${foe(MINIONS[boss][0])}), et ${SKILL.summon.rage} de plus quand il enrage.`
        : `Appelle des renforts, et ${SKILL.summon.rage} de plus quand il enrage.`,
      `Ces renforts rapportent ${pct(SKILL.summon.gold)} de leur or habituel.`,
    ],
  },
  web: {
    name: 'Toile gluante',
    text: () => [
      `Étourdit ${dec(SKILL.web.stun, 1)} s les ${SKILL.web.heroes} premiers héros encore debout, même dans les tours : les ${SKILL.web.heroes} premières cases de la barre des sorts. Ils n’attaquent plus, mais vous pouvez toujours lancer leur sort.`,
      `Le château subit ${pct(SKILL.web.wall)} de ses dégâts.`,
    ],
  },
  howl: {
    name: 'Hurlement glacial',
    text: () => [
      `Tous vos héros attaquent et avancent ${pct(SKILL.howl.slow)} moins vite pendant ${SKILL.howl.time} s, et leur prochain coup est retardé d’environ ${dec(SKILL.howl.wait / SKILL.howl.slow, 1)} s. Les archers du rempart et les machines n’en souffrent pas.`,
      `Ceux qui sont au sol subissent ${pct(SKILL.howl.ally)} de ses dégâts.`,
      `Les autres ennemis présents marchent ${pct(SKILL.howl.haste)} plus vite jusqu’à la fin. Chaque hurlement s’ajoute, jusqu’à +${pct(SKILL.howl.hasteMax - 1)}.`,
    ],
  },
  breath: {
    name: 'Souffle ardent',
    text: () => [
      `${SKILL.breath.n} vagues de feu. Chacune inflige ${pct(SKILL.breath.ally)} de ses dégâts aux héros au sol et aux invocations, à moins de ${SKILL.breath.reach} points devant lui.`,
      `Chacune inflige aussi ${pct(SKILL.breath.wall)} de ses dégâts au château, s’il est à moins de ${full(() => num(SKILL.breath.wallReach))} points.`,
    ],
  },
  souls: {
    name: 'Salve d’âmes',
    text: () => [
      `${SKILL.souls.n} âmes frappent le château, ou ${SKILL.souls.rage} quand il enrage. Chacune inflige ${pct(SKILL.souls.wall)} de ses dégâts.`,
    ],
  },
  flames: {
    name: 'Brasier infernal',
    text: () => [
      `${SKILL.flames.n} météores tombent au hasard entre le mur et lui, ou ${SKILL.flames.rage} quand il enrage. Chacun blesse à moins de ${SKILL.flames.radius} points.`,
      `Chacun inflige ${pct(SKILL.flames.ally)} de ses dégâts aux héros au sol et aux invocations touchés, et ${pct(SKILL.flames.wall)} au château s’il tombe près du mur.`,
    ],
  },
  boulder: {
    name: 'Roc en fusion',
    text: () => [`Un rocher s’écrase sur le château : ${pct(SKILL.boulder.wall)} de ses dégâts.`],
  },
};
