// Contrôles sans navigateur : présence de chaque fichier référencé par les données, cohérence des atlas, règles du jeu.
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
const A = 'public/assets/', bad = [], ok = [];
const check = (c, m) => (c ? ok : bad).push(m);
const out = path.join(os.tmpdir(), `dr-test-${process.pid}.mjs`);
await build({ stdin: { contents: `export * from './src/data/heroes';export * from './src/data/enemies';export * from './src/data/environments';export * from './src/data/colonies';export * from './src/data/equipment';export * from './src/data/upgrades';export * from './src/data/achievements';export * from './src/data/changelog';export * from './src/systems/waves';export * from './src/config/balance';export {save,fresh,repair} from './src/systems/save';export * as eco from './src/systems/economy';export {num,dec,pct,time,full} from './src/utils/format';export {itemTip,upgradeTip,spellTip,costTip,bonusText,chestTip,foeTip,TRAIT} from './src/ui/tips';export {loseWave} from './src/systems/progress';export {Timed} from './src/utils/timed';export * from './src/systems/stats';export * from './src/systems/spells';export {colonyRate} from './src/systems/economy';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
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
// les images ajoutées par une mise à jour vivent dans un second fichier, sans jamais reprendre un nom du premier
const suite = (f) => { const a = json(`ui/${f}.json`).frames, z = json(`ui/${f}2.json`).frames; has(`ui/${f}2.webp`); check(Object.keys(z).every((k) => !(k in a)), `atlas ${f} : nom en double`); return { ...a, ...z }; };
const icons = suite('icons'), faces = suite('faces'), skills = suite('skills'), ui = json('ui/ui.json').frames;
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

// statistiques : ce que disent les menus est ce que calcule le jeu, à chaque niveau
{
  const S = () => D.save.data, fr = (t) => parseFloat(t.match(/[\d,]+/)[0].replace(',', '.')), pres = (a, b, e) => Math.abs(a - b) <= e;
  const neuf = (slots = [], o = {}) => { D.save.data = { ...D.fresh(), best: 400, ...o }; S().upgrades.castle = 80; for (const h of D.HEROES) S().heroes[h.id] = { lvl: 20, stars: 1, skill: 5, gear: {} }; S().slots = [...slots, ...Array(9 - slots.length).fill(null)]; };
  // améliorations : seules, puis avec des héros, des talents et des colonies qui ajoutent leurs bonus
  const equipes = [[[], {}], [['aldric', 'elwyn', 'voltar', 'celeste', 'anselme', 'isaure', 'ombre', 'seraphine', 'artheon'], { talents: { t_archer: 4, t_wall: 6, t_mana: 5 }, colonies: { caserne: 12 } }]];
  for (const [team, o] of equipes) for (const u of D.UPGRADES) for (let l = ['castle', 'arrow'].includes(u.id) ? 1 : 0; l <= Math.min(u.max, 120); l++) {
    neuf(team, o); S().upgrades[u.id] = l; if (u.id === 'castle' && l < 14) S().slots.fill(null, l < 5 ? 3 : 6); const a = D.army(), t = u.text(l, D.bonuses()); S().upgrades[u.id] = 0; const h0 = D.heroStats('aldric', D.army()); S().upgrades[u.id] = l; const h = D.heroStats('aldric', a);
    const juste = { castle: () => t.startsWith(D.num(a.castleHp) + ' '), regen: () => pres(fr(t) / 100, a.regen * a.heal, 6e-5), mana: () => t.startsWith(D.num(a.mana) + ' '), manaRegen: () => pres(fr(t), a.manaRegen, 0.051), arrow: () => t.startsWith(D.num(a.archerDmg) + ' '), rate: () => pres(fr(t), a.archerRate, 0.0051), archers: () => fr(t) === a.archers, multishot: () => pres(fr(t) / 100, a.multishot, 0.0051), ballista: () => !l || t.startsWith(D.num(D.ballistaDmg(l) * a.all) + ' '), cannon: () => !l || t.startsWith(D.num(D.cannonDmg(l) * a.all) + ' '), bombs: () => !l || (fr(t) === D.mineCount(l) && t.includes(` ${D.num(D.mineDmg(l) * a.all)} `)), heroDmg: () => pres(fr(t) / 100, h.dmg / h0.dmg - 1, 0.0051), heroHp: () => pres(fr(t) / 100, h.hp / h0.hp - 1, 0.0051), crit: () => pres(fr(t) / 100, a.crit, 0.00051), gold: () => true }[u.id];
    check(juste(), `amélioration ${u.id} ${l} : « ${t} »`);
  }
  // compétences : chaque niveau, et chaque source de puissance, change l'effet affiché ; aucun texte n'est vide ou faux
  for (const h of D.HEROES) {
    const dit = (f) => { neuf([h.id]); S().heroes[h.id].lvl = 60; f?.(S()); return D.spellText(D.heroStats(h.id)); }, n1 = dit((s) => (s.heroes[h.id].skill = 1));
    check(!/NaN|undefined|Infinity/.test(n1) && /\d/.test(n1), `compétence de ${h.id} : « ${n1} »`);
    for (const [a, b] of [[1, 2], [2, 3], [5, 7], [10, 12], [20, 23], [47, 50]]) check(dit((s) => (s.heroes[h.id].skill = a)) !== dit((s) => (s.heroes[h.id].skill = b)), `compétence de ${h.id} : le niveau ${b} n’apporte rien au niveau ${a}`);
    for (const [q, f] of [['talent', (s) => (s.talents.t_skill = 10)], ['colonie', (s) => (s.colonies.academie = 30)], ['objet', (s) => { s.items = [{ uid: 1, base: 'r_anneau2', rarity: 'mythique', lvl: 10 }]; s.heroes[h.id].gear = { relique: 1 }; }]]) check(dit(f) !== dit(), `compétence de ${h.id} : ${q} sans effet`);
    if (h.cls === 'invocateur' || h.skill.kind === 'summonDead') check(dit((s) => (s.talents.t_summon = 10)) !== dit(), `compétence de ${h.id} : pacte ancien sans effet`);
    neuf([h.id]); const a = D.heroStats(h.id, undefined, 0, 1).dmg / D.heroStats(h.id).dmg; S().heroes[h.id].stars++; neuf([h.id]); S().heroes[h.id].stars = 2; check(pres(a, (1 + 0.35 * 2) / 1.35, 1e-9), `promotion de ${h.id}`);
  }
  // talents et synergies : le pourcentage annoncé est celui qui s'applique
  for (const t of D.TALENTS) for (let l = 1; l <= t.max; l++) {
    neuf(); S().colonies.ferme = 10; const a0 = D.army(), h0 = D.heroStats('aldric', a0), c0 = D.colonyRate('ferme'); S().talents[t.id] = l; const a = D.army(), h = D.heroStats('aldric', a);
    const v = { t_archer: a.archerDmg / a0.archerDmg - 1, t_melee: h.dmg / h0.dmg - 1, t_critdmg: a.critDmg - a0.critDmg, t_boss: a.boss / a0.boss - 1, t_skill: h.skillK / h0.skillK - 1, t_mana: a.manaRegen / a0.manaRegen - 1, t_cd: 1 - h.cd / h0.cd, t_summon: a.summon / a0.summon - 1, t_gold: a.gold / a0.gold - 1, t_wall: a.castleHp / a0.castleHp - 1, t_colony: D.colonyRate('ferme') / c0 - 1 }[t.id];
    if (v !== undefined) check(pres(v, fr(t.text(l)) / 100, 0.0051), `talent ${t.id} ${l} : « ${t.text(l)} » mais ${v}`);
  }
  // les unités à deux sens : un effet plus faible n'efface pas un plus fort, et prend le relais s'il dure davantage
  // butin : le talent multiplie les chances de chaque coffre et de chaque boss, et les chances écrites sont celles du tirage
  {
    const hasard = Math.random, rang = (r) => D.RARITIES.indexOf(r);
    for (const [bonus, sol] of [...D.eco.CHESTS.map((c) => [c.bonus, c.floor]), [0.25, 'commun'], [1, 'commun'], [1.5, 'commun'], [2.5, 'commun']]) for (const t of [0, 3, 10]) {
      neuf(); S().talents.t_loot = 0; const o0 = Object.fromEntries(D.eco.odds(bonus, sol)); S().talents.t_loot = t; const l = D.eco.odds(bonus, sol), nom = `butin +${bonus} ${sol}, talent ${t}`; check(pres(l.reduce((a, [, p]) => a + p, 0), 1, 1e-9) && l.every(([r, p]) => p >= 0 && rang(r) >= rang(sol)), nom + ' : total');
      for (const r of ['mythique', 'legendaire']) check(pres(Object.fromEntries(l)[r] / o0[r], 1 + t * 0.06, 1e-9), `${nom} : ${r}`);
      const n = {}, N = 20000; for (let i = 0; i < N; i++) { Math.random = () => (i + 0.5) / N; const r = D.eco.rollRarity(bonus, sol); n[r] = (n[r] ?? 0) + 1; } Math.random = hasard; for (const [r, p] of l) check(pres((n[r] ?? 0) / N, p, 2 / N), `${nom} : tirage ${r}`);
    }
    for (const t of [0, 10]) D.eco.CHESTS.forEach((c, i) => { neuf(); S().talents.t_loot = t; const l = D.chestTip(i).lines.filter((q) => Array.isArray(q) && q[1].endsWith('%')); check(l.length >= 3 && pres(l.reduce((a, q) => a + fr(q[1]), 0), 100, 0.16), `infobulle de ${c.name} : ${JSON.stringify(l)}`); });
  }
  // puissance et tirs : tout ce qui renforce l'armée se voit ; une défaite verse l'or avec ses bonus
  neuf(); S().upgrades = { castle: 80, arrow: 20, archers: 6, rate: 10, multishot: 5, ballista: 10, cannon: 10, bombs: 10, regen: 10, crit: 5, gold: 20 }; const p0 = D.armyPower(), a0 = D.army(); check(pres(D.arrowRate(), a0.archers * a0.archerRate * 1.15, 1e-9), 'tirs par seconde : Double corde comprise');
  for (const k of ['castle', 'arrow', 'rate', 'archers', 'multishot', 'ballista', 'cannon', 'bombs', 'regen', 'crit']) { S().upgrades[k] += 1; const b = D.armyPower(); S().upgrades[k] -= 1; if (k !== 'archers' || a0.archers < 8) check(b > p0, `puissance : ${k} ne compte pas`); }
  check(D.loseWave(40) === Math.round(D.waveBonusGold(40) * 0.25 * a0.gold), 'défaite : bonus d’or compris');
  for (const t of [D.UPGRADE.gold.text(5), D.TALENTS.find((q) => q.id === 't_gold').text(3), D.bonusText('gold', 0.1), D.HERO.mortis.passive]) check(/% d’or en bataille$/.test(t), 'bonus d’or : « ' + t + ' »');
  // bestiaire, sorts et passifs : chaque règle annoncée est celle du combat
  for (const e of [...D.ENEMIES, ...D.BOSSES]) { const j = JSON.stringify(D.foeTip(e)); check(!/undefined|NaN/.test(j) && e.traits.every((q) => q === 'boss' || j.includes(D.TRAIT[q].name)) && (!e.weak || j.includes('+50 %')) && (!e.resist || j.includes('−40 %')), 'fiche de ' + e.id + ' : ' + j); }
  for (const h of D.HEROES) { neuf([h.id]); const s = D.heroStats(h.id), j = JSON.stringify([D.spellNotes(s), D.passiveNotes(s)]); check(!/undefined|NaN/.test(j) && (h.skill.kind in D.STUN) === /Étourdit/.test(j) && ['burn', 'slow', 'poisonHit'].includes(h.passiveId) === D.passiveNotes(s).length > 0, `règles de ${h.id} : ${j}`); }
  { const s = D.save.data, vu = s.seen, haut = (l) => ((s.seen = l), D.high()); // seuls les ennemis croisés sont nommés
    check(haut([...D.ENEMIES, ...D.BOSSES].map((e) => e.id)) === 'chauve-souris, harpie, dragonnet, œil du néant, dragon d’os' && haut([]) === '5 inconnus' && haut(['bat', 'goblin']) === 'chauve-souris et 4 inconnus' && haut(['bat', 'harpie', 'drake', 'oeil']) === 'chauve-souris, harpie, dragonnet, œil du néant et 1 inconnu', 'ennemis hors de portée : ' + D.high()); s.seen = vu; }
  const T = new D.Timed(); T.add(2, 0.6); T.add(6, 0.4); check(T.k === 0.6 && T.t === 6, 'effets croisés : le plus fort'); T.tick(3); check(T.k === 0.4 && pres(T.t, 3, 1e-9), 'effets croisés : le relais'); T.tick(4); check(T.k === 0 && T.t === 0, 'effets croisés : la fin'); T.add(3, 220, 'fort'); for (let i = 0; i < 9; i++) { T.tick(0.5); T.add(3, 22, 'faible'); } check(T.k === 22 && T.top.by === 'faible', 'brûlure : un coup faible ne prolonge pas la forte');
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
  const rang = (v) => v.split('.').reduce((a, n) => a * 1e4 + +n, 0), L = D.RELEASES, icones = icons;
  check(L[0].version === JSON.parse(src('package.json')).version, 'journal : la dernière version est celle de package.json'); check(L.at(-1).version === '1.0.0' && /sortie officielle/i.test(L.at(-1).name), 'journal : la 1.0.0 est la sortie officielle');
  L.forEach((r, i) => {
    check(/^\d+\.\d+\.\d+$/.test(r.version), `journal ${r.version} : numéro`); if (i) check(rang(r.version) < rang(L[i - 1].version), `journal ${r.version} : ordre`);
    check(r.name.length <= 22, `journal ${r.version} : titre court`); check([r.name, r.headline, ...r.intro, ...(r.outro ?? []), ...(r.notes ?? []).flatMap((n) => [n.title, ...n.items])].every((t) => t.trim().length > 1) && r.intro.length, `journal ${r.version} : textes`);
    for (const n of r.notes ?? []) { check(icones[n.icon], `journal ${r.version} : icône ${n.icon}`); check(n.items.length, `journal ${r.version} : ${n.title}`); }
  });
  // les nombres annoncés à la sortie sont ceux du jeu
  const dit = L.at(-1).notes.flatMap((n) => n.items).join(' '); if (L.length === 1) for (const t of [`${D.HEROES.length} héros de ${new Set(D.HEROES.map((h) => h.cls)).size} classes`, `${D.ENEMIES.length} créatures et ${D.BOSSES.length} boss`, `${D.ENVS.length} territoires`, `${D.COLONIES.length} colonies`]) check(dit.includes(t), 'journal : ' + t);
}

// nombres en entier (infobulles) : l'affichage court ne change pas, l'entier donne tous les chiffres
{
  const n = (t) => t.replace(/\u00a0/g, ' ');
  for (const [v, court, entier] of [[0, '0', '0'], [7.5, '7,5', '7,5'], [95.97, '95', '95,9'], [999.99, '999', '999,9'], [1234, '1,23K', '1 234'], [35412.6, '35,4K', '35 412'], [999999, '1,00M', '999 999'], [1e9, '1,00Md', '1 000 000 000'], [123456789012, '123Md', '123 456 789 012'], [-35412, '-35,4K', '-35 412'], [1e40, '1,00e40', '1,00e40'], [Infinity, '∞', '∞'], [NaN, '0', '0']]) {
    check(D.num(v) === court, `nombre court ${v} : ${D.num(v)}`); check(n(D.full(() => D.num(v))) === entier, `nombre entier ${v} : ${D.full(() => D.num(v))}`);
  }
  check(D.pct(0.21, 1) === '21,0 %' && D.full(() => D.pct(0.21, 1)) === '21 %' && D.full(() => D.pct(0.12345)) === '12,35 %', 'pourcentages'); check(D.time(7384) === '2 h 03' && D.full(() => D.time(7384)) === '2 h 03 min 04 s', 'durées');
  try { D.full(() => { throw 0; }); } catch { /* voulu */ } check(D.num(35412) === '35,4K', 'affichage court rétabli après une erreur');
  let e = 1; for (let i = 0; i < 400; i++) { e *= 1.19; const t = n(D.full(() => D.num(e))); if (e < 1e33) check(Math.abs(+t.replace(/ /g, '').replace(',', '.') - e) <= Math.max(1, e * 1e-12), `entier fidèle ${e}`); }
}
// fiche d'un objet : « avant → après » est ce que le héros obtient vraiment une fois l'objet porté, et la lire ne change rien à la partie
{
  const s = (D.save.data = D.fresh()); s.best = 99; let uid = 0; const types = { aldric: 'melee', elwyn: 'ranged' };
  for (const h of Object.keys(types)) s.heroes[h] = { lvl: 34, stars: 2, skill: 9, gear: {} }; s.slots = ['elwyn', 'aldric', ...Array(7).fill(null)];
  for (const base of Object.keys(D.EQUIP)) for (const [rarity, lvl] of [['commun', 1], ['epique', 12], ['mythique', 30]]) s.items.push({ uid: ++uid, base, rarity, lvl });
  const nb = (t) => (t ? n2(t) : NaN), n2 = (t) => +t.replace(/[\u00a0+%s ]/g, '').replace(',', '.');
  for (const it of s.items) for (const h of Object.keys(types)) for (const porte of [undefined, s.items.find((q) => D.EQUIP[q.base].slot === D.EQUIP[it.base].slot && q.uid !== it.uid).uid, it.uid]) {
    const slot = D.EQUIP[it.base].slot, nom = `fiche ${it.base} ${it.rarity} ${h}`; s.heroes[h].gear = porte ? { [slot]: porte } : {}; const avant = JSON.stringify(s), f = D.itemTip(it, h); check(JSON.stringify(s) === avant, nom + ' : partie intacte');
    const texte = JSON.stringify(f); check(!/undefined|NaN|null/.test(texte), nom + ' : texte ' + texte.slice(0, 80)); const b = D.EQUIP[it.base]; check(texte.includes(D.bonusText(b.stat, D.equipValue(b.value, it.rarity, it.lvl, b.stat))) && (!b.sub || texte.includes(D.bonusText(b.sub, D.equipValue(b.subValue, it.rarity, it.lvl, b.sub)))), nom + ' : tous les bonus');
    const lit = (k) => f.lines.find((l) => Array.isArray(l) && l[0] === k)?.[1].split(' → '), vrai = (g) => { s.heroes[h].gear = g ? { [slot]: g } : {}; const a = D.army(); return { st: D.heroStats(h, a), or: a.gold }; }, x = vrai(porte === it.uid ? undefined : porte), y = vrai(it.uid);
    for (const [k, g] of [['Dégâts', (q) => q.st.dmg], ['Attaques par seconde', (q) => q.st.rate], ['Vie', (q) => q.st.hp], ['Chances de critique', (q) => q.st.crit * 100], ['Dégâts critiques', (q) => q.st.critDmg * 100], ['Recharge du sort', (q) => q.st.cd], ['Bonus contre les boss', (q) => (q.st.boss - 1) * 100], ['Bonus d’or du château', (q) => (q.or - 1) * 100], ['Puissance', (q) => q.st.power]]) {
      if (k === 'Vie' && types[h] === 'ranged') continue; const l = lit(k), change = Math.abs(g(x) - g(y)) > 1e-6 * Math.max(1, g(x)); check(!!l === change, `${nom} : ${k} ${change ? 'absent' : 'en trop'}`);
      if (l) check([[l[0], g(x)], [l[1], g(y)]].every(([t, v]) => Math.abs(nb(t) - v) <= Math.max(0.11, 1.001 * (v >= 1000))), `${nom} : ${k} ${l} au lieu de ${g(x)} → ${g(y)}`);
    }
    s.heroes[h].gear = {};
  }
  // améliorations, sorts : aucun texte vide, et le prix annoncé est celui qui est demandé
  for (const u of D.UPGRADES) for (const l of [0, 1, 37, u.max - 1, u.max]) { s.upgrades[u.id] = l; const t = D.upgradeTip(u.id)(), j = JSON.stringify(t); check(!/undefined|NaN/.test(j) && t.lines[0].length > 3, `infobulle ${u.id} ${l}`); }
  s.upgrades = { castle: 51, arrow: 1 }; s.res.gold = 100; const t = D.upgradeTip('castle')(), prix = D.UPGRADES.find((u) => u.id === 'castle').cost(51).gold, ligne = (k) => nb(t.lines.find((l) => Array.isArray(l) && l[0] === k)?.[1]); check(ligne('Or') === Math.floor(prix), 'infobulle : prix du château'); check(Math.abs(ligne('Il vous manque') - (prix - 100)) <= 1, 'infobulle : somme manquante');
  for (const h of D.HEROES) { s.heroes[h.id] ??= { lvl: 30, stars: 2, skill: 9, gear: {} }; const j = JSON.stringify(D.spellTip(D.heroStats(h.id), { crystals: 12 })); check(!/undefined|NaN|\d(K|M|Md)\b/.test(j), 'infobulle du sort : ' + h.id + ' ' + j); }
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

// la première vague annoncée pour chaque ennemi et chaque boss est celle où il se montre vraiment
{
  const vue = {}; for (let w = 1; w <= 1000; w++) for (const e of D.waveEnemies(w)) vue[e] ??= w;
  for (const e of [...D.ENEMIES, ...D.BOSSES]) check(vue[e.id] === e.from, `${e.name} : annoncé vague ${e.from}, vu vague ${vue[e.id]}`);
}
// points de talent : aucun n'est annoncé à répartir quand plus aucun talent ne peut le recevoir
{
  const plein = D.TALENTS.reduce((a, t) => a + t.max, 0);
  D.save.data = D.fresh(); D.save.data.best = 100000; check(D.talentPointsLeft() === plein, 'talents : jamais plus de points que de places');
  for (const t of D.TALENTS) D.save.data.talents[t.id] = t.max; check(D.talentPointsLeft() === 0, 'talents : tous au maximum, plus rien à répartir');
  D.save.data = D.fresh(); D.save.data.best = 10; check(D.talentPointsLeft() === D.talentPointsTotal() && D.talentPointsLeft() > 0, 'talents : au début, tous les points sont à répartir');
}
// colonies : le niveau maximal est le même à l'achat, à l'affichage et à la relecture
D.save.data = D.fresh(); D.save.data.best = 99; D.save.data.res.gold = 1e300; let tours = 0; while (D.eco.buyColony('ferme') && tours++ < 200); check(D.save.data.colonies.ferme === D.COLONY_MAX, 'colonie : niveau maximal');
fs.rmSync(out, { force: true });
const miss = [...new Set(bad)]; console.log(`${ok.length} contrôles réussis, ${miss.length} en échec`); if (miss.length) console.log(miss.slice(0, +(process.env.LIGNES ?? 30)).join('\n') + (miss.length > 30 ? `\n… et ${miss.length - 30} autres` : '')); process.exit(miss.length ? 1 : 0);
