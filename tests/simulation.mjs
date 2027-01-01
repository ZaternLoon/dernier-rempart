// Simulation d'équilibrage : un joueur automatique enchaîne les vagues, dépense et progresse, sans rendu.
// node tests/simulation.mjs [secondes=50] [graine d'achat=0] [vague de départ=1]   (serveur Vite requis, URL=http://localhost:5199/)
import fs from 'fs';
import { createRequire } from 'module';
const req = createRequire(import.meta.url);
const { chromium } = (() => { try { return req('playwright'); } catch { return req('playwright-core'); } })();
const [, , secs = '50', bias = '0', from = '1'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = new Set();
if (process.env.DOUBLURE) await p.route('**/assets/units/*', (r) => { const f = new URL(r.request().url()).pathname.slice(1), q = 'public/' + f; if (fs.existsSync(q)) return r.continue(); return r.fulfill({ path: q.replace(/units\/\w+\./, 'units/' + process.env.DOUBLURE + '.') }); });
p.on('pageerror', (e) => errs.add(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' | ')));
await p.goto(process.env.URL ?? 'http://localhost:5199/');
await p.waitForFunction(() => window.jeu?.scene.isActive('Title'), null, { timeout: 90000 });
const log = await p.evaluate(async ({ secs, bias, from }) => {
  // même adresse que celle déjà chargée par la page (Vite y ajoute ?t=… après une modification) : sinon le module existerait en double
  const im = (f) => import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => new URL(n).pathname === '/src/' + f) ?? '/src/' + f);
  const [{ save }, eco, stats, prog, { bus }, { HEROES, HERO }, { UPGRADE, TALENTS }, { COLONIES }, { ACHIEVEMENTS }, { EQUIP }] = await Promise.all(['systems/save.ts', 'systems/economy.ts', 'systems/stats.ts', 'systems/progress.ts', 'core/events.ts', 'data/heroes.ts', 'data/upgrades.ts', 'data/colonies.ts', 'data/achievements.ts', 'data/equipment.ts'].map(im));
  const S = save.data, jeu = window.jeu, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  jeu.scene.stop('Title'); jeu.scene.start('Game'); await sleep(900);
  const g = jeu.scene.getScene('Game'); jeu.scene.stop('Ui'); await sleep(200); jeu.loop.sleep(); S.autoSkill = true; S.tuto = 99;
  if (from > 1) { S.best = from - 1; S.wave = from; }
  let t = performance.now(); const step = (ms) => { t += ms; g.sys.step(t, ms); };
  const W = { castle: 1, arrow: 1.15, rate: 0.8, archers: 1.2, multishot: 0.5, ballista: 0.9, cannon: 0.9, bombs: 0.4, heroDmg: 0.9, heroHp: 0.5, crit: 0.6, gold: 0.7, mana: 0.35, manaRegen: 0.5, regen: 0.4 };
  const spend = () => {
    for (const a of ACHIEVEMENTS) while (prog.claimAch(a));
    for (const c of COLONIES) { const l = S.colonies[c.id] ?? 0; if (S.best >= c.unlock && l < 50) { const k = c.cost(l); if (eco.canPay(k) && (k.gold ?? 0) < S.res.gold * 0.4) eco.buyColony(c.id); } }
    eco.collect();
    const av = HEROES.filter((h) => !S.heroes[h.id] && stats.heroAvailable(h)).sort((x, y) => y.unlockWave - x.unlockWave); for (const h of av) if (eco.canPay(h.cost) && (h.cost.gold ?? 0) < S.res.gold * 0.8 + 1) eco.recruit(h.id);
    let pts = stats.talentPointsTotal() - stats.talentPointsSpent(); for (const br of ['guerre', 'royaume', 'magie']) for (const q of TALENTS.filter((z) => z.branch === br)) { const sp = TALENTS.filter((z) => z.branch === br).reduce((n, z) => n + (S.talents[z.id] ?? 0), 0); while (pts > 0 && (S.talents[q.id] ?? 0) < q.max && sp >= q.need) { S.talents[q.id] = (S.talents[q.id] ?? 0) + 1; pts--; } }
    // équipe : les plus forts, à niveau égal
    const own = Object.keys(S.heroes), n = stats.slotCount(); for (const h of own) { let k = 0; while (S.heroes[h].lvl < S.best * 0.45 && k++ < 30 && eco.canPay({ gold: 50 }) && (S.res.gold > 400)) if (!eco.levelHero(h)) break; }
    const best = own.sort((x, y) => stats.heroStats(y).power - stats.heroStats(x).power).slice(0, n); for (let i = 0; i < n; i++) S.slots[i] = best[i] ?? null;
    for (const h of best) for (const sl of ['arme', 'armure', 'relique']) { const it = S.items.filter((q) => EQUIP[q.base].slot === sl && !eco.ownerOf(q.uid)).sort((x, y) => 'commun rare epique legendaire mythique'.split(' ').indexOf(y.rarity) - 'commun rare epique legendaire mythique'.split(' ').indexOf(x.rarity))[0]; if (it && !S.heroes[h].gear[sl]) eco.equip(h, it.uid); }
    while (S.res.gems >= 130 + (av.length ? 250 : 0)) eco.openChest(1);
    for (let i = 0; i < 20; i++) for (const h of best) { if (S.heroes[h].stars < 5 && S.heroes[h].lvl >= (S.heroes[h].stars + 1) * 10) eco.canPay({ stardust: 20, crystals: 40 }) && eco.starHero(h); if (S.res.crystals > 30) eco.levelSkill(h); }
    for (let i = 0; i < 400; i++) {
      const o = Object.keys(W).filter((id) => S.best + 1 >= (UPGRADE[id].unlock ?? 0) && (S.upgrades[id] ?? 0) < eco.upgradeMax(id)).map((id) => ({ c: UPGRADE[id].cost(S.upgrades[id] ?? 0).gold / (W[id] * (1 + bias * Math.sin(i + id.length))), f: () => eco.buyUpgrade(id), g: UPGRADE[id].cost(S.upgrades[id] ?? 0).gold }));
      for (const h of best) { const l = S.heroes[h].lvl; o.push({ c: 0, h, l }); }
      const hc = heroCost; for (const q of o) if (q.h) { const c = hc(q.l, HERO[q.h].rarity).gold; q.c = c / 1.1; q.g = c; q.f = () => eco.levelHero(q.h); }
      o.sort((x, y) => x.c - y.c); const q = o[0]; if (!q || q.g > S.res.gold || !q.f()) break;
    }
  };
  const { heroCost } = await im('config/balance.ts');
  const out = []; let end = null; bus.on('won', (w, gold) => { end = 'V'; prog.winWave(w, gold); }); bus.on('lost', (w, gold) => { end = 'D'; prog.loseWave(w); });
  const t0 = performance.now(); let play = 0;
  while (performance.now() - t0 < secs * 1000) {
    spend(); const w = S.wave, pow = stats.armyPower(), gold0 = S.stats.gold; for (let i = 0; i < 20; i++) step(33);
    g.launch(); let guard = 0; while (g.battle.phase !== 'fight' && guard++ < 1500) { await sleep(5); step(33); if (g.cameras.main.fadeEffect.isRunning) for (let i = 0; i < 12; i++) step(50); }
    if (g.battle.phase !== 'fight') { out.push({ w, r: 'BLOQUÉ ' + g.battle.phase }); break; }
    end = null; let n = 0; while (!end && n++ < 9000) step(40);
    const k = n * 0.04; play += k + 6; const hp = Math.round((g.battle.hp / g.battle.army.castleHp) * 100);
    out.push({ w, r: end ?? 'SANS FIN', s: Math.round(k), hp, pow, or: Math.round(S.stats.gold - gold0), cl: S.upgrades.castle, ar: S.upgrades.arrow, h: Object.keys(S.heroes).length, lv: Math.max(...Object.values(S.heroes).map((q) => q.lvl)), min: Math.round(play / 60), reste: g.battle.enemies.length });
    if (end === 'D') { for (let i = 0; i < 1; i++) eco.tickColonies(20); S.streak = (S.streak ?? 0) + 1; if (S.streak > 1) { S.wave = Math.max(1, S.best - 1); S.streak = 0; } } else S.streak = 0;
    g.camp(false); await sleep(0);
  }
  return out;
}, { secs: +secs, bias: +bias, from: +from });
for (const l of log) console.log(`v${String(l.w).padStart(3)} ${l.r} ${String(l.s).padStart(4)}s mur ${String(l.hp).padStart(3)}% puiss ${String(l.pow).padStart(8)} or+${String(l.or).padStart(7)} château ${l.cl} flèches ${l.ar} héros ${l.h} (max ${l.lv}) jeu ${l.min} min${l.reste ? ' restants ' + l.reste : ''}`);
if (errs.size) console.log('ERREURS\n' + [...errs].slice(0, 8).join('\n'));
await b.close();
fs.mkdirSync('tests/resultats', { recursive: true });
fs.writeFileSync(`tests/resultats/simulation-${bias}-${from}.json`, JSON.stringify(log));
