import Phaser from 'phaser';
import { HERO, CLASS_INFO, RARITY } from '../../data/heroes';
import { S } from '../../systems/save';
import { heroAvailable } from '../../systems/stats';
import { Box, fitBox, icon, img, phone, slice, stars, tall, txt } from './kit';

/** Illustration d'un héros sur le décor de sa classe, recadrée dans un rectangle w × h. */
export function heroArt(s: Phaser.Scene, x: number, y: number, w: number, h: number, id: string, locked = false): Box {
  const d = HERO[id];
  const c = s.add.container(x, y);
  if (s.textures.exists('card:' + d.cls)) {
    const b = s.add.image(0, 0, 'card:' + d.cls);
    const k = Math.max(w / b.width, h / b.height);
    const cw = w / k,
      ch = h / k;
    b.setScale(k).setCrop((b.width - cw) / 2, (b.height - ch) / 2, cw, ch);
    if (locked) b.setTint(0x6a6080);
    c.add(b);
  }
  if (s.textures.exists('p:' + id)) {
    const p = s.add.image(0, h / 2, 'p:' + id).setOrigin(0.5, 1);
    const k = Math.min((w * 0.98) / p.width, (h * 0.96) / p.height);
    p.setScale(k);
    if (locked) p.setTint(0x2c2440);
    c.add(p);
  }
  return c;
}

/** Carte de collection : cadre de rareté, illustration, classe, niveau et étoiles. */
export function heroCard(s: Phaser.Scene, x: number, y: number, w: number, id: string, cb: () => void, selected = false): Box {
  const d = HERO[id];
  const h = (w * 340) / 260;
  const k = w / 260;
  const st = S().heroes[id];
  const avail = heroAvailable(d);
  const c = s.add.container(x, y).setSize(w, h);
  if (selected)
    c.add(
      s.add
        .image(0, 0, 'pt', 'glow')
        .setDisplaySize(w * 1.5, h * 1.35)
        .setTint(0xffe08a)
        .setBlendMode('ADD')
        .setAlpha(0.9),
    );
  c.add(heroArt(s, 0, -40 * k, 222 * k, 238 * k, id, !st));
  const fr = s.add
    .image(0, 0, 'ui', 'card_' + d.rarity)
    .setDisplaySize(w, h)
    .setInteractive({ useHandCursor: true });
  fr.on('pointerup', cb);
  c.add(fr);
  // le nom et la ligne qui le suit se partagent le bandeau sombre de la carte (de 86 à 146, à l'échelle k)
  const line = (t: string, color: string) =>
    fitBox(txt(s, 0, 129 * k - 1.5, t, 19 * k, { color, stroke: 3 }), 194 * k, 31 * k + 10);
  const high = tall(d.name);
  c.add(fitBox(txt(s, 0, (high ? (phone() ? 104 : 101) : 97) * k, d.name, (high ? 23 : 26) * k, { color: RARITY[d.rarity].css }), 200 * k, 36 * k + 10));
  c.add(img(s, -94 * k, -130 * k, 'round_blue').setDisplaySize(68 * k, 68 * k));
  c.add(icon(s, -94 * k, -131 * k, CLASS_INFO[d.cls].icon, 42 * k));
  if (st) {
    c.add(line('Niv. ' + st.lvl, '#ffe9b8'));
    if (st.stars) c.add(stars(s, 0, 64 * k, st.stars, 30 * k, st.stars));
    if (S().slots.includes(id)) {
      c.add(img(s, 96 * k, -130 * k, 'round_gold').setDisplaySize(68 * k, 68 * k));
      c.add(icon(s, 96 * k, -131 * k, 'up_tower', 44 * k));
    }
  } else {
    c.add(avail ? line('Recrutable', '#b6f08a') : line(`Vague ${d.unlockWave}`, '#ff9a8a'));
    if (!avail) c.add(icon(s, 0, -40 * k, 'lock', 84 * k));
  }
  return c;
}
/** Cadre décoratif autour d'une grande illustration. */
export const framed = (s: Phaser.Scene, x: number, y: number, w: number, h: number) => slice(s, x, y, w + 30, h + 30, 'inset');
