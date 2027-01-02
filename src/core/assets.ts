import Phaser from 'phaser';
import { HEROES } from '../data/heroes';
import { ENVS } from '../data/environments';
import { COLONIES } from '../data/colonies';
import { SHEETS } from './sheets';

/** Chemins et chargement des ressources. Les personnages sont chargés à la demande (voir `need`). */
export const A = 'assets/';
export const FX = [
  'wave',
  'vortex',
  'brambles',
  'explosion',
  'arcane',
  'shadowburst',
  'ice',
  'lightning',
  'chain',
  'holy',
  'heal',
  'buff',
  'poison',
  'slash',
  'slash_red',
  'hit',
  'hit_ice',
  'hit_magic',
  'smoke',
  'flame',
  'flame_blue',
  'flame_green',
  'fireball',
  'meteor',
  'orb_arcane',
  'orb_holy',
  'orb_soul',
  'orb_spirit',
  'orb_spark',
  'breath',
  'shock',
  'cracks',
  'tornado',
  'circle',
  'web',
  'dome',
  'flag0',
  'flag1',
  'flag2',
  'flag3',
  'flag4',
  'flag5',
];

let asked: string[] | undefined;
/** Exécute `add` et renvoie les clés de toutes les images qu'il demande, déjà présentes ou non. */
export function ask(add: () => void): string[] {
  const keys = (asked = [] as string[]);
  add();
  asked = undefined;
  return keys;
}
export const absent = (s: Phaser.Scene, keys: string[]) => keys.filter((k) => !s.textures.exists(k));
const atlas = (s: Phaser.Scene, key: string, path: string) => {
  asked?.push(key);
  if (!s.textures.exists(key)) s.load.atlas(key, `${A}${path}.webp`, SHEETS[path] ?? `${A}${path}.json`);
};
const image = (s: Phaser.Scene, key: string, path: string) => {
  asked?.push(key);
  if (!s.textures.exists(key)) s.load.image(key, `${A}${path}.webp`);
};

export const loadUnit = (s: Phaser.Scene, id: string) => atlas(s, 'u:' + id, 'units/' + id);
export function loadEnv(s: Phaser.Scene, env: string) {
  image(s, 'bg:' + env, `bg/${env}`);
  image(s, 'ground:' + env, `bg/ground_${env}`);
  atlas(s, 'props:' + env, `bg/props_${env}`);
}
export function loadCastle(s: Phaser.Scene, t: number) {
  image(s, 'castle' + t, `castle/castle${t}`);
  image(s, `castle${t}f`, `castle/castle${t}f`);
  image(s, `castle${t}d`, `castle/castle${t}d`);
  image(s, `castle${t}df`, `castle/castle${t}df`);
}

/** Atlas complétés par une mise à jour : la suite vit dans un second fichier, le premier reste tel qu'il est. */
const SEQUELS = ['icons', 'skills', 'faces'];
/** Range les images des seconds fichiers avec les premières : le reste du jeu ne connaît qu'une clé par atlas. */
export function joinAtlases(s: Phaser.Scene) {
  for (const k of SEQUELS) {
    const t = s.textures.get(k),
      more = s.textures.get(k + '2');
    if (t.source.length > 1) continue;
    const i = t.source.push(more.source[0]) - 1;
    for (const n of more.getFrameNames()) {
      const q = more.get(n),
        f = t.add(n, i, q.cutX, q.cutY, q.cutWidth, q.cutHeight);
      if (q.trimmed) f?.setTrim(q.realWidth, q.realHeight, q.x, q.y, q.cutWidth, q.cutHeight);
    }
  }
}

export function loadCore(s: Phaser.Scene) {
  atlas(s, 'ui', 'ui/ui');
  for (const k of SEQUELS)
    for (const n of ['', '2']) atlas(s, k + n, `ui/${k}${n}`);
  atlas(s, 'pt', 'fx/particles');
  atlas(s, 'clouds', 'bg/clouds');
  for (const t of ['velvet', 'wood']) image(s, 'tex_' + t, 'ui/tex_' + t);
  if (!s.cache.json.exists('castle')) s.load.json('castle', A + 'castle/castle.json');
  if (!s.cache.bitmapFont.exists('num')) s.load.bitmapFont('num', A + 'ui/num.png', A + 'ui/num.fnt');
}
/** Effets de combat : un tiers du premier téléchargement. Ils arrivent pendant l'écran-titre, qui n'en montre aucun (voir « Sys »). */
export const loadFx = (s: Phaser.Scene) => FX.forEach((f) => atlas(s, 'fx:' + f, 'fx/' + f));
/** Part des effets déjà reçus, de 0 à 1. */
export const fxReady = (s: Phaser.Scene) => 1 - absent(s, FX.map((f) => 'fx:' + f)).length / FX.length;

/**
 * Rend à la carte graphique ce qui n'est plus affiché : anciens territoires, anciens paliers du château, personnages absents
 * du prochain combat. À n'appeler qu'une fois les anciens ennemis retirés ; tout se recharge à la demande.
 */
export function release(s: Phaser.Scene, envs: string[], tiers: number[], units: Set<string>, maxUnits = 16) {
  const T = s.textures;
  for (const k of T.getTextureKeys()) {
    const [kind, id] = k.split(':');
    const oldEnv = (kind === 'bg' || kind === 'ground' || kind === 'props') && !envs.includes(id);
    const oldCastle = /^castle\d/.test(k) && !tiers.some((t) => k.startsWith('castle' + t));
    if (oldEnv || oldCastle) T.remove(k);
  }
  const idle = T.getTextureKeys().filter((k) => k.startsWith('u:') && !units.has(k.slice(2)));
  for (const k of idle.slice(0, Math.max(0, idle.length + units.size - maxUnits))) freeUnit(s, k.slice(2));
}
/**
 * Rend les illustrations des menus (portraits, fonds de cartes, carte des colonies) : 90 Mo sur la carte graphique, que le combat
 * n'utilise pas. Elles reviennent à l'ouverture suivante du menu, en une à trois secondes : réservé aux appareils modestes.
 */
export function releasePictures(s: Phaser.Scene, keep: string[]) {
  const shown = new Set<string>();
  const look = (o: any) => {
    if (o.texture) shown.add(o.texture.key);
    o.list?.forEach(look);
  };
  s.scene.manager.getScenes(false).forEach((q) => q.children.list.forEach(look));
  for (const k of s.textures.getTextureKeys())
    if ((/^(p|card|b|th):/.test(k) || k === 'map') && !shown.has(k) && !keep.includes(k.slice(2))) s.textures.remove(k);
}
/** Rend la mémoire d'un personnage que plus rien n'affiche. */
export function freeUnit(s: Phaser.Scene, id: string) {
  if (!s.textures.exists('u:' + id)) return;
  for (const a of Object.keys(unitMeta(s, id).anims)) s.anims.remove(`${id}:${a}`);
  s.textures.remove('u:' + id);
}

/**
 * Charge des ressources pendant le jeu puis appelle `cb` ; sans attente si tout est déjà là.
 * Si un fichier manque malgré les nouvelles tentatives de Phaser (réseau coupé), `fail` est appelé à la place de `cb`.
 */
export function need(s: Phaser.Scene, add: () => void, cb: () => void, fail: () => void) {
  const keys = ask(add);
  const end = () => (absent(s, keys).length ? fail() : cb());
  if (s.load.list.size === 0 && !s.load.isLoading()) {
    end();
    return;
  }
  s.load.once(Phaser.Loader.Events.COMPLETE, end);
  if (!s.load.isLoading()) s.load.start();
}

export interface UnitMeta {
  anchor: { x: number; y: number };
  ppu: number;
  bodyHeight: number;
  anims: Record<string, { frames: number; loop: boolean; fps: number }>;
}
export const unitMeta = (s: Phaser.Scene, id: string): UnitMeta => (s.textures.get('u:' + id).customData as any).meta;

/** Crée les animations d'un personnage à partir des métadonnées de son atlas. */
export function unitAnims(s: Phaser.Scene, id: string) {
  const m = unitMeta(s, id);
  for (const [a, d] of Object.entries(m.anims)) {
    const key = `${id}:${a}`;
    if (s.anims.exists(key)) continue;
    s.anims.create({
      key,
      frames: Array.from({ length: d.frames }, (_, i) => ({ key: 'u:' + id, frame: `${a}_${i}` })),
      frameRate: d.fps,
      repeat: d.loop ? -1 : 0,
    });
  }
  return m;
}
export function fxAnims(s: Phaser.Scene) {
  for (const f of FX) {
    const m = (s.textures.get('fx:' + f).customData as any).meta;
    if (s.anims.exists('fx:' + f)) continue;
    s.anims.create({
      key: 'fx:' + f,
      frames: Array.from({ length: m.count }, (_, i) => ({ key: 'fx:' + f, frame: `${f}_${i}` })),
      frameRate: m.fps,
      repeat: m.loop ? -1 : 0,
    });
  }
}
export const loadPortrait = (s: Phaser.Scene, id: string) => image(s, 'p:' + id, 'portraits/' + id);
export const loadCard = (s: Phaser.Scene, cls: string) => image(s, 'card:' + cls, 'cards/' + cls);
export const loadAllPortraits = (s: Phaser.Scene) => {
  HEROES.forEach((h) => {
    loadPortrait(s, h.id);
    loadCard(s, h.cls);
  });
};
export const loadView = (s: Phaser.Scene, env: string) => image(s, 'th:' + env, 'bg/th_' + env);
export const loadBuild = (s: Phaser.Scene, id: string) => image(s, 'b:' + id, 'build/' + id);
export const loadMap = (s: Phaser.Scene) => {
  image(s, 'map', 'bg/map');
  COLONIES.forEach((c) => loadBuild(s, c.image));
  ENVS.forEach((e) => loadView(s, e.id));
};
