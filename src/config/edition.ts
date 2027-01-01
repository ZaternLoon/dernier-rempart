/**
 * Vrai dans la version de test, compilée par `npm run build:essai` ; faux partout ailleurs.
 * La valeur est connue à la compilation : ce qui en dépend disparaît entièrement de la version publique.
 */
export const TEST = import.meta.env?.MODE === 'essai';
