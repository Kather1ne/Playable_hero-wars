import { DESIGN_SHORT_SIDE } from './config.js';

/** UI scale factor for the current canvas size. */
export function uiScale(scene) {
  const { width, height } = scene.scale.gameSize;
  return Math.min(width, height) / DESIGN_SHORT_SIDE;
}

/** Rounded button placeholder (swap for a sprite once art arrives). */
export function makeButton(scene, label, onClick, color = 0x3ccf6e) {
  const c = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.25).fillRoundedRect(-160, -40, 320, 92, 46);
  g.fillStyle(color, 1).fillRoundedRect(-160, -46, 320, 92, 46);
  const t = scene.add.text(0, 0, label, {
    fontFamily: 'Arial Black, Arial, sans-serif', resolution: 2,
    fontSize: '40px',
    color: '#ffffff',
  }).setOrigin(0.5);
  c.add([g, t]);
  c.setSize(320, 92);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', (p, x, y, e) => e?.stopPropagation?.());
  // Fire on release: mobile browsers only allow opening a new page (the store)
  // from a completed tap (touchend/click), not from touchstart.
  c.on('pointerup', (p, x, y, e) => {
    e?.stopPropagation?.();
    onClick();
  });
  return c;
}

/** Endless "breathing" pulse used on CTAs. */
export function pulse(scene, target, amount = 0.06) {
  return scene.tweens.add({
    targets: target,
    scale: { from: target.scale, to: target.scale * (1 + amount) },
    duration: 450,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
}
