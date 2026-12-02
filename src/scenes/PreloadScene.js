import Phaser from 'phaser';
import { queueAssets } from '../assets.js';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    // Assets are inlined as data URIs, so loading is near-instant.
    queueAssets(this.load);
  }

  create() {
    this.scene.start('Game');
  }
}
