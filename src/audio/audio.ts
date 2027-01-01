import Phaser from 'phaser';
import { bus } from '../core/events';
import { S } from '../systems/save';
import { A } from '../core/assets';

export const SFX = [
  'click',
  'close',
  'deny',
  'buy',
  'levelup',
  'coin',
  'chest',
  'merge',
  'equip',
  'recruit',
  'bow',
  'bow2',
  'arrowhit',
  'sword',
  'sword2',
  'hammer',
  'bite',
  'fire',
  'explosion',
  'ice',
  'thunder',
  'arcane',
  'holy',
  'heal',
  'dark',
  'poison',
  'wind',
  'summon',
  'cannon',
  'ballista',
  'quake',
  'roar',
  'bossroar',
  'goblin',
  'skeleton',
  'splat',
  'wallhit',
  'horn',
  'victory',
  'defeat',
  'star',
  'lute',
  'wing',
  'page',
] as const;
export const MUSIC = ['theme', 'battle1', 'battle2', 'battle3', 'boss'] as const;

/** Musique en fondu enchaîné, effets limités en polyphonie pour rester lisibles dans la mêlée. */
class AudioMan {
  private s!: Phaser.Sound.BaseSoundManager;
  private cur?: Phaser.Sound.BaseSound & { volume: number };
  private curKey = '';
  private last = new Map<string, number>();
  private live = 0;
  private before = { music: 0.6, sfx: 0.8 };
  private scene!: Phaser.Scene;
  preload(s: Phaser.Scene) {
    SFX.forEach((k) => s.load.audio('s:' + k, `${A}audio/sfx/${k}.mp3`));
    s.load.audio('m:theme', `${A}audio/music/theme.mp3`);
  }
  init(s: Phaser.Scene) {
    this.scene = s;
    this.s = s.sound;
    this.s.pauseOnBlur = true;
    bus.on('sfx', (k: string, v?: number, r?: number) => this.play(k, v, r));
    bus.on('settings', () => {
      if (!this.cur) return;
      this.scene.tweens.killTweensOf(this.cur); // un fondu en cours écraserait le réglage
      this.cur.volume = this.vol();
    });
    // morceau non reçu : il sera redemandé à la prochaine occasion
    s.load.on('loaderror', (f: Phaser.Loader.File) => {
      if (f.key === 'm:' + this.curKey) this.curKey = '';
    });
  }
  /** Coupe ou rétablit la musique ou les effets, au volume que le joueur avait choisi. */
  toggle(k: 'music' | 'sfx') {
    const st = S().settings;
    if (st[k] > 0) this.before[k] = st[k];
    st[k] = st[k] > 0 ? 0 : this.before[k];
    bus.emit('settings');
  }
  private vol() {
    return S().settings.music * 0.55;
  }
  play(k: string, v = 1, rate = 1) {
    const g = S().settings.sfx;
    if (g <= 0 || !this.s || !this.scene.cache.audio.exists('s:' + k)) return;
    const n = performance.now();
    const gap = k === 'bow' || k === 'arrowhit' ? 70 : 45;
    if (n - (this.last.get(k) ?? 0) < gap || this.live > 22) return;
    this.last.set(k, n);
    const snd = this.s.add('s:' + k);
    this.live++;
    snd.once('complete', () => {
      this.live--;
      snd.destroy();
    });
    snd.play({ volume: g * v * 0.8, rate: rate * (0.94 + Math.random() * 0.12) });
  }
  music(k: string) {
    if (k === this.curKey || !this.s) return;
    this.curKey = k;
    const go = () => {
      if (this.curKey !== k) return;
      const old = this.cur;
      if (old) {
        // deux changements rapprochés : le fondu d'entrée encore en cours toucherait un morceau détruit et figerait le jeu
        this.scene.tweens.killTweensOf(old);
        this.scene.tweens.add({ targets: old, volume: 0, duration: 700, onComplete: () => old.destroy() });
      }
      const n = this.s.add('m:' + k, { loop: true, volume: 0 }) as any;
      n.play();
      this.cur = n;
      this.scene.tweens.add({ targets: n, volume: this.vol(), duration: 900 });
    };
    if (this.scene.cache.audio.exists('m:' + k)) go();
    else {
      this.scene.load.audio('m:' + k, `${A}audio/music/${k}.mp3`);
      this.scene.load.once('filecomplete-audio-m:' + k, go);
      if (!this.scene.load.isLoading()) this.scene.load.start();
    }
  }
}
export const audio = new AudioMan();
