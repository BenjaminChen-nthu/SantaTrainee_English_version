// LevelMechanics.js - 1:1 port of src/gameplay/LevelMechanics.hpp
// Modular hook class for Level 1~6 country-specific mechanics:
//   - Level 1 (northpole): Organic Aurora Borealis Tailwind
//   - Level 3 (taipei):    Taipei 101 New Year Firework Burst Zones
//   - Level 4 (alps):      Icy Cavern Roof + Scroll-Synced 2s Wind Vortex + Paired Aimed Icicle Shards
//   - Level 5 (london):    Big Ben Golden Chime Wave
//   - Level 6 (newyork):   Times Square Countdown (5->1->Happy New Year!) + Confetti

import {
  clamp,
  rgb,
  rgba,
  rgbaf,
  getLineHeight,
  drawText,
  fillCircle,
  strokeCircle,
  fillTriangle,
  drawLine,
} from '../core/UiHelpers.js';

const SPIKE_HEIGHTS = [108.0, 68.0, 124.0, 76.0, 114.0, 62.0];

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const nearX = clamp(cx, rx, rx + rw);
  const nearY = clamp(cy, ry, ry + rh);
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy <= r * r;
}

function drawCrystalShard(g, cx, cy, angleRad, len, halfW) {
  g.save();
  g.translate(cx, cy);
  g.rotate(angleRad);

  fillTriangle(g, -len * 0.45, -halfW, -len * 0.45, halfW, len * 0.55, 0, rgb(138, 222, 252));
  fillTriangle(g, -len * 0.45, -halfW, -len * 0.45, 0, len * 0.55, 0, rgb(224, 248, 255));
  fillTriangle(g, -len * 0.45, -halfW, -len * 0.62, 0, -len * 0.45, halfW, rgb(176, 234, 255));
  drawLine(g, -len * 0.45, -halfW, len * 0.55, 0, rgb(255, 255, 255), 2.0);
  drawLine(g, -len * 0.45, halfW, len * 0.55, 0, rgb(76, 162, 214), 2.0);

  g.restore();
}

export class LevelMechanics {
  constructor() {
    this.levelId = 1;
    this.theme = 'northpole';

    this.deterministicMode = false;
    this.worldRngState = 20261225 >>> 0;
    this.fxRngState = 135792468 >>> 0;
    this.pendingSfx = '';
    this.cachedScrollSpeed = 266.0;
    this.cachedBgScrollX = 0.0;

    // L1: Aurora Tailwind
    this.auroraIntervalSec = 7.5;
    this.auroraWidth = 360.0;
    this.auroraHeight = 118.0;
    this.auroraSpeedMult = 1.45;
    this.auroraPushVx = 135.0;
    this.auroraScrollFactor = 0.78;
    this.nextAuroraTimer = 2.6;
    this.sleighInAurora = false;
    this.auroras = [];
    this.starSparks = [];

    // L3: Taipei 101 Firework Zones
    this.fireworkIntervalSec = 5.0;
    this.fireworkWarnSec = 1.0;
    this.fireworkActiveSec = 0.85;
    this.fireworkRadius = 82.0;
    this.fireworkHpDamage = 1;
    this.nextFireworkTimer = 3.2;
    this.lastFireworkZone = -1;
    this.fireworks = [];

    // L4: Alpine Wind Vortex + Paired Icicle Shards
    this.vortexIntervalSec = 6.4;
    this.vortexRadius = 88.0;
    this.vortexTrapSec = 2.0;
    this.vortexImmuneSec = 1.5;
    this.vortexGiftForce = 320.0;
    this.vortexScrollFactor = 0.62;
    this.icicleShardWarnSec = 0.72;
    this.icicleShardSpeed = 640.0;
    this.icicleShardAimJitter = 38.0;
    this.icicleShardHpDamage = 1;
    this.nextVortexTimer = 3.2;
    this.vortexTrapTimer = 0.0;
    this.vortexImmuneTimer = 0.0;
    this.trappedCenterX = 0.0;
    this.trappedCenterY = 0.0;
    this.trappedSpinDir = 1.0;
    this.vortices = [];

    // L5: London Big Ben Golden Chime Wave
    this.bigbenClockU = 0.2072;
    this.bigbenClockV = 0.4074;
    this.chimeIntervalSec = 6.0;
    this.chimeWarnSec = 1.0;
    this.chimeMaxRadius = 250.0;
    this.chimeSpeed = 275.0;
    this.chimeThickness = 22.0;
    this.chimeHpDamage = 1;
    this.nextChimeTimer = 2.6;
    this.chimes = [];

    // L6: New York Times Square Countdown & Confetti
    this.nyConfettiIntervalSec = 4.2;
    this.nyConfettiBurstCount = 30;
    this.nyHappyNewYearSec = 0.85;
    this.nextConfettiTimer = 1.8;
    this.lastCountdownStage = 99;
    this.countdownFadeTimer = 0.0;
    this.countdownFadeDur = 1.0;
    this.countdownDisplayText = '';
    this.countdownIsHappyNewYear = false;
    this.confetti = [];
  }

  nextWorldRandInt() {
    if (this.deterministicMode) {
      this.worldRngState = (Math.imul(this.worldRngState, 1664525) + 1013904223) >>> 0;
      return (this.worldRngState >>> 16) & 0x7fff;
    }
    return Math.floor(Math.random() * 32768);
  }

  nextFxRandInt() {
    if (this.deterministicMode) {
      this.fxRngState = (Math.imul(this.fxRngState, 1664525) + 1013904223) >>> 0;
      return (this.fxRngState >>> 16) & 0x7fff;
    }
    return Math.floor(Math.random() * 32768);
  }

  randRange(a, b) {
    const u = this.deterministicMode ? this.nextWorldRandInt() / 32767.0 : Math.random();
    return a + u * (b - a);
  }

  fxRandRange(a, b) {
    const u = this.deterministicMode ? this.nextFxRandInt() / 32767.0 : Math.random();
    return a + u * (b - a);
  }

  setSeed(seed, deterministic) {
    this.deterministicMode = !!deterministic;
    this.worldRngState = (seed >>> 0) !== 0 ? (seed >>> 0) : (20261225 >>> 0);
    this.fxRngState = (this.worldRngState ^ 0x5a3c9617) >>> 0;
  }

  consumePendingSfx() {
    const out = this.pendingSfx;
    this.pendingSfx = '';
    return out;
  }

  init(lvlId, lvlTheme, lvCfg) {
    this.levelId = lvlId;
    this.theme = lvlTheme;
    const g = (k, def) => (lvCfg && lvCfg[k] !== undefined ? Number(lvCfg[k]) : def);

    this.auroraIntervalSec = g('aurora_interval_sec', 7.5);
    this.auroraWidth = g('aurora_width', 360.0);
    this.auroraHeight = g('aurora_height', 118.0);
    this.auroraSpeedMult = g('aurora_speed_mult', 1.45);
    this.auroraPushVx = g('aurora_push_vx', 135.0);
    this.auroraScrollFactor = g('aurora_scroll_factor', 0.78);

    this.fireworkIntervalSec = g('firework_interval_sec', 5.0);
    this.fireworkWarnSec = g('firework_warn_sec', 1.0);
    this.fireworkActiveSec = g('firework_active_sec', 0.85);
    this.fireworkRadius = g('firework_radius', 82.0);
    this.fireworkHpDamage = Math.round(g('firework_hp_damage', 1));

    this.vortexIntervalSec = g('vortex_interval_sec', 6.4);
    this.vortexRadius = g('vortex_radius', 88.0);
    this.vortexTrapSec = g('vortex_trap_sec', 2.0);
    this.vortexImmuneSec = g('vortex_immune_sec', 1.5);
    this.vortexGiftForce = g('vortex_gift_force', 320.0);
    this.vortexScrollFactor = g('vortex_scroll_factor', 0.62);
    this.icicleShardWarnSec = g('icicle_shard_warn_sec', 0.72);
    this.icicleShardSpeed = g('icicle_shard_speed', 640.0);
    this.icicleShardAimJitter = g('icicle_shard_aim_jitter_px', 38.0);
    this.icicleShardHpDamage = Math.round(g('icicle_shard_hp_damage', 1));

    this.bigbenClockU = g('bigben_clock_u', 0.2072);
    this.bigbenClockV = g('bigben_clock_v', 0.4074);
    this.chimeIntervalSec = g('chime_interval_sec', 6.0);
    this.chimeWarnSec = g('chime_warn_sec', 1.0);
    this.chimeMaxRadius = g('chime_max_radius', 250.0);
    this.chimeSpeed = g('chime_speed', 275.0);
    this.chimeThickness = g('chime_thickness', 22.0);
    this.chimeHpDamage = Math.round(g('chime_hp_damage', 1));

    this.nyConfettiIntervalSec = g('ny_confetti_interval_sec', 4.2);
    this.nyConfettiBurstCount = Math.round(g('ny_confetti_burst_count', 30));
    this.nyHappyNewYearSec = g('ny_happy_new_year_sec', 0.85);

    this.reset();
  }

  clearHazardsOnly() {
    this.fireworks = [];
    this.vortices = [];
    this.vortexTrapTimer = 0.0;
    this.chimes = [];
  }

  clearDestructiblesInRadius(ox, oy, radius) {
    const clearedPts = [];
    for (const vx of this.vortices) {
      if (vx.shardState === 'Spent') continue;
      const dist = Math.hypot(vx.shardX - ox, vx.shardY - oy);
      if (dist <= radius) {
        vx.shardState = 'Spent';
        clearedPts.push([vx.shardX, vx.shardY]);
      }
    }
    return clearedPts;
  }

  reset() {
    this.pendingSfx = '';

    this.auroras = [];
    this.starSparks = [];
    this.sleighInAurora = false;
    this.nextAuroraTimer = 2.6;

    this.fireworks = [];
    this.nextFireworkTimer = 3.2;
    this.lastFireworkZone = -1;

    this.vortices = [];
    this.nextVortexTimer = 3.2;
    this.vortexTrapTimer = 0.0;
    this.vortexImmuneTimer = 0.0;

    this.chimes = [];
    this.nextChimeTimer = 2.6;

    this.confetti = [];
    this.nextConfettiTimer = 1.8;
    this.lastCountdownStage = 99;
    this.countdownFadeTimer = 0.0;
    this.countdownFadeDur = 1.0;
    this.countdownDisplayText = '';
    this.countdownIsHappyNewYear = false;
  }

  populateFireworkParticles(fw) {
    fw.particles = [];
    const palette = [
      [255, 224, 72],
      [255, 86, 148],
      [76, 232, 255],
      [255, 146, 52],
      [122, 255, 168],
    ];
    const count = 28;
    for (let i = 0; i < count; i++) {
      const baseAng = (i / count) * 6.2831853;
      fw.particles.push({
        angle: baseAng + this.fxRandRange(-0.1, 0.1),
        speed: fw.radius * this.fxRandRange(0.75, 1.38),
        size: this.fxRandRange(3.0, 6.0),
        rgb: palette[(i + this.nextFxRandInt()) % 5],
      });
    }
  }

  spawnConfettiBurst(viewW, count, explosive = false) {
    const palette = [
      rgb(255, 222, 68),
      rgb(255, 82, 148),
      rgb(66, 226, 255),
      rgb(112, 255, 168),
      rgb(255, 152, 58),
      rgb(212, 128, 255),
    ];
    for (let i = 0; i < count; i++) {
      if (this.confetti.length >= 190) break;
      this.confetti.push({
        x: this.fxRandRange(16.0, viewW - 16.0),
        y: explosive ? this.fxRandRange(-40.0, 180.0) : this.fxRandRange(-24.0, 88.0),
        vx: explosive ? this.fxRandRange(-140.0, 110.0) : this.fxRandRange(-85.0, -24.0),
        vy: explosive ? this.fxRandRange(95.0, 220.0) : this.fxRandRange(72.0, 148.0),
        w: this.fxRandRange(7.5, 13.0),
        h: this.fxRandRange(4.5, 7.5),
        phase: this.fxRandRange(0.0, 6.2831853),
        col: palette[this.nextFxRandInt() % 6],
      });
    }
  }

  alpsIcyRoofBottomAt(screenX) {
    const segW = 64.0;
    const period = segW * 6.0;
    const worldX = screenX + this.cachedBgScrollX;
    let modX = worldX % period;
    if (modX < 0.0) modX += period;
    const idx = Math.floor(modX / segW) % 6;
    const localX = modX - idx * segW;
    const distFromCenter = Math.abs(localX - segW * 0.5) / (segW * 0.5);
    const baseH = 34.0;
    return baseH + (SPIKE_HEIGHTS[idx] - baseH) * Math.max(0.0, 1.0 - distFromCenter);
  }

  update(dt, activeScrollSpeed, sceneTime, viewW, screenH, remainingSec = 60.0, bgScrollX = 0.0, bgTileW = 1280.0) {
    this.cachedScrollSpeed = activeScrollSpeed;
    this.cachedBgScrollX = bgScrollX;

    // Level 1: Aurora Tailwind
    if (this.theme === 'northpole') {
      this.nextAuroraTimer -= dt;
      if (this.nextAuroraTimer <= 0.0) {
        this.auroras.push({
          x: viewW + 40.0,
          y: this.randRange(96.0, Math.min(176.0, screenH * 0.25)),
          w: this.auroraWidth,
          h: Math.min(this.auroraHeight, 104.0),
          phase: this.randRange(0.0, 6.2831853),
        });
        this.nextAuroraTimer = this.auroraIntervalSec * this.randRange(0.85, 1.15);
      }
      for (const ab of this.auroras) {
        ab.x -= activeScrollSpeed * this.auroraScrollFactor * dt;
      }
      this.auroras = this.auroras.filter((ab) => ab.x + ab.w >= -60.0);

      for (const sp of this.starSparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      this.starSparks = this.starSparks.filter((s) => s.life > 0.0);
    }

    // Level 3: Taipei 101 Firework Zones
    if (this.theme === 'taipei') {
      this.nextFireworkTimer -= dt;
      if (this.nextFireworkTimer <= 0.0) {
        let zone = this.nextWorldRandInt() % 3;
        if (zone === this.lastFireworkZone) {
          zone = (zone + 1 + (this.nextWorldRandInt() % 2)) % 3;
        }
        this.lastFireworkZone = zone;
        const zMin = zone === 0 ? 0.16 : zone === 1 ? 0.42 : 0.66;
        const zMax = zone === 0 ? 0.36 : zone === 1 ? 0.60 : 0.85;

        const fw = {
          x: this.randRange(viewW * zMin, viewW * zMax),
          y: this.randRange(136.0, Math.min(330.0, screenH * 0.47)),
          radius: this.fireworkRadius,
          timer: this.fireworkWarnSec,
          maxTimer: this.fireworkWarnSec,
          active: false,
          hpDamage: this.fireworkHpDamage,
          particles: [],
        };
        this.fireworks.push(fw);

        if (this.nextWorldRandInt() % 100 < 35) {
          const zone2 = (zone + 1 + (this.nextWorldRandInt() % 2)) % 3;
          const z2Min = zone2 === 0 ? 0.16 : zone2 === 1 ? 0.42 : 0.66;
          const z2Max = zone2 === 0 ? 0.36 : zone2 === 1 ? 0.60 : 0.85;
          const fw2 = {
            x: this.randRange(viewW * z2Min, viewW * z2Max),
            y: this.randRange(136.0, Math.min(330.0, screenH * 0.47)),
            radius: this.fireworkRadius,
            timer: this.fireworkWarnSec + 0.35,
            maxTimer: this.fireworkWarnSec + 0.35,
            active: false,
            hpDamage: this.fireworkHpDamage,
            particles: [],
          };
          this.fireworks.push(fw2);
        }

        this.nextFireworkTimer = this.fireworkIntervalSec * this.randRange(0.84, 1.14);
      }

      for (const fw of this.fireworks) {
        fw.x -= activeScrollSpeed * 0.25 * dt;
        fw.timer -= dt;
        if (!fw.active && fw.timer <= 0.0) {
          fw.active = true;
          fw.timer = this.fireworkActiveSec;
          fw.maxTimer = this.fireworkActiveSec;
          this.populateFireworkParticles(fw);
          this.pendingSfx = 'sfx_firework_boom';
        }
      }
      this.fireworks = this.fireworks.filter((fw) => !(fw.active && fw.timer <= 0.0));
    }

    // Level 4: Alpine Wind Vortex + Paired Hanging Icicle Shard
    if (this.theme === 'alps') {
      if (this.vortexImmuneTimer > 0.0) {
        this.vortexImmuneTimer = Math.max(0.0, this.vortexImmuneTimer - dt);
      }
      if (this.vortexTrapTimer > 0.0) {
        this.vortexTrapTimer -= dt;
        if (this.vortexTrapTimer <= 0.0) {
          this.vortexTrapTimer = 0.0;
          this.vortexImmuneTimer = this.vortexImmuneSec;
        }
      }
      this.nextVortexTimer -= dt;
      if (this.nextVortexTimer <= 0.0) {
        const vxX = viewW + this.vortexRadius + 30.0;
        const vxY = this.randRange(176.0, Math.min(355.0, screenH * 0.52));
        const shardX = vxX + this.randRange(-26.0, 34.0);
        const shardY = 30.0;
        this.vortices.push({
          x: vxX,
          y: vxY,
          radius: this.vortexRadius,
          phase: this.randRange(0.0, 6.2831853),
          spinDir: this.nextWorldRandInt() % 2 === 0 ? 1.0 : -1.0,
          shardState: 'Hanging',
          shardX,
          shardY,
          shardVx: 0.0,
          shardVy: 0.0,
          shardAngle: Math.atan2(vxY - shardY, vxX - shardX),
          shardWarnTimer: 0.0,
          shardTargetX: 0.0,
          shardTargetY: 0.0,
        });
        this.nextVortexTimer = this.vortexIntervalSec * this.randRange(0.84, 1.14);
      }

      const driftDx = activeScrollSpeed * this.vortexScrollFactor * dt;
      for (const vx of this.vortices) {
        vx.x -= driftDx;
        vx.phase += dt * 4.8 * vx.spinDir;

        if (vx.shardState === 'Hanging') {
          vx.shardX -= driftDx;
          vx.shardAngle = Math.atan2(vx.y - vx.shardY, vx.x - vx.shardX);
        } else if (vx.shardState === 'Warning') {
          vx.shardX -= driftDx;
          vx.shardTargetX -= driftDx;
          vx.shardAngle = Math.atan2(vx.shardTargetY - vx.shardY, vx.shardTargetX - vx.shardX);
          vx.shardWarnTimer -= dt;
          if (vx.shardWarnTimer <= 0.0) {
            vx.shardState = 'Flying';
            const dx = vx.shardTargetX - vx.shardX;
            const dy = vx.shardTargetY - vx.shardY;
            const len = Math.max(1.0, Math.hypot(dx, dy));
            vx.shardVx = (dx / len) * this.icicleShardSpeed;
            vx.shardVy = (dy / len) * this.icicleShardSpeed;
          }
        } else if (vx.shardState === 'Flying') {
          vx.shardX += vx.shardVx * dt;
          vx.shardY += vx.shardVy * dt;
          if (vx.shardX < -100.0 || vx.shardX > viewW + 120.0 || vx.shardY > screenH + 80.0) {
            vx.shardState = 'Spent';
          }
        }
      }
      this.vortices = this.vortices.filter(
        (vx) => !(vx.x + vx.radius < -80.0 && (vx.shardState === 'Hanging' || vx.shardState === 'Spent'))
      );
    }

    // Level 5: London Big Ben Golden Chime Wave
    if (this.theme === 'london') {
      this.nextChimeTimer -= dt;
      if (this.nextChimeTimer <= 0.0 && bgTileW > 1.0) {
        const firstTile = Math.floor(bgScrollX / bgTileW);
        const startX = -(bgScrollX - firstTile * bgTileW);
        let chosenX = -1.0;
        const clockY = this.bigbenClockV * screenH;

        for (let i = 0; startX + i * bgTileW < viewW + bgTileW; i++) {
          const tileIdx = firstTile + i;
          const tileX = startX + i * bgTileW;
          const localU = tileIdx & 1 ? 1.0 - this.bigbenClockU : this.bigbenClockU;
          const cx = tileX + localU * bgTileW;
          if (cx >= viewW * 0.18 && cx <= viewW * 0.88) {
            let tooClose = false;
            for (const existing of this.chimes) {
              if (Math.abs(existing.x - cx) < 120.0) {
                tooClose = true;
                break;
              }
            }
            if (!tooClose) {
              chosenX = cx;
              break;
            }
          }
        }

        if (chosenX > 0.0) {
          this.chimes.push({
            x: chosenX,
            y: clockY,
            warnTimer: this.chimeWarnSec,
            maxWarnTimer: this.chimeWarnSec,
            radius: 18.0,
            maxRadius: this.chimeMaxRadius,
            speed: this.chimeSpeed,
            thickness: this.chimeThickness,
            active: false,
            hpDamage: this.chimeHpDamage,
          });
          this.nextChimeTimer = this.chimeIntervalSec * this.randRange(0.86, 1.12);
        } else {
          this.nextChimeTimer = 0.25;
        }
      }

      for (const cw of this.chimes) {
        cw.x -= activeScrollSpeed * 0.35 * dt;
        if (!cw.active) {
          cw.warnTimer -= dt;
          if (cw.warnTimer <= 0.0) {
            cw.active = true;
            cw.radius = 20.0;
            this.pendingSfx = 'sfx_bigben_chime';
          }
        } else {
          cw.radius += cw.speed * dt;
        }
      }
      this.chimes = this.chimes.filter((cw) => !(cw.active && cw.radius > cw.maxRadius));
    }

    // Level 6: New York Times Square Countdown + Confetti
    if (this.theme === 'newyork') {
      this.nextConfettiTimer -= dt;
      if (this.nextConfettiTimer <= 0.0) {
        this.spawnConfettiBurst(viewW, this.nyConfettiBurstCount, false);
        this.nextConfettiTimer = this.nyConfettiIntervalSec * this.randRange(0.8, 1.15);
      }

      const totalWin = this.nyHappyNewYearSec + 5.0;
      if (remainingSec <= totalWin) {
        const stage =
          remainingSec > this.nyHappyNewYearSec
            ? clamp(Math.ceil(remainingSec - this.nyHappyNewYearSec), 1, 5)
            : 0;
        if (stage < this.lastCountdownStage) {
          this.lastCountdownStage = stage;
          if (stage >= 1 && stage <= 5) {
            this.countdownDisplayText = String(stage);
            this.countdownIsHappyNewYear = false;
            this.countdownFadeDur = 1.0;
            this.countdownFadeTimer = 1.0;
            this.pendingSfx = `sfx_ny_count_${stage}`;
            this.spawnConfettiBurst(viewW, 14, false);
          } else {
            this.countdownDisplayText = 'Happy New Year!';
            this.countdownIsHappyNewYear = true;
            this.countdownFadeDur = Math.max(0.85, this.nyHappyNewYearSec + 0.35);
            this.countdownFadeTimer = this.countdownFadeDur;
            this.pendingSfx = 'sfx_ny_happy_new_year';
            this.spawnConfettiBurst(viewW, 85, true);
          }
        }
      }

      if (this.countdownFadeTimer > 0.0) {
        this.countdownFadeTimer = Math.max(0.0, this.countdownFadeTimer - dt);
      }

      for (const cp of this.confetti) {
        cp.phase += dt * 4.8;
        cp.x += (cp.vx + Math.sin(cp.phase) * 42.0) * dt;
        cp.y += cp.vy * dt;
      }
      this.confetti = this.confetti.filter((cp) => !(cp.y > screenH + 30.0 || cp.x < -40.0));
    }
  }

  modifyPlayerMotion(vel, playerX, playerY, sleighW, sleighH, sceneTime = 0.0, guardianBellActive = false) {
    this.sleighInAurora = false;

    // L1 Aurora Tailwind
    if (this.theme === 'northpole') {
      for (const ab of this.auroras) {
        if (rectOverlap(playerX, playerY, sleighW, sleighH, ab.x, ab.y, ab.w, ab.h)) {
          this.sleighInAurora = true;
          vel.vx = vel.vx * this.auroraSpeedMult + this.auroraPushVx;
          vel.vy *= this.auroraSpeedMult;
          if (this.starSparks.length < 72) {
            const life = this.fxRandRange(0.32, 0.56);
            this.starSparks.push({
              x: playerX + this.fxRandRange(4.0, sleighW * 0.45),
              y: playerY + this.fxRandRange(8.0, sleighH - 8.0),
              vx: this.fxRandRange(-220.0, -95.0),
              vy: this.fxRandRange(-36.0, 36.0),
              size: this.fxRandRange(3.5, 7.0),
              life,
              maxLife: life,
              rgb: this.nextFxRandInt() % 2 === 0 ? [112, 255, 214] : [255, 244, 152],
            });
          }
          break;
        }
      }
    }

    // L4 Alpine Wind Vortex
    if (this.theme === 'alps') {
      if (guardianBellActive) {
        this.vortexTrapTimer = 0.0;
        return;
      }
      const scx = playerX + sleighW * 0.5;
      const scy = playerY + sleighH * 0.5;

      if (this.vortexTrapTimer <= 0.0 && this.vortexImmuneTimer <= 0.0) {
        for (const wv of this.vortices) {
          const dist = Math.hypot(scx - wv.x, scy - wv.y);
          if (dist < wv.radius * 0.88) {
            this.vortexTrapTimer = this.vortexTrapSec;
            this.trappedSpinDir = wv.spinDir;
            this.trappedCenterX = scx;
            this.trappedCenterY = scy;
            if (wv.shardState === 'Hanging') {
              wv.shardState = 'Warning';
              wv.shardWarnTimer = this.icicleShardWarnSec;
              wv.shardTargetX = scx + this.randRange(-this.icicleShardAimJitter, this.icicleShardAimJitter);
              wv.shardTargetY = scy + this.randRange(-this.icicleShardAimJitter, this.icicleShardAimJitter);
              wv.shardAngle = Math.atan2(wv.shardTargetY - wv.shardY, wv.shardTargetX - wv.shardX);
            }
            break;
          }
        }
      }

      if (this.vortexTrapTimer > 0.0) {
        if (playerX <= 22.0) {
          this.vortexTrapTimer = 0.0;
          this.vortexImmuneTimer = this.vortexImmuneSec;
          vel.vx = 185.0;
          return;
        }
        const syncScrollVx = -this.cachedScrollSpeed * this.vortexScrollFactor;
        vel.vx = syncScrollVx + Math.sin(sceneTime * 36.0 * this.trappedSpinDir) * 210.0;
        vel.vy = Math.cos(sceneTime * 31.0) * 215.0;
        this.trappedCenterX = scx;
        this.trappedCenterY = scy;
      }
    }
  }

  modifyGiftPhysics(gift, dt) {
    if (this.theme === 'alps') {
      for (const wv of this.vortices) {
        const dx = gift.x - wv.x;
        const dy = gift.y - wv.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4.0 && dist < wv.radius) {
          const strength = 1.0 - dist / wv.radius;
          const nx = dx / dist;
          const ny = dy / dist;
          const tx = -ny * wv.spinDir;
          const ty = nx * wv.spinDir;
          gift.vx += (tx * this.vortexGiftForce - nx * 95.0) * strength * dt;
          gift.vy += (ty * this.vortexGiftForce - ny * 95.0) * strength * dt;
        }
      }
    }
  }

  checkPlayerDamage(px, py, pw, ph) {
    if (this.theme === 'taipei') {
      for (const fw of this.fireworks) {
        if (!fw.active) continue;
        if (circleIntersectsRect(fw.x, fw.y, fw.radius * 0.86, px, py, pw, ph)) {
          return fw.hpDamage;
        }
      }
    }
    if (this.theme === 'alps') {
      for (let s = 0; s < 3; s++) {
        const sx = px + pw * (0.2 + 0.3 * s);
        const roofY = this.alpsIcyRoofBottomAt(sx) - 6.0;
        if (py < roofY) {
          return this.icicleShardHpDamage;
        }
      }
      for (const wv of this.vortices) {
        if (wv.shardState !== 'Flying') continue;
        if (circleIntersectsRect(wv.shardX, wv.shardY, 13.0, px, py, pw, ph)) {
          wv.shardState = 'Spent';
          return this.icicleShardHpDamage;
        }
      }
    }
    if (this.theme === 'london') {
      const scx = px + pw * 0.5;
      const scy = py + ph * 0.5;
      for (const cw of this.chimes) {
        if (!cw.active) continue;
        const dist = Math.hypot(scx - cw.x, scy - cw.y);
        const halfBand = cw.thickness * 0.36 + Math.min(pw, ph) * 0.22;
        if (Math.abs(dist - cw.radius) <= halfBand) {
          return cw.hpDamage;
        }
      }
    }
    return 0;
  }

  renderBehindEntities(g, viewW, screenH, sceneTime) {
    // Level 1: Organic Aurora Borealis Curtains
    if (this.theme === 'northpole') {
      for (const ab of this.auroras) {
        const strands = 44;
        const stepX = ab.w / strands;
        for (let i = 0; i <= strands; i++) {
          const t = i / strands;
          let edgeFade = Math.sin(t * 3.1415926);
          edgeFade *= edgeFade;
          if (edgeFade < 0.02) continue;

          const sx = ab.x + t * ab.w;
          const wave1 = Math.sin(sceneTime * 2.4 + ab.phase + t * 5.8);
          const wave2 = Math.cos(sceneTime * 1.6 + ab.phase * 1.4 + t * 9.2);
          const baseBot = ab.y + ab.h * (0.76 + 0.16 * wave1);
          const curtainH = ab.h * (0.62 + 0.32 * (0.5 + 0.5 * wave2)) * (0.45 + 0.55 * edgeFade);
          const midY = baseBot - curtainH * 0.45;
          const topY = baseBot - curtainH;

          drawLine(g, sx, baseBot, sx - 6.0, midY, rgbaf(0.24, 0.98, 0.72, 0.46 * edgeFade), stepX * 1.45);
          drawLine(g, sx - 6.0, midY, sx - 12.0, topY + curtainH * 0.22, rgbaf(0.22, 0.84, 0.96, 0.34 * edgeFade), stepX * 1.35);
          drawLine(g, sx - 12.0, topY + curtainH * 0.25, sx - 16.0, topY, rgbaf(0.62, 0.44, 0.98, 0.22 * edgeFade), stepX * 1.25);
        }

        // Rightward double-chevron tailwind arrows (>>)
        for (let k = 0; k < 5; k++) {
          const prog = (sceneTime * 0.62 + k * 0.2 + ab.phase * 0.1) % 1.0;
          const sx = ab.x + ab.w * (0.1 + prog * 0.8);
          const laneFrac = 0.28 + 0.46 * (k % 3) * 0.5;
          const sy = ab.y + ab.h * laneFrac + Math.sin(sceneTime * 3.0 + k) * 6.0;
          const fade = Math.pow(Math.max(0.0, Math.sin(prog * 3.1415926)), 0.75);

          const glowCol = rgbaf(0.5, 1.0, 0.86, 0.45 * fade);
          const coreCol = rgbaf(0.96, 1.0, 0.82, 0.95 * fade);
          for (let ch = 0; ch < 2; ch++) {
            const cx = sx + ch * 13.0;
            drawLine(g, cx - 8.0, sy - 9.0, cx + 4.0, sy, glowCol, 6.5, 'round');
            drawLine(g, cx - 8.0, sy + 9.0, cx + 4.0, sy, glowCol, 6.5, 'round');
            drawLine(g, cx - 8.0, sy - 9.0, cx + 4.0, sy, coreCol, 3.0, 'round');
            drawLine(g, cx - 8.0, sy + 9.0, cx + 4.0, sy, coreCol, 3.0, 'round');
          }
        }
      }

      for (const sp of this.starSparks) {
        const a = clamp(sp.life / sp.maxLife, 0.0, 1.0);
        fillCircle(g, sp.x, sp.y, sp.size * a, rgba(sp.rgb[0], sp.rgb[1], sp.rgb[2], a * 240));
      }
    }

    // Level 4: Faceted Icy Cavern Ceiling + Swirling Wind Vortices + Hanging Icicle Shards
    if (this.theme === 'alps') {
      const segW = 64.0;
      const scrollOff = this.cachedBgScrollX % (segW * 6.0);
      const startX = -scrollOff - segW;
      let idx = 0;
      for (let x = startX; x < viewW + segW * 2.0; x += segW, idx++) {
        const hSpike = SPIKE_HEIGHTS[idx % 6];
        const baseH = 34.0;
        const midX = x + segW * 0.5;
        g.fillStyle = rgba(164, 214, 242, 232);
        g.fillRect(x, 0.0, segW + 1.0, baseH);
        fillTriangle(g, x - 4.0, baseH - 4.0, midX, baseH - 4.0, midX, hSpike, rgba(222, 244, 255, 228));
        fillTriangle(g, midX, baseH - 4.0, x + segW + 4.0, baseH - 4.0, midX, hSpike, rgba(128, 192, 228, 226));
        const toothX = x + segW * 0.18;
        fillTriangle(g, toothX - 10.0, baseH - 2.0, toothX + 10.0, baseH - 2.0, toothX, baseH + 22.0, rgba(196, 234, 252, 215));
      }

      for (const wv of this.vortices) {
        // Prominent bright white airflow vortex distinct from Alps blue sky
        fillCircle(g, wv.x, wv.y, wv.radius, rgba(236, 248, 255, 118));
        fillCircle(g, wv.x, wv.y, wv.radius * 0.56, rgba(255, 255, 255, 142));
        for (let arm = 0; arm < 4; arm++) {
          const armBase = wv.phase + arm * 1.5707963;
          const segs = 16;
          for (let i = 0; i < segs; i++) {
            const t0 = i / segs;
            const t1 = (i + 1) / segs;
            const r0 = 10.0 + t0 * (wv.radius - 12.0);
            const r1 = 10.0 + t1 * (wv.radius - 12.0);
            const a0 = armBase + t0 * 3.8 * wv.spinDir;
            const a1 = armBase + t1 * 3.8 * wv.spinDir;
            const fade = 1.0 - t0 * 0.38;
            drawLine(
              g,
              wv.x + Math.cos(a0) * r0,
              wv.y + Math.sin(a0) * r0,
              wv.x + Math.cos(a1) * r1,
              wv.y + Math.sin(a1) * r1,
              rgbaf(1.0, 1.0, 1.0, Math.min(1.0, 1.0 * fade)),
              5.0 - t0 * 2.2
            );
          }
        }
        strokeCircle(g, wv.x, wv.y, wv.radius * 0.96, rgba(255, 255, 255, 238), 3.6);
        fillCircle(g, wv.x, wv.y, 9.0, rgba(255, 255, 255, 252));

        if (wv.shardState === 'Hanging') {
          drawCrystalShard(g, wv.shardX, wv.shardY, wv.shardAngle, 52.0, 11.0);
        }
      }
    }
  }

  renderForegroundOverlay(g, viewW, screenH, sceneTime, warnFontSize = 26, bigCountdownFontSize = 72) {
    // Level 3: Taipei 101 Firework Bursts
    if (this.theme === 'taipei') {
      for (const fw of this.fireworks) {
        if (!fw.active) {
          const ratio = clamp(fw.timer / Math.max(0.01, fw.maxTimer), 0.0, 1.0);
          const pulse = 0.55 + 0.45 * Math.sin(sceneTime * 18.0);
          fillCircle(g, fw.x, fw.y, fw.radius, rgbaf(1.0, 0.16, 0.20, 0.44 + 0.12 * pulse));
          const dashes = 20;
          const step = 6.2831853 / dashes;
          for (let i = 0; i < dashes; i++) {
            const a0 = i * step + sceneTime * 0.9;
            const a1 = a0 + step * 0.58;
            drawLine(
              g,
              fw.x + Math.cos(a0) * fw.radius,
              fw.y + Math.sin(a0) * fw.radius,
              fw.x + Math.cos(a1) * fw.radius,
              fw.y + Math.sin(a1) * fw.radius,
              rgbaf(1.0, 0.28, 0.28, 0.72 + 0.28 * pulse),
              3.2
            );
          }
          const innerR = Math.max(18.0, fw.radius * ratio);
          strokeCircle(g, fw.x, fw.y, innerR, rgbaf(1.0, 0.88, 0.42, 0.85), 2.5);
          fillCircle(g, fw.x, fw.y, 19.0, rgbaf(0.92, 0.18, 0.22, 0.88));
          strokeCircle(g, fw.x, fw.y, 19.0, rgb(255, 246, 200), 2.5);
          drawText(g, '!', fw.x, fw.y - 14.0, warnFontSize, rgb(255, 255, 255), 'center');
        } else {
          const elapsedRatio = 1.0 - clamp(fw.timer / Math.max(0.01, fw.maxTimer), 0.0, 1.0);
          const fade = clamp((fw.timer / Math.max(0.01, fw.maxTimer)) * 1.35, 0.0, 1.0);
          const easeOut = 1.0 - (1.0 - elapsedRatio) * (1.0 - elapsedRatio);

          fillCircle(g, fw.x, fw.y, fw.radius * 0.92, rgbaf(1.0, 0.56, 0.18, 0.40 * fade));
          strokeCircle(g, fw.x, fw.y, fw.radius * 0.92, rgbaf(1.0, 0.86, 0.36, 0.48 * fade), 2.5);
          if (elapsedRatio < 0.35) {
            const flashA = 1.0 - elapsedRatio / 0.35;
            fillCircle(g, fw.x, fw.y, fw.radius * 0.38 * (0.6 + elapsedRatio), rgbaf(1.0, 0.98, 0.84, 0.78 * flashA));
          }
          for (const p of fw.particles) {
            const dist = p.speed * easeOut;
            const tailDist = Math.max(0.0, dist - 22.0);
            const x0 = fw.x + Math.cos(p.angle) * tailDist;
            const y0 = fw.y + Math.sin(p.angle) * tailDist;
            const x1 = fw.x + Math.cos(p.angle) * dist;
            const y1 = fw.y + Math.sin(p.angle) * dist + elapsedRatio * elapsedRatio * 14.0;
            drawLine(g, x0, y0, x1, y1, rgba(p.rgb[0], p.rgb[1], p.rgb[2], 210 * fade), 2.6);
            fillCircle(g, x1, y1, p.size * fade, rgba(p.rgb[0], p.rgb[1], p.rgb[2], 245 * fade));
          }
        }
      }
    }

    // L4: Swirling wind cage + Warning/Flying Icicle Shards
    if (this.theme === 'alps') {
      if (this.vortexTrapTimer > 0.0) {
        const pulse = 0.65 + 0.35 * Math.sin(sceneTime * 18.0);
        for (let ring = 0; ring < 2; ring++) {
          const r = 56.0 + ring * 20.0;
          const dashes = 12;
          const step = 6.2831853 / dashes;
          for (let i = 0; i < dashes; i++) {
            const a0 = i * step + sceneTime * (8.5 - ring * 3.0) * this.trappedSpinDir;
            const a1 = a0 + step * 0.55;
            drawLine(
              g,
              this.trappedCenterX + Math.cos(a0) * r,
              this.trappedCenterY + Math.sin(a0) * r,
              this.trappedCenterX + Math.cos(a1) * r,
              this.trappedCenterY + Math.sin(a1) * r,
              rgbaf(0.76, 0.96, 1.0, (0.72 - ring * 0.2) * pulse),
              3.2
            );
          }
        }
      }
      for (const wv of this.vortices) {
        if (wv.shardState === 'Warning') {
          const flash = 0.5 + 0.5 * Math.sin(sceneTime * 22.0);
          const dx = wv.shardTargetX - wv.shardX;
          const dy = wv.shardTargetY - wv.shardY;
          const dist = Math.max(1.0, Math.hypot(dx, dy));
          const ux = dx / dist;
          const uy = dy / dist;
          const lineLen = dist + 140.0;
          for (let d = 24.0; d < lineLen; d += 28.0) {
            const d2 = Math.min(d + 15.0, lineLen);
            drawLine(
              g,
              wv.shardX + ux * d,
              wv.shardY + uy * d,
              wv.shardX + ux * d2,
              wv.shardY + uy * d2,
              rgbaf(1.0, 0.24, 0.26, 0.58 + 0.42 * flash),
              3.0
            );
          }
          drawCrystalShard(g, wv.shardX, wv.shardY, wv.shardAngle, 56.0, 12.0);
          const bx = wv.shardX + 26.0;
          const by = wv.shardY + 12.0;
          fillCircle(g, bx, by, 16.0, rgbaf(0.95, 0.18, 0.22, 0.92));
          strokeCircle(g, bx, by, 16.0, rgb(255, 246, 196), 2.5);
          drawText(g, '!', bx, by - 14.0, warnFontSize, rgb(255, 255, 255), 'center');
        } else if (wv.shardState === 'Flying') {
          const speedLen = Math.max(1.0, Math.hypot(wv.shardVx, wv.shardVy));
          const tx = wv.shardX - (wv.shardVx / speedLen) * 58.0;
          const ty = wv.shardY - (wv.shardVy / speedLen) * 58.0;
          drawLine(g, tx, ty, wv.shardX, wv.shardY, rgba(180, 242, 255, 165), 6.0);
          drawCrystalShard(g, wv.shardX, wv.shardY, wv.shardAngle, 58.0, 12.0);
        }
      }
    }

    // L5: London Big Ben Golden Chime Wave
    if (this.theme === 'london') {
      for (const cw of this.chimes) {
        if (!cw.active) {
          const ratio = clamp(cw.warnTimer / Math.max(0.01, cw.maxWarnTimer), 0.0, 1.0);
          const pulse = 0.55 + 0.45 * Math.sin(sceneTime * 18.0);
          fillCircle(g, cw.x, cw.y, cw.maxRadius, rgbaf(1.0, 0.72, 0.12, 0.41 + 0.10 * pulse));
          const dashes = 28;
          const step = 6.2831853 / dashes;
          for (let i = 0; i < dashes; i++) {
            const a0 = i * step + sceneTime * 0.8;
            const a1 = a0 + step * 0.56;
            drawLine(
              g,
              cw.x + Math.cos(a0) * cw.maxRadius,
              cw.y + Math.sin(a0) * cw.maxRadius,
              cw.x + Math.cos(a1) * cw.maxRadius,
              cw.y + Math.sin(a1) * cw.maxRadius,
              rgbaf(1.0, 0.34, 0.22, 0.72 + 0.28 * pulse),
              3.2
            );
          }
          const innerR = Math.max(22.0, cw.maxRadius * ratio);
          strokeCircle(g, cw.x, cw.y, innerR, rgbaf(1.0, 0.9, 0.38, 0.88), 2.8);
          fillCircle(g, cw.x, cw.y, 20.0, rgbaf(0.94, 0.22, 0.18, 0.92));
          strokeCircle(g, cw.x, cw.y, 20.0, rgb(255, 244, 180), 2.8);
          drawText(g, '!', cw.x, cw.y - 14.0, warnFontSize, rgb(255, 255, 255), 'center');
        } else {
          const fade = clamp(1.0 - (cw.radius / Math.max(1.0, cw.maxRadius)) * 0.65, 0.18, 1.0);
          strokeCircle(g, cw.x, cw.y, cw.maxRadius, rgbaf(1.0, 0.78, 0.22, 0.54 * fade), 2.4);
          strokeCircle(g, cw.x, cw.y, cw.radius, rgbaf(1.0, 0.76, 0.16, 0.66 * fade), cw.thickness);
          strokeCircle(g, cw.x, cw.y, cw.radius, rgbaf(1.0, 0.95, 0.56, 0.92 * fade), 4.5);
          if (cw.radius > 38.0) {
            strokeCircle(g, cw.x, cw.y, cw.radius - 24.0, rgbaf(1.0, 0.86, 0.34, 0.44 * fade), 2.5);
          }
        }
      }
    }

    // L6: New York Confetti + Center Fade-Out Countdown
    if (this.theme === 'newyork') {
      for (const cp of this.confetti) {
        const flip = 0.35 + 0.65 * Math.abs(Math.cos(cp.phase));
        const hw = cp.w * 0.5;
        const hh = cp.h * 0.5 * flip;
        g.fillStyle = cp.col;
        g.fillRect(cp.x - hw, cp.y - hh, hw * 2.0, hh * 2.0);
      }
      if (this.countdownFadeTimer > 0.0 && this.countdownDisplayText) {
        const t = 1.0 - clamp(this.countdownFadeTimer / Math.max(0.01, this.countdownFadeDur), 0.0, 1.0);
        const alpha = this.countdownIsHappyNewYear
          ? clamp(1.25 - t * 0.85, 0.0, 1.0)
          : clamp(1.0 - t, 0.0, 1.0);
        const scale = this.countdownIsHappyNewYear ? 0.76 + t * 0.14 : 0.98 + t * 0.34;
        const cx = viewW * 0.5;
        const cy = screenH * 0.4;
        const lh = getLineHeight(bigCountdownFontSize);

        g.save();
        g.translate(cx, cy);
        g.scale(scale, scale);

        const shadowCol = rgba(48, 12, 54, alpha * 210.0);
        const outlineCol = rgba(32, 16, 48, alpha * 235.0);
        const fillCol = this.countdownIsHappyNewYear
          ? rgba(255, 132, 198, alpha * 255.0)
          : rgba(255, 230, 84, alpha * 255.0);

        drawText(g, this.countdownDisplayText, 3.0, -lh * 0.5 + 4.0, bigCountdownFontSize, shadowCol, 'center', true, 800);
        for (let ox = -2; ox <= 2; ox += 2) {
          for (let oy = -2; oy <= 2; oy += 2) {
            if (ox === 0 && oy === 0) continue;
            drawText(g, this.countdownDisplayText, ox, -lh * 0.5 + oy, bigCountdownFontSize, outlineCol, 'center', true, 800);
          }
        }
        drawText(g, this.countdownDisplayText, 0.0, -lh * 0.5, bigCountdownFontSize, fillCol, 'center', true, 800);
        g.restore();
      }
    }
  }

  isSleighInAurora() {
    return this.sleighInAurora;
  }

  isVortexTrapped() {
    return this.vortexTrapTimer > 0.0;
  }

  getLevelId() {
    return this.levelId;
  }

  getTheme() {
    return this.theme;
  }
}
