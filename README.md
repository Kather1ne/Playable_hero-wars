# Playable

Playable ad prototype: one self-contained `index.html`, MRAID-ready.

**Stack:** Phaser 4, Vite, `vite-plugin-singlefile`.

## Commands

```bash
npm install
npm run art      # art/ → assets/ (runs automatically before dev and build)
npm run dev      # local dev server with hot reload (also reachable from a phone on the same Wi-Fi)
npm run build    # dist/index.html + size report against ad network limits
npm run preview  # serve the built file
```

## Gameplay

Two taps per round, 6 rounds, then the end card:
1. **Tap 1:** the mage on the roof casts a beam, and the demon is knocked off the roof and falls straight down.
2. **Tap 2:** the hero strikes. The hero already holds the sword raised, so the blade lands right on the tap. A ring on the fall line marks the hit zone and turns gold in the PERFECT window. Timing against the demon's arrival gives PERFECT or GOOD (the head flies off, the camera follows it past distance signs, a flag marks where it stops) or TOO EARLY / TOO LATE / MISS.

Round 1 adds slow motion and a hand hint right before contact. The best throw keeps a gold flag.

## Art pipeline

- `art/`: raw sources at any size (AI renders, PNG/WebP). This is what you edit.
- `scripts/prepare-art.js` trims empty borders, scales each group to a target height and writes WebP to `assets/` plus `assets/art.json`: size, origin (feet / pivot) and named points (head centre, sword point, roof line) in output pixels.
- Images that share a source canvas (demon idle/hit/body/head, hero windup/strike) are scaled as a group, so body + head line up with the idle pose.
- `assets/` is generated and not committed.

## Structure

| Path | What |
|---|---|
| `src/config.js` | Store links, asset keys, world layout, tuning: timing windows, fall time, distances |
| `src/ad/sdk.js` | Ad network adapter: MRAID, ironSource DAPI, Meta, Google, plain browser |
| `src/assets.js`, `src/art.js` | Auto-load `/assets`; read `art.json` points and origins |
| `src/scenes/SkyScene.js` | Static sky behind the world, aligned to the horizon |
| `src/scenes/GameScene.js` | World, camera fit and follow, two-tap loop, hit feel, head flight |
| `src/scenes/UIScene.js` | HUD: prompts, hand hint, round/best, live distance, install button |
| `src/scenes/EndCardScene.js` | Best distance + PLAY NOW |

## Ad requirements covered

- Single HTML file, every asset inlined, no external requests (the build checks this).
- Starts only when the ad is ready and visible, and pauses and mutes when hidden.
- An install button is always on screen; the end card opens the store.
- Fills any container, portrait or landscape.
