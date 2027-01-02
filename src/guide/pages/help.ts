import {
  FIGHT,
  OFFLINE_CAP_H,
  RULES,
  STAR_MAX,
  STAR_STEP,
  SYNERGY_NEED,
  TIER_LEVELS,
  TIER_SLOTS,
  heroCost,
  heroStarCost,
  isBossWave,
} from '../../config/balance';
import { ACHIEVEMENTS } from '../../data/achievements';
import { COLONIES } from '../../data/colonies';
import { EQUIP, RARITIES } from '../../data/equipment';
import { CLASS_INFO, HERO, HEROES, RARITY } from '../../data/heroes';
import type { Element, HeroClass, SkillKind } from '../../data/types';
import { UPGRADE } from '../../data/upgrades';
import { canPay, dailyReady, ownerOf, upgradeMax } from '../../systems/economy';
import { known, met } from '../../systems/bestiary';
import { achReady, achStep, achValue } from '../../systems/progress';
import { S } from '../../systems/save';
import {
  armyPower,
  heroAvailable,
  ownedHeroes,
  slotCount,
  squad,
  synergies,
  talentPointsLeft,
  tier,
  up,
} from '../../systems/stats';
import { ENEMY } from '../../data/enemies';
import { bossForWave, buildWave, waveEnemies } from '../../systems/waves';
import { Block, Page, Row, cards, go, h, ic, kv, note, p, table, ul, you } from '../types';
import { foes, n, pc, plural, price } from '../words';

// ------------------------------------------------------------------ succès et statistiques
export const PROGRESS: Page[] = [
  {
    id: 'succes',
    name: 'Les succès',
    pic: ic('trophy'),
    sub: `${ACHIEVEMENTS.length} succès, à plusieurs paliers.`,
    words: 'réussite objectif récompense palier trophée gemmes',
    blocks: () => [
      p(
        'Chaque succès a plusieurs paliers, de plus en plus hauts. Atteint, un palier se **réclame** dans le menu Succès : rien n’est versé tout seul.',
      ),
      you(
        [
          'Paliers réclamés',
          `${ACHIEVEMENTS.reduce((a, q) => a + achStep(q), 0)} / ${ACHIEVEMENTS.reduce((a, q) => a + q.steps.length, 0)}`,
        ],
        ['À réclamer maintenant', n(ACHIEVEMENTS.filter(achReady).length)],
      ),
      go('succes', 'Ouvrir les succès'),
      ...ACHIEVEMENTS.flatMap((a): Block[] => [
        h(a.name, a.id, a.icon),
        p(`Chez vous : ${n(achValue(a))}.`),
        table(
          ['Palier', 'Objectif', 'Récompense', 'État'],
          a.steps.map((v, i) => [
            String(i + 1),
            a.desc(v).replace(/\d{4,}/g, (q) => n(+q)),
            price(a.reward(i)),
            i < achStep(a) ? 'Reçue' : achValue(a) >= v ? 'À réclamer' : 'À venir',
          ]),
          [0.12, 0.42, 0.28, 0.18],
        ),
      ]),
    ],
  },
  {
    id: 'puissance',
    name: 'La puissance de l’armée',
    pic: ic('up_hero'),
    sub: 'Le nombre affiché au camp et dans les Statistiques, et ce qu’il ne dit pas.',
    words: 'power force armée calcul nombre',
    blocks: () => [
      you(['Votre puissance', n(armyPower())]),
      p('Elle résume en un nombre ce que votre armée peut faire. Elle additionne :'),
      kv([
        [
          'Chaque héros en poste',
          'Ses dégâts par seconde, critiques compris, la force de son sort rapportée à sa recharge, et sa vie s’il se bat au sol',
        ],
        ['Les archers', 'Leurs dégâts par seconde, critiques et Double corde compris'],
        ['Les machines', 'Baliste, canon et mines'],
        ['Le château', 'Sa vie, et ce que les maçons réparent'],
      ]),
      h('Ce qu’elle ne compte pas'),
      ul(
        'Le [[mana]], sa réserve et sa vitesse de retour.',
        'L’effet réel des soins, du bouclier, de la cadence et du gel : chaque sort est compté comme s’il blessait.',
        'Les bonus contre les boss et ceux des invocations.',
        'Le nombre d’ennemis touchés à la fois, les brûlures, les poisons et l’armure ignorée.',
        'Les coups mieux encaissés : deux [[cls:paladin|paladins]], le passif de [[hero:mahaut]] et la relève plus rapide de [[hero:maiwenn]].',
        'Les éléments : une armée puissante peut buter sur des ennemis qui lui résistent.',
      ),
      p('Avant un boss, le camp affiche le portrait du boss à la place de ce nombre. S’il vous est encore inconnu, vous n’en voyez que l’ombre.'),
      note('Servez-vous-en pour **comparer deux choix**, pas pour deviner si une vague passera.'),
      cards('comparer', 'conseiller'),
    ],
  },
  {
    id: 'statistiques',
    name: 'Les chroniques et le bestiaire',
    pic: ic('stats'),
    sub: 'Ce que veut dire chaque ligne du menu Statistiques.',
    words: 'statistique compteur record meilleure vague temps de jeu',
    blocks: () => [
      p('Le menu compte tout depuis le début de la partie. Certaines lignes méritent une explication.'),
      h('Campagne', 'campagne', 'wave'),
      kv([
        ['Meilleure vague', 'La plus haute vague gagnée'],
        ['Vagues repoussées', 'Toutes vos victoires, vagues rejouées comprises'],
        ['Défaites', 'Les vagues perdues. Un abandon n’en est pas une'],
        ['Ennemis vaincus', 'Ceux qui explosent d’eux-mêmes ne comptent pas'],
        ['Boss terrassés', 'Le même boss compte chaque fois qu’il tombe, même si la vague est perdue ensuite'],
        ['Or gagné', 'Toutes sources confondues, même l’or déjà dépensé'],
        ['Coffres ouverts, fusions réussies', 'Depuis le début'],
        ['Temps de jeu', 'Jeu ouvert et visible'],
      ]),
      h('Combat', 'combat', 'arms'),
      kv([
        ['Puissance de l’armée', '[[puissance|Comment elle se calcule]]'],
        ['Dégâts infligés', 'La vie réellement retirée aux ennemis'],
        ['Plus gros coup', 'La force du coup, même si l’ennemi avait moins de vie. Le coup de grâce d’[[hero:ombre]] compte pour la vie qui restait'],
        ['Coups critiques', 'Ceux de toute l’armée, sauf les dégâts qui durent : brûlures, poisons et zones au sol'],
        ['Flèches tirées', 'Archers du rempart et héros archers'],
        ['Compétences lancées', 'À la main ou en automatique'],
        [
          'Chances et dégâts critiques, bonus contre les boss',
          'Pour toute l’armée. L’équipement d’un héros s’ajoute sur sa fiche',
        ],
      ]),
      h('Royaume', 'royaume', 'up_tower'),
      kv([
        ['Vie du château', 'Améliorations, héros et talents compris'],
        ['Réparation par seconde', 'Part de la vie du château réparée en continu'],
        ['Mana maximum, mana par seconde', 'Votre réserve, et sa vitesse de retour'],
        ['Archers en poste, dégâts par flèche', 'Ceux du rempart. Les héros archers ont leur fiche'],
        ['Tirs par seconde', 'Toutes les flèches du rempart, Double corde comprise'],
        ['Bonus d’or', 'Ennemis, vagues, même perdues, et garnison. Ni colonies, ni présent, ni troc'],
        ['Début de la garde', 'Le jour où vous avez commencé la partie'],
      ]),
      h('Bestiaire', undefined, 'boss'),
      p(
        'Un ennemi s’y inscrit dès qu’il entre dans une de vos batailles. Sa page du guide s’ouvre au même moment : voir [[lire-fiche]].',
      ),
      go('statistiques', 'Ouvrir les statistiques'),
    ],
  },
];

// ------------------------------------------------------------------ conseiller
export interface Advice {
  icon: string;
  t: string;
  menu?: [id: string, label: string, o?: unknown];
}
/** Éléments qui blessent le mieux une vague, d'après les ennemis déjà croisés : nombre d'ennemis faibles, moins ceux qui résistent. */
export function bestElements(w: number): [Element, number][] {
  const m = new Map<Element, number>();
  for (const s of buildWave(w)) {
    if (!met(s.def.id)) continue;
    const k = s.def.traits.includes('boss') ? 12 : 1;
    if (s.def.weak) m.set(s.def.weak, (m.get(s.def.weak) ?? 0) + k);
    if (s.def.resist) m.set(s.def.resist, (m.get(s.def.resist) ?? 0) - k);
  }
  return [...m].filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1]);
}
/** Sorts qui soignent ou protègent le château ou ceux qui le défendent ; invocations qui barrent la route. */
const CARES: SkillKind[] = ['heal', 'regen', 'feast', 'hammer', 'drain', 'bulwark', 'mirror', 'banner', 'aegis', 'consecrate'];
const WALKERS: SkillKind[] = ['summonWolves', 'summonDead', 'summonGolem', 'macabre', 'clones'];
/** Ce qu'il y a d'utile à faire tout de suite, d'après la partie : chaque ligne est vraie au moment où la page s'ouvre. */
export function advice(): Advice[] {
  const s = S(),
    o: Advice[] = [],
    on = squad(),
    own = ownedHeroes(),
    free = own.filter((d) => !on.includes(d.id)),
    syn = synergies();
  if (dailyReady()) o.push({ icon: 'up_sack', t: 'Le [[present]] vous attend.', menu: ['ressources', 'Le prendre'] });
  const ach = ACHIEVEMENTS.filter(achReady).length;
  if (ach)
    o.push({ icon: 'trophy', t: `${plural(ach, 'récompense')} de [[succes|succès]] à réclamer.`, menu: ['succes', 'Réclamer'] });
  const pts = talentPointsLeft();
  if (pts > 0)
    o.push({
      icon: 'xp',
      t: `${plural(pts, 'point')} de [[talents-regles|talent]] à répartir.`,
      menu: ['competences', 'Répartir'],
    });
  if (on.length < slotCount() && free.length)
    o.push({
      icon: 'up_tower',
      t: `${plural(slotCount() - on.length, 'poste')} de garde vide${slotCount() - on.length > 1 ? 's' : ''}. ${free
        .slice(0, 3)
        .map((d) => `[[hero:${d.id}]]`)
        .join(', ')} ${free.length > 1 ? 'attendent' : 'attend'} une place.`,
      menu: ['heros', 'Placer un héros', free[0].id],
    });
  const hire = HEROES.filter((d) => !s.heroes[d.id] && heroAvailable(d)).sort((a, b) => (a.cost.gold ?? 0) - (b.cost.gold ?? 0)),
    pay = hire.filter((d) => canPay(d.cost));
  if (pay.length)
    o.push({
      icon: 'helmet',
      t: `Vous pouvez recruter ${pay.length > 1 ? 'l’un de ces héros : ' : ''}${pay.map((d) => `[[hero:${d.id}]]`).join(', ')}.`,
      menu: ['heros', 'Recruter', pay[0].id],
    });
  else if (hire.length)
    o.push({ icon: 'helmet', t: `Le moins cher des héros à recruter : [[hero:${hire[0].id}]], pour ${price(hire[0].cost)}.` });
  const star = own.filter((d) => {
    const q = s.heroes[d.id];
    return q.stars < STAR_MAX && q.lvl >= (q.stars + 1) * STAR_STEP && canPay(heroStarCost(q.stars, d.rarity));
  });
  if (star.length)
    o.push({
      icon: 'stardust',
      t: `${star.length > 1 ? 'Une promotion est possible, au choix : ' : 'Promotion possible pour '}${star.map((d) => `[[hero:${d.id}]]`).join(', ')}. Voir [[etoiles]].`,
      menu: ['heros', 'Promouvoir', star[0].id],
    });
  // un emplacement vide chez un héros en poste, et un objet libre qui lui va
  for (const id of on) {
    const gear = s.heroes[id].gear,
      it = s.items
        .filter(
          (i) => !ownerOf(i.uid) && !gear[EQUIP[i.base].slot] && !(HERO[id].role === 'ranged' && EQUIP[i.base].stat === 'hp'),
        )
        .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity))[0];
    if (!it) continue;
    o.push({
      icon: 'arms',
      t: `[[hero:${id}]] n’a pas d’${EQUIP[it.base].slot === 'relique' ? 'objet en relique' : EQUIP[it.base].slot}, et ${EQUIP[it.base].name} (${RARITY[it.rarity].name.toLowerCase()}) ne sert à personne.`,
      menu: ['equipements', 'Équiper', { hero: id, slot: EQUIP[it.base].slot }],
    });
    break;
  }
  const merge = RARITIES.slice(0, 4).filter((r) => s.items.filter((i) => i.rarity === r && !ownerOf(i.uid)).length >= 3);
  if (merge.length)
    o.push({
      icon: 'g_swap',
      t: `Vous avez de quoi faire une [[fusion]] : trois objets libres ${merge.map((r) => `« ${RARITY[r].name.toLowerCase()} »`).join(', ')}.`,
      menu: ['equipements', 'Fusionner'],
    });
  const col = COLONIES.find((c) => !s.colonies[c.id] && s.best >= c.unlock && canPay(c.cost(0)));
  if (col) o.push({ icon: 'house', t: `La colonie [[col:${col.id}]] peut être fondée.`, menu: ['colonies', 'Fonder'] });
  // une synergie à un héros près
  const near = (Object.keys(CLASS_INFO) as HeroClass[]).filter(
    (c) => !syn.includes(c) && on.some((id) => HERO[id].cls === c) && free.some((d) => d.cls === c),
  );
  if (near.length) {
    const d = free.find((q) => q.cls === near[0])!;
    o.push({
      icon: CLASS_INFO[near[0]].icon,
      t:
        on.length < slotCount()
          ? `Placez [[hero:${d.id}]] pour activer la synergie [[cls:${near[0]}]] : il ne manque qu’un héros.`
          : `Mettez [[hero:${d.id}]] à la place d’un héros d’une autre classe pour activer la synergie [[cls:${near[0]}]].`,
      menu: ['heros', 'Placer', d.id],
    });
  }
  const t = tier();
  if (t < TIER_LEVELS.length - 1 && TIER_SLOTS[t + 1] > TIER_SLOTS[t])
    o.push({
      icon: 'up_tower',
      t: `Encore ${plural(TIER_LEVELS[t + 1] - up('castle'), 'niveau', 'niveaux')} de [[up:castle|château]] et vous aurez ${TIER_SLOTS[t + 1]} postes de garde.`,
      menu: ['ameliorations', 'Améliorer', 0],
    });
  for (const id of ['ballista', 'cannon', 'bombs'])
    if (!up(id) && s.best + 1 >= (UPGRADE[id].unlock ?? 1)) {
      o.push({
        icon: UPGRADE[id].icon,
        t: `[[up:${id}]] : pas encore ${id === 'cannon' ? 'construit' : id === 'bombs' ? 'enterrées' : 'construite'}. Prix : ${price(UPGRADE[id].cost(0))}.`,
        menu: ['ameliorations', 'Construire', 2],
      });
      break;
    }
  if (up('archers') < upgradeMax('archers') && canPay(UPGRADE.archers.cost(up('archers'))))
    o.push({
      icon: 'up_archer',
      t: 'Vous pouvez recruter un [[up:archers|archer de plus]].',
      menu: ['ameliorations', 'Recruter', 1],
    });
  const low = on.map((id) => HERO[id]).sort((a, b) => s.heroes[a.id].lvl - s.heroes[b.id].lvl)[0];
  if (low && on.length > 1 && s.heroes[low.id].lvl * 2 < Math.max(...on.map((id) => s.heroes[id].lvl)))
    o.push({
      icon: 'xp',
      t: `[[hero:${low.id}]] est loin derrière votre meilleur héros, au niveau ${s.heroes[low.id].lvl}. Niveau suivant : ${price(heroCost(s.heroes[low.id].lvl, low.rarity))}.`,
      menu: ['heros', 'Améliorer', low.id],
    });
  if (on.length && !on.some((id) => HERO[id].role === 'melee'))
    o.push({
      icon: 'cls_guerrier',
      t: `Aucun héros au sol : ${on.some((id) => WALKERS.includes(HERO[id].skill.kind)) ? 'seules vos invocations retiennent les ennemis, et pour un temps' : 'rien ne retient les ennemis loin du mur'}. Voir [[heros-combat]].`,
    });
  if (on.length > 2 && !on.some((id) => CARES.includes(HERO[id].skill.kind)))
    o.push({ icon: 'heart', t: 'Aucun sort de [[soins|soin, de bouclier ou de protection]] parmi vos héros en poste.' });
  return o;
}

const TIPS: string[] = [
  'Un sort lancé quand les ennemis sont serrés vaut plusieurs sorts lancés trop tôt.',
  `Un héros tombé revient ${FIGHT.fallen} secondes plus tard, avec toute sa vie. Maïwenn raccourcit cette attente.`,
  'La brûlure empêche les ennemis de se régénérer.',
  'Les héros dans les tours ne peuvent pas être blessés : ne leur donnez pas d’objet qui n’ajoute que de la vie.',
  `Deux héros d’une même classe suffisent pour une synergie. Le troisième n’ajoute rien.`,
  'La composition d’une vague ne change jamais. L’explorateur de vagues la montre à l’avance.',
  'Maintenez un bouton d’achat pour acheter plusieurs niveaux de suite.',
  'Perdre une vague ne coûte rien : l’or ramassé est gardé.',
  'Les points de talent se redistribuent gratuitement, autant de fois que vous voulez.',
  `Certains ennemis soignent leurs voisins : ${pc(RULES.heal)} de leur vie, toutes les ${RULES.healEvery} secondes. Lancez vos sorts dès qu’ils arrivent.`,
  `Un ennemi spectral esquive ${pc(RULES.dodge)} des coups physiques. Tous les autres éléments le touchent à chaque fois.`,
  'Le canon et les mines sont de feu : l’armure ne les arrête pas.',
  'Une élite a quatre fois plus de vie, et rapporte quatre fois plus d’or.',
  `Vos colonies travaillent jusqu’à ${OFFLINE_CAP_H} heures quand le jeu est fermé.`,
  'La première victoire à la vague 3 donne toujours un objet.',
  'Un boss gelé ou étourdi ? Rien ne l’étourdit, et le gel le retient à peine. Les ralentissements, eux, marchent.',
  'Gardez une copie de votre code de sauvegarde : il retrouve votre partie sur n’importe quel appareil, telle qu’elle était au moment de la copie.',
  `Les flèches de feu puis de glace de « ${UPGRADE.arrow.name} » sont une apparence : leurs dégâts restent physiques.`,
  'L’ordre de vos héros sur le château décide de l’ordre des sorts automatiques.',
  'Le mana est plein au début de chaque vague : ne le gardez pas pour la suivante.',
];
export const tipOfDay = (i: number) => TIPS[((i % TIPS.length) + TIPS.length) % TIPS.length];
export const TIP_COUNT = TIPS.length;

const GLOSSARY: [string, string][] = [
  [
    'Armure',
    `Chez un ennemi, arrête ${pc(RULES.armor)} des dégâts physiques. [[armure|En savoir plus]] Chez un héros, c’est un équipement. [[equip-regles|En savoir plus]]`,
  ],
  ['Boss', 'Ennemi géant, toutes les dix vagues. [[boss-regles|En savoir plus]]'],
  ['Bouclier', 'Encaisse les coups avant la vie du château. [[soins#bouclier|En savoir plus]]'],
  ['Brûlure', 'Dégâts de feu qui durent après le coup. [[etats#brulure|En savoir plus]]'],
  ['Cadence', 'Nombre d’attaques par seconde. [[cadence|En savoir plus]]'],
  ['Classe', 'Famille d’un héros. Deux de la même activent une synergie. [[synergies|En savoir plus]]'],
  ['Colonie', 'Bâtiment du royaume, qui produit ou donne un bonus. [[colonies-regles|En savoir plus]]'],
  ['Critique', 'Coup chanceux, qui fait au moins le double. [[critiques|En savoir plus]]'],
  ['Élément', 'Nature d’une attaque : feu, glace, physique… [[elements|En savoir plus]]'],
  ['Élite', 'Ennemi rougi, plus fort et mieux payé. [[elites|En savoir plus]]'],
  ['Enchaîner', 'Après une victoire, la bataille suivante part toute seule. [[vitesse#enchainer|En savoir plus]]'],
  ['Étoile', 'Promotion d’un héros, cinq au plus. [[etoiles|En savoir plus]]'],
  ['Étourdi', 'Ne bouge plus et n’attaque plus. [[etats#etourdi|En savoir plus]]'],
  ['Forge', 'Renforce un objet contre de l’or. [[forge|En savoir plus]]'],
  ['Fusion', 'Trois objets d’une rareté en donnent un de la suivante. [[fusion|En savoir plus]]'],
  ['Garnison', 'Vos défenseurs, qui gagnent de l’or en votre absence. [[absence|En savoir plus]]'],
  ['Gel', 'Immobilise, et rend plus fragile. [[etats#gel|En savoir plus]]'],
  ['Invocation', 'Allié appelé par un sort, pour un temps. [[invocations|En savoir plus]]'],
  ['Mana', 'Énergie des sorts, commune à tous vos héros. [[mana|En savoir plus]]'],
  ['Mêlée', 'Combat au sol, devant la porte. [[heros-combat|En savoir plus]]'],
  ['Passif', 'Ce qu’un héros apporte dès qu’il est en poste, en plus de ses coups et de son sort. [[passifs|En savoir plus]]'],
  ['Perforant', 'Traverse plusieurs ennemis à la suite. [[machines|En savoir plus]]'],
  ['Point', 'Mesure des distances : l’écran fait 1 080 points de haut. [[ciblage|En savoir plus]]'],
  ['Poison', 'Dégâts qui durent après le coup. [[etats#poison|En savoir plus]]'],
  ['Poste de garde', 'Place d’un héros sur le château. [[placer|En savoir plus]]'],
  ['Prime de vague', 'Or versé à la fin d’une vague gagnée. [[victoire|En savoir plus]]'],
  ['Promotion', 'Passage d’un héros à l’étoile suivante. [[etoiles|En savoir plus]]'],
  ['Puissance', 'Force de l’armée en un nombre. [[puissance|En savoir plus]]'],
  ['Puissance de compétence', 'Force d’un sort. [[sort-niveaux|En savoir plus]]'],
  ['Rareté', 'De commun à mythique, pour les héros et les objets. [[raretes|En savoir plus]]'],
  ['Recharge', 'Temps avant qu’un sort soit de nouveau prêt. [[sorts-lancer#recharge|En savoir plus]]'],
  ['Recyclage', 'Détruire un objet contre des cristaux, et de la poussière d’étoile pour les plus rares. [[recyclage|En savoir plus]]'],
  ['Rejouer', 'Rester sur la même vague après une victoire. [[vitesse#rejouer|En savoir plus]]'],
  ['Synergie', `Bonus de ${SYNERGY_NEED} héros d’une même classe. [[synergies|En savoir plus]]`],
  ['Talent', 'Bonus permanent, payé en points gagnés avec les vagues. [[talents-regles|En savoir plus]]'],
  ['Vague inédite', 'Vague que vous gagnez pour la première fois. [[recompenses|En savoir plus]]'],
];

/** Questions fréquentes, telles qu'un joueur les pose. */
const FAQ: [string, string][] = [
  [
    'Je n’arrive plus à avancer. Que faire ?',
    'Ouvrez le [[conseiller]] : il lit votre partie. Puis regardez la vague dans l’[[explorateur]] et adaptez vos héros à ses faiblesses. Enfin, rejouez une vague facile pour gagner de l’or : [[vitesse#rejouer|Rejouer]].',
  ],
  [
    'Pourquoi mon héros ne se bat-il pas ?',
    'Il n’est pas en [[placer|poste]]. Seuls les héros placés sur le château se battent.',
  ],
  [
    'Pourquoi mon sort ne part-il pas ?',
    'Il recharge, le mana manque, ou le héros est à terre : [[sorts-lancer]]. En automatique, les héros attendent aussi le bon moment, comme un château blessé pour soigner, ou un ennemi assez près pour frapper : [[sorts-auto]].',
  ],
  [
    'Mes héros peuvent-ils mourir pour de bon ?',
    `Non. Au sol, ils reviennent après ${FIGHT.fallen} secondes, ou plus vite avec [[hero:maiwenn]]. Dans les tours, rien ne les blesse. Deux boss peuvent seulement les gêner, l’un en les étourdissant, l’autre en les ralentissant.`,
  ],
  [
    'Pourquoi mes guerriers ignorent-ils certains ennemis volants ?',
    'Ils volent trop haut pour les coups des héros au sol. Leurs sorts d’attaque les touchent s’ils sont assez près, sauf le tronc de [[hero:bastien]], qui passe dessous : [[ciblage#volants]].',
  ],
  [
    'Mes gemmes, je les dépense où ?',
    'Dans les [[coffres]] : le royal garantit au moins du rare, l’astral au moins de l’épique. Le [[troc|troqueur]] les prend aussi, contre de l’or ou des cristaux.',
  ],
  [
    'Vaut-il mieux garder ou fusionner mes objets ?',
    'Fusionnez ceux que personne ne porte. Gardez ceux que vous avez forgés : la [[fusion]] perd leurs niveaux.',
  ],
  ['Le jeu continue-t-il quand je le ferme ?', 'Pas la bataille, mais la garnison et les colonies, oui : [[absence]].'],
  [
    'Puis-je jouer sur deux appareils ?',
    'Oui, avec le [[sauvegarde#transfert|code de sauvegarde]]. La partie ne se synchronise pas toute seule.',
  ],
  ['Le jeu ralentit. Que faire ?', 'Coupez « Effets complets » dans les [[parametres]]. Les règles ne changent pas.'],
  [
    'Comment savoir qui attaquer en premier ?',
    'Vos défenseurs choisissent seuls leur cible. À vous de choisir le moment des sorts : [[sorts-lancer#visee]].',
  ],
  [
    'Y a-t-il une fin ?',
    'Non. Les vagues continuent, de plus en plus fortes. Le dernier héros, [[hero:umbriel]], arrive après la vague 199.',
  ],
];

export const HELP: Page[] = [
  {
    id: 'conseiller',
    name: 'Le conseiller',
    pic: ic('up_tome'),
    sub: 'Il lit votre partie, et vous dit quoi faire maintenant.',
    words: 'aide bloqué conseil quoi faire améliorer stratégie équipe',
    blocks: () => {
      const l = advice(),
        w = S().wave,
        el = bestElements(w),
        on = squad(),
        wave = waveEnemies(w).map((id) => ENEMY[id]),
        team = el.length ? ownedHeroes().filter((d) => el.slice(0, 3).some(([e]) => e === d.element)) : [];
      return [
        p('Cette page se remet à jour chaque fois que vous l’ouvrez.'),
        h('À faire maintenant', 'faire', 'g_check'),
        ...(l.length
          ? l.map((a): Block => ({
              k: 'tip',
              t: a.t,
              icon: a.icon,
              go: a.menu && { menu: a.menu[0], t: a.menu[1], o: a.menu[2] },
            }))
          : [note('Rien d’urgent : tout est en ordre. En avant pour la prochaine vague !', 'g_check')]),
        h(`La prochaine bataille : vague ${w}`, 'vague', 'wave'),
        ...(isBossWave(w) ? [note(`C’est une vague de boss : ${met(bossForWave(w).id) ? `[[foe:${bossForWave(w).id}]]` : 'un titan que vous n’avez encore jamais croisé'}.`, 'boss')] : []),
        kv([
          ['Ennemis', foes(wave)],
          [
            'Éléments à privilégier',
            el.length
              ? el
                  .slice(0, 3)
                  .map(([e]) => `[[elem:${e}]]`)
                  .join(', ')
              : known(wave).length < wave.length
                ? 'À découvrir : vous ne connaissez pas encore tous ces ennemis'
                : 'Aucun en particulier',
          ],
          [
            'Vos héros de ces éléments',
            team.length
              ? team.map((d) => `[[hero:${d.id}]]${on.includes(d.id) ? ' (en poste)' : ''}`).join(', ')
              : 'Aucun pour l’instant',
          ],
        ] as Row[]),
        cards(
          { to: 'explorateur', note: 'Le détail de la vague' },
          { to: 'faiblesses', note: 'Tous les éléments' },
          { to: 'comparer', note: 'Vos héros côte à côte' },
        ),
      ];
    },
  },
  {
    id: 'astuces',
    name: 'Vingt astuces',
    pic: ic('book'),
    sub: 'Petites vérités du rempart.',
    words: 'conseil truc secret saviez-vous',
    blocks: () => [ul(...TIPS)],
  },
  {
    id: 'questions',
    name: 'Questions fréquentes',
    pic: ic('g_person'),
    sub: 'Les réponses courtes aux questions de tous.',
    words: 'faq problème aide pourquoi comment',
    blocks: () => FAQ.flatMap(([q, a]): Block[] => [h(q), p(a)]),
  },
  {
    id: 'lexique',
    name: 'Le lexique',
    pic: ic('up_tome'),
    sub: 'Les mots du jeu, en une ligne.',
    words: 'définition vocabulaire mot glossaire dictionnaire',
    blocks: () => [table(['Mot', 'Ce qu’il veut dire'], GLOSSARY, [0.27, 0.73])],
  },
];
