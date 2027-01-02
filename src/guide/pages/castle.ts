import {
  MACHINES,
  MULTISHOT,
  TIER_ARCHERS,
  TIER_LEVELS,
  TIER_SLOTS,
  archerRate,
  critChance,
  manaMax,
  manaRegen,
  mineCount,
} from '../../config/balance';
import { TIER_NAMES, UPGRADES, UpgradeDef } from '../../data/upgrades';
import { upgradeMax } from '../../systems/economy';
import { S } from '../../systems/save';
import { bonuses, tier, up } from '../../systems/stats';
import { dec, full } from '../../utils/format';
import { Block, Page, calc, cards, go, h, ic, kv, note, p, table, ul, when, you } from '../types';
import { GOOD, n, pc, plural, price, et, who, whose } from '../words';

const GROUP: Record<UpgradeDef['group'], string> = {
  chateau: 'Château',
  archers: 'Archers',
  defenses: 'Défenses',
  armee: 'Armée',
};
/** Onglet du menu Améliorations où se trouve chaque groupe. */
const TAB: UpgradeDef['group'][] = ['chateau', 'archers', 'defenses', 'armee'];
const passives = (...k: string[]) => whose((d) => k.includes(d.passiveId));

/** Niveaux du château qui ajoutent des postes de garde. */
const MORE_SLOTS = TIER_LEVELS.filter((_, i) => i && TIER_SLOTS[i] > TIER_SLOTS[i - 1]);
/** Ce que chaque amélioration fait vraiment, et ce qui s'y ajoute. */
const MORE: Record<string, () => Block[]> = {
  castle: () => [
    p(
      'La vie du château est votre vie : à zéro, la vague est perdue. Ce niveau décide aussi de l’[[apparences|apparence du château]], donc du nombre de postes et d’archers.',
    ),
    ul(
      `Sa vie profite aussi de [[tal:t_wall]] et des passifs ${passives('castleHp')}.`,
      'Le bouclier d’[[hero:aldric]] et tous les soins du château se calculent sur la vie maximale : un château plus solide les renforce aussi.',
    ),
  ],
  regen: () => [
    p('Les maçons réparent le mur pendant toute la bataille, sans rien demander.'),
    ul(
      `S’y ajoutent les passifs ${passives('regen')}. La synergie des [[cls:guerisseur|guérisseurs]] et le passif ${passives('healing')} renforcent le tout.`,
      'La réparation est une part de la vie maximale : elle grandit avec le château.',
    ),
  ],
  mana: () => [
    p(`La réserve de mana est partagée par tous vos sorts. Chaque niveau ajoute ${n(manaMax(1) - manaMax(0))} points.`),
    ul(
      `S’y ajoutent les passifs ${passives('mana')}.`,
      'Comme la réserve est pleine au départ, c’est autant de sorts en plus dès le début de la vague.',
    ),
  ],
  manaRegen: () => [
    p(`Le mana revient en continu. Chaque niveau ajoute ${full(() => dec(manaRegen(1) - manaRegen(0), 2))} point par seconde.`),
    ul(`[[tal:t_mana]] et le passif ${passives('manaRegen')} multiplient le tout.`, 'Plus la bataille est longue, plus cette amélioration compte.'),
  ],
  arrow: () => [
    p('Les dégâts de chaque flèche tirée par les [[archers]]. Aux tout premiers niveaux, c’est l’amélioration la plus rentable. Ensuite, un [[up:archers|archer de plus]] rapporte davantage, tant que le château a la place.'),
    ul(
      'Niveau 20 : flèches plus grandes, avec une traînée. Niveau 50 : aspect de feu. Niveau 100 : aspect de glace. C’est un changement d’**aspect** : les dégâts restent physiques.',
      `S’y ajoutent [[tal:t_archer]], la [[col:caserne]] et les bonus de dégâts « pour tous » (${who((d) => d.passiveId === 'allDmg')}, [[cls:legendaire|deux légendaires]]).`,
    ),
  ],
  rate: () => [
    p(
      `Le nombre de tirs de chaque archer. Chaque niveau ajoute ${pc(archerRate(1) / archerRate(0) - 1)} de la cadence de départ.`,
    ),
    ul(
      `S’y ajoutent les passifs ${passives('archerRate', 'rate')}.`,
      'Les héros archers ne sont pas concernés : voir [[cadence]].',
    ),
  ],
  archers: () => [
    p('Un archer de plus à chaque niveau. Le maximum dépend de la taille du château :'),
    table(
      ['Château', 'Archers au plus'],
      TIER_NAMES.map((t, i) => [`${t} (niveau ${TIER_LEVELS[i]})`, String(TIER_ARCHERS[i])]),
      [0.7, 0.3],
    ),
    ...when(
      up('archers') >= upgradeMax('archers') && tier() < 5,
      note('Votre rempart est plein. Agrandissez le château pour recruter de nouveau.'),
    ),
  ],
  multishot: () => [
    p(
      `À chaque tir, un archer a une chance de lâcher une deuxième flèche, sur le deuxième ennemi le plus avancé. ${pc(MULTISHOT)} de plus par niveau.`,
    ),
  ],
  ballista: () => [
    p('Une machine de siège qui transperce les ennemis alignés. Elle tire seule : voir [[machines]].'),
    ul(
      `Ses dégâts sont physiques, mais ignorent ${pc(MACHINES.bolt)} de l’armure.`,
      'La première construction la fait apparaître au pied du rempart.',
    ),
  ],
  cannon: () => [
    p('Il vise le groupe le plus serré et explose au milieu. Voir [[machines]].'),
    ul('Ses dégâts sont de **feu** : l’[[armure]] ne les arrête pas.', 'Il est lent, mais très utile contre les foules.'),
  ],
  bombs: () => [
    p('Elles attendent sous terre et explosent sous le premier ennemi **au sol** qui marche dessus. Voir [[machines]].'),
    table(
      ['Niveau', 'Mines par vague'],
      [1, 8, 16, 24, 32, 40].map((l) => [`${l}`, String(mineCount(l))]),
      [0.5, 0.5],
    ),
    p('Elles sont remplacées gratuitement à chaque vague.'),
  ],
  heroDmg: () => [
    p(
      'Un bonus pour **tous** vos héros, même ceux que vous recruterez plus tard. Il compte pour leurs attaques, leurs sorts d’attaque et leurs invocations, pas pour les soins, le bouclier ni la cadence.',
    ),
  ],
  heroHp: () => [
    p('Un bonus de vie pour tous vos héros. Il n’est utile qu’à ceux qui combattent au sol : les autres ne prennent aucun coup.'),
  ],
  crit: () => [
    p(`Les chances de [[critiques|coup critique]] de toute l’armée. ${pc(critChance(1) - critChance(0))} de plus par niveau.`),
    ul(`S’y ajoutent les passifs ${passives('crit')}, et [[cls:assassin|deux assassins]].`),
  ],
  gold: () => [
    p('Un bonus sur l’or des ennemis, des primes de vague et de la garnison pendant votre absence. Voir [[res:gold]].'),
    ul(
      'Il ne compte ni pour les colonies, ni pour le présent du roi, ni pour le troc.',
      'Plus il est acheté tôt, plus il rapporte.',
    ),
  ],
};

const upgradePage = (u: UpgradeDef): Page => ({
  id: 'up:' + u.id,
  name: u.name,
  pic: { frame: u.icon, slot: 'rare' },
  sub: u.note,
  words: `amélioration ${GROUP[u.group]} niveau prix`,
  group: GROUP[u.group],
  blocks: () => {
    const l = up(u.id),
      max = upgradeMax(u.id),
      b = bonuses(),
      locked = (u.unlock ?? 1) > S().best + 1,
      from = u.id === 'castle' || u.id === 'arrow' ? 1 : 0;
    return [
      ...MORE[u.id](),
      kv([
        ['Disponible', u.unlock ? `Une fois la vague ${u.unlock - 1} repoussée` : 'Dès le début'],
        ['Niveau maximum', u.id === 'archers' ? `${u.max}, selon la taille du château` : n(u.max)],
        ['Se paie en', '[[res:gold]]'],
      ]),
      you(
        ['Votre niveau', l >= max ? `${n(l)} (maximum actuel)` : n(l)],
        ['Effet', full(() => u.text(l, b))],
        ...(l < max
          ? ([
              [`Au niveau ${l + 1}`, full(() => u.text(l + 1, b)), GOOD],
              ['Prix', locked ? 'Pas encore disponible' : price(u.cost(l))],
            ] as [string, string, string?][])
          : []),
      ),
      h('Niveau par niveau', 'niveaux', 'stats'),
      calc([{ label: 'Niveau', min: Math.max(1, from), max: u.max, value: Math.max(1, from, l), steps: [1, 10] }], ([v]) => {
        let sum = 0;
        for (let i = l; i < v; i++) sum += u.cost(i).gold ?? 0;
        return [
          kv([
            ['Effet, avec vos bonus', full(() => u.text(v, b))],
            ['Effet, sans aucun bonus', full(() => u.text(v))],
            ...(v > from ? ([['Prix de ce niveau', price(u.cost(v - 1))]] as [string, string][]) : []),
            ...(v > l ? ([['Total depuis votre niveau', `${n(sum)} or`]] as [string, string][]) : []),
          ]),
        ];
      }),
      go('ameliorations', 'Ouvrir les améliorations', TAB.indexOf(u.group)),
    ];
  },
});

export const CASTLE: Page[] = [
  {
    id: 'ameliorations',
    name: 'Comment marchent les améliorations',
    pic: ic('anvil'),
    sub: 'De l’or contre de la puissance, pour toujours.',
    words: 'améliorer niveau acheter prix or permanent',
    blocks: () => [
      p(
        'Les améliorations se paient en [[res:gold|or]] et sont **définitives**. Elles comptent pour toutes vos batailles. Leur prix monte à chaque niveau.',
      ),
      ul(
        'Maintenez le bouton pour acheter plusieurs niveaux de suite.',
        'Le château et les flèches s’achètent aussi directement au camp.',
        'L’infobulle d’une carte donne l’effet du niveau suivant et le prix exact.',
      ),
      h('Les quinze améliorations'),
      table(
        ['Nom', 'Effet, au niveau 1 si vous ne l’avez pas', 'Chez vous'],
        UPGRADES.map((u) => [`[[up:${u.id}]]`, full(() => u.text(Math.max(1, up(u.id)), bonuses())), `niveau ${up(u.id)}`]),
        [0.28, 0.52, 0.2],
      ),
      h('Dans quel ordre ?'),
      ul(
        '**Château** et **flèches** d’abord : ils sont les moins chers et servent toujours.',
        `Visez les niveaux ${et(MORE_SLOTS.map(String))} du [[apparences|château]] : chacun ouvre des postes de garde, donc des héros en plus.`,
        '**Trésorerie** tôt : elle se rembourse pendant toute la partie.',
        '**Maîtrise des armes** dès que vos héros font plus de dégâts que vos archers.',
      ),
      go('ameliorations', 'Ouvrir les améliorations'),
    ],
  },
  {
    id: 'apparences',
    name: 'Les six apparences du château',
    pic: { atlas: 'faces', frame: 'castle0' },
    sub: 'Plus haut, plus fort, plus de monde.',
    words: 'évolution palier niveau tour forteresse bastion poste slot emplacement',
    blocks: () => {
      const t = tier(),
        l = up('castle');
      return [
        p(
          `À certains niveaux, le château change d’apparence. Il gagne alors de la place pour vos archers et, aux niveaux ${et(MORE_SLOTS.map(String))} seulement, des postes de garde pour vos héros.`,
        ),
        { k: 'looks' },
        table(
          ['Apparence', 'Niveau', 'Postes', 'Archers'],
          TIER_NAMES.map((q, i) => [q, String(TIER_LEVELS[i]), String(TIER_SLOTS[i]), String(TIER_ARCHERS[i])]),
          [0.46, 0.18, 0.18, 0.18],
        ),
        you(
          ['Votre château', `${TIER_NAMES[t]}, niveau ${l}`],
          ...(t < 5
            ? ([['Prochaine apparence', `${TIER_NAMES[t + 1]}, dans ${plural(TIER_LEVELS[t + 1] - l, 'niveau', 'niveaux')}`]] as [
                string,
                string,
              ][])
            : ([['Prochaine apparence', 'Aucune : c’est la dernière']] as [string, string][])),
        ),
        note('Pour remplir un nouveau poste, touchez-le au camp : voir [[placer]].'),
        cards('up:castle', 'up:archers', 'placer'),
      ];
    },
  },
  ...UPGRADES.map(upgradePage),
];
