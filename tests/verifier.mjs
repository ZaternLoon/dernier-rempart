// Contrôles sans navigateur : présence de chaque fichier référencé par les données, cohérence des atlas, règles du jeu.
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
const A = 'public/assets/', bad = [], ok = [];
const check = (c, m) => (c ? ok : bad).push(m);
const out = path.join(os.tmpdir(), `dr-test-${process.pid}.mjs`);
await build({ stdin: { contents: `export * from './src/data/heroes';export * from './src/data/enemies';export * from './src/data/environments';export * from './src/data/colonies';export * from './src/data/equipment';export * from './src/data/upgrades';export * from './src/data/achievements';export * from './src/data/changelog';export * from './src/systems/waves';export * from './src/config/balance';export {save,fresh,repair} from './src/systems/save';export * as eco from './src/systems/economy';export {num} from './src/utils/format';export {passive} from './src/systems/stats';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
globalThis.localStorage = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; })();
const D = await import(pathToFileURL(out).href);
const has = (f) => check(fs.existsSync(A + f) && fs.statSync(A + f).size > 200, 'fichier ' + f);
const json = (f) => { try { return JSON.parse(fs.readFileSync(A + f, 'utf8')); } catch { bad.push('json illisible ' + f); return { frames: {}, meta: {} }; } };
const src = (f) => fs.readFileSync(f, 'utf8');

// créatures volantes : leur flottement au repos est voulu, la tolérance au sol est plus large
const flying = new Set([...src('src/data/enemies.ts').matchAll(/id: '(\w+)'(?:(?!id: ').)*?traits: \[([^\]]*)\]/gs)].filter((m) => m[2].includes("'fly'")).map((m) => m[1]));

// personnages : image, métadonnées, animations complètes, pieds alignés sur l'ancrage
const unit = (id, need) => {
  has(`units/${id}.webp`); has(`units/${id}.json`);
  const j = json(`units/${id}.json`), m = j.meta;
  for (const a of need) { const d = m.anims?.[a]; check(d, `${id} : animation ${a}`); for (let i = 0; i < (d?.frames ?? 0); i++) { const f = j.frames[`${a}_${i}`]; check(f, `${id} : image ${a}_${i}`); if (f) check(f.frame.x + f.frame.w <= m.size.w && f.frame.y + f.frame.h <= m.size.h, `${id} : ${a}_${i} dans la planche`); } }
  const s = Object.values(j.frames)[0]?.sourceSize; check(s && Object.values(j.frames).every((f) => f.sourceSize.w === s.w && f.sourceSize.h === s.h), `${id} : cadre identique pour toutes les images`);
  const foot = [...Array(m.anims?.idle?.frames ?? 0).keys()].map((i) => j.frames[`idle_${i}`]).filter(Boolean).map((f) => f.spriteSourceSize.y + f.frame.h); check(Math.max(...foot) - Math.min(...foot) <= (flying.has(id) ? 40 : 12), `${id} : sol stable en attente`);
};
const ALL = ['idle', 'attack', 'special', 'hit', 'death', 'victory'];
for (const h of D.HEROES) { unit(h.id, h.role === 'melee' ? [...ALL, 'walk'] : ALL); has(`portraits/${h.id}.webp`); has(`cards/${h.cls}.webp`); }
for (const e of [...D.ENEMIES, ...D.BOSSES]) unit(e.id, ['idle', 'walk', 'attack', 'hit', 'death']);
for (const b of D.BOSSES) unit(b.id, ['special']);
for (const g of ['guard1', 'guard2', 'guard3']) unit(g, ['idle', 'attack']);

// atlas d'interface : chaque icône citée par les données existe
const icons = json('ui/icons.json').frames, faces = json('ui/faces.json').frames, skills = json('ui/skills.json').frames, ui = json('ui/ui.json').frames;
for (const t of [D.UPGRADES, D.TALENTS, D.EQUIPMENT, D.ACHIEVEMENTS]) for (const q of t) check(icons[q.icon], `icône ${q.icon}`);
for (const c of Object.values(D.CLASS_INFO)) check(icons[c.icon], `icône ${c.icon}`);
for (const h of D.HEROES) { check(faces[h.id], `visage ${h.id}`); check(skills[h.id], `icône de compétence ${h.id}`); }
for (const e of [...D.ENEMIES, ...D.BOSSES]) check(faces[e.id], `visage ${e.id}`);
const code = ['src/scenes', 'src/ui', 'src/effects', 'src/entities', 'src/combat'].flatMap((d) => fs.readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.ts')).map((f) => src(path.join(d, f)))).join('\n');
for (const m of code.matchAll(/slice\([^'\n]*?'(\w+)'\)/g)) check(ui[m[1]], `élément d’interface ${m[1]}`);
for (const e of D.ENVS) for (const f of [`bg/${e.id}.webp`, `bg/ground_${e.id}.webp`, `bg/props_${e.id}.webp`, `bg/props_${e.id}.json`, `bg/th_${e.id}.webp`]) has(f);
for (let t = 0; t < 6; t++) for (const s of ['', 'f', 'd', 'df']) has(`castle/castle${t}${s}.webp`);
for (const c of D.COLONIES) has(`build/${c.image}.webp`);
for (const f of ['bg/map.webp', 'bg/title.webp', 'ui/logo.webp', 'ui/num.png', 'ui/num.fnt']) has(f);
const list = (n, f) => [...src(f).match(new RegExp(`export const ${n} = \\[([^\\]]*)`))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
for (const k of list('SFX', 'src/audio/audio.ts')) has(`audio/sfx/${k}.mp3`);
for (const k of list('MUSIC', 'src/audio/audio.ts')) has(`audio/music/${k}.mp3`);
for (const k of list('FX', 'src/core/assets.ts')) { has(`fx/${k}.webp`); has(`fx/${k}.json`); }

// règles du jeu
check(D.HEROES.length >= 30, '30 héros au moins'); check(new Set(D.HEROES.map((h) => h.cls)).size === 10, '10 catégories de héros'); check(new Set(D.HEROES.map((h) => h.skill.kind)).size >= 30, 'compétences distinctes');
for (let w = 1; w <= 300; w++) { const q = D.buildWave(w); if (!q.length || !q.every((s) => Number.isFinite(s.at) && s.def)) bad.push('vague ' + w); if ((w % 10 === 0) !== q.some((s) => s.def.skills)) bad.push('boss de la vague ' + w); }
for (const f of [D.enemyHp, D.enemyDmg, D.enemyGold]) { let p = 0; for (let w = 1; w <= 500; w++) { const v = f(10, w); if (!(v > p)) bad.push('progression ' + f.name + ' ' + w); p = v; } }
for (const u of D.UPGRADES) { let p = 0; for (let l = 0; l < Math.min(u.max, 60); l++) { const c = u.cost(l).gold; if (!(c > p)) bad.push(`coût ${u.id} ${l}`); p = c; } }
D.save.data = D.fresh(); D.save.data.res.gold = 1e6; D.save.data.best = 60; const before = D.save.data.res.gold; check(D.eco.buyUpgrade('castle') && D.save.data.upgrades.castle === 2 && D.save.data.res.gold < before, 'achat débité'); D.save.data.res.gold = 0; check(!D.eco.buyUpgrade('castle'), 'achat refusé sans or');
D.save.data.res = { gold: 5, gems: 999, crystals: 1, stardust: 2 }; const loot = D.eco.openChest(2); check(loot?.length === 4 && loot.every((i) => ['epique', 'legendaire', 'mythique'].includes(i.rarity)), 'coffre astral : 4 objets épiques ou mieux');
D.save.write(); const code64 = D.save.export(); D.save.data = D.fresh(); D.save.import(code64); check(D.save.data.res.stardust === 2 && D.save.data.items.length === 4, 'sauvegarde exportée puis importée'); let threw = false; try { D.save.import('abc'); } catch { threw = true; } check(threw && D.save.data.items.length === 4, 'code invalide refusé sans perte');
check(D.num(1234) === '1,23K' && D.num(950) === '950', 'format des nombres');
// nombres affichés : trois chiffres significatifs, jamais « 1000K », pas de débordement au-delà du dernier suffixe
for (const [n, t] of [[0, '0'], [999, '999'], [999.6, '999'], [1000, '1,00K'], [12345, '12,3K'], [999499, '999K'], [999999, '1,00M'], [1e6, '1,00M'], [1.5e9, '1,50Md'], [NaN, '0']]) check(D.num(n) === t, `affichage de ${n} : ${D.num(n)}`);
for (let e = 0; e < 60; e++) for (const m of [1, 9.99, 9.999, 9.9999]) { const t = D.num(m * 10 ** e); if (/^\d{4}/.test(t) || t.length > 9 || /NaN|Infinity|undefined/.test(t)) bad.push(`affichage de ${m}e${e} : ${t}`); }

// passifs de héros : le pourcentage annoncé est celui qui s'applique
for (const h of D.HEROES) {
  D.save.data = D.fresh(); D.save.data.heroes[h.id] ??= { lvl: 1, stars: 0, skill: 1, gear: {} }; D.save.data.slots = [h.id, ...Array(8).fill(null)];
  const said = h.passive.match(/([\d,]+) %/), v = D.passive(h.passiveId);
  if (said && v) check(Math.abs(parseFloat(said[1].replace(',', '.')) / 100 - v) < 6e-5, `passif de ${h.id} : « ${h.passive} » mais ${v}`);
}

// sauvegarde abîmée : toujours réparée ou refusée, jamais de valeur folle dans la partie
const ruined = D.repair({ ...D.fresh(), res: { gold: -5, gems: null, crystals: 'x', stardust: 1e999 }, wave: 1e9, best: 7, upgrades: { castle: -3, inconnu: 4, arrow: 1e12 }, heroes: { aldric: { lvl: 'a', stars: 99, skill: -1, gear: { arme: 3, armure: 3, relique: 42 } }, fantome: { lvl: 5 } }, slots: ['fantome', 'aldric', 'aldric', 12], items: [null, { uid: 3, base: 'w_epee', rarity: 'rare', lvl: 9999 }, { uid: 3, base: 'w_epee', rarity: 'rare', lvl: 1 }, { uid: 4, base: 'zzz', rarity: 'rare', lvl: 1 }], colonies: { ferme: 999, nulle: 3 }, stock: { ferme: -4 }, settings: null, stats: [], speed: 77, uid: 1 });
const sane = (o, p = '') => Object.entries(o).forEach(([k, v]) => { if (typeof v === 'number' && !(Number.isFinite(v) && v >= 0)) bad.push(`réparation ${p}${k} = ${v}`); else if (v && typeof v === 'object') sane(v, p + k + '.'); });
sane(ruined);
check(ruined.wave <= ruined.best + 1 && ruined.best === 7, 'réparation : vague bornée par le record');
check(ruined.upgrades.castle >= 1 && ruined.upgrades.inconnu === undefined, 'réparation : améliorations');
check(Object.keys(ruined.heroes).join() === 'aldric' && ruined.heroes.aldric.lvl >= 1 && ruined.heroes.aldric.stars <= 5 && ruined.heroes.aldric.skill >= 1, 'réparation : héros');
check(ruined.slots.length === 9 && ruined.slots.filter((h) => h === 'aldric').length === 1 && !ruined.slots.includes('fantome'), 'réparation : places du château');
check(ruined.items.length === 1 && ruined.uid > 3 && ruined.heroes.aldric.gear.arme === 3 && !ruined.heroes.aldric.gear.armure, 'réparation : équipements');
check(ruined.colonies.ferme === D.COLONY_MAX && ruined.colonies.nulle === undefined, 'réparation : colonies');
check(typeof ruined.settings.music === 'number' && [1, 2, 3].includes(ruined.speed), 'réparation : réglages');
for (const q of [null, 12, [], {}, { res: {} }, 'x']) { let no = false; try { D.repair(q); } catch { no = true; } check(no, `sauvegarde illisible refusée : ${JSON.stringify(q)}`); }
{ const a = D.fresh(); a.time = 5; check(JSON.stringify(D.repair(JSON.parse(JSON.stringify(a)))) === JSON.stringify(D.repair(D.repair(a))), 'réparation stable'); }

// journal des mises à jour : numéros uniques, du plus récent au plus ancien ; le plus récent est celui du paquet ; textes et icônes présents
{
  const rang = (v) => v.split('.').reduce((a, n) => a * 1e4 + +n, 0), L = D.RELEASES, icones = json('ui/icons.json').frames;
  check(L[0].version === JSON.parse(src('package.json')).version, 'journal : la dernière version est celle de package.json'); check(L.at(-1).version === '1.0.0' && /sortie officielle/i.test(L.at(-1).name), 'journal : la 1.0.0 est la sortie officielle');
  L.forEach((r, i) => {
    check(/^\d+\.\d+\.\d+$/.test(r.version), `journal ${r.version} : numéro`); if (i) check(rang(r.version) < rang(L[i - 1].version), `journal ${r.version} : ordre`);
    check(r.name.length <= 22, `journal ${r.version} : titre court`); check([r.name, r.headline, ...r.intro, ...(r.outro ?? []), ...(r.notes ?? []).flatMap((n) => [n.title, ...n.items])].every((t) => t.trim().length > 1) && r.intro.length, `journal ${r.version} : textes`);
    for (const n of r.notes ?? []) { check(icones[n.icon], `journal ${r.version} : icône ${n.icon}`); check(n.items.length, `journal ${r.version} : ${n.title}`); }
  });
  // les nombres annoncés à la sortie sont ceux du jeu
  const dit = L.at(-1).notes.flatMap((n) => n.items).join(' '); if (L.length === 1) for (const t of [`${D.HEROES.length} héros de ${new Set(D.HEROES.map((h) => h.cls)).size} classes`, `${D.ENEMIES.length} créatures et ${D.BOSSES.length} boss`, `${D.ENVS.length} territoires`, `${D.COLONIES.length} colonies`]) check(dit.includes(t), 'journal : ' + t);
}

// application installée : manifeste, icônes à la bonne taille, adresses relatives (le jeu vit dans un sous-dossier)
{
  const m = JSON.parse(src('public/manifest.webmanifest')), page = src('index.html');
  check(m.name === 'Dernier Rempart' && m.short_name === 'Dernier Rempart' && m.start_url === './' && m.scope === './' && m.display === 'fullscreen' && m.orientation === 'landscape', 'manifeste : identité et fenêtre');
  check(/rel="manifest" href="\.\/manifest\.webmanifest"/.test(page) && page.includes(`name="theme-color" content="${m.theme_color}"`), 'manifeste : cité par la page, même couleur');
  const taille = (f) => { const b = fs.readFileSync(f); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
  for (const i of m.icons) check(i.src.startsWith('./') && taille('public/' + i.src) === i.sizes, 'manifeste : ' + i.src);
  for (const u of ['any', 'maskable']) for (const t of ['192x192', '512x512']) check(m.icons.some((i) => i.purpose === u && i.sizes === t), `manifeste : icône ${u} ${t}`);
  check(taille('public/icones/apple-touch-icon.png') === '180x180', 'icône pour iPhone et iPad');
}

// colonies : le niveau maximal est le même à l'achat, à l'affichage et à la relecture
D.save.data = D.fresh(); D.save.data.best = 99; D.save.data.res.gold = 1e300; let tours = 0; while (D.eco.buyColony('ferme') && tours++ < 200); check(D.save.data.colonies.ferme === D.COLONY_MAX, 'colonie : niveau maximal');
fs.rmSync(out, { force: true });
const miss = [...new Set(bad)]; console.log(`${ok.length} contrôles réussis, ${miss.length} en échec`); if (miss.length) console.log(miss.slice(0, +(process.env.LIGNES ?? 30)).join('\n') + (miss.length > 30 ? `\n… et ${miss.length - 30} autres` : '')); process.exit(miss.length ? 1 : 0);
