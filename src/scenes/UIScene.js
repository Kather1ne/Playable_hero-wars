import Phaser from 'phaser';
import { sdk } from '../ad/sdk.js';
import { bus } from '../bus.js';
import { makeButton, uiScale } from '../ui.js';

const FONT = 'Arial Black, Arial, sans-serif';
const label = (scene, size, color = '#ffffff') => scene.add.text(0, 0, '', {
  fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1a1030', strokeThickness: Math.round(size / 6), align: 'center', resolution: 2,
}).setOrigin(0.5);

// HUD on top of the game: prompts, tutorial hand, round/best, distance, install button.
// Also turns any tap that misses the buttons into a game 'tap'.
export class UIScene extends Phaser.Scene {
  constructor() {
    super('UI');
  }

  create() {
    this.roundText = label(this, 30).setOrigin(0, 0.5);
    this.bestText = label(this, 30, '#ffe066').setOrigin(1, 0.5);
    this.promptText = label(this, 54);
    this.distText = label(this, 96, '#ffe066').setVisible(false);
    // Padding: emoji glyphs overflow the measured text box and get clipped without it.
    this.hand = this.add.text(0, 0, '👆', { fontSize: '84px', padding: { x: 24, y: 24 }, resolution: 2 })
      .setOrigin(0.4, 0.15).setVisible(false);
    this.installBtn = makeButton(this, 'INSTALL', () => sdk.cta());
    this.best = 0;

    this.input.on('pointerdown', (_p, over) => {
      if (over.length === 0) bus.emit('tap');
    });

    const on = (ev, fn) => bus.on(ev, fn, this);
    on('round', (n, total) => this.roundText.setText(`ROUND ${n}/${total}`));
    on('prompt', this.onPrompt);
    on('hint', (show) => (show ? this.showHand() : this.hideHand()));
    on('popup', this.onPopup);
    on('distance', this.onDistance);
    on('flight', this.onFlight);
    on('meters', this.onMeters);

    this.events.once('shutdown', () => {
      ['round', 'prompt', 'hint', 'popup', 'distance', 'flight', 'meters'].forEach((ev) => bus.off(ev, undefined, this));
      this.scale.off('resize', this.layout, this);
    });
    this.scale.on('resize', this.layout, this);
    this.layout();
    this.setBest(0);
  }

  layout() {
    const { width: W, height: H } = this.scale.gameSize;
    const s = uiScale(this);
    this.s = s;
    const pad = 22 * s;
    this.roundText.setScale(s).setPosition(pad, pad + 16 * s);
    this.bestText.setScale(s).setPosition(W - pad, pad + 16 * s);
    if (W > H * 1.1) {
      // Landscape: the action sits in the centre, so UI goes to the free right side.
      // High enough that the hand under it clears the distance signs on the ground.
      this.promptText.setScale(s).setPosition(W * 0.8, H * 0.3);
      this.distText.setScale(s).setPosition(W * 0.8, H * 0.24);
      this.installBtn.setScale(0.65 * s).setPosition(W - 130 * s, H - 56 * s);
    } else {
      this.promptText.setScale(s).setPosition(W / 2, H * 0.13 + 30 * s);
      this.distText.setScale(s).setPosition(W / 2, H * 0.28);
      this.installBtn.setScale(0.75 * s).setPosition(W / 2, H - 70 * s);
    }
    this.hand.setScale(s);
    if (this.hand.visible) this.showHand(); // re-place after a resize / rotation
  }

  setBest(m) {
    this.best = m;
    this.bestText.setText(`BEST ${m} m`);
  }

  onPrompt(text, opts = {}) {
    this.promptTween?.stop();
    this.handTimer?.remove();
    this.hideHand();
    if (!text) {
      this.promptText.setVisible(false);
      return;
    }
    this.promptText.setText(text).setVisible(true).setAlpha(1).setScale(this.s * 0.6);
    this.tweens.add({ targets: this.promptText, scale: this.s, duration: 260, ease: 'Back.easeOut' });
    this.promptTween = this.tweens.add({
      targets: this.promptText, alpha: 0.65, duration: 500, yoyo: true, repeat: -1, delay: 300,
    });
    if (opts.delay >= 0) {
      this.handTimer = this.time.delayedCall(opts.delay, () => this.showHand());
    }
  }

  /**
   * Where the tap hand bobs. It only says "tap the screen", so it never points
   * at a character: landscape → right under the prompt text; portrait → level
   * with the hero, halfway between him and the right edge of the screen.
   */
  handSpot() {
    const { width: W, height: H } = this.scale.gameSize;
    const s = this.s;
    if (W > H * 1.1) return { x: this.promptText.x, y: this.promptText.y + 50 * s };
    const game = this.scene.get('Game');
    const b = game.hero.getBounds();
    const right = game.toScreen(b.right, b.centerY);
    return { x: (right.x + W) / 2, y: right.y - 40 * s };
  }

  showHand() {
    this.handTween?.stop();
    const pos = this.handSpot();
    this.hand.setPosition(pos.x, pos.y).setVisible(true).setScale(this.s);
    this.handTween = this.tweens.add({
      targets: this.hand, y: pos.y + 26 * this.s, scale: this.s * 0.9, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
    });
  }

  hideHand() {
    this.handTween?.stop();
    this.hand.setVisible(false);
  }

  onPopup(text, color, pos) {
    const t = label(this, 64, color).setText(text).setScale(this.s);
    const { width: W } = this.scale.gameSize;
    const half = t.displayWidth / 2 + 12 * this.s;
    t.setPosition(Phaser.Math.Clamp(pos.x, half, W - half), pos.y).setScale(0.3 * this.s);
    this.tweens.add({ targets: t, scale: this.s, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: t, y: pos.y - 80 * this.s, alpha: 0, delay: 650, duration: 400, onComplete: () => t.destroy(),
    });
  }

  onFlight() {
    this.tweens.killTweensOf(this.distText);
    this.distText.setText('0 m').setVisible(true).setAlpha(1).setScale(this.s);
  }

  onMeters(m) {
    this.distText.setText(`${m} m`);
  }

  onDistance(meters, best, grade) {
    if (!grade) return;
    const t = this.distText.setText(`${meters} m`).setVisible(true).setAlpha(1);
    this.tweens.add({ targets: t, scale: this.s * 1.3, duration: 130, yoyo: true });
    if (best > this.best) {
      this.setBest(best);
      this.tweens.add({ targets: this.bestText, scale: this.s * 1.3, duration: 150, yoyo: true });
      this.onPopup('NEW BEST!', '#ffd23d', { x: t.x, y: t.y + 90 * this.s });
    }
    this.tweens.add({ targets: t, alpha: 0, delay: 1100, duration: 300, onComplete: () => t.setVisible(false) });
  }
}
