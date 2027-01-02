// Contrôle de l'affichage : ouvre chaque écran du vrai jeu dans chacun de ses états, à plusieurs tailles, et mesure
// les chevauchements, débordements et déformations (voir mesures.mjs). Demande le serveur de développement.
//   URL=http://localhost:5173/ node tests/jeu/affichage.mjs [état…]
//   TAILLES=1280x720,844x390m   PHOTOS=dossier (une capture par état)   RELEVE=fichier.json   VOIES=3   PART=2/3 (deuxième tiers des états)
import fs from 'fs';
import { build } from 'esbuild';
import { navigateur, ouvrir, partie, avancee, heros } from './outils.mjs';
import { relever } from './mesures.mjs';

const TAILLES = (process.env.TAILLES ?? '1280x720,1280x800,1024x768,1720x720,844x390m,667x375m').split(',').map((t) => { const [, w, h, m] = /^(\d+)x(\d+)(m?)$/.exec(t); return { nom: t, w: +w, h: +h, mobile: !!m }; });
const filtre = process.argv.slice(2);
const PHOTOS = process.env.PHOTOS;

// ------------------------------------------------------------------ parties préparées
const TOUS = [...fs.readFileSync('src/data/heroes.ts', 'utf8').matchAll(/^    id: '(\w+)',$/gm)].map((m) => m[1]);
const riche = { gold: 9.99e13, gems: 999999, crystals: 888888, stardust: 777777 };
const fin = (o = {}) => avancee({ res: riche, wave: 199, best: 198, heroes: heros(TOUS, 248, 4, 48), upgrades: { castle: 320, arrow: 320, regen: 60, mana: 60, manaRegen: 60, rate: 60, archers: 8, multishot: 30, ballista: 90, cannon: 90, bombs: 90, heroDmg: 200, heroHp: 200, crit: 40, gold: 100 }, colonies: { ferme: 49, caserne: 49, marche: 49, mine: 49, cristal: 49, academie: 49, forge: 49, observatoire: 49 }, seen: undefined, ...o });
const debut = (o = {}) => partie({ tuto: 99, ...o });
/** un objet de chaque modèle, dans la rareté donnée */
const objets = `(rar, lvl) => Object.keys(M.equip.EQUIP).map((base, i) => ({ uid: i + 1, base, rarity: rar, lvl, isNew: i % 3 === 0 }))`;

// ------------------------------------------------------------------ états : [nom, partie, action dans la page]
const E = [];
const etat = (nom, save, action = '', o = {}) => E.push({ nom, save, action, ...o });
etat('titre_debut', debut(), 'titre();');
etat('titre_suite', avancee(), 'titre();');
etat('titre_attente', avancee(), `titre(); const t = P('Title'); t.coming = () => true; t.eager = true; t.scene.restart(); await pas(1.2);`);
etat('titre_journal', avancee(), `titre(); P('Title').read(); await pas(0.5);`);
// camp
const BOSS = ['gorrak', 'arachnea', 'fenryr', 'necrothus', 'titanoth', 'vharaxis', 'malgorth'];
etat('camp_debut', debut({ tuto: 0 }), 'await pas(1);');
etat('camp_aide_achats', debut({ tuto: 2, best: 1, wave: 2 }), 'await pas(1);');
etat('camp_aide_heros', debut({ tuto: 3, best: 3, wave: 4 }), 'await pas(1);');
etat('camp_aide_colonie', debut({ tuto: 4, best: 5, wave: 6 }), 'await pas(1);');
etat('camp_vide', debut({ slots: Array(9).fill(null), best: 30, wave: 31 }));
etat('camp_avance', avancee());
etat('camp_fin', fin({ auto: true, farm: true }));
for (const c of [1, 5, 14, 28, 48, 75]) etat('camp_chateau_' + c, avancee({ upgrades: { castle: c, arrow: 40, archers: 2 } }));
for (const w of [10, 20, 30, 40, 50, 60, 70]) etat('camp_boss_' + w, avancee({ wave: w, best: 99, seen: BOSS }));
for (const w of [10, 70]) etat('camp_boss_inconnu_' + w, avancee({ wave: w, best: 99 }));
etat('camp_messages', avancee(), `u.toast('Chargement impossible : vérifiez votre connexion', 'hourglass'); await pas(0.2); u.toast('Un point de talent toutes les deux vagues inédites'); await dort(60); u.toast('Synergie activée : ' + M.heroes.CLASS_INFO.guerisseur.synergy, 'cls_guerisseur'); await pas(0.3); await dort(250);`);
for (let t = 1; t < 6; t++) etat('annonce_chateau_' + t, avancee({ upgrades: { castle: [1, 5, 14, 28, 48, 75][t], arrow: 40, archers: 2 } }), `M.bus.bus.emit('evolved', ${t}); await pas(0.5); await jusqua(() => u.banner?.scaleY === 1);`);
for (let i = 0; i < 6; i++) etat('annonce_lieu_' + i, avancee(), `M.bus.bus.emit('env', M.env.ENVS[${i}]); await pas(0.5); await jusqua(() => u.banner?.scaleY === 1);`);
etat('annonce_messages', avancee(), `u.toast('Synergie activée', 'cls_guerisseur'); M.bus.bus.emit('env', M.env.ENVS[1]); await dort(80); for (const r of ['gold', 'gems', 'crystals', 'stardust']) { u.toast('+12 ' + r, r); await dort(40); } await dort(300);`);
// héros
for (const h of TOUS) {
  etat('heros_verrou_' + h, debut(), `ouvre('heros', '${h}');`);
  etat('heros_recrue_' + h, debut({ best: 200, wave: 201 }), `ouvre('heros', '${h}');`);
  etat('heros_possede_' + h, fin(), `ouvre('heros', '${h}');`);
}
etat('heros_debut', debut(), `ouvre('heros');`);
etat('heros_milieu', avancee(), `ouvre('heros'); await attend(); u.menu.grid.by(-700);`);
etat('heros_bas', avancee(), `ouvre('heros'); await attend(); u.menu.grid.by(-9999);`);
etat('heros_neuf', debut(), `ouvre('heros', 'aldric');`);
etat('heros_max', fin({ heroes: heros(TOUS, 250, 5, 50) }), `ouvre('heros', 'seraphine');`);
etat('heros_equipe', fin(), `M.save.S().items = (${objets})('legendaire', 40); const k = Object.values(M.equip.EQUIP), id = (s) => k.findIndex((q) => q.slot === s) + 1; M.save.S().heroes.aldric.gear = { arme: id('arme'), armure: id('armure'), relique: id('relique') }; ouvre('heros', 'aldric');`);
for (const c of 'guerrier archer mage chevalier assassin invocateur guerisseur paladin necromancien legendaire'.split(' ')) etat('heros_classe_' + c, avancee(), `ouvre('heros'); await attend(); u.menu.filter = '${c}'; u.menu.drawChips(); u.menu.grid.setHeight(0, false); u.menu.drawGrid();`);
// compétences
const TAL = 't_archer t_melee t_critdmg t_boss t_skill t_mana t_cd t_summon t_gold t_wall t_colony t_loot'.split(' ');
etat('talents_debut', debut(), `ouvre('competences');`);
etat('talents_milieu', avancee({ talents: { t_archer: 3, t_melee: 2, t_skill: 4, t_gold: 1 } }), `ouvre('competences');`);
etat('talents_max', fin({ best: 400, talents: Object.fromEntries(TAL.map((t) => [t, 99])) }), `ouvre('competences');`);
const sorts = `ouvre('competences'); await attend(); onglet(1);`;
etat('sorts_debut', debut(), sorts);
for (let i = 0; i < 12; i++) etat('sorts_fin_' + i, fin(), sorts + `u.menu.list.by(${-i * 540});`);
// améliorations
for (let t = 0; t < 4; t++) {
  etat('ameliorations_debut_' + t, debut(), `ouvre('ameliorations', ${t});`);
  etat('ameliorations_milieu_' + t, avancee(), `ouvre('ameliorations', ${t});`);
  etat('ameliorations_fin_' + t, fin(), `ouvre('ameliorations', ${t});`);
  etat('ameliorations_max_' + t, fin(), `for (const d of M.upgrades.UPGRADES) M.save.S().upgrades[d.id] = d.max; ouvre('ameliorations', ${t});`);
}
// équipements
etat('equipements_vide', debut(), `ouvre('equipements');`);
for (let i = 0; i < 81; i++) {
  const r = ['legendaire', 'commun', 'mythique', 'epique', 'rare'][i % 5], n = [29, 1, 30, 12, 28][i % 5];
  etat('equipements_' + i, fin(), `M.save.S().items = (${objets})('${r}', ${n}); const q = M.save.S().items[${i}]; if (${i % 2}) M.save.S().heroes.seraphine.gear[M.equip.EQUIP[q.base].slot] = q.uid; ouvre('equipements', { hero: 'seraphine' }); u.menu.sel = q.uid; u.menu.all();`);
}
for (const [h, n] of [['elwyn', 2], ['mirabel', 6], ['astraea', 11], ['sylvan', 15]]) etat('equipements_tireur_' + h, fin(), `M.save.S().items = (${objets})('epique', 12); const l = M.save.S().items.filter((q) => M.equip.EQUIP[q.base].slot === 'armure'), q = l[${n}]; if (${n % 2}) M.save.S().heroes.${h}.gear.armure = q.uid; ouvre('equipements', { hero: '${h}', slot: 'armure' }); u.menu.sel = q.uid; u.menu.all();`);
etat('equipements_armes', fin(), `M.save.S().items = (${objets})('rare', 3); ouvre('equipements', { hero: 'seraphine', slot: 'arme' });`);
// colonies
for (const c of 'ferme caserne marche mine cristal academie forge observatoire'.split(' ')) {
  const o = `ouvre('colonies'); await attend(); u.menu.sel = '${c}'; u.menu.drawMap(); u.menu.detail();`;
  etat('colonies_verrou_' + c, debut(), o); etat('colonies_ouverte_' + c, avancee({ best: 120 }), o);
  etat('colonies_fin_' + c, fin({ stock: { ferme: 9e9, marche: 9e9, mine: 9e6, cristal: 9e6, observatoire: 9e6, forge: 9e6 } }), o);
  etat('colonies_max_' + c, fin({ colonies: { [c]: 50 } }), o);
}
etat('boutique_debut', debut({ daily: 0 }), `ouvre('ressources');`);
etat('boutique_attente', debut({ daily: Date.now() - 3600e3 }), `ouvre('ressources');`);
etat('boutique_riche', fin({ daily: Date.now() }), `ouvre('ressources');`);
etat('succes_debut', debut(), `ouvre('succes');`);
etat('succes_prets', fin({ stats: { ...partie().stats, kills: 1e6, bosses: 200, gold: 1e12, waves: 300, skills: 99999, merges: 300, chests: 999, crits: 99999, maxHit: 1e9, arrows: 1e7, damage: 1e12 } }), `ouvre('succes');`);
etat('succes_prets_bas', fin({ stats: { ...partie().stats, kills: 1e6, bosses: 200, gold: 1e12, waves: 300, skills: 99999, merges: 300, chests: 999, crits: 99999, maxHit: 1e9, arrows: 1e7, damage: 1e12 } }), `ouvre('succes'); await attend(); u.menu.sc.by(-9999);`);
etat('succes_finis', fin(), `for (const a of M.ach.ACHIEVEMENTS) M.save.S().ach[a.id] = a.steps.length; ouvre('succes');`);
etat('chroniques_debut', debut(), `ouvre('statistiques');`);
etat('chroniques_fin', fin({ stats: { ...partie().stats, kills: 9.99e8, bosses: 99999, gold: 9.99e14, waves: 99999, defeats: 99999, skills: 9.99e8, merges: 99999, chests: 99999, crits: 9.99e9, maxHit: 9.99e14, arrows: 9.99e9, damage: 9.99e17, time: 999 * 3600 + 59 * 60 } }), `ouvre('statistiques');`);
etat('bestiaire_debut', debut(), `ouvre('statistiques'); await attend(); onglet(1);`);
for (let i = 0; i < 10; i++) etat('bestiaire_fin_' + i, fin(), `M.save.S().seen = [...M.enemies.ENEMIES, ...M.enemies.BOSSES].map((e) => e.id); ouvre('statistiques'); await attend(); onglet(1); u.menu.body.list[0].by(${-i * 620});`);
etat('parametres', avancee(), `ouvre('parametres');`);
for (let i = 0; i < 7; i++) etat('journal_' + i, avancee(), `ouvre('journal', { at: 0 }); await attend(); u.menu.page.by(${-i * 480});`);
for (const at of [1, 2, 5]) for (let i = 0; i < 4; i++) etat(`journal_ancien_${at}_${i}`, avancee(), `ouvre('journal', { at: ${at} }); await attend(); u.menu.page.by(${-i * 480});`);
// journal bien rempli : versions inventées pour la mesure seulement
etat('journal_long', avancee(), `const L = M.log.RELEASES, n = L.length; for (let i = 1; i < 12; i++) L.unshift({ version: '12.' + i + '.34', name: 'Équilibrage des vagues', date: '28 septembre 2031', headline: 'Une phrase d’accroche nettement plus longue que les autres, sur deux lignes', intro: ['Texte. '.repeat(60)], notes: [{ title: 'Un titre de rubrique assez long pour se serrer', icon: 'anvil', items: ['Point. '.repeat(30), 'Court.'] }] }); ouvre('journal', { at: 3 }); await attend(); u.menu.list.by(-300); L.splice(0, L.length - n);`);
// fenêtres
etat('poste_debut', debut(), `u.pop(new M.popups.SlotPicker(u, 2));`);
etat('poste_occupe', fin(), `u.pop(new M.popups.SlotPicker(u, 0));`);
etat('poste_bas', fin(), `u.pop(new M.popups.SlotPicker(u, 0)); await attend('popup'); u.popup.win.body2.list[0].by(-9999);`);
const conf = (n, t, a) => `u.pop(new M.popups.ConfirmPopup(u, { name: ${JSON.stringify(n)}, text: ${t}, action: ${JSON.stringify(a)}, cb() {} }));`;
const long3 = `Object.values(M.equip.EQUIP).map((q) => q.name).sort((a, b) => b.length - a.length).slice(0, 3)`;
etat('accord_fusion', fin(), conf('Fusionner ?', '`Ces trois objets disparaîtront, avec les niveaux de forge déjà payés : ${' + long3 + ".map((q) => q + ' (niv. 29)').join(', ')}.`", 'Fusionner'));
etat('accord_recyclage', fin(), conf('Recycler ?', '`${' + long3 + '[0]}, légendaire de niveau 29, sera détruit contre quelques ressources.`', 'Recycler'));
etat('accord_effacer', fin(), conf('Tout recommencer ?', `'Votre château, vos héros et vos colonies seront perdus. Cette action est définitive.'`, 'Tout effacer'));
etat('absence_or', debut(), `u.pop(new M.popups.OfflinePopup(u, { sec: 7384, cost: { gold: 1234 } }));`);
etat('absence_tout', debut(), `u.pop(new M.popups.OfflinePopup(u, { sec: 43199, cost: { gold: 9.99e13, gems: 99, crystals: 99900, stardust: 88800 } }));`);
etat('tresor_1', debut(), `u.pop(new M.popups.RevealPopup(u, [{ uid: 1, base: Object.keys(M.equip.EQUIP)[0], rarity: 'mythique', lvl: 1 }])); await pas(2); await dort(1100);`);
etat('tresor_4', debut(), `const k = Object.keys(M.equip.EQUIP).slice(9, 13); u.pop(new M.popups.RevealPopup(u, k.map((base, i) => ({ uid: i + 1, base, rarity: ['epique', 'legendaire', 'epique', 'mythique'][i], lvl: 1 })))); await pas(2); await dort(1400);`);
for (let i = 0; i < 27; i++) etat('tresor_3_' + i, debut(), `const k = Object.keys(M.equip.EQUIP).slice(${i * 3}, ${i * 3 + 3}); u.pop(new M.popups.RevealPopup(u, k.map((base, i) => ({ uid: i + 1, base, rarity: ['commun', 'legendaire', 'epique'][i], lvl: 1 })))); await pas(2); await dort(1100);`);
for (const h of TOUS) etat('recrue_' + h, debut(), `M.assets.need(u, () => { M.assets.loadPortrait(u, '${h}'); M.assets.loadCard(u, M.heroes.HERO['${h}'].cls); }, () => u.pop(new M.popups.RecruitPopup(u, '${h}')), () => {}); await attend('popup');`);
const bilan = (r, w, g) => `g.outcome = { wave: ${w}, gold: ${g}, reward: ${r} }; u.report(); await pas(1);`;
etat('bilan_simple', debut(), bilan(`{ wave: 1, first: false, gold: 45, cost: {}, items: [], unlocked: [], colonies: [] }`, 1, 45));
etat('bilan_rejoue', debut({ farm: true }), bilan(`{ wave: 1, first: false, gold: 45, cost: {}, items: [], unlocked: [], colonies: [] }`, 1, 45));
etat('bilan_premiere', debut(), bilan(`{ wave: 10, first: true, gold: 45, cost: { gems: 28, crystals: 5, stardust: 1 }, items: [{ uid: 1, base: Object.keys(M.equip.EQUIP)[0], rarity: 'rare', lvl: 1 }], unlocked: ['ignis'], territory: 'Marais des Soupirs', colonies: [] }`, 10, 9990));
etat('bilan_plein', debut(), bilan(`{ wave: 40, first: true, gold: 1, cost: { gems: 128, crystals: 15, stardust: 10 }, items: [{ uid: 1, base: Object.keys(M.equip.EQUIP)[0], rarity: 'rare', lvl: 1 }], unlocked: ${JSON.stringify(TOUS.slice(0, 7))}, territory: 'Marais des Soupirs', colonies: ['Observatoire des Étoiles'] }`, 140, 9.99e13));
etat('bilan_objet', debut(), bilan(`{ wave: 13, first: true, gold: 45, cost: { gems: 3 }, items: [{ uid: 1, base: Object.keys(M.equip.EQUIP)[3], rarity: 'commun', lvl: 1 }], unlocked: [], colonies: [] }`, 13, 450));
etat('bilan_colonie', debut(), bilan(`{ wave: 3, first: true, gold: 45, cost: { gems: 3 }, items: [], unlocked: [], colonies: ['Ferme des Blés'] }`, 3, 450));
etat('bilan_defaite', debut(), bilan('null', 12, 312));
// bataille
const bat = `await combat();`;
etat('bataille_debut', debut(), bat);
etat('bataille_aide', debut({ tuto: 1 }), bat + `u.tuto.show(1, 'Touchez une compétence dès qu’elle brille. Elle consomme du mana, qui se recharge tout seul.', 26 + 20 + 122 * b.heroes.length, 985, 'right'); await pas(0.5);`);
etat('bataille_neuf', avancee(), bat + 'b.shield = 12345;');
etat('bataille_fin', fin({ auto: true, autoSkill: true, speed: 3 }), bat + 'b.shield = 9.99e9;');
etat('bataille_recharge', avancee(), bat + 'b.heroes.forEach((h, i) => { h.skillCd = i * 4.3 + 0.7; }); b.mana = 20;');
etat('bataille_annonce', avancee(), bat + `u.caption('Vague 42'); await pas(0.4);`);
etat('bataille_pause', avancee(), bat + 'u.pause();');
etat('bataille_messages', avancee(), bat + `u.toast('Le rempart va céder !', 'heart'); await pas(0.2); u.toast('Pas assez de mana', 'mana'); await pas(0.3); await dort(200);`);
for (const w of [10, 20, 30, 40, 50, 60, 70]) etat('bataille_boss_' + w, avancee({ wave: w, best: 99 }), bat + `const bd = M.waves.bossForWave(${w}); M.bus.bus.emit('boss', { def: bd, hp: 9.99e9, maxHp: 9.99e9, dead: false }); await pas(0.3);`);
etat('bataille_boss_message', avancee({ wave: 40, best: 99 }), bat + `M.bus.bus.emit('boss', { def: M.waves.bossForWave(40), hp: 9.99e9, maxHp: 9.99e9, dead: false }); await dort(200); u.toast('Pas assez de mana', 'mana'); await pas(0.3);`);
etat('bataille_boss_attaque', avancee({ wave: 40, best: 99 }), bat + `const bd = M.waves.bossForWave(40); u.hud.boss({ def: bd, hp: 5e9, maxHp: 9.99e9, dead: false }); u.caption('Armée des damnés'); await pas(0.5);`);

// guide : chaque page mesurée d'un bout à l'autre, au milieu d'une partie, au premier jour pour les pages qui parlent du joueur, puis avec les plus grands nombres
const livre = await build({ stdin: { contents: "export { PAGES } from './src/guide'", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'error', define: { 'import.meta.env': '{}' } });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { PAGES } = await import('data:text/javascript;base64,' + Buffer.from(livre.outputFiles[0].text).toString('base64'));
const vus = (k) => `M.save.S().seen = [...M.enemies.ENEMIES, ...M.enemies.BOSSES].filter((e) => e.from <= ${k}).map((e) => e.id); `; // ennemis croisés : ceux des k premières vagues
for (const q of PAGES) {
  const n = q.id.replace(/\W/g, '_');
  etat('guide_' + n, avancee(), vus(avancee().best) + `livre('${q.id}');`);
  etat('guidefin_' + n, fin(), vus(999) + `livre('${q.id}');`);
  if (!/^(sec:(?!bestiaire|boss)|item|res|foe:(?!goblin))/.test(q.id)) etat('guidedebut_' + n, debut(), `livre('${q.id}');`);
}
etat('guide_defile', avancee(), `livre('comparer'); await pas(0.3); u.book.sheet.by(-700);`);
etat('guide_sur_menu', avancee(), `ouvre('equipements'); await attend(); livre('equip-regles');`);
etat('guide_bataille', avancee(), `await combat(); livre('ecran-bataille');`);
etat('titre_guide', avancee(), `titre(); P('Title').guide(); await pas(0.5);`);

// ------------------------------------------------------------------ exécution
// après une modification à chaud, Vite sert un module sous une autre adresse : on reprend celle que le jeu a chargée
const PRET = `(async () => { const urls = performance.getEntriesByType('resource').map((r) => r.name), q = (p) => import(urls.find((n) => n.includes('/src/' + p + '.ts')) ?? '/src/' + p + '.ts');
  window.M = { save: await q('systems/save'), bus: await q('core/events'), assets: await q('core/assets'), heroes: await q('data/heroes'), equip: await q('data/equipment'), upgrades: await q('data/upgrades'), ach: await q('data/achievements'), enemies: await q('data/enemies'), env: await q('data/environments'), waves: await q('systems/waves'), popups: await q('ui/popups'), log: await q('data/changelog'), tips: await q('ui/tips') }; })()`;
const AIDES = `const j = window.jeu, M = window.M, P = (k) => j.scene.getScene(k);
  const pas = async (s, dt = 33) => { j.loop.sleep(); window.__t ??= performance.now(); for (let i = 0; i < (s * 1000) / dt; i++) { window.__t += dt; j.scene.getScenes(true).forEach((q) => q.sys.step(window.__t, dt)); } j.loop.wake(); };
  const dort = (ms) => new Promise((r) => setTimeout(r, ms));
  const jusqua = async (f, n = 400) => { for (let i = 0; i < n; i++) { if (f()) return; await dort(50); } throw new Error('attente dépassée'); };`;
const scene = (titre) => `(async (txt) => { ${AIDES}
  if (j.scene.isActive('Ui')) P('Ui').closeAll();
  ['Ui', 'Game', 'Title'].forEach((k) => j.scene.isActive(k) || j.scene.isPaused(k) ? j.scene.stop(k) : 0);
  await dort(60); M.save.save.import(txt); M.save.S().daily = JSON.parse(decodeURIComponent(escape(atob(txt)))).daily; j.scene.start('${titre ? 'Title' : 'Game'}');
  await jusqua(() => j.scene.isActive('${titre ? 'Title' : 'Ui'}')); await dort(60); await pas(0.5); })`;
const agir = (a) => `(async () => { ${AIDES} const u = P('Ui'), g = P('Game'), b = g.battle, titre = () => {};
  const ouvre = (id, o) => u.open(id, o), attend = (k = 'menu') => jusqua(() => u[k]);
  // un vrai appui sur un onglet du menu ouvert
  const onglet = (i) => { const cherche = (o) => (o.cur !== undefined && o.list?.[2 * i]?.emit ? o : (o.list ?? []).map(cherche).find(Boolean)); cherche(u.menu.win).list[2 * i].emit('pointerup'); };
  // page du guide, tous ses blocs posés et visibles
  const livre = (id) => { window.__entier = null; if (u.book) u.book.visit(id); else u.guide(id); };
  const combat = async () => { g.launch(); await jusqua(() => b.phase === 'fight'); await pas(1.2, 16); };
  ${a}
  if (/ouvre\\(/.test(${JSON.stringify(a)})) await attend();
  await pas(0.5); { const w = (u?.book ?? u?.popup ?? u?.menu)?.win ?? u?.result?.o[1]; if (w) await jusqua(() => w.alpha === 1 && Math.abs(w.scaleX - 1) < 0.001); } // fenêtre entièrement ouverte
  if (b?.phase === 'fight') { await dort(500); if (g.scene.isActive()) { g.scene.pause(); await jusqua(() => !g.scene.isActive()); } // les animations suivent l'horloge réelle
  u.tweens.pauseAll(); }
  if (u?.book) { const k = u.book; await jusqua(() => { k.build(40); return !k.queue.length; }); await jusqua(() => !u.load.isLoading()); await pas(0.2); const y = k.sheet.content.y; if (!y) { k.sheet.content.list.forEach((o) => o.setVisible(true)); window.__entier = k.sheet; } } })()`;

const b = await navigateur(), releve = [], rates = [];
const voies = [];
const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
const liste = E.filter((e) => !filtre.length || filtre.some((f) => e.nom.startsWith(f))).filter((_, i, t) => Math.floor((i * parts) / t.length) === part - 1);
const PARTS = Number(process.env.VOIES ?? 3), LOT = Math.max(12, Math.min(60, Math.ceil((liste.length * TAILLES.length) / PARTS)));
const travaux = TAILLES.flatMap((t) => { const n = Math.ceil(liste.length / LOT); return Array.from({ length: n }, (_, i) => ({ t, l: liste.slice(i * LOT, (i + 1) * LOT) })); });
const code = (s) => Buffer.from(JSON.stringify(s)).toString('base64');
let fini = 0, bulles = 0;
async function voie() {
  for (let w; (w = travaux.shift()); ) {
    const entre = async () => { const J = await ouvrir(b, { w: w.t.w, h: w.t.h, mobile: w.t.mobile, save: debut() }); await J.ev(PRET); if (!PHOTOS) await J.ev(() => { const r = window.jeu.renderer; r.preRender = r.render = r.postRender = () => {}; }); return J; }; // sans photo, inutile de peindre : les objets suffisent à la mesure
    let J = await entre().catch(entre); // machine chargée : un second essai
    let garde = ''; // partie encore intacte : rouvrir un menu suffit, sans relancer la scène
    for (const e of w.l) {
      const t0 = Date.now(); let t1, t2, t3;
      try {
        J.erreurs.length = 0;
        const titre = e.nom.startsWith('titre'), cle = JSON.stringify({ ...e.save, time: 0, stats: { ...e.save.stats, started: 0 }, daily: e.save.daily > 1 }), simple = !titre && !/save\.S\(\)|combat\(|outcome|emit|toast/.test(e.action);
        if (simple && garde === cle) await J.ev(() => { const u = window.jeu.scene.getScene('Ui'); u.closeAll(); });
        else await J.ev(scene(titre) + `('${code(e.save)}')`);
        garde = simple ? cle : '';
        t1 = Date.now(); await J.ev(agir(e.action)); t2 = Date.now();
        const r = await J.ev(relever); t3 = Date.now();
        bulles += r.bulles; for (const q of r.out) releve.push({ etat: e.nom, taille: w.t.nom, ...q });
        if (J.erreurs.length) releve.push({ etat: e.nom, taille: w.t.nom, type: 'console', a: J.erreurs.join(' | ').slice(0, 300), b: '', v: 0, r: [] });
        if (PHOTOS) { fs.mkdirSync(`${PHOTOS}/${w.t.nom}`, { recursive: true }); await J.pause(140); await J.p.screenshot({ path: `${PHOTOS}/${w.t.nom}/${e.nom}.jpg`, type: 'jpeg', quality: 88 }); }
      } catch (x) { // page perdue : l'état suivant repart d'un jeu neuf
        garde = ''; rates.push(`${e.nom} ${w.t.nom} : ${x.message.split('\n')[0]} ${J.erreurs.join(' | ').slice(0, 200)}`);
        await J.fermer().catch(() => {}); J = await entre().catch(entre);
      }
      fini++; if (process.env.TEMPS) console.log(e.nom, t1 - t0, t2 - t1, t3 - t2, Date.now() - t3);
    }
    await J.fermer();
  }
}
for (let i = 0; i < PARTS; i++) voies.push(voie());
await Promise.all(voies); await b.close();

// regroupe : une même anomalie revient dans beaucoup d'états
const groupes = new Map();
for (const q of releve) { const k = `${q.type} | ${q.a.replace(/[\d,.]+/g, '#').slice(0, 70)} | ${q.b.replace(/[\d,.]+/g, '#').slice(0, 60)}`; const g = groupes.get(k) ?? { n: 0, v: 0, t: new Set(), e: new Set() }; g.n++; g.v = Math.max(g.v, Math.abs(q.v)); g.t.add(q.taille); g.e.add(q.etat); groupes.set(k, g); }
if (process.env.RELEVE) fs.writeFileSync(process.env.RELEVE, JSON.stringify(releve));
for (const [k, g] of [...groupes].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`${k}  max ${g.v}  ×${g.n}  [${[...g.t].join(' ')}]  ${[...g.e].slice(0, 2).join(', ')}`);
rates.forEach((r) => console.log('NON VU  ' + r));
console.log(`${fini} vues (${liste.length} états × ${TAILLES.length} tailles), ${groupes.size} anomalies distinctes, ${rates.length} vues impossibles, ${bulles} infobulles mesurées`);
process.exitCode = groupes.size || rates.length ? 1 : 0;
