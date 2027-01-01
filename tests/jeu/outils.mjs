// Pilotage du vrai jeu dans Chromium : clics réels sur le canvas, sauvegardes préparées, relevé des erreurs.
import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire(import.meta.url);
const pw = (() => { try { return req('playwright'); } catch { return req('playwright-core'); } })();
export const URL_JEU = process.env.URL ?? 'http://localhost:5173/';
/** clé de la sauvegarde ; CLE=dernier-rempart.essai pour jouer les scénarios sur la version de test */
export const CLE = process.env.CLE ?? 'dernier-rempart.sauvegarde';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const BINAIRE = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {};
export const navigateur = () => pw.chromium.launch({ args: [...GL, ...(process.env.GC ? ['--js-flags=--expose-gc', '--enable-precise-memory-info'] : [])], ...BINAIRE });
/** Chromium complet, sur un profil enregistré : la version allégée ignore les règles d'installation, et la navigation privée la refuse. */
export const persistant = (dossier) => pw.chromium.launchPersistentContext(dossier, { channel: 'chromium', args: GL, ...BINAIRE });

/** Sauvegarde complète ; `o` remplace les champs de premier niveau. */
export const partie = (o = {}) => ({
  v: 1, time: Date.now(), res: { gold: 120, gems: 60, crystals: 5, stardust: 0 }, wave: 1, best: 0, upgrades: { castle: 1, arrow: 1 }, talents: {},
  heroes: { aldric: { lvl: 1, stars: 0, skill: 1, gear: {} }, elwyn: { lvl: 1, stars: 0, skill: 1, gear: {} } },
  slots: ['elwyn', 'aldric', null, null, null, null, null, null, null], items: [], uid: 1, colonies: {}, stock: {}, ach: {},
  stats: { kills: 0, bosses: 0, skills: 0, gold: 0, arrows: 0, chests: 0, merges: 0, waves: 0, defeats: 0, time: 0, damage: 0, crits: 0, maxHit: 0, started: Date.now() },
  settings: { music: 0.6, sfx: 0.8, numbers: true, shake: true, quality: 'haute' }, auto: false, autoSkill: false, speed: 1, tuto: 99, daily: Date.now(), farm: false, seen: [], ...o,
});
export const heros = (ids, lvl = 30, stars = 2, skill = 3) => Object.fromEntries(ids.map((h) => [h, { lvl, stars, skill, gear: {} }]));
export const avancee = (o = {}) => partie({
  res: { gold: 5e6, gems: 2000, crystals: 400, stardust: 60 }, wave: 42, best: 41, upgrades: { castle: 45, arrow: 40, regen: 10, mana: 12, manaRegen: 12, archers: 6, ballista: 12, cannon: 10, bombs: 9 },
  heroes: heros(['aldric', 'elwyn', 'gaspard', 'ignis', 'brunhart', 'anselme', 'isaure', 'maelys', 'ragna', 'nivea', 'voltar', 'ombre', 'celeste', 'pyra', 'godefroy']),
  slots: ['elwyn', 'aldric', 'pyra', 'voltar', 'celeste', 'isaure', 'nivea', 'ignis', 'maelys'],
  stats: { ...partie().stats, kills: 3000, bosses: 4, gold: 9e5, waves: 60 }, ...o,
});

/** Ouvre le jeu dans un contexte neuf. Sans `sw`, pas de service worker : les pannes de réseau simulées atteignent directement la page. */
export async function ouvrir(b, { w = 1280, h = 720, mobile = false, save, brut, attendre = true, route, init, url = URL_JEU, sw = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, serviceWorkers: sw ? 'allow' : 'block' });
  const p = await c.newPage();
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push('EXCEPTION ' + e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|GPU stall|AudioContext|blocked by Playwright/.test(m.text())) erreurs.push(m.type() + ' ' + m.text().slice(0, 240)); });
  const txt = brut ?? (save ? JSON.stringify(save) : null);
  await p.addInitScript(([k, t]) => { if (sessionStorage.getItem('pret')) return; sessionStorage.setItem('pret', '1'); localStorage.clear(); if (t !== null) localStorage.setItem(k, t); }, [CLE, txt]);
  if (init) await p.addInitScript(init);
  if (route) await route(p);
  await p.goto(url);
  const J = piloter(p, erreurs);
  J.contexte = c;
  if (attendre) await J.scene('Title');
  return J;
}
export function piloter(p, erreurs) {
  const J = { p, erreurs, pause: (ms) => p.waitForTimeout(ms) };
  J.ev = (f, a) => p.evaluate(f, a);
  J.quand = (f, a, t = 30000) => p.waitForFunction(f, a, { timeout: t, polling: 60 });
  J.scene = (k, t = 90000) => J.quand((k) => window.jeu?.scene?.isActive?.(k), k, t);
  J.sauve = () => J.ev((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), CLE);
  J.photo = (f) => p.screenshot({ path: f });
  /** état interne lu sur les scènes (valable aussi sur la version compilée) */
  J.etat = () => J.ev(() => { const j = window.jeu, g = j.scene.getScene('Game'), u = j.scene.getScene('Ui'), b = g.battle; return { phase: b?.phase, vague: b?.wave, ennemis: b?.enemies.length, allies: b?.allies.length, heros: b?.heroes.length, pv: b?.hp, menu: !!u.menu, popup: !!u.popup, pauseUi: !!u.paused, pauseJeu: j.scene.isPaused('Game'), resultat: !!u.result, camp: u.camp?.box.visible, hud: u.hud?.box.visible, env: g.back?.env?.id, occupe: g.busy }; });
  /** textes affichés : [{t, x, y}] en pixels de la page */
  J.textes = (sc) => J.ev((sc) => {
    const j = window.jeu, r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, out = [];
    const go = (o, al) => { if (!o.visible || o.alpha <= 0.02) return; if (o.type === 'Text' && o.text) { const m = o.getWorldTransformMatrix(); out.push({ t: o.text, x: r.left + (m.tx + (0.5 - o.originX) * o.width * m.scaleX) * k, y: r.top + (m.ty + (0.5 - o.originY) * o.height * m.scaleY) * k, w: o.width * m.scaleX * k, h: o.height * m.scaleY * k }); } o.list?.forEach((q) => go(q)); };
    for (const s of j.scene.getScenes(true)) if (!sc || s.scene.key === sc) s.children.list.forEach((o) => go(o)); return out; }, sc);
  J.voit = async (t) => (await J.textes()).some((q) => (t instanceof RegExp ? t.test(q.t) : q.t === t));
  J.attendreTexte = async (t, ms = 15000) => { const f = Date.now() + ms; while (Date.now() < f) { const q = (await J.textes()).filter((z) => (t instanceof RegExp ? t.test(z.t) : z.t === t)); if (q.length) return q[q.length - 1]; await p.waitForTimeout(80); } throw new Error(`texte absent : ${t}`); };
  J.clic = async (x, y, ms = 50) => { await p.mouse.move(x, y); await p.waitForTimeout(20); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); await p.waitForTimeout(60); };
  /** clique sur un bouton désigné par son texte */
  J.cliquer = async (t, { n = -1, ms = 50, attente = 15000 } = {}) => { await J.attendreTexte(t, attente); const l = (await J.textes()).filter((z) => (t instanceof RegExp ? t.test(z.t) : z.t === t)); const q = l.at(n); await J.clic(q.x, q.y, ms); };
  /** position d'un bouton rond désigné par son icône */
  J.bouton = (ic, n = -1) => J.ev(([ic, n]) => { const j = window.jeu, r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, out = []; const go = (o) => { if (!o.visible) return; if (o.o?.icon === ic && o.bg) { const m = o.getWorldTransformMatrix(); out.push([r.left + m.tx * k, r.top + m.ty * k]); } o.list?.forEach(go); }; j.scene.getScenes(true).forEach((s) => s.children.list.forEach(go)); return out.at(n) ?? null; }, [ic, n]);
  J.cliquerIcone = async (ic, n) => { const q = await J.bouton(ic, n); if (!q) throw new Error('bouton absent : ' + ic); await J.clic(...q); };
  /** passe l'écran-titre */
  J.entrer = async () => { await J.scene('Title'); await p.waitForTimeout(500); await J.cliquer(/Défendre le rempart|Reprendre la garde/); await J.scene('Ui'); await p.waitForTimeout(700); };
  /** fait avancer le jeu de `s` secondes sans attendre (boucle pas à pas) */
  J.avancer = (s, pas = 33) => J.ev(([s, pas]) => { const j = window.jeu; j.loop.sleep(); let t = (window.__t ??= performance.now()); for (let i = 0; i < (s * 1000) / pas; i++) { t += pas; j.scene.getScenes(true).forEach((q) => q.sys.step(t, pas)); } window.__t = t; j.loop.wake(); }, [s, pas]);
  J.taille = async (w, h) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); };
  J.fermer = () => J.contexte.close();
  return J;
}
export const vrai = (c, m) => { if (!c) throw new Error(m); };
export const egal = (a, b, m) => { if (a !== b) throw new Error(`${m} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`); };
export { fs };
