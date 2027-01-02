export type Resource = 'gold' | 'gems' | 'crystals' | 'stardust';
export type Cost = Partial<Record<Resource, number>>;
export type Rarity = 'commun' | 'rare' | 'epique' | 'legendaire' | 'mythique';
export type Element = 'physique' | 'feu' | 'glace' | 'foudre' | 'poison' | 'sacre' | 'ombre' | 'arcane';
export type HeroClass =
  | 'guerrier'
  | 'archer'
  | 'mage'
  | 'chevalier'
  | 'assassin'
  | 'invocateur'
  | 'guerisseur'
  | 'paladin'
  | 'necromancien'
  | 'legendaire';

/** Forme du tir : détermine sprite, trajectoire et impact. */
export type ProjectileId =
  | 'arrow'
  | 'arrowFire'
  | 'arrowIce'
  | 'bolt'
  | 'fireball'
  | 'iceShard'
  | 'spark'
  | 'arcane'
  | 'holy'
  | 'leaf'
  | 'spirit'
  | 'skull'
  | 'star'
  | 'note'
  | 'shuriken'
  | 'rock'
  | 'bomb'
  | 'cannonball'
  | 'ballista'
  | 'soul'
  | 'goblinArrow'
  | 'scythe'
  | 'arrowThorn'
  | 'arrowMoon'
  | 'bubble'
  | 'gear'
  | 'flask'
  | 'flake'
  | 'bee'
  | 'bat'
  | 'butterfly'
  | 'venom'
  | 'wail';

export type SkillKind =
  | 'whirlwind'
  | 'frenzy'
  | 'quake'
  | 'arrowRain'
  | 'iceRain'
  | 'volley'
  | 'fireRain'
  | 'fireball'
  | 'freeze'
  | 'chain'
  | 'arcaneBlast'
  | 'bulwark'
  | 'pierce'
  | 'taunt'
  | 'dash'
  | 'execute'
  | 'poison'
  | 'shurikens'
  | 'summonWolves'
  | 'summonSpirits'
  | 'summonGolem'
  | 'heal'
  | 'regen'
  | 'haste'
  | 'hammer'
  | 'judgement'
  | 'summonDead'
  | 'drain'
  | 'kingStrike'
  | 'dragonBreath'
  | 'starfall'
  | 'thunder'
  | 'spear'
  | 'spearWall'
  | 'mirror'
  | 'glacier'
  | 'traps'
  | 'brambles'
  | 'sandstorm'
  | 'moonbeam'
  | 'tidalWave'
  | 'timeWarp'
  | 'shrink'
  | 'fireWall'
  | 'log'
  | 'harpoon'
  | 'warcry'
  | 'fireTornado'
  | 'steal'
  | 'mark'
  | 'clones'
  | 'swarm'
  | 'charm'
  | 'turrets'
  | 'feast'
  | 'manaSpring'
  | 'plague'
  | 'consecrate'
  | 'banner'
  | 'aegis'
  | 'macabre'
  | 'bloodPact'
  | 'fear'
  | 'dragonFly'
  | 'sleep'
  | 'blackHole';

export interface SkillDef {
  kind: SkillKind;
  name: string;
  desc: string;
  mana: number;
  cd: number;
  power: number;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  cls: HeroClass;
  rarity: Rarity;
  element: Element;
  /** melee = combat au sol devant le château ; ranged = tire depuis son balcon. */
  role: 'melee' | 'ranged';
  atk: number;
  rate: number;
  hp?: number;
  speed?: number;
  projectile?: ProjectileId;
  aoe?: number;
  pierce?: number;
  multi?: number;
  skill: SkillDef;
  passive: string;
  passiveId: PassiveId;
  unlockWave: number;
  cost: Cost;
  lore: string;
  color: number;
  /** Instant de la frappe dans l'animation d'attaque (0..1). */
  hit?: number;
}

export type PassiveId =
  | 'goldBonus'
  | 'castleHp'
  | 'allDmg'
  | 'archerRate'
  | 'mana'
  | 'crit'
  | 'slow'
  | 'burn'
  | 'poisonHit'
  | 'bossDmg'
  | 'regen'
  | 'armorBreak'
  | 'rate'
  | 'summonPower'
  | 'critDmg'
  | 'xp'
  | 'heroHp'
  | 'guard'
  | 'manaRegen'
  | 'cooldown'
  | 'skillPower'
  | 'machines'
  | 'revive'
  | 'healing';

export type Trait =
  | 'armor'
  | 'fly'
  | 'split'
  | 'explode'
  | 'healer'
  | 'shield'
  | 'ghost'
  | 'web'
  | 'regen'
  | 'charge'
  | 'ranged'
  | 'boss'
  | 'summoner'
  | 'fireBreath'
  | 'enrage'
  | 'undying'
  | 'leech'
  | 'chill'
  | 'manaBurn'
  | 'siege'
  | 'drummer'
  | 'thorns'
  | 'warding';

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  dmg: number;
  speed: number;
  rate: number;
  range: number;
  gold: number;
  scale: number;
  traits: Trait[];
  weak?: Element;
  resist?: Element;
  from: number;
  weight: number;
  projectile?: ProjectileId;
  alt?: number;
  cost: number;
  desc: string;
  /** largeur approximative du corps en px écran, pour les collisions */
  w: number;
  h: number;
}

export interface BossDef extends EnemyDef {
  title: string;
  skills: BossSkill[];
}
export type BossSkill = 'slam' | 'summon' | 'web' | 'howl' | 'breath' | 'souls' | 'flames' | 'boulder';
