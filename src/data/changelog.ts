/**
 * Journal des mises à jour, de la version la plus récente à la plus ancienne.
 *
 * Nouvelle version : ajouter un bloc EN TÊTE de `RELEASES` et reporter son numéro dans package.json. Rien d'autre à toucher :
 * la liste, la mise en page et le défilement s'adaptent. Exemple :
 *   {
 *     version: '1.0.1',
 *     name: 'Titre court',
 *     headline: 'Une phrase d’accroche',
 *     intro: ['Un paragraphe de présentation.'],
 *     notes: [{ title: 'Corrections', icon: 'anvil', items: ['Ce qui a été corrigé.'] }],
 *   },
 */
export interface Release {
  /** numéro à trois nombres : « 1.0.0 » */
  version: string;
  /** titre court, 22 caractères au plus : il tient sur le bouton de la liste */
  name: string;
  /** date en toutes lettres, seulement si elle est officielle */
  date?: string;
  headline: string;
  intro: string[];
  /** listes à puces, chacune sous un titre et une icône de l'atlas `icons` */
  notes?: { title: string; icon: string; items: string[] }[];
  /** derniers paragraphes, puis phrase finale mise en valeur */
  outro?: string[];
  cry?: string;
  /** affiche peinte en tête : réservée aux grandes sorties */
  cover?: boolean;
}

export const RELEASES: Release[] = [
  {
    version: '1.1.0',
    name: 'Les Grands Renforts',
    headline: '33 héros, 33 ennemis et 33 objets de plus',
    intro: [
      'L’appel du Rempart a été entendu jusqu’aux confins du royaume. Trente-trois héros arrivent, chacun avec son histoire et un sort que personne d’autre ne possède.',
      'L’ennemi aussi a grossi ses rangs : trente-trois créatures inconnues marchent sur la porte, certaines avec des pouvoirs jamais vus.',
    ],
    notes: [
      {
        title: 'Trente-trois nouveaux héros',
        icon: 'helmet',
        items: [
          'Le royaume compte désormais 66 héros, dans les dix classes. Les premiers vous rejoignent après la vague 2, le dernier après la vague 199.',
          'Trente-trois sorts inédits : une lame de fond, un mur de flammes, des bobines de foudre, un trou noir, un dragon qui survole le champ de bataille…',
          'De nouvelles façons de gagner : envoûter l’ennemi, l’endormir, le marquer, le rapetisser, le faire fuir, ou relever les vaincus dans votre camp.',
          'De nouveaux passifs pour toute l’armée : recharge plus courte, sorts plus puissants, mana, machines, soins, héros au sol plus solides.',
        ],
      },
      {
        title: 'Trente-trois nouveaux ennemis',
        icon: 'boss',
        items: [
          'De la vague 8 à la vague 182, un nouveau visage apparaît régulièrement. À vous de les découvrir.',
          'Neuf pouvoirs inédits : rage, vol de vie, coups glacés, brûle-mana, siège, tambours, épines, barrière et morts-vivants qui se relèvent.',
          'Une fois l’ennemi croisé, sa fiche du bestiaire dit ses pouvoirs, et sa page du guide la façon de le battre.',
        ],
      },
      {
        title: 'Trente-trois nouveaux objets',
        icon: 'chest',
        items: [
          'Onze armes, onze armures et onze reliques rejoignent les coffres et le butin des boss.',
          'Parmi eux, trois objets mythiques et quatre légendaires.',
        ],
      },
      {
        title: 'Le guide et les succès suivent',
        icon: 'book',
        items: [
          'Une page du guide pour chaque nouveauté, et une page de plus sur les sorts qui renforcent l’armée.',
          'Le succès « Recruteur » a une marche de plus : réunir les 66 héros.',
        ],
      },
      {
        title: 'L’ennemi garde ses secrets',
        icon: 'map',
        items: [
          'Un ennemi ou un boss que vous n’avez jamais croisé reste inconnu dans tout le guide, exactement comme au bestiaire.',
          'Ni son nom ni son image n’apparaissent : sa page, la recherche, l’index, les listes, l’explorateur de vagues et les conseils le taisent.',
          'Le camp fait pareil : avant une vague de boss, un boss jamais croisé n’est plus qu’une ombre, sans nom ni visage.',
          'Croisez-le en bataille, et tout ce qui le concerne s’ouvre aussitôt.',
        ],
      },
      {
        title: 'Des informations vérifiées',
        icon: 'stats',
        items: [
          'Le guide, les fiches, les infobulles et les menus ont été relus ligne par ligne, puis comparés aux vraies règles du jeu. Tout ce qui était faux, flou ou trompeur a été réécrit.',
          'Héros : les sorts et les passifs disent mieux qui ils touchent, ce qu’ils ne font pas, et leurs exceptions.',
          'Ennemis et boss : leurs pouvoirs, leurs vagues d’arrivée et les conseils pour les battre ont été corrigés.',
          'Royaume : or, butin, forge, colonies, temps d’absence et talents sont décrits tels qu’ils fonctionnent.',
          'Talents : le jeu n’annonce plus de points à répartir quand plus aucun talent ne peut les recevoir.',
          'Colonies : une très petite production et une petite réserve s’affichent à leur juste valeur.',
          'Quand vous rejouez une vague, le bouton du bilan dit « Rejouer la vague ».',
        ],
      },
      {
        title: 'En bataille, la promesse tenue',
        icon: 'arms',
        items: [
          'Isaure : sa charge touche toujours le groupe qu’elle vise, même au bord de l’écran.',
          'Tancrède : ses lances atteignent aussi les ennemis qui volent haut.',
          'Sorts automatiques : ceux qui portent court attendent qu’un ennemi soit à portée, au lieu de partir dans le vide. Cela concerne Brunhart, Clotaire, Godefroy, Maruk, Ragna, Tancrède et Ushna.',
          'En vitesse ×2 et ×3, les héros au sol rejoignent leur place aussi vite que le reste de la bataille.',
          'Le tutoriel ne demande plus de fonder une ferme déjà fondée.',
        ],
      },
      {
        title: 'Votre partie continue',
        icon: 'heart',
        items: [
          'Rien n’est perdu : héros, objets, améliorations et records sont gardés tels quels.',
          'Les vagues se composent autrement, car de nouveaux ennemis s’y mêlent. Les boss, eux, n’ont pas changé.',
        ],
      },
    ],
    cry: 'Le Rempart n’a jamais été aussi bien gardé.',
  },
  {
    version: '1.0.4',
    name: 'Guide du Rempart',
    headline: 'Tout le jeu, expliqué de A à Z',
    intro: [
      'Le royaume a enfin son livre. Le Guide du Rempart explique tout le jeu, du premier sort lancé jusqu’au dernier héros, comme un petit site que l’on feuillette sans quitter la partie.',
      'Ses nombres sont calculés par le jeu lui-même, avec vos améliorations, vos talents et vos équipements : ce que vous y lisez est ce qui se passe en bataille.',
    ],
    notes: [
      {
        title: 'Un livre entier dans le jeu',
        icon: 'map',
        items: [
          'Une page pour chaque héros, chaque ennemi, chaque boss, chaque objet, chaque amélioration, chaque talent, chaque colonie et chaque territoire.',
          'Des guides pas à pas : vos dix premières vagues, lancer un sort, placer ses héros, trouver des équipements, sauvegarder, jouer sans connexion.',
          'Toutes les règles de combat enfin expliquées : dégâts, critiques, armure, faiblesses, brûlure, gel, soins, invocations.',
          'Des questions fréquentes, vingt astuces, un lexique et un index de A à Z.',
        ],
      },
      {
        title: 'Des pages qui répondent',
        icon: 'stats',
        items: [
          'Des simulateurs : choisissez un niveau, une vague ou une rareté, et lisez le résultat exact.',
          'L’explorateur de vagues montre à l’avance tous les ennemis de chaque vague.',
          'Comparez vos héros côte à côte.',
          'Le conseiller lit votre partie et vous dit quoi faire maintenant, avec le bouton pour y aller.',
          'Votre parcours coche vos grandes étapes au fil de la partie.',
        ],
      },
      {
        title: 'Toujours à portée de main',
        icon: 'up_tome',
        items: [
          'Le guide s’ouvre depuis l’écran-titre, la barre du camp et la pause, ou avec la touche G.',
          'Un « ? » en haut des menus ouvre la page qui en parle.',
          'Une recherche trouve n’importe quelle page en quelques lettres, même sans accent.',
          'Il retient la page où vous en étiez.',
        ],
      },
    ],
    outro: ['Aucune règle du jeu ne change : votre partie, vos héros et vos chiffres sont exactement les mêmes.'],
    cry: 'Bonne lecture, et gardez un œil sur l’horizon.',
  },
  {
    version: '1.0.3',
    name: 'Parole tenue',
    headline: 'Ce qui est écrit est ce qui se passe',
    intro: [
      'Chaque héros, chaque sort, chaque objet et chaque compteur a été mesuré en pleine bataille, puis comparé à ce que le jeu annonce. Voici tout ce qui a été remis d’aplomb.',
      'Votre partie reste intacte. Un seul effet perd en force : la brûlure, qui durait bien trop longtemps par erreur.',
    ],
    notes: [
      {
        title: 'Des héros à leur vraie force',
        icon: 'helmet',
        items: [
          'Elwyn, Maëlys, Pyra et Astraea : leurs averses touchent enfin les ennemis volants.',
          'Sylvan, Mortis et Gromm : leurs invocations profitent des critiques et du bonus contre les boss de leur équipement. Le nuage de Vipère, les brûlures et les poisons aussi.',
          'Les cadences très élevées sont tenues jusqu’au dernier coup, même en vitesse ×3.',
          'Ragna, Fauvel et Arthéon : la cadence qu’ils donnent à tous vaut aussi pour la baliste, le canon et les invocations.',
          'Morwen : sa Moisson d’âmes soigne pour chaque ennemi touché, même au-delà de seize.',
        ],
      },
      {
        title: 'Une brûlure remise à sa place',
        icon: 'd_torch',
        items: [
          'Une forte brûlure ne dure plus sans fin : elle s’éteint après quelques secondes, et le coup suivant laisse la sienne. Même règle pour le poison.',
          'Ignis, Pyra et Drakonis font donc moins de dégâts qu’avant aux boss, surtout après leur sort.',
        ],
      },
      {
        title: 'Or et butin',
        icon: 'chest',
        items: [
          'Œil du pilleur : le bonus annoncé s’applique en entier à tous les coffres et à tous les boss.',
          'Bonus d’or : ils comptent à la pièce près, et aussi après une défaite. Les textes disent désormais « or en bataille », car les colonies, le présent du roi et le troc n’en profitent pas.',
          'Colonies : avant la fondation, la production annoncée tient compte du talent Administration.',
        ],
      },
      {
        title: 'Des informations en plus',
        icon: 'stats',
        items: [
          'Coffres : touchez-en un pour lire vos chances, rareté par rareté.',
          'Bestiaire : touchez une créature pour savoir ce que valent ses forces et ses faiblesses.',
          'Sorts et passifs : étourdissement, durée, exceptions pour les boss, tout est dit.',
          'Statistiques : les tirs par seconde comptent Double corde, les flèches tirées comptent celles des héros archers, et les dégâts infligés sont ceux que l’ennemi a vraiment subis.',
          'Puissance de l’armée : elle compte aussi les machines, les mines, Double corde et les critiques. Elle affiche donc plus qu’avant, sans que vos ennemis changent.',
        ],
      },
    ],
    cry: 'Une promesse est une promesse !',
  },
  {
    version: '1.0.2',
    name: 'Chiffres en clair',
    headline: 'Chaque nombre se lit en entier',
    intro: [
      '35,4K, 1,20M… Les grands nombres sont abrégés pour tenir à l’écran. Désormais, une petite fenêtre vous donne leur valeur complète.',
      'Sur téléphone, touchez un nombre, puis touchez ailleurs pour fermer la fenêtre. Sur ordinateur, passez simplement la souris dessus.',
    ],
    notes: [
      {
        title: 'Les nombres en entier',
        icon: 'stats',
        items: [
          'Vos ressources : le montant exact d’or, de gemmes, de cristaux et de poussière d’étoile, au camp comme en bataille.',
          'Les prix : touchez la carte d’une amélioration, d’un sort, d’un coffre ou d’une colonie pour lire le prix complet. Si une ressource manque, la fenêtre dit combien.',
          'Les statistiques, les succès, les gains, les colonies et la fiche des héros.',
          'En bataille : la vie du château, le mana, le bouclier et la vie des boss, suivis en direct.',
        ],
      },
      {
        title: 'Des objets expliqués',
        icon: 'arms',
        items: [
          'Équipements : touchez la description d’un objet pour ouvrir sa fiche complète.',
          'Elle explique chaque bonus et son calcul, puis ce que l’objet change pour le héros choisi, avant et après.',
          'Elle compare aussi avec l’objet déjà porté, et annonce ce qu’apportera la forge, au prochain niveau et au maximum.',
        ],
      },
    ],
    outro: ['Votre partie reste intacte, et l’équilibre des combats ne change pas.'],
    cry: 'Les comptes sont bons, et lisibles !',
  },
  {
    version: '1.0.1',
    name: 'Chiffres justes',
    headline: 'Chaque chiffre tient parole',
    intro: [
      'Nous avons vérifié une à une toutes les statistiques du jeu : ce que disent les textes, ce que calcule le château et ce qui se passe sur le champ de bataille. Dix-neuf écarts ont été corrigés.',
      'Aucun héros n’est affaibli, et votre partie reste intacte. Les niveaux de sort déjà payés prennent tout leur effet dès maintenant.',
    ],
    notes: [
      {
        title: 'Des héros plus forts',
        icon: 'helmet',
        items: [
          'Ragna, Fauvel, Sylvan, Mortis et Gromm : améliorer leur sort le renforce vraiment, à chaque niveau.',
          'Céleste et Anselme : leurs soins grandissent avec le niveau du sort, jusqu’à doubler au niveau 50.',
          'Zahra : ses esprits-renards profitent enfin des bonus d’invocation, le sien compris.',
          'Ignis, Pyra, Nivéa, Mirabel, Morwen et Astraea : leurs tirs infligent tous les dégâts inscrits sur leur fiche, soit 11 % de plus qu’avant.',
          'Maëlys : son Averse de givre ralentit davantage que ses flèches, et plus longtemps.',
          'Gaspard : ses carreaux transpercent entièrement les armures.',
          'Anselme : sa Litanie renforce les murs, qui encaissent 20 % de dégâts en moins tant qu’elle dure.',
          'Séraphine et Odrak frappent tous les ennemis présents, sans limite de nombre. Le souffle de Drakonis atteint le bout du champ, même sur un écran très large.',
          'Arthéon n’efface plus l’élan donné par Fauvel : le plus fort des deux l’emporte.',
        ],
      },
      {
        title: 'Château et synergies',
        icon: 'up_tower',
        items: [
          'Les mines profitent des bonus de dégâts pour tous, comme la baliste et le canon.',
          'La synergie des guérisseurs compte aussi pour les soins reçus par les héros.',
          'L’Académie des Arcanes, le talent Arcanes majeurs et la synergie des mages renforcent toutes les compétences, soins et invocations compris.',
        ],
      },
      {
        title: 'Des textes plus clairs',
        icon: 'book',
        items: [
          'Compétences : chaque sort affiche son effet réel, en dégâts, en soins ou en cadence.',
          'Améliorations : les valeurs comptent les bonus de vos héros, de vos talents et de vos colonies, comme pendant la bataille.',
          'Héros : la fiche annonce ce que rapporte la prochaine promotion.',
          'Équipements : un avertissement signale les héros à qui la vie ne sert pas.',
          'Succès, talents et passifs : les textes qui prêtaient à confusion ont été réécrits.',
        ],
      },
    ],
    cry: 'Les murs sont solides, les comptes aussi !',
  },
  {
    version: '1.0.0',
    name: 'Sortie officielle',
    headline: 'La bataille commence !',
    cover: true,
    intro: [
      'Aujourd’hui marque une étape importante : Dernier Rempart ouvre officiellement ses portes !',
      'La horde approche. Elle viendra, vague après vague, éprouver vos murailles, et le château compte désormais sur vous. Postez vos héros dans les tours, renforcez vos archers, libérez vos sorts au bon moment et tenez bon. Chaque instant compte : le dernier rempart du château, c’est vous !',
      'Cette version 1.0.0 marque le lancement officiel de l’aventure et pose les premières pierres de Dernier Rempart.',
    ],
    notes: [
      {
        title: 'Derrière les portes du château',
        icon: 'up_tower',
        items: [
          '33 héros de 10 classes à rallier, chacun avec son arme, ses animations et sa compétence.',
          'Des vagues sans fin, menées par 19 créatures et 7 boss redoutables.',
          '6 territoires à défendre, de la Prairie du Rempart aux Terres de Cendre.',
          'Un château qui grandit avec vous, du petit fort de pierre à la citadelle aux toits d’or.',
          'Des équipements à forger et à fusionner, des talents à maîtriser et des succès à décrocher.',
          '8 colonies à fonder : les unes produisent pour vous, même pendant votre absence, les autres renforcent votre armée.',
        ],
      },
    ],
    outro: [
      'Un immense merci à toutes celles et ceux qui ont découvert le jeu, l’ont testé, ont partagé leurs retours ou ont soutenu ce projet. Votre intérêt donne vie à cette aventure.',
      'L’histoire de Dernier Rempart ne fait que commencer. Ce journal accompagnera l’évolution du jeu et vous fera découvrir ses nouveautés et ses améliorations, version après version.',
      'Les portes du château sont ouvertes.',
    ],
    cry: 'À vous de défendre le dernier rempart !',
  },
];
