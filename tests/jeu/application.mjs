// Application installée : joue la version compilée (dist/) servie comme sur GitHub Pages, dans un sous-dossier, et vérifie ce que
// demande le navigateur pour l'installer, le jeu sans réseau, le remplacement par une nouvelle version et les pannes du serveur.
//   npm run build && node tests/jeu/application.mjs [contrôle…]
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { navigateur, persistant, ouvrir, vrai, egal } from './outils.mjs';

const BASE = '/dernier-rempart/', TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf', m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg' };

/** Site à soi : copie de dist/, panne simulée et nouvelle version publiable en cours de partie. Cache de 10 minutes, comme GitHub Pages. */
async function site() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-app-')), lus = [];
  fs.cpSync('dist', dir, { recursive: true });
  const q = { dir, lus, panne: '' };
  const srv = http.createServer((r, a) => {
    const p = decodeURIComponent(new URL(r.url, 'http://x').pathname);
    if (q.panne === 'coupure') return r.socket.destroy();
    if (q.panne === '503') return a.writeHead(503).end('indisponible');
    const f = path.join(dir, p.slice(BASE.length) || 'index.html');
    if (!p.startsWith(BASE) || !f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return a.writeHead(404).end();
    const st = fs.statSync(f), tag = `"${st.mtimeMs.toString(36)}-${st.size}"`, h = { etag: tag, 'cache-control': 'max-age=600', 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' };
    lus.push(p.slice(BASE.length));
    if (r.headers['if-none-match'] === tag) return a.writeHead(304, h).end();
    a.writeHead(200, h); fs.createReadStream(f).pipe(a);
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  q.url = `http://localhost:${srv.address().port}${BASE}`;
  q.lire = (f) => fs.readFileSync(path.join(dir, f), 'utf8'); q.ecrire = (f, t) => fs.writeFileSync(path.join(dir, f), t);
  q.fin = () => { srv.closeAllConnections(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return q;
}
/** attend une condition asynchrone (`waitForFunction` prend une promesse pour un oui) */
const jusqua = async (J, f, a, t = 20000) => { for (const fin = Date.now() + t; !(await J.ev(f, a)); ) { if (Date.now() > fin) throw new Error('attente dépassée : ' + String(f).slice(0, 160)); await J.pause(80); } };
/** attend que le service worker soit en place et serve la page */
const enPlace = (J) => J.quand(() => navigator.serviceWorker.controller?.state === 'activated');
const copies = (J) => J.ev(async () => { const n = (await caches.keys()).filter((k) => k.startsWith('dernier-rempart')), c = await caches.open(n[0]); return (await c.keys()).map((r) => r.url.split('/dernier-rempart/')[1]); });
const sans = (J, ...admis) => egal(J.erreurs.filter((e) => !admis.some((a) => a.test(e))).join('\n'), '', 'erreurs de console');

const T = {
  /** le navigateur lui-même juge si l'application est installable, l'installe et l'ouvre dans sa fenêtre */
  async installable() {
    const s = await site(), dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-profil-')), c = await persistant(dossier), p = await c.newPage();
    try {
      await p.goto(s.url); await p.waitForFunction(() => window.jeu?.scene.isActive('Title'), null, { timeout: 60000 });
      const d = await c.newCDPSession(p), m = await d.send('Page.getAppManifest');
      egal(JSON.stringify(m.errors), '[]', 'manifeste sans erreur'); egal(m.url, s.url + 'manifest.webmanifest', 'adresse du manifeste');
      egal(JSON.stringify((await d.send('Page.getInstallabilityErrors')).installabilityErrors), '[]', 'obstacles à l’installation');
      const j = JSON.parse(m.data), abs = (u) => new URL(u, m.url).href;
      egal(j.name + '|' + j.short_name, 'Dernier Rempart|Dernier Rempart', 'nom'); egal(abs(j.start_url), s.url, 'page de départ'); egal(abs(j.scope), s.url, 'portée'); egal(j.display + ' ' + j.orientation, 'fullscreen landscape', 'fenêtre');
      for (const i of j.icons) egal(await p.evaluate(async (u) => { const q = new Image(); q.src = u; await q.decode(); return q.naturalWidth + 'x' + q.naturalHeight; }, abs(i.src)), i.sizes, 'taille de ' + i.src);
      const sansManifeste = await c.newPage(); s.ecrire('temoin.html', s.lire('index.html').replace(/<link rel="manifest"[^>]*>/, '')); await sansManifeste.goto(s.url + 'temoin.html'); await sansManifeste.waitForTimeout(500);
      vrai(/no-manifest/.test(JSON.stringify(await (await c.newCDPSession(sansManifeste)).send('Page.getInstallabilityErrors'))), 'témoin : sans manifeste, le navigateur refuse'); await sansManifeste.close();
      const manifestId = (await d.send('Page.getAppId')).appId; egal(manifestId, s.url, 'identité de l’application');
      await d.send('PWA.install', { manifestId, installUrlOrBundleUrl: s.url }); await d.send('PWA.changeAppUserSettings', { manifestId, displayMode: 'standalone' });
      const [appli] = await Promise.all([c.waitForEvent('page'), d.send('PWA.launch', { manifestId })]); await appli.waitForFunction(() => window.jeu?.scene.isActive('Title'), null, { timeout: 60000 }); vrai(await appli.evaluate(() => !matchMedia('(display-mode: browser)').matches || navigator.webdriver), 'fenêtre de l’application');
      for (const u of ['any', 'maskable']) for (const t of ['192x192', '512x512']) vrai(j.icons.some((i) => i.purpose === u && i.sizes === t), `icône ${u} ${t}`);
    } finally { await c.close(); fs.rmSync(dossier, { recursive: true, force: true }); s.fin(); }
  },
  async sans_reseau(b) {
    const s = await site(), J = await ouvrir(b, { url: s.url, sw: true });
    await enPlace(J); const c = await copies(J); for (const f of ['index.html', 'assets/ui/ui.webp', 'fonts/LilitaOne.ttf']) vrai(c.includes(f), 'copie de ' + f);
    // une première partie en ligne enregistre ce qu'elle charge
    await J.p.reload(); await J.entrer(); await J.attendreTexte('Combattre'); await J.cliquer('Combattre'); await J.quand(() => window.jeu.scene.getScene('Game').battle.phase === 'fight'); await J.pause(1500); sans(J);
    s.panne = 'coupure'; J.erreurs.length = 0; await J.p.reload(); await J.entrer(); await J.attendreTexte('Combattre'); await J.cliquer('Combattre'); await J.quand(() => window.jeu.scene.getScene('Game').battle.phase === 'fight');
    await J.avancer(4); vrai((await J.etat()).ennemis > 0, 'combat sans réseau'); await J.fermer(); s.fin();
  },
  async serveur_en_panne(b) {
    const s = await site(), J = await ouvrir(b, { url: s.url, sw: true }); await enPlace(J); s.panne = '503'; await J.p.reload(); await J.scene('Title'); vrai(await J.voit('Défendre le rempart'), 'titre malgré la panne'); await J.fermer(); s.fin();
  },
  /** une nouvelle version remplace l'ancienne dès le chargement suivant, sans fichier périmé ni manquant */
  async nouvelle_version(b) {
    const s = await site(), J = await ouvrir(b, { url: s.url, sw: true }); await enPlace(J);
    await J.p.reload(); await J.scene('Title'); await jusqua(J, async () => !!(await caches.match('assets/ui/icons.webp')));
    const js = fs.readdirSync(s.dir + '/assets').find((f) => /^jeu-.*\.js$/.test(f)), neuf = 'jeu-Nouv3au_.js', logo = 'assets/ui/icons.webp';
    s.ecrire('assets/' + neuf, s.lire('assets/' + js) + '\nwindow.version2 = true;'); fs.rmSync(s.dir + '/assets/' + js); s.ecrire('index.html', s.lire('index.html').replaceAll(js, neuf));
    fs.copyFileSync(s.dir + '/assets/ui/logo.webp', s.dir + '/' + logo); // image remplacée sous le même nom
    s.ecrire('sw.js', s.lire('sw.js').replaceAll(js, neuf).replace(new RegExp(`("${logo}":")[^"]+`), '$1change0000'));
    await J.p.reload(); await J.scene('Title'); vrai(await J.ev(() => window.version2), 'nouvelle version servie au premier chargement');
    await jusqua(J, async (n) => { const c = await caches.open((await caches.keys())[0]), k = (await c.keys()).map((r) => r.url); return k.some((u) => u.endsWith(n)) && !k.some((u) => /jeu-.*\.js$/.test(u) && !u.endsWith(n)); }, neuf);
    await jusqua(J, async ([l, n]) => (await (await caches.match(l))?.blob())?.size === n, [logo, fs.statSync(s.dir + '/' + logo).size]); // l'ancienne copie de l'image est remplacée
    await jusqua(J, async () => { const r = await navigator.serviceWorker.getRegistration(); return r.active?.state === 'activated' && !r.installing && !r.waiting; });
    s.panne = 'coupure'; await J.p.reload(); await J.scene('Title'); vrai(await J.ev(() => window.version2), 'nouvelle version, même sans réseau'); await J.fermer(); s.fin();
  },
  /** une publication incomplète ne s'installe pas : la version en place continue */
  async publication_incomplete(b) {
    const s = await site(), J = await ouvrir(b, { url: s.url, sw: true }); await enPlace(J); const avant = (await copies(J)).sort().join();
    s.ecrire('sw.js', s.lire('sw.js').replace('const SHELL = [', 'const SHELL = ["assets/absent.js",')); await J.ev(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => 0); }); await J.pause(1500);
    egal((await copies(J)).sort().join(), avant, 'copies inchangées'); s.panne = 'coupure'; await J.p.reload(); await J.scene('Title'); await J.fermer(); s.fin();
  },
  /** jeu intégré à une autre page : aucun service worker n'est enregistré chez elle */
  async dans_un_cadre(b) {
    const s = await site(); s.ecrire('cadre.html', '<iframe src="./index.html" width="1200" height="700"></iframe>');
    const c = await b.newContext(), p = await c.newPage(); await p.goto(s.url + 'cadre.html'); const f = p.frames()[1]; await f.waitForFunction(() => window.jeu?.scene.isActive('Title'), null, { timeout: 60000 }); await p.waitForTimeout(800);
    egal(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'enregistrements'); await c.close(); s.fin();
  },
};

const choix = process.argv.slice(2), file = Object.keys(T).filter((n) => !choix.length || choix.includes(n)), total = file.length; let echecs = 0;
await Promise.all(Array.from({ length: Math.min(Number(process.env.VOIES ?? 3), total) }, async () => {
  const b = await navigateur();
  for (let n; (n = file.shift()); ) {
    const t = Date.now(); let m = 'OK   ';
    try { await Promise.race([T[n](b), new Promise((_, r) => setTimeout(() => r(new Error('délai dépassé')), 120000))]); } catch (e) { echecs++; m = 'ÉCHEC'; console.log(`      ${n} : ${e.message.slice(0, 600)}`); }
    console.log(m, n, ((Date.now() - t) / 1000).toFixed(0) + ' s');
  }
  await b.close();
}));
console.log(`${total - echecs} contrôles réussis sur ${total}`);
process.exit(echecs ? 1 : 0);
