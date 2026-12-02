import Phaser from 'phaser';

// Game ↔ UI events.
//   UI → Game: 'tap'
//   Game → UI: 'round' (n, total), 'prompt' (text|null, hint), 'hint' (pos|null),
//              'popup' (text, color, pos), 'distance' (meters, best, grade)
export const bus = new Phaser.Events.EventEmitter();
