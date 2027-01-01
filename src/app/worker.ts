/**
 * Enregistre le service worker (`sw.js`, écrit à la compilation), qui garde une copie du jeu pour les coupures de réseau.
 * Rien dans le jeu n'en dépend : un navigateur qui le refuse joue comme avant.
 */
export function worker() {
  // jeu intégré à une autre page : il n'a pas à s'installer chez elle
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || window.top !== window) return;
  // `updateViaCache` : la version du service worker se vérifie toujours auprès du serveur, jamais dans le cache du navigateur
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    // laissé à lui-même, Chrome attend que le service worker s'endorme pour chercher une nouvelle version
    .then((r) => r.active && r.update())
    .catch((e) => console.info('Copie hors ligne non vérifiée :', e.message)); // sans réseau, ou refusée par le navigateur
}
