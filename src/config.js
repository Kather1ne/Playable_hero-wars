// Everything a game designer tweaks between iterations lives here.

export const STORE_URLS = {
  ios: 'https://apps.apple.com/app/id0000000000',
  android: 'https://play.google.com/store/apps/details?id=com.example.game',
};

// Asset keys (file names in /assets without extension, produced from /art).
export const ART = {
  sky: 'bg_sky',
  ground: 'ground',
  house: 'house',
  heroIdle: 'hero_windup', // the hero waits with the sword raised: instant strike on tap
  heroStrike: 'hero_strike',
  mage: 'mage',
  demon: 'demon_idle',
  demonHit: 'demon_hit',
  demonBody: 'demon_body',
  demonHead: 'demon_head',
  beam: 'magic_beam',
  impact: 'magic_impact',
  particle: 'magic_particle',
};

// World units: the sky image is 941×1672 at scale 1. Ground and house are
// placed in the same units; the camera fits LAYOUT.view on any screen.
export const LAYOUT = {
  groundTop: 1250, // top edge of the grass strip (horizon)
  groundScale: 1 / 0.6, // ground.webp is exported at 60%
  house: { x: 300, y: 1380, scale: 0.69 },
  mage: { x: 215, scale: 0.8 }, // stands on the left roof slope
  demonRoof: { x: 432, scale: 0.36 }, // stands on the right roof slope
  hero: { x: 560, y: 1590, scale: 0.82 },
  demonHitScale: 0.79, // demon grows while falling toward the camera
  demonGroundY: 1780, // a missed demon falls past the blade and lands closer to the camera
  headGroundY: 1610, // where the flying head lands
  pxPerMeter: 8,
  // Area the camera always keeps on screen (bottom leaves room for the CTA).
  view: {
    portrait: { x: 40, w: 930, top: 980, bottom: 1990 },
    landscape: { x: 40, w: 930, top: 880, bottom: 1810 },
  },
};

export const TUNING = {
  rounds: 3,

  // Tap 1: mage cast.
  mageCastFps: 16,
  mageCastFrame: 'attack_07', // beam leaves the staff on this frame
  beamMs: 220,

  // Demon fall: seconds from the knock to the sword contact point.
  fallTime: 1.05,
  fallPopVelocity: -200, // initial upward kick (world px/s, negative = up)

  // Tap 2: sword swing (the hero already holds the sword raised).
  swingContactMs: 40, // tap → blade reaches the contact point
  perfectWindowMs: 70,
  goodWindowMs: 170, // early side
  goodLateMs: 100, // late side: the demon reaches the ground ~115 ms after the contact point

  // Round 1 tutorial: slow motion just before the contact point.
  tutorialSlowMo: 0.22,
  tutorialLeadMs: 380,

  hitStopMs: 90,

  // Head flight distance in meters (final value also includes bounces).
  distance: {
    perfect: [250, 320],
    good: [100, 170],
  },
  markerEveryM: 50,

  idleHintMs: 2500,
  resultHoldMs: 900, // pause on the landed head before the camera returns
  cameraReturnMs: 700,
  missDelayMs: 1400,
  endCardFullTapDelayMs: 1500,
};

// Reference size for UI scaling: layouts are designed for this short side.
export const DESIGN_SHORT_SIDE = 720;
