import Phaser from 'phaser';
import { ART, LAYOUT as L, TUNING as T } from '../config.js';
import { anchorOf, artInfo, castPoint, createAtlasAnims, frameSize, pointOf, setArt } from '../art.js';
import { bus } from '../bus.js';

const lerp = Phaser.Math.Linear;
const clamp = Phaser.Math.Clamp;
const GRAVITY = 1700;
const HEAD_DT = 1 / 240;
const WORLD_LEFT = -1500;
const WORLD_RIGHT = 9000;
const FONT = 'Arial Black, Arial, sans-serif';

// Core loop, per round:
//   tap 1 → mage on the roof casts a beam → demon is knocked off and falls
//   tap 2 → hero strikes; contact timing vs. the demon's arrival decides
//           PERFECT / GOOD (head flies, camera follows, distance) or a miss.
export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create() {
    this.round = 0;
    this.best = 0;
    this.bestFlag = null;
    this.state = 'intro';
    this.ts = 1;
    this.hitStop = 0;
    this.camOffset = 0;

    createAtlasAnims(this, ART.mage, { idle: 8, attack: T.mageCastFps });

    this.scene.launch('Sky');
    this.scene.sendToBack('Sky');
    this.buildWorld();

    this.scene.launch('UI');
    bus.on('tap', this.onTap, this);
    this.events.once('shutdown', () => {
      bus.off('tap', this.onTap, this);
      this.scale.off('resize', this.layout, this);
    });
    this.scale.on('resize', this.layout, this);
    this.layout();

    this.time.delayedCall(300, () => this.startRound());
  }

  // ---------------------------------------------------------------- world

  buildWorld() {
    // Ground: tiled grass strip + flat fill below it, wide enough for long flights.
    const g = artInfo(ART.ground);
    const stripH = g.h * L.groundScale;
    const fill = this.averageColor(ART.ground, g.h - 3);
    this.add.rectangle(WORLD_LEFT, L.groundTop + stripH - 4, WORLD_RIGHT - WORLD_LEFT, 4000, fill).setOrigin(0);
    // Seamless strip laid end to end (plain images: no NPOT tiling issues).
    const tileW = g.w * L.groundScale - 1;
    // Below the strip: its flat middle part, mirrored every other row so the
    // rows join without seams (the first row is flipped to match the strip's bottom).
    const fi = artInfo(ART.groundFill);
    const fillH = fi.h * L.groundScale - 1;
    let row = 0;
    for (let y = L.groundTop + stripH - 14; y < L.groundTop + 1400; y += fillH, row++) {
      for (let x = WORLD_LEFT; x < WORLD_RIGHT; x += tileW) {
        this.add.image(x, y, ART.groundFill).setOrigin(0).setScale(L.groundScale).setFlipY(row % 2 === 0);
      }
    }
    for (let x = WORLD_LEFT; x < WORLD_RIGHT; x += tileW) {
      this.add.image(x, L.groundTop, ART.ground).setOrigin(0).setScale(L.groundScale);
    }

    const h = L.house;
    this.house = setArt(this.add.image(h.x, h.y, ART.house), ART.house).setScale(h.scale).setDepth(5);
    const roof = (name) => pointOf(this.house, ART.house, name);
    this.roof = { left: roof('roofLeft'), peak: roof('roofPeak'), right: roof('roofRight') };

    const ma = anchorOf(ART.mage);
    this.mage = this.add.sprite(L.mage.x, this.roofY(L.mage.x), ART.mage, 'idle_00')
      .setOrigin(ma.x, ma.y).setScale(L.mage.scale).setDepth(10).play(`${ART.mage}:idle`);

    // The demon falls straight down from the roof edge; the hero stands so the
    // blade tip meets the demon's head on that line.
    const hp = L.hero;
    const idle = artInfo(ART.demon);
    this.fallX = L.demonRoof.x + (idle.points.head.x - idle.points.feet.x) * L.demonRoof.scale;
    const strike = artInfo(ART.heroStrike);
    this.heroX = this.fallX - (strike.points.sword.x - strike.origin.x * strike.w) * hp.scale;
    this.add.ellipse(this.heroX, hp.y, 200 * hp.scale, 40 * hp.scale, 0x000000, 0.22).setDepth(19);
    this.hero = setArt(this.add.sprite(this.heroX, hp.y, ART.heroIdle), ART.heroIdle).setScale(hp.scale).setDepth(20);
    this.buildTargetZone();
    this.heroBreath();

    this.buildMarkers();
  }

  /**
   * Glowing ring on the fall line at blade height: shown while the demon
   * falls, turns gold while its head is inside the PERFECT window.
   */
  buildTargetZone() {
    const cp = this.contactPoint();
    this.zone = this.add.graphics().setDepth(18).setPosition(cp.x, cp.y).setVisible(false);
    this.zoneMode = 'off';
  }

  setZone(mode) {
    if (mode === this.zoneMode) return;
    this.zoneMode = mode;
    const z = this.zone;
    this.tweens.killTweensOf(z);
    z.clear();
    if (mode === 'off') {
      z.setVisible(false);
      return;
    }
    const hot = mode === 'hot';
    const color = hot ? 0xffd23d : 0xffffff;
    z.fillStyle(color, hot ? 0.35 : 0.15).fillEllipse(0, 0, 150, 60);
    z.lineStyle(hot ? 8 : 5, color, 0.9).strokeEllipse(0, 0, 150, 60);
    z.setVisible(true).setAlpha(1).setScale(hot ? 1.2 : 1);
    if (!hot) this.tweens.add({ targets: z, scale: 1.1, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** y of the roof surface at world x. */
  roofY(x) {
    const { left, peak, right } = this.roof;
    if (x <= peak.x) return lerp(left.y, peak.y, clamp((x - left.x) / (peak.x - left.x), 0, 1));
    return lerp(peak.y, right.y, clamp((x - peak.x) / (right.x - peak.x), 0, 1));
  }

  averageColor(key, y) {
    const tex = this.textures.get(key).getSourceImage();
    let r = 0, gg = 0, b = 0, n = 0;
    for (let x = 10; x < tex.width; x += Math.floor(tex.width / 24)) {
      const c = this.textures.getPixel(x, y, key);
      if (c && c.alpha > 200) { r += c.red; gg += c.green; b += c.blue; n++; }
    }
    return n ? Phaser.Display.Color.GetColor(r / n, gg / n, b / n) : 0x4caf32;
  }

  heroBreath() {
    this.tweens.killTweensOf(this.hero);
    this.hero.setScale(L.hero.scale);
    this.tweens.add({
      targets: this.hero, scaleY: L.hero.scale * 1.025, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
    });
  }

  /** Distance signs along the flight path. */
  buildMarkers() {
    this.hitX = this.contactPoint().x;
    const y = L.headGroundY - 70;
    for (let m = T.markerEveryM; m <= 500; m += T.markerEveryM) {
      const x = this.hitX + m * L.pxPerMeter;
      const g = this.add.graphics().setDepth(8);
      g.fillStyle(0x6b3f1f).fillRect(x - 6, y - 10, 12, 90);
      g.fillStyle(0x8b5a2b).fillRoundedRect(x - 70, y - 60, 140, 56, 12);
      g.lineStyle(4, 0x4a2a12).strokeRoundedRect(x - 70, y - 60, 140, 56, 12);
      this.add.text(x, y - 32, `${m} m`, { fontFamily: FONT, fontSize: '30px', color: '#fff3d6', resolution: 2 })
        .setOrigin(0.5).setDepth(8);
    }
  }

  /** Fit the view rectangle on screen; the camera keeps its bottom edge. */
  layout() {
    const { width: W, height: H } = this.scale.gameSize;
    const v = W > H ? L.view.landscape : L.view.portrait;
    const cam = this.cameras.main;
    cam.setSize(W, H);
    const z = Math.min(W / v.w, H / (v.bottom - v.top));
    const vw = W / z;
    const vh = H / z;
    this.base = { z, cx: v.x + v.w / 2, cy: v.bottom - vh / 2, vw, vh };
    cam.setZoom(z);
    this.applyCamera();
  }

  applyCamera() {
    const b = this.base;
    this.cameras.main.centerOn(b.cx + this.camOffset, b.cy);
    const top = b.cy - b.vh / 2;
    // Sky bottom (tree line) hides behind the solid part of the grass strip.
    bus.horizon = (L.groundTop + 110 - top) * b.z; // read by SkyScene on create
    bus.camX = this.camOffset * b.z; // camera scroll in screen px, for the sky
    bus.emit('horizon', bus.horizon);
  }

  toScreen(x, y) {
    const b = this.base;
    const left = b.cx + this.camOffset - b.vw / 2;
    const top = b.cy - b.vh / 2;
    return { x: (x - left) * b.z, y: (y - top) * b.z };
  }

  /** Where the blade meets the demon's head (strike frame, world coords). */
  contactPoint() {
    const hp = L.hero;
    const info = artInfo(ART.heroStrike);
    const p = info.points.sword;
    return {
      x: this.heroX + (p.x - info.origin.x * info.w) * hp.scale,
      y: hp.y + (p.y - info.origin.y * info.h) * hp.scale,
    };
  }

  setTimeScale(ts) {
    this.ts = ts;
    this.time.timeScale = ts;
    this.tweens.timeScale = ts;
    this.anims.globalTimeScale = ts;
  }

  // ---------------------------------------------------------------- rounds

  startRound() {
    this.round += 1;
    this.applyCamera(); // also re-sends the horizon to the sky scene
    this.swing = null;
    this.slowmo = false;
    bus.emit('round', this.round, T.rounds);
    this.spawnDemon();
    this.state = 'ready';
    const hand = this.toScreen(this.mage.x + 30, this.mage.y - 60);
    bus.emit('prompt', 'TAP TO CAST!', { delay: this.round === 1 ? 600 : T.idleHintMs, pos: hand });
  }

  endRound() {
    this.headFly?.obj.destroy();
    this.bodyFly?.obj.destroy();
    this.headFly = this.bodyFly = null;
    if (this.round >= T.rounds) {
      this.state = 'end';
      this.scene.stop('UI');
      this.scene.launch('EndCard', { best: this.best });
    } else {
      this.startRound();
    }
  }

  spawnDemon() {
    const r = L.demonRoof;
    const y = this.roofY(r.x);
    this.demon = setArt(this.add.sprite(r.x, y, ART.demon), ART.demon).setScale(0).setDepth(10);
    this.tweens.add({
      targets: this.demon, scale: r.scale, duration: 350, ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.demon, scaleY: r.scale * 1.04, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
      },
    });
    this.burst(r.x, y - 60, 8, 1);
  }

  onTap() {
    if (this.state === 'ready') this.cast();
    else if (this.state === 'falling' && !this.swing) this.startSwing();
  }

  // ---------------------------------------------------------------- tap 1: mage

  cast() {
    this.state = 'casting';
    bus.emit('prompt', null);
    this.mage.play(`${ART.mage}:attack`);
    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      this.fireBeam();
    };
    const onUpdate = (_anim, frame) => {
      if (frame.textureFrame === T.mageCastFrame) fire();
    };
    this.mage.on('animationupdate', onUpdate);
    this.mage.once('animationcomplete', () => {
      this.mage.off('animationupdate', onUpdate);
      fire();
      this.mage.play(`${ART.mage}:idle`);
    });
  }

  fireBeam() {
    const m = this.mage;
    const a = anchorOf(ART.mage);
    const fs = frameSize(ART.mage);
    const cp = castPoint(ART.mage, T.mageCastFrame) ?? { x: fs.w * 0.62, y: fs.h * 0.5 };
    const sx = m.x + (cp.x - a.x * fs.w) * m.scaleX;
    const sy = m.y + (cp.y - a.y * fs.h) * m.scaleY;
    const d = this.demon;
    const tx = d.x;
    const ty = d.y - d.displayHeight * 0.5;

    const beam = this.add.image(sx, sy, ART.beam)
      .setOrigin(0, 0.5).setDepth(15).setBlendMode(Phaser.BlendModes.ADD)
      .setRotation(Math.atan2(ty - sy, tx - sx));
    beam.displayWidth = Phaser.Math.Distance.Between(sx, sy, tx, ty);
    beam.displayHeight = 30;
    this.tweens.add({
      targets: beam, alpha: 0, displayHeight: 6, duration: T.beamMs, ease: 'Quad.easeIn',
      onComplete: () => beam.destroy(),
    });
    this.flashImpact(tx, ty, 0.7, 1.6);
    this.burst(tx, ty, 10, 1);
    this.cameras.main.shake(90, 0.004);
    this.knockDemon();
  }

  knockDemon() {
    const d = this.demon;
    this.tweens.killTweensOf(d);
    setArt(d, ART.demonHit).setDepth(25);
    // Straight down, same size: gravity is picked so the head centre reaches
    // the blade exactly at fallTime.
    const cp = this.contactPoint();
    const idle = artInfo(ART.demon);
    const y1 = cp.y - (idle.points.head.y - idle.points.feet.y) * d.scaleY;
    const tf = T.fallTime;
    const v0 = T.fallPopVelocity;
    const g = (2 * (y1 - d.y - v0 * tf)) / (tf * tf);
    // The demon lands exactly where the late GOOD window ends, i.e. where MISS begins.
    const tl = tf + T.goodLateMs / 1000;
    const groundY = d.y + v0 * tl + 0.5 * g * tl * tl;
    this.fall = { t: 0, y0: d.y, v0, g, groundY };
    this.groundY = groundY; // the body of a cut demon drops to the same line
    this.state = 'falling';
    this.setZone('on');
    bus.emit('prompt', 'TAP TO STRIKE!', { delay: -1 });
  }

  // ---------------------------------------------------------------- tap 2: hero

  startSwing() {
    this.swing = { hitAt: this.fall.t + T.swingContactMs / 1000, resolved: false };
    if (this.slowmo) {
      this.slowmo = false;
      this.setTimeScale(1);
    }
    bus.emit('hint', null);
    bus.emit('prompt', null);
    this.setZone('off');
    this.tweens.killTweensOf(this.hero);
    this.hero.setScale(L.hero.scale);
    setArt(this.hero, ART.heroStrike);
    this.slash();
    this.time.delayedCall(320, () => {
      setArt(this.hero, ART.heroIdle);
      this.heroBreath();
    });
  }

  /** Quick white arc in front of the hero so every swing reads, hit or miss. */
  slash() {
    const cp = this.contactPoint();
    const k = L.hero.scale / 0.82; // arc was drawn for the original hero size
    const g = this.add.graphics().setDepth(30).setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(14 * Math.max(k, 0.7), 0xffffff, 0.9);
    g.beginPath();
    g.arc(cp.x - 120 * k, cp.y + 60 * k, 190 * k, Phaser.Math.DegToRad(-75), Phaser.Math.DegToRad(10));
    g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
  }

  resolveSwing() {
    this.swing.resolved = true;
    const errMs = (this.swing.hitAt - T.fallTime) * 1000;
    const a = Math.abs(errMs);
    const late = errMs >= 0;
    const goodLimit = late ? T.goodLateMs : T.goodWindowMs;
    const perfectLimit = late ? T.perfectLateMs : T.perfectWindowMs;
    const grade = a <= perfectLimit ? 'perfect' : a <= goodLimit ? 'good' : null;
    const cp = this.contactPoint();
    if (!grade) {
      this.popup(errMs < 0 ? 'TOO EARLY!' : 'TOO LATE!', '#ff5a5a', cp.x - 60, cp.y - 120);
      return;
    }
    this.decapitate(grade);
  }

  decapitate(grade) {
    this.state = 'flight';
    const perfect = grade === 'perfect';
    const d = this.demon;
    const ds = d.scaleX;
    const cp = this.contactPoint();

    // Hit-stop + shake + flash: the "crunch" of the hit.
    this.hitStop = T.hitStopMs;
    this.setTimeScale(0);
    this.cameras.main.shake(perfect ? 200 : 140, perfect ? 0.014 : 0.008);
    if (perfect) this.cameras.main.flash(90, 255, 255, 255);
    this.flashImpact(cp.x, cp.y, 1, perfect ? 3 : 2.2);
    this.burst(cp.x, cp.y, perfect ? 18 : 10, 1.4);

    // Swap the falling demon for body + head (same source canvas, so they line up).
    const idle = artInfo(ART.demon);
    const feetX = d.x;
    const feetY = d.y;
    const hx = feetX + (idle.points.head.x - idle.points.feet.x) * ds;
    const hy = feetY + (idle.points.head.y - idle.points.feet.y) * ds;
    const head = setArt(this.add.image(hx, hy, ART.demonHead), ART.demonHead).setScale(ds).setDepth(40);
    const body = setArt(this.add.image(feetX, feetY, ART.demonBody), ART.demonBody).setScale(ds).setDepth(24);
    d.destroy();

    // Head: ballistic flight aimed at the target distance; bounces add the rest.
    const [lo, hi] = T.distance[grade];
    // Pick the launch speed so the head comes to rest exactly at the rolled distance.
    const target = Phaser.Math.FloatBetween(lo, hi);
    const tf = 0.75 + (target * 0.7) / 380; // first-arc air time grows with distance
    const vy = (L.headGroundY - hy - 0.5 * GRAVITY * tf * tf) / tf;
    const perUnitVx = this.simulateHeadDistance(hy, vy);
    const vx = (target * L.pxPerMeter - (hx - this.hitX)) / perUnitVx;
    this.headFly = { obj: head, vx, vy, spin: perfect ? 15 : 10, trail: 0, bounces: 0, done: false };
    this.bodyFly = { obj: body, vx: 160, vy: -300, spin: 4, landed: false };

    this.popup(perfect ? 'PERFECT!' : 'GOOD!', perfect ? '#ffd23d' : '#8cf06a', cp.x - 40, cp.y - 150);
    this.grade = grade;
    bus.emit('flight', true);
  }

  /** Head came to rest: flag, best, then the camera returns. */
  headLanded() {
    const o = this.headFly.obj;
    const meters = Math.max(0, Math.round((o.x - this.hitX) / L.pxPerMeter));
    const isBest = meters > this.best;
    this.best = Math.max(this.best, meters);
    this.plantFlag(o.x, meters, isBest); // pole right where the head stopped (drawn behind it)
    bus.emit('distance', meters, this.best, this.grade);
    this.state = 'result';
    this.time.delayedCall(T.resultHoldMs, () => {
      this.tweens.add({
        targets: this, camOffset: 0, duration: T.cameraReturnMs, ease: 'Cubic.easeInOut',
        onUpdate: () => this.applyCamera(),
        onComplete: () => this.endRound(),
      });
    });
  }

  plantFlag(x, meters, isBest) {
    const y = L.headGroundY + 20;
    const color = isBest ? 0xffc83d : 0xe8483b;
    const c = this.add.container(x, y).setDepth(12);
    const g = this.add.graphics();
    g.fillStyle(0x3b2a1a).fillRect(-4, -170, 8, 170);
    g.fillStyle(color).fillTriangle(4, -170, 4, -110, 90, -140);
    const t = this.add.text(0, -196, `${meters} m`, {
      fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#1a1030', strokeThickness: 6, resolution: 2,
    }).setOrigin(0.5);
    c.add([g, t]);
    c.setScale(1, 0);
    this.tweens.add({ targets: c, scaleY: 1, duration: 260, ease: 'Back.easeOut' });
    if (isBest) {
      this.bestFlag?.destroy();
      this.bestFlag = c;
    } else {
      this.tweens.add({ targets: c, alpha: 0.6, delay: 1500, duration: 400 });
    }
  }

  landMiss() {
    this.state = 'result';
    if (this.slowmo) {
      this.slowmo = false;
      this.setTimeScale(1);
    }
    bus.emit('hint', null);
    bus.emit('prompt', null);
    this.setZone('off');
    const d = this.demon;
    d.setRotation(0);
    this.cameras.main.shake(120, 0.006);
    this.burst(d.x, d.y - 10, 8, 1);
    this.tweens.add({ targets: d, scaleY: d.scaleY * 0.8, duration: 90, yoyo: true });
    this.tweens.add({ targets: d, alpha: 0, delay: 700, duration: 300 });
    this.popup('MISS!', '#ff5a5a', d.x, d.y - d.displayHeight - 30);
    bus.emit('distance', 0, this.best, null);
    this.time.delayedCall(T.missDelayMs, () => {
      d.destroy();
      this.endRound();
    });
  }

  // ---------------------------------------------------------------- update

  update(_time, delta) {
    if (this.hitStop > 0) {
      this.hitStop -= delta;
      if (this.hitStop > 0) return;
      this.setTimeScale(1);
    }
    const dt = (delta / 1000) * this.ts;
    if (this.state === 'falling') this.updateFall(dt);
    if (this.headFly && !this.headFly.done) {
      // Same fixed step as simulateHeadDistance, so the head stops exactly where aimed.
      const h = this.headFly;
      h.acc = (h.acc ?? 0) + dt;
      while (h.acc >= HEAD_DT && !h.done) {
        h.acc -= HEAD_DT;
        this.stepHead(HEAD_DT);
      }
      if (this.headFly) this.followHead();
    }
    if (this.bodyFly) this.updateBody(dt);
  }

  updateFall(dt) {
    const f = this.fall;
    const d = this.demon;
    f.t += dt;
    const t = f.t;
    const y = f.y0 + f.v0 * t + 0.5 * f.g * t * t;
    d.y = Math.min(y, f.groundY);
    if (!this.swing) {
      const err = (t + T.swingContactMs / 1000 - T.fallTime) * 1000; // if tapped now
      const inPerfect = err < 0 ? -err <= T.perfectWindowMs : err <= T.perfectLateMs;
      this.setZone(inPerfect ? 'hot' : 'on');
    }

    // Round 1 tutorial: slow motion and a hand right before contact.
    if (this.round === 1 && !this.swing && !this.slowmo && t >= T.fallTime - T.tutorialLeadMs / 1000) {
      this.slowmo = true;
      this.setTimeScale(T.tutorialSlowMo);
      const p = this.contactPoint();
      bus.emit('hint', this.toScreen(p.x - 40, p.y + 60));
    }

    if (this.swing && !this.swing.resolved && t >= this.swing.hitAt) this.resolveSwing();
    if (this.state !== 'falling') return;

    const pending = this.swing && !this.swing.resolved;
    if (y >= f.groundY && !pending) this.landMiss();
  }

  /**
   * Horizontal distance the head travels (arc + bounces + roll) per 1 px/s of
   * launch speed. Air time doesn't depend on vx, so distance is linear in vx.
   */
  simulateHeadDistance(y0, vy0) {
    const dt = HEAD_DT;
    let x = 0, y = y0, vx = 1, vy = vy0, bounces = 0;
    while (bounces < 3) {
      x += vx * dt;
      y += vy * dt;
      vy += GRAVITY * dt;
      if (y > L.headGroundY && vy > 0) {
        y = L.headGroundY;
        bounces += 1;
        vy *= -0.38;
        vx *= 0.55;
      }
    }
    return x + vx / Math.log(1 / 0.04); // exponential roll-out
  }

  stepHead(dt) {
    const h = this.headFly;
    const o = h.obj;
    o.x += h.vx * dt;
    if (h.rolling) {
      // Roll to a stop.
      h.vx *= Math.pow(0.04, dt);
      o.rotation += (h.vx / 80) * dt;
      if (Math.abs(h.vx) < 25) {
        h.done = true;
        this.headLanded();
      }
    } else {
      o.y += h.vy * dt;
      h.vy += GRAVITY * dt;
      o.rotation += h.spin * dt;
      if (o.y > L.headGroundY && h.vy > 0) {
        o.y = L.headGroundY;
        h.bounces += 1;
        if (h.bounces === 1) this.cameras.main.shake(100, 0.005);
        this.burst(o.x, o.y + 20, 5, 0.8);
        h.vy *= -0.38;
        h.vx *= 0.55;
        h.spin *= 0.55;
        if (h.bounces >= 3) h.rolling = true;
      }
    }

    h.trail -= dt;
    if (h.trail <= 0 && h.bounces === 0) {
      h.trail = 0.022;
      const c = this.add.circle(o.x, o.y, 40 * o.scaleX, 0xffffff, 0.5).setDepth(39);
      this.tweens.add({ targets: c, alpha: 0, scale: 0.2, duration: 280, onComplete: () => c.destroy() });
    }
  }

  /** Camera follows the head to the right; live distance in the HUD. */
  followHead() {
    const o = this.headFly.obj;
    const b = this.base;
    this.camOffset = Math.max(this.camOffset, o.x - (b.cx + b.vw * 0.1));
    this.applyCamera();
    bus.emit('meters', Math.max(0, Math.round((o.x - this.hitX) / L.pxPerMeter)));
  }

  updateBody(dt) {
    const b = this.bodyFly;
    if (b.landed) return;
    const o = b.obj;
    o.x += b.vx * dt;
    o.y += b.vy * dt;
    b.vy += GRAVITY * dt;
    o.rotation += b.spin * dt;
    if (o.y >= this.groundY && b.vy > 0) {
      o.y = this.groundY;
      b.landed = true;
      this.tweens.add({ targets: o, rotation: 1.45, duration: 120 });
      this.tweens.add({ targets: o, alpha: 0, delay: 800, duration: 300 });
      this.burst(o.x, o.y - 10, 6, 0.8);
    }
  }

  // ---------------------------------------------------------------- fx helpers

  flashImpact(x, y, from, to) {
    const fx = this.add.image(x, y, ART.impact).setDepth(45).setBlendMode(Phaser.BlendModes.ADD).setScale(from);
    this.tweens.add({ targets: fx, scale: to, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => fx.destroy() });
  }

  burst(x, y, n, scale) {
    for (let i = 0; i < n; i++) {
      const p = this.add.image(x, y, ART.particle).setDepth(46).setBlendMode(Phaser.BlendModes.ADD).setScale(scale * 2);
      const ang = Math.random() * Math.PI * 2;
      const dist = Phaser.Math.Between(60, 160) * scale;
      this.tweens.add({
        targets: p, x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist, alpha: 0, scale: 0.3,
        duration: Phaser.Math.Between(300, 500), ease: 'Quad.easeOut', onComplete: () => p.destroy(),
      });
    }
  }

  popup(text, color, x, y) {
    bus.emit('popup', text, color, this.toScreen(x, y));
  }
}
