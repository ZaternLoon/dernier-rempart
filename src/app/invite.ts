import { bus } from '../core/events';

/** `lock` manque aux types du DOM : seuls les navigateurs d'Android savent verrouiller l'orientation. */
type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/**
 * Affiche montrée sur un téléphone tenu debout (`#tourner`, dans index.html). Un seul appui demande le plein écran puis le
 * paysage : le navigateur exige un geste du joueur, et Chrome n'accepte le verrou qu'une fois en plein écran.
 * Là où c'est impossible (iPhone, verrou refusé), elle invite à tourner le téléphone, ou à jouer sans le tourner.
 * C'est la feuille de style qui décide quand elle est visible ; ce module ne fait que suivre.
 */
export function invite() {
  const el = document.getElementById('tourner')!,
    page = document.documentElement,
    screenLock = screen.orientation as Lockable | undefined;
  let able = typeof page.requestFullscreen === 'function' && typeof screenLock?.lock === 'function',
    shown = false,
    busy = false,
    wait = 0;

  const show = (state: 'appui' | 'tourner') => {
    el.dataset.etat = state;
    el.classList.remove('part');
    clearTimeout(wait);
    busy = false;
  };
  const sync = () => {
    const on = getComputedStyle(el).display !== 'none';
    if (on === shown) return;
    shown = on;
    show(able ? 'appui' : 'tourner');
    if (on) bus.emit('hidden'); // combat en cours : pause, comme lorsque le joueur change d'application
  };
  const enter = async () => {
    if (busy || !able) return;
    busy = true;
    el.classList.add('part');
    try {
      if (!document.fullscreenElement) await page.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      /* refusé : le verrou reste possible dans l'application installée */
    }
    try {
      await screenLock!.lock!('landscape');
    } catch (e) {
      if ((e as Error).name === 'NotSupportedError') able = false;
      return show('tourner');
    }
    // certains grands écrans acceptent le verrou sans tourner : au bout d'un instant, on demande au joueur de le faire
    if (shown) wait = window.setTimeout(() => show('tourner'), 1500);
  };

  // le moteur écoute toute la fenêtre : sans cela, l'appui toucherait aussi le bouton caché sous l'affiche
  for (const t of ['touchstart', 'mousedown']) el.addEventListener(t, (e) => e.stopPropagation());
  el.addEventListener('click', enter);
  el.querySelector('.debout')!.addEventListener('click', (e) => {
    e.stopPropagation();
    el.hidden = true;
    sync();
  });
  window.addEventListener('resize', sync);
  window.addEventListener('orientationchange', sync);
  sync();
}
