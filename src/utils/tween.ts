import type Phaser from 'phaser';

/**
 * Animation sans fin liée à un objet : elle s'arrête avec lui.
 * Phaser garde sinon les boucles des objets détruits, et chaque menu redessiné en ajouterait de nouvelles.
 */
export function loop(
  s: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  cfg: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>,
) {
  const t = s.tweens.add({ repeat: -1, ...cfg, targets: target });
  target.once('destroy', () => t.remove());
  return t;
}
