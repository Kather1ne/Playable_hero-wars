// Everything a game designer tweaks between iterations lives here.

export const STORE_URLS = {
  ios: 'https://apps.apple.com/app/id0000000000',
  android: 'https://play.google.com/store/apps/details?id=com.example.game',
};

// Asset keys (file names in /assets without extension, produced from /art).
export const ART = {
  sky: 'bg_sky',
  ground: 'ground',
  groundFill: 'ground_fill',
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
  groundScale: 1, // ground.webp is exported at full source size
  house: { x: 300, y: 1380, scale: 0.345 }, // house.webp is exported at 2x (1040 px tall)
  mage: { x: 215, scale: 0.8 }, // stands on the left roof slope
  demonRoof: { x: 470, scale: 0.36 }, // right edge of the roof; falls straight down from here
  // Same size as the mage and the demon. x is not used: the hero is placed so
  // the blade meets the demon's fall line.
  hero: { y: 1500, scale: 0.44 },
  demonGroundY: 1665, // a missed demon falls past the blade and lands here
  headGroundY: 1530, // where the flying head lands
  pxPerMeter: 8,
  skyParallax: 0.6, // sky and trees scroll at this fraction of the ground's speed (1 = same speed)
  // Area the camera always keeps on screen (bottom leaves room for the CTA).
  view: {
    // Portrait: shifted ~20% right of the scene, so the characters sit left of centre.
    portrait: { x: 136, w: 680, top: 940, bottom: 1780 },
    landscape: { x: -20, w: 780, top: 930, bottom: 1690 },
  },
};

export const TUNING = {
  rounds: 6,

  // Tap 1: mage cast.
  mageCastFps: 16,
  mageCastFrame: 'attack_07', // beam leaves the staff on this frame
  beamMs: 220,

  // Demon fall: seconds from the knock to the sword contact point.
  fallTime: 1.2,
  fallPopVelocity: -150, // initial upward kick (world px/s, negative = up)

  // Tap 2: sword swing (the hero already holds the sword raised).
  swingContactMs: 40, // tap → blade reaches the contact point
  perfectWindowMs: 120,
  goodWindowMs: 280, // early side
  goodLateMs: 190, // late side: limited by the demon reaching the ground (~200 ms after contact)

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
