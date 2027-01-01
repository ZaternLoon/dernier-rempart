import type { Rarity, Resource } from '../data/types';
import { bus } from '../core/events';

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

const KEY = 'dernier-rempart.sauvegarde';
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

/** Ajoute les champs manquants d'une ancienne sauvegarde sans rien écraser. */
function upgrade(d: any): SaveData {
  const f = fresh() as any;
  for (const k of Object.keys(f)) {
    if (d[k] === undefined) d[k] = f[k];
    else if (f[k] && typeof f[k] === 'object' && !Array.isArray(f[k]))
      for (const q of Object.keys(f[k])) if (d[k][q] === undefined && k !== 'heroes') d[k][q] = f[k][q];
  }
  d.v = VERSION;
  while (d.slots.length < 9) d.slots.push(null);
  return d;
}

class Save {
  data: SaveData = fresh();
  /** secondes écoulées depuis la dernière session, lues une fois au lancement */
  away = 0;
  private ok = true;

  load() {
    try {
      const raw = localStorage.getItem(KEY) ?? localStorage.getItem(KEY + '.bak');
      if (raw) {
        this.data = upgrade(JSON.parse(raw));
        this.away = Math.max(0, (Date.now() - this.data.time) / 1000);
      }
    } catch (e) {
      console.warn('Sauvegarde illisible, tentative avec la copie de secours', e);
      try {
        const b = localStorage.getItem(KEY + '.bak');
        if (b) this.data = upgrade(JSON.parse(b));
      } catch {
        this.data = fresh();
      }
    }
    return this;
  }
  write() {
    if (!this.ok) return;
    this.data.time = Date.now();
    try {
      const cur = localStorage.getItem(KEY);
      if (cur) localStorage.setItem(KEY + '.bak', cur);
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      this.ok = false;
      bus.emit('toast', 'Sauvegarde impossible dans ce navigateur');
    }
  }
  export() {
    return btoa(unescape(encodeURIComponent(JSON.stringify(this.data))));
  }
  import(s: string) {
    const d = JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
    if (!d || typeof d !== 'object' || !d.res || !d.heroes) throw new Error('code invalide');
    this.data = upgrade(d);
    this.write();
  }
  reset() {
    const s = this.data.settings;
    this.data = fresh();
    this.data.settings = s;
    this.write();
  }
}
export const save = new Save();
export const S = () => save.data;
