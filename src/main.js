import Phaser from 'phaser';
import { sdk } from './ad/sdk.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { GameScene } from './scenes/GameScene.js';
import { UIScene } from './scenes/UIScene.js';
import { SkyScene } from './scenes/SkyScene.js';
import { EndCardScene } from './scenes/EndCardScene.js';

function boot() {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1d2433',
    scale: {
      mode: Phaser.Scale.RESIZE, // fill any ad container, portrait or landscape
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: { antialias: true },
    scene: [PreloadScene, SkyScene, GameScene, UIScene, EndCardScene],
  });

  sdk.onPause(() => {
    game.sound.mute = true;
    game.loop.sleep();
  });
  sdk.onResume(() => {
    game.sound.mute = false;
    game.loop.wake();
  });

  window.__game = game; // handy for debugging in the console
}

sdk.init(boot);
