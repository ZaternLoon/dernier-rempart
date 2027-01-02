// Version de test : la version publique (dist/) et la version de test (dist-essai/) tournent dans le même navigateur et sur le même
// domaine, le cas le plus risqué puisqu'elles y partagent le stockage. La partie du joueur ne doit jamais en souffrir.
//   npm run build && npm run build:essai && node tests/jeu/essai.mjs [contrôle…]
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { navigateur, persistant, piloter, avancee, heros, vrai, egal } from './outils.mjs';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf', mp3: 'audio/mpeg' };
const SITES = { 'dernier-rempart': 'dist', 'dernier-rempart-essai': 'dist-essai' }, CLE = 'dernier-rempart.sauvegarde', ESSAI = 'dernier-rempart.essai';
let panne = false;
const srv = http.createServer((r, a) => {
  if (panne) return r.socket.destroy();
  const [, site, ...reste] = decodeURIComponent(new URL(r.url, 'http://x').pathname).split('/'), f = path.join(SITES[site] ?? 'absent', reste.join('/') || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return a.writeHead(404).end();
  a.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const ADR = (s) => `http://localhost:${srv.address().port}/${s}/`, PUBLIC = ADR('dernier-rempart'), TEST = ADR('dernier-rempart-essai');

/** Joueur de la version publique, vague 41 ; `page(adresse)` ouvre un jeu de plus dans le même navigateur. */
async function joueur(b, sw = 'block') {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: sw }), erreurs = [];
  const nue = await c.newPage(); await nue.goto(PUBLIC + 'favicon.png'); await nue.evaluate(([k, t]) => localStorage.setItem(k, t), [CLE, JSON.stringify(avancee())]); await nue.close();
  const page = async (u) => { const p = await c.newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); await p.goto(u); const J = piloter(p, erreurs); await J.scene('Title'); await J.pause(500); return J; };
  return { c, page, fin: async () => { egal(erreurs.join('\n'), '', 'exceptions'); await c.close(); } };
}
const lire = (J, k) => J.ev((k) => localStorage.getItem(k), k), best = async (J, k) => JSON.parse((await lire(J, k)) ?? 'null')?.best;
const sansPressePapiers = (J) => J.ev(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
const copier = async (J) => { await sansPressePapiers(J); await J.cliquer('Copier le code de sauvegarde'); const t = await J.p.locator('#code-t').inputValue(); await J.p.getByRole('button', { name: 'Fermer' }).click(); await J.pause(200); return t; };
const importer = async (J, t) => { await J.cliquer('Importer un code'); await J.p.locator('#code-t').fill(t); await J.p.getByRole('button', { name: 'Charger' }).click(); };

const T = {
  /** jouer, enregistrer puis tout effacer dans la version de test : la vraie partie reste la même, au caractère près */
  async parties_separees(b) {
    const q = await joueur(b), A = await q.page(PUBLIC); vrai(await A.voit('Meilleure vague : 41'), 'partie publique reprise'); await A.p.close();
    const E = await q.page(TEST), avant = await lire(E, CLE); vrai(await E.voit(/^Version de test/), 'mention à l’écran'); vrai(await E.voit('Défendre le rempart'), 'la version de test part de zéro');
    await E.entrer(); await E.avancer(20); await E.ev(() => window.dispatchEvent(new Event('pagehide'))); egal(await best(E, ESSAI), 0, 'partie de test enregistrée à part');
    await E.cliquer('Paramètres'); await E.cliquer('Recommencer à zéro'); await E.cliquer('Tout effacer'); await E.attendreTexte('Défendre le rempart'); egal(await lire(E, CLE), avant, 'partie publique'); await E.p.close();
    const B = await q.page(PUBLIC); vrai(await B.voit('Meilleure vague : 41'), 'partie publique intacte'); vrai(!(await B.voit(/Version de test/)), 'aucune mention dans le jeu public'); await q.fin();
  },
  /** les deux jeux ouverts en même temps : aucun n'interrompt l'autre */
  async ouverts_ensemble(b) {
    const q = await joueur(b), A = await q.page(PUBLIC); await A.entrer(); const E = await q.page(TEST); await E.entrer(); await A.pause(800);
    for (const [J, n] of [[A, 'publique'], [E, 'de test']]) { vrai(!(await J.ev(() => /autre fenêtre/.test(document.body.innerText))), `version ${n} interrompue`); await J.ev(() => window.dispatchEvent(new Event('pagehide'))); }
    egal(await best(A, CLE), 41, 'partie publique'); egal(await best(E, ESSAI), 0, 'partie de test'); await q.fin();
  },
  /** une copie de la vraie partie entre dans la version de test ; rien n'en revient */
  async codes_a_sens_unique(b) {
    const q = await joueur(b), A = await q.page(PUBLIC); await A.entrer(); await A.cliquer('Paramètres'); const vraiCode = await copier(A); await A.p.close();
    const E = await q.page(TEST); await E.entrer(); await E.cliquer('Paramètres'); await importer(E, vraiCode); await E.attendreTexte('Meilleure vague : 41');
    await E.entrer(); await E.cliquer('Paramètres'); const codeTest = await copier(E); vrai(codeTest.startsWith('ESSAI.'), 'code de test marqué'); await importer(E, codeTest); await E.attendreTexte('Meilleure vague : 41'); await E.p.close();
    const B = await q.page(PUBLIC); await B.entrer(); await B.cliquer('Paramètres'); await importer(B, codeTest); await B.attendreTexte('Ce code n’est pas valide'); egal(await best(B, CLE), 41, 'partie publique'); await q.fin();
  },
  /** installées côte à côte : deux applications, deux copies hors ligne */
  async deux_applications() {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-essai-')), c = await persistant(d), vus = [];
    try {
      for (const u of [PUBLIC, TEST]) {
        const p = await c.newPage(), J = piloter(p, []); await p.goto(u); await J.scene('Title'); await J.quand(() => navigator.serviceWorker.controller?.state === 'activated');
        const s = await c.newCDPSession(p), m = await s.send('Page.getAppManifest'); egal(JSON.stringify((await s.send('Page.getInstallabilityErrors')).installabilityErrors), '[]', 'obstacles à l’installation');
        vus.push([JSON.parse(m.data).name, (await s.send('Page.getAppId')).appId]); if (u === TEST) egal((await J.ev(() => caches.keys())).sort().join(), 'dernier-rempart /dernier-rempart-essai/,dernier-rempart /dernier-rempart/', 'copies séparées');
        await p.reload(); await J.scene('Title'); await J.pause(1500); await p.close(); // au deuxième lancement, le service worker garde aussi les images
      }
      egal(vus.map((v) => v[0]).join(), 'Dernier Rempart,Dernier Rempart (test)', 'noms'); vrai(vus[0][1] !== vus[1][1], 'identités différentes');
      panne = true; const p = await c.newPage(), J = piloter(p, []); await p.goto(PUBLIC); await J.scene('Title'); vrai(!(await J.voit(/Version de test/)), 'le jeu public garde sa propre copie hors ligne');
    } finally { panne = false; await c.close(); fs.rmSync(d, { recursive: true, force: true }); }
  },
  /** page de test : 512 fichiers au plus, donc les descriptions des personnages sont dans le programme ; chacun s'affiche et se bat */
  async planches_jointes(b) {
    const fichiers = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length, noms = fs.readdirSync('dist/assets/units').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
    vrai(fichiers('dist-essai') <= 512, 'trop de fichiers pour la page de test : ' + fichiers('dist-essai')); egal(fs.readdirSync('dist-essai/assets/units').join(), noms.map((n) => n + '.webp').join(), 'planches de la version de test');
    const c = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }), ratés = [], p = await c.newPage(); p.on('response', (r) => r.status() >= 400 && ratés.push(r.url())); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/ReadPixels|GPU stall|AudioContext|blocked by Playwright/.test(m.text()) && ratés.push(m.text()));
    await p.goto(TEST + 'galerie.html'); await p.waitForFunction((n) => [...document.querySelectorAll('canvas.fond')].filter((q) => q.width !== 300).length >= n, noms.length, { timeout: 60000 });
    await p.addInitScript(([k, t]) => localStorage.setItem(k, t), [ESSAI, JSON.stringify(avancee({ wave: 120, best: 130, heroes: heros(['tancrede', 'selenia', 'umbriel']), slots: ['tancrede', 'selenia', 'umbriel', ...Array(6).fill(null)] }))]);
    await p.goto(TEST); const J = piloter(p, ratés); await J.entrer(); await J.cliquer('Combattre'); await J.quand(() => window.jeu.scene.getScene('Game').battle?.phase === 'fight'); await J.avancer(6);
    const r = await J.ev(() => { const t = window.jeu.textures, b = window.jeu.scene.getScene('Game').battle; return [...b.heroes.map((h) => h.st.def.id), ...b.enemies.map((e) => e.def.id)].map((id) => [id, t.exists('u:' + id) && t.get('u:' + id).frameTotal > 8 && !!t.get('u:' + id).customData.meta.anims]); });
    vrai(r.length > 5 && r.every((q) => q[1]), 'planches en bataille : ' + JSON.stringify(r)); egal(ratés.join('\n'), '', 'erreurs'); await c.close();
  },
  /** rien de la version de test ne passe dans les fichiers publics */
  async fichiers_publics() {
    for (const f of fs.readdirSync('dist', { recursive: true }).filter((f) => /\.(js|html|webmanifest|css)$/.test(f))) vrai(!/ESSAI\.|dernier-rempart\.essai|ersion de test|Rempart Test/.test(fs.readFileSync(path.join('dist', f), 'utf8')), 'trace de la version de test dans ' + f);
  },
};

const choix = process.argv.slice(2), file = Object.keys(T).filter((n) => !choix.length || choix.includes(n)), total = file.length; let echecs = 0;
const b = await navigateur();
const jouer = async (n) => { const t = Date.now(); try { await T[n](b); console.log('OK   ', n, Math.round((Date.now() - t) / 1000) + ' s'); } catch (e) { echecs++; console.log('ÉCHEC', n, '-', String(e.message).slice(0, 600)); } };
for (const n of file) await jouer(n); // l'un après l'autre : deux jeux ouverts ensemble occupent déjà le processeur, et `deux_applications` coupe le serveur
await b.close(); srv.closeAllConnections(); srv.close();
console.log(`${total - echecs} contrôles réussis sur ${total}`); process.exit(echecs ? 1 : 0);
