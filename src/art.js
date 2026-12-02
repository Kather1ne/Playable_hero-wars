import { atlasData } from './assets.js';
import manifest from '../assets/art.json';

/** Prepared-image info from assets/art.json (size, origin, named points). */
export function artInfo(key) {
  return manifest[key] ?? null;
}

/** Switch a sprite to a prepared image, keeping its feet/pivot in place. */
export function setArt(sprite, key) {
  sprite.setTexture(key);
  const o = manifest[key]?.origin;
  if (o) sprite.setOrigin(o.x, o.y);
  return sprite;
}

/**
 * World position of a named point on a prepared image drawn by `sprite`
 * (accounts for origin and scale, ignores rotation).
 */
export function pointOf(sprite, key, name) {
  const info = manifest[key];
  const p = info?.points?.[name];
  if (!p) return { x: sprite.x, y: sprite.y };
  return {
    x: sprite.x + (p.x - info.origin.x * info.w) * sprite.scaleX,
    y: sprite.y + (p.y - info.origin.y * info.h) * sprite.scaleY,
  };
}

/** Create Phaser animations from the `animations` block of an atlas JSON. */
export function createAtlasAnims(scene, key, fpsOverrides = {}) {
  const data = atlasData(key);
  if (!data?.animations) return;
  for (const [name, frames] of Object.entries(data.animations)) {
    const animKey = `${key}:${name}`;
    if (scene.anims.exists(animKey)) continue;
    scene.anims.create({
      key: animKey,
      frames: frames.map((frame) => ({ key, frame })),
      frameRate: fpsOverrides[name] ?? data.fps?.[name] ?? 10,
      repeat: name === 'idle' ? -1 : 0,
    });
  }
}

/** Atlas anchor (feet point) as an origin, defaulting to bottom centre. */
export function anchorOf(key) {
  const first = Object.values(atlasData(key)?.frames ?? {})[0];
  return first?.anchor ?? { x: 0.5, y: 1 };
}

/** Frame size of the first atlas frame. */
export function frameSize(key) {
  const first = Object.values(atlasData(key)?.frames ?? {})[0];
  return first ? { w: first.frame.w, h: first.frame.h } : { w: 0, h: 0 };
}

export function castPoint(key, frame) {
  return atlasData(key)?.castPoints?.[frame] ?? null;
}
