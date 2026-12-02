import Phaser from 'phaser';
import { ART } from '../config.js';
import { bus } from '../bus.js';

// Static sky behind the game world, in screen pixels. The game tells it where
// the horizon is on screen ('horizon' event); the sky's bottom edge (the tree
// line) sits just below it, hidden by the grass strip, and it covers the rest.
export class SkyScene extends Phaser.Scene {
  constructor() {
    super('Sky');
  }

  create() {
    const tex = this.textures.get(ART.sky).getSourceImage();
    this.srcW = tex.width;
    this.srcH = tex.height;
    this.sky = this.add.image(0, 0, ART.sky).setOrigin(0.5, 1);
    this.horizonY = bus.horizon ?? this.scale.gameSize.height * 0.6;
    bus.on('horizon', this.onHorizon, this);
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      bus.off('horizon', this.onHorizon, this);
      this.scale.off('resize', this.layout, this);
    });
    this.layout();
  }

  onHorizon(y) {
    this.horizonY = y;
    this.layout();
  }

  layout() {
    const { width: W } = this.scale.gameSize;
    const bottom = this.horizonY;
    const s = Math.max(W / this.srcW, bottom / this.srcH);
    this.sky.setScale(s).setPosition(W / 2, bottom);
  }
}
