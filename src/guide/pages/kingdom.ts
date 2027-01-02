import {
  CAPS,
  COLONY_HOURS,
  DAILY_HOURS,
  OFFLINE_CAP_H,
  OFFLINE_EFFICIENCY,
  OFFLINE_GOLD,
  OFFLINE_MIN_S,
  REWARD,
  TALENT_STEPS,
  daily,
  talentPoints,
  waveBonusGold,
} from '../../config/balance';
import { COLONIES, COLONY_MAX, ColonyDef } from '../../data/colonies';
import {
  EQUIPMENT,
  EQUIP_MAX,
  EquipBase,
  EquipSlot,
  EquipStat,
  RARITIES,
  STAT_NAME,
  equipCost,
  equipValue,
} from '../../data/equipment';
import { ENVS } from '../../data/environments';
import { RARITY } from '../../data/heroes';
import type { Cost, Resource } from '../../data/types';
import { TALENTS, TalentDef } from '../../data/upgrades';
import {
  CHESTS,
  RES,
  TOP_PICK,
  TRADES,
  colonyCap,
  colonyMult,
  colonyRate,
  dailyReady,
  models,
  odds,
  ownerOf,
  salvageValue,
} from '../../systems/economy';
import { S } from '../../systems/save';
import { army, tal, talentPointsSpent, talentPointsTotal } from '../../systems/stats';
import { dec, full, pct } from '../../utils/format';
import { Block, Page, Row, calc, cards, go, h, ic, kv, note, ol, p, table, ul, when, you } from '../types';
import { BAD, GOOD, cap, et, n, pc, plural, price, whose } from '../words';

const rar = RARITIES.map((r) => RARITY[r].name);
const SLOT: Record<EquipSlot, [one: string, many: string]> = {
  arme: ['Arme', 'Armes'],
  armure: ['Armure', 'Armures'],
  relique: ['Relique', 'Reliques'],
};
/** Ce que fait chaque bonus d'objet, et ses limites. */
const STAT: Record<EquipStat, string> = {
  dmg: 'Les attaques **et** les sorts d’attaque du héros frappent plus fort. Un sort qui ne blesse pas n’y gagne rien.',
  hp: 'Le héros encaisse plus. Utile seulement à ceux qui se battent au sol.',
  rate: 'Le héros attaque plus souvent. Ses sorts ne changent pas.',
  crit: `Ses coups et ses sorts ont plus de chances d’être critiques, jusqu’à ${pc(CAPS.crit)} en tout, hors sort de [[hero:vespera]].`,
  critDmg: 'Ses coups critiques font plus mal.',
  skill: 'Son sort est plus puissant.',
  cd: `Son sort revient plus vite. L’équipement peut retirer ${pc(CAPS.cd)} de la recharge au plus.`,
  boss: 'Il blesse davantage les boss.',
  gold: 'Toute l’armée gagne plus d’or tant que le héros est en poste.',
};
const bonus = (k: EquipStat, v: number) =>
  k === 'cd'
    ? `−${full(() => pct(v, 1))} de recharge`
    : `+${full(() => pct(v, 1))} ${k === 'gold' ? 'd’' : 'de '}${STAT_NAME[k]}`;
/** Les deux bonus d'un objet, à une rareté et un niveau donnés. */
const both = (b: EquipBase, r: (typeof RARITIES)[number], l: number) =>
  [bonus(b.stat, equipValue(b.value, r, l, b.stat)), ...(b.sub ? [bonus(b.sub, equipValue(b.subValue!, r, l, b.sub))] : [])].join(
    ', ',
  );

const itemPage = (b: EquipBase): Page => ({
  id: 'item:' + b.id,
  name: b.name,
  pic: { frame: b.icon, slot: b.min },
  sub: `${SLOT[b.slot][0]}. ${cap(both(b, b.min, 1))}.`,
  words: `objet équipement ${b.slot} ${STAT_NAME[b.stat]} ${b.sub ? STAT_NAME[b.sub] : ''}`,
  group: SLOT[b.slot][1],
  blocks: () => {
    const own = S().items.filter((i) => i.base === b.id),
      r0 = RARITIES.indexOf(b.min),
      ok = RARITIES.slice(r0),
      best = [...own].sort((x, y) => RARITIES.indexOf(y.rarity) - RARITIES.indexOf(x.rarity) || y.lvl - x.lvl)[0];
    return [
      kv([
        ['Emplacement', SLOT[b.slot][0]],
        ['Bonus principal', cap(STAT_NAME[b.stat])],
        ...((b.sub ? [['Bonus secondaire', cap(STAT_NAME[b.sub])]] : []) as Row[]),
        ['Existe à partir de la rareté', RARITY[b.min].name],
      ]),
      ul(STAT[b.stat], ...(b.sub ? [STAT[b.sub]] : [])),
      you(
        ['Exemplaires', own.length ? n(own.length) : 'Aucun', own.length ? GOOD : undefined],
        ...((best
          ? [
              ['Le meilleur', `${RARITY[best.rarity].name}, niveau ${best.lvl} : ${both(b, best.rarity, best.lvl)}`],
              [
                'Porté par',
                own
                  .map((i) => ownerOf(i.uid))
                  .filter(Boolean)
                  .map((o) => `[[hero:${o}]]`)
                  .join(', ') || 'Personne',
              ],
            ]
          : []) as Row[]),
      ),
      h('Selon la rareté et la forge', 'chiffres', 'stats'),
      calc(
        [
          { label: 'Rareté', options: ok.map((r) => RARITY[r].name), value: best ? RARITIES.indexOf(best.rarity) - r0 : 0 },
          { label: 'Niveau de forge', min: 1, max: EQUIP_MAX, value: best?.lvl ?? 1, steps: [1, 10] },
        ],
        ([r, l]) => {
          const q = ok[r];
          let g = 0;
          for (let i = 1; i < l; i++) g += equipCost(q, i).gold!;
          return [
            kv([
              ['Effet', both(b, q, l)],
              ['Prix du niveau suivant', l < EQUIP_MAX ? price(equipCost(q, l)) : 'Niveau maximum'],
              ['Total depuis le niveau 1', g ? `${n(g)} or` : 'Rien'],
            ]),
          ];
        },
      ),
      go('equipements', 'Ouvrir les équipements', { slot: b.slot }),
    ];
  },
});

export const GEAR: Page[] = [
  {
    id: 'equip-regles',
    name: 'Équiper ses héros',
    pic: ic('arms'),
    sub: 'Une arme, une armure, une relique par héros.',
    words: 'objet inventaire porter retirer emplacement stuff',
    blocks: () => [
      p(
        'Chaque héros a trois emplacements : **arme**, **armure** et **relique**. Tous les héros peuvent porter tous les objets.',
      ),
      you(['Objets possédés', n(S().items.length)], ['Portés', n(S().items.filter((i) => ownerOf(i.uid)).length)]),
      h('Comment faire'),
      ol('Ouvrez le menu **Équipements**.', 'Choisissez le héros, en bas.', 'Touchez un objet, puis « Équiper ».'),
      ul(
        'La bande du bas montre les héros du plus haut niveau au plus bas, autant qu’elle peut en contenir. Pour les autres, passez par leur fiche.',
        'Sur la fiche d’un héros, toucher un emplacement mène au même endroit.',
        'Un objet porté par un autre héros change de mains aussitôt, sans frais.',
        'L’infobulle d’un objet compare **avant et après** pour le héros choisi.',
      ),
      note('Un héros dans les tours ne prend aucun coup : la vie ne lui sert pas. Le jeu vous prévient.', 'heart'),
      h('Par où commencer'),
      ul(
        'Équipez d’abord les héros **en poste**. Les bonus d’un héros sans poste ne servent à rien.',
        'Dégâts pour ceux qui attaquent ; puissance de compétence et recharge pour ceux dont le sort compte le plus.',
      ),
      cards('bonus-equip', 'forge', 'fusion', 'recyclage', 'obtenir'),
      go('equipements', 'Ouvrir les équipements'),
    ],
  },
  {
    id: 'bonus-equip',
    name: 'Les neuf bonus d’équipement',
    pic: ic('up_hero'),
    sub: 'Ce que fait chacun, et qui en donne.',
    words: 'statistique bonus dégâts vie cadence critique recharge boss or',
    blocks: () => [
      ...(Object.keys(STAT_NAME) as EquipStat[]).flatMap((k): Block[] => {
        const l = EQUIPMENT.filter((e) => e.stat === k || e.sub === k);
        return [h(cap(STAT_NAME[k]), k), p(STAT[k]), kv([['Objets', l.map((e) => `[[item:${e.id}]]`).join(', ')]])];
      }),
      h('Comment un bonus grandit', 'calcul', 'stats'),
      table(
        ['Rareté', 'Bonus ordinaire', 'Critique et recharge'],
        RARITIES.map((r) => [
          RARITY[r].name,
          `×${full(() => dec(equipValue(1, r, 1, 'dmg'), 2))}`,
          `×${full(() => dec(equipValue(1, r, 1, 'crit'), 2))}`,
        ]),
        [0.32, 0.34, 0.34],
      ),
      p(
        `Chaque niveau de [[forge]] ajoute ${pc(equipValue(1, 'commun', 2, 'dmg') - 1)} du bonus de niveau 1, ou ${pc(equipValue(1, 'commun', 2, 'crit') - 1)} pour les chances de critique et la recharge.`,
      ),
      p('Les bonus de trois objets **s’ajoutent** : deux objets à +20 % de dégâts donnent +40 %.'),
    ],
  },
  {
    id: 'forge',
    name: 'La forge',
    pic: ic('anvil'),
    sub: `De l’or pour renforcer un objet, jusqu’au niveau ${EQUIP_MAX}.`,
    words: 'améliorer objet niveau forger',
    blocks: () => [
      p(
        `Le bouton **Forger** monte un objet d’un niveau, contre de l’[[res:gold|or]]. Le maximum est le niveau ${EQUIP_MAX}. Maintenez le bouton pour forger en série.`,
      ),
      calc(
        [
          { label: 'Rareté', options: rar, value: 0 },
          { label: 'Niveau', min: 1, max: EQUIP_MAX, value: 10, steps: [1, 10] },
        ],
        ([r, l]) => {
          const q = RARITIES[r];
          let g = 0;
          for (let i = 1; i < l; i++) g += equipCost(q, i).gold!;
          return [
            kv([
              [
                'Bonus, par rapport au niveau 1',
                `×${full(() => dec(equipValue(1, q, l, 'dmg') / equipValue(1, q, 1, 'dmg'), 2))}`,
              ],
              ['Critique et recharge', `×${full(() => dec(equipValue(1, q, l, 'crit') / equipValue(1, q, 1, 'crit'), 2))}`],
              ['Prix du niveau suivant', l < EQUIP_MAX ? price(equipCost(q, l)) : 'Niveau maximum'],
              ['Total depuis le niveau 1', g ? `${n(g)} or` : 'Rien'],
            ]),
          ];
        },
      ),
      note(
        'Les niveaux de forge sont **perdus** quand l’objet est fusionné ou recyclé. Forgez ce que vous comptez garder.',
        'horn',
      ),
    ],
  },
  {
    id: 'fusion',
    name: 'La fusion',
    pic: ic('g_swap'),
    sub: 'Trois objets d’une rareté en donnent un de la suivante.',
    words: 'fusionner combiner trois rareté supérieure',
    blocks: () => [
      ol(
        'Choisissez un objet que personne ne porte.',
        'Il en faut **deux autres de la même rareté**, libres eux aussi.',
        'Touchez « Fusionner » : vous recevez un objet de la rareté supérieure.',
      ),
      h('Ce que vous recevez'),
      ul(
        'Un objet **au hasard**, au même emplacement que celui que vous avez choisi : une arme donne une arme. Le tirage du modèle suit la règle de la page « [[obtenir]] », dans cet emplacement.',
        'Il commence au niveau 1 de forge.',
        'Un objet mythique ne peut plus être fusionné.',
      ),
      h('Lesquels disparaissent ?'),
      p(
        'Le jeu prend d’abord les objets du même emplacement, puis les moins forgés. Si l’un des trois a été forgé, il les nomme et demande votre accord. **Sinon, la fusion part tout de suite**, même pour des objets légendaires.',
      ),
      you(
        ...RARITIES.slice(0, 4).map((r): Row => {
          const k = S().items.filter((i) => i.rarity === r && !ownerOf(i.uid)).length;
          return [`Objets ${RARITY[r].name.toLowerCase()}s libres`, `${k}, soit ${plural(Math.floor(k / 3), 'fusion')}`];
        }),
      ),
    ],
  },
  {
    id: 'recyclage',
    name: 'Le recyclage',
    pic: ic('crystals'),
    sub: 'Un objet inutile contre des cristaux.',
    words: 'recycler vendre détruire cristaux supprimer',
    blocks: () => [
      p(
        '« Recycler » détruit un objet libre contre des ressources. Le prix dépend de sa rareté seulement, pas de son niveau de forge.',
      ),
      table(
        ['Rareté', 'Vous recevez'],
        RARITIES.map((r) => [RARITY[r].name, price(salvageValue({ rarity: r }))]),
        [0.4, 0.6],
      ),
      ul(
        'Un objet porté ne peut pas être recyclé : retirez-le d’abord.',
        'À partir de la rareté épique, ou s’il est forgé, le jeu demande votre accord.',
      ),
      note(
        `Trois objets communs recyclés rapportent ${price({ crystals: 3 * salvageValue({ rarity: 'commun' }).crystals! })}. Fusionnés, ils donnent un objet rare, qui n’en vaut que ${salvageValue({ rarity: 'rare' }).crystals} : ne fusionnez pas des objets communs pour recycler le résultat.`,
      ),
    ],
  },
  {
    id: 'obtenir',
    name: 'Trouver des équipements',
    pic: ic('chest'),
    sub: 'Boss, vagues et coffres, avec toutes les chances.',
    words: 'butin loot drop chance probabilité tirage',
    blocks: () => [
      kv([
        ['Boss', 'Un objet à chaque victoire. Rare ou mieux la première fois'],
        [`Vague ${REWARD.dropFrom}`, 'Un objet, la première fois'],
        ['Autres vagues', `${pc(REWARD.drop)} de chances à chaque victoire, dès la vague ${REWARD.dropFrom}`],
        ['[[coffres]]', 'Un, trois ou quatre objets, contre des gemmes'],
        ['[[fusion]]', 'Un objet de la rareté supérieure'],
      ]),
      h('La rareté'),
      p(
        'Plus la vague est haute, plus les objets rares sont fréquents, et un boss en donne bien plus souvent qu’une vague ordinaire. La page « [[recompenses]] » donne les chances exactes de chaque vague. La page « [[coffres|Les coffres]] » donne celles des coffres.',
      ),
      p(
        `[[tal:t_loot]] multiplie les chances des raretés supérieures. Les plus basses diminuent d’autant. Il ne change ni les ${pc(REWARD.drop)} de chances d’avoir un objet, ni la fusion.${tal('t_loot') ? ` Chez vous : ×${full(() => dec(1 + tal('t_loot') * 0.06, 2))}.` : ''}`,
      ),
      h('Le modèle'),
      p(
        `Une fois la rareté tirée, le modèle l’est aussi. ${pc(TOP_PICK)} des tirages choisissent parmi les modèles les plus rares possibles, les autres parmi tous.`,
      ),
      table(
        ['Rareté', 'Modèles possibles', 'Dont favorisés'],
        RARITIES.map((r) => {
          const m = models(r);
          return [RARITY[r].name, String(m.pool.length), String(m.top.length)];
        }),
        [0.34, 0.33, 0.33],
      ),
      p(`Certains modèles n’existent qu’à partir d’une rareté. [[item:r_etoile]], par exemple, est toujours mythique.`),
    ],
  },
  ...EQUIPMENT.map(itemPage),
];

// ------------------------------------------------------------------ talents
const BRANCH: Record<TalentDef['branch'], [string, string]> = {
  guerre: ['Guerre', 'Dégâts des archers, de la mêlée, des critiques, et contre les boss.'],
  magie: ['Magie', 'Sorts plus forts et plus fréquents.'],
  royaume: ['Royaume', 'Or, murs, colonies et butin.'],
};
const TAL: Record<string, string> = {
  t_archer: 'Pour les archers du rempart seulement, pas pour les héros archers.',
  t_melee: 'Pour les attaques et les sorts des héros au sol.',
  t_critdmg: 'Pour toute l’armée. 200 % au départ : au niveau 10, un critique inflige le triple.',
  t_boss: 'Pour toute l’armée : héros, archers, machines, brûlures et invocations.',
  t_skill: `Pour tous les sorts d’attaque et les invocations. Soins, bouclier et cadence grandissent moins, et certains pas du tout : voir [[sort-niveaux]].`,
  t_mana: 'Multiplie le mana récupéré chaque seconde, pas la réserve.',
  t_cd: 'Pour tous les sorts. Se combine avec l’effet des équipements.',
  t_summon: 'Loups, squelettes, golem et reflets : plus de dégâts et plus de vie. Esprits-renards, abeilles, bobines et ennemis envoûtés : plus de dégâts.',
  t_gold: 'Ennemis, primes de vague, même après une défaite, et garnison pendant votre absence.',
  t_wall: 'Vie du château, donc aussi le bouclier et les soins.',
  t_colony: 'Or, cristaux et poussière d’étoile des colonies. La réserve grandit d’autant.',
  t_loot: 'Multiplie les chances des raretés supérieures, pour les vagues comme pour les coffres. Il ne donne pas plus d’objets.',
};
const talentPage = (t: TalentDef): Page => ({
  id: 'tal:' + t.id,
  name: t.name,
  pic: { frame: t.icon, slot: 'epique' },
  sub: `${t.text(1)} par niveau.`,
  words: `talent ${BRANCH[t.branch][0]} point`,
  group: `Branche ${BRANCH[t.branch][0]}`,
  blocks: () => {
    const l = tal(t.id),
      spent = TALENTS.filter((q) => q.branch === t.branch).reduce((a, q) => a + tal(q.id), 0);
    return [
      p(TAL[t.id]),
      kv([
        ['Branche', BRANCH[t.branch][0]],
        ['Niveau maximum', String(t.max)],
        ['S’ouvre', t.need ? `Avec ${t.need} points dans la branche` : 'Dès le début'],
      ]),
      you(
        ['Votre niveau', `${l} / ${t.max}`],
        ...((l ? [['Effet', full(() => t.text(l))]] : []) as Row[]),
        ...((spent < t.need ? [['Encore fermé', `${t.need - spent} points de plus dans la branche`, BAD]] : []) as Row[]),
      ),
      table(
        ['Niveau', 'Effet'],
        Array.from({ length: t.max }, (_, i) => [String(i + 1), full(() => t.text(i + 1))]),
        [0.25, 0.75],
      ),
      go('competences', 'Ouvrir les talents'),
    ];
  },
});
/** Première vague dont les points remplissent tous les talents. */
function fullAt() {
  const need = TALENTS.reduce((a, t) => a + t.max, 0);
  let w = 1;
  while (talentPoints(w) < need) w++;
  return w;
}
export const TALENT_PAGES: Page[] = [
  {
    id: 'talents-regles',
    name: 'Comment marchent les talents',
    pic: ic('xp'),
    sub: 'Des points gratuits, à répartir et à reprendre à volonté.',
    words: 'point talent arbre redistribuer réinitialiser branche',
    blocks: () => [
      p(
        'Les talents renforcent une partie de l’armée, toute l’armée ou le royaume. Ils se trouvent dans le menu **Compétences**.',
      ),
      you(
        ['Points gagnés', n(talentPointsTotal())],
        [
          'À répartir',
          n(talentPointsTotal() - talentPointsSpent()),
          talentPointsTotal() > talentPointsSpent() ? GOOD : undefined,
        ],
      ),
      h('Gagner des points'),
      ul(
        `Un point toutes les ${TALENT_STEPS[0]} vagues inédites, et un de plus toutes les ${TALENT_STEPS[1]}.`,
        `Vague 10 : ${talentPoints(10)} points. Vague 50 : ${talentPoints(50)}. Vague 100 : ${talentPoints(100)}.`,
        `Les ${TALENTS.length} talents demandent ${TALENTS.reduce((a, t) => a + t.max, 0)} points en tout : de quoi tous les remplir à la vague ${fullAt()}.`,
      ),
      h('Les trois branches'),
      table(
        ['Talent', 'Branche', 'S’ouvre', 'Par niveau'],
        TALENTS.map((t) => [
          `[[tal:${t.id}]]`,
          BRANCH[t.branch][0],
          t.need ? `Avec ${t.need} points dans la branche` : 'Dès le début',
          full(() => t.text(1)),
        ]),
        [0.24, 0.14, 0.24, 0.38],
      ),
      h('Changer d’avis'),
      p(
        '« Redistribuer » rend **tous** les points, gratuitement et autant de fois que vous voulez. Le bouton agit tout de suite, sans demander votre accord.',
      ),
      note(
        'Récoltez vos colonies avant : sans [[tal:t_colony]], leurs réserves rétrécissent, et ce qui dépasse est perdu.',
        'house',
      ),
      note('Astuce : mettez tout dans Royaume pour amasser de l’or, puis redistribuez avant un boss.', 'gold'),
      go('competences', 'Ouvrir les talents'),
    ],
  },
  ...TALENTS.map(talentPage),
];

// ------------------------------------------------------------------ colonies
const colonyPage = (c: ColonyDef): Page => {
  const env = ENVS.find((e) => e.id === c.env)!;
  return {
    id: 'col:' + c.id,
    name: c.name,
    pic: ic(c.prod ? RES[c.prod.res].icon : 'house'),
    sub: c.desc,
    words: `colonie bâtiment ${c.prod ? 'production ' + RES[c.prod.res].name : 'bonus'}`,
    group: 'Les huit colonies',
    blocks: () => {
      const l = S().colonies[c.id] ?? 0,
        per = (v: number) => c.prod!.perMin(v) * colonyMult() * 60,
        res = c.prod && RES[c.prod.res].name.toLowerCase();
      return [
        { k: 'pic', env: c.env, build: c.image },
        kv([
          ['Région', `[[env:${env.id}]]`],
          ['Peut être fondée', `Une fois la vague ${c.unlock} repoussée`],
          ['Prix de la fondation', price(c.cost(0))],
          ['Produit', c.prod ? `[[res:${c.prod.res}]]` : 'Rien'],
          ['Bonus', c.buff ? `${c.buff.text(1)} par niveau` : 'Aucun'],
        ]),
        you(
          [
            'Niveau',
            l ? `${l} / ${COLONY_MAX}` : S().best >= c.unlock ? 'À fonder' : 'Pas encore accessible',
            l ? GOOD : undefined,
          ],
          ...((l && c.prod
            ? [
                ['Production', `${full(() => dec(colonyRate(c.id) * 60, 1))} ${res} par heure`],
                ['Réserve', `${stored(S().stock[c.id] ?? 0)} / ${stored(colonyCap(c.id))}`],
              ]
            : []) as Row[]),
          ...((l && c.buff ? [['Bonus', c.buff.text(l)]] : []) as Row[]),
        ),
        h('Niveau par niveau', 'niveaux', 'stats'),
        calc([{ label: 'Niveau', min: 1, max: COLONY_MAX, value: Math.max(1, l), steps: [1, 10] }], ([v]) => {
          let g = 0;
          for (let i = l; i < v; i++) g += c.cost(i).gold!;
          return [
            kv([
              ...((c.prod
                ? [
                    ['Production par heure', `${full(() => dec(per(v), 1))} ${res}`],
                    ['Réserve pleine', `${stored(per(v) * COLONY_HOURS)} ${res}, en ${COLONY_HOURS} heures`],
                  ]
                : []) as Row[]),
              ...((c.buff ? [['Bonus', c.buff.text(v)]] : []) as Row[]),
              ['Prix de ce niveau', price(c.cost(v - 1))],
              ...((v > l ? [['Total depuis votre niveau', `${n(g)} or`]] : []) as Row[]),
              ...((c.prod?.res === 'gold' ? [['Sa production le rembourse en', payback(c, v)]] : []) as Row[]),
            ]),
          ];
        }),
        go('colonies', 'Ouvrir la carte des colonies'),
      ];
    },
  };
};
/** Contenu d'une réserve : à la dizaine, la décimale compte. */
const stored = (v: number) => (v < 10 ? full(() => dec(v, 1)) : n(Math.floor(v)));
/** Temps que met un niveau de colonie d'or à rapporter son prix. */
function payback(c: ColonyDef, v: number) {
  const gain = (c.prod!.perMin(v) - c.prod!.perMin(v - 1)) * colonyMult(),
    m = c.cost(v - 1).gold! / gain;
  return m < 90
    ? `${n(Math.ceil(m))} minutes`
    : m < 2880
      ? `${n(Math.round(m / 60))} heures`
      : `${n(Math.round(m / 1440))} jours`;
}
export const COLONY_PAGES: Page[] = [
  {
    id: 'colonies-regles',
    name: 'Comment marchent les colonies',
    pic: ic('house'),
    sub: `${COLONIES.filter((c) => c.prod).length} produisent des ressources, ${COLONIES.filter((c) => !c.prod).length} donnent seulement un bonus.`,
    words: 'production passif revenu récolter réserve fonder carte',
    blocks: () => [
      p(
        `Il y a ${COLONIES.length} colonies sur la carte. Chacune se **fonde**, puis s’améliore jusqu’au niveau ${COLONY_MAX}, avec de l’or.`,
      ),
      table(
        ['Colonie', 'Après la vague', 'Apporte', 'Chez vous'],
        COLONIES.map((c) => {
          const l = S().colonies[c.id] ?? 0;
          return [
            `[[col:${c.id}]]`,
            String(c.unlock),
            [c.prod && RES[c.prod.res].name, c.buff && c.buff.text(Math.max(1, l))].filter(Boolean).join(', '),
            l ? `niveau ${l}` : S().best >= c.unlock ? 'à fonder' : 'fermée',
          ];
        }),
        [0.3, 0.16, 0.38, 0.16],
      ),
      h('La réserve', 'reserve', 'chest'),
      ul(
        `Ce qui est produit attend dans une réserve, qui contient **${COLONY_HOURS} heures** de production. Une fois pleine, elle n’avance plus.`,
        'Touchez la colonie, puis « Récolter ». « Tout récolter » les vide toutes à la fois.',
        'Seules les unités entières se récoltent. Le reste attend dans la réserve.',
        'Une pastille sur le menu Colonies signale une réserve presque pleine, ou une colonie que vous pouvez fonder.',
      ),
      h('Jeu fermé'),
      p(
        `La production continue jusqu’à ${OFFLINE_CAP_H} heures, **sans passer par la réserve** : elle vous est remise au retour, en unités entières. Voir [[absence]].`,
      ),
      h('L’augmenter'),
      p('Le niveau de chaque colonie, et [[tal:t_colony]]. Les bonus d’or en bataille ne comptent pas.'),
      you(['Production des colonies', colonyMult() > 1 ? `+${pc(colonyMult() - 1)}` : 'Sans bonus']),
      go('colonies', 'Ouvrir la carte des colonies'),
    ],
  },
  ...COLONIES.map(colonyPage),
];

// ------------------------------------------------------------------ ressources
const RESOURCE: Record<Resource, { sub: string; from: string[]; to: string[]; tip: string }> = {
  gold: {
    sub: 'La monnaie de tous les jours.',
    from: [
      'Chaque ennemi vaincu, et la prime de chaque vague',
      'Les colonies : [[col:ferme]], [[col:marche]], [[col:mine]]',
      'La garnison, pendant votre [[absence]]',
      'Le [[present]] et le [[troc]]',
      'Une [[defaite]] aussi, un peu',
    ],
    to: [
      '[[ameliorations|Améliorations]]',
      '[[niveaux|Niveaux des héros]]',
      '[[recruter|Recrutement]]',
      '[[forge|Forge]]',
      '[[colonies-regles|Colonies]]',
    ],
    tip: 'L’or ne sert à rien en réserve : dépensez-le avant chaque bataille.',
  },
  gems: {
    sub: 'Rares, et réservées aux coffres et au troc.',
    from: ['Chaque vague **inédite**, et beaucoup plus contre un boss', 'La plupart des [[succes]]', 'Le [[present]]'],
    to: ['Les [[coffres]]', 'Le [[troc]] : or ou cristaux'],
    tip: 'Le coffre royal donne trois objets rares ou mieux : souvent le meilleur usage au début.',
  },
  crystals: {
    sub: 'La matière des sorts.',
    from: [
      'Les vagues inédites qui finissent par 5, et chaque boss',
      'Le [[col:cristal]]',
      'Le [[recyclage]] d’objets',
      'Certains [[succes]], le [[present]] et le [[troc]]',
    ],
    to: [
      'Les [[sort-niveaux|niveaux des sorts]]',
      'Les [[etoiles]]',
      'Le recrutement de certains héros rares, et de tous les héros épiques ou mieux',
      'Le [[troc]] : or ou poussière d’étoile',
    ],
    tip: 'Montez d’abord le sort des héros que vous gardez toujours en poste.',
  },
  stardust: {
    sub: 'La plus rare de toutes.',
    from: [
      'Chaque vague de boss, la première fois',
      'L’[[col:observatoire]]',
      'Le [[recyclage]] d’objets légendaires et mythiques',
      'Certains [[succes]] et le [[troc]]',
    ],
    to: ['Les [[etoiles]]', 'Le recrutement des héros légendaires et mythiques'],
    tip: 'Gardez-en pour recruter : les légendaires en demandent aussi.',
  },
};
const resPage = (k: Resource): Page => ({
  id: 'res:' + k,
  name: RES[k].name,
  pic: ic(RES[k].icon),
  sub: RESOURCE[k].sub,
  words: 'ressource monnaie gagner dépenser',
  group: 'Les quatre ressources',
  blocks: () => {
    const r = RESOURCE[k],
      a = army();
    return [
      you(
        ['Vous avez', n(Math.floor(S().res[k] + 0.01))],
        ...((k === 'gold' ? [['Bonus d’or en bataille', `+${pc(a.gold - 1)}`]] : []) as Row[]),
      ),
      h('D’où ça vient', undefined, 'g_plus'),
      ul(...r.from),
      h('À quoi ça sert', undefined, 'anvil'),
      ul(...r.to),
      ...when(
        k === 'gold',
        h('L’or en bataille', 'bonus', 'up_sack'),
        p(
          'Ces bonus comptent sur les ennemis, le vol de [[hero:merle]], les primes de vague, même après une défaite, et la garnison. Ni sur les colonies, ni sur le présent, ni sur le troc.',
        ),
        ul(
          '[[up:gold]], [[tal:t_gold]] et le [[col:marche]].',
          `Passifs ${whose((d) => d.passiveId === 'goldBonus')}.`,
          `${et(EQUIPMENT.filter((q) => q.stat === 'gold' || q.sub === 'gold').map((q) => `[[item:${q.id}]]`))}, portés par un héros en poste.`,
        ),
      ),
      note(r.tip),
      go('ressources', 'Ouvrir les ressources'),
    ];
  },
});
const CHEST_ICON = ['chest', 'chest_royal', 'chest_astral'];
export const RESOURCE_PAGES: Page[] = [
  {
    id: 'ressources',
    name: 'Les ressources en un coup d’œil',
    pic: ic('chest'),
    sub: 'Or, gemmes, cristaux et poussière d’étoile.',
    words: 'monnaie économie gagner argent',
    blocks: () => [
      you(...(Object.keys(RES) as Resource[]).map((k): Row => [`[[res:${k}]]`, n(Math.floor(S().res[k] + 0.01))])),
      table(
        ['Ressource', 'Sert surtout à', 'Vient surtout de'],
        [
          ['[[res:gold]]', 'Améliorations, niveaux, colonies', 'Batailles, garnison, colonies'],
          ['[[res:gems]]', 'Coffres', 'Vagues gagnées pour la première fois, succès, [[present|présent du roi]]'],
          ['[[res:crystals]]', 'Sorts, étoiles', 'Boss, [[col:cristal]], recyclage'],
          ['[[res:stardust]]', 'Étoiles, légendaires', 'Boss, [[col:observatoire]]'],
        ],
        [0.3, 0.35, 0.35],
      ),
      note('Rien ne s’achète avec de l’argent réel, et ce que vous possédez ne se perd jamais.'),
      cards('coffres', 'troc', 'present', 'absence'),
    ],
  },
  ...(Object.keys(RES) as Resource[]).map(resPage),
  {
    id: 'coffres',
    name: 'Les coffres',
    pic: ic('chest_royal'),
    sub: 'Trois coffres, et leurs chances exactes.',
    words: 'coffre ouvrir gemmes chance probabilité voyage royal astral butin',
    group: 'Coffres, troc et présents',
    blocks: () => [
      p(
        'Ils s’ouvrent dans le menu **Ressources**, contre des [[res:gems|gemmes]]. Les chances s’appliquent à **chaque objet** du coffre. Elles ne dépendent pas de la vague atteinte.',
      ),
      ...CHESTS.flatMap((c, i): Block[] => [
        h(c.name, c.id, CHEST_ICON[i]),
        kv([
          ['Prix', price(c.cost)],
          ['Contient', plural(c.n, 'objet')],
          ...odds(c.bonus, c.floor)
            .filter(([, q]) => q > 0)
            .reverse()
            .map(([r, q]): Row => [RARITY[r].name, full(() => `${dec(q * 100, 1)} %`)]),
          [
            'Prix par objet',
            `${Number.isInteger(c.cost.gems! / c.n) ? '' : 'environ '}${n(Math.round(c.cost.gems! / c.n))} gemmes`,
          ],
        ]),
      ]),
      ...when(tal('t_loot'), note('Votre talent [[tal:t_loot]] est déjà compté dans ces chances.')),
      p('Le modèle est tiré ensuite : voir [[obtenir]].'),
      go('ressources', 'Ouvrir les ressources'),
    ],
  },
  {
    id: 'troc',
    name: 'Le comptoir du troqueur',
    pic: ic('g_swap'),
    sub: 'Échanger une ressource contre une autre.',
    words: 'échange troc échoppe marchand conversion',
    group: 'Coffres, troc et présents',
    blocks: () => [
      p('Quatre échanges, sans limite. Ce que vous recevez en or et en cristaux grandit avec votre meilleure vague.'),
      table(
        ['Vous donnez', 'Vous recevez'],
        TRADES.map((t) => [price(t.give), price(t.get())]),
        [0.5, 0.5],
      ),
      p('Les quantités sont celles de votre partie, en ce moment.'),
      note('L’or du troc ne profite pas de vos bonus d’or en bataille.'),
      go('ressources', 'Ouvrir les ressources'),
    ],
  },
  {
    id: 'present',
    name: 'Le présent du roi',
    pic: ic('up_sack'),
    sub: `Un cadeau toutes les ${DAILY_HOURS} heures.`,
    words: 'quotidien cadeau jour gratuit bonus connexion',
    group: 'Coffres, troc et présents',
    blocks: () => {
      const d = daily(S().best);
      return [
        p(`Menu **Ressources**, à gauche. Il revient ${DAILY_HOURS} heures après avoir été pris. Une pastille vous prévient.`),
        you(
          ['En ce moment', dailyReady() ? 'Il vous attend' : 'Pas encore prêt', dailyReady() ? GOOD : undefined],
          ['Il contient', price(d as Cost)],
        ),
        ul(
          'Les cristaux et l’or grandissent avec votre meilleure vague.',
          'Il ne s’accumule pas : deux jours d’absence ne donnent qu’un présent.',
        ),
        go('ressources', 'Ouvrir les ressources'),
      ];
    },
  },
  {
    id: 'absence',
    name: 'Ce que vous gagnez sans jouer',
    pic: ic('hourglass'),
    sub: 'La garnison et les colonies travaillent pour vous.',
    words: 'hors ligne absence afk idle offline garnison fermé retour',
    group: 'Coffres, troc et présents',
    blocks: () => {
      const b = S().best,
        per = b ? waveBonusGold(b) * OFFLINE_GOLD * army().gold * 60 * OFFLINE_EFFICIENCY : 0;
      return [
        p(
          `Quand vous revenez après plus de ${OFFLINE_MIN_S / 60} minutes, le jeu vous remet ce qui a été gagné. Il compte **${OFFLINE_CAP_H} heures** au plus. Une absence plus courte ne rapporte rien.`,
        ),
        kv([
          ['Garnison', 'De l’or, d’après votre **meilleure vague** et vos bonus d’or'],
          ['Colonies', 'Leur production, en unités entières : or, cristaux et poussière d’étoile. Le reste est perdu'],
        ]),
        h('Combien ?'),
        calc([{ label: 'Heures d’absence', min: 1, max: 24, value: 8 }], ([t]) => {
          const q = Math.min(t, OFFLINE_CAP_H),
            out: Cost = { gold: Math.floor(per * q) };
          for (const c of COLONIES)
            if (c.prod && S().colonies[c.id]) out[c.prod.res] = (out[c.prod.res] ?? 0) + Math.floor(colonyRate(c.id) * 60 * q);
          return [
            kv([['Vous recevriez', Object.values(out).some((v) => v) ? price(out) : 'Rien : repoussez d’abord une vague']]),
            ...when(t > OFFLINE_CAP_H, note(`Au-delà de ${OFFLINE_CAP_H} heures, le compteur s’arrête.`)),
          ];
        }),
        ul(
          'Changer d’onglet ou d’application compte comme une absence.',
          'Ce qui dormait déjà dans les réserves des colonies y reste, à récolter.',
        ),
      ];
    },
  },
];
