import { BOSS, ELITE, HORDE, REWARD, RULES, WAVE_MAX, eliteChance, isBossWave, waveBonusGold } from '../../config/balance';
import { BOSS_SKILL, MINIONS, SKILL } from '../../data/bossSkills';
import { BOSSES, ENEMIES, ENEMY } from '../../data/enemies';
import { COLONIES } from '../../data/colonies';
import { ENVS, envForWave } from '../../data/environments';
import { ELEMENT, HEROES } from '../../data/heroes';
import type { BossDef, BossSkill, EnemyDef, Trait } from '../../data/types';
import { odds } from '../../systems/economy';
import { FOES as ALL, known, met } from '../../systems/bestiary';
import { S } from '../../systems/save';
import { FREEZE_BOSS } from '../../systems/spells';
import { army } from '../../systems/stats';
import { bossForWave, buildWave, foeAt } from '../../systems/waves';
import { dec, full } from '../../utils/format';
import { Block, Page, Row, calc, cards, go, h, ic, kv, note, ol, p, table, ul, when, you } from '../types';
import { BAD, GOOD, foes, n, pace, pc, whose } from '../words';

const sec = (v: number) => `${full(() => dec(v, 1))} s`;
/** Un ennemi, en lien s'il a été croisé. */
const foe = (id: string) => (met(id) ? `[[foe:${id}]]` : 'Inconnu');

/** Nom et explication complète de chaque trait. */
const TRAITS: Record<Exclude<Trait, 'boss'>, [name: string, icon: string, text: () => string[]]> = {
  armor: [
    'Armure',
    'up_plate',
    () => [
      `Les dégâts physiques baissent de ${pc(RULES.armor)}. Les autres éléments passent à travers.`,
      'Comment la percer : [[armure]].',
    ],
  ],
  fly: [
    'Vol',
    'r_plume',
    () => [
      'Ne déclenche pas les mines, mais l’explosion d’une mine voisine peut l’atteindre. S’il vole assez haut, les coups des héros au sol passent dessous.',
      'Les volants qui n’ont pas d’arme de jet ignorent vos héros et vont droit au mur.',
    ],
  ],
  split: [
    'Se divise',
    'g_swap',
    () => [
      `En mourant, libère ${RULES.split} petites, avec chacune ${pc(RULES.splitPart)} de la vie d’une gelée ordinaire.`,
      `Chaque petite rapporte ${pc(RULES.splitPart)} de l’or d’une gelée ordinaire, et ne se divise plus.`,
    ],
  ],
  explode: [
    'Explosif',
    'up_bomb',
    () => [
      `Il n’a qu’une attaque : exploser au contact du mur, ou d’un héros s’il marche au sol. Tous les héros au sol et les invocations à moins de ${RULES.blast} points sont blessés.`,
      `À moins de ${RULES.blastWall} points du mur, le château encaisse aussi toute l’explosion.`,
      'Abattu avant, il n’explose pas et il rapporte son or. S’il explose de lui-même, il ne rapporte rien et ne compte pas comme vaincu.',
    ],
  ],
  healer: [
    'Soigneur',
    'heart',
    () => [
      `Toutes les ${RULES.healEvery} s, rend ${pc(RULES.heal)} de leur vie maximale à tous les ennemis blessés à moins de ${RULES.aura} points, lui compris. Les boss aussi.`,
    ],
  ],
  shield: [
    'Protecteur',
    'mana',
    () => [
      `Ses voisins, à moins de ${RULES.aura} points, subissent ${pc(1 - RULES.ward)} de dégâts en moins. Ils virent au mauve.`,
      `La protection dure ${sec(RULES.wardTime)} et il la renouvelle toutes les ${RULES.wardEvery} s. Elle peut donc durer encore quelques secondes après sa mort. Il ne se protège pas lui-même, ni les boss, mais deux protecteurs se protègent l’un l’autre.`,
    ],
  ],
  ghost: [
    'Spectral',
    'r_anneau4',
    () => [
      `Esquive ${pc(RULES.dodge)} des coups physiques. Les autres éléments, les brûlures et les poisons le touchent toujours.`,
    ],
  ],
  web: [
    'Toiles',
    'hourglass',
    () => [
      `Chaque coup porté à un héros a ${pc(RULES.webChance)} de chances de l’engluer : −${pc(RULES.web)} de vitesse et de cadence pendant ${sec(RULES.webTime)}.`,
    ],
  ],
  regen: [
    'Régénération',
    'up_regen',
    () => [`Regagne ${pc(RULES.regen)} de sa vie par seconde. Une [[etats#brulure|brûlure]] l’en empêche.`],
  ],
  charge: ['Charge', 'g_fast', () => [`Avance ${pc(RULES.charge)} plus vite tant qu’il est loin de sa cible.`]],
  ranged: ['À distance', 'up_arrow', () => ['Attaque de loin. Vise vos héros au sol s’ils sont à portée, sinon le château.']],
  summoner: [
    'Invocateur',
    'cls_invocateur',
    () => ['Appelle des renforts pendant le combat. Ils rapportent moins d’or que les autres.'],
  ],
  fireBreath: [
    'Souffle de feu',
    'w_arcfeu',
    () => ['Son souffle balaie le sol devant lui et atteint le château : voir [[boss-attaques#breath|Souffle ardent]].'],
  ],
  enrage: [
    'Rage',
    'arms',
    () => [
      `Sous ${pc(RULES.rageAt)} de vie, avance ${pc(RULES.rage)} plus vite et frappe ${pc(RULES.rage)} plus fort. Il vire au rouge.`,
      'Finissez-le d’un gros coup plutôt que de le blesser à moitié. S’il est soigné au-dessus de ce seuil, il se calme.',
    ],
  ],
  undying: [
    'Mort-vivant',
    'cls_necromancien',
    () => [
      `La première fois qu’il tombe, il se relève avec ${pc(RULES.rise)} de sa vie maximale. La seconde est la bonne.`,
      `Il reste à terre ${sec(RULES.riseTime)} : rien ne peut le blesser pendant ce temps. Ses brûlures et ses poisons s’éteignent. Il ne paie son or qu’à la fin.`,
    ],
  ],
  leech: [
    'Vol de vie',
    'heart',
    () => [
      `Chacun de ses coups qui porte lui rend ${pc(RULES.leech)} de sa vie maximale, que ce soit contre un héros ou contre le mur.`,
      'Un ennemi gelé, étourdi ou endormi ne frappe plus : il ne se soigne plus.',
    ],
  ],
  chill: [
    'Coups glacés',
    'w_givre',
    () => [
      `Un héros ou une invocation touchés perdent ${pc(RULES.chill)} de vitesse et de cadence pendant ${sec(RULES.chillTime)}.`,
      'Les coups suivants prolongent l’effet, sans l’aggraver.',
    ],
  ],
  manaBurn: [
    'Brûle-mana',
    'mana',
    () => [
      `Chacun de ses coups qui porte retire ${RULES.manaBurn} points à votre réserve de [[mana]].`,
      'Lancez vos sorts tôt : le mana dépensé ne peut plus être brûlé.',
    ],
  ],
  siege: [
    'Siège',
    'up_wall',
    () => [
      `Ses dégâts sont multipliés par ${RULES.siege} contre le château. Contre vos héros, il frappe normalement.`,
      'Un héros au sol suffit à l’arrêter avant le mur.',
    ],
  ],
  drummer: [
    'Tambour',
    'horn',
    () => [
      `Toutes les ${RULES.drumEvery} s, ses voisins à moins de ${RULES.aura} points avancent ${pc(RULES.drum)} plus vite et frappent ${pc(RULES.drum)} plus fort, pendant ${sec(RULES.drumTime)}.`,
      'Il n’en profite pas lui-même, et les boss non plus. Abattez-le en premier. Un ennemi déjà enragé cumule les deux.',
    ],
  ],
  thorns: [
    'Épines',
    'p_trap',
    () => [
      `Qui le frappe au corps à corps reçoit ${pc(RULES.thorns)} de la force d’un de ses propres coups, à chaque attaque.`,
      'Les tirs, les sorts et les machines ne risquent rien.',
    ],
  ],
  warding: [
    'Barrière',
    'r_coeur',
    () => [
      `Une barrière arrête un coup entier, petit ou gros, puis met ${RULES.barrier} s à revenir.`,
      'Les flèches la consomment : laissez vos archers tirer avant de lancer un gros sort. Brûlures, poisons, coup de grâce d’[[hero:ombre]] et zones qui blessent en continu passent au travers, sauf le mur de lances de [[hero:tancrede]] et la tempête de [[hero:tarek]], qui l’usent comme des coups.',
    ],
  ],
};
const keys = Object.keys(TRAITS) as (keyof typeof TRAITS)[];

/** Conseil pour chaque ennemi. */
const HINT: Record<string, string> = {
  goblin: 'Les dégâts de zone règlent la question. Seul, il tombe en quelques flèches.',
  wolf: 'Il arrive avant les autres. Un héros au sol l’arrête net.',
  slime: 'Gardez des coups de zone pour les petites qui suivent. Les flèches lui font peu d’effet.',
  gob_archer: 'Il vise vos héros au sol, puis le mur. Vos tireurs l’atteignent sans risque.',
  skeleton: 'Premier ennemi en armure : pensez à Gaspard, ou à l’élément sacré. Évitez l’ombre, à laquelle il résiste.',
  bat: 'Vos héros au sol ne peuvent pas la frapper. Comptez sur les archers, les héros des tours et les sorts.',
  gob_bomber: 'Abattez-le avant qu’il touche le mur : son explosion vaut plusieurs coups ordinaires.',
  spider: 'Ses toiles ralentissent vos héros au sol. Le feu en vient vite à bout.',
  orc: 'Solide et en armure. Le canon et les mages font mieux que les flèches.',
  skel_archer: 'Il tire de loin, et ses os cèdent à la lumière. Les sorts qui couvrent tout l’écran l’atteignent toujours.',
  imp: 'Il vole assez bas pour vos héros au sol, mais il ne s’arrête pas pour eux.',
  orc_shaman:
    'Il soigne les ennemis proches. Lancez vos sorts dès qu’il arrive : plus il vit, plus le groupe tient. Un gel ou un étourdissement interrompt ses soins.',
  treant: 'Enflammez-le : la brûlure bloque sa régénération, et il y est faible.',
  cultist:
    'Ses voisins encaissent mieux tant qu’il est près d’eux. Il reste loin : les sorts qui couvrent tout l’écran l’atteignent toujours.',
  wraith: 'Sacré, feu, glace, peu importe : tout sauf les armes ordinaires.',
  dark_knight: 'En armure, et ses coups sont lourds. La foudre le perce.',
  troll: 'Beaucoup de vie, et elle revient. Brûlez-le, ou gardez le sort d’Ombre pour lui.',
  golem: 'Le plus lent des ennemis ordinaires, et très solide. Vos tireurs ont tout leur temps.',
  drake: 'Il crache du feu et vole haut. La glace est votre meilleure arme.',
  rat: 'Les rats viennent en nombre, et vite. Un héros au coup large en couche plusieurs à la fois.',
  sporeux: 'Il se répare sans cesse : brûlez-le, ou achevez-le vite. Le poison lui fait peu d’effet.',
  crabe: 'Une armure, très tôt dans la partie. Gaspard ou un mage en viennent à bout.',
  harpie: 'Hors de portée de vos héros au sol, et rapide. Gardez des tireurs et des sorts pour elle.',
  sanglier: 'Il charge, mais un héros au sol l’arrête. Un gel ou un piège brisent son élan.',
  gnoll: 'Ne le laissez pas à moitié mort : c’est là qu’il est le plus dangereux.',
  momie: 'Attendez qu’elle se relève avant de lancer un gros sort : à terre, rien ne la blesse.',
  gargouille: 'Elle vole et porte une armure, mais assez bas pour vos héros au sol. L’arcane la brise.',
  naga: 'Il tire de loin vers vos héros au sol. Vos tireurs et vos sorts l’atteignent sans danger.',
  minotaure: 'Il charge, puis il enrage. Gardez un étourdissement pour son arrivée au mur.',
  feufollet: 'Une bombe qui vole, sans s’arrêter pour vos héros. Abattez-le loin du mur.',
  mimique: 'Il est lent, solide, et rapporte une fortune : un vol de Merle vaut de l’or.',
  vampire: 'Plus il frappe, plus il guérit. Le sacré le blesse davantage ; le gel l’empêche de se soigner.',
  chevalier_givre: 'Ses coups engourdissent vos héros. Le feu ignore son armure et le blesse davantage.',
  oeil: 'Il flotte haut et vide votre réserve. Une priorité pour vos tireurs et pour la foudre.',
  belier: 'Redoutable contre le mur, ordinaire contre un héros. Arrêtez-le avant la porte, et brûlez-le.',
  pyromancien: 'Fragile, mais il tire de très loin. Les sorts qui couvrent tout l’écran l’atteignent toujours.',
  hydre: 'Elle guérit sans cesse et encaisse longtemps. Une brûlure l’empêche de se régénérer, et le feu est sa faiblesse.',
  scorpion: 'Solide et en armure, mais sans aucune ruse. La glace le blesse et vos mages n’ont pas peur de sa carapace.',
  tambour: 'Il ne frappe pas fort, mais ses voisins avancent et frappent mieux grâce à lui. À abattre en premier.',
  yeti: 'Il ralentit vos héros et guérit tout seul. Une brûlure arrête sa guérison, et le feu est sa faiblesse.',
  ange_dechu: 'Il vole assez bas pour vos héros au sol. Blessé, il enrage : achevez-le d’un coup de lumière.',
  golem_lave: 'Ses épines blessent vos héros au sol. Laissez faire la glace, les héros des tours et la baliste : il résiste au feu du canon et des mines.',
  rodeur: 'Rapide, et il esquive parfois les armes ordinaires. Le sacré le touche à chaque fois.',
  archimage: 'Il protège ses voisins et sa barrière arrête un gros coup. Usez-la d’abord avec des flèches.',
  manticore: 'Elle fond sur le mur sans s’arrêter. Assez basse pour vos héros au sol ; la foudre la cloue.',
  dragon_os: 'Il tire de haut et revient une fois à la vie. Gardez un second sort pour son retour.',
  bourreau: 'En armure, puis enragé : ne le laissez pas atteindre vos héros à moitié vivant.',
  colosse_cristal: 'Le seul à craindre les armes ordinaires. Usez sa barrière avec des flèches, puis frappez.',
  elementaire: 'Il flotte à portée de vos héros au sol, mais il tire de loin. Le poison le dissout.',
  cyclope: 'Ses rochers partent de très loin. Le poison le ronge pendant qu’il avance.',
  garde_demon: 'Plus solide qu’un chevalier, et furieux une fois blessé. La glace passe son armure.',
  horreur: 'Elle esquive, guérit et brûle votre mana. Du sacré, une brûlure, et aucun sort gardé trop longtemps.',
  gorrak:
    'Son armure affaiblit les flèches. Gaspard en ignore une partie, et son sort l’ignore tout entière. Le poison le blesse davantage.',
  arachnea: 'Sa toile étourdit même les héros des tours : ils n’attaquent plus, mais leurs sorts restent à vos ordres.',
  fenryr: 'Le plus rapide des boss. Un héros solide au sol, et du feu.',
  necrothus: 'Il tire de loin sur vos héros au sol, et ses âmes frappent le château. Gardez un soin et un bouclier.',
  titanoth: 'Une montagne de vie, mais très lente : la glace et vos tireurs ont le temps de faire leur travail.',
  vharaxis: 'Il vole, mais assez bas pour vos héros au sol. Son souffle blesse tous ceux qui sont devant lui.',
  malgorth: 'Trois attaques spéciales. Auguste, Séraphine et les autres héros d’élément sacré sont faits pour lui.',
};

/** Attaques d'un boss, avec leurs chiffres. */
const attacks = (b: BossDef): Block[] =>
  b.skills.flatMap((k) => [h(BOSS_SKILL[k].name, k, 'horn'), ul(...BOSS_SKILL[k].text(b.id, foe))]);

const foePage = (e: EnemyDef | BossDef): Page => {
  const boss = e.traits.includes('boss'),
    b = boss ? (e as BossDef) : undefined,
    tr = keys.filter((t) => e.traits.includes(t));
  return {
    id: 'foe:' + e.id,
    name: e.name,
    pic: { atlas: 'faces', frame: e.id, slot: boss ? 'mythique' : 'commun' },
    sub: b ? b.title : e.desc,
    words: `ennemi monstre créature ${tr.map((t) => TRAITS[t][0]).join(' ')} ${b ? 'boss titan chef' : ''} ${e.weak ? 'faible ' + ELEMENT[e.weak].name : ''}`,
    group: boss ? 'Les sept boss' : 'Les cinquante-deux ennemis',
    hidden: () => !met(e.id),
    blocks: () => {
      const w0 = Math.max(e.from, S().best + 1),
        good = e.weak ? HEROES.filter((d) => d.element === e.weak) : [],
        helps = known(BOSSES.filter((q) => MINIONS[q.id]?.[0] === e.id));
      return [
        {
          k: 'stage',
          unit: e.id,
          env: envForWave(e.from).id,
          size: e.h,
          l: [
            ['Première vague', String(e.from)],
            ['Faible', e.weak ? `[[elem:${e.weak}]]` : 'Rien', e.weak && GOOD],
            ['Résiste', e.resist ? `[[elem:${e.resist}]]` : 'Rien', e.resist && BAD],
            ['Vitesse', pace(e.speed)],
            [
              'Attaques par seconde',
              e.traits.includes('explode') ? 'Une seule attaque : son explosion' : full(() => dec(e.rate, 2)),
            ],
            ['Portée', e.range ? `${e.range} points environ` : 'Au contact'],
            ...((e.alt ? [['Altitude', `${e.alt} points`]] : []) as Row[]),
          ],
        },
        ...when(b, p(`« ${e.desc} »`)),
        note(HINT[e.id]),
        ...when(
          tr.length || b,
          h('Particularités', 'traits', 'boss'),
          ul(
            ...tr.map((t) => `**${TRAITS[t][0]}.** ${TRAITS[t][2]()[0]} [[traits#${t}|En savoir plus]]`),
            ...(b ? [`**Boss.** Rien ne l’étourdit ni ne le repousse. Le gel ne le retient que ${sec(FREEZE_BOSS)}.`] : []),
          ),
        ),
        ...(b
          ? [
              h('Ses attaques spéciales', 'attaques', 'horn'),
              p(
                `La première arrive ${BOSS.first} s après que le boss est entré tout entier à l’écran. Les suivantes viennent à tour de rôle, toutes les ${sec(BOSS.every)}, ou toutes les ${BOSS.rageEvery} s quand il enrage, sous ${pc(BOSS.rage)} de vie. Le temps qu’il passe à frapper ne compte pas : au contact, elles s’espacent. [[boss-regles|Toutes les règles des boss]]`,
              ),
              ...attacks(b),
            ]
          : []),
        h('Selon la vague', 'vague', 'stats'),
        calc(
          b
            ? [
                {
                  label: 'Vague',
                  options: Array.from({ length: 6 }, (_, i) => String(b.from + i * BOSS.cycle)),
                  value: Math.min(5, Math.max(0, Math.ceil((w0 - b.from) / BOSS.cycle))),
                },
              ]
            : [
                { label: 'Vague', min: e.from, max: 300, value: w0, steps: [1, 10] },
                { label: 'Genre', options: ['Ordinaire', 'Élite'], value: 0 },
              ],
          ([v, el]) => {
            const w = b ? b.from + v * BOSS.cycle : v,
              f = foeAt(e, w, !b && el === 1);
            return [
              kv([
                ['Vie', n(f.hp)],
                [e.traits.includes('explode') ? 'Dégâts de l’explosion' : 'Dégâts par coup', n(f.dmg)],
                ['Or, sans bonus', full(() => dec(f.gold, 0))],
                ['Or, avec vos bonus', full(() => dec(f.gold * army().gold, 0))],
              ]),
              ...when(!b && el === 1 && w < ELITE.from, note(`Aucune élite n’apparaît avant la vague ${ELITE.from}.`)),
            ];
          },
        ),
        h('Où le croiser', 'ou', 'map'),
        b
          ? p(
              `Aux vagues ${[0, 1, 2].map((i) => b.from + i * BOSS.cycle).join(', ')}, et ainsi de suite, toutes les ${BOSS.cycle} vagues.`,
            )
          : p(
              `À partir de la vague ${e.from}. Prochaines vagues où il apparaît : ${next(e.id, w0)}.${helps.length ? ` ${foes(helps)} l’appelle${helps.length > 1 ? 'nt' : ''} aussi en renfort.` : ''}`,
            ),
        ...when(
          good.length,
          h('Les bons héros', 'heros', 'helmet'),
          cards(
            ...good.map((d) => ({
              to: `hero:${d.id}`,
              note: S().heroes[d.id] ? 'Recruté' : d.unlockWave <= 1 ? 'Dès le début' : `Après la vague ${d.unlockWave - 1}`,
            })),
          ),
        ),
      ];
    },
  };
};
/** Prochaines vagues où l'ennemi se montre, à partir de `w`, renforts d'un boss compris. */
function next(id: string, w: number) {
  const o: number[] = [];
  for (let i = w; i < w + 120 && o.length < 4; i++)
    if (buildWave(i).some((s) => s.def.id === id || MINIONS[s.def.id]?.[0] === id)) o.push(i);
  return o.length ? o.join(', ') : 'aucune dans les 120 suivantes';
}

const unknown = (x: number) =>
  x > 1
    ? `${x} ennemis sont encore inconnus. Ils s’ajoutent ici dès que vous les croisez en bataille.`
    : 'Un ennemi est encore inconnu. Il s’ajoute ici dès que vous le croisez en bataille.';

export const FOES: Page[] = [
  {
    id: 'lire-fiche',
    name: 'Connaître son ennemi',
    pic: ic('boss'),
    sub: 'Ceux que vous avez croisés, et comment lire leur fiche.',
    words: 'bestiaire ennemis monstres liste créatures',
    blocks: () => [
      you(['Ennemis et boss déjà croisés', `${known(ALL).length} / ${ALL.length}`]),
      p(
        'Un ennemi reste **inconnu**, ici comme au bestiaire, tant que vous ne l’avez pas croisé en bataille. Ensuite, il a sa page : ses faiblesses, ses particularités, ses chiffres vague par vague, et les héros de l’élément qu’il craint.',
      ),
      kv([
        ['Faible', `Cet élément lui fait ×${full(() => dec(RULES.weak, 1))} dégâts`],
        ['Résiste', `Cet élément ne lui fait que ×${full(() => dec(RULES.resist, 1))} dégâts`],
        ['Vitesse', 'En points par seconde, à 8 % près'],
        ['Portée', 'Distance, en points, à laquelle il s’arrête devant le mur. Il s’approche un peu plus d’un héros'],
      ]),
      ...when(
        known(ENEMIES).length,
        table(
          ['Ennemi', 'Dès la vague', 'Faible', 'Résiste', 'Particularités'],
          known(ENEMIES).map((e) => [
            `[[foe:${e.id}]]`,
            String(e.from),
            e.weak ? ELEMENT[e.weak].name : 'Rien',
            e.resist ? ELEMENT[e.resist].name : 'Rien',
            keys
              .filter((t) => e.traits.includes(t))
              .map((t) => `[[traits#${t}|${TRAITS[t][0]}]]`)
              .join(', ') || 'Aucune',
          ]),
          [0.28, 0.14, 0.15, 0.15, 0.28],
        ),
      ),
      ...when(known(ENEMIES).length < ENEMIES.length, note(unknown(ENEMIES.length - known(ENEMIES).length), 'lock')),
      h('Ils grandissent avec les vagues', 'croissance', 'wave'),
      p('Vie, dégâts et or augmentent à chaque vague. Vitesse, portée et cadence ne changent jamais. Par rapport à la vague 1 :'),
      table(
        ['Vague', 'Vie', 'Dégâts', 'Or'],
        [10, 25, 50, 75, 100, 150].map((w) => {
          const a = foeAt(ENEMIES[0], w),
            z = foeAt(ENEMIES[0], 1),
            x = (v: number) => `×${full(() => dec(v, 1))}`;
          return [String(w), x(a.hp / z.hp), x(a.dmg / z.dmg), x(a.gold / z.gold)];
        }),
        [0.25, 0.25, 0.25, 0.25],
      ),
      go('statistiques', 'Ouvrir le bestiaire', 1),
    ],
  },
  {
    id: 'traits',
    name: 'Les particularités des ennemis',
    pic: ic('up_hero'),
    sub: 'Ce qui rend chaque ennemi différent, et comment y répondre.',
    words: 'trait capacité pouvoir spécial ennemi',
    secret: (t) => !known(ALL).some((e) => e.traits.includes(t as Trait)),
    blocks: () => {
      const l = keys.filter((t) => known(ALL).some((e) => e.traits.includes(t))),
        x = keys.length - l.length;
      return [
        ...l.flatMap((t): Block[] => [
          h(TRAITS[t][0], t, TRAITS[t][1]),
          ul(...TRAITS[t][2]()),
          kv([['Qui ?', foes(ALL.filter((e) => e.traits.includes(t)))]]),
        ]),
        ...when(
          x,
          note(
            `${x > 1 ? `${x} particularités restent à découvrir` : 'Une particularité reste à découvrir'} : elles s’ajoutent ici dès que vous croisez un ennemi qui les porte.`,
            'lock',
          ),
        ),
      ];
    },
  },
  {
    id: 'elites',
    name: 'Les élites',
    pic: ic('trophy'),
    sub: 'Plus grandes, rougies, et bien mieux payées.',
    words: 'élite rouge rare champion fort',
    blocks: () => [
      p(
        `À partir de la vague ${ELITE.from}, tout ennemi ordinaire peut arriver en version **élite**. Elle est plus grande, rougie, et porte une jauge de vie dès son arrivée. Les boss, leurs renforts et les créatures nées d’une autre ne sont jamais des élites.`,
      ),
      kv([
        ['Vie', `×${ELITE.hp}`],
        ['Dégâts', `×${full(() => dec(ELITE.dmg, 1))}`],
        ['Or', `×${ELITE.gold}`],
      ]),
      table(
        ['Vague', 'Chances, pour chaque ennemi'],
        [ELITE.from, 25, 50, 75, 100].map((w) => [w === 100 ? '100 et plus' : String(w), pc(eliteChance(w))]),
        [0.4, 0.6],
      ),
      p('Comme chaque vague est toujours la même, ses élites aussi : l’[[explorateur]] les compte.'),
      note('Une élite n’est pas un boss : on peut l’étourdir, la geler et la repousser.'),
    ],
  },
  ...ENEMIES.map(foePage),
];

const SKILLS = Object.keys(BOSS_SKILL) as BossSkill[];
/** Attaque d'au moins un boss déjà croisé. */
const shown = (k: BossSkill) => known(BOSSES).some((b) => b.skills.includes(k));

export const BOSS_PAGES: Page[] = [
  {
    id: 'boss-regles',
    name: 'Affronter un boss',
    pic: ic('boss'),
    sub: 'Toutes les dix vagues, un titan marche sur le château.',
    words: 'boss titan chef vague 10 20 30 rage enragé',
    blocks: () => {
      const nb = Math.floor(S().best / 10) * 10 + 10,
        b = bossForWave(nb);
      return [
        p(
          `Chaque vague qui finit par 0 est une vague de boss. Il y a ${BOSSES.length} boss, puis le cycle recommence : le premier revient à la vague 80, et ainsi de suite.`,
        ),
        you(['Prochain boss', `${foe(b.id)}, vague ${nb}`], ['Boss terrassés', n(S().stats.bosses)]),
        table(
          ['Boss', 'Vagues', 'Faible', 'Résiste'],
          BOSSES.map((q) => [
            foe(q.id),
            [0, 1, 2].map((i) => q.from + i * BOSS.cycle).join(', '),
            !met(q.id) ? '?' : q.weak ? `[[elem:${q.weak}]]` : 'Rien',
            !met(q.id) ? '?' : q.resist ? `[[elem:${q.resist}]]` : 'Rien',
          ]),
          [0.28, 0.32, 0.2, 0.2],
        ),
        h('Les règles des boss'),
        ul(
          'Il arrive vers le milieu de la vague. Son nom s’affiche quand il se met en route, un peu avant qu’on le voie.',
          `Première attaque spéciale ${BOSS.first} s après qu’il est entré tout entier à l’écran, puis toutes les ${sec(BOSS.every)}.`,
          `Sous ${pc(BOSS.rage)} de vie, il **enrage** : ses attaques reviennent toutes les ${BOSS.rageEvery} s, et certaines sont plus fortes.`,
          'Le temps qu’il passe à frapper ne compte pas dans cette attente : occupé par un héros ou par le mur, il lance moins d’attaques spéciales.',
          'Rien ne l’étourdit, ne le repousse, ne l’envoûte ni ne le fait fuir. Les sorts de gel et de sommeil le retiennent à peine.',
          'Brûlures, poisons et ralentissements marchent sur lui. Les ralentissements ne retardent pas ses attaques spéciales.',
          'Il vient avec une escorte, en général moins nombreuse qu’une vague ordinaire.',
          'L’abattre ne suffit pas : la vague se gagne quand son escorte et ses renforts sont tombés aussi.',
          `À son retour, sa vie est multipliée par ${[1, 2, 3].map((i) => full(() => dec(1 + BOSS.again * i, 1))).join(', puis par ')}, et ainsi de suite, en plus de la croissance habituelle.`,
        ),
        h('Ce qu’il rapporte'),
        ul(
          `La prime de vague est multipliée par ${BOSS.gold}.`,
          'Toujours un objet : rare ou mieux la première fois.',
          'Des cristaux à chaque victoire ; des gemmes et de la poussière d’étoile la première fois. Détail : [[recompenses]].',
        ),
        h('Se préparer'),
        ol(
          'Une fois que vous l’avez croisé, sa page dit sa faiblesse : placez les héros du bon élément.',
          `Renforcez le bonus contre les boss : [[tal:t_boss]], les passifs ${whose((d) => d.passiveId === 'bossDmg')}, et certains [[bonus-equip|équipements]].`,
          'Gardez un soin ou un bouclier pour la fin du combat.',
          'N’oubliez pas l’escorte : elle se bat aussi.',
        ),
        cards('boss-attaques', 'recompenses', 'conseiller'),
      ];
    },
  },
  {
    id: 'boss-attaques',
    name: 'Les attaques spéciales des boss',
    pic: ic('horn'),
    sub: 'Huit attaques, et qui les utilise.',
    words: 'attaque spéciale boss frappe invocation toile hurlement souffle âmes météore rocher',
    secret: (k) => !shown(k as BossSkill),
    blocks: () => [
      p('Les dégâts sont donnés en part des **dégâts par coup** du boss, que sa page indique pour chaque vague.'),
      ...SKILLS.filter(shown).flatMap((k): Block[] => [
        h(BOSS_SKILL[k].name, k, 'horn'),
        ul(...BOSS_SKILL[k].text()),
        kv([['Utilisée par', foes(BOSSES.filter((b) => b.skills.includes(k)))]]),
      ]),
      ...when(
        !SKILLS.every(shown),
        note(
          `${SKILLS.some(shown) ? 'D’autres attaques restent à découvrir' : 'Ces attaques restent à découvrir'} : chacune s’ajoute ici dès que vous croisez un boss qui l’utilise.`,
          'lock',
        ),
      ),
      note('Le nom de l’attaque s’affiche à l’écran quand le boss la prépare.'),
    ],
  },
  ...BOSSES.map(foePage),
];

// ------------------------------------------------------------------ vagues et territoires
const ENV_TEXT: Record<string, string> = {
  prairie: 'Des collines vertes, des pétales dans le vent, et tout ce que vous avez juré de défendre.',
  automne: 'Une forêt rousse où les feuilles ne cessent de tomber.',
  desert: 'Du sable, du vent, et de l’ambre sous les dunes.',
  neige: 'Un froid à fendre la pierre, et des cristaux purs sous la glace.',
  marais: 'La brume y garde ses secrets, et parfois les voyageurs.',
  cendres: 'Le sol y fume encore. Rien n’y pousse, sauf la colère.',
};
const envPage = (i: number): Page => {
  const e = ENVS[i],
    a = i * 10 + 1;
  return {
    id: 'env:' + e.id,
    name: e.name,
    pic: ic('map'),
    sub: `Vagues ${a} à ${a + 9}, puis de nouveau toutes les ${ENVS.length * 10} vagues.`,
    words: 'territoire décor région carte lieu',
    group: 'Les six territoires',
    blocks: () => [
      { k: 'pic', env: e.id },
      p(ENV_TEXT[e.id]),
      kv([
        ['Première visite', `Vague ${a}`],
        ['Boss de la première visite', foe(bossForWave(a + 9).id)],
        [
          'Colonies',
          COLONIES.filter((c) => c.env === e.id)
            .map((c) => `[[col:${c.id}]] (vague ${c.unlock} gagnée)`)
            .join(', ') || 'Aucune',
        ],
        [
          'Ennemis qui y apparaissent pour la première fois',
          foes(ENEMIES.filter((q) => envForWave(q.from).id === e.id)) || 'Aucun',
        ],
      ]),
      you(['Territoire atteint', S().best + 1 >= a ? 'Oui' : `Pas encore : gagnez la vague ${a - 1}`]),
      note('Le décor ne change aucune règle : mêmes vitesses, mêmes dégâts.'),
    ],
  };
};

/** Composition d'une vague : chaque ennemi, son nombre, ses élites, et ses chiffres. */
export function roster(w: number) {
  const m = new Map<string, { n: number; elite: number }>();
  for (const s of buildWave(w)) {
    const q = m.get(s.def.id) ?? { n: 0, elite: 0 };
    q.n++;
    if (s.elite) q.elite++;
    m.set(s.def.id, q);
  }
  return [...m].map(([id, q]) => ({ id, ...q })).sort((a, b) => b.n - a.n);
}

export const WAVES: Page[] = [
  {
    id: 'explorateur',
    name: 'L’explorateur de vagues',
    pic: ic('wave'),
    sub: 'Choisissez une vague : qui vous attend, à l’avance.',
    words: 'composition vague prévision ennemis prochain liste simulateur',
    blocks: () => [
      p(
        'Une vague contient toujours les mêmes ennemis. Voici qui vous attend, avec leur vie et leurs dégâts à cette vague. De ceux que vous n’avez jamais croisés, vos éclaireurs ne rapportent que le nombre.',
      ),
      calc([{ label: 'Vague', min: 1, max: 500, value: S().wave, steps: [1, 10] }], ([w]) => {
        const l = roster(w),
          boss = isBossWave(w),
          call = boss && met(bossForWave(w).id) ? MINIONS[bossForWave(w).id] : undefined,
          tot = l.reduce((a, q) => a + q.n, 0),
          gold = buildWave(w).reduce(
            (a, s) =>
              a +
              foeAt(s.def, w, s.elite).gold +
              (s.def.traits.includes('split') ? RULES.split * RULES.splitPart * foeAt(s.def, w).gold : 0),
            0,
          ),
          prime = waveBonusGold(w) * (boss ? BOSS.gold : 1);
        return [
          kv([
            ['Territoire', `[[env:${envForWave(w).id}]]`],
            ['Ennemis', `${tot}${boss ? ', boss compris' : ''}`],
            ...((call
              ? [['Renforts', `${call[1]} à ${call[1] + SKILL.summon.rage} à chaque appel du boss : ${foe(call[0])}`]]
              : []) as Row[]),
            ['Or à gagner, avec vos bonus', `environ ${n((gold + prime) * army().gold)}`],
          ]),
          table(
            ['Ennemi', 'Nombre', 'Vie', 'Dégâts', 'Faible'],
            l.map((q) => {
              const d = ENEMY[q.id],
                f = foeAt(d, w),
                many = `${q.n}${q.elite ? `, dont ${q.elite} élite${q.elite > 1 ? 's' : ''}` : ''}`;
              return met(q.id)
                ? [foe(q.id), many, n(f.hp), n(f.dmg), d.weak ? `[[elem:${d.weak}]]` : 'Rien']
                : ['Inconnu', many, '?', '?', '?'];
            }),
            [0.3, 0.24, 0.17, 0.14, 0.15],
          ),
        ];
      }),
      p(
        'Les chiffres sont ceux d’un ennemi ordinaire. Ceux d’une élite : [[elites]]. Les renforts d’un boss et les créatures nées d’une autre ne sont pas dans le nombre d’ennemis.',
      ),
    ],
  },
  {
    id: 'vagues-regles',
    name: 'Comment une vague est composée',
    pic: ic('horn'),
    sub: 'Groupes, nouveautés, élites et boss.',
    words: 'composition nombre famille groupe difficulté infini fin',
    blocks: () => [
      ul(
        `Une vague réunit une à cinq espèces, en plus du boss. Après la vague 20, il y en a presque toujours trois ou quatre ; à partir de la vague ${HORDE.from}, quatre ou cinq.`,
        'Une nouvelle espèce est mise à l’honneur jusqu’à l’arrivée de la suivante, quatre vagues au plus.',
        'Les ennemis viennent par groupes d’une même espèce. Les plus puissants viennent seuls ou presque.',
        `En général, plus la vague est haute, plus les ennemis sont nombreux, jusqu’à ${WAVE_MAX} environ. Une vague d’ennemis puissants en compte beaucoup moins.`,
        `À partir de la vague ${HORDE.from}, des troupes légères escortent toujours les grands monstres.`,
        'Les groupes se suivent de plus en plus près.',
        `Dès la vague ${ELITE.from}, des [[elites]] s’y glissent.`,
        'Toutes les dix vagues : un [[boss-regles|boss]] et son escorte.',
      ),
      table(
        ['Vague', 'Ennemis', 'Espèces'],
        [1, 5, 9, 15, 25, 35, 45, 55, 75, 95, 125, 155, 185].map((w) => {
          const l = roster(w);
          return [String(w), String(l.reduce((a, q) => a + q.n, 0)), foes(l.map((q) => ENEMY[q.id]))];
        }),
        [0.14, 0.16, 0.7],
      ),
      p(
        `**Les vagues n’ont pas de fin.** Après la vague ${Math.max(...ENEMIES.map((e) => e.from))}, plus aucune espèce ni aucun boss nouveau. Passé la vague 90 environ, le nombre d’ennemis n’augmente presque plus : c’est leur force qui grandit.`,
      ),
      cards('explorateur', 'recompenses', 'elites'),
    ],
  },
  {
    id: 'recompenses',
    name: 'Les récompenses, vague par vague',
    pic: ic('chest'),
    sub: 'Or, gemmes, cristaux, poussière d’étoile et objets.',
    words: 'gain butin loot prime première fois objet chance drop',
    blocks: () => [
      calc([{ label: 'Vague', min: 1, max: 500, value: S().wave, steps: [1, 10] }], ([w]) => {
        const boss = isBossWave(w),
          luck = REWARD.luck(w),
          ch = (floor: 'commun' | 'rare') =>
            odds(luck, floor)
              .filter(([, q]) => q > 0)
              .reverse()
              .map(
                ([r, q]) =>
                  `${r === 'epique' ? 'épique' : r === 'legendaire' ? 'légendaire' : r} ${full(() => `${dec(q * 100, 1)} %`)}`,
              )
              .join(', ');
        return [
          kv(
            [
              ['Prime de vague, avec vos bonus', `${n(Math.round(waveBonusGold(w) * army().gold * (boss ? BOSS.gold : 1)))} or`],
              ['Gemmes', n(REWARD.firstGems(w))],
              ['Cristaux', REWARD.firstCrystals(w) ? n(REWARD.firstCrystals(w)) : 'Aucun'],
              ['Poussière d’étoile', REWARD.firstStardust(w) ? n(REWARD.firstStardust(w)) : 'Aucune'],
              [
                'Objet',
                boss
                  ? 'Un, à coup sûr'
                  : w === REWARD.dropFrom
                    ? 'Un, à coup sûr'
                    : w < REWARD.dropFrom
                      ? 'Aucun'
                      : `${pc(REWARD.drop)} de chances`,
              ],
              ...((w >= REWARD.dropFrom ? [['Rareté de l’objet', ch(boss ? 'rare' : 'commun')]] : []) as Row[]),
            ],
            'La première fois',
          ),
          kv(
            [
              ['Prime de vague', 'La même'],
              ['Gemmes et poussière d’étoile', 'Aucune'],
              ['Cristaux', REWARD.againCrystals(w) ? n(REWARD.againCrystals(w)) : 'Aucun'],
              ['Objet', boss ? 'Un, à coup sûr' : w < REWARD.dropFrom ? 'Aucun' : `${pc(REWARD.drop)} de chances`],
              ...((w >= REWARD.dropFrom ? [['Rareté de l’objet', ch('commun')]] : []) as Row[]),
            ],
            'Les fois suivantes',
          ),
        ];
      }),
      h('Les règles'),
      ul(
        `Objet : aucun avant la vague ${REWARD.dropFrom}, un à coup sûr la première fois qu’elle est gagnée, puis ${pc(REWARD.drop)} de chances par victoire. Un boss en donne toujours un.`,
        `Gemmes : ${REWARD.firstGems(1)} par vague inédite, bien plus pour un boss.`,
        'Cristaux : aux vagues inédites qui finissent par 5, et contre les boss.',
        'Poussière d’étoile : contre les boss, la première fois.',
        '[[tal:t_loot]] améliore la rareté des objets. Vos chances actuelles en tiennent compte.',
      ),
      p(
        `En cas de défaite : ${pc(REWARD.defeat)} de la prime d’une vague ordinaire, même contre un boss, et l’or déjà ramassé. Voir [[defaite]].`,
      ),
      cards('obtenir', 'res:gems', 'res:crystals'),
    ],
  },
  ...ENVS.map((_, i) => envPage(i)),
];
