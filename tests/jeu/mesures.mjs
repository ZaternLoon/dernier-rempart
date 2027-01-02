// Relevé géométrique de l'interface, exécuté dans la page : lit les objets réellement affichés et mesure leurs pixels.
// Anomalies cherchées :
//   texte/texte    deux textes se recouvrent
//   texte/cadre    un texte touche ou dépasse la bordure du cadre qui le porte
//   texte/image    un texte recouvre une icône voisine
//   texte/bouton   un texte étranger passe sur un bouton
//   boutons        deux boutons se recouvrent
//   cadre/cadre    un bouton, une jauge ou une vignette touche la bordure de son cadre
//   proportions    une image est étirée
//   hors écran     un texte ou un bouton sort de l'écran
//   illisible      un texte fait moins de 9 px (arrondis) à l'écran
//   coupé          un texte ou un bouton dépasse sur le côté de la liste qui le porte
// `window.__entier` désigne une liste à mesurer sur toute sa longueur, comme si l'écran était assez haut (pages du guide).
// Puis chaque infobulle accessible est ouverte et mesurée à son tour (une même bulle au même endroit ne l'est qu'une fois).
export function relever() {
  const j = window.jeu, W = j.scale.width, H = j.scale.height, ecran = j.canvas.getBoundingClientRect().height / H;
  const cache = (window.__encre ??= new Map());
  /** zone réellement peinte d'un canvas ou d'un morceau d'image, en fraction de sa taille */
  const encre = (cle, src, x, y, w, h) => {
    if (cache.has(cle)) return cache.get(cle);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, x, y, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, f = -1;
    for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) if (d[(q * w + p) * 4 + 3] > 90) { if (p < a) a = p; if (p > e) e = p; if (q < b) b = q; if (q > f) f = q; }
    const r = e < 0 ? null : [a / w, b / h, (e + 1) / w, (f + 1) / h]; cache.set(cle, r); return r;
  };
  // épaisseur des bordures peintes : gauche, haut, droite, bas
  const BORD = { inset: [9, 9, 9, 10], plate: [11, 11, 11, 13], pill: [10, 8, 10, 10], parch: [18, 18, 18, 18], btn: [15, 14, 15, 15], tab: [13, 10, 13, 13], ribbon: [62, 21, 62, 36], slot: [12, 12, 12, 12], win: [57, 57, 57, 57] };
  const genre = (n) => n.split('_')[0];
  const L = [];
  L.nb = {};
  let ordre = 0;
  const rect = (o, m, f) => {
    const w = o.width, h = o.height, ox = (o.originX ?? 0.5) * w, oy = (o.originY ?? 0.5) * h, [a, b, c, d] = f ?? [0, 0, 1, 1];
    const xs = [], ys = [];
    for (const [x, y] of [[a, b], [c, b], [a, d], [c, d]]) { const p = m.transformPoint(x * w - ox, y * h - oy); xs.push(p.x); ys.push(p.y); }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const coupe = (r, z) => (z ? [Math.max(r[0], z[0]), Math.max(r[1], z[1]), Math.min(r[2], z[2]), Math.min(r[3], z[3])] : r);
  const visite = (o, al, clip, btn, anc) => {
    if (!o.visible || al * o.alpha < 0.05) return;
    const a = al * o.alpha, m = o.getWorldTransformMatrix(), t = o.type, k = ++ordre;
    if (o.input?.enabled && window.M?.tips.tipOf(o)) L.push({ k, g: 'aide', o, r: coupe(rect(o, m), clip), btn, anc });
    if (o.thumb && o.content) { // zone défilante
      const z = [m.tx, m.ty, m.tx + o.w * m.scaleX, o === window.__entier ? 1e6 : m.ty + o.h * m.scaleY];
      visite(o.content, a, z, btn, [...anc, k]); visite(o.thumb, a, clip, btn, [...anc, k]); return;
    }
    if (o.list) {
      L.nb[k] = o.list.length;
      const estBtn = !!(o.o && o.bg && o.costBox !== 0 && o.setColor);
      let b = btn;
      if (estBtn) { const r = [m.tx - (o.w / 2) * m.scaleX, m.ty - (o.h / 2) * m.scaleY, m.tx + (o.w / 2) * m.scaleX, m.ty + (o.h / 2) * m.scaleY]; b = { k, g: 'bouton', n: o.o.label || o.o.icon || 'bouton', r: coupe(r, clip), plein: r, rond: !!o.o.round, anc, clip }; L.push(b); }
      o.list.forEach((q) => visite(q, a, clip, b, [...anc, k])); return;
    }
    if (t === 'Text') {
      if (!o.text.trim()) return;
      const e = encre('t' + o.text + '|' + o.style.fontSize + o.style.color + o.style.strokeThickness + o.style.wordWrapWidth + o.style.fontFamily + o.style.align + o.style.lineSpacing, o.canvas, 0, 0, o.canvas.width, o.canvas.height);
      if (!e) return;
      const plein = rect(o, m, e), r = coupe(plein, clip);
      if (r[2] - r[0] < 2 || r[3] - r[1] < 2) return;
      L.push({ k, g: 'texte', n: o.text.replace(/\n/g, ' ⏎ '), r, plein, px: parseFloat(o.style.fontSize) * Math.abs(m.scaleY) * ecran, btn, anc, clip, serre: Math.min(o.scaleX, 1) });
    } else if (t === 'NineSlice') {
      const plein = rect(o, m), r = coupe(plein, clip);
      if (r[2] - r[0] < 2 || r[3] - r[1] < 2) return;
      const n = o.frame.name, b = BORD[genre(n)], s = [Math.abs(m.scaleX), Math.abs(m.scaleY)];
      // un ruban déborde de sa plaque : seul ce qui est posé sur la plaque lui appartient
      const zone = /^ribbon/.test(n) ? [plein[0] + 50, plein[1] + 8, plein[2] - 50, plein[3] - 24] : plein;
      L.push({ k, g: 'cadre', n, r, plein: zone, dedans: b && [plein[0] + b[0] * s[0], plein[1] + b[1] * s[1], plein[2] - b[2] * s[0], plein[3] - b[3] * s[1]], btn, anc, clip });
    } else if (t === 'Image') {
      const key = o.texture.key, n = o.frame.name === '__BASE' ? key : o.frame.name;
      if (/^(pt|bg|title|logo|map)/.test(key) || o.blendMode === 1) return;
      const f = o.frame, e = o.isCropped ? [o._crop.x / f.width, o._crop.y / f.height, (o._crop.x + o._crop.width) / f.width, (o._crop.y + o._crop.height) / f.height] : encre('i' + key + '/' + n, f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      if (!e) return;
      const plein = rect(o, m, e), r = coupe(plein, clip);
      if (r[2] - r[0] < 2 || r[3] - r[1] < 2) return;
      L.push({ k, g: 'image', key, n, r, plein, sx: Math.abs(m.scaleX), sy: Math.abs(m.scaleY), tourne: Math.abs(m.rotation) > 0.01, btn, anc, clip });
      // vignettes : ce qu'elles portent reste à l'intérieur de leur bordure
      if (/^slot_/.test(n)) { const z = rect(o, m, [0.09, 0.09, 0.91, 0.885]); L.push({ k, g: 'cadre', n: 'vignette', porteur: anc.at(-1), r: coupe(z, clip), plein: rect(o, m), dedans: z, btn, anc, clip }); }
      // cartes de héros : le nom et le niveau se tiennent dans le bandeau sombre du bas
      if (/^card_/.test(n)) { const z = rect(o, m, [27 / 260, 256 / 340, 233 / 260, 315 / 340]); L.push({ k, g: 'cadre', n: 'bandeau de carte', r: coupe(z, clip), plein: [z[0], z[1] - 8, z[2], z[3] + 30], dedans: z, btn, anc, clip }); }
    } else if (t === 'Rectangle' && o.width >= W - 2 && a > 0.1) L.push({ k, g: 'voile', anc });
  };
  const sc = j.scene.getScenes(true).concat(j.scene.getScenes(false).filter((s) => s.sys.isVisible() && s.sys.isPaused())).filter((s) => ['Title', 'Ui', 'Load'].includes(s.scene.key));
  for (const s of sc) { s.children.depthSort(); for (const o of s.children.list) visite(o, 1, null, null, []); }
  // ce qui se trouve sous le dernier voile est volontairement masqué
  const v = L.findLast((q) => q.g === 'voile')?.k ?? 0;
  let bulle = '';
  const out = [], dit = (type, a, b, v, r) => out.push({ type: bulle + type, a, b, v: Math.round(v * 10) / 10, r: r.map(Math.round) });
  const croise = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])];
  const dans = (x, y, r) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
  const juger = (T) => {
  // une vignette porte volontairement son niveau, un sort son coût : même conteneur, avec un cadre « slot »
  const porte = new Set(T.filter((q) => q.g === 'image' && /^slot_/.test(q.n)).map((q) => q.anc.at(-1)));
  const voisine = (a, q) => a.n !== '?' && (/^(icons|faces|skills)$/.test(q.key) || /^(round|check|pin|dot|knob)/.test(q.n)) && !(porte.has(a.anc.at(-1)) && a.anc.at(-1) === q.anc.at(-1) && L.nb[a.anc.at(-1)] <= 12);
  // sur une ligne à demi défilée, seule la partie visible compte face au cadre qui entoure la liste
  const vu = (a, f) => (a.clip && f.clip !== a.clip ? a.r : a.plein);
  const sort = (a, f) => { const r = vu(a, f); if (a.clip?.[3] === 1e6 && f.clip !== a.clip) return Math.max(f.dedans[0] - r[0], r[2] - f.dedans[2]); return Math.max(f.dedans[0] - r[0], f.dedans[1] - r[1], r[2] - f.dedans[2], r[3] - f.dedans[3]); };
  const textes = T.filter((q) => q.g === 'texte'), cadres = T.filter((q) => q.g === 'cadre'), boutons = T.filter((q) => q.g === 'bouton'), images = T.filter((q) => q.g === 'image');
  textes.forEach((a, i) => {
    for (const b of textes.slice(i + 1)) { const [x, y] = croise(a.r, b.r); if (x > 2 && y > 2) dit('texte/texte', a.n, b.n, Math.min(x, y), a.r); }
    const cx = (a.plein[0] + a.plein[2]) / 2, cy = (a.plein[1] + a.plein[3]) / 2;
    const f = cadres.filter((c) => c.dedans && c.k < a.k && (!c.porteur || c.porteur === a.anc.at(-1)) && dans(cx, cy, c.plein)).at(-1);
    // le « ? » d'un bouton rond se juge dans son disque, même quand le bouton est posé sur la bordure d'une fenêtre
    const disque = a.btn && images.find((q) => q.btn === a.btn && /^round/.test(q.n) && dans(cx, cy, q.plein));
    if (disque) { const d = sort(a, { ...disque, dedans: disque.plein }); if (d > -4) dit('texte/cadre', a.n, disque.n, d, a.plein); }
    else if (f) { const d = sort(a, f); if (d > 1) dit('texte/cadre', a.n, f.n, d, a.plein); }
    for (const q of images) { if (!voisine(a, q)) continue; const [x, y] = croise(a.r, q.r); if (x > 3 && y > 3) dit('texte/image', a.n, q.key + '/' + q.n, Math.min(x, y), a.r); }
    for (const b of boutons) if (a.btn !== b) { const [x, y] = croise(a.r, b.r); if (x > 2 && y > 2) dit('texte/bouton', a.n, b.n, Math.min(x, y), a.r); }
    if (!a.clip && (a.r[0] < 2 || a.r[1] < 2 || a.r[2] > W - 2 || a.r[3] > H - 2)) dit('hors écran', a.n, '', Math.max(-a.r[0], -a.r[1], a.r[2] - W, a.r[3] - H), a.r);
    if (a.clip && (a.plein[0] < a.clip[0] - 2 || a.plein[2] > a.clip[2] + 2)) dit('coupé', a.n, '', Math.max(a.clip[0] - a.plein[0], a.plein[2] - a.clip[2]), a.r);
    if (a.px < 8.6) dit('illisible', a.n, '', a.px, a.r);
    if (a.serre < 0.72) dit('écrasé', a.n, '', a.serre * 100, a.r);
  });
  boutons.forEach((a, i) => {
    for (const b of boutons.slice(i + 1)) { const [x, y] = croise(a.r, b.r); if (x > 1 && y > 1) dit('boutons', a.n, b.n, Math.min(x, y), a.r); }
    if (a.r[0] < 0 || a.r[1] < 0 || a.r[2] > W || (a.r[3] > H && a.clip?.[3] !== 1e6)) dit('hors écran', a.n, 'bouton', 0, a.r);
    if (a.clip && (a.plein[0] < a.clip[0] - 2 || a.plein[2] > a.clip[2] + 2)) dit('coupé', a.n, 'bouton', 0, a.r);
  });
  const petits = [...boutons.filter((b) => !b.rond), ...cadres.filter((c) => !c.btn && /^(inset|plate|bar_back|slot|parch)/.test(c.n)), ...images.filter((q) => !q.btn && /^(slot_|check_|round_)/.test(q.n))];
  for (const a of petits) {
    const cx = (a.plein[0] + a.plein[2]) / 2, cy = (a.plein[1] + a.plein[3]) / 2, aire = (a.plein[2] - a.plein[0]) * (a.plein[3] - a.plein[1]);
    const f = cadres.filter((c) => c.k < a.k && c.dedans && !c.btn && /^(inset|plate|parch|win)/.test(c.n) && dans(cx, cy, c.plein) && (c.plein[2] - c.plein[0]) * (c.plein[3] - c.plein[1]) > aire * 1.15).at(-1);
    if (f) { const d = sort(a, f); if (d > 0) dit('cadre/cadre', (a.g === 'bouton' ? 'bouton ' : '') + a.n, f.n, d, a.plein); }
  }
  // deux éléments indépendants posés l'un sur l'autre (médaillon sous une icône voisine…)
  const medailles = [...images.filter((q) => /^(round_|slot_|check_)/.test(q.n) && !q.btn), ...boutons], voisins = [...images.filter((q) => q.key === 'icons'), ...cadres.filter((c) => c.n === 'pill')];
  for (const a of medailles) for (const q of voisins) {
    if (q.btn === a || q.anc.at(-1) === a.anc.at(-1) || a.anc.includes(q.anc.at(-1)) || q.anc.includes(a.anc.at(-1))) continue;
    const [x, y] = croise(a.r, q.r); if (x > 3 && y > 3) dit('image/image', a.n, q.n, Math.min(x, y), a.r);
  }
  for (const q of images) if (!q.tourne && !/^hp_(green|red|blue)$/.test(q.n) && Math.abs(q.sx / q.sy - 1) > 0.02) dit('proportions', q.key + '/' + q.n, '', (q.sx / q.sy - 1) * 100, q.r);
  };
  const visibles = L.filter((q) => q.k > v && q.g !== 'aide'), aides = L.filter((q) => q.k > v && q.g === 'aide' && q.r[2] - q.r[0] > 8 && q.r[3] - q.r[1] > 8);
  juger(visibles);
  // infobulles : la bulle tient à l'écran, ses textes aussi, et l'élément touché reste visible
  const u = j.scene.getScene('Ui'), vues = (window.__bulles ??= new Set()); let n = 0; bulle = 'bulle ';
  for (const q of aides) {
    const x = (q.r[0] + q.r[2]) / 2, y = (q.r[1] + q.r[3]) / 2; if (x < 0 || y < 0 || x > W || y > H) continue;
    const cle = W + '|' + q.r.map((z) => Math.round(z / 8)) + JSON.stringify(window.M.tips.tipOf(q.o).f()); if (vues.has(cle)) continue; vues.add(cle); n++;
    u.bubble.describe(q.o, x, y); const c = u.bubble.box.setAlpha(1), d = L.length, f = c.list[0].type === 'NineSlice' ? c.list[0] : c.list.find((z) => z.type === 'NineSlice'); visite(c, 1, null, null, []);
    const r = rect(f, f.getWorldTransformMatrix()), nom = window.M.tips.tipOf(q.o).f().name;
    if (r[0] < 0 || r[1] < 0 || r[2] > W || r[3] > H) dit('hors écran', nom, '', Math.max(-r[0], -r[1], r[2] - W, r[3] - H), r);
    if (dans(x, y, r)) dit('cache son élément', nom, '', 0, r);
    for (const z of L.slice(d)) if (z.g === 'texte' && /undefined|NaN|\[object/.test(z.n)) dit('texte faux', nom, z.n, 0, z.r);
    juger(L.splice(d)); u.bubble.hide();
  }
  return { out, n: visibles.length, bulles: n, W };
}
