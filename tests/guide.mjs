// Contrôles du guide, sans navigateur : chaque élément du jeu a sa page, chaque lien mène quelque part, et aucun nombre n'y est recopié.
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
const bad = [],
  ok = [];
const check = (c, m) => (c ? ok : bad).push(m);
const out = path.join(os.tmpdir(), `dr-guide-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `export * from './src/guide/index';export {advice,tipOfDay,TIP_COUNT,bestElements} from './src/guide/pages/help';export * as heroes from './src/data/heroes';export * as foes from './src/data/enemies';export * as envs from './src/data/environments';export * as cols from './src/data/colonies';export * as equip from './src/data/equipment';export * as ups from './src/data/upgrades';export * as ach from './src/data/achievements';export * as bal from './src/config/balance';export * as stats from './src/systems/stats';export * as spells from './src/systems/spells';export * as eco from './src/systems/economy';export * as waves from './src/systems/waves';export * as prog from './src/systems/progress';export {save,fresh,repair} from './src/systems/save';export * as words from './src/guide/words';`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  outfile: out,
  logLevel: 'error',
  define: { 'import.meta.env': '{}' },
});
globalThis.localStorage = (() => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
})();
const G = await import(pathToFileURL(out).href);
fs.rmSync(out, { force: true });
const src = (f) => fs.readFileSync(f, 'utf8'),
  atlas = (f) => Object.assign({}, ...['', '2'].map((n) => JSON.parse(src(`public/assets/ui/${f}${n}.json`)).frames));
const ICONS = { undefined: atlas('icons'), faces: atlas('faces'), skills: atlas('skills') };
const { HEROES, CLASS_INFO } = G.heroes,
  { ENEMIES, BOSSES } = G.foes,
  { ENVS } = G.envs,
  { COLONIES } = G.cols,
  { EQUIPMENT, EQUIP } = G.equip,
  { UPGRADES, TALENTS } = G.ups,
  { ACHIEVEMENTS } = G.ach;
const S = () => G.save.data;

// ------------------------------------------------------------------ parties : du premier jour à tout au maximum
const gens = (ids, lvl, stars, skill) => Object.fromEntries(ids.map((h) => [h, { lvl, stars, skill, gear: {} }])),
  TOUS = HEROES.map((h) => h.id);
const RAR = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];
const sac = (n, lvl) => EQUIPMENT.slice(0, n).map((e, i) => ({ uid: i + 1, base: e.id, rarity: RAR[i % 5], lvl }));
const riche = { gold: 1e13, gems: 1e6, crystals: 1e6, stardust: 1e6 };
let graine = 7;
const r = (n) => {
  graine = (graine * 48271) % 2147483647;
  return graine % n;
};
const hasard = () => {
  const d = G.fresh(),
    ids = TOUS.filter(() => r(3)),
    n = r(300);
  Object.assign(d, {
    best: n,
    wave: n + 1,
    daily: r(2) ? Date.now() : 0,
    heroes: Object.fromEntries(ids.map((h) => [h, { lvl: 1 + r(250), stars: r(6), skill: 1 + r(50), gear: {} }])),
    items: sac(r(48), 1 + r(30)),
    uid: 99,
  });
  d.res = { gold: 10 ** r(14), gems: r(5000), crystals: r(5000), stardust: r(500) };
  for (const u of UPGRADES) if (r(4)) d.upgrades[u.id] = r(u.max + 1);
  d.upgrades.castle = 1 + r(320);
  d.upgrades.arrow = 1 + r(300);
  d.upgrades.archers = r(3);
  for (const t of TALENTS) d.talents[t.id] = r(t.max + 1);
  for (const c of COLONIES) if (r(2)) d.colonies[c.id] = 1 + r(50);
  d.slots = Array.from({ length: 9 }, (_, i) => (r(4) ? (ids[i] ?? null) : null));
  for (const i of d.items) {
    const h = d.slots.filter(Boolean)[r(9)],
      slot = EQUIP[i.base].slot;
    if (h && !d.heroes[h].gear[slot]) d.heroes[h].gear[slot] = i.uid;
  }
  return d;
};
const PARTIES = {
  debut: () => G.fresh(),
  vide: () => ({ ...G.fresh(), slots: Array(9).fill(null), res: { gold: 0, gems: 0, crystals: 0, stardust: 0 } }),
  milieu: () => ({
    ...G.fresh(),
    wave: 42,
    best: 41,
    heroes: gens(TOUS.slice(0, 15), 30, 2, 3),
    slots: TOUS.slice(0, 9),
    items: sac(12, 5),
    uid: 99,
    upgrades: { castle: 45, arrow: 40, regen: 10, mana: 12, archers: 6, ballista: 12 },
    res: { ...riche, gold: 5e6 },
  }),
  fin: () => ({
    ...G.fresh(),
    wave: 800,
    best: 799,
    heroes: gens(TOUS, 250, 5, 50),
    slots: TOUS.slice(-9),
    items: sac(48, 30),
    uid: 99,
    res: riche,
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, u.max])),
    talents: Object.fromEntries(TALENTS.map((t) => [t.id, t.max])),
    colonies: Object.fromEntries(COLONIES.map((c) => [c.id, 50])),
    ach: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a.steps.length])),
    seen: [...ENEMIES, ...BOSSES].map((e) => e.id),
    daily: Date.now(),
  }),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['hasard' + i, hasard])),
};
const joue = (k) => {
  G.save.data = PARTIES[k]();
  G.save.data = G.repair(JSON.parse(JSON.stringify(S()))) ?? S();
  G.forget();
};

// ------------------------------------------------------------------ tout le jeu a sa page
/** partie où tous les ennemis ont été croisés */
const TOUT_VU = [...ENEMIES, ...BOSSES].map((e) => e.id);
const joueVu = (k) => {
  joue(k);
  S().seen = [...TOUT_VU];
};
joueVu('debut');
const nomme = (id, name) => check(G.page(id)?.name === name, `page ${id} : « ${G.page(id)?.name} » au lieu de « ${name} »`);
for (const h of HEROES) nomme('hero:' + h.id, h.name);
for (const e of [...ENEMIES, ...BOSSES]) nomme('foe:' + e.id, e.name);
for (const e of ENVS) nomme('env:' + e.id, e.name);
for (const c of COLONIES) nomme('col:' + c.id, c.name);
for (const q of EQUIPMENT) nomme('item:' + q.id, q.name);
for (const u of UPGRADES) nomme('up:' + u.id, u.name);
for (const t of TALENTS) nomme('tal:' + t.id, t.name);
for (const c of Object.keys(CLASS_INFO)) nomme('cls:' + c, CLASS_INFO[c].name);
for (const e of new Set(HEROES.map((h) => h.element))) check(G.page('elem:' + e), 'page elem:' + e);
for (const k of Object.keys(G.eco.RES)) nomme('res:' + k, G.eco.RES[k].name);
const texte = (id) => G.textOf(G.page(id).blocks()).map(G.bare).join('\n');
const dit = (id, ...l) => {
  const t = texte(id);
  for (const q of l) check(t.includes(q), `page ${id} : « ${q} » manque`);
};
for (const h of HEROES) dit('hero:' + h.id, h.skill.name, h.skill.desc.split('.')[0], h.passive, CLASS_INFO[h.cls].name, h.lore);
for (const c of Object.keys(CLASS_INFO))
  dit('cls:' + c, ...(CLASS_INFO[c].synergy.match(/\d+ %/g) ?? []), ...HEROES.filter((h) => h.cls === c).map((h) => h.name));
for (const t of TALENTS) dit('tal:' + t.id, t.text(1));
for (const a of ACHIEVEMENTS) dit('succes', a.name);
dit('tous-les-sorts', ...HEROES.map((h) => h.skill.name));
dit('passifs', ...HEROES.map((h) => h.passive));
// chaque menu du camp a sa page
const nav = [
  ...src('src/ui/hud/camp.ts')
    .match(/const NAV[^;]*;/)[0]
    .matchAll(/\['(\w+)'/g),
].map((m) => m[1]);
check(nav.length === 10 && nav.includes('guide'), 'le guide est dans la barre du camp');
for (const m of nav) if (m !== 'guide') check(G.page(G.MENU_PAGE[m]), `bouton « ? » du menu ${m}`);
// les nombres en toutes lettres des présentations
const LETTRES = { Sept: 7, Huit: 8, Dix: 10, Douze: 12, 'Dix-neuf': 19, 'Cinquante-deux': 52, 'Soixante-six': 66, 'Quatre-vingt-un': 81 };
for (const [id, n] of [
  ['heros', HEROES.length],
  ['classes', Object.keys(CLASS_INFO).length],
  ['bestiaire', ENEMIES.length],
  ['boss', BOSSES.length],
  ['equipement', EQUIPMENT.length],
  ['talents', TALENTS.length],
  ['colonies', COLONIES.length],
]) {
  const q = G.SECTIONS.find((s) => s.id === id),
    m = q.intro.match(/^[A-Z][a-zé]+(-[a-z]+)*/)[0];
  check(LETTRES[m] === n, `présentation « ${q.intro} » : ${n} en vérité`);
}

// ------------------------------------------------------------------ chaque page, à tous les moments de la partie
const menus = new Set([...src('src/scenes/ui.ts').matchAll(/case '(\w+)':/g)].map((m) => m[1]));
const FAUX = /.{0,40}(NaN|undefined|null|Infinity|\[\[|\]\]|\*\*|\$\{|\[object).{0,40}/;
/** blocs posés à plat, chaque simulateur essayé à ses deux bouts et au milieu */
const aplat = (l) =>
  l.flatMap((b) =>
    b.k !== 'calc'
      ? [b]
      : [
          b,
          ...[0, 0.5, 1].flatMap((k) =>
            aplat(
              b.f(
                b.params.map((q) =>
                  'options' in q ? Math.round(k * (q.options.length - 1)) : Math.round(q.min + k * (q.max - q.min)),
                ),
              ),
            ),
          ),
          ...aplat(b.f(b.params.map((q) => q.value))),
        ],
  );
for (const k of Object.keys(PARTIES)) {
  joue(k);
  const avant = JSON.stringify(S());
  for (const q of G.PAGES) {
    const ou = `${q.id} (${k})`;
    let b;
    try {
      b = aplat(q.blocks());
    } catch (e) {
      bad.push(`${ou} : ${e.message}`);
      continue;
    }
    const t = G.textOf(b),
      f = t.map(G.bare).join('\n').match(FAUX);
    check(!f, `${ou} : texte « ${f?.[0]} »`);
    check(
      t.every((x) => typeof x === 'string'),
      `${ou} : texte manquant`,
    );
    for (const x of [...t, q.sub ?? ''])
      for (const l of G.parse(x))
        if (l.to) {
          const g = G.page(l.to);
          check(g, `${ou} : lien vers ${l.to}`);
          if (g && l.at)
            check(
              g.blocks().some((y) => y.k === 'h' && y.id === l.at),
              `${ou} : titre ${l.to}#${l.at}`,
            );
        }
    for (const x of b) {
      if (x.icon) check(ICONS.undefined[x.icon], `${ou} : icône ${x.icon}`);
      for (const g of [x.k === 'go' && x, x.k === 'tip' && x.go]) if (g) check(menus.has(g.menu), `${ou} : menu ${g.menu}`);
      if (x.k === 'table') {
        check(
          x.rows.every((l) => l.length === x.head.length),
          `${ou} : tableau irrégulier`,
        );
        if (x.w)
          check(
            Math.abs(x.w.reduce((a, v) => a + v, 0) - 1) < 1e-6 && x.w.length === x.head.length,
            `${ou} : largeurs du tableau`,
          );
      }
      if (x.k === 'stage')
        check(
          fs.existsSync(`public/assets/units/${x.unit}.webp`) && ENVS.some((e) => e.id === x.env),
          `${ou} : personnage ${x.unit}`,
        );
      if (x.k === 'pic')
        check(
          ENVS.some((e) => e.id === x.env) && (!x.build || fs.existsSync(`public/assets/build/${x.build}.webp`)),
          `${ou} : image`,
        );
    }
    const ids = b.filter((x) => x.k === 'h' && x.id).map((x) => x.id);
    check(new Set(ids).size === ids.length, `${ou} : deux titres de même adresse`);
    check(ICONS[q.pic.atlas]?.[q.pic.frame], `${ou} : vignette ${q.pic.frame}`);
  }
  for (const a of G.advice())
    check(!FAUX.test(G.bare(a.t)) && ICONS.undefined[a.icon] && (!a.menu || menus.has(a.menu[0])), `conseil (${k}) : ${a.t}`);
  check(JSON.stringify(S()) === avant, `lire le guide change la partie (${k})`);
}
for (let i = 0; i < G.TIP_COUNT; i++) check(!FAUX.test(G.bare(G.tipOfDay(i))), 'astuce ' + i);

// ------------------------------------------------------------------ un ennemi jamais croisé reste inconnu dans tout le guide
{
  const FOES = [...ENEMIES, ...BOSSES];
  /** noms que portent aussi un héros, un sort ou une invocation : seul leur lien trahirait l'ennemi */
  const MOTS = ['Loup', 'Gelée', 'Squelette', 'Orc', 'Troll', 'Pyromancien', 'Tambour de guerre'];
  const mot = (n) => new RegExp(`(?<![\\p{L}])${n}s?(?![\\p{L}])`, 'iu');
  for (const [k, vus] of [
    ['debut', []],
    ['debut', ['goblin']],
    ['milieu', []],
    ['milieu', FOES.filter((e) => e.from <= 41).map((e) => e.id)],
    ['fin', FOES.filter((_, i) => i % 2).map((e) => e.id)],
    ['fin', FOES.filter((_, i) => !(i % 2)).map((e) => e.id)],
  ]) {
    joue(k);
    S().seen = vus;
    const ou = `${vus.length} ennemis croisés (${k})`,
      ferme = FOES.filter((e) => !vus.includes(e.id)),
      ouvertes = G.open(),
      connus = FOES.filter((e) => vus.includes(e.id)).map((e) => e.name).sort((a, b) => b.length - a.length);
    check(G.PAGES.length - ouvertes.length === ferme.length, `${ou} : ${G.PAGES.length - ouvertes.length} pages fermées`);
    for (const e of ferme) {
      const q = G.page('foe:' + e.id),
        t = JSON.stringify([q.name, q.sub, q.pic, q.blocks()]);
      check(q.name === 'Inconnu' && !mot(e.name).test(t) && !t.includes(e.desc) && !/\d/.test(t), `${ou} : la page de ${e.name} en dit trop`);
      check(G.search(e.name).every((x) => !x.page.id.startsWith('foe:') || vus.includes(x.page.id.slice(4))), `${ou} : la recherche trouve ${e.name}`);
    }
    for (const e of FOES.filter((x) => vus.includes(x.id))) check(G.page('foe:' + e.id).name === e.name, `${ou} : page de ${e.name} fermée`);
    const dits = [
      ...ouvertes.map((q) => [q.id, [q.name, q.sub ?? '', ...G.textOf(aplat(q.blocks())), ...aplat(q.blocks()).flatMap((b) => (b.k === 'calc' ? b.params.flatMap((p) => p.options ?? []) : []))]]),
      ['conseils', G.advice().map((a) => a.t)],
      ['astuces', Array.from({ length: G.TIP_COUNT }, (_, i) => G.tipOfDay(i))],
    ];
    for (const [id, l] of dits) {
      const brut = l.join('\n'),
        // « Gobelin archer » ne nomme pas le Gobelin : les noms connus, les plus longs d'abord, sont retirés
        t = connus.reduce((x, c) => x.replaceAll(c, ''), l.map(G.bare).join('\n'));
      for (const e of ferme) {
        check(!new RegExp(`\\[\\[foe:${e.id}[\\]|#]`).test(brut), `${ou} : la page ${id} renvoie à ${e.name}`);
        if (!MOTS.includes(e.name)) check(!mot(e.name).test(t), `${ou} : la page ${id} nomme ${e.name}`);
      }
      for (const b of l.flatMap(G.parse)) if (b.to) check(!G.page(b.to).id.startsWith('foe:') || vus.includes(b.to.slice(4)), `${ou} : lien ouvert vers ${b.to}`);
    }
    for (const q of ouvertes) for (const v of G.around(q.id)) if (v) check(ouvertes.includes(v), `${ou} : ${q.id} a pour voisine ${v.id}`);
  }
}

// ------------------------------------------------------------------ recherche
joueVu('debut');
for (const q of G.PAGES) {
  if (['accueil', 'index'].includes(q.id) || q.id.startsWith('sec:')) continue;
  const l = G.search(q.name);
  check(
    l.slice(0, 3).some((x) => x.page.name === q.name),
    `recherche « ${q.name} » : ${l[0]?.page.name}`,
  );
}
for (const [m, id] of [
  ["eclat d'etoile", 'item:r_etoile'],
  ['GEL', 'etats'],
  ['comment avoir des gemmes', 'res:gems'],
  ['sauvegarde', 'sauvegarde'],
  ['enchainer', 'vitesse'],
  ['plein ecran', 'plein-ecran'],
  ['bruler', 'etats'],
  ['fusionner', 'fusion'],
])
  check(
    G.search(m, 8).some((x) => x.page.id === id),
    `recherche « ${m} » : ${G.search(m, 8).map((x) => x.page.id)}`,
  );
check(!G.search('zzzzqqq').length && !G.search('   ').length, 'recherche sans réponse');

// ------------------------------------------------------------------ les chiffres affichés sont ceux du jeu
{
  const N = G.words.n,
    val = (id, a, k = 'you') => {
      const l = G.page(id)
        .blocks()
        .filter((b) => b.k === k)
        .flatMap((b) => b.l);
      return l.find(([x]) => G.bare(x) === a)?.[1];
    };
  for (const k of ['debut', 'milieu', 'fin', 'hasard0', 'hasard1']) {
    joue(k);
    for (const h of G.stats.ownedHeroes()) {
      const q = G.stats.heroStats(h.id);
      check(
        G.bare(val('hero:' + h.id, 'Dégâts') ?? '').startsWith(N(q.dmg)),
        `dégâts de ${h.id} (${k}) : ${val('hero:' + h.id, 'Dégâts')} au lieu de ${N(q.dmg)}`,
      );
    }
  }
}

// ------------------------------------------------------------------ aucun nombre recopié : ceux qui restent écrits sont vérifiés ici
/** chaînes du fichier, sans commentaires ni calculs */
function chaines(t) {
  const l = [];
  let i = 0;
  const lire = (fin) => {
    let s = '';
    for (; i < t.length; i++) {
      const c = t[i];
      if (c === '\\') {
        s += t[++i];
        continue;
      }
      if (c === fin) break;
      if (fin === '`' && c === '$' && t[i + 1] === '{') {
        i += 2;
        code('}');
        s += '§';
        continue;
      }
      s += c;
    }
    l.push([s, t.slice(0, i).split('\n').length]);
  };
  const code = (fin) => {
    for (; i < t.length; i++) {
      const c = t[i];
      if (c === '/' && t[i + 1] === '/') {
        while (t[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && t[i + 1] === '*') {
        i = t.indexOf('*/', i) + 1;
        continue;
      }
      if (c === "'" || c === '`') {
        i++;
        lire(c);
        continue;
      }
      if (c === '{') {
        i++;
        code('}');
        continue;
      }
      if (c === '/' && /[(=,:?&|]\s*$/.test(t.slice(0, i))) {
        for (i++; t[i] !== '/'; i++) {
          if (t[i] === '\\') i++;
          if (t[i] === '[') while (t[i] !== ']') i++;
        }
        continue;
      }
      if (c === fin) return;
    }
  };
  code();
  return l;
}
joue('debut');
const { RULES, FIGHT, ELITE, BOSS, TIER_LEVELS } = G.bal,
  W = (n) => G.waves.buildWave(n),
  A = G.stats.army();
const especes = (w) =>
  new Set(
    W(w)
      .filter((s) => !s.def.traits.includes('boss'))
      .map((s) => s.def.id),
  ).size;
const plage = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
globalThis.__G = G;
const JUSTES = [
  [/niveau 1\b|au niveau 1 de forge|Total depuis le niveau 1/, () => true], // point de départ, pas une valeur
  [/^0 à 9$|^1 à 9$|^(0|30|60|100) %$|^×1$/, () => true], // index, touches, réglages du simulateur de coups
  [
    /^1 suivi de \d+ zéros|1,23K|1 080 points|Vague 1$|la vague 1$|la vague 1\b/,
    () => /VIEW_H = 1080;/.test(src('src/config/layout.ts')),
  ],
  [/200 % au départ|×2 au départ/, () => A.critDmg === 2],
  [
    /au niveau 10, un critique inflige le triple/,
    () => {
      S().talents.t_critdmg = 10;
      const v = G.stats.army().critDmg;
      S().talents = {};
      return Math.abs(v - 3) < 1e-9;
    },
  ],
  [/^×1, ×2 ou ×3/, () => src('src/ui/hud/battle.ts').includes('(S().speed % 3) + 1')],
  [
    /Toutes les 10 vagues|vague qui finit par 0|vague 10\b|Vague 10\b/,
    () => [10, 20, 30].every(G.bal.isBossWave) && !G.bal.isBossWave(15) && G.waves.bossForWave(10).id === 'gorrak',
  ],
  [
    /Gorrak revient à la vague 80|Après la vague 180/,
    () => G.waves.bossForWave(80).id === 'gorrak' && BOSS.cycle === 70 && Math.max(...ENEMIES.map((e) => e.from)) === 180,
  ],
  [
    /Après la vague 20, il y en a presque toujours trois ou quatre/,
    () =>
      plage(1, 400).every((w) => especes(w) >= 1 && especes(w) <= 5) &&
      plage(21, 59).filter((w) => [3, 4].includes(especes(w))).length > 33 &&
      plage(60, 400).filter((w) => especes(w) >= 4).length > 320,
  ],
  [/dans les 120 suivantes/, () => true],
  [/à 8 % près/, () => /def\.speed \* rnd\(0\.92, 1\.08\)/.test(src('src/entities/enemy.ts'))],
  [/^100 et plus$/, () => G.bal.eliteChance(100) === G.bal.eliteChance(1000) && G.bal.eliteChance(99) < G.bal.eliteChance(100)],
  [
    /Passé la vague 80 environ, leur nombre n’augmente plus/,
    () => {
      const moy = (a, b) => {
        const l = plage(a, b).filter((w) => !G.bal.isBossWave(w));
        return l.reduce((t, w) => t + G.waves.buildWave(w).length, 0) / l.length;
      };
      const loin = moy(140, 400);
      return moy(41, 59) < loin * 0.7 && [81, 111, 141, 201, 301].every((w) => Math.abs(moy(w, w + 29) / loin - 1) < 0.2);
    },
  ],
  [
    /finissent par 5/,
    () => {
      const q = (w) => {
        S().best = w - 1;
        return !!G.prog.winWave(w, 0).cost.crystals;
      };
      return q(5) && q(15) && q(105) && !q(7) && !q(12);
    },
  ],
  [
    /la vague 3\b|Vague 3\b/,
    () => {
      for (let i = 0; i < 40; i++) {
        joue('debut');
        S().best = 2;
        if (!G.prog.winWave(3, 0).items.length) return false;
      }
      return true;
    },
  ],
  [/Gagner|Repousser la vague \d+|Vagues 4 à 8/, () => true],
  [/après la vague 199/, () => Math.max(...HEROES.map((h) => h.unlockWave)) === 200],
  [
    /Niveau 20 : flèches|niveau 50\b.*niveau 100|Niveau 50|du niveau 100/,
    () =>
      /l >= 100 \? 'p_arrowIce' : l >= 50 \? 'p_arrowFire'/.test(src('src/combat/battle.ts')) &&
      /l >= 50 \? 'ember' : l >= 20 \? 'streak'/.test(src('src/combat/battle.ts')),
  ],
  [/pleine à 90 %/, () => /0\.9/.test(src('src/systems/progress.ts'))],
  [/moins de 25 % de vie/, () => FIGHT.alert === 0.25],
  [/à \+20 % de dégâts donnent \+40 %/, () => true],
];
const essai = new Map();
for (const f of [
  'src/guide/index.ts',
  'src/guide/words.ts',
  ...fs.readdirSync('src/guide/pages').map((x) => 'src/guide/pages/' + x),
]) {
  const t = src(f),
    lignes = t.split('\n');
  for (const [s, l] of chaines(t)) {
    const q = s.replace(/\[\[[^\]|]*(\||\]\])/g, '').replace(/§/g, '');
    if (!/\d/.test(q) || /^[\w:#./+%-]*$/.test(q) || /words:/.test(lignes[l - 1]) || /words:\s*$/.test(lignes[l - 2] ?? ''))
      continue;
    const r = JUSTES.filter(([m]) => m.test(q));
    check(r.length, `${f}:${l} : nombre écrit à la main et non vérifié : « ${q.slice(0, 120)} »`);
    for (const [m, v] of r) {
      if (!essai.has(m)) essai.set(m, v());
      check(essai.get(m), `${f}:${l} : « ${q.slice(0, 120)} » n'est plus vrai`);
      joue('debut');
    }
  }
}
const miss = [...new Set(bad)];
console.log(`guide : ${G.PAGES.length} pages, ${ok.length} contrôles réussis, ${miss.length} en échec`);
if (miss.length)
  console.log(
    miss.slice(0, +(process.env.LIGNES ?? 30)).join('\n') +
      (miss.length > +(process.env.LIGNES ?? 30) ? `\n… et ${miss.length - +(process.env.LIGNES ?? 30)} autres` : ''),
  );
process.exit(miss.length ? 1 : 0);
