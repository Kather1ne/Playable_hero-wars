import { DESIGN_SHORT_SIDE } from './config.js';

/** UI scale factor for the current canvas size. */
export function uiScale(scene) {
  const { width, height } = scene.scale.gameSize;
  return Math.min(width, height) / DESIGN_SHORT_SIDE;
}

/** Rounded button placeholder (swap for a sprite once art arrives). */
// Muted mid blue: stands out from the green grass without being neon.
export const BUTTON_COLORS = { face: 0x3d7bd0, lip: 0x22508f, shine: 0x6b9fe3, text: '#ffffff', textStroke: '#1b3f73' };

export function makeButton(scene, label, onClick, colors = BUTTON_COLORS) {
  const c = scene.add.container(0, 0);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.22).fillRoundedRect(-160, -34, 320, 92, 46); // soft drop shadow
  g.fillStyle(colors.lip, 1).fillRoundedRect(-160, -40, 320, 92, 46); // darker lower edge (3D lip)
  g.fillStyle(colors.face, 1).fillRoundedRect(-160, -46, 320, 86, 43);
  g.fillStyle(colors.shine, 0.45).fillRoundedRect(-140, -40, 280, 32, 16); // highlight on top
  g.lineStyle(3, 0xffffff, 0.35).strokeRoundedRect(-160, -46, 320, 92, 46);
  const t = scene.add.text(0, -3, label, {
    fontFamily: 'Arial Black, Arial, sans-serif', resolution: 2,
    fontSize: '40px',
    color: colors.text,
    stroke: colors.textStroke,
    strokeThickness: 5,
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
