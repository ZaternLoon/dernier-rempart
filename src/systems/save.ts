import type { Rarity, Resource } from '../data/types';
import { ACHIEVEMENTS } from '../data/achievements';
import { COLONIES, COLONY_MAX } from '../data/colonies';
import { ENEMY } from '../data/enemies';
import { EQUIP, EQUIP_MAX, RARITIES } from '../data/equipment';
import { HERO } from '../data/heroes';
import { TALENTS, UPGRADE } from '../data/upgrades';
import { bus } from '../core/events';
import { TEST } from '../config/edition';

export interface HeroState {
  lvl: number;
  stars: number;
  skill: number;
  gear: Partial<Record<'arme' | 'armure' | 'relique', number>>;
}
export interface ItemState {
  uid: number;
  base: string;
  rarity: Rarity;
  lvl: number;
  isNew?: boolean;
}
export interface Stats {
  kills: number;
  bosses: number;
  skills: number;
  gold: number;
  arrows: number;
  chests: number;
  merges: number;
  waves: number;
  defeats: number;
  time: number;
  damage: number;
  crits: number;
  maxHit: number;
  started: number;
}
export interface Settings {
  music: number;
  sfx: number;
  numbers: boolean;
  shake: boolean;
  quality: 'haute' | 'legere';
}
export interface SaveData {
  v: number;
  time: number;
  res: Record<Resource, number>;
  wave: number;
  best: number;
  upgrades: Record<string, number>;
  talents: Record<string, number>;
  heroes: Record<string, HeroState>;
  slots: (string | null)[];
  items: ItemState[];
  uid: number;
  colonies: Record<string, number>;
  stock: Record<string, number>;
  ach: Record<string, number>;
  stats: Stats;
  settings: Settings;
  auto: boolean;
  autoSkill: boolean;
  speed: number;
  tuto: number;
  daily: number;
  farm: boolean;
  seen: string[];
}

// La version de test a sa propre partie : deux adresses d'un même domaine partagent le même stockage, et elle effacerait la vraie.
const KEY = TEST ? 'dernier-rempart.essai' : 'dernier-rempart.sauvegarde';
/** En tête des codes de la version de test : le jeu public les refuse, il en perdrait les nouveautés qu'il ne connaît pas encore. */
const MARK = 'ESSAI.';
const BACKUP = KEY + '.bak';
const OWNER = KEY + '.fenetre';
const VERSION = 1;

export const fresh = (): SaveData => ({
  v: VERSION,
  time: Date.now(),
  res: { gold: 120, gems: 60, crystals: 5, stardust: 0 },
  wave: 1,
  best: 0,
  upgrades: { castle: 1, arrow: 1 },
  talents: {},
  heroes: { aldric: { lvl: 1, stars: 0, skill: 1, gear: {} }, elwyn: { lvl: 1, stars: 0, skill: 1, gear: {} } },
  slots: ['elwyn', 'aldric', null, null, null, null, null, null, null],
  items: [],
  uid: 1,
  colonies: {},
  stock: {},
  ach: {},
  stats: {
    kills: 0,
    bosses: 0,
    skills: 0,
    gold: 0,
    arrows: 0,
    chests: 0,
    merges: 0,
    waves: 0,
    defeats: 0,
    time: 0,
    damage: 0,
    crits: 0,
    maxHit: 0,
    started: Date.now(),
  },
  settings: { music: 0.6, sfx: 0.8, numbers: true, shake: true, quality: 'haute' },
  auto: false,
  autoSkill: false,
  speed: 1,
  tuto: 0,
  daily: 0,
  farm: false,
  seen: [],
});

const num = (v: unknown, def: number, min = 0, max = 1e300) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const int = (v: unknown, def: number, min = 0, max = 1e9) => Math.floor(num(v, def, min, max));
const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as any) : {});
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/**
 * Remet une sauvegarde d'équerre : complète les champs absents d'une ancienne version, écarte ce que le jeu ne connaît pas
 * et ramène chaque nombre dans ses bornes. Une sauvegarde abîmée ne doit jamais empêcher de jouer.
 */
export function repair(raw: unknown): SaveData {
  const d = obj(raw);
  const f = fresh();
  if (!d.res || !d.heroes) throw new Error('sauvegarde illisible');
  const now = Date.now();

  const known = (src: unknown, max: (id: string) => number | undefined, min = 0) => {
    const o: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj(src))) {
      const m = max(k);
      if (m !== undefined && typeof v === 'number') o[k] = int(v, min, min, m);
    }
    return o;
  };

  const res = Object.fromEntries(Object.entries(f.res).map(([k, v]) => [k, num(obj(d.res)[k], v)])) as SaveData['res'];
  const best = int(d.best, 0);
  const upgrades = { ...f.upgrades, ...known(d.upgrades, (k) => UPGRADE[k]?.max) };
  upgrades.castle = Math.max(1, upgrades.castle);
  upgrades.arrow = Math.max(1, upgrades.arrow);

  const uids = new Set<number>();
  const items = list(d.items).filter((i) => {
    const ok = i && EQUIP[i.base] && RARITIES.includes(i.rarity) && Number.isInteger(i.uid) && i.uid > 0 && !uids.has(i.uid);
    if (ok) uids.add(i.uid);
    return ok;
  }) as ItemState[];
  items.forEach((i) => {
    i.lvl = int(i.lvl, 1, 1, EQUIP_MAX);
  });

  const heroes: SaveData['heroes'] = {};
  const worn = new Set<number>();
  for (const [id, h] of Object.entries(obj(d.heroes))) {
    if (!HERO[id] || !h || typeof h !== 'object') continue;
    const gear: HeroState['gear'] = {};
    for (const sl of ['arme', 'armure', 'relique'] as const) {
      const it = items.find((i) => i.uid === h.gear?.[sl]);
      if (!it || worn.has(it.uid) || EQUIP[it.base].slot !== sl) continue;
      worn.add(it.uid);
      gear[sl] = it.uid;
    }
    heroes[id] = { lvl: int(h.lvl, 1, 1), stars: int(h.stars, 0, 0, 5), skill: int(h.skill, 1, 1, 50), gear };
  }
  if (!Object.keys(heroes).length) Object.assign(heroes, f.heroes);

  const placed = new Set<string>();
  const src = Array.isArray(d.slots) ? d.slots : f.slots;
  const slots = f.slots.map((_, i) => {
    const h = src[i];
    if (typeof h !== 'string' || !heroes[h] || placed.has(h)) return null;
    placed.add(h);
    return h;
  });

  const st = obj(d.settings);
  const settings: Settings = {
    music: num(st.music, f.settings.music, 0, 1),
    sfx: num(st.sfx, f.settings.sfx, 0, 1),
    numbers: st.numbers !== false,
    shake: st.shake !== false,
    quality: st.quality === 'legere' ? 'legere' : 'haute',
  };
  const stats = Object.fromEntries(Object.entries(f.stats).map(([k, v]) => [k, num(obj(d.stats)[k], v)])) as unknown as Stats;
  const foes = new Set<string>(list(d.seen).filter((e) => typeof e === 'string' && ENEMY[e]));

  return {
    v: VERSION,
    time: num(d.time, now),
    res,
    wave: int(d.wave, 1, 1, best + 1),
    best,
    upgrades,
    talents: known(d.talents, (k) => TALENTS.find((t) => t.id === k)?.max),
    heroes,
    slots,
    items,
    uid: Math.max(int(d.uid, 1, 1), ...items.map((i) => i.uid + 1)),
    colonies: known(d.colonies, (k) => (COLONIES.some((c) => c.id === k) ? COLONY_MAX : undefined)),
    stock: Object.fromEntries(
      Object.entries(obj(d.stock))
        .filter(([k]) => COLONIES.some((c) => c.id === k))
        .map(([k, v]) => [k, num(v, 0)]),
    ),
    ach: known(d.ach, (k) => ACHIEVEMENTS.find((a) => a.id === k)?.steps.length),
    stats,
    settings,
    auto: d.auto === true,
    autoSkill: d.autoSkill === true,
    speed: int(d.speed, 1, 1, 3),
    tuto: int(d.tuto, 0),
    // une horloge remise à l'heure ne doit pas bloquer le présent quotidien
    daily: num(d.daily, 0, 0, now),
    farm: d.farm === true,
    seen: [...foes],
  };
}

class Save {
  data: SaveData = fresh();
  /** secondes d'absence pas encore récompensées (voir `offline`) */
  away = 0;
  /** une autre fenêtre du jeu a pris la main : celle-ci n'écrit plus */
  locked = false;
  private readonly id = Math.random().toString(36).slice(2);
  private warned = false;

  load() {
    let main: string | null = null;
    for (const k of [KEY, BACKUP]) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        if (k === KEY) main = raw;
        this.data = repair(JSON.parse(raw));
        this.absent();
        main = null;
        break;
      } catch (e) {
        console.warn(`Sauvegarde « ${k} » illisible`, e);
      }
    }
    try {
      // rien de lisible : on garde l'original de côté avant de repartir à neuf
      if (main) localStorage.setItem(KEY + '.illisible', main);
      localStorage.setItem(OWNER, this.id);
    } catch {
      /* stockage indisponible : la partie reste jouable, `write` préviendra */
    }
    return this;
  }
  /** Mesure l'absence : `write` garde dans `time` le début de celle qui n'a pas encore été créditée. */
  absent() {
    this.away = Math.max(0, (Date.now() - this.data.time) / 1000);
  }
  /** Vrai si l'évènement `storage` annonce qu'une autre fenêtre du jeu vient de s'ouvrir. */
  taken(e: StorageEvent) {
    return e.key === OWNER && !!e.newValue && e.newValue !== this.id;
  }
  write() {
    if (this.locked) return;
    this.data.time = Date.now() - this.away * 1000;
    try {
      const cur = localStorage.getItem(KEY);
      if (cur) localStorage.setItem(BACKUP, cur);
      localStorage.setItem(KEY, JSON.stringify(this.data));
      this.warned = false;
    } catch {
      if (!this.warned) bus.emit('toast', 'Sauvegarde impossible dans ce navigateur');
      this.warned = true;
    }
  }
  export() {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(this.data))));
    return TEST ? MARK + code : code;
  }
  import(s: string) {
    this.data = repair(JSON.parse(decodeURIComponent(escape(atob(TEST ? s.trim().replace(MARK, '') : s.trim())))));
    this.away = 0;
    this.write();
  }
  reset() {
    const s = this.data.settings;
    this.data = fresh();
    this.data.settings = s;
    this.away = 0;
    this.write();
  }
}
export const save = new Save();
export const S = () => save.data;
