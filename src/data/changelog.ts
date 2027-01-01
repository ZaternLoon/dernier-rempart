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
    version: '1.0.0',
    name: 'Sortie officielle',
    headline: 'La bataille commence !',
    cover: true,
    intro: [
      'Aujourd’hui marque une étape importante : Dernier Rempart ouvre officiellement ses portes !',
      'La horde approche. Gobelins, trolls, spectres et dragons viendront, vague après vague, éprouver vos murailles, et le château compte désormais sur vous. Postez vos héros dans les tours, renforcez vos archers, libérez vos sorts au bon moment et tenez bon. Chaque instant compte : le dernier rempart du château, c’est vous !',
      'Cette version 1.0.0 marque le lancement officiel de l’aventure et pose les premières pierres de Dernier Rempart.',
    ],
    notes: [
      {
        title: 'Derrière les portes du château',
        icon: 'up_tower',
        items: [
          '33 héros de 10 classes à rallier, chacun avec son arme, ses animations et sa compétence.',
          'Des vagues sans fin, menées par 19 créatures et 7 boss redoutables, de Gorrak à Malgorth.',
          '6 territoires à défendre, de la Prairie du Rempart aux Terres de Cendre.',
          'Un château qui grandit avec vous, du petit fort de pierre à la citadelle aux toits d’or.',
          'Des équipements à forger et à fusionner, des talents à maîtriser et des succès à décrocher.',
          '8 colonies qui travaillent pour vous, même pendant votre absence.',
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
