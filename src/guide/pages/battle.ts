import {
  BALLISTA_TIME,
  CANNON_TIME,
  CAPS,
  EDGE,
  FIGHT,
  MACHINES,
  MELEE_REACH,
  RULES,
  SIDE_BLOW,
  SYNERGY,
  TAUNT_REACH,
  mineCount,
  waveBonusGold,
  BOSS,
  REWARD,
  WAVE_MAX,
  critChance,
} from '../../config/balance';
import { ENEMIES, SUMMONS } from '../../data/enemies';
import { ELEMENT, HEROES } from '../../data/heroes';
import type { Element, SkillKind, Trait } from '../../data/types';
import {
  BLESS,
  BREATH_BURN,
  BURN,
  CALLS,
  CHARM,
  CHILL,
  CLOSE,
  COVER,
  DRAIN_HEAL,
  FEAR,
  FREEZES,
  FREEZE_BOSS,
  FREEZE_TIME,
  FRENZY_TIME,
  FROZEN,
  GUARD,
  HAMMER_HEAL,
  HASTE_TIME,
  LITANY,
  MACABRE,
  MARK,
  PACT,
  PLAGUE,
  RALLY,
  SAND,
  SEAR,
  SHIELD_FADE,
  SHRINK,
  SLEEP,
  SLOWING,
  SPRING_TIME,
  STUN,
  TAUNT_HEAL,
  VENOM,
  WARCRY_TIME,
  WARP,
  might,
  pact,
  warp,
} from '../../systems/spells';
import { FOES, known } from '../../systems/bestiary';
import { S } from '../../systems/save';
import { PASSIVE, army, heroStats, up } from '../../systems/stats';
import { dec, full } from '../../utils/format';
import { Page, calc, cards, h, ic, kv, note, ol, p, table, ul, when, you } from '../types';
import { BAD, GOOD, et, foes, n, pc, plural, who, whose } from '../words';

const sec = (v: number) => `${full(() => dec(v, 1))} s`;
/** Sorts qui visent le groupe le plus serré, et sorts qui frappent autour de leur lanceur. */
const AIMED: SkillKind[] = [
    'fireball',
    'arcaneBlast',
    'poison',
    'hammer',
    'dash',
    'brambles',
    'shrink',
    'fireWall',
    'plague',
    'blackHole',
  ],
  NEAR: SkillKind[] = CLOSE.filter((k) => k !== 'frenzy');
/** Sorts que le mode automatique garde pour un château blessé. */
const CARE: SkillKind[] = ['heal', 'regen', 'bulwark', 'feast', 'mirror', 'aegis'];
const ELEMENTS = Object.keys(ELEMENT) as Element[];
/** Héros dont le tir unique traverse plusieurs ennemis. */
const shots = HEROES.filter((d) => d.pierce && !d.multi);
/** Ennemis croisés porteurs d'un trait, après un nom : « (Yéti, Chevalier de givre) ». Rien si tous sont inconnus. */
const deFoes = (t: Trait) => {
  const l = FOES.filter((e) => e.traits.includes(t));
  return known(l).length ? ` (${foes(l)})` : '';
};

/** Détail d'un coup, règle par règle, dans l'ordre où le combat les applique. */
export interface Blow {
  dmg: number;
  elem: Element;
  foe: Pick<(typeof ENEMIES)[number], 'name' | 'traits' | 'weak' | 'resist'>;
  ward: boolean;
  frozen: boolean;
  /** armure ignorée, 0 à 1 */
  pierce: number;
}
export function blow(b: Blow) {
  const steps: [string, number][] = [];
  if (b.foe.weak === b.elem) steps.push(['Faiblesse', RULES.weak]);
  if (b.foe.resist === b.elem) steps.push(['Résistance', RULES.resist]);
  if (b.foe.traits.includes('armor') && b.elem === 'physique') steps.push(['Armure', 1 - RULES.armor * (1 - b.pierce)]);
  if (b.ward) steps.push(['Protégé par un voisin', RULES.ward]);
  if (b.frozen) steps.push(['Gelé', FROZEN]);
  return { steps, total: steps.reduce((a, [, k]) => a * k, b.dmg) };
}

/** Adversaires proposés par le simulateur de coups. */
const rivals = (): Blow['foe'][] => [{ name: 'Sans particularité', traits: [] }, ...known(ENEMIES)];

export const BATTLE: Page[] = [
  {
    id: 'deroulement',
    name: 'Le déroulement d’une vague',
    pic: ic('wave'),
    sub: 'Du cor de départ au bilan.',
    words: 'combat bataille début fin groupe arrivée',
    blocks: () => [
      h('Au départ', undefined, 'horn'),
      ul(
        'Le château commence chaque vague avec **toute sa vie** et **tout son mana**.',
        'Vos héros de mêlée sautent devant la porte. Les autres restent dans les tours.',
        `Les sorts ne sont pas prêts tout de suite : il manque ${pc(FIGHT.cooldown)} de leur recharge.`,
        'Vos mines sont enterrées, si vous en avez.',
      ),
      h('Pendant', undefined, 'arms'),
      ul(
        'Les ennemis arrivent par la droite, en groupes. La composition d’une vague est **toujours la même** : l’[[explorateur]] la montre à l’avance.',
        'Si le terrain est vide, le groupe suivant arrive sans attendre.',
        `Une vague s’arrête vers ${WAVE_MAX} ennemis, sans compter le boss, ses renforts et les créatures nées d’une autre.`,
        'Un [[sec:boss|boss]] entre en scène au milieu de sa vague, annoncé par son nom.',
      ),
      h('À la fin', undefined, 'trophy'),
      ul(
        'Tous les ennemis vaincus : [[victoire]].',
        'La vie du château tombe à zéro : [[defaite]].',
        'Au bilan, **Vague suivante** ou **Réessayer** relance tout de suite. **Au château** ou **Se renforcer** ramène au camp.',
      ),
      note('Les dégâts reçus ne se gardent pas d’une vague à l’autre : château et héros repartent toujours à neuf.'),
    ],
  },
  {
    id: 'mana',
    name: 'Le mana',
    pic: ic('mana'),
    sub: 'L’énergie de tous les sorts.',
    words: 'magie bleu énergie réserve',
    blocks: () => {
      const a = army();
      return [
        p(
          'Chaque sort coûte du mana. La réserve est **commune** à tous vos héros. Elle est pleine au début de chaque vague, puis elle remonte en continu.',
        ),
        you(
          ['Réserve', n(a.mana)],
          ['Récupération', `${full(() => dec(a.manaRegen, 1))} par seconde`],
          ['Remplir toute la réserve', `${n(a.mana / a.manaRegen)} s`],
        ),
        h('L’augmenter'),
        kv([
          ['Réserve', `[[up:mana]], et les passifs ${whose((d) => d.passiveId === 'mana')}`],
          ['Récupération', `[[up:manaRegen]], [[tal:t_mana]] et le passif ${whose((d) => d.passiveId === 'manaRegen')}`],
          [
            'Mana rendu',
            `[[cls:necromancien|Deux nécromanciens]] : ${full(() => dec(SYNERGY.necromancien, 1))} mana par ennemi vaincu. Le sort de [[hero:liora]] : une grande part de la réserve, en ${SPRING_TIME} s`,
          ],
        ]),
        p(
          `À l’inverse, chaque coup de certains ennemis${deFoes('manaBurn')} vous en retire ${RULES.manaBurn} points.`,
        ),
        note(
          'Le mana ne compte pas dans la [[puissance]] affichée au camp. Une armée peut donc sembler forte et manquer de mana.',
        ),
      ];
    },
  },
  {
    id: 'sorts-lancer',
    name: 'Lancer un sort',
    pic: ic('book'),
    sub: 'Le bon moment change une bataille.',
    words: 'compétence magie pouvoir recharge cooldown délai',
    blocks: () => [
      p(
        'Chaque héros en place a **un sort**. Touchez sa case, ou appuyez sur son chiffre au clavier. Il part si trois conditions sont réunies :',
      ),
      ol(
        'sa recharge est terminée ;',
        'vous avez assez de [[mana]] ;',
        'le héros est debout. Un héros tombé ne peut rien lancer.',
      ),
      h('La recharge', 'recharge', 'hourglass'),
      ul(
        'Elle commence dès que le sort est lancé, et continue même si le héros est à terre.',
        `En début de vague, il en reste ${pc(FIGHT.cooldown)} à attendre.`,
        `Elle se raccourcit avec [[tal:t_cd]], certains équipements, les passifs ${whose((d) => d.passiveId === 'cooldown')}, et le sort d’[[hero:horace]]. L’équipement peut en retirer ${pc(CAPS.cd)} au plus.`,
      ),
      h('La visée', 'visee'),
      p(
        `Vous n’avez rien à viser. Les sorts ${whose((d) => AIMED.includes(d.skill.kind))} cherchent l’endroit où les ennemis sont **les plus serrés**, de préférence autour d’un boss. Ceux ${whose((d) => NEAR.includes(d.skill.kind))} frappent autour d’eux ou juste devant. Les lances de [[hero:tancrede]] sortent toujours devant la porte. Les averses tombent autour d’ennemis tirés au hasard. Chaque fiche de héros dit ce que vise son sort.`,
      ),
      note('Attendez que les ennemis se regroupent devant le mur : un sort de zone les touche alors tous.', 'up_bomb'),
      cards('sorts-auto', 'sort-niveaux', 'tous-les-sorts', 'mana'),
    ],
  },
  {
    id: 'sorts-auto',
    name: 'Les sorts automatiques',
    pic: ic('g_auto'),
    sub: 'Ce que décident vos héros quand vous les laissez faire.',
    words: 'auto automatique afk',
    blocks: () => [
      p(
        'Le bouton **Sorts auto**, en bas à droite de la bataille, laisse vos héros lancer leurs sorts eux-mêmes. Voici leurs règles exactes :',
      ),
      kv([
        [
          'Soins, boucliers et protections',
          `Ceux ${whose((d) => CARE.includes(d.skill.kind))} : quand le château passe sous ${pc(FIGHT.autoHeal)} de vie`,
        ],
        ['[[hero:morwen|Moisson d’âmes]]', `Quand le château passe sous ${pc(FIGHT.autoDrain)} de vie`],
        ['[[hero:liora|Source de l’aurore]]', `Quand la réserve de mana passe sous ${pc(FIGHT.autoMana)}`],
        [
          'Tous les autres sorts',
          `S’il y a au moins ${FIGHT.autoFoes} ennemis à l’écran, ou un boss, ou si tous les ennemis de la vague sont arrivés`,
        ],
        [
          'Parmi eux, les sorts de courte portée',
          `Ceux ${whose((d) => NEAR.includes(d.skill.kind))} : il faut en plus un ennemi à portée du sort`,
        ],
        ['[[hero:ragna|Rage de sang]]', 'Comme les autres sorts, mais il faut en plus que Ragna ait un ennemi à portée de ses coups'],
      ]),
      ul(
        'Les héros sont servis dans l’ordre de leurs postes : le premier d’abord, puis le deuxième.',
        'Un héros dont le sort est trop cher pour le mana restant est sauté : un sort moins cher, plus loin dans l’ordre, peut alors passer avant lui.',
        'Rien n’est lancé tant qu’aucun ennemi n’est à l’écran, pas même un soin.',
        'Un sort de courte portée ne part donc pas tout seul tant que tous les ennemis restent loin, ce qui arrive avec ceux qui tirent à distance. Lancez-le alors vous-même si vous le voulez.',
        'Vous pouvez toujours lancer un sort vous-même, même avec ce réglage activé.',
        'Le choix est gardé d’une vague à l’autre.',
      ),
      note('L’ordre des postes compte : placez en premier les héros dont le sort doit passer avant les autres.', 'helmet'),
    ],
  },
  {
    id: 'degats',
    name: 'Le calcul des dégâts',
    pic: ic('arms'),
    sub: 'D’un coup d’épée au nombre affiché, étape par étape.',
    words: 'formule dommage attaque force calcul simulateur',
    blocks: () => [
      p('Chaque coup part des dégâts de celui qui frappe. Le jeu applique ensuite ces règles, **dans cet ordre** :'),
      table(
        ['Règle', 'Effet'],
        [
          ['[[faiblesses|Faiblesse]] à l’élément', `×${full(() => dec(RULES.weak, 1))}`],
          ['[[faiblesses|Résistance]] à l’élément', `×${full(() => dec(RULES.resist, 1))}`],
          [
            '[[traits#armor|Armure]], coups physiques seulement',
            `−${pc(RULES.armor)}, moins la part d’[[armure|armure ignorée]]`,
          ],
          ['Ennemi [[traits#ghost|spectral]], coups physiques seulement', `${pc(RULES.dodge)} de chances d’esquive totale`],
          ['[[traits#warding|Barrière]] levée', 'Coup annulé, sauf ce qui brûle ou empoisonne'],
          ['[[etats#affaibli|Affaibli]] par un sort', `+${pc(SHRINK.wound)} à +${pc(MARK.k)} selon le sort`],
          ['Armée [[force-sorts|renforcée]] par un sort', 'Le bonus du sort'],
          ['[[traits#shield|Protégé]] par un voisin', `−${pc(1 - RULES.ward)}`],
          ['Cible boss', 'Votre bonus contre les boss'],
          ['Cible [[etats#gel|gelée]]', `+${pc(FROZEN - 1)}`],
          ['[[critiques|Coup critique]]', 'Dégâts critiques : ×2 au départ'],
          ['Hasard', `Entre −${pc(FIGHT.spread)} et +${pc(FIGHT.spread)}`],
        ],
        [0.6, 0.4],
      ),
      h('Essayez', 'essai', 'stats'),
      calc(
        [
          { label: 'Dégâts de base', min: 10, max: 1000, value: 100, steps: [10, 100] },
          { label: 'Élément', options: ELEMENTS.map((e) => ELEMENT[e].name), value: 0 },
          // les ennemis croisés seulement, après un ennemi sans rien de particulier
          { label: 'Ennemi', options: rivals().map((e) => e.name), value: Math.max(0, rivals().findIndex((e) => e.traits.includes('armor'))) },
          { label: 'Armure ignorée', options: ['0 %', '30 %', '60 %', '100 %'], value: 0 },
          { label: 'État', options: ['Aucun', 'Gelé', 'Protégé', 'Gelé et protégé'], value: 0 },
        ],
        ([dmg, el, fo, ar, et]) => {
          const r = blow({
            dmg,
            elem: ELEMENTS[el],
            foe: rivals()[fo],
            pierce: [0, 0.3, 0.6, 1][ar],
            frozen: et === 1 || et === 3,
            ward: et > 1,
          });
          return [
            kv([
              ...r.steps.map(([t, k]): [string, string, string] => [t, `×${full(() => dec(k, 2))}`, k > 1 ? GOOD : BAD]),
              ...(r.steps.length ? [] : ([['Aucune règle particulière', '×1']] as [string, string][])),
              ['**Dégâts moyens, sans critique**', `**${n(r.total)}**`],
              ['Avec le hasard', `de ${n(r.total * (1 - FIGHT.spread))} à ${n(r.total * (1 + FIGHT.spread))}`],
            ]),
            ...when(
              rivals()[fo].traits.includes('ghost') && ELEMENTS[el] === 'physique',
              note(`Un coup sur ${n(1 / RULES.dodge)} environ est esquivé : il n’inflige rien.`),
            ),
            ...when(
              rivals()[fo].traits.includes('warding'),
              note(`Ce calcul vaut barrière baissée. Levée, elle annule un coup entier, puis met ${RULES.barrier} s à revenir.`),
            ),
          ];
        },
      ),
      h('Les coups de zone', 'zone', 'up_bomb'),
      ul(
        `Une explosion perd de sa force vers son bord : jusqu’à ${pc(EDGE)} de moins. Au centre, les dégâts sont entiers.`,
        `Un héros de mêlée au coup large inflige ${pc(SIDE_BLOW)} de ses dégâts aux voisins de sa cible.`,
        'Chaque ennemi touché a son propre tirage de critique et de hasard.',
      ),
      cards('critiques', 'faiblesses', 'armure', 'etats'),
    ],
  },
  {
    id: 'critiques',
    name: 'Les coups critiques',
    pic: ic('up_crit'),
    sub: 'Un coup de chance qui fait au moins le double.',
    words: 'critique crit chance double',
    blocks: () => {
      const a = army();
      return [
        p(
          `Chaque coup a une chance d’être critique. Il inflige alors vos **dégâts critiques**, 200 % au départ, soit le double.`,
        ),
        you(['Chances, pour toute l’armée', pc(a.crit)], ['Dégâts critiques, pour toute l’armée', pc(a.critDmg)]),
        h('Augmenter les chances'),
        ul(
          `[[up:crit]] : ${pc(critChance(0))} au départ, puis ${pc(critChance(1) - critChance(0))} de plus par niveau.`,
          `Passifs ${whose((d) => d.passiveId === 'crit')}.`,
          `[[cls:assassin|Deux assassins]] : +${pc(SYNERGY.assassin)}.`,
          'Un équipement, pour le héros qui le porte seulement : [[bonus-equip]].',
          `Le sort de [[hero:vespera]], pour toute l’armée, pendant ${sec(PACT.time)}. Il peut dépasser la limite ci-dessous.`,
        ),
        h('Augmenter les dégâts critiques'),
        ul(
          `[[tal:t_critdmg]].`,
          `Passifs ${whose((d) => d.passiveId === 'critDmg')}.`,
          'Certains équipements, pour leur porteur.',
        ),
        h('Bon à savoir'),
        ul(
          `Les chances d’un héros s’arrêtent à ${pc(CAPS.crit)}.`,
          'Les flèches, la baliste, le canon et les mines profitent des chances de toute l’armée.',
          'Brûlures, poisons et invocations suivent les chances du héros qui les a posés.',
        ),
      ];
    },
  },
  {
    id: 'faiblesses',
    name: 'Faiblesses et résistances',
    pic: ic('p_hammer'),
    sub: 'Le bon élément contre le bon ennemi.',
    words: 'élément faible résiste type avantage tableau',
    blocks: () => [
      p(
        `Chaque attaque a un élément. Si l’ennemi y est **faible**, elle fait ${pc(RULES.weak - 1)} de dégâts en plus. S’il y **résiste**, elle en fait ${pc(1 - RULES.resist)} de moins.`,
      ),
      ...when(known(ENEMIES).length, table(
        ['Ennemi', 'Faible', 'Résiste'],
        known(ENEMIES).map((e) => [
          `[[foe:${e.id}]]`,
          e.weak ? `[[elem:${e.weak}]]` : 'Rien',
          e.resist ? `[[elem:${e.resist}]]` : 'Rien',
        ]),
        [0.4, 0.3, 0.3],
      )),
      p(`${known(ENEMIES).length < ENEMIES.length ? 'Seuls les ennemis que vous avez croisés sont dans ce tableau. ' : ''}Ceux des boss sont sur leurs fiches : [[sec:boss]].`),
      ul(
        'Les flèches des archers et la baliste sont **physiques**.',
        'Le canon et les mines sont de **feu**.',
        'Les loups, les squelettes et le golem invoqués frappent en **arcane**, quel que soit le héros qui les appelle. Les reflets de [[hero:yuki]] frappent en **glace**.',
      ),
      cards('elements', 'conseiller'),
    ],
  },
  {
    id: 'armure',
    name: 'L’armure, et comment l’ignorer',
    pic: ic('up_plate'),
    sub: 'Elle n’arrête que les coups physiques.',
    words: 'blindage défense perforant percer',
    blocks: () => {
      const a = army();
      return [
        p(
          `Un ennemi en armure reçoit ${pc(RULES.armor)} de dégâts **physiques** en moins. Le feu, la glace et tous les autres éléments passent à travers.`,
        ),
        p(
          `En armure : ${foes(FOES.filter((e) => e.traits.includes('armor')))}.`,
        ),
        h('Ignorer l’armure'),
        kv([
          [
            'Toute l’armée',
            `Passifs ${whose((d) => d.passiveId === 'armorBreak')}. Ils s’ajoutent : ${pc(Object.values(PASSIVE.armorBreak!).reduce((t, v) => t + v, 0))} en tout`,
          ],
          ['[[up:ballista]]', `Ses carreaux ignorent ${pc(MACHINES.bolt)} de l’armure`],
          ['Sort de [[hero:gaspard]]', 'Ignore toute l’armure'],
        ]),
        p('Pour un même coup, seule la plus grande part compte : elles ne s’additionnent pas entre elles.'),
        you(
          ['Armure ignorée par toute l’armée', pc(a.armorBreak)],
          ['Il reste à un ennemi en armure', `−${pc(RULES.armor * (1 - a.armorBreak))}`],
        ),
      ];
    },
  },
  {
    id: 'etats',
    name: 'Brûlure, poison, gel et autres états',
    pic: ic('w_arcfeu'),
    sub: 'Tout ce qui dure après le coup.',
    words: 'feu brûler venin empoisonner geler ralentir étourdir stun gelé statut dot bouclier protection provocation',
    blocks: () => [
      h('Brûlure', 'brulure', 'w_arcfeu'),
      ul(
        `${pc(BURN.k)} du coup par seconde, pendant ${sec(BURN.time)}. Élément [[elem:feu|feu]].`,
        `Posée par ${who((d) => d.passiveId === 'burn')}.`,
        `Le sort de [[hero:drakonis]] laisse sa propre brûlure : ${pc(BREATH_BURN.k)} des dégâts du sort par seconde, pendant ${sec(BREATH_BURN.time)}.`,
        `Les sorts de [[hero:cendrine]] et d’[[hero:azhar]] aussi : ${pc(SEAR.k)} par seconde, pendant ${sec(SEAR.time)}.`,
        'Elle empêche la [[traits#regen|régénération]] tant qu’elle dure.',
      ),
      h('Poison', 'poison', 'cls_assassin'),
      ul(
        `${pc(VENOM.k)} du coup par seconde, pendant ${sec(VENOM.time)}. Élément [[elem:poison|poison]].`,
        `Posé par ${who((d) => d.passiveId === 'poisonHit')}.`,
        'Le nuage de Vipère empoisonne aussi ceux qui le traversent.',
        `Le mal de [[hero:corbin]] passe d’un ennemi à l’autre : ${pc(PLAGUE.k)} des dégâts du sort par seconde, pendant ${sec(PLAGUE.time)}.`,
      ),
      note(
        'Deux brûlures ne s’ajoutent pas : seule **la plus forte** compte. Quand elle s’éteint, la suivante prend le relais. C’est la même règle pour les poisons et les ralentissements. Brûlure et poison, eux, se cumulent.',
      ),
      h('Ralentissement', 'ralenti', 'hourglass'),
      ul(
        `Coups ${whose((d) => d.passiveId === 'slow')} : −${pc(CHILL.k)} de vitesse pendant ${sec(CHILL.time)}. Ceux des reflets de [[hero:yuki]] aussi.`,
        `Sort de [[hero:maelys]] : −${pc(SLOWING.iceRain.k)} pendant ${sec(SLOWING.iceRain.time)}.`,
        `Nuage de [[hero:vipere]] : −${pc(SLOWING.poison.k)} tant que l’ennemi reste dedans.`,
        `Lances de [[hero:tancrede]] : −${pc(SLOWING.spearWall.k)}. Ronces de [[hero:rosaline]] : −${pc(SLOWING.brambles.k)}. Tempête de [[hero:tarek]] : −${pc(SLOWING.sandstorm.k)}.`,
        `Vague d’[[hero:ondine]] : −${pc(SLOWING.tidalWave.k)} pendant ${sec(SLOWING.tidalWave.time)}.`,
        `Sort d’[[hero:horace]] : −${pc(WARP.k)} pendant ${sec(WARP.time)}, −${pc(WARP.boss)} pour un boss.`,
        'Un ennemi ralenti marche moins vite **et** attaque moins souvent. Les boss aussi, mais leurs attaques spéciales gardent leur rythme.',
      ),
      h('Gel', 'gel', 'w_givre'),
      ul(
        `Sort de [[hero:nivea]] : ${sec(FREEZE_TIME)} sans bouger ni attaquer. Sort de [[hero:hjalmor]] : ${sec(FREEZES.glacier)}. Sort de [[hero:selenia]] : ${sec(FREEZES.moonbeam)} à chaque passage.`,
        `Un boss ne gèle que ${sec(FREEZE_BOSS)}.`,
        `Un ennemi gelé subit ${pc(FROZEN - 1)} de dégâts en plus.`,
      ),
      h('Étourdissement', 'etourdi', 'g_pause'),
      kv([
        ['[[hero:koru]]', sec(STUN.quake)],
        ['[[hero:godefroy]]', sec(STUN.taunt)],
        ['[[hero:auguste]]', sec(STUN.hammer)],
        ['[[hero:mirabel]]', sec(STUN.arcaneBlast)],
        ['[[hero:colin]]', sec(STUN.traps)],
        ['[[hero:rosaline]]', sec(STUN.brambles)],
        ['[[hero:neree]]', sec(STUN.harpoon)],
        ['[[hero:bastien]]', sec(STUN.log)],
        ['[[hero:ushna]]', sec(STUN.warcry)],
      ]),
      p('La cible ne bouge plus et n’attaque plus. **Rien n’étourdit un boss.**'),
      h('Sommeil, fuite et envoûtement', 'sommeil', 'r_lune'),
      ul(
        `**Sommeil**, par [[hero:zephyrine]] : ${sec(SLEEP.time)} sans bouger ni attaquer, et les coups ne réveillent pas. Un boss ne dort que ${sec(SLEEP.boss)}.`,
        `**Fuite**, par [[hero:ailis]] : l’ennemi s’éloigne du château pendant ${sec(FEAR.time)}. Un boss perd seulement ${pc(FEAR.slow)} de vitesse.`,
        `**Envoûtement**, par [[hero:melusine]] : ${CHARM.n} ennemis se battent pour vous pendant ${sec(CHARM.time)}. Les boss y résistent.`,
        `**Aveuglement**, par [[hero:tarek]] : ${pc(SAND.miss)} des coups de l’ennemi se perdent tant que le sable souffle, sauf les explosions et les attaques spéciales des boss.`,
      ),
      h('Ennemis affaiblis', 'affaibli', 'up_bolt'),
      kv([
        ['Marqué, par [[hero:nadja]]', `+${pc(MARK.k)} de dégâts subis pendant ${sec(MARK.time)}, boss compris`],
        ['Endormi, par [[hero:zephyrine]]', `+${pc(SLEEP.wound)} de dégâts subis`],
        ['Rapetissé, par [[hero:ravenna]]', `+${pc(SHRINK.wound)} de dégâts subis et −${pc(SHRINK.dmg)} de force pendant ${sec(SHRINK.time)}, sauf les boss`],
      ]),
      p('Ces effets profitent à toute l’armée, et se multiplient entre eux et avec le gel.'),
      h('Provocation', 'provoc', 'cls_chevalier'),
      p(
        `Pendant ${sec(GUARD.time)}, les ennemis à moins de ${TAUNT_REACH} points environ de [[hero:godefroy]] s’en prennent à lui plutôt qu’aux autres, et ceux qui tirent, d’aussi loin que leur portée. Il subit ${pc(GUARD.k)} de dégâts en moins. Les volants sans arme de jet l’ignorent, et ceux qui l’ont déjà dépassé aussi.`,
      ),
      h('Ce que subissent vos héros', 'subis'),
      ul(
        `**Toile**${deFoes('web')} : ${pc(RULES.webChance)} de chances par coup, −${pc(RULES.web)} de vitesse et de cadence pendant ${sec(RULES.webTime)}.`,
        `**Coups glacés**${deFoes('chill')} : −${pc(RULES.chill)} de vitesse et de cadence pendant ${sec(RULES.chillTime)}.`,
        `**Épines**${deFoes('thorns')} : ${pc(RULES.thorns)} de la force d’un de ses coups, rendus à chaque attaque de près.`,
        'Les [[boss-attaques|attaques des boss]] peuvent étourdir ou ralentir vos héros, même dans les tours.',
      ),
    ],
  },
  {
    id: 'soins',
    name: 'Soins, boucliers et réparations',
    pic: ic('heart'),
    sub: 'Tout ce qui garde le château debout.',
    words: 'vie guérir réparer soigner régénération bouclier protection défense',
    blocks: () => {
      const a = army();
      return [
        you(
          ['Vie du château', n(a.castleHp)],
          ['Réparation en continu', `${pc(a.regen * a.heal)} par seconde, soit ${n(a.castleHp * a.regen * a.heal)}`],
          ['Dégâts subis par le château', a.reduce < 1 ? `−${pc(1 - a.reduce)}` : 'Sans réduction'],
        ),
        h('Réparation en continu'),
        p(`[[up:regen]], et les passifs ${whose((d) => d.passiveId === 'regen')}. Elle agit pendant toute la bataille.`),
        h('Sorts qui soignent le château', 'sorts-soin', 'cls_guerisseur'),
        kv([
          ['[[hero:celeste]]', 'Une grande part de vie, d’un coup. Elle soigne aussi les héros au sol'],
          [
            '[[hero:anselme]]',
            `Répare pendant ${sec(LITANY.time)}, et les murs subissent ${pc(LITANY.guard)} de dégâts en moins`,
          ],
          ['[[hero:auguste]]', `${pc(HAMMER_HEAL)} de vie, en plus de ses dégâts`],
          ['[[hero:morwen]]', `${pc(DRAIN_HEAL)} de vie par ennemi touché`],
          ['[[hero:maiwenn]]', 'Un soin modeste, mais qui relève aussi les héros tombés'],
        ]),
        h('Les protections', 'protections', 'cls_paladin'),
        kv([
          ['[[hero:mahaut]]', `−${pc(COVER.mirror.k)} de dégâts reçus pendant ${sec(COVER.mirror.time)}`],
          ['[[hero:eloise]]', `−${pc(COVER.banner.k)} pendant ${sec(COVER.banner.time)}`],
          ['[[hero:ambroise]]', `Aucun dégât pendant ${sec(COVER.aegis.time)}`],
        ]),
        p(
          'Elles couvrent le château, les héros au sol et les invocations, même contre un boss. Deux protections ne s’ajoutent pas : la plus forte compte.',
        ),
        h('Le bouclier', 'bouclier', 'mana'),
        ul(
          'Le sort d’[[hero:aldric]] pose un dôme sur le château. Il encaisse les coups **avant** la vie.',
          `Il s’use de ${pc(SHIELD_FADE)} de sa force par seconde, même sans coup reçu.`,
          'Le relancer ne l’ajoute pas à l’ancien : le plus grand des deux reste.',
        ),
        h('Soins des héros au sol'),
        ul(
          `Le sort d’[[hero:aldric]] le protège aussi : il subit ${pc(GUARD.k)} de dégâts en moins pendant ${sec(GUARD.time)}.`,
          '[[hero:celeste]] soigne en même temps le château et tous les héros au sol.',
          `[[hero:godefroy]] se rend ${pc(TAUNT_HEAL)} de sa vie en lançant son sort.`,
          `[[hero:ragna]] se soigne à chaque coup pendant ${sec(FRENZY_TIME)}.`,
          `[[hero:clotaire]] bénit le sol : ${pc(BLESS)} de vie par seconde à qui s’y tient.`,
          '[[hero:maiwenn]] soigne aussi les héros au sol, et relève ceux qui sont tombés.',
          `Le passif de [[hero:mahaut]] leur épargne ${pc(PASSIVE.guard!.mahaut)} de chaque coup.`,
          'Les héros dans les tours ne prennent aucun coup : ils n’ont pas besoin de soins.',
        ),
        h('Renforcer tous les soins'),
        p(
          `[[cls:guerisseur|Deux guérisseurs]] : +${pc(SYNERGY.guerisseur)} sur tous les soins ci-dessus, sur la réparation en continu et sur le bouclier. Le passif de [[hero:liora]] : +${pc(PASSIVE.healing!.liora)} de même. Les deux s’ajoutent.`,
        ),
        p(`Contre les dégâts : [[cls:paladin|deux paladins]] retirent ${pc(SYNERGY.paladin)} à tout ce que le château subit.`),
      ];
    },
  },
  {
    id: 'ciblage',
    name: 'Qui attaque qui',
    pic: ic('up_arrow'),
    sub: 'Comment vos défenseurs et vos ennemis choisissent leur cible.',
    words: 'cible visée portée distance priorité volant',
    blocks: () => [
      h('Vos défenseurs', undefined, 'helmet'),
      kv([
        ['Archers', 'Ils se partagent les trois ennemis les plus avancés'],
        [
          'Héros dans les tours',
          `L’ennemi le plus avancé. ${who((d) => d.multi === 2 && !d.pierce)} visent les deux premiers, ${who((d) => d.multi === 3 && !d.pierce)} les trois premiers`,
        ],
        [
          '[[hero:kage]] et [[hero:yuki]]',
          'Leurs deux projectiles partent ensemble vers l’ennemi le plus avancé, et le traversent',
        ],
        [
          et(shots.map((d) => `[[hero:${d.id}]]`)),
          `Leur tir part vers l’ennemi le plus avancé et traverse jusqu’à ${et(shots.map((d) => String(d.pierce)))} ennemis`,
        ],
        ['Héros au sol', `Un ennemi proche, de préférence du côté du mur, jusqu’à ce qu’il tombe. Toujours à moins de ${FIGHT.reach} points de leur place devant la porte`],
        ['[[up:ballista]]', `L’ennemi le plus avancé, puis ceux qui sont sur la ligne, ${MACHINES.pierce} au plus en tout`],
        ['[[up:cannon]]', 'Le groupe le plus serré'],
        ['[[hero:ombre]] et [[hero:nadja]]', 'Leur sort frappe l’ennemi à qui il reste le plus de vie'],
        ['[[hero:neree]]', 'Ses harpons visent les trois ennemis les plus éloignés'],
      ]),
      h('Les ennemis volants', 'volants', 'r_plume'),
      ul(
        `Les héros au sol ne touchent pas ce qui vole au-dessus de ${MELEE_REACH} points : ${foes(FOES.filter((e) => (e.alt ?? 0) > MELEE_REACH))}.`,
        `Les autres volants passent plus bas, à leur portée : ${foes(FOES.filter((e) => e.alt && e.alt <= MELEE_REACH))}.`,
        `Les **sorts** d’attaque de vos héros au sol, eux, touchent aussi les volants, s’ils sont assez près. Une exception : le tronc de [[hero:bastien]] roule au sol. Il passe sous ceux qui volent haut, et manque souvent les autres. Les pièges de [[hero:colin]] ne se déclenchent pas non plus sous eux.`,
        `Les loups, les squelettes, le golem et les reflets invoqués n’atteignent pas ce qui vole au-dessus de ${MELEE_REACH} points. Les abeilles et les bobines, si.`,
        'Un ennemi volant ne déclenche pas les mines, mais l’explosion d’une mine voisine peut l’atteindre.',
      ),
      h('Les ennemis', undefined, 'boss'),
      ul(
        'Ils attaquent le héros ou l’invocation qui leur barre la route. Sinon, ils vont au mur.',
        'Les volants sans arme de jet ignorent vos héros et filent droit au château.',
        'Ceux qui tirent visent vos héros au sol s’ils sont à portée, sinon le château.',
        'Vos héros dans les tours et vos archers ne peuvent pas être blessés. Certaines [[boss-attaques|attaques de boss]] étourdissent ou ralentissent vos héros, même dans les tours. Vos archers, jamais.',
      ),
      note('Les distances sont en **points** : l’écran fait 1 080 points de haut.'),
    ],
  },
  {
    id: 'archers',
    name: 'Les archers du rempart',
    pic: ic('up_archer'),
    sub: 'Ils tirent seuls, du début à la fin.',
    words: 'garde flèche tir cadence',
    blocks: () => {
      const a = army();
      return [
        p('Ils gardent le chemin de ronde et ne s’arrêtent jamais. Vous n’avez rien à faire, sauf les renforcer.'),
        you(
          ['Archers en poste', n(a.archers)],
          ['Dégâts par flèche', n(a.archerDmg)],
          ['Tirs par seconde et par archer', full(() => dec(a.archerRate, 2))],
          ['Chances de tirer deux flèches', pc(a.multishot)],
        ),
        h('Les renforcer'),
        kv([
          [
            'Dégâts',
            `[[up:arrow]], [[tal:t_archer]], la [[col:caserne]], les passifs ${whose((d) => d.passiveId === 'allDmg')}, et [[cls:legendaire|deux légendaires]]`,
          ],
          ['Cadence', `[[up:rate]], et les passifs ${whose((d) => d.passiveId === 'archerRate' || d.passiveId === 'rate')}`],
          ['Nombre', '[[up:archers]], dans la limite du [[apparences|château]]'],
          ['Deux flèches', '[[up:multishot]]'],
        ]),
        ul(
          'Leurs flèches sont toujours **physiques**, même quand elles prennent l’aspect du feu (niveau 50) ou de la glace (niveau 100).',
          'Avec Double corde, la deuxième flèche vise le deuxième ennemi le plus avancé.',
          `Les sorts de cadence comptent pour eux : [[hero:fauvel]] et [[hero:artheon]]. Ceux qui [[force-sorts|renforcent l’armée]] aussi.`,
          'La synergie des archers, elle, ne concerne que les **héros** à distance.',
        ),
      ];
    },
  },
  {
    id: 'heros-combat',
    name: 'Vos héros pendant la bataille',
    pic: ic('helmet'),
    sub: 'Au sol ou dans les tours.',
    words: 'mêlée distance tomber mort revivre résurrection',
    blocks: () => [
      h('Au sol : la mêlée', 'sol', 'cls_guerrier'),
      ul(
        'Ils sautent devant la porte et retiennent les ennemis. Tant qu’ils tiennent, le mur respire.',
        'Ils ont une jauge de vie, et peuvent tomber.',
        `Un héros tombé revient au bout de **${FIGHT.fallen} secondes**, avec toute sa vie. Il n’est jamais perdu. [[hero:maiwenn]] raccourcit cette attente, et son sort le relève aussitôt.`,
        `Ils poursuivent les ennemis jusqu’à ${FIGHT.reach} points de leur place devant la porte, puis y retournent. Les sorts d’Isaure, d’Ombre, de Merle et de Nadja peuvent les emmener plus loin.`,
        'Un héros tombé compte toujours pour les [[synergies]], et son passif continue d’agir.',
      ),
      p(`Ce sont ${who((d) => d.role === 'melee')}.`),
      h('Dans les tours : à distance', 'tours', 'cls_archer'),
      ul(
        'Ils tirent de leur poste, sur toute la largeur du champ de bataille.',
        '**Rien ne peut les blesser.** La vie ne leur sert pas : ne leur donnez pas d’équipement qui n’ajoute que de la vie.',
      ),
      p(`Ce sont ${who((d) => d.role === 'ranged')}.`),
      h('Faut-il les deux ?'),
      p(
        'Une armée sans mêlée laisse les ennemis arriver au mur. Une armée sans tireurs n’a plus que les archers, la baliste, le canon et les sorts d’attaque contre ce qui [[ciblage#volants|vole haut]]. Mélangez-les.',
      ),
      cards('placer', 'sec:classes', 'sec:heros'),
    ],
  },
  {
    id: 'invocations',
    name: 'Les invocations',
    pic: ic('cls_invocateur'),
    sub: 'Loups, squelettes, golem, reflets, abeilles…',
    words: 'loup squelette golem esprit invoquer familier abeille bobine reflet',
    blocks: () => {
      const l = Object.entries(CALLS).map(([k, c]) => ({ c, u: SUMMONS[c.kind], d: HEROES.find((q) => q.skill.kind === k)! }));
      const name = { wolf: 'Loup spectral', skeleton: 'Squelette', golem: 'Golem de pierre', reflet: 'Reflet de neige' } as Record<
        string,
        string
      >;
      return [
        p('Certains sorts font venir des alliés au sol. Ils attaquent, encaissent les coups, puis disparaissent.'),
        table(
          ['Créature', 'Appelée par', 'Nombre', 'Durée'],
          l.map(({ c, u, d }) => [name[c.kind], `[[hero:${d.id}]]`, String(c.n), sec(u.life)]),
          [0.34, 0.28, 0.18, 0.2],
        ),
        p('Leur force au combat, pour le héros tel que vous l’avez, ou au niveau 1 s’il n’est pas encore recruté :'),
        table(
          ['Créature', 'Vie', 'Dégâts par coup', 'Coups par seconde'],
          l.map(({ c, u, d }) => {
            const a = army(),
              base = heroStats(d.id, a).skillDmg * c.k * a.summon;
            return [name[c.kind], n(base * u.hp * 3), n(base * u.dmg), full(() => dec(u.rate * a.rate, 2))];
          }),
          [0.31, 0.2, 0.25, 0.24],
        ),
        ul(
          'Elles frappent en [[elem:arcane|arcane]], sauf les reflets de [[hero:yuki]], en [[elem:glace|glace]].',
          `Pendant ${MACABRE.time} s, le sort d’[[hero:ossian]] relève aussi en squelettes les ennemis vaincus, ${MACABRE.n} au plus.`,
          'Elles suivent les critiques et le bonus contre les boss de leur héros.',
          '[[hero:zahra]] envoie des **esprits-renards** et [[hero:aurel]] des **abeilles** : ce sont des projectiles, ils frappent et disparaissent.',
          '[[hero:ozwald]] pose des **bobines** que rien ne peut détruire, et [[hero:melusine]] retourne des ennemis. Tout cela suit les bonus d’invocation.',
          'Elles disparaissent à la fin de la vague.',
        ),
        h('Les renforcer'),
        p(
          `Le niveau du sort et du héros, [[tal:t_summon]], les passifs ${whose((d) => d.passiveId === 'summonPower')} et [[cls:invocateur|deux invocateurs]] (+${pc(SYNERGY.invocateur)}). Tout ce qui renforce les [[up:heroDmg|dégâts du héros]] et la [[sort-niveaux|puissance des sorts]] compte aussi.`,
        ),
      ];
    },
  },
  {
    id: 'machines',
    name: 'Baliste, canon et mines',
    pic: ic('up_ballista'),
    sub: 'Les machines du rempart.',
    words: 'défense explosif tir arme de siège',
    blocks: () => {
      const a = army(),
        b = up('ballista'),
        c = up('cannon'),
        m = up('bombs');
      return [
        p('Elles tirent seules dès qu’un ennemi est en vue, et ne peuvent pas être détruites.'),
        kv(
          [
            ['Cadence', `Un tir toutes les ${sec(BALLISTA_TIME)}`],
            ['Effet', `Traverse jusqu’à ${MACHINES.pierce} ennemis en ligne`],
            ['Élément', `[[elem:physique]], ${pc(MACHINES.bolt)} de l’armure ignorée`],
          ],
          '[[up:ballista]]',
        ),
        kv(
          [
            ['Cadence', `Un tir toutes les ${sec(CANNON_TIME)}`],
            ['Effet', `Explosion de ${MACHINES.cannon} points de rayon, sur le groupe le plus serré`],
            ['Élément', '[[elem:feu]]'],
          ],
          '[[up:cannon]]',
        ),
        kv(
          [
            ['Nombre', `De ${mineCount(1)} à ${mineCount(99)}, selon le niveau`],
            ['Effet', `Explosion de ${MACHINES.mine} points de rayon, quand un ennemi au sol marche dessus`],
            ['Élément', '[[elem:feu]]'],
          ],
          '[[up:bombs]]',
        ),
        ul(
          'Les mines sont remplacées à chaque vague.',
          `Cadence accélérée par ${who((d) => d.passiveId === 'rate')}, et par les sorts de [[hero:fauvel]] et [[hero:artheon]].`,
          `Le passif ${whose((d) => d.passiveId === 'machines')} ajoute ${pc(PASSIVE.machines!.ozwald)} à leurs dégâts.`,
          'Les bonus de dégâts « pour tous » et vos critiques comptent pour elles.',
        ),
        you(
          ['Baliste', b ? `niveau ${b}, un tir toutes les ${sec(BALLISTA_TIME / a.rate)}` : 'à construire'],
          ['Canon', c ? `niveau ${c}, un tir toutes les ${sec(CANNON_TIME / a.rate)}` : 'à construire'],
          ['Mines', m ? `niveau ${m}, ${plural(mineCount(m), 'mine')} par vague` : 'à enterrer'],
        ),
      ];
    },
  },
  {
    id: 'cadence',
    name: 'La cadence et les sorts qui l’accélèrent',
    pic: ic('up_rate'),
    sub: 'Attaquer plus souvent, c’est blesser davantage.',
    words: 'vitesse attaque rapide accélérer hâte frénésie',
    blocks: () => [
      p('La cadence est le nombre d’attaques par seconde. Doublez-la, et vous doublez les dégâts.'),
      h('En permanence'),
      kv([
        ['Toute l’armée', `Passifs ${whose((d) => d.passiveId === 'rate')} : héros, archers, machines et invocations`],
        ['Archers du rempart', `[[up:rate]] et les passifs ${whose((d) => d.passiveId === 'archerRate')}`],
        ['Héros à distance', `[[cls:archer|Deux archers]] : +${pc(SYNERGY.archer)}`],
        ['Un seul héros', 'Un équipement qui donne de la cadence : [[bonus-equip]]'],
      ]),
      h('Par un sort'),
      kv([
        ['[[hero:fauvel]]', `Toute l’armée, pendant ${sec(HASTE_TIME)}`],
        ['[[hero:artheon]]', `Toute l’armée, +${pc(RALLY.k)} pendant ${sec(RALLY.time)}`],
        ['[[hero:ragna]]', `Elle seule, pendant ${sec(FRENZY_TIME)}`],
      ]),
      note(
        'Deux sorts de cadence pour toute l’armée ne s’ajoutent pas : le plus fort l’emporte. La frénésie de Ragna, elle, se multiplie avec.',
      ),
    ],
  },
  {
    id: 'force-sorts',
    name: 'Les sorts qui renforcent l’armée',
    pic: ic('cls_paladin'),
    sub: 'Frapper plus fort, pendant quelques secondes.',
    words: 'bonus dégâts tambour étendard critique pacte marque renforcer buff',
    blocks: () => {
      const a = army(),
        q = (id: string) => heroStats(id, a);
      return [
        p('Certains sorts valent moins par leurs propres dégâts, quand ils en ont, que par ce qu’ils ajoutent à tous les autres.'),
        h('Toute l’armée'),
        kv([
          ['[[hero:ushna]]', `+${pc(might(q('ushna')))} de dégâts pendant ${sec(WARCRY_TIME)}`],
          [
            '[[hero:eloise]]',
            `+${pc(might(q('eloise')))} de dégâts pendant ${sec(COVER.banner.time)}, et −${pc(COVER.banner.k)} de dégâts reçus`,
          ],
          ['[[hero:vespera]]', `+${pc(Math.min(1, pact(q('vespera'))))} de chances de critique pendant ${sec(PACT.time)}, contre ${pc(PACT.cost)} de la vie restante du château`],
          ['[[hero:horace]]', `${full(() => dec(warp(q('horace')), 2))} s de recharge en moins pour les sorts des autres héros debout`],
        ]),
        p(
          'Les dégâts en plus comptent pour les héros, les archers, les machines, les sorts, les brûlures, les poisons et les invocations. Ceux d’Ushna et d’Éloïse ne s’ajoutent pas entre eux : le plus fort l’emporte.',
        ),
        h('En affaiblissant l’ennemi'),
        p('Un ennemi marqué, endormi, rapetissé ou gelé encaisse davantage : [[etats#affaibli]].'),
        h('Le bon enchaînement'),
        ol(
          'Regroupez ou immobilisez les ennemis.',
          'Renforcez l’armée, ou affaiblissez-les.',
          'Lancez vos plus gros sorts d’attaque aussitôt.',
        ),
        cards('cadence', 'etats', 'sorts-lancer'),
      ];
    },
  },
  {
    id: 'vitesse',
    name: 'Vitesse, Enchaîner et Rejouer',
    pic: ic('g_fast'),
    sub: 'Gagner du temps, ou accumuler de l’or.',
    words: 'accélérer x2 x3 auto farm boucle répéter automatique afk',
    blocks: () => [
      h('Vitesse', undefined, 'g_fast'),
      p('×1, ×2 ou ×3, pendant la bataille. Tout accélère de la même façon : le résultat ne change pas.'),
      h('Enchaîner', 'enchainer', 'g_auto'),
      ul(
        `Après une **victoire**, la bataille suivante part toute seule, ${full(() => dec(FIGHT.next, 1))} seconde après l’apparition du bilan.`,
        'Après une défaite, le jeu s’arrête sur le bilan : à vous de choisir entre vous renforcer et réessayer.',
        'Pour reprendre la main, coupez Enchaîner pendant la bataille, ou touchez « Au château » sur le bilan.',
      ),
      h('Rejouer', 'rejouer', 'g_swap'),
      ul(
        'Après une victoire, vous restez **sur la même vague** au lieu de passer à la suivante.',
        'Avec Enchaîner, vous gagnez de l’or en boucle sur une vague facile.',
        'Ce réglage se trouve au camp, sous la prochaine vague.',
        'Le bouton du bilan devient « Rejouer la vague ».',
      ),
      h('Ce que rapporte une vague rejouée'),
      kv([
        ['Or', 'Autant que la première fois'],
        ['Gemmes et poussière d’étoile', 'Rien : une seule fois par vague'],
        ['Cristaux', 'Seulement contre un boss'],
        ['Objet', `${pc(REWARD.drop)} de chances, à partir de la vague ${REWARD.dropFrom}. Toujours un contre un boss`],
      ]),
      p('Détail : [[recompenses]].'),
      note(
        `Pour gagner de l’or, cherchez dans l’[[explorateur]] la vague la mieux payée que vous gagnez à coup sûr. Une **vague de boss** donne aussi des cristaux et un objet, et sa prime est multipliée par ${BOSS.gold}.`,
        'gold',
      ),
    ],
  },
  {
    id: 'victoire',
    name: 'Victoire',
    pic: ic('trophy'),
    sub: 'Ce que vous gagnez, et quand.',
    words: 'gagner récompense prime bilan butin',
    blocks: () => {
      const w = Math.max(1, S().best),
        a = army();
      return [
        p('La vague est gagnée quand tous les ennemis sont arrivés et vaincus.'),
        h('L’or'),
        ul(
          'Chaque ennemi vaincu paie tout de suite. Ceux qui explosent d’eux-mêmes ne paient rien.',
          `Une **prime de vague** s’ajoute à la fin. Elle est multipliée par ${BOSS.gold} pour une vague de boss.`,
          'Vos bonus d’[[res:gold|or en bataille]] comptent sur les deux.',
        ),
        you([`Prime de la vague ${w}`, `${n(Math.round(waveBonusGold(w) * a.gold * (w % 10 === 0 ? BOSS.gold : 1)))} or`]),
        h('Les gemmes, les cristaux et les objets'),
        p('Ils dépendent de la vague, et de si c’est la première fois : voir [[recompenses]].'),
        h('Les nouveautés'),
        p(
          'Le bilan annonce les héros, les colonies et les territoires que cette victoire débloque. Il ne dit rien des nouvelles améliorations : la liste complète est dans [[deblocages]].',
        ),
      ];
    },
  },
  {
    id: 'defaite',
    name: 'Défaite et abandon',
    pic: ic('up_wall'),
    sub: 'Perdre ne coûte rien.',
    words: 'perdre échec mort battu recommencer abandonner',
    blocks: () => [
      p('La vague est perdue quand la vie du château atteint zéro.'),
      ul(
        '**Tout ce que vous possédez est gardé**, or ramassé pendant la bataille compris.',
        `Vous recevez aussi ${pc(REWARD.defeat)} de la prime de la vague, sans la multiplication par ${BOSS.gold} des vagues de boss.`,
        'Votre meilleure vague ne change pas, et vous pouvez réessayer aussitôt.',
      ),
      h('Abandonner une vague'),
      p('Pause, puis « Abandonner la vague ». Le bouton agit tout de suite. Vous gardez l’or déjà ramassé, sans la consolation.'),
      h('Vous êtes bloqué ?', 'bloque', 'anvil'),
      ol(
        'Ouvrez le [[conseiller]] : il lit votre partie et dit quoi améliorer.',
        'Regardez la vague dans l’[[explorateur]], et ses [[faiblesses]].',
        'Rejouez une vague facile avec [[vitesse|Rejouer et Enchaîner]] pour gagner de l’or.',
        'Fondez vos [[sec:colonies|colonies]] : elles travaillent même sans vous.',
      ),
    ],
  },
];
