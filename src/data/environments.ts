export interface EnvDef {
  id: string;
  name: string;
  unlock: number;
  weather: 'leaves' | 'petals' | 'dust' | 'snow' | 'fog' | 'embers';
  ambient: number;
  cloud: number;
  music: string;
  bonus: string;
}
/** Un territoire toutes les dix vagues ; chacun devient une région de la carte des colonies. */
export const ENVS: EnvDef[] = [
  {
    id: 'prairie',
    name: 'Prairie du Rempart',
    unlock: 1,
    weather: 'petals',
    ambient: 0xffffff,
    cloud: 1,
    music: 'battle1',
    bonus: 'Terre natale',
  },
  {
    id: 'automne',
    name: 'Bois Flamboyant',
    unlock: 11,
    weather: 'leaves',
    ambient: 0xfff0e0,
    cloud: 0.7,
    music: 'battle1',
    bonus: 'Bois précieux',
  },
  {
    id: 'desert',
    name: 'Dunes d’Ambre',
    unlock: 21,
    weather: 'dust',
    ambient: 0xfff4de,
    cloud: 0.25,
    music: 'battle2',
    bonus: 'Filons d’or',
  },
  {
    id: 'neige',
    name: 'Marches Gelées',
    unlock: 31,
    weather: 'snow',
    ambient: 0xe6f0ff,
    cloud: 0.35,
    music: 'battle2',
    bonus: 'Cristaux purs',
  },
  {
    id: 'marais',
    name: 'Marais des Soupirs',
    unlock: 41,
    weather: 'fog',
    ambient: 0xe8dcff,
    cloud: 0.2,
    music: 'battle3',
    bonus: 'Savoir interdit',
  },
  {
    id: 'cendres',
    name: 'Terres de Cendre',
    unlock: 51,
    weather: 'embers',
    ambient: 0xffe4d8,
    cloud: 0,
    music: 'battle3',
    bonus: 'Forge primordiale',
  },
];
export const envForWave = (w: number) => ENVS[Math.floor((w - 1) / 10) % ENVS.length];
