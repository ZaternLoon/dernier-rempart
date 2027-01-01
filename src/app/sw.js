/*
 * Service worker de l'application installée. Modèle : `vite.config.ts` y inscrit la liste des fichiers publiés et écrit dist/sw.js.
 *
 * Règle : le réseau d'abord, la copie locale seulement s'il fait défaut (hors ligne, serveur indisponible).
 * Une nouvelle version du jeu est donc servie dès qu'elle est en ligne, jamais masquée par une ancienne copie.
 * La page et ses scripts sont enregistrés ensemble, à l'installation : hors ligne, l'une ne peut pas appeler des scripts absents.
 */
/** Empreinte de chaque fichier de cette version. */
const FILES = __FILES__;
/** Le minimum pour ouvrir le jeu : page, scripts, styles, polices et images du premier écran. */
const SHELL = __SHELL__;

const ROOT = new URL('./', self.location).href;
const CACHE = 'dernier-rempart ' + new URL(ROOT).pathname;
const TABLE = ROOT + 'empreintes.json'; // empreintes des copies en place ; n'existe que dans le cache
const HASHED = /-[\w-]{8}\.(js|css)$/; // le nom change avec le contenu : une copie est toujours juste

/** Chemin d'une adresse dans le dossier publié ; la racine désigne index.html. */
const pathOf = (url) => decodeURIComponent(new URL(url).pathname.slice(new URL(ROOT).pathname.length)) || 'index.html';

async function prepare() {
  const c = await caches.open(CACHE);
  // tout ou rien : si un fichier manque, l'installation échoue et la version en place continue de servir
  await c.addAll(SHELL.map((p) => new Request(ROOT + p, { cache: 'no-cache' })));
  const before = await c.match(TABLE).then((r) => (r ? r.json() : {}));
  for (const r of await c.keys()) {
    const p = pathOf(r.url);
    if (r.url === TABLE || SHELL.includes(p) || (FILES[p] && FILES[p] === before[p])) continue;
    // disparu de cette version, ou modifié : l'ancienne copie ne doit plus servir
    const n = FILES[p] && (await fetch(r.url, { cache: 'no-cache' }).catch(() => null));
    if (n && n.ok) await c.put(r.url, n);
    else await c.delete(r.url);
  }
  await c.put(TABLE, new Response(JSON.stringify(FILES), { headers: { 'content-type': 'application/json' } }));
}

/** Garde une copie, sans réécrire un fichier identique à chaque lancement. */
async function keep(c, url, copy) {
  const old = await c.match(url),
    tag = copy.headers.get('etag');
  if (old && tag && old.headers.get('etag') === tag) return copy.body?.cancel();
  await c.put(url, copy);
}

async function serve(e, p) {
  const c = await caches.open(CACHE),
    url = ROOT + p,
    r = e.request;
  if (HASHED.test(p)) {
    const hit = await c.match(url);
    if (hit) return hit;
  }
  try {
    // la page est toujours revalidée : une copie du navigateur, même récente, pourrait citer des scripts remplacés
    const n = await (r.mode === 'navigate' ? fetch(r, { cache: 'no-cache' }) : fetch(r));
    if (n.ok && !SHELL.includes(p)) e.waitUntil(keep(c, url, n.clone()).catch(() => 0));
    return (n.status >= 500 && (await c.match(url))) || n;
  } catch (err) {
    const hit = await c.match(url);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('install', (e) => e.waitUntil(prepare().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range') || !r.url.startsWith(ROOT)) return;
  const p = pathOf(r.url);
  if (FILES[p]) e.respondWith(serve(e, p)); // tout autre fichier suit son chemin habituel
});
