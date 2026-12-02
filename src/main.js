import Phaser from 'phaser';
import { sdk } from './ad/sdk.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { GameScene } from './scenes/GameScene.js';
import { UIScene } from './scenes/UIScene.js';
import { SkyScene } from './scenes/SkyScene.js';
import { EndCardScene } from './scenes/EndCardScene.js';

// Render at the screen's real pixel density (phones are 2-3x), otherwise the
// canvas is drawn at CSS-pixel size and stretched, which looks blurry.
// The game size is in device pixels and `zoom` shrinks the canvas back to CSS size;
// every layout already scales from gameSize, so nothing else needs to know.
const dpr = () => Math.min(window.devicePixelRatio || 1, 3);

function containerSize() {
  const el = document.getElementById('game');
  return { w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight };
}

function boot() {
  const r = dpr();
  const { w, h } = containerSize();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1d2433',
    scale: {
      mode: Phaser.Scale.NONE, // sized by hand below: fills any ad container, portrait or landscape
      width: Math.round(w * r),
      height: Math.round(h * r),
      zoom: 1 / r,
    },
    render: { antialias: true },
    scene: [PreloadScene, SkyScene, GameScene, UIScene, EndCardScene],
  });

  const fit = () => {
    const k = dpr();
    const { w: cw, h: ch } = containerSize();
    game.scale.setZoom(1 / k);
    game.scale.resize(Math.round(cw * k), Math.round(ch * k));
  };
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 200));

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
