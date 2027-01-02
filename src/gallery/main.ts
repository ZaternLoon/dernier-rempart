import './gallery.css';
import { HEROES, CLASS_INFO, RARITY } from '../data/heroes';
import { BOSSES, ENEMIES } from '../data/enemies';
import { ENVS } from '../data/environments';
import { COLONIES } from '../data/colonies';
import { FX } from '../core/assets';
import { SHEETS } from '../core/sheets';
import { SFX } from '../audio/audio';

interface Frame {
  frame: { x: number; y: number; w: number; h: number };
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}
interface Atlas {
  frames: Record<string, Frame>;
  meta: {
    size: { w: number; h: number };
    anchor?: { x: number; y: number };
    anims?: Record<string, { frames: number; loop: boolean; fps: number }>;
    fps?: number;
    count?: number;
  };
}

const A = './assets/';
const ANIM: Record<string, string> = {
  idle: 'Attente',
  walk: 'Marche',
  attack: 'Attaque',
  special: 'Spéciale',
  hit: 'Touché',
  death: 'Mort',
  victory: 'Victoire',
};
const main = document.getElementById('main')!;
const nav = document.getElementById('nav')!;
const marks = document.getElementById('reperes') as HTMLInputElement;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', html = '') => {
  const e = document.createElement(t);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
const image = (src: string) =>
  new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ko(new Error(src));
    i.src = src;
  });

function section(id: string, name: string, min = '') {
  const s = el('section'),
    g = el('div', 'grille');
  s.id = id;
  s.append(el('h2', '', name), g);
  if (min) g.style.setProperty('--min', min);
  main.append(s);
  const a = el('a', '', name);
  a.href = '#' + id;
  nav.append(a);
  return g;
}
const figure = (g: HTMLElement, name: string, note: string, ...kids: HTMLElement[]) => {
  const f = el('figure');
  f.append(...kids, el('figcaption', '', `<span>${name}</span><small>${note}</small>`));
  g.append(f);
  return f;
};

/** N'anime que les vignettes visibles à l'écran. */
const live = new Map<Element, (t: number) => void>();
const seen = new Set<Element>();
const eye = new IntersectionObserver((l) => l.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))), {
  rootMargin: '200px',
});
const loop = (t: number) => {
  seen.forEach((e) => live.get(e)?.(t));
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

async function sprite(g: HTMLElement, path: string, name: string, note: string, prefix = '') {
  const c = el('canvas', 'fond'),
    f = figure(g, name, note, c);
  const [im, at] = await Promise.all([
    image(`${A}${path}.webp`),
    (SHEETS[path] as Atlas | undefined) ?? fetch(`${A}${path}.json`).then((r) => r.json() as Promise<Atlas>),
  ]);
  const keys = Object.keys(at.frames),
    first = at.frames[keys[0]];
  const anims = at.meta.anims ?? { [prefix]: { frames: at.meta.count ?? keys.length, loop: true, fps: at.meta.fps ?? 15 } };
  c.width = first.sourceSize.w;
  c.height = first.sourceSize.h;
  const x = c.getContext('2d')!;
  let cur = Object.keys(anims)[0],
    t0 = performance.now();
  live.set(c, (t) => {
    const a = anims[cur],
      hold = a.loop ? 0 : 6,
      i = Math.min(a.frames - 1, Math.floor(((t - t0) / 1000) * a.fps) % (a.frames + hold)),
      fr = at.frames[`${cur}_${i}`] ?? at.frames[keys[i]];
    x.clearRect(0, 0, c.width, c.height);
    if (marks.checked && at.meta.anchor) {
      const ax = at.meta.anchor.x * c.width,
        ay = at.meta.anchor.y * c.height;
      x.strokeStyle = '#ffe14a';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(0, ay);
      x.lineTo(c.width, ay);
      x.moveTo(ax, 0);
      x.lineTo(ax, c.height);
      x.stroke();
      x.strokeStyle = '#ff6a5a';
      x.strokeRect(fr.spriteSourceSize.x, fr.spriteSourceSize.y, fr.frame.w, fr.frame.h);
    }
    x.drawImage(
      im,
      fr.frame.x,
      fr.frame.y,
      fr.frame.w,
      fr.frame.h,
      fr.spriteSourceSize.x,
      fr.spriteSourceSize.y,
      fr.frame.w,
      fr.frame.h,
    );
  });
  eye.observe(c);
  if (Object.keys(anims).length > 1) {
    const b = el('div', 'choix');
    for (const k of Object.keys(anims)) {
      const q = el('button', '', ANIM[k] ?? k);
      q.setAttribute('aria-pressed', String(k === cur));
      q.onclick = () => {
        cur = k;
        t0 = performance.now();
        b.querySelectorAll('button').forEach((z) => z.setAttribute('aria-pressed', String(z === q)));
      };
      b.append(q);
    }
    f.append(b);
  }
}
function still(g: HTMLElement, src: string, name: string, note = '', back = false) {
  const i = el('img', back ? 'fond' : '');
  i.loading = 'lazy';
  i.src = A + src;
  i.alt = name;
  figure(g, name, note, i);
}
async function pieces(g: HTMLElement, path: string) {
  g.classList.add('pieces');
  const [im, at] = await Promise.all([
    image(`${A}${path}.webp`),
    fetch(`${A}${path}.json`).then((r) => r.json() as Promise<Atlas>),
  ]);
  for (const [k, f] of Object.entries(at.frames)) {
    const c = el('canvas'),
      s = Math.max(f.frame.w, f.frame.h);
    c.width = c.height = Math.max(84, Math.min(168, s));
    const z = Math.min(1, c.width / s);
    c.getContext('2d')!.drawImage(
      im,
      f.frame.x,
      f.frame.y,
      f.frame.w,
      f.frame.h,
      (c.width - f.frame.w * z) / 2,
      (c.height - f.frame.h * z) / 2,
      f.frame.w * z,
      f.frame.h * z,
    );
    figure(g, k, '', c);
  }
}

const warn = (e: unknown) => console.warn('asset manquant', e);
let g = section('illustrations', 'Illustrations des héros', '200px');
for (const h of HEROES)
  still(g, `portraits/${h.id}.webp`, h.name, `${CLASS_INFO[h.cls].name}, ${RARITY[h.rarity].name.toLowerCase()}`, true);
g = section('heros', 'Sprites de combat des héros');
for (const h of HEROES) sprite(g, 'units/' + h.id, h.name, h.title).catch(warn);
g = section('garnison', 'Archers de la garnison');
['Archer', 'Arbalétrier', 'Garde royal'].forEach((n, i) => sprite(g, `units/guard${i + 1}`, n, `rang ${i + 1}`).catch(warn));
g = section('ennemis', 'Ennemis');
for (const e of ENEMIES) sprite(g, 'units/' + e.id, e.name, `dès la vague ${e.from}`).catch(warn);
g = section('boss', 'Boss', '340px');
for (const e of BOSSES) sprite(g, 'units/' + e.id, e.name, e.title).catch(warn);
g = section('chateau', 'Château', '240px');
for (let t = 0; t < 6; t++) {
  still(g, `castle/castle${t}.webp`, `Palier ${t + 1}`, 'intact', true);
  still(g, `castle/castle${t}d.webp`, `Palier ${t + 1}`, 'endommagé', true);
}
g = section('decors', 'Décors', '420px');
for (const e of ENVS) {
  still(g, `bg/${e.id}.webp`, e.name, 'arrière-plan');
  still(g, `bg/ground_${e.id}.webp`, e.name, 'terrain', true);
}
still(g, 'bg/map.webp', 'Carte des colonies');
still(g, 'bg/title.webp', 'Écran-titre');
for (const e of ENVS) pieces(section('objets-' + e.id, 'Éléments : ' + e.name), 'bg/props_' + e.id).catch(warn);
g = section('colonies', 'Bâtiments des colonies');
for (const c of COLONIES) still(g, `build/${c.image}.webp`, c.name, c.desc, true);
g = section('effets', 'Effets visuels', '200px');
for (const f of FX) sprite(g, 'fx/' + f, f, 'effet', f).catch(warn);
pieces(section('particules', 'Particules'), 'fx/particles').catch(warn);
pieces(section('competences', 'Icônes de compétences'), 'ui/skills').catch(warn);
pieces(section('visages', 'Visages'), 'ui/faces').catch(warn);
pieces(section('icones', 'Objets, ressources et équipements'), 'ui/icons').catch(warn);
pieces(section('interface', 'Éléments d’interface'), 'ui/ui').catch(warn);
g = section('musique', 'Musiques', '320px');
for (const [k, n] of [
  ['theme', 'Le Dernier Rempart'],
  ['battle1', 'Marche des bannières'],
  ['battle2', 'Sables et braises'],
  ['battle3', 'Nuit sans lune'],
  ['boss', 'Le Colosse'],
]) {
  const a = el('audio');
  a.controls = true;
  a.preload = 'none';
  a.src = `${A}audio/music/${k}.mp3`;
  figure(g, n, k, a);
}
g = section('sons', 'Effets sonores', '220px');
for (const k of SFX) {
  const a = el('audio');
  a.controls = true;
  a.preload = 'none';
  a.src = `${A}audio/sfx/${k}.mp3`;
  figure(g, k, '', a);
}
