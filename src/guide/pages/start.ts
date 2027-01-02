import { TEST } from '../../config/edition';
import {
  DAILY_HOURS,
  FIRST_ARCHERS,
  OFFLINE_CAP_H,
  STAR_STEP,
  TIER_ARCHERS,
  TIER_LEVELS,
  TIER_SLOTS,
  daily,
} from '../../config/balance';
import { BOSSES, ENEMIES } from '../../data/enemies';
import { COLONIES } from '../../data/colonies';
import { ENVS } from '../../data/environments';
import { HERO, HEROES } from '../../data/heroes';
import type { Cost } from '../../data/types';
import { UPGRADE, UPGRADES } from '../../data/upgrades';
import { dailyReady } from '../../systems/economy';
import { S, fresh } from '../../systems/save';
import { squad, synergies, talentPointsSpent, up } from '../../systems/stats';
import { Page, cards, go, h, ic, kv, note, ol, p, table, ul, when, you } from '../types';
import { n, price } from '../words';

/** Ce qui devient accessible une fois `b` vagues repoussées, en liens. */
export const unlocks = (b: number) => ({
  heroes: HEROES.filter((d) => Math.max(0, d.unlockWave - 1) === b && Object.keys(fresh().heroes).indexOf(d.id) < 0).map(
    (d) => `hero:${d.id}`,
  ),
  ups: UPGRADES.filter((u) => u.unlock && u.unlock - 1 === b).map((u) => `up:${u.id}`),
  colonies: COLONIES.filter((c) => c.unlock === b).map((c) => `col:${c.id}`),
  lands: ENVS.filter((e) => e.unlock > 1 && e.unlock - 1 === b).map((e) => `env:${e.id}`),
  foes: [...ENEMIES, ...BOSSES].filter((e) => e.from - 1 === b).map((e) => `foe:${e.id}`),
});
const links = (l: string[]) => l.map((id) => `[[${id}]]`).join(', ');

/** Étapes du parcours : elles se cochent d'elles-mêmes, d'après la partie. */
export const milestones = (): { t: string; done: boolean }[] => {
  const s = S(),
    best = s.best,
    hs = Object.values(s.heroes),
    colonies = Object.values(s.colonies).filter((l) => l > 0).length;
  return [
    { t: 'Repousser la vague 1', done: best >= 1 },
    { t: 'Améliorer le [[up:castle|château]] une première fois', done: up('castle') >= 2 },
    { t: 'Améliorer les [[up:arrow|flèches des archers]] une première fois', done: up('arrow') >= 2 },
    { t: 'Recruter [[hero:gaspard]]', done: !!s.heroes.gaspard },
    { t: `Occuper ${TIER_SLOTS[0]} [[placer|postes de garde]]`, done: squad().length >= TIER_SLOTS[0] },
    { t: 'Activer une première [[synergies|synergie]]', done: synergies().length > 0 },
    { t: 'Repousser la vague 3 : elle offre toujours un objet', done: best >= 3 },
    { t: 'Donner un [[equip-regles|équipement]] à un héros', done: hs.some((q) => Object.keys(q.gear).length > 0) },
    { t: 'Fonder la [[col:ferme]]', done: !!s.colonies.ferme },
    { t: 'Dépenser un [[talents-regles|point de talent]]', done: talentPointsSpent() > 0 },
    { t: `Porter le château au niveau ${TIER_LEVELS[1]} : ${TIER_SLOTS[1]} postes`, done: up('castle') >= TIER_LEVELS[1] },
    { t: 'Améliorer le [[sort-niveaux|sort]] d’un héros', done: hs.some((q) => q.skill > 1) },
    { t: 'Ouvrir un [[coffres|coffre]]', done: s.stats.chests > 0 },
    { t: 'Vaincre le premier [[boss-regles|boss]], à la vague 10', done: best >= 10 },
    { t: `Obtenir une [[etoiles|étoile]] : un héros au niveau ${STAR_STEP}`, done: hs.some((q) => q.stars > 0) },
    { t: `Porter le château au niveau ${TIER_LEVELS[2]} : ${TIER_SLOTS[2]} postes`, done: up('castle') >= TIER_LEVELS[2] },
    { t: 'Avoir trois synergies en même temps', done: synergies().length >= 3 },
    { t: 'Réussir une [[fusion|fusion]] d’objets', done: s.stats.merges > 0 },
    { t: 'Repousser la vague 30', done: best >= 30 },
    { t: 'Repousser la vague 50', done: best >= 50 },
    { t: `Fonder les ${COLONIES.length} [[sec:colonies|colonies]]`, done: colonies >= COLONIES.length },
    { t: `Vaincre les ${BOSSES.length} [[sec:boss|boss]] : vague ${BOSSES.at(-1)!.from}`, done: best >= BOSSES.at(-1)!.from },
    { t: 'Repousser la vague 100', done: best >= 100 },
    { t: `Porter le château au niveau ${TIER_LEVELS[5]}, sa dernière apparence`, done: up('castle') >= TIER_LEVELS[5] },
    { t: `Réunir les ${HEROES.length} héros`, done: hs.length >= HEROES.length },
  ];
};

export const START: Page[] = [
  {
    id: 'but',
    name: 'Le but du jeu',
    pic: ic('up_tower'),
    sub: 'Tenir une vague de plus, toujours.',
    words: 'objectif histoire règles principe',
    blocks: () => [
      p(
        'Votre château est la dernière défense du royaume. Des **vagues** d’ennemis marchent sur lui. Vous gagnez une vague quand tous ses ennemis sont vaincus. Vous la perdez si la vie du château tombe à zéro.',
      ),
      p(
        'Entre deux vagues, vous êtes au [[camp]] : vous y dépensez votre or, vous recrutez des héros et vous préparez la suite. Le temps n’y est pas compté.',
      ),
      h('Une partie, en quatre gestes', undefined, 'map'),
      ol(
        '**Combattre.** Vos [[archers]] et vos héros attaquent seuls. À vous de lancer les [[sorts-lancer|sorts]] au bon moment.',
        '**Gagner.** Chaque ennemi vaincu donne de l’[[res:gold|or]]. Chaque vague inédite donne aussi des [[res:gems|gemmes]].',
        '**Se renforcer.** Château, archers, machines, héros, équipements, talents, colonies : tout s’améliore.',
        '**Recommencer**, une vague plus loin.',
      ),
      h('Ce qu’il faut savoir tout de suite'),
      ul(
        '**Les vagues n’ont pas de fin.** Votre meilleure vague est votre record.',
        '**Une défaite ne vous retire rien.** Elle verse même un peu d’or : voir [[defaite]].',
        'Toutes les 10 vagues, un [[sec:boss|boss]] mène l’attaque.',
        'Tout se gagne en jouant. Il n’y a **aucun achat réel** dans le jeu.',
      ),
      cards('camp', 'ecran-bataille', 'premieres-vagues', 'parcours'),
    ],
  },
  {
    id: 'camp',
    name: 'L’écran du camp',
    pic: ic('g_home'),
    sub: 'Tout ce que l’on voit entre deux vagues.',
    words: 'accueil château menu barre boutons pastille rouge puissance interface',
    blocks: () => [
      p('Le camp est l’écran où vous préparez la prochaine bataille. Voici ce qu’il montre, zone par zone.'),
      h('À gauche : votre château', undefined, 'up_tower'),
      ul(
        'Vos héros se tiennent sur leurs **postes de garde**. Touchez un poste pour choisir qui l’occupe : voir [[placer]].',
        'Un repère qui flotte signale un poste vide.',
        'Près du château, deux **achats rapides** : le niveau du [[up:castle|château]] et celui des [[up:arrow|flèches]]. Maintenez le bouton pour acheter en série.',
        'En haut, des **ronds violets** montrent vos [[synergies]] actives. Touchez-les pour lire leur effet.',
      ),
      h('À droite : la prochaine vague', undefined, 'wave'),
      ul(
        'Les deux flèches changent de vague. Vous pouvez rejouer toutes celles déjà gagnées.',
        'Sous le nom du [[sec:vagues|territoire]], les visages sont les ennemis repérés, les trois premiers seulement avant un boss. Un **?** cache ceux que vous n’avez jamais croisés.',
        'La [[puissance|Puissance]] résume la force de votre armée. Une vague de boss montre le boss à la place.',
        '**Enchaîner** et **Rejouer** : voir [[vitesse]].',
        '**Combattre** lance la bataille. Il faut au moins un héros en poste.',
      ),
      h('En haut à droite : vos ressources', undefined, 'gold'),
      p(
        'Or, gemmes, cristaux et poussière d’étoile. Survolez un compteur, ou touchez-le, pour lire le nombre en entier. Chacune a sa page : [[res:gold]], [[res:gems]], [[res:crystals]] et [[res:stardust]].',
      ),
      h('En bas : les menus', undefined, 'helmet'),
      kv([
        ['Héros', 'Recruter, faire progresser et placer : [[sec:heros]]'],
        ['Compétences', '[[sec:talents]] et [[sort-niveaux|niveau des sorts]]'],
        ['Améliorations', '[[sec:chateau]]'],
        ['Équipements', '[[sec:equipement]]'],
        ['Colonies', '[[sec:colonies]]'],
        ['Ressources', '[[sec:ressources]] : coffres, troc, présent du roi'],
        ['Succès', '[[succes]]'],
        ['Statistiques', '[[statistiques]]'],
        ['Paramètres', '[[parametres]]'],
        ['Guide', 'Ce que vous lisez. Le **?** en haut des menus l’ouvre à la bonne page'],
      ]),
      h('Les pastilles', 'pastilles', 'horn'),
      p('Une pastille qui bat sur un menu signale quelque chose à faire :'),
      kv([
        ['Héros', 'Un nouveau héros est disponible, et vous pouvez le payer'],
        ['Compétences', 'Un point de talent attend d’être dépensé'],
        ['Équipements', 'Un objet n’a pas encore été regardé'],
        ['Colonies', 'Une réserve est pleine à 90 %, ou une colonie peut être fondée'],
        ['Ressources', `Le [[present]] est prêt, toutes les ${DAILY_HOURS} heures`],
        ['Succès', 'Une récompense est à réclamer'],
      ]),
    ],
  },
  {
    id: 'ecran-bataille',
    name: 'L’écran de bataille',
    pic: ic('arms'),
    sub: 'Jauges, sorts et réglages rapides.',
    words: 'interface combat mana vie barre boutons hud',
    blocks: () => [
      h('En haut', undefined, 'heart'),
      kv([
        ['Jauge verte', 'Vie du château. Un nombre ajouté après un + est votre [[soins#bouclier|bouclier]]'],
        ['Jauge bleue', '[[mana]] disponible pour vos sorts'],
        [
          'Ruban bleu',
          'Numéro de la vague. La barre dessous avance avec les ennemis de la vague. Les renforts d’un boss et les créatures nées d’une autre n’y comptent pas',
        ],
        ['Barre rouge', 'Vie du boss, quand il arrive'],
        ['Or', 'Il monte à chaque ennemi vaincu'],
        ['Bouton rond', 'Met le jeu en pause'],
      ]),
      h('En bas à gauche : vos sorts', undefined, 'book'),
      ul(
        'Une case par héros en place. Elle **brille** quand le sort est prêt et que le mana suffit.',
        'Le nombre bleu est son prix en mana. Il rougit s’il en manque.',
        'Le nombre au centre compte les secondes avant que le sort revienne.',
        'Sous la case d’un héros au sol, sa jauge de vie. S’il tombe, le nombre compte les secondes avant son retour.',
        'Sur un écran qui n’est pas tactile, le petit chiffre est la touche du clavier qui lance le sort.',
      ),
      h('En bas à droite : trois réglages', undefined, 'g_fast'),
      kv([
        ['Vitesse', '×1, ×2 ou ×3'],
        ['Enchaîner', 'La bataille suivante part toute seule après une victoire'],
        ['Sorts auto', 'Vos héros lancent leurs sorts eux-mêmes : [[sorts-auto]]'],
      ]),
      h('Les couleurs des nombres'),
      p('Les coups affichent leurs dégâts. Quand l’écran est très chargé, certains nombres sont omis.'),
      kv([
        ['Blanc', 'Un coup ordinaire'],
        ['Jaune, plus gros, avec un « ! »', 'Un [[critiques|coup critique]], même sur une faiblesse, ou le coup de grâce d’[[hero:ombre]]'],
        ['Orange', 'Un coup sur une [[faiblesses|faiblesse]]'],
        ['Rouge', 'La vie perdue par le château'],
        ['Vert, avec un +', 'Un soin du château'],
        ['Doré, avec un +', 'L’or d’un ennemi vaincu, ou volé par [[hero:merle]]'],
        ['Bleu, avec un +', 'Le mana rendu par [[hero:liora]]'],
        ['« Esquive », en bleu', 'Un coup physique qui a traversé un ennemi [[traits#ghost|spectral]]'],
        ['« Bloqué », en bleu', 'Un coup arrêté par la [[traits#warding|barrière]] d’un ennemi'],
        ['« Raté », en bleu', 'L’attaque d’un ennemi aveuglé par [[hero:tarek]]'],
      ]),
      p('Ces nombres se coupent dans les [[parametres]], sauf ceux de l’or.'),
      h('Les alertes'),
      ul(
        'Les bords de l’écran rougissent quand le château est touché alors qu’il a perdu plus de la moitié de sa vie.',
        '**« Le rempart va céder ! »** : il reste moins de 25 % de vie. C’est le moment d’un sort de soin.',
      ),
    ],
  },
  {
    id: 'premieres-vagues',
    name: 'Vos dix premières vagues',
    pic: ic('wave'),
    sub: 'Quoi faire, dans l’ordre, jusqu’au premier boss.',
    words: 'début commencer débutant tutoriel aide',
    blocks: () => {
      const f = fresh();
      return [
        p(
          `Vous commencez avec ${price(f.res)}, un château de niveau 1 et deux héros : [[hero:aldric]], qui se bat au sol, et [[hero:elwyn]], qui tire depuis les tours. ${FIRST_ARCHERS} archers gardent déjà le rempart.`,
        ),
        h('Avant de commencer', undefined, 'up_sack'),
        p(`Menu **Ressources** : prenez le [[present]], il est prêt dès le début. Il contient ${price(daily(0) as Cost)}.`),
        h('Vague 1', undefined, 'g_play'),
        p(
          'Lancez-la sans attendre. Dès que la case d’un héros brille, touchez-la : son sort part aussitôt. Le [[mana]] revient tout seul.',
        ),
        h('Après la vague 1', undefined, 'helmet'),
        ul(
          `Recrutez [[hero:gaspard]] : ${price(HERO.gaspard.cost)}. C’est un archer, comme Elwyn. À deux, ils activent la synergie des [[cls:archer|archers]].`,
          'Avec le reste, et l’or du présent, montez le [[up:castle|château]] et les [[up:arrow|flèches]], par petites touches.',
        ),
        h('Vague 3', undefined, 'chest'),
        ul(
          'La première victoire donne **toujours un objet**. Donnez-le à un héros dans le menu Équipements.',
          `La [[col:ferme]] peut être fondée : ${price(COLONIES[0].cost(0))}. Elle produit de l’or même quand le jeu est fermé.`,
        ),
        h('Vagues 4 à 8', undefined, 'anvil'),
        ul(
          `Recrutez [[hero:ignis]] (${price(HERO.ignis.cost)}), puis [[hero:brunhart]] (${price(HERO.brunhart.cost)}) et [[hero:anselme]] (${price(HERO.anselme.cost)}).`,
          `Montez le château au niveau ${TIER_LEVELS[1]} : il change d’apparence et passe de ${TIER_SLOTS[0]} à ${TIER_SLOTS[1]} postes de garde.`,
          `Construisez la [[up:ballista]] dès qu’elle est disponible, après la vague ${UPGRADE.ballista.unlock! - 1}.`,
          'Dépensez vos [[talents-regles|points de talent]] : un toutes les deux vagues inédites, et un de plus toutes les dix.',
        ),
        h('Vague 10 : le premier boss', undefined, 'boss'),
        ul(
          'Un titan mène l’attaque. Rien ne l’étourdit ni ne le repousse : il faut des dégâts.',
          'Gardez votre mana pour lui, et un sort de soin ou de bouclier pour la fin.',
          'S’il gagne, renforcez-vous et retentez votre chance : vous ne perdez rien.',
        ),
        note(
          'Vos cristaux de départ suffisent pour un premier niveau de [[sort-niveaux|sort]] chez un héros commun.',
          'crystals',
        ),
        cards('parcours', 'boss-regles', 'conseiller'),
      ];
    },
  },
  {
    id: 'parcours',
    name: 'Votre parcours',
    pic: ic('trophy'),
    sub: 'Les grandes étapes, cochées d’après votre partie.',
    words: 'progression étapes objectifs liste suivi',
    blocks: () => {
      const l = milestones(),
        d = l.filter((q) => q.done).length;
      return [
        p(
          'Cette liste lit votre partie : une étape se coche dès qu’elle est franchie. Quelques-unes se décochent si vous revenez en arrière, comme une synergie défaite. L’ordre est un conseil, pas une obligation.',
        ),
        you(['Étapes franchies', `${d} / ${l.length}`], ['Meilleure vague', n(S().best)]),
        { k: 'steps', l },
      ];
    },
  },
  {
    id: 'deblocages',
    name: 'Ce qui se débloque, et quand',
    pic: ic('lock'),
    sub: 'Héros, améliorations, colonies et territoires, vague après vague.',
    words: 'débloquer nouveauté calendrier liste vague',
    blocks: () => {
      const rows: string[][] = [];
      for (let b = 0; b < Math.max(...HEROES.map((d) => d.unlockWave)); b++) {
        const u = unlocks(b),
          t = [
            u.heroes.length && `Héros : ${links(u.heroes)}`,
            u.ups.length && `Amélioration : ${links(u.ups)}`,
            u.colonies.length && `Colonie : ${links(u.colonies)}`,
            u.lands.length && `Territoire : ${links(u.lands)}`,
          ].filter(Boolean);
        if (t.length) rows.push([b ? `Vague ${b}` : 'Dès le début', t.join('. '), b <= S().best ? 'Oui' : 'Pas encore']);
      }
      return [
        p(
          'La première colonne est la vague à **repousser**. Dès qu’elle est gagnée, tout ce qui est sur la ligne devient disponible. Il reste à payer les héros, les améliorations et les colonies.',
        ),
        table(['Vague gagnée', 'Ce qui devient disponible', 'Débloqué'], rows, [0.17, 0.66, 0.17]),
        h('Ce qui dépend du château'),
        table(
          ['Niveau du château', 'Postes de garde', 'Archers au plus'],
          TIER_LEVELS.map((l, i) => [`Niveau ${l}`, String(TIER_SLOTS[i]), String(TIER_ARCHERS[i])]),
        ),
        p('Voir aussi [[apparences]].'),
      ];
    },
  },
];

const KEYS: [string, string][] = [
  ['Espace', 'Au camp : lancer la vague. Sur un bilan : vague suivante, ou la même avec Rejouer. Après une défaite, nouvel essai'],
  ['1 à 9', 'En bataille : lancer le sort de la case correspondante'],
  ['V', 'En bataille : changer la vitesse'],
  ['A', 'En bataille : activer ou couper Enchaîner'],
  ['S', 'En bataille : activer ou couper les sorts automatiques'],
  ['P', 'Mettre en pause, puis reprendre'],
  ['G', 'Ouvrir le guide, à la page du menu affiché ou à la dernière page lue. Le refermer'],
  ['Échap', 'Fermer la fenêtre ouverte. Sans fenêtre, en bataille : pause, puis reprise'],
  ['Espace ou Entrée', 'Sur l’écran-titre : commencer'],
];

export const CONTROLS: Page[] = [
  {
    id: 'doigt',
    name: 'Jouer au doigt',
    pic: ic('g_play'),
    sub: 'Téléphone et tablette.',
    words: 'tactile mobile android iphone toucher appui glisser',
    blocks: () => [
      kv([
        ['Un appui', 'Active un bouton, ouvre un menu, lance un sort'],
        ['Un appui sur un nombre', 'Ouvre son [[infobulles|infobulle]]'],
        ['Un appui prolongé', 'Achète en série, tant que le doigt reste posé'],
        ['Glisser', 'Fait défiler les listes et déplace les curseurs'],
      ]),
      h('L’appui prolongé', 'serie'),
      p(
        'Il marche sur les boutons qui s’achètent plusieurs fois : améliorations, niveau d’un héros, niveau d’un sort, forge d’un objet, niveau d’une colonie. Il marche aussi sur les flèches qui changent de vague. Il s’arrête seul quand les ressources manquent.',
      ),
      h('Tenir son téléphone'),
      p('Le château se défend à l’horizontale. Voir [[plein-ecran]].'),
    ],
  },
  {
    id: 'clavier',
    name: 'Jouer à la souris et au clavier',
    pic: ic('gear'),
    sub: 'Tous les raccourcis.',
    words: 'raccourci touche pc ordinateur molette espace échap',
    blocks: () => [
      h('À la souris'),
      kv([
        ['Clic', 'Active un bouton, ouvre un menu, lance un sort'],
        ['Survol', 'Affiche l’[[infobulles|infobulle]] : nombre exact, prix, détail'],
        ['Clic maintenu', 'Achète en série'],
        ['Molette', 'Fait défiler les listes. Vous pouvez aussi les faire glisser'],
      ]),
      h('Au clavier', 'touches'),
      table(['Touche', 'Effet'], KEYS, [0.26, 0.74]),
      note('Les chiffres sont ceux du haut du clavier, pas ceux du pavé numérique.'),
      h('Dans le guide', 'guide', 'map'),
      kv([
        ['Haut, Bas, Page haut, Page bas', 'Faire défiler la page'],
        ['Gauche, Droite', 'Page précédente, page suivante'],
        ['Retour arrière', 'Revenir à la page lue juste avant'],
        ['R', 'Rechercher'],
        ['Origine', 'Accueil du guide'],
      ]),
    ],
  },
  {
    id: 'infobulles',
    name: 'Lire les nombres et les infobulles',
    pic: ic('stats'),
    sub: 'K, M, Md… et le chiffre exact.',
    words: 'abréviation million milliard bulle survol unités',
    blocks: () => [
      p(
        'Les grands nombres sont raccourcis pour rester lisibles. **1,23K** veut dire 1 230 environ. L’infobulle donne le nombre en entier.',
      ),
      h('Les infobulles', 'bulle'),
      ul(
        '**À la souris** : survolez un nombre, un prix, un objet, un talent, un ennemi du bestiaire…',
        '**Au doigt** : touchez-le. Un nouvel appui n’importe où referme la bulle.',
        'Un bouton d’achat que vous ne pouvez pas payer explique, lui aussi, ce qu’il vous manque quand vous le touchez.',
      ),
      h('Les abréviations', 'unites'),
      table(
        ['Lettre', 'Se lit', 'Valeur'],
        [
          ['K', 'mille', '1 suivi de 3 zéros'],
          ['M', 'million', '1 suivi de 6 zéros'],
          ['Md', 'milliard', '1 suivi de 9 zéros'],
          ['B', 'billion', '1 suivi de 12 zéros'],
          ['Bd', 'billiard', '1 suivi de 15 zéros'],
          ['T', 'trillion', '1 suivi de 18 zéros'],
          ['Td', 'trilliard', '1 suivi de 21 zéros'],
          ['Qa', 'quatrillion', '1 suivi de 24 zéros'],
          ['Qi', 'quatrilliard', '1 suivi de 27 zéros'],
        ],
        [0.2, 0.35, 0.45],
      ),
      p('Au-delà, le nombre s’écrit en puissance de dix.'),
      h('Dans ce guide'),
      p(
        'Tous les nombres sont écrits en entier, et calculés par le jeu lui-même. Dans les cadres « Chez vous », ils tiennent compte de votre partie.',
      ),
    ],
  },
  {
    id: 'parametres',
    name: 'Les paramètres',
    pic: ic('g_music'),
    sub: 'Son, confort et affichage.',
    words: 'réglages options musique volume bruit ralenti lag secousse vibration',
    blocks: () => {
      const st = fresh().settings;
      return [
        p('Le bouton en forme d’engrenage, en haut à droite du camp, ouvre les paramètres. Ils sont aussi dans la barre du bas.'),
        kv([
          ['Musique', `Volume de la musique. Au départ : ${st.music * 100} %`],
          ['Effets', `Volume des bruitages. Au départ : ${st.sfx * 100} %`],
          ['Dégâts affichés', 'Montre ou cache les nombres de dégâts et de soins. L’or gagné reste affiché'],
          ['Secousses de caméra', 'L’écran tremble aux explosions et aux gros impacts'],
          ['Effets complets', 'À couper si le jeu ralentit : moins d’étincelles, de particules et de chiffres de dégâts'],
          ['Journal des mises à jour', 'Les nouveautés de chaque version'],
          ['Plein écran', '[[plein-ecran]]'],
          ['Code de sauvegarde', '[[sauvegarde]]'],
          ['Recommencer à zéro', 'Efface la partie, après confirmation. Les réglages de cette page sont gardés'],
        ]),
        p('Pendant une pause, deux boutons ronds coupent et remettent la musique et les bruitages.'),
        note('Aucun de ces réglages ne change les règles : avec ou sans effets complets, les combats sont les mêmes.'),
        go('parametres', 'Ouvrir les paramètres'),
      ];
    },
  },
  {
    id: 'plein-ecran',
    name: 'Plein écran et téléphone debout',
    pic: ic('g_full'),
    sub: 'Un seul appui pour passer à l’horizontale.',
    words: 'paysage portrait tourner rotation vertical horizontal',
    blocks: () => [
      h('Sur téléphone'),
      p(
        'Tenez le téléphone debout : l’affiche du jeu apparaît. Un appui lance le plein écran et tourne l’image. Certains téléphones ne permettent pas de tourner l’image tout seuls, comme les iPhone : tournez-le alors à la main. Si rien ne bouge, activez la rotation automatique du téléphone.',
      ),
      p('Quand le téléphone ne peut pas tourner l’image lui-même, l’affiche propose aussi « Jouer sans tourner ».'),
      h('Sur ordinateur'),
      p(
        'Menu Paramètres, bouton **Plein écran**. Le même bouton en fait sortir. La touche Échap aussi, comme partout dans le navigateur.',
      ),
      note(
        'Si un combat est en cours quand vous redressez le téléphone, le jeu se met en pause. Avec Enchaîner activé, le combat continue derrière l’affiche.',
      ),
    ],
  },
  {
    id: 'installer',
    name: 'Installer le jeu sur Android',
    pic: ic('g_plus'),
    sub: 'Une icône parmi vos applications.',
    words: 'application télécharger chrome samsung play store icône écran d’accueil',
    blocks: () => [
      p(
        'Le jeu installé s’ouvre en plein écran, à l’horizontale, sans barre d’adresse. C’est gratuit et il n’y a rien à chercher sur le Play Store.',
      ),
      h('Avec Chrome'),
      ol(
        'Ouvrez la page du jeu **dans Chrome**.',
        'Attendez l’affiche du jeu, **sans la toucher** : le plein écran cacherait le menu de Chrome.',
        'Ouvrez le menu ⋮, les trois points.',
        'Touchez « Ajouter à l’écran d’accueil ». Certaines versions affichent « Installer l’application ».',
        'Choisissez « Installer », puis confirmez. Ne prenez pas « Créer un raccourci » : la barre d’adresse resterait.',
        'Patientez quelques secondes : l’icône apparaît sur l’écran d’accueil ou dans la liste de vos applications.',
      ),
      p('Avec Samsung Internet, touchez plutôt l’icône d’installation de la barre d’adresse.'),
      h('En cas de souci'),
      kv([
        ['« Impossible d’installer »', 'Rechargez la page et recommencez, Chrome à jour, hors navigation privée'],
        [
          'Aucune icône',
          'Cherchez dans la liste des applications. Sur Xiaomi, Redmi et Poco, autorisez Chrome à créer des raccourcis',
        ],
        ['Barre d’adresse visible', 'C’est un simple raccourci : supprimez-le et recommencez'],
      ]),
      note('Le jeu installé depuis Chrome reprend la partie commencée dans Chrome.'),
    ],
  },
  {
    id: 'sauvegarde',
    name: 'Sauvegarde et changement d’appareil',
    pic: ic('book'),
    sub: 'Ce qui est gardé, et comment le transférer.',
    words: 'code copier importer perdre partie téléphone pc transfert cloud',
    blocks: () => [
      p(
        'La partie s’enregistre **toute seule** dans le navigateur : toutes les huit secondes, à la fin de chaque vague et quand vous quittez la page. Il n’y a pas de compte à créer.',
      ),
      h('Passer sur un autre appareil', 'transfert'),
      ol(
        'Sur le premier appareil : Paramètres, **Copier le code de sauvegarde**.',
        'Envoyez-vous ce code, par message par exemple.',
        'Sur le second : Paramètres, **Importer un code**, collez-le, puis « Charger ».',
      ),
      note(
        'Un code importé **remplace** la partie présente sur l’appareil. Un code abîmé est refusé, sans rien effacer.',
        'horn',
      ),
      h('Ce qui peut effacer une partie'),
      ul(
        'Vider les données du navigateur. Copiez votre code à l’avance.',
        'Jouer en navigation privée : la partie disparaît à la fermeture.',
        'Le bouton « Recommencer à zéro », après confirmation.',
      ),
      h('Deux fenêtres ouvertes'),
      p('La dernière ouverte garde la main. L’autre s’arrête et propose « Jouer ici », pour que les deux ne s’effacent pas.'),
      // rien de la version de test ne doit passer dans le jeu public
      ...(TEST
        ? [
            h('La version de test'),
            p('La version de test a sa propre partie, séparée de celle du jeu public. Le jeu public refuse ses codes.'),
          ]
        : []),
      go('parametres', 'Ouvrir les paramètres'),
    ],
  },
  {
    id: 'hors-ligne',
    name: 'Jouer sans connexion',
    pic: ic('hourglass'),
    sub: 'Et ce qui se passe quand vous fermez le jeu.',
    words: 'internet réseau avion coupure offline arrière-plan pause quitter',
    blocks: () => [
      p(
        'Ouvrez le jeu **deux fois** en ligne. Ensuite, il s’ouvre aussi sans connexion, avec ce qu’il a déjà chargé. Un décor ou un héros jamais vu demande une connexion.',
      ),
      h('Quitter pendant un combat'),
      ul(
        'Changer d’onglet ou d’application met le combat **en pause**.',
        'Avec Enchaîner activé, il se fige, puis reprend tout seul à votre retour, sans passer par l’écran de pause.',
        'Fermer la page arrête la vague en cours. Rien n’est retiré, et l’or déjà ramassé est gardé.',
      ),
      h('Pendant votre absence'),
      p(
        `Le royaume travaille jusqu’à ${OFFLINE_CAP_H} heures sans vous : voir [[absence]]. Vos [[sec:colonies|colonies]] produisent et votre garnison gagne de l’or.`,
      ),
      ...when(dailyReady(), note('Le [[present]] vous attend en ce moment.', 'up_sack')),
    ],
  },
];
