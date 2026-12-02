import Phaser from 'phaser';
import { ART, LAYOUT } from '../config.js';
import { bus } from '../bus.js';

// Sky and tree line behind the game world, in screen pixels. The game tells it
// where the horizon is on screen and how far the camera has scrolled
// ('horizon' event, bus.horizon / bus.camX). The sky's bottom edge (the tree
// line) sits just below the horizon, hidden by the grass strip. The image is
// tiled sideways, every other copy mirrored so the seams match, and scrolls
// with the camera at LAYOUT.skyParallax of the ground's speed.
export class SkyScene extends Phaser.Scene {
  constructor() {
    super('Sky');
  }

  create() {
    const tex = this.textures.get(ART.sky).getSourceImage();
    this.srcW = tex.width;
    this.srcH = tex.height;
    this.tiles = [];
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
    const tw = this.srcW * s - 1; // 1 px overlap hides hairline gaps
    // Centre tile 0 on screen when the camera is at rest, like the old static sky.
    const scroll = (bus.camX ?? 0) * LAYOUT.skyParallax - (W - tw) / 2;
    const first = Math.floor(scroll / tw);
    const count = Math.ceil(W / tw) + 1;
    while (this.tiles.length < count) this.tiles.push(this.add.image(0, 0, ART.sky).setOrigin(0, 1));
    this.tiles.forEach((img, k) => {
      const i = first + k;
      const used = k < count;
      img.setVisible(used);
      if (!used) return;
      img.setScale(s).setPosition(i * tw - scroll, bottom).setFlipX(Math.abs(i) % 2 === 1);
    });
  }
}
