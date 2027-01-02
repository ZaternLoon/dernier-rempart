// Campagne sur le vrai jeu, par clics : chaque scénario rejoue un défaut déjà corrigé ou un parcours essentiel.
// URL=http://localhost:5173/ node tests/jeu/regression.mjs [scénario…]   (VOIES=4 : navigateurs en parallèle)
import { navigateur, ouvrir, partie, avancee, heros, vrai, egal, CLE } from './outils.mjs';

const jeu = (f) => `(() => { const j = window.jeu, g = j.scene.getScene('Game'), u = j.scene.getScene('Ui'), b = g.battle; ${f} })()`;
const phase = (J, p, t = 30000) => J.quand((p) => window.jeu.scene.getScene('Game').battle?.phase === p, p, t);
const combattre = async (J) => { await J.cliquer('Combattre'); await phase(J, 'fight'); };
/** vide la vague en cours : le prochain pas de jeu donne la victoire */
const gagner = (J) => J.ev(jeu('b.queue = []; while (b.enemies.some((e) => !e.dead)) [...b.enemies].forEach((e) => e.dead || b.hurt(e, 1e12));'));
const perdre = (J) => J.ev(jeu('b.hp = 0.001; b.hurtCastle(1e9, 500, 700, true);'));
const ferme = async (J) => { egal(J.erreurs.join('\n'), '', 'erreurs de console'); await J.fermer(); };
/** textes de l'infobulle ouverte, séparés par « | » ; null si aucune */
const bulle = (J) => J.ev(jeu("const c = u.bubble?.box; return c ? c.list.filter((o) => o.type === 'Text').map((o) => o.text.replace(/\\u00a0/g, ' ')).join('|') : null;"));
const or = async (J) => (await J.ev(jeu('return u.res.v.gold;')));

/** Téléphone simulé : quand la page verrouille l'orientation, l'écran tourne ; quand le verrou tombe, il revient debout. */
const telephone = async (J, w = 412, h = 915) => {
  const c = await J.contexte.newCDPSession(J.p), t = { verrou: '' }, pose = (paysage) => c.send('Emulation.setDeviceMetricsOverride', { width: paysage ? h : w, height: paysage ? w : h, deviceScaleFactor: 1, mobile: true, screenOrientation: paysage ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 }, screenOrientationLockEmulation: true });
  c.on('Emulation.screenOrientationLockChanged', (e) => { t.verrou = e.locked ? e.orientation.type : ''; pose(/^landscape/.test(t.verrou)).catch(() => 0); });
  t.debout = () => pose(false); await pose(false); return t;
};
const affiche = (J) => J.ev(() => { const e = document.getElementById('tourner'); return { visible: getComputedStyle(e).display !== 'none', etat: e.dataset.etat, plein: !!document.fullscreenElement }; });

/** Banc d'essai : bataille au pas à pas, hasard figé, cibles immobiles. À placer en tête d'un `jeu(…)`. */
const BANC = `j.loop.sleep(); j.scene.stop('Ui'); let t = performance.now(); const E = b.enemies[0]?.constructor ?? (() => { while (!b.enemies.length) g.sys.step((t += 33), 33); return b.enemies[0].constructor; })(), def = b.enemies[0].def, alea = Math.random;
  const pas = (s, f) => { for (let i = 0; i < s * 60; i++) { g.sys.step((t += 1000 / 60), 1000 / 60); f?.(); } }, H = (id) => b.heroes.find((h) => h.st.def.id === id), o = {};
  b.queue = []; b.enemies.forEach((e) => e.destroy()); b.enemies = []; b.guards.forEach((q) => { q.update = () => {}; }); b.heroes.forEach((h) => { h.attendre = h.update.bind(h); }); Math.random = () => 0.5; b.army.regen = 0;
  const cible = (x, traits = []) => { const e = new E(b, { ...def, traits, weak: undefined, resist: undefined, range: 0, alt: undefined, projectile: undefined }, b.wave, false, x); e.hp = e.maxHp = 1e12; e.speed = e.dmg = 0; const u = e.update.bind(e); e.update = (dt) => { u(dt); e.x = x; }; b.enemies.push(e); return e; };
  g.tweens.killAll(); b.heroes.forEach((h) => { if (h.melee) { h.x = h.home; h.y = 890; h.down = 0; } });
  const vide = () => { b.enemies.forEach((e) => e.destroy()); b.enemies = []; }, lance = (h) => { h.skillCd = 0; b.mana = b.army.mana; if (!b.cast(h)) throw new Error('sort refusé ' + h.id); }, calme = () => b.heroes.forEach((h) => { h.cd = 1e9; });`;

const S = {
  async nouvelle_partie(b) {
    const J = await ouvrir(b, {});
    await J.cliquer('Défendre le rempart'); await J.scene('Ui');
    await J.attendreTexte(/La horde approche ! Vos archers/);
    await combattre(J); await J.avancer(60); await J.attendreTexte('Victoire', 20000);
    const s = await J.sauve(); egal(s.best, 1, 'record'); egal(s.wave, 2, 'vague suivante'); vrai(s.res.gold > 120, 'or gagné');
    await J.cliquer('Vague suivante'); await phase(J, 'fight'); egal((await J.etat()).vague, 2, 'vague lancée');
    await J.avancer(75); await J.attendreTexte('Victoire', 20000); await J.cliquer('Au château'); await J.attendreTexte('Combattre');
    await J.attendreTexte(/Dépensez votre or ici/); await J.p.reload(); await J.attendreTexte('Meilleure vague : 2', 60000);
    await J.entrer(); await J.attendreTexte('Vague 3'); await ferme(J);
  },
  async gains_absence(b) {
    const J = await ouvrir(b, { save: partie({ best: 12, wave: 13, time: Date.now() - 2 * 3600e3, colonies: { ferme: 3 } }) });
    await J.entrer(); await J.attendreTexte(/Bon retour/); vrai((await or(J)) < 130, 'le compteur attend la fermeture');
    const g = (await J.sauve()).res.gold; vrai(g > 1000, 'gains enregistrés dès l’annonce');
    await J.taille(1000, 720); await J.attendreTexte(/Bon retour/);
    await J.p.keyboard.press('Escape'); await J.quand((g) => Math.round(window.jeu.scene.getScene('Ui').res.v.gold) === g, Math.round(g)); // le compteur rejoint le total, image par image
    await J.p.reload(); await J.entrer(); egal((await J.sauve()).res.gold, g, 'gains crédités une seule fois'); vrai(!(await J.voit(/Bon retour/)), 'pas de second cadeau'); await ferme(J);
  },
  async pause_et_redimensionnement(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); await combattre(J); await J.pause(600);
    await J.p.keyboard.press('Escape'); await J.attendreTexte('Pause'); await J.taille(1000, 700); await J.attendreTexte('Pause');
    let e = await J.etat(); vrai(e.pauseUi && e.pauseJeu, 'toujours en pause');
    await J.cliquer('Reprendre'); e = await J.etat(); vrai(!e.pauseUi && !e.pauseJeu && e.phase === 'fight', 'combat repris');
    await J.p.keyboard.press('p'); await J.cliquer('Abandonner la vague'); await J.attendreTexte('Combattre'); egal((await J.etat()).phase, 'camp', 'retour au camp'); await ferme(J);
  },
  async victoire_et_redimensionnement(b) {
    const J = await ouvrir(b, { save: partie({ wave: 2, best: 1 }) }); await J.entrer(); await combattre(J); await gagner(J); await phase(J, 'won');
    await J.pause(100); egal((await J.sauve()).best, 2, 'victoire enregistrée à l’instant');
    await J.taille(1000, 700); await J.attendreTexte('Victoire'); await J.taille(1280, 720); await J.attendreTexte('Victoire');
    await J.cliquer('Au château'); await J.attendreTexte('Vague 3'); await ferme(J);
  },
  async menu_et_redimensionnement(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); await J.cliquer('Compétences'); await J.attendreTexte('Talents');
    await J.taille(1000, 740); await J.attendreTexte('Talents'); await J.p.keyboard.press('Escape'); await J.pause(300); await J.taille(1280, 720); await J.attendreTexte('Combattre');
    vrai(!(await J.etat()).menu, 'menu fermé non rouvert'); await ferme(J);
  },
  /** chaque redimensionnement reconstruit l'interface : aucun menu ne doit rester abonné derrière */
  async abonnements_liberes(b) {
    const J = await ouvrir(b, { save: avancee(), init: () => { const add = Set.prototype.add; window.__sets = new Set(); Set.prototype.add = function (x) { if (typeof x === 'function') add.call(window.__sets, this); return add.call(this, x); }; } }); await J.entrer();
    const abonnes = () => J.ev(() => [...window.__sets].reduce((n, q) => n + q.size, 0)), repos = await abonnes(); vrai(repos > 20, 'compteur branché');
    for (const n of ['Équipements', 'Ressources', 'Héros']) {
      await J.cliquer(n); await J.quand(() => window.jeu.scene.getScene('Ui').menu, null, 60000); await J.pause(200); const ouvert = await abonnes();
      for (const w of [1000, 1100, 1200, 1280]) await J.taille(w, 720); await J.quand(() => window.jeu.scene.getScene('Ui').menu, null, 20000); egal(await abonnes(), ouvert, n + ' rouvert sans doublon');
      await J.p.keyboard.press('Escape'); await J.pause(300); egal(await abonnes(), repos, n + ' refermé');
    }
    await ferme(J);
  },
  /** l'absence reste due tant qu'elle n'a pas été créditée, même si le jeu est refermé entre-temps */
  async absence_non_creditee(b) {
    const J = await ouvrir(b, { save: partie({ best: 12, wave: 13, time: Date.now() - 2 * 3600e3, colonies: { ferme: 3 } }) }); await J.pause(600);
    await J.ev(() => window.dispatchEvent(new Event('pagehide'))); await J.p.reload(); await J.entrer(); await J.attendreTexte(/Bon retour/); const g = (await J.sauve()).res.gold; vrai(g > 1000, 'gains versés à la seconde visite');
    await J.p.keyboard.press('Escape'); await J.p.reload(); await J.entrer(); egal((await J.sauve()).res.gold, g, 'versés une seule fois'); await ferme(J);
  },
  /** un combat lancé pendant le chargement d'un menu : ni voile ni sablier par-dessus */
  async combat_pendant_un_chargement(b) {
    let lent = false; const J = await ouvrir(b, { save: avancee(), route: (p) => p.route('**/assets/**', async (r) => { if (lent && /map\.webp/.test(r.request().url())) await new Promise((q) => setTimeout(q, 9000)); await r.continue(); }) }); await J.entrer(); lent = true;
    await J.cliquer('Colonies'); await J.pause(700); const voiles = () => J.ev(() => window.jeu.scene.getScene('Ui').children.list.filter((o) => o.depth === 98 || o.depth === 99).length); vrai((await voiles()) > 0, 'sablier affiché');
    await J.p.keyboard.press('Space'); await phase(J, 'fight', 60000); egal(await voiles(), 0, 'écran dégagé'); await ferme(J);
  },
  async abandon_et_aide(b) {
    const J = await ouvrir(b, { save: partie({ tuto: 1 }) }); await J.entrer(); await combattre(J); await J.avancer(6); await J.attendreTexte(/Touchez une compétence/); await J.p.keyboard.press('Escape'); await J.cliquer('Abandonner la vague'); await J.attendreTexte('Combattre'); await J.pause(400); vrai(!(await J.voit(/Touchez une compétence/)), 'bulle retirée'); await ferme(J);
  },
  async volume_importe(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); const son = () => J.ev(() => window.jeu.sound.sounds.filter((q) => q.key.startsWith('m:') && q.isPlaying && q.volume > 0.01).length); await J.quand(() => window.jeu.sound.sounds.some((q) => q.key.startsWith('m:') && q.isPlaying && q.volume > 0.01));
    const code = Buffer.from(JSON.stringify(avancee({ settings: { ...partie().settings, music: 0 } }))).toString('base64'); await J.cliquer('Paramètres'); await J.cliquer('Importer un code'); await J.p.locator('#code-t').fill(code); await J.p.getByRole('button', { name: 'Charger' }).click(); await J.scene('Title'); await J.pause(2500); egal(await son(), 0, 'musique coupée par la partie importée'); await ferme(J);
  },
  /** un coup de zone ne frappe pas les gelées qu'il vient de faire naître */
  async gelees_et_coup_de_zone(b) {
    const J = await ouvrir(b, { save: avancee({ slots: ['brunhart', 'ragna', 'godefroy', 'aldric', 'isaure', null, null, null, null], upgrades: { castle: 45, arrow: 1 } }) }); await J.entrer(); await combattre(J);
    const r = await J.ev(() => { const b = window.jeu.scene.getScene('Game').battle; const h = b.heroes.find((q) => q.melee && q.st.def.aoe); const w = { ...b.queue[0], elite: false }; b.queue = []; window.jeu.loop.sleep(); b.spawn(w); const e = b.enemies.at(-1); e.has = (t) => t === 'split'; e.x = h.x + 40; e.hp = 1; const avant = b.enemies.length; h.strike(e); const nes = b.enemies.filter((q) => q !== e && !q.dead); window.jeu.loop.wake(); return { heros: h.st.def.id, avant, nes: nes.length, intacts: nes.filter((q) => q.hp === q.maxHp).length }; });
    vrai(r.nes > 0, 'division ' + JSON.stringify(r)); egal(r.intacts, r.nes, 'petites gelées intactes'); await ferme(J);
  },
  async rotation_titre(b) {
    const J = await ouvrir(b, { w: 390, h: 844, mobile: true }); await J.taille(844, 390); await J.pause(500);
    const [x, W] = await J.ev(() => { const j = window.jeu; return [j.scene.getScene('Title').logo.x, j.scale.width]; }); egal(x, W / 2, 'logo centré'); vrai(W > 2000, 'largeur du paysage'); await ferme(J);
  },
  async achat_maintenu(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer();
    const pos = () => J.ev(jeu("const r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, m = u.camp.quickBtns[1].getWorldTransformMatrix(); return [r.left + m.tx * k, r.top + m.ty * k];"));
    const niveau = async () => { await J.ev(() => window.dispatchEvent(new Event('pagehide'))); return (await J.sauve()).upgrades.arrow; };
    const q = await pos(); await J.clic(...q); egal(await niveau(), 41, 'un clic, un niveau');
    await J.clic(...q, 2500); const n = await niveau(); vrai(n >= 46, `achat en série (niveau ${n})`); await J.pause(600); egal(await niveau(), n, 'arrêt au relâchement');
    await J.cliquer('Héros'); await J.attendreTexte(/^Niveau 31$/, 60000); await J.cliquer(/^Niveau 31$/, { ms: 2000 }); vrai(await J.voit(/^Niveau 3[4-9]|^Niveau [4-9]\d/), 'série dans un menu'); await ferme(J);
  },
  async animations_liberees(b) {
    const J = await ouvrir(b, { save: avancee({ slots: [null, 'elwyn'] }) }); await J.entrer(); await J.pause(500);
    const n = () => J.ev(jeu('return [u.tweens.getTweens().length, g.tweens.getTweens().length, u.children.length, g.children.length];'));
    const a = await n(); for (let i = 0; i < 40; i++) await J.ev(jeu('u.camp.refresh();')); await J.pause(500); const z = await n(); vrai(z.every((v, i) => v <= a[i] + 4), `animations ou objets accumulés : ${a} → ${z}`); await ferme(J);
  },
  async reseau_coupe_en_jeu(b) {
    let coupe = true;
    const J = await ouvrir(b, { save: avancee({ wave: 20 }), route: (p) => p.route(/units\/(spider|arachnea|skeleton)\.|bg\/map/, (r) => (coupe ? r.abort() : r.continue())) });
    await J.entrer(); await J.cliquer('Combattre'); await J.attendreTexte(/Chargement impossible/); await J.attendreTexte('Combattre'); egal((await J.etat()).phase, 'camp', 'retour au camp');
    await J.pause(2500); await J.cliquer('Colonies'); await J.attendreTexte(/Chargement impossible/); vrai(!(await J.etat()).menu, 'menu incomplet non ouvert');
    coupe = false; await combattre(J); await J.avancer(5); vrai((await J.etat()).ennemis > 0, 'combat au second essai');
    J.erreurs.splice(0, 1e9, ...J.erreurs.filter((e) => !/Failed to load resource|Failed to process file/.test(e))); await ferme(J);
  },
  async reseau_coupe_au_demarrage(b) {
    for (const f of [/ui\/logo/, /fx\/fireball\.|castle\.json/]) {
      let coupe = true;
      const J = await ouvrir(b, { attendre: false, route: (p) => p.route(f, (r) => (coupe ? r.abort() : r.continue())) });
      await J.p.getByRole('button', { name: 'Réessayer' }).waitFor({ timeout: 60000 }); coupe = false; await J.p.getByRole('button', { name: 'Réessayer' }).click();
      await J.scene('Title'); await J.entrer(); await J.attendreTexte('Combattre'); await J.fermer();
    }
  },
  async sans_webgl(b) {
    const J = await ouvrir(b, { attendre: false, init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; } });
    await J.p.getByText(/n’affiche pas le WebGL/).waitFor({ timeout: 20000 }); await ferme(J);
  },
  async contexte_graphique_perdu(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); await combattre(J);
    await J.ev(async () => { const x = window.jeu.renderer.gl.getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise((r) => setTimeout(r, 600)); x.restoreContext(); });
    await J.pause(1500); await J.avancer(3);
    const sombre = await J.ev(() => new Promise((r) => window.jeu.renderer.snapshotArea(600, 200, 200, 200, (i) => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, 200, 200).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; r(s / (d.length / 4)); })));
    vrai(sombre > 60, `image redevenue visible (${Math.round(sombre)})`); J.erreurs.length = 0; await J.fermer();
  },
  async menus_rapides(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); await J.ev(jeu("u.open('heros'); u.open('colonies');")); await J.attendreTexte('Tout récolter', 60000); await J.pause(400);
    const n = () => J.ev(jeu("return u.children.list.filter((o) => o.body2 && o.w > 900).length;")); egal(await n(), 1, 'une seule fenêtre'); await J.p.keyboard.press('Escape'); await J.pause(400); egal(await n(), 0, 'fenêtre fermée');
    await J.fermer();
    const K = await ouvrir(b, { save: avancee() }); await K.entrer(); await K.ev(jeu("u.open('heros'); g.launch();")); await phase(K, 'fight'); await K.pause(5000); const e = await K.etat(); vrai(!e.menu && e.phase === 'fight', 'aucun menu par-dessus le combat'); await ferme(K);
  },
  async sauvegardes_abimees(b) {
    const cas = { 'json coupé': '{"v":1,"res":', nul: 'null', tableau: '[]', 'héros inconnu': partie({ slots: ['xyz', 'aldric'] }), 'aucun héros': partie({ heroes: { xyz: 1 }, slots: [] }), 'objet inconnu': partie({ items: [{ uid: 1, base: 'zzz', rarity: 'rare', lvl: 1 }] }), 'valeurs fausses': partie({ res: { gold: null, gems: 'a', crystals: 5 }, wave: null, speed: 99, settings: null, stats: 3 }), 'places fausses': partie({ slots: 5 }), 'vague 0': partie({ wave: 0, best: -3 }) };
    const reste = Object.entries(cas); // trois parties à la fois : au-delà, la machine sature et les délais ne veulent plus rien dire
    await Promise.all([0, 1, 2].map(async () => { for (let c; (c = reste.shift()); ) {
      const [n, v] = c;
      const J = await ouvrir(b, { brut: typeof v === 'string' ? v : JSON.stringify(v) });
      try { await J.entrer(); await J.cliquer('Équipements', { attente: 8000 }); await J.attendreTexte('Reliques', 8000); await J.p.keyboard.press('Escape'); await J.pause(300); await J.cliquer('Combattre', { attente: 8000 }); await (n === 'aucun héros' ? J.attendreTexte(/Placez au moins un héros/) : phase(J, 'fight', 15000)); } catch (e) { throw new Error(`${n} : ${e.message.split('\n')[0]}`); }
      const x = J.erreurs.filter((e) => !/Sauvegarde « .* illisible/.test(e)); egal(x.join('\n'), '', n); await J.fermer();
    } }));
  },
  async deux_fenetres(b) {
    const J = await ouvrir(b, { save: partie() }); await J.entrer(); const p2 = await J.contexte.newPage(); await p2.goto(J.p.url()); await p2.waitForFunction(() => window.jeu?.scene?.isActive?.('Title'), null, { timeout: 60000 });
    await J.p.getByText(/dans une autre fenêtre/).waitFor({ timeout: 10000 }); await p2.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.res.gold = 777; localStorage.setItem(k, JSON.stringify(s)); }, CLE);
    await J.p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); egal((await J.sauve()).res.gold, 777, 'l’ancienne fenêtre n’écrit plus'); await J.p.getByRole('button', { name: 'Jouer ici' }).click(); await J.scene('Title'); await p2.getByText(/dans une autre fenêtre/).waitFor({ timeout: 20000 }); await J.fermer();
  },
  async remplacer_un_heros(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.entrer(); await J.ev(jeu("u.open('heros', 'ragna');")); await J.cliquer('Placer sur le château', { attente: 60000 }); await J.attendreTexte('Choisissez la place à remplacer'); await J.pause(300);
    const q = await J.ev(jeu('const r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, p = g.castle.slots[2]; return [r.left + p.x * k, r.top + (p.y - 62) * k];')); await J.clic(...q); await J.pause(900);
    egal(await J.ev(jeu('return b.heroes.find((h) => h.slot === 2).id;')), 'ragna', 'héros remplacé'); await J.clic(...q); await J.cliquer('Fiche du héros'); await J.attendreTexte('Retirer du château', 60000);
    await J.p.keyboard.press('Escape'); await J.pause(300); const e = await J.etat(); vrai(!e.menu && !e.popup, 'Échap ferme la fiche'); await ferme(J);
  },
  async defaite_et_revanche(b) {
    const J = await ouvrir(b, { save: partie({ wave: 3, best: 2 }) }); await J.entrer(); await combattre(J); await J.avancer(2); await perdre(J); await J.attendreTexte('Le rempart est tombé'); const s = await J.sauve(); egal(s.best, 2, 'record inchangé'); egal(s.wave, 3, 'même vague'); egal(s.stats.defeats, 1, 'défaite comptée');
    await J.cliquer('Réessayer'); await phase(J, 'fight'); await J.avancer(1); vrai((await J.etat()).pv > 50, 'château réparé'); await perdre(J); await J.cliquer('Se renforcer'); await J.attendreTexte('Combattre'); await ferme(J);
  },
  async clavier(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.scene('Title'); await J.pause(600); await J.p.keyboard.press('Space'); await J.scene('Ui'); await J.pause(900); await J.p.keyboard.press('Space'); await phase(J, 'fight'); await J.avancer(6);
    const lit = () => J.ev(jeu('return { v: b.speed, cd: b.heroes.map((h) => h.skillCd) };')); await J.p.keyboard.press('v'); egal((await lit()).v, 2, 'vitesse'); await J.p.keyboard.press('a'); await J.p.keyboard.press('s'); await J.pause(200);
    await J.ev(() => window.dispatchEvent(new Event('pagehide'))); let s = await J.sauve(); vrai(s.auto && s.autoSkill && s.speed === 2, 'réglages gardés'); await J.p.keyboard.press('a'); await J.p.keyboard.press('s');
    await J.ev(jeu('b.heroes.forEach((h) => (h.skillCd = 0)); b.mana = b.army.mana;')); const m = (await J.sauve()).stats.skills; await J.p.keyboard.press('1'); await J.pause(300); await J.ev(() => window.dispatchEvent(new Event('pagehide'))); vrai((await J.sauve()).stats.skills > m, 'compétence lancée');
    await J.p.keyboard.press('p'); await J.attendreTexte('Pause'); await J.p.keyboard.press('p'); await J.pause(200); vrai(!(await J.etat()).pauseJeu, 'reprise'); await ferme(J);
  },
  async enchainement_et_territoire(b) {
    const J = await ouvrir(b, { save: avancee({ wave: 10, best: 41, auto: true }) }); await J.entrer(); await combattre(J); const av = (await J.etat()).env; await gagner(J); await phase(J, 'won'); await J.quand(() => window.jeu.scene.getScene('Game').battle.wave === 11 && window.jeu.scene.getScene('Game').battle.phase === 'fight');
    const e = await J.etat(); vrai(e.env !== av, 'décor changé'); await J.attendreTexte('Nouveau champ de bataille'); await gagner(J); await phase(J, 'won'); await J.attendreTexte('Victoire'); await J.p.keyboard.press('a');
    await ferme(J);
  },
  async objets_de_valeur(b) {
    const J = await ouvrir(b, { save: avancee({ items: [1, 2, 3].map((uid) => ({ uid, base: 'w_epee', rarity: 'rare', lvl: uid === 1 ? 4 : 1 })), uid: 4 }) }); await J.entrer(); await J.cliquer('Équipements');
    await J.cliquer('Fusionner'); await J.attendreTexte('Fusionner ?'); await J.cliquer('Annuler'); await J.pause(300); await J.cliquer('Fusionner'); await J.cliquer('Fusionner'); await J.attendreTexte('Nouvel équipement'); await J.p.keyboard.press('Escape'); await J.cliquer('Recycler'); await J.attendreTexte('Recycler ?'); await J.p.keyboard.press('Escape'); await J.ev(() => window.dispatchEvent(new Event('pagehide'))); egal((await J.sauve()).items.length, 1, 'un objet conservé'); await ferme(J);
  },
  async code_de_sauvegarde(b) {
    const J = await ouvrir(b, { save: avancee({ wave: 23, best: 30 }) }); await J.entrer(); await J.cliquer('Paramètres'); await J.ev(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); }); await J.cliquer('Copier le code de sauvegarde'); const code = await J.p.locator('#code-t').inputValue(); vrai(code.length > 200, 'code affiché'); await J.p.getByRole('button', { name: 'Fermer' }).click();
    await J.cliquer('Recommencer à zéro'); await J.attendreTexte('Tout recommencer ?'); await J.cliquer('Annuler'); await J.pause(300); await J.cliquer('Recommencer à zéro'); await J.cliquer('Tout effacer'); await J.attendreTexte('Défendre le rempart'); egal((await J.sauve()).best, 0, 'partie effacée');
    await J.entrer(); await J.cliquer('Paramètres'); await J.cliquer('Importer un code'); await J.p.locator('#code-t').fill('n’importe quoi'); await J.p.getByRole('button', { name: 'Charger' }).click(); await J.attendreTexte('Ce code n’est pas valide');
    await J.cliquer('Importer un code'); await J.p.locator('#code-t').fill(code); await J.p.getByRole('button', { name: 'Charger' }).click(); await J.attendreTexte('Meilleure vague : 30'); await J.entrer(); await J.attendreTexte('Vague 23'); egal((await J.etat()).heros, 9, 'héros replacés'); await ferme(J);
  },
  async tous_les_menus(b, w = 1280, h = 720) {
    const J = await ouvrir(b, { w, h, save: avancee({ seen: ['goblin'] }) }); await J.entrer();
    for (const [n, onglets] of [['Héros', []], ['Compétences', ['Sorts des héros', 'Talents']], ['Améliorations', null], ['Équipements', ['Armes', 'Armures', 'Reliques', 'Tout']], ['Colonies', []], ['Ressources', []], ['Succès', []], ['Statistiques', ['Bestiaire', 'Chroniques']], ['Paramètres', []]]) {
      await J.cliquer(n); await J.quand(() => window.jeu.scene.getScene('Ui').menu, null, 60000); for (const o of onglets ?? []) { await J.cliquer(o); await J.pause(150); } egal(J.erreurs.join('\n'), '', n); await J.p.keyboard.press('Escape'); await J.pause(250); vrai(!(await J.etat()).menu, n + ' refermé');
    }
    await ferme(J);
  },
  tous_les_menus_4_3: (b) => S.tous_les_menus(b, 1024, 768),
  /** grands nombres, tous les menus : aucun texte hors de l'écran ni posé sur un autre */
  async textes_lisibles(b, w = 1280, h = 720) {
    const C = ['ferme', 'caserne', 'marche', 'mine', 'cristal', 'academie', 'forge', 'observatoire'], tous = (v) => Object.fromEntries(C.map((c) => [c, v]));
    const J = await ouvrir(b, { w, h, mobile: h < 500, save: avancee({ res: { gold: 9.99e14, gems: 99999, crystals: 999999, stardust: 99999 }, wave: 388, best: 387, colonies: tous(49), stock: tous(9e6), upgrades: { castle: 240, arrow: 380, regen: 30, mana: 50, manaRegen: 50, archers: 9, ballista: 120, cannon: 100, bombs: 90 }, heroes: heros(['aldric', 'elwyn', 'ignis', 'drakonis', 'odrak'], 288, 4, 20), slots: ['aldric', 'elwyn', 'ignis', 'drakonis', 'odrak', null, null, null, null], seen: ['goblin', 'wolf'] }) }); await J.entrer();
    const fautes = []; const releve = async (n) => {
      const L = (await J.textes('Ui')).filter((t) => t.t.trim());
      for (const t of L) if (t.x - t.w / 2 < -2 || t.x + t.w / 2 > w + 2) fautes.push(`${n} : « ${t.t} » hors de l'écran`);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const [a, c] = [L[i], L[j]]; if (a.t === c.t || /^Niv\. \d+$/.test(a.t + c.t) || [a, c].some((q) => /^Niv\. \d+$/.test(q.t))) continue; // les cartes superposent nom et niveau à dessein
        const dx = Math.min(a.x + a.w / 2, c.x + c.w / 2) - Math.max(a.x - a.w / 2, c.x - c.w / 2), dy = Math.min(a.y + a.h / 2, c.y + c.h / 2) - Math.max(a.y - a.h / 2, c.y - c.h / 2);
        if (dx > 5 && dy > Math.min(a.h, c.h) * 0.42) fautes.push(`${n} : « ${a.t} » sur « ${c.t} »`);
      }
    };
    await releve('camp'); await J.ev(() => { const u = window.jeu.scene.getScene('Ui'); u.camp.box.visible = u.res.box.visible = false; }); // assombris derrière le menu
    for (const [n, onglets] of Object.entries({ heros: [], competences: ['Sorts des héros'], ameliorations: ['Archers', 'Défenses', 'Armée'], equipements: [], colonies: [], ressources: [], succes: [], statistiques: ['Bestiaire'], parametres: [] })) {
      await J.ev((n) => window.jeu.scene.getScene('Ui').open(n), n); await J.quand(() => window.jeu.scene.getScene('Ui').menu, null, 60000); await J.pause(350); await J.ev(() => { { const u = window.jeu.scene.getScene('Ui'); u.camp.box.visible = u.res.box.visible = false; } /* assombris derrière le menu */ }); await releve(n);
      for (const o of onglets) { await J.cliquer(o); await J.pause(200); await releve(n + ' / ' + o); }
      await J.p.keyboard.press('Escape'); await J.pause(200);
    }
    egal(fautes.slice(0, 8).join('\n'), '', 'textes'); await ferme(J);
  },
  textes_lisibles_4_3: (b) => S.textes_lisibles(b, 1024, 768),
  textes_lisibles_telephone: (b) => S.textes_lisibles(b, 667, 375),
  /** aller-retour éclair entre camp et bataille : deux fondus de musique qui se croisent ne figent plus le jeu */
  async musiques_rapprochees(b) {
    const J = await ouvrir(b, { save: avancee() }); await J.pause(600); await J.cliquer('Reprendre la garde'); await J.scene('Ui');
    const r = await J.ev(async () => {
      const dort = (ms) => new Promise((r) => setTimeout(r, ms)), g = window.jeu.scene.getScene('Game'), combat = async () => { for (let i = 0; i < 400 && !g.launch(); i++) await dort(50); for (let i = 0; i < 4000 && g.battle.phase !== 'fight'; i++) await dort(5); };
      await combat(); await dort(2500); g.camp(false); await dort(2000); // les deux morceaux sont chargés
      for (let i = 0; i < 3; i++) { await combat(); g.camp(false); await dort(1600); }
      const avant = window.jeu.loop.frame; await dort(800); return window.jeu.loop.frame > avant;
    });
    vrai(r, 'le jeu est figé'); egal(J.erreurs.join('\n'), '', 'erreurs'); await ferme(J);
  },
  /** tout ce qui a été replacé répond là où il est peint : achats rapides, synergies, cases d'équipement, listes, options de bataille */
  async zones_cliquables(b, w = 1920, h = 1200) {
    const mobile = h < 500, J = await ouvrir(b, { w, h, mobile, save: avancee({ res: { gold: 1e9, gems: 9000, crystals: 9000, stardust: 900 } }) }); await J.pause(600);
    const appui = (x, y) => (mobile ? J.p.touchscreen.tap(x, y) : J.clic(x, y)), texte = async (t) => { const q = await J.attendreTexte(t); await appui(q.x, q.y); await J.pause(250); };
    /** centres, en pixels de la page, des objets sensibles d'un conteneur de l'interface */
    const sensibles = (chemin) => J.ev((chemin) => { const j = window.jeu, r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, out = [], go = (o) => { if (o.input?.enabled) { const m = o.getWorldTransformMatrix(); out.push({ x: r.left + m.tx * k, y: r.top + m.ty * k, n: o.frame?.name ?? o.type }); } o.list?.forEach(go); }; go(chemin.split('.').reduce((a, q) => a[q], j.scene.getScene('Ui'))); return out; }, chemin);
    const niveau = (id) => J.ev((id) => JSON.parse(localStorage.getItem('dernier-rempart.sauvegarde'))?.upgrades?.[id] ?? 0, id), menu = () => J.ev(() => window.jeu.scene.getScene('Ui').menu?.constructor.name ?? '');
    await texte('Reprendre la garde'); await J.scene('Ui'); await J.pause(900);
    const syn = (await sensibles('camp.bonus')).filter((q) => q.n === 'Zone'); vrai(syn.length >= 3, 'synergies visibles');
    for (const q of syn) { await appui(q.x, q.y); await J.quand(() => window.jeu.scene.getScene('Ui').toasts.some((o) => o.active)); await J.quand(() => !window.jeu.scene.getScene('Ui').toasts.some((o) => o.active)); }
    const lu = () => J.ev(() => window.jeu.scene.getScene('Ui').camp.quickBtns.map((b) => { const m = b.getWorldTransformMatrix(), j = window.jeu, r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width; return [r.left + m.tx * k, r.top + m.ty * k]; }));
    for (const [i, avant] of [[0, 'Niv. 45'], [1, 'Niv. 40']]) { await J.attendreTexte(avant); await appui(...(await lu())[i]); await J.attendreTexte(avant.replace(/\d+/, (n) => +n + 1)); }
    for (let i = 0; i < 3; i++) {
      await texte('Héros'); await J.quand(() => window.jeu.scene.getScene('Ui').menu?.det); await J.pause(450);
      const cases = (await sensibles('menu.det')).filter((q) => /^slot_/.test(q.n)); egal(cases.length, 3, 'cases d’équipement'); await appui(cases[i].x, cases[i].y);
      await J.attendreTexte(['Armes', 'Armures', 'Reliques'][i]); await J.pause(450); const q = (await J.textes('Ui')).filter((t) => t.t === 'Équipements'); vrai(q.length, 'atelier ouvert'); await J.p.keyboard.press('Escape'); await J.pause(300);
      if (await menu()) { await J.p.keyboard.press('Escape'); await J.pause(300); }
    }
    await texte('Statistiques'); await texte('Bestiaire'); await J.pause(300); const haut = async () => (await J.textes('Ui')).find((t) => /Gobelin|Inconnu/.test(t.t))?.y, y0 = await haut(); await J.p.mouse.move(w * 0.4, h * 0.7); await J.p.mouse.down(); for (let i = 1; i <= 8; i++) await J.p.mouse.move(w * 0.4, h * (0.7 - i * 0.03)); await J.p.mouse.up(); await J.pause(400); vrai((await haut()) < y0 - 20, 'liste défilée au glisser');
    await J.p.keyboard.press('Escape'); await J.pause(300); await texte('Combattre'); await phase(J, 'fight'); await J.pause(600); const v = await J.attendreTexte(/^Vitesse/); await appui(v.x, v.y - (24 * h) / 720); await J.attendreTexte('Vitesse ×2');
    egal(J.erreurs.join('\n'), '', 'erreurs'); await ferme(J);
  },
  zones_cliquables_telephone: (b) => S.zones_cliquables(b, 667, 375),
  zones_cliquables_4_3: (b) => S.zones_cliquables(b, 1024, 768),
  /** téléphone debout : un seul appui met en plein écran et en paysage (Chromium simule le verrou d'Android), sans toucher le jeu dessous */
  async invitation_paysage(b) {
    const J = await ouvrir(b, { w: 412, h: 915, mobile: true, save: avancee() }), t = await telephone(J); await J.pause(700);
    let e = await affiche(J); egal([e.visible, e.etat, e.plein].join(), 'true,appui,false', 'affiche, sans rien demander au chargement');
    const cache = await J.attendreTexte('Reprendre la garde'); await J.p.touchscreen.tap(cache.x, cache.y); /* juste au-dessus du bouton caché */ await J.quand(() => innerWidth > innerHeight && document.fullscreenElement); await J.pause(900);
    e = await affiche(J); egal([e.visible, e.plein, t.verrou].join(), 'false,true,landscapePrimary', 'plein écran en paysage'); vrai(await J.ev(() => window.jeu.scene.isActive('Title')), 'l’appui n’a pas traversé l’affiche');
    await J.quand(() => window.jeu.scale.width > 2000); let q = await J.attendreTexte('Reprendre la garde'); await J.p.touchscreen.tap(q.x, q.y); await J.scene('Ui'); await J.pause(900);
    // les fenêtres HTML restent visibles en plein écran
    await J.ev(jeu("u.open('parametres');")); q = await J.attendreTexte('Importer un code'); await J.pause(300); await J.p.touchscreen.tap(q.x, q.y); await J.p.locator('#code-t').waitFor(); vrai(await J.ev(() => { const r = document.getElementById('code-t').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id === 'code-t'; }), 'code de sauvegarde visible'); await J.p.keyboard.press('Escape'); await J.p.getByRole('button', { name: 'Annuler' }).click({ timeout: 1500 }).catch(() => 0);
    await J.ev(jeu('u.closeAll();')); await J.pause(300); q = await J.attendreTexte('Combattre'); await J.p.touchscreen.tap(q.x, q.y); await phase(J, 'fight');
    // sortie du plein écran : le verrou tombe, le téléphone revient debout, le combat attend
    await J.ev(() => document.exitFullscreen()); await t.debout(); /* la simulation garde le verrou, qu'Android relâche ici */ await J.quand(() => innerWidth < innerHeight); await J.pause(700); e = await affiche(J); egal([e.visible, e.etat, e.plein].join(), 'true,appui,false', 'affiche de retour'); vrai((await J.etat()).pauseJeu, 'combat en pause');
    await J.p.touchscreen.tap(206, 700); await J.quand(() => innerWidth > innerHeight && document.fullscreenElement); await J.pause(900); q = await J.attendreTexte('Reprendre'); await J.p.touchscreen.tap(q.x, q.y); await J.pause(400); const f = await J.etat(); vrai(!f.pauseJeu && f.phase === 'fight', 'combat repris'); await ferme(J);
  },
  /** verrou absent (iPhone), refusé, ou accepté sans effet (grand écran pliant) : conseil de rotation, jeu toujours accessible */
  async invitation_sans_verrou(b) {
    for (const [nom, init, appui] of [['absent', () => { delete ScreenOrientation.prototype.lock; }, false], ['sans plein écran', () => { delete Element.prototype.requestFullscreen; }, false], ['refusé', () => { ScreenOrientation.prototype.lock = () => Promise.reject(new DOMException('non', 'NotSupportedError')); }, true], ['sans effet', () => { ScreenOrientation.prototype.lock = () => Promise.resolve(); }, true]]) {
      const J = await ouvrir(b, { w: 390, h: 844, mobile: true, init }); await J.pause(500); let e = await affiche(J); egal(e.etat, appui ? 'appui' : 'tourner', nom + ' : état de départ');
      await J.p.touchscreen.tap(195, 300); if (appui) await J.quand(() => document.getElementById('tourner').dataset.etat === 'tourner', null, 6000); await J.pause(300); e = await affiche(J); egal([e.visible, e.etat].join(), 'true,tourner', nom + ' : conseil affiché');
      if (nom === 'absent') { await J.taille(844, 390); e = await affiche(J); vrai(!e.visible, 'téléphone tourné à la main'); await J.taille(390, 844); vrai((await affiche(J)).visible, 'affiche au retour'); }
      const q = await J.p.getByRole('button', { name: 'Jouer sans tourner' }).boundingBox(); vrai(q.height >= 44, 'bouton assez haut'); await J.p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await J.pause(300); e = await affiche(J); vrai(!e.visible, nom + ' : jeu accessible debout');
      vrai(await J.ev(() => window.jeu.scene.isActive('Title')), 'appui retenu par l’affiche'); const t = await J.attendreTexte('Défendre le rempart'); await J.p.touchscreen.tap(t.x, t.y); await J.scene('Ui'); await ferme(J);
    }
  },
  /** téléphone redressé pendant un achat maintenu : lever le doigt arrête la série, même si l'affiche recouvre le jeu */
  async invitation_pendant_un_achat(b) {
    const J = await ouvrir(b, { w: 844, h: 390, mobile: true, save: avancee({ res: { gold: 1e12, gems: 0, crystals: 0, stardust: 0 } }) }); await J.entrer(); const niveau = async () => { await J.ev(() => window.dispatchEvent(new Event('pagehide'))); return (await J.sauve()).upgrades.arrow; };
    const q = await J.ev(jeu("const r = j.canvas.getBoundingClientRect(), k = r.width / j.scale.width, m = u.camp.quickBtns[1].getWorldTransformMatrix(); return [r.left + m.tx * k, r.top + m.ty * k];"));
    const c = await J.contexte.newCDPSession(J.p); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q[0], y: q[1] }] }); await J.pause(900); await J.p.setViewportSize({ width: 390, height: 844 }); await J.pause(300); vrai((await affiche(J)).visible, 'affiche montrée'); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await J.pause(300);
    const n = await niveau(); await J.pause(1200); egal(await niveau(), n, 'achats arrêtés'); await ferme(J);
  },
  async invitation_absente_sur_ordinateur(b) {
    const J = await ouvrir(b, { w: 700, h: 900 }); const e = await affiche(J); vrai(!e.visible, 'fenêtre étroite à la souris'); await ferme(J);
  },
  /** journal : ouvert du titre et des paramètres, défilé au doigt, gardé au redimensionnement, sans lancer la partie par mégarde */
  async journal(b) {
    const J = await ouvrir(b, { w: 844, h: 390, mobile: true, save: avancee() }); await J.pause(600); const doigt = async (t) => { const q = await J.attendreTexte(t); await J.p.touchscreen.tap(q.x, q.y); await J.pause(450); };
    await doigt('Journal'); await J.attendreTexte('Journal des mises à jour'); await J.attendreTexte('Ce qui est écrit est ce qui se passe'); await doigt('Version 1.0.1'); await J.attendreTexte('Chaque chiffre tient parole'); await doigt('Version 1.0.0'); const y = async () => (await J.textes()).find((q) => q.t === 'La bataille commence !')?.y ?? -1e3 /* hors de la page */, y0 = await y(); vrai(y0 > 0, 'ancienne version relue');
    await J.p.keyboard.press('Space'); await J.p.keyboard.press('Enter'); await J.pause(600); vrai(await J.ev(() => window.jeu.scene.isActive('Title')), 'la partie attend la fin de la lecture');
    const c = await J.contexte.newCDPSession(J.p), touche = (type, yy) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 500, y: yy }] }); await touche('touchStart', 300); for (let i = 1; i <= 8; i++) { await touche('touchMove', 300 - i * 22); await J.pause(30); } await touche('touchEnd'); await J.pause(400); vrai((await y()) < y0 - 60, 'page défilée au doigt');
    await J.taille(915, 412); await J.attendreTexte('Journal des mises à jour'); await J.p.keyboard.press('Escape'); await J.pause(400); vrai(!(await J.voit('Journal des mises à jour')), 'fermé par Échap'); await J.taille(844, 390); vrai(!(await J.voit('Journal des mises à jour')), 'non rouvert');
    await doigt('Journal'); let q = await J.bouton('g_close'); await J.p.touchscreen.tap(...q); await J.pause(400); await doigt('Reprendre la garde'); await J.scene('Ui'); await J.pause(900);
    await J.cliquer('Paramètres'); await J.pause(500); await doigt('Journal des mises à jour'); await J.attendreTexte('Sortie officielle'); await J.taille(915, 412); await J.attendreTexte('Sortie officielle'); q = await J.bouton('g_close'); await J.p.touchscreen.tap(...q); await J.pause(400); await J.attendreTexte('Combattre'); await J.quand(() => !window.jeu.scene.getScene('Ui').menu, null, 20000); await ferme(J);
  },
  /** infobulles à la souris : au survol seulement, nombres exacts, suivies pendant les achats, jamais par-dessus une fenêtre ouverte ensuite */
  async infobulles_souris(b) {
    const J = await ouvrir(b, { save: avancee({ res: { gold: 35412.6, gems: 2000, crystals: 400, stardust: 60 }, upgrades: { castle: 5, arrow: 5 }, items: [{ uid: 1, base: 'r_potion', rarity: 'epique', lvl: 1 }], uid: 1 }) }); await J.entrer();
    const sur = async (t, n = -1) => { await J.attendreTexte(t); const q = (await J.textes('Ui')).filter((z) => (t instanceof RegExp ? t.test(z.t) : z.t === t)).at(n); await J.p.mouse.move(q.x - 2, q.y); await J.p.mouse.move(q.x, q.y); await J.pause(450); return q; }, loin = async () => { await J.p.mouse.move(640, 250); await J.pause(300); };
    egal(await bulle(J), null, 'aucune bulle sans survol'); const o = await sur('35,4K'); egal(await bulle(J), 'Or|35 412', 'or exact'); await loin(); egal(await bulle(J), null, 'bulle refermée');
    await J.p.mouse.move(o.x, o.y); await J.pause(30); await J.p.mouse.move(640, 250); await J.pause(400); egal(await bulle(J), null, 'simple passage');
    await sur('Puissance'); vrai(/^Puissance de l’armée\|[\d ]+\|/.test(await bulle(J)), 'puissance exacte');
    // achat sous la bulle : elle reste et donne les nouveaux chiffres
    const q = (await J.textes('Ui')).filter((t) => t.y > 300 && t.x < 700 && /^\d+(,\d+)?K?$/.test(t.t))[0]; await J.p.mouse.move(q.x, q.y); await J.pause(450); vrai(/^Château\|Niveau 5\|/.test(await bulle(J)), 'prix rapide : ' + (await bulle(J))); await J.clic(q.x, q.y); await J.pause(450); vrai(/^Château\|Niveau 6\|/.test(await bulle(J)), 'après un achat : ' + (await bulle(J))); await loin();
    await J.cliquer('Équipements'); await J.attendreTexte('+21,0 % cadence'); await J.pause(500); await sur('+21,0 % cadence'); const f = await bulle(J); for (const t of ['Élixir de rage', '+21 % de cadence', 'Le héros attaque plus souvent.', 'Calcul : 10 % de base, ×2,1 (épique)', 'Attaques par seconde', 'Forge au niveau 2', 'Forge au maximum, niveau 30', 'Recyclage']) vrai(f.includes(t), `fiche sans « ${t} » : ${f}`);
    await J.p.keyboard.press('Escape'); await J.pause(600); egal(await bulle(J), null, 'fiche fermée avec le menu'); await J.ev(jeu("u.open('ressources');")); await J.attendreTexte('Coffre astral'); await J.pause(800); egal(await bulle(J), null, 'fenêtre ouverte sous une souris immobile'); await sur('Cristaux'); egal(await bulle(J), 'Cristaux|400', 'cristaux exacts'); await J.p.keyboard.press('Escape'); await J.pause(500); await loin();
    await J.cliquer('Statistiques'); await J.attendreTexte('Or gagné'); await J.pause(500); await sur('Or gagné'); egal(await bulle(J), 'Or gagné|900 000', 'statistique exacte');
    await J.p.keyboard.press('Escape'); await J.pause(500); await loin(); await combattre(J); await J.pause(300); await sur(/^[\d,]+K? \/ [\d,]+K?$/, 0); vrai(/^Vie du château\|[\d ]+ \/ [\d ]+/.test(await bulle(J)), 'vie exacte : ' + (await bulle(J))); await ferme(J);
  },
  /** infobulles au doigt : un appui ouvre, le suivant ferme ; un bouton garde son rôle et n'explique son prix que s'il est trop cher */
  async infobulles_doigt(b) {
    const J = await ouvrir(b, { w: 844, h: 390, mobile: true, save: avancee({ res: { gold: 35412.6, gems: 40, crystals: 400, stardust: 60 }, upgrades: { castle: 5, arrow: 5 }, items: [{ uid: 1, base: 'r_potion', rarity: 'epique', lvl: 1 }, { uid: 2, base: 'w_arc', rarity: 'commun', lvl: 1 }], uid: 2 }) }); await J.entrer();
    const doigt = async (t, n = -1) => { const l = t.x ? [t] : (await J.attendreTexte(t), (await J.textes('Ui')).filter((z) => (t instanceof RegExp ? t.test(z.t) : z.t === t))), q = l.at(n); await J.p.touchscreen.tap(q.x, q.y); await J.pause(450); return q; };
    const o = await doigt('35,4K'); egal(await bulle(J), 'Or|35 412', 'or exact'); await J.pause(900); egal(await bulle(J), 'Or|35 412', 'reste ouverte'); await doigt(o); egal(await bulle(J), null, 'second appui'); await doigt(o); await doigt({ x: 420, y: 130 }); egal(await bulle(J), null, 'appui ailleurs');
    const q = (await J.textes('Ui')).filter((t) => t.y > 150 && t.x < 400 && /^\d+(,\d+)?K?$/.test(t.t))[0];
    const avant = await or(J); await doigt(q); await J.pause(700); vrai((await or(J)) < avant, 'un appui achète'); egal(await bulle(J), null, 'acheter n’ouvre rien'); await doigt('Château'); vrai(/^Château\|Niveau 6\|/.test(await bulle(J)), 'carte : ' + (await bulle(J)));
    await J.cliquer('Ressources'); await J.attendreTexte('Coffre astral'); await J.pause(600); await doigt('420'); vrai(/Il vous manque\|380/.test(await bulle(J)), 'trop cher : ' + (await bulle(J))); await J.p.keyboard.press('Escape'); await J.quand(() => !window.jeu.scene.getScene('Ui').menu, null, 20000); egal(await bulle(J), null, 'fermée avec le menu'); await J.pause(500);
    await J.cliquer('Équipements'); await J.attendreTexte('+21,0 % cadence'); await J.pause(600); await doigt('Épique, niveau 1'); vrai(/^Élixir de rage\|/.test(await bulle(J)) && /Calcul/.test(await bulle(J)), 'fiche de l’objet'); await doigt('Épique, niveau 1'); egal(await bulle(J), null, 'fiche refermée');
    await J.p.keyboard.press('Escape'); await J.pause(500); await doigt('Combattre'); await phase(J, 'fight'); egal(await bulle(J), null, 'rien en lançant la vague'); await ferme(J);
  },
  /** les sorts font ce que leur texte annonce : niveau, armure, ralentissement, foule, effets croisés, murs renforcés */
  async effets_des_sorts(b) {
    const T = ['ragna', 'fauvel', 'sylvan', 'celeste', 'anselme', 'gaspard', 'maelys', 'seraphine', 'artheon'];
    const mesure = async (skill) => {
      const J = await ouvrir(b, { w: 915, h: 412, save: avancee({ upgrades: { castle: 80, arrow: 1 }, heroes: heros(T, 30, 0, skill), slots: T, settings: { ...partie().settings, numbers: false, shake: false } }) }); await J.entrer(); await combattre(J);
      const r = await J.ev(jeu(`${BANC}
        const e = cible(1000); pas(2, calme); lance(H('ragna')); pas(2, calme); o.ragna = H('ragna').attackRate() / H('ragna').st.rate; pas(7, calme);
        lance(H('fauvel')); pas(2, calme); o.fauvel = b.haste.k; lance(H('artheon')); pas(2, calme); o.croises = b.haste.k; pas(9, calme); o.fini = b.haste.k;
        lance(H('sylvan')); pas(2.5, calme); const l = b.allies.filter((a) => a.kind); o.loups = l.length; o.loup = l[0].dmg / H('sylvan').st.dmg; pas(17, calme);
        b.hp = b.army.castleHp * 0.05; lance(H('celeste')); pas(2, calme); o.celeste = b.hp / b.army.castleHp - 0.05;
        b.shield = 0; b.hp = b.army.castleHp * 0.05; lance(H('anselme')); pas(2, calme); const v = b.hp; b.hurtCastle(100, 600, 700); o.mur = v - b.hp; pas(11, calme);
        vide(); const f = cible(900); pas(1, calme); lance(H('maelys')); let fort = 1; pas(5, () => { calme(); fort = Math.min(fort, f.rate); }); o.givre = fort;
        const coup = (traits) => { vide(); const q = cible(900, traits); pas(1, calme); const a = q.hp; lance(H('gaspard')); pas(3, calme); return a - q.hp; }; o.armure = coup(['armor']) / coup([]);
        vide(); const foule = Array.from({ length: 20 }, (_, i) => cible(760 + i * 60)); pas(0.5, calme); foule.forEach((q) => { q.hp = 1e12; }); lance(H('seraphine')); pas(5, calme); o.foule = foule.filter((q) => q.hp < 1e12).length; Math.random = alea; return o;`));
      await ferme(J); return r;
    };
    const [a, z] = await Promise.all([mesure(1), mesure(50)]), pres = (v, w, m, e = 0.02) => vrai(Math.abs(v - w) <= e * Math.max(1, Math.abs(w)), `${m} : ${v} au lieu de ${w}`);
    pres(a.ragna, 2, 'cadence de Ragna'); vrai(z.ragna > 3.5, 'Ragna au niveau 50'); pres(a.fauvel, 0.6, 'cadence de Fauvel'); vrai(z.fauvel > 1.1, 'Fauvel au niveau 50'); egal(a.loups, 3, 'loups'); pres(z.loup / a.loup, 11.78, 'loups au niveau 50'); vrai(z.celeste > a.celeste * 1.5, 'Céleste au niveau 50');
    for (const q of [a, z]) { egal(q.croises, q.fauvel, 'Arthéon n’efface pas Fauvel'); egal(q.fini, 0, 'fin de l’élan'); pres(q.mur, 80, 'murs renforcés'); pres(q.givre, 0.5, 'Averse de givre'); pres(q.armure, 1, 'carreaux perforants'); egal(q.foule, 20, 'ennemis jugés'); }
  },
  /** ce que les fiches promettent en bataille : brûlure, averses, invocations, cadence, âmes, or, mise à mort */
  async promesses_en_bataille(b) {
    const T = ['ignis', 'elwyn', 'sylvan', 'morwen', 'ombre', 'ragna', 'pyra', 'astraea', 'maelys'], J = await ouvrir(b, { w: 915, h: 412, save: avancee({ best: 300, upgrades: { castle: 80, arrow: 1, ballista: 10, gold: 10 }, heroes: heros(T, 30), slots: T, settings: { ...partie().settings, numbers: false, shake: false } }) }); await J.entrer(); await combattre(J);
    const r = await J.ev(jeu(`${BANC}
        const st = (id) => H(id).st, stats = () => { window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('${CLE}')).stats; }, perdu = (e, f) => { const a = e.hp; f(); return a - e.hp; };
        b.cdBal = 1e6; { const e = cible(1000); pas(1, calme); o.baliste = 1e6 - b.cdBal; b.hit(e, 1000, st('ignis')); o.feu = [e.burns.k]; for (let i = 0; i < 4; i++) { pas(1, calme); b.hit(e, 100, st('ignis')); } o.feu.push(e.burns.k); const a = e.hp; pas(3.6, calme); o.reste = a - e.hp; vide(); }
        for (const id of ['elwyn', 'maelys', 'pyra', 'astraea']) o[id] = [0, 190].map((alt) => { vide(); const e = cible(1000); e.alt = alt; pas(0.6, calme); const a = e.hp; lance(H(id)); pas(6, calme); return a - e.hp; });
        vide(); { const e = cible(1100, ['boss']); st('sylvan').boss = 3; lance(H('sylvan')); pas(2, calme); const l = b.allies.find((a) => a.kind); o.loup = perdu(e, () => l.strike(e)) / l.dmg; const c = e.hp; e.burns.add(1, 100, { ...st('ignis'), boss: 3, crit: 1, critDmg: 2 }); b.allies.forEach((a) => { if (a.kind) a.update = () => {}; }); pas(1.6, calme); o.objets = c - e.hp; }
        vide(); { const e = cible(700), h = H('ragna'); let n = 0; const f = h.strike.bind(h); h.strike = (q) => { n++; f(q); }; h.cd = 0; h.st.rate = 43; pas(1, () => b.heroes.forEach((q) => { if (q !== h) q.cd = 1e9; })); n = 0; pas(5, () => b.heroes.forEach((q) => { if (q !== h) q.cd = 1e9; })); o.cadence = n / 5 / h.attackRate(); }
        vide(); Array.from({ length: 20 }, (_, i) => cible(760 + i * 20)); pas(0.3, calme); b.army.castleHp = 1e6; b.hp = 1e5; lance(H('morwen')); pas(6, calme); o.ames = (b.hp - 1e5) / 1e6 / b.army.heal;
        vide(); { const a = stats().gold, w = b.goldWon; b.army.gold = 1.3; for (let i = 0; i < 40; i++) { const e = cible(1000); e.gold = 1.5; b.hurt(e, 1e15); } o.or = b.goldWon - w; o.compte = stats().gold - a; }
        vide(); { const e = cible(1000); e.maxHp = 1e9; e.hp = 2e8; const a = stats().damage; pas(0.3, calme); lance(H('ombre')); pas(3, calme); o.mort = e.dead; o.inflige = (stats().damage - a) / 2e8; }
        Math.random = alea; return o;`));
    const pres = (v, w, m, e = 0.02) => vrai(Math.abs(v - w) <= e * Math.max(1, Math.abs(w)), `${m} : ${v} au lieu de ${w}`);
    pres(r.baliste, 1.08, 'cadence de Ragna pour la baliste'); pres(r.feu[0], 220, 'brûlure d’un gros coup'); pres(r.feu[1], 22, 'la grosse brûlure s’éteint'); pres(r.reste, 71, 'fin de la brûlure, demi-seconde en attente comprise', 0.09);
    for (const id of ['elwyn', 'maelys', 'pyra', 'astraea']) { vrai(r[id][0] > 0, id + ' touche le sol'); pres(r[id][1] / r[id][0], 1, id + ' touche un ennemi volant', 0.15); }
    pres(r.loup, 3, 'bonus de boss des loups'); pres(r.objets, 600, 'bonus et critiques de la brûlure', 0.05); pres(r.cadence, 1, 'cadence tenue'); pres(r.ames, 0.44, 'vingt âmes'); pres(r.or, 78, 'or à la pièce près', 0.015); egal(r.compte, r.or, 'or compté'); vrai(r.mort, 'mise à mort'); pres(r.inflige, 1, 'dégâts réellement infligés'); await ferme(J);
  },
  async tactile(b) {
    const J = await ouvrir(b, { w: 844, h: 390, mobile: true, save: partie({ wave: 2, best: 1 }) }); await J.pause(600); let q = await J.attendreTexte('Reprendre la garde'); await J.p.touchscreen.tap(q.x, q.y); await J.scene('Ui'); await J.pause(800); q = await J.attendreTexte('Combattre'); await J.p.touchscreen.tap(q.x, q.y); await phase(J, 'fight'); await J.avancer(8); q = await J.bouton('gear'); await J.p.touchscreen.tap(...q); await J.attendreTexte('Pause'); q = await J.attendreTexte('Reprendre'); await J.p.touchscreen.tap(q.x, q.y); await J.pause(300); vrai(!(await J.etat()).pauseJeu, 'reprise au doigt'); await ferme(J);
  },
};

const choix = process.argv.slice(2); const file = Object.keys(S).filter((n) => !choix.length || choix.includes(n)); const total = file.length; let echecs = 0;
await Promise.all(Array.from({ length: Math.min(Number(process.env.VOIES ?? 4), total) }, async () => {
  const b = await navigateur();
  for (let n; (n = file.shift()); ) {
    const t = Date.now(); let m = 'OK   ';
    try { await Promise.race([S[n](b), new Promise((_, r) => setTimeout(() => r(new Error('délai dépassé')), 150000))]); } catch (e) { echecs++; m = 'ÉCHEC'; console.log(`      ${n} : ${e.message.slice(0, 500)}`); }
    console.log(m, n, ((Date.now() - t) / 1000).toFixed(0) + ' s');
  }
  await b.close();
}));
console.log(`${total - echecs} scénarios réussis sur ${total}`);
process.exit(echecs ? 1 : 0);
