import Phaser from 'phaser';
import { sdk } from '../ad/sdk.js';
import { TUNING } from '../config.js';
import { makeButton, pulse, uiScale } from '../ui.js';

const FONT = 'Arial Black, Arial, sans-serif';

// Launched on top of the frozen game after the last round.
export class EndCardScene extends Phaser.Scene {
  constructor() {
    super('EndCard');
  }

  create({ best = 0 } = {}) {
    sdk.gameEnd();

    this.dim = this.add.rectangle(0, 0, 10, 10, 0x0b0820, 0.7).setOrigin(0);
    const style = (size, color) => ({
      fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1a1030', strokeThickness: Math.round(size / 6), align: 'center', resolution: 2,
    });
    this.title = this.add.text(0, 0, best > 0 ? `BEST: ${best} m` : 'SO CLOSE!', style(78, '#ffe066')).setOrigin(0.5);
    this.sub = this.add.text(0, 0, best > 0 ? 'Can you beat it?' : 'Try again in the full game!', style(44, '#ffffff')).setOrigin(0.5);
    this.button = makeButton(this, 'PLAY NOW', () => sdk.cta());

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
    this.layout();

    this.dim.setAlpha(0);
    this.tweens.add({ targets: this.dim, alpha: 1, duration: 250 });
    [this.title, this.sub].forEach((t, i) => {
      const s = t.scale;
      t.setScale(0);
      this.tweens.add({ targets: t, scale: s, delay: 150 + i * 120, duration: 380, ease: 'Back.easeOut' });
    });
    this.buttonPulse = pulse(this, this.button);

    // After a short delay the whole screen opens the store.
    this.time.delayedCall(TUNING.endCardFullTapDelayMs, () => {
      this.dim.setInteractive();
      this.dim.on('pointerup', () => sdk.cta()); // on release, see makeButton
    });
  }

  layout() {
    const { width, height } = this.scale.gameSize;
    const s = uiScale(this);
    this.dim.setSize(width, height);
    if (this.dim.input) this.dim.input.hitArea.setSize(width, height);
    this.title.setPosition(width / 2, height * 0.34).setScale(s).setWordWrapWidth((width / s) * 0.9);
    this.sub.setPosition(width / 2, height * 0.34 + 90 * s).setScale(s).setWordWrapWidth((width / s) * 0.9);
    this.buttonPulse?.stop();
    this.button.setScale(s).setPosition(width / 2, height * 0.62);
    if (this.buttonPulse) this.buttonPulse = pulse(this, this.button);
  }
}
