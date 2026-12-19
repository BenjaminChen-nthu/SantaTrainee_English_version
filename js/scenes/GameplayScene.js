// GameplayScene.js - 1:1 port of src/scenes/GameplayScene.hpp
// Full single-player gameplay (also reusable as GameplaySession for TwoPlayerRaceScene):
// L1 spotlight & JIT encounter tutorials, E-key skill tutorial, all 6 levels' hazards/mechanics,
// Rudolph pitch-aligned red nose + parabola, Guardian Bell glass dome, Holy Carol golden ring,
// Magnet Sock homing, Final Surge synchronous speed-up, Fly-Up sparks, and Kraft-paper ResultReport.

import {
  RectF,
  clamp,
  rgb,
  rgba,
  rgbaf,
  fontSpec,
  getLineHeight,
  drawText,
  drawOutlinedText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  strokeCircle,
  fillTriangle,
  drawLine,
  drawFlatButton,
  drawWrappedUtf8Text,
} from '../core/UiHelpers.js';
import { TutorialOverlay } from '../core/TutorialOverlay.js';
import { HazardKind, getHazardFlags } from '../gameplay/HazardFlags.js';
import { LevelMechanics } from '../gameplay/LevelMechanics.js';
import {
  drawHeart,
  drawFourPointStar,
  drawFivePointStar,
  drawGiftBoxVector,
  drawUpdraft,
  drawHouseAndChimneys,
  drawHazard,
  drawBuff,
  drawMusicalNote,
} from '../gameplay/GameplayRenderers.js';

function strokeArc(g, cx, cy, r, startRad, deltaRad, color, lineWidth = 2) {
  if (r <= 0) return;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.arc(cx, cy, r, startRad, startRad + deltaRad, deltaRad < 0);
  g.stroke();
  g.restore();
}

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

function segIntersects(x1, y1, x2, y2, x3, y3, x4, y4) {
  const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d1 = cross(x3, y3, x4, y4, x1, y1);
  const d2 = cross(x3, y3, x4, y4, x2, y2);
  const d3 = cross(x1, y1, x2, y2, x3, y3);
  const d4 = cross(x1, y1, x2, y2, x4, y4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function rectIntersectsTriangle(rx, ry, rw, rh, ax, ay, bx, by, cx, cy) {
  const minX = Math.min(ax, bx, cx);
  const maxX = Math.max(ax, bx, cx);
  const minY = Math.min(ay, by, cy);
  const maxY = Math.max(ay, by, cy);
  if (!rectOverlap(rx, ry, rw, rh, minX, minY, maxX - minX, maxY - minY)) return false;

  const rPts = [
    [rx, ry],
    [rx + rw, ry],
    [rx + rw, ry + rh],
    [rx, ry + rh],
  ];
  for (let i = 0; i < 4; i++) {
    if (pointInTriangle(rPts[i][0], rPts[i][1], ax, ay, bx, by, cx, cy)) return true;
  }
  const tPts = [
    [ax, ay],
    [bx, by],
    [cx, cy],
  ];
  for (let i = 0; i < 3; i++) {
    if (tPts[i][0] >= rx && tPts[i][0] <= rx + rw && tPts[i][1] >= ry && tPts[i][1] <= ry + rh) return true;
  }
  for (let i = 0; i < 4; i++) {
    const ni = (i + 1) % 4;
    for (let j = 0; j < 3; j++) {
      const nj = (j + 1) % 3;
      if (segIntersects(rPts[i][0], rPts[i][1], rPts[ni][0], rPts[ni][1], tPts[j][0], tPts[j][1], tPts[nj][0], tPts[nj][1])) {
        return true;
      }
    }
  }
  return false;
}

function rectIntersectsCone(rx, ry, rw, rh, ox, oy, len, angleRad, halfRad) {
  const x1 = ox + Math.cos(angleRad - halfRad) * len;
  const y1 = oy + Math.sin(angleRad - halfRad) * len;
  const x2 = ox + Math.cos(angleRad + halfRad) * len;
  const y2 = oy + Math.sin(angleRad + halfRad) * len;

  const pts = [
    [rx + rw * 0.5, ry + rh * 0.5],
    [rx + rw * 0.15, ry + rh * 0.15],
    [rx + rw * 0.85, ry + rh * 0.15],
    [rx + rw * 0.15, ry + rh * 0.85],
    [rx + rw * 0.85, ry + rh * 0.85],
  ];
  for (let i = 0; i < 5; i++) {
    if (pointInTriangle(pts[i][0], pts[i][1], ox, oy, x1, y1, x2, y2)) return true;
  }
  return false;
}

function makeHazard(kind) {
  return {
    kind,
    x: 0,
    y: 0,
    w: 80,
    h: 60,
    vx: 0,
    vy: 0,
    baseY: 0,
    phase: 0,
    timer: 0,
    targetX: 0,
    targetY: 0,
    diving: false,
    variant: 0,
    hpDamage: 1,
    beamLen: 255,
    baseBeamAngleRad: -1.5708,
    beamAngleRad: -1.5708,
    beamHalfRad: 0.084,
    sweepAmpRad: 0.45,
    sweepSpeed: 1.65,
    subVariant: 0,
    kidStyle: 0,
    brakeMode: false,
    braked: false,
    brakeX: 0,
    serpentAmp: 68,
    serpentFreq: 2.6,
    serpentIdx: 0,
    gateGapY: 265,
    gateGapH: 148,
    gateCycle: 0,
    gateTriggerX: 640,
    gateWarnSec: 0.90,
    gateExtendSec: 1.35,
    gateState: 0,
    gateStateTimer: 0,
    ricochetMinY: 104,
    ricochetMaxY: 468,
    spinAngle: 0,
  };
}

export class GameplayScene {
  constructor() {
    // Level config parameters (loaded from config/levels.json)
    this.levelId = 1;
    this.levelName = '';
    this.levelShortName = '';
    this.bgKey = 'bg_level1_northpole';
    this.bgmKey = 'bgm_level1';
    this.theme = 'northpole';
    this.reportTitle = 'Delivery Log';
    this.reportStar1Label = 'Clear';

    this.levelDuration = 60.0;
    this.maxHp = 6;
    this.initialGifts = 20;
    this.invulnDuration = 2.0;
    this.hitFlashDuration = 1.0;
    this.giftCooldownDuration = 0.25;
    this.giftGravity = 780.0;
    this.giftVxForward = 115.0;
    this.sleighSpeedX = 320.0;
    this.sleighSpeedY = 330.0;
    this.sleighW = 170.0;
    this.sleighH = 68.0;
    this.sleighHitboxShrink = 0.72;
    this.safeCorridorMult = 1.65;
    this.houseScale = 1.15;
    this.giftSize = 28.0;
    this.scoreYellow = 300;
    this.scoreBlue = 200;
    this.scoreRed = 100;
    this.houseDamage = 1;
    this.chimneyDamage = 1;
    this.buffHpHeal = 1;
    this.houseYOffsetRatio = 0.35;

    this.chimneyProbYellow = 25;
    this.chimneyProbBlue = 35;
    this.pacingAct1EndSec = 15.0;
    this.pacingAct1IntervalMult = 1.25;
    this.pacingSurgeStartSec = 45.0;
    this.pacingSurgeSpeedMult = 1.52;
    this.pacingSurgeIntervalMult = 0.85;
    this.pacingSurgeYellowProb = 40;
    this.comboBonusPerStep = 20;
    this.comboBonusMax = 100;
    this.minCorridorSleighMult = 1.8;
    this.snowballGravity = 320.0;
    this.birdWaveAmp = 26.0;
    this.birdWaveFreq = 3.4;
    this.crowWaveAmp = 42.0;
    this.crowWaveFreq = 4.5;
    this.buffWaveAmp = 34.0;
    this.buffWaveFreq = 2.8;
    this.maxActiveHazards = 5;
    this.rooftopHazardChance = 55;
    this.megaBagDropCooldownSec = 0.15;
    this.magnetPullSpeed = 620.0;
    this.levelMechanics = new LevelMechanics();

    this.scrollSpeed = 215.0;
    this.star2Score = 1600;
    this.star3Score = 2800;
    this.houseSpacing = 360.0;
    this.houseMinH = 135.0;
    this.houseMaxH = 175.0;

    // Level-specific parameters
    this.pineDamage = 1;
    this.birdDamage = 1;
    this.birdSpeed = 105.0;
    this.birdInterval = 4.2;

    this.telescopeDamage = 2;
    this.telescopeBeamLen = 255.0;
    this.telescopeHalfDeg = 4.8;
    this.telescopeSweepAmpDeg = 26.0;
    this.telescopeSweepSpeed = 1.65;
    this.antennaDamage = 1;
    this.antennaHeight = 86.0;
    this.parachuteFallSpeed = 58.0;
    this.diveCrowDamage = 1;
    this.diveCrowWarnSec = 0.9;
    this.diveCrowSpeed = 440.0;
    this.diveCrowInterval = 5.2;

    this.lanternDamage = 1;
    this.lanternRiseSpeed = 72.0;
    this.lanternInterval = 3.8;
    this.lanternClusterMin = 2;
    this.lanternClusterMax = 3;

    this.updraftWidth = 165.0;
    this.updraftInterval = 5.5;
    this.updraftGlideVx = 265.0;
    this.icicleDamage = 1;
    this.icicleHeight = 115.0;
    this.snowballDamage = 1;
    this.snowballSpeed = 203.0;
    this.snowballInterval = 4.0;

    this.crowDamage = 1;
    this.crowSpeed = 135.0;
    this.crowInterval = 3.5;

    this.blimpDamage = 2;
    this.blimpWarnSec = 1.25;
    this.blimpSpeed = 520.0;
    this.blimpInterval = 5.2;
    this.nyGateInterval = 1.38;
    this.nyGateGapH = 122.0;
    this.nyGateDamage = 3;
    this.nyGateWarnSec = 0.90;
    this.nyGateExtendSec = 1.35;
    this.nyGateTimer = 1.25;
    this.lastNyGateSlot = -1;
    this.lastNyGateXZone = -1;
    this.lastNyWallGapSlot = -1;

    this.buffInterval = 4.6;

    // Equipped item & active skill parameters
    this.skillDurationSec = 10.0;
    this.skillCooldownSec = 15.0;
    this.skillInitialCooldownSec = 15.0;
    this.megaBagCapacity = 40;
    this.magnetRadiusPx = 280.0;
    this.carolRingSpeed = 560.0;
    this.carolRingThickness = 34.0;
    this.carolRingMaxRadius = 1550.0;

    this.equippedItemId = '';
    this.equippedItemName = '';
    this.equippedItemType = '';
    this.equippedIconKey = '';
    this.equippedIconGreyKey = '';
    this.hasActiveSkill = false;
    this.hasMegaBag = false;
    this.skillActiveTimer = 0.0;
    this.skillCooldown = 0.0;
    this.carolRingActive = false;
    this.carolRingOriginX = 0.0;
    this.carolRingOriginY = 0.0;
    this.carolRingRadius = 0.0;

    // Two-Player Race synchronization fields
    this.twoPlayerMode = false;
    this.viewW = 1280;
    this.audioEnabled = true;
    this.customSleighKey = '';
    this.customSleighHitKey = '';
    this.forcedEquippedItem = '';
    this.worldRngState = 20261225 >>> 0;
    this.fxRngState = 987654321 >>> 0;

    // Runtime state
    this.phase = 'Playing';
    this.elfDlgIdx = 0;
    this.sceneTime = 0.0;
    this.elapsed = 0.0;
    this.bgScrollX = 0.0;

    this.playerX = 180.0;
    this.playerY = 185.0;
    this.playerVy = 0.0;
    this.hp = 6;
    this.giftsLeft = 20;
    this.invulnTimer = 0.0;
    this.hitFlashTimer = 0.0;
    this.giftCooldown = 0.0;

    this.totalScore = 0;
    this.countYellow = 0;
    this.countBlue = 0;
    this.countRed = 0;
    this.earnedStars = 0;
    this.comboCount = 0;
    this.comboTriggers = 0;
    this.totalComboBonus = 0;
    this.lastPatternIdx = -1;
    this.nextHouseVariant = 0;
    this.houseLowStreak = 0;
    this.houseHighStreak = 0;
    this.lastHouseLow = false;
    this.prevHouseLow = false;

    this.tutL1BuffSeen = false;
    this.tutL1BirdSeen = false;
    this.tutL1TreeSeen = false;
    this.tutEncounterCompactLeft = false;
    this.firstL1PineSpawned = false;
    this.nextSnowballLongRange = false;
    this.tutEncounterRect = new RectF(0, 0, 0, 0);
    this.tutEncounterText = '';
    this.nextHazardVariant = 0;
    this.lastKidGender = -1;
    this.sameKidGenderStreak = 0;
    this.lastKidOutfit = -1;
    this.nextBuffVariant = 0;
    this.surgeAnnounced = false;
    this.surgeBannerTimer = 0.0;
    this.missionFailed = false;
    this.tookDamageThisRun = false;

    this.nextAirHazardTimer = 2.6;
    this.nextSpecialTimer = 3.5;
    this.nextBuffTimer = 3.2;
    this.flyUpTimer = 0.0;
    this.reportTimer = 0.0;

    this.mouseX = 0.0;
    this.mouseY = 0.0;

    this.houses = [];
    this.updrafts = [];
    this.hazards = [];
    this.buffs = [];
    this.gifts = [];
    this.popups = [];
    this.sparks = [];
    this.bgParticles = [];
  }

  nextRandInt() {
    if (this.twoPlayerMode) {
      this.worldRngState = (Math.imul(this.worldRngState, 1664525) + 1013904223) >>> 0;
      return (this.worldRngState >>> 16) & 0x7fff;
    }
    return Math.floor(Math.random() * 32768);
  }

  nextFxRandInt() {
    if (this.twoPlayerMode) {
      this.fxRngState = (Math.imul(this.fxRngState, 1664525) + 1013904223) >>> 0;
      return (this.fxRngState >>> 16) & 0x7fff;
    }
    return Math.floor(Math.random() * 32768);
  }

  randRange(a, b) {
    const u = this.twoPlayerMode ? this.nextRandInt() / 32767.0 : Math.random();
    return a + u * (b - a);
  }

  fxRandRange(a, b) {
    const u = this.twoPlayerMode ? this.nextFxRandInt() / 32767.0 : Math.random();
    return a + u * (b - a);
  }

  playSfx(ctx, key, gainMult = 1.0) {
    if (this.audioEnabled) {
      ctx.audio.playSfx(ctx.assets, key, (this.twoPlayerMode ? 0.82 : 1.0) * gainMult);
    }
  }

  getL1TutorialLines(ctx) {
    return ctx.config.dialogueL1Tutorial?.hud_intro || [];
  }

  safeTopCeilingY() {
    return 96.0 + this.sleighH * this.safeCorridorMult;
  }

  isInFinalSurge() {
    return this.elapsed >= this.pacingSurgeStartSec;
  }

  currentScrollSpeed() {
    return this.scrollSpeed * (this.isInFinalSurge() ? this.pacingSurgeSpeedMult : 1.0);
  }

  currentSpawnIntervalMult() {
    if (this.elapsed < this.pacingAct1EndSec) return this.pacingAct1IntervalMult;
    if (this.isInFinalSurge()) return this.pacingSurgeIntervalMult;
    return 1.0;
  }

  backToBaseBtnRect(screenH) {
    return new RectF(22.0, screenH - 66.0, 126.0, 46.0);
  }

  skillHudRect(screenH) {
    return new RectF(164.0, screenH - 90.0, 74.0, 74.0);
  }

  reportReplayBtnRect(screenW, screenH) {
    return new RectF(screenW * 0.5 - 235.0, screenH * 0.5 + 168.0, 210.0, 54.0);
  }

  reportBaseBtnRect(screenW, screenH) {
    return new RectF(screenW * 0.5 + 25.0, screenH * 0.5 + 168.0, 210.0, 54.0);
  }

  loadLevelConfig(ctx) {
    if (!this.twoPlayerMode) {
      this.levelId = ctx.selectedLevelId;
    }
    const g = ctx.config.levels?.global_rules || {};
    this.levelDuration = g.level_duration_sec ?? 60.0;
    this.maxHp = g.sleigh_max_hp ?? 6;
    this.initialGifts = g.initial_gifts ?? 20;
    this.invulnDuration = g.invuln_duration_sec ?? 2.0;
    this.hitFlashDuration = g.hit_flash_sec ?? 1.0;
    this.giftCooldownDuration = g.gift_drop_cooldown_sec ?? 0.25;
    this.giftGravity = g.gift_gravity ?? 780.0;
    this.giftVxForward = g.gift_vx_forward ?? 115.0;
    this.sleighSpeedX = g.sleigh_move_speed_x ?? 320.0;
    this.sleighSpeedY = g.sleigh_move_speed_y ?? 330.0;
    this.sleighW = g.sleigh_width ?? 170.0;
    this.sleighH = g.sleigh_height ?? 68.0;
    this.sleighHitboxShrink = g.sleigh_hitbox_shrink ?? 0.72;
    this.safeCorridorMult = g.safe_corridor_multiplier ?? 1.65;
    this.houseScale = g.house_scale ?? 1.15;
    this.giftSize = g.gift_size ?? 28.0;
    this.scoreYellow = g.chimney_score_yellow ?? 300;
    this.scoreBlue = g.chimney_score_blue ?? 200;
    this.scoreRed = g.chimney_score_red ?? 100;
    this.houseDamage = g.house_hp_damage ?? 1;
    this.chimneyDamage = g.chimney_hp_damage ?? 1;
    this.buffHpHeal = g.buff_hp_heal ?? 1;
    this.houseYOffsetRatio = g.house_y_offset_ratio ?? 0.35;
    this.chimneyProbYellow = g.chimney_prob_yellow ?? 25;
    this.chimneyProbBlue = g.chimney_prob_blue ?? 35;
    this.pacingAct1EndSec = g.pacing_act1_end_sec ?? 15.0;
    this.pacingAct1IntervalMult = g.pacing_act1_interval_mult ?? 1.25;
    this.pacingSurgeStartSec = g.pacing_surge_start_sec ?? 45.0;
    this.pacingSurgeSpeedMult = g.pacing_surge_speed_mult ?? 1.52;
    this.pacingSurgeIntervalMult = g.pacing_surge_interval_mult ?? 0.85;
    this.pacingSurgeYellowProb = g.pacing_surge_yellow_prob ?? 40;
    this.comboBonusPerStep = g.combo_bonus_per_step ?? 20;
    this.comboBonusMax = g.combo_bonus_max ?? 100;
    this.minCorridorSleighMult = g.min_corridor_sleigh_mult ?? 1.8;
    this.snowballGravity = g.snowball_gravity ?? 320.0;
    this.birdWaveAmp = g.bird_wave_amp ?? 26.0;
    this.birdWaveFreq = g.bird_wave_freq ?? 3.4;
    this.crowWaveAmp = g.crow_wave_amp ?? 42.0;
    this.crowWaveFreq = g.crow_wave_freq ?? 4.5;
    this.buffWaveAmp = g.buff_wave_amp ?? 34.0;
    this.buffWaveFreq = g.buff_wave_freq ?? 2.8;
    this.reportTitle = g.report_title ?? 'Delivery Log';
    this.reportStar1Label = g.report_star1_label ?? 'Clear';

    const lvArr = ctx.config.levels?.levels || [];
    let lv = lvArr.find((item) => (item.id ?? 1) === this.levelId) || lvArr[0] || null;
    if (lv) {
      this.levelName = lv.name ?? 'Stage 1: North Pole';
      this.levelShortName = lv.short_name ?? 'North Pole';
      this.bgKey = lv.bg_key ?? 'bg_level1_northpole';
      this.bgmKey = lv.bgm_key ?? 'bgm_level1';
      this.theme = lv.theme ?? 'northpole';
      this.scrollSpeed = lv.scroll_speed ?? 215.0;
      this.star2Score = lv.star2_score ?? 1600;
      this.star3Score = lv.star3_score ?? 2800;
      this.houseSpacing = lv.house_spacing ?? 360.0;
      this.houseMinH = lv.house_min_h ?? 135.0;
      this.houseMaxH = lv.house_max_h ?? 175.0;

      this.pineDamage = lv.pine_hp_damage ?? 1;
      this.birdDamage = lv.bird_hp_damage ?? 1;
      this.birdSpeed = lv.bird_speed ?? 105.0;
      this.birdInterval = lv.bird_interval_sec ?? 4.2;

      this.telescopeDamage = lv.telescope_hp_damage ?? 2;
      this.telescopeBeamLen = lv.telescope_beam_length ?? 255.0;
      this.telescopeHalfDeg = lv.telescope_half_angle_deg ?? 4.8;
      this.telescopeSweepAmpDeg = lv.telescope_sweep_amp_deg ?? 26.0;
      this.telescopeSweepSpeed = lv.telescope_sweep_speed ?? 1.65;
      this.antennaDamage = lv.antenna_hp_damage ?? 1;
      this.antennaHeight = lv.antenna_height ?? 86.0;
      this.parachuteFallSpeed = lv.parachute_fall_speed ?? 58.0;
      this.diveCrowDamage = lv.dive_crow_hp_damage ?? 1;
      this.diveCrowWarnSec = lv.dive_crow_warn_sec ?? 0.9;
      this.diveCrowSpeed = lv.dive_crow_speed ?? 440.0;
      this.diveCrowInterval = lv.dive_crow_interval_sec ?? 5.2;

      this.lanternDamage = lv.lantern_hp_damage ?? 1;
      this.lanternRiseSpeed = lv.lantern_rise_speed ?? 72.0;
      this.lanternInterval = lv.lantern_interval_sec ?? 3.8;
      this.lanternClusterMin = Math.max(1, lv.lantern_cluster_min ?? 2);
      this.lanternClusterMax = Math.max(this.lanternClusterMin, lv.lantern_cluster_max ?? 3);

      this.updraftWidth = lv.updraft_width ?? 165.0;
      this.updraftInterval = lv.updraft_interval_sec ?? 5.5;
      this.updraftGlideVx = lv.updraft_glide_vx ?? 265.0;
      this.icicleDamage = lv.icicle_hp_damage ?? 1;
      this.icicleHeight = lv.icicle_height ?? 115.0;
      this.snowballDamage = lv.snowball_hp_damage ?? 1;
      this.snowballSpeed = lv.snowball_speed ?? 203.0;
      this.snowballInterval = lv.snowball_interval_sec ?? 4.0;

      this.crowDamage = lv.crow_hp_damage ?? 1;
      this.crowSpeed = lv.crow_speed ?? 135.0;
      this.crowInterval = lv.crow_interval_sec ?? 3.5;

      this.blimpDamage = lv.blimp_hp_damage ?? 2;
      this.blimpWarnSec = lv.blimp_warn_sec ?? 1.25;
      this.blimpSpeed = lv.blimp_speed ?? 520.0;
      this.blimpInterval = lv.blimp_interval_sec ?? 5.2;
      this.nyGateInterval = lv.ny_scissor_gate_interval_sec ?? 1.38;
      this.nyGateGapH = lv.ny_scissor_gate_gap_h ?? 122.0;
      this.nyGateDamage = lv.ny_scissor_gate_hp_damage ?? 3;
      this.nyGateWarnSec = lv.ny_scissor_gate_warn_sec ?? 0.90;
      this.nyGateExtendSec = lv.ny_scissor_gate_extend_sec ?? 1.35;
      this.nyGateTimer = 1.25;
      this.lastNyGateSlot = -1;
      this.lastNyGateXZone = -1;
      this.lastNyWallGapSlot = -1;

      this.buffInterval = lv.buff_interval_sec ?? 4.6;
      this.maxActiveHazards = lv.max_active_hazards ?? 5;
      this.rooftopHazardChance = lv.rooftop_hazard_chance ?? 55;
    }
    this.levelMechanics.init(this.levelId, this.theme, lv);

    // Load equipped item & skill rules from config/items.json
    const sr = ctx.config.items?.skill_rules || {};
    this.skillDurationSec = sr.duration_sec ?? 10.0;
    this.skillCooldownSec = sr.cooldown_sec ?? 15.0;
    this.skillInitialCooldownSec = sr.initial_cooldown_sec ?? 15.0;
    this.megaBagCapacity = sr.mega_bag_capacity ?? 40;
    this.megaBagDropCooldownSec = sr.mega_bag_drop_cooldown_sec ?? 0.15;
    this.magnetRadiusPx = sr.magnet_radius_px ?? 280.0;
    this.magnetPullSpeed = sr.magnet_pull_speed ?? 620.0;
    this.carolRingSpeed = sr.carol_ring_speed_px_sec ?? 560.0;
    this.carolRingThickness = sr.carol_ring_thickness_px ?? 34.0;
    this.carolRingMaxRadius = sr.carol_ring_max_radius_px ?? 1550.0;

    this.equippedItemId = '';
    this.equippedItemName = '';
    this.equippedItemType = '';
    this.equippedIconKey = '';
    this.equippedIconGreyKey = '';
    this.hasActiveSkill = false;
    this.hasMegaBag = false;

    const eq = this.twoPlayerMode ? this.forcedEquippedItem : ctx.save.data.equippedItem;
    if (eq && eq !== 'christmas_heart' && (this.twoPlayerMode || ctx.save.data.unlockAllLevelsDebug || ctx.save.isItemUnlocked(eq))) {
      const items = ctx.config.items?.items || [];
      const it = items.find((item) => item.id === eq);
      if (it) {
        this.equippedItemId = eq;
        this.equippedItemName = it.name || '';
        this.equippedItemType = it.type || 'active';
        this.equippedIconKey = it.icon || '';
        this.equippedIconGreyKey = it.icon_grey || '';
        this.hasActiveSkill = this.equippedItemType === 'active';
        this.hasMegaBag = this.equippedItemId === 'mega_gift_bag';
      }
    }
  }

  pickChimneyColor() {
    const r = this.nextRandInt() % 100;
    const yProb = this.isInFinalSurge() ? this.pacingSurgeYellowProb : this.chimneyProbYellow;
    if (r < yProb) return 'Yellow';
    if (r < yProb + this.chimneyProbBlue) return 'Blue';
    return 'Red';
  }

  addSweepingBeam(bx, by, centerDeg) {
    const safeTop = this.safeTopCeilingY();
    const beam = makeHazard(HazardKind.TelescopeBeam);
    beam.x = bx;
    beam.y = by;
    beam.hpDamage = this.telescopeDamage;
    const idx = this.nextHazardVariant++;
    beam.variant = idx & 1;
    beam.subVariant = (idx >> 1) & 1;
    const maxAllowedLen = Math.max(135.0, beam.y - safeTop);
    beam.beamLen = Math.min(this.telescopeBeamLen, maxAllowedLen);
    beam.beamHalfRad = (this.telescopeHalfDeg * Math.PI) / 180.0;
    beam.sweepSpeed = this.telescopeSweepSpeed * this.randRange(0.88, 1.12);
    beam.phase = this.randRange(0.0, 6.28318);
    beam.baseBeamAngleRad = (centerDeg * Math.PI) / 180.0;

    if (this.theme === 'tokyo' && beam.variant === 1) {
      beam.beamLen = Math.min(215.0, maxAllowedLen);
      beam.beamHalfRad = 0.135;
      beam.baseBeamAngleRad = -1.5707963;
      beam.sweepAmpRad = beam.subVariant === 0 ? 0.22 : 0.0;
    } else if (this.theme === 'taipei' && beam.variant === 1) {
      beam.beamLen = Math.min(215.0, maxAllowedLen);
      beam.beamHalfRad = 0.175;
      beam.baseBeamAngleRad = -1.5707963;
      beam.sweepAmpRad = beam.subVariant === 0 ? 0.16 : 0.0;
    } else if (this.theme === 'london' && beam.variant === 1) {
      beam.w = 120.0;
      beam.h = 74.0;
      beam.beamLen = 200.0;
      beam.baseBeamAngleRad = -1.5707963;
      beam.sweepAmpRad = 0.0;
    } else if (beam.variant === 1) {
      beam.sweepAmpRad = 0.0;
    } else {
      let gender = this.nextRandInt() % 100 < 52 ? 0 : 1;
      if (this.lastKidGender >= 0) {
        if (this.sameKidGenderStreak >= 2) gender = 1 - this.lastKidGender;
        else gender = this.nextRandInt() % 100 < 58 ? 1 - this.lastKidGender : this.lastKidGender;
      }
      if (gender === this.lastKidGender) this.sameKidGenderStreak++;
      else {
        this.lastKidGender = gender;
        this.sameKidGenderStreak = 1;
      }
      let outfit = this.nextRandInt() % 3;
      if (outfit === this.lastKidOutfit) outfit = (outfit + 1 + (this.nextRandInt() % 2)) % 3;
      this.lastKidOutfit = outfit;
      beam.kidStyle = gender * 3 + outfit;
      beam.beamLen = Math.max(115.0, beam.beamLen - 28.0);
      beam.sweepAmpRad = (this.telescopeSweepAmpDeg * Math.PI) / 180.0;
    }
    beam.beamAngleRad = beam.baseBeamAngleRad;
    this.hazards.push(beam);
  }

  spawnHouseAt(startX, screenH, allowHazards) {
    const flatRoof = this.theme === 'tokyo' || this.theme === 'newyork';
    const w = this.randRange(175.0, 235.0) * this.houseScale;
    const hVal = this.randRange(this.houseMinH, this.houseMaxH) * this.houseScale;
    const roofH = flatRoof ? 20.0 * this.houseScale : 46.0 * this.houseScale;
    let y = screenH - hVal * (1.0 - this.houseYOffsetRatio);

    let wantLow = this.nextRandInt() % 100 < 42;
    if (this.houseLowStreak >= 2) wantLow = false;
    else if (this.houseHighStreak >= 2) wantLow = true;
    else if (this.lastHouseLow !== this.prevHouseLow && this.nextRandInt() % 100 < 55) {
      wantLow = this.lastHouseLow;
    }
    this.prevHouseLow = this.lastHouseLow;
    this.lastHouseLow = wantLow;
    if (wantLow) {
      this.houseLowStreak++;
      this.houseHighStreak = 0;
      const dropY = hVal * 0.5;
      const maxY = screenH - 18.0;
      y = Math.min(y + dropY, maxY);
    } else {
      this.houseHighStreak++;
      this.houseLowStreak = 0;
    }

    const house = {
      x: startX,
      y,
      w,
      h: hVal,
      roofH,
      styleIdx: this.nextHouseVariant++ & 1,
      chimneys: [],
    };

    const numCh = w > 225.0 && this.nextRandInt() % 100 < 42 ? 2 : 1;
    for (let i = 0; i < numCh; i++) {
      const cw = 42.0 * this.houseScale;
      const ch = this.randRange(44.0, 64.0) * this.houseScale;
      const offsetX = numCh === 1 ? this.randRange(w * 0.22, w * 0.68) : i === 0 ? w * 0.18 : w * 0.66;
      house.chimneys.push({
        offsetX,
        w: cw,
        h: ch,
        color: this.pickChimneyColor(),
        scored: false,
      });
    }
    this.houses.push(house);

    if (!allowHazards) return;

    const safeTop = this.safeTopCeilingY();
    const roofTop = house.y - house.roofH;

    if (this.theme === 'northpole') {
      if (!this.firstL1PineSpawned || this.nextRandInt() % 100 < this.rooftopHazardChance) {
        const pine = makeHazard(HazardKind.PineTree);
        const tallTree = !this.firstL1PineSpawned ? true : this.nextRandInt() % 100 < 42;
        pine.w = tallTree ? this.randRange(96.0, 112.0) : 88.0;
        pine.h = !this.firstL1PineSpawned
          ? this.randRange(320.0, 340.0)
          : tallTree
            ? this.randRange(295.0, 335.0)
            : 158.0;
        pine.x = house.x + house.w + this.randRange(16.0, 44.0);
        pine.y = screenH - pine.h + 10.0;
        pine.hpDamage = this.pineDamage;
        pine.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(pine);
        this.firstL1PineSpawned = true;
      }
    } else if (this.theme === 'tokyo') {
      const roll = this.nextRandInt() % 100;
      const beamCut = Math.floor((this.rooftopHazardChance * 58) / 100);
      if (roll < beamCut) {
        this.addSweepingBeam(house.x + house.w * 0.5, roofTop - 12.0, this.nextRandInt() % 2 === 0 ? -108.0 : -72.0);
      } else if (roll < this.rooftopHazardChance) {
        const ant = makeHazard(HazardKind.Antenna);
        ant.w = 24.0;
        const maxAntH = Math.max(48.0, roofTop + 6.0 - (safeTop + 28.0));
        ant.h = Math.min(this.antennaHeight, maxAntH);
        ant.x = house.x + house.w * (this.nextRandInt() % 2 === 0 ? 0.14 : 0.8);
        ant.y = roofTop + 6.0 - ant.h;
        ant.hpDamage = this.antennaDamage;
        this.hazards.push(ant);
      }
    } else if (this.theme === 'taipei') {
      if (this.nextRandInt() % 100 < this.rooftopHazardChance) {
        this.addSweepingBeam(house.x + house.w * 0.5, roofTop - 10.0, -90.0);
      }
    } else if (this.theme === 'alps') {
      const roll = this.nextRandInt() % 100;
      const cliffCut = Math.max(14, Math.floor((this.rooftopHazardChance * 26) / 100));
      const pineCut = Math.min(92, cliffCut + Math.max(38, Math.floor((this.rooftopHazardChance * 65) / 100)));
      if (roll < cliffCut) {
        const ic = makeHazard(HazardKind.IcicleCliff);
        ic.w = this.randRange(105.0, 148.0);
        ic.h = Math.min(this.icicleHeight, 118.0);
        ic.x = house.x + house.w * 0.16;
        ic.y = 88.0;
        ic.hpDamage = this.icicleDamage;
        ic.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(ic);
      } else if (roll < pineCut) {
        const pine = makeHazard(HazardKind.PineTree);
        pine.w = this.randRange(96.0, 116.0);
        pine.h = this.randRange(330.0, 410.0);
        pine.x = house.x + house.w + this.randRange(10.0, 32.0);
        pine.y = screenH - pine.h + 10.0;
        pine.hpDamage = this.pineDamage;
        pine.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(pine);
      }
    } else if (this.theme === 'london') {
      if (this.nextRandInt() % 100 < this.rooftopHazardChance) {
        this.addSweepingBeam(house.x + house.w * 0.5, roofTop - 10.0, -90.0);
      }
    } else if (this.theme === 'newyork') {
      const roll = this.nextRandInt() % 100;
      if (roll < Math.floor((this.rooftopHazardChance * 35) / 100)) {
        const ant = makeHazard(HazardKind.Antenna);
        ant.w = 24.0;
        const maxAntH = Math.max(44.0, roofTop + 6.0 - (safeTop + 36.0));
        ant.h = Math.min(this.antennaHeight * 0.85, maxAntH);
        ant.x = house.x + house.w * 0.5 - 12.0;
        ant.y = roofTop + 6.0 - ant.h;
        ant.hpDamage = this.antennaDamage;
        ant.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(ant);
      }
    }
  }

  pickSafeAirY(minY, maxY, spawnX) {
    const minGap = this.sleighH * this.minCorridorSleighMult;
    let ceilingY = 96.0;
    let floorY = 640.0;
    for (const hz of this.hazards) {
      if (hz.kind === HazardKind.IcicleCliff && Math.abs(hz.x - spawnX) < 380.0) {
        ceilingY = Math.max(ceilingY, hz.y + hz.h + 14.0);
      }
      if (hz.kind === HazardKind.PineTree && hz.h > 220.0 && Math.abs(hz.x - spawnX) < 420.0) {
        floorY = Math.min(floorY, hz.y - 26.0);
      }
    }
    for (const h of this.houses) {
      if (Math.abs(h.x + h.w * 0.5 - spawnX) < 380.0) {
        floorY = Math.min(floorY, h.y - h.roofH - 18.0);
      }
    }
    let safeMin = Math.max(minY, ceilingY);
    let safeMax = Math.min(maxY, floorY - 56.0);
    if (safeMax <= safeMin + 10.0) {
      safeMin = minY;
      safeMax = maxY;
    }

    let chosenY = this.randRange(safeMin, safeMax);
    for (let attempt = 0; attempt < 10; attempt++) {
      let conflict = false;
      for (const hz of this.hazards) {
        if (
          (hz.kind === HazardKind.SnowBird ||
            hz.kind === HazardKind.FogCrow ||
            hz.kind === HazardKind.Snowball ||
            hz.kind === HazardKind.BlimpActive ||
            hz.kind === HazardKind.BlimpWarning) &&
          Math.abs(hz.x - spawnX) < 380.0
        ) {
          if (Math.abs(hz.baseY - chosenY) < minGap) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        const hasAbove = chosenY - ceilingY >= minGap;
        const hasBelow = floorY - (chosenY + 56.0) >= minGap;
        if (hasAbove || hasBelow) break;
      }
      chosenY = this.randRange(safeMin, safeMax);
    }
    return chosenY;
  }

  pickNonRepeatingPattern(count) {
    if (count <= 1) return 0;
    let p = this.nextRandInt() % count;
    if (p === this.lastPatternIdx) {
      p = (p + 1 + (this.nextRandInt() % (count - 1))) % count;
    }
    this.lastPatternIdx = p;
    return p;
  }

  spawnAirHazard(screenW, screenH) {
    const Wf = screenW;
    const Hf = screenH;

    const makeWaveBird = (kind, x, baseY, speed, phase, dmg) => {
      const b = makeHazard(kind);
      b.w = kind === HazardKind.FogCrow ? 82.0 : 78.0;
      b.h = kind === HazardKind.FogCrow ? 60.0 : 54.0;
      b.x = x;
      b.baseY = clamp(baseY, 114.0, 340.0);
      b.y = b.baseY;
      b.vx = speed;
      b.phase = phase;
      b.hpDamage = dmg;
      b.variant = this.nextHazardVariant++ & 1;
      this.hazards.push(b);
    };

    const makeDivingCrow = (x, baseY, warnDelay = 0.0) => {
      const dc = makeHazard(HazardKind.DivingCrow);
      dc.w = 78.0;
      dc.h = 56.0;
      dc.x = x;
      dc.baseY = clamp(baseY, 110.0, 255.0);
      dc.y = dc.baseY;
      dc.timer = this.diveCrowWarnSec + warnDelay;
      dc.diving = false;
      dc.phase = this.randRange(0.0, 6.28);
      dc.targetX = this.playerX + this.sleighW * 0.5;
      dc.targetY = this.playerY + this.sleighH * 0.5;
      dc.hpDamage = this.diveCrowDamage;
      dc.variant = this.nextHazardVariant++ & 1;
      this.hazards.push(dc);
    };

    const makeBlimp = (baseY, extraWarn = 0.0) => {
      const bl = makeHazard(HazardKind.BlimpWarning);
      bl.w = 152.0;
      bl.h = 86.0;
      bl.x = Wf + 40.0;
      bl.baseY = clamp(baseY, 114.0, 315.0);
      bl.y = bl.baseY;
      bl.vx = this.blimpSpeed;
      bl.timer = this.blimpWarnSec + extraWarn;
      bl.hpDamage = this.blimpDamage;
      bl.variant = this.nextHazardVariant++ & 1;
      this.hazards.push(bl);
    };

    if (this.theme === 'northpole') {
      const pat = this.pickNonRepeatingPattern(3);
      if (pat === 0) {
        const y = this.pickSafeAirY(125.0, 325.0, Wf + 60.0);
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, y, this.birdSpeed, this.randRange(0.0, 6.28), this.birdDamage);
      } else if (pat === 1) {
        const y0 = this.pickSafeAirY(125.0, 225.0, Wf + 60.0);
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, y0, this.birdSpeed, 0.0, this.birdDamage);
        makeWaveBird(HazardKind.SnowBird, Wf + 225.0, y0 + 100.0, this.birdSpeed, 1.57, this.birdDamage);
      } else {
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, 122.0, this.birdSpeed * 0.95, 0.0, this.birdDamage);
        makeWaveBird(HazardKind.SnowBird, Wf + 130.0, 322.0, this.birdSpeed * 0.95, 3.14, this.birdDamage);
      }
    } else if (this.theme === 'tokyo') {
      const pat = this.pickNonRepeatingPattern(4);
      if (pat === 0) {
        const y = this.pickSafeAirY(112.0, 225.0, Wf - 96.0);
        makeDivingCrow(Wf - 96.0, y, 0.0);
      } else if (pat === 1) {
        makeDivingCrow(Wf - 96.0, 118.0, 0.0);
        makeDivingCrow(Wf - 165.0, 225.0, 0.45);
      } else if (pat === 2) {
        const y0 = this.pickSafeAirY(130.0, 240.0, Wf + 60.0);
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, y0, this.birdSpeed * 1.15, 0.0, this.diveCrowDamage);
        makeWaveBird(HazardKind.SnowBird, Wf + 220.0, y0 + 95.0, this.birdSpeed * 1.15, 3.14, this.diveCrowDamage);
      } else {
        makeDivingCrow(Wf - 96.0, 120.0, 0.0);
        makeWaveBird(HazardKind.SnowBird, Wf + 80.0, 295.0, this.birdSpeed * 1.1, this.randRange(0.0, 6.28), this.diveCrowDamage);
      }
    } else if (this.theme === 'taipei') {
      const pat = this.pickNonRepeatingPattern(4);
      const basePhase = this.randRange(0.0, 6.28);
      const spawnLantern = (x, y, vxMult, vyMult, ph) => {
        const l = makeHazard(HazardKind.SkyLantern);
        l.w = 56.0;
        l.h = 64.0;
        l.x = x;
        l.y = y;
        l.vx = this.scrollSpeed * vxMult;
        l.vy = -this.lanternRiseSpeed * vyMult;
        l.phase = ph;
        l.hpDamage = this.lanternDamage;
        l.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(l);
      };
      if (pat === 0) {
        const span = Math.max(1, this.lanternClusterMax - this.lanternClusterMin + 1);
        const cnt = this.lanternClusterMin + (this.nextRandInt() % span);
        const bx = this.randRange(Wf * 0.56, Wf + 30.0);
        for (let i = 0; i < cnt; i++) {
          spawnLantern(bx + i * 86.0, Hf - 102.0 + i * 44.0, 0.68 + 0.04 * i, 1.0, basePhase + i * 1.1);
        }
      } else if (pat === 1) {
        spawnLantern(Wf * 0.44, Hf - 96.0, 0.55, 0.92, basePhase);
        spawnLantern(Wf * 0.88, Hf - 96.0, 0.62, 1.08, basePhase + 2.0);
      } else if (pat === 2) {
        const bx = this.randRange(Wf * 0.62, Wf + 20.0);
        for (let i = 0; i < 3; i++) {
          spawnLantern(bx + i * 74.0, Hf - 94.0 + i * 38.0, 0.78, 1.18, basePhase + i * 0.9);
        }
      } else {
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, 132.0, this.birdSpeed * 1.15, basePhase, this.lanternDamage);
        spawnLantern(Wf * 0.64, Hf - 98.0, 0.68, 1.02, basePhase);
        spawnLantern(Wf * 0.84, Hf - 64.0, 0.72, 1.05, basePhase + 1.6);
      }
    } else if (this.theme === 'alps') {
      const pat = this.pickNonRepeatingPattern(4);
      const spawnSnowball = (x, y, vx, vy) => {
        const isLongRange = this.nextSnowballLongRange;
        this.nextSnowballLongRange = !this.nextSnowballLongRange;
        const effectiveVx = isLongRange ? vx * 1.2 + this.scrollSpeed * 0.2 : vx;
        const sb = makeHazard(HazardKind.Snowball);
        sb.w = 48.0;
        sb.h = 48.0;
        sb.x = x;
        sb.y = y;
        sb.baseY = y;
        sb.vx = effectiveVx;
        sb.vy = vy;
        sb.hpDamage = this.snowballDamage;
        sb.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(sb);
      };
      if (pat === 0) {
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, this.randRange(315.0, 410.0), this.birdSpeed * 1.12, this.randRange(0.0, 6.28), this.snowballDamage);
        spawnSnowball(Wf + 160.0, 185.0, this.snowballSpeed * 1.05, -105.0);
      } else if (pat === 1) {
        spawnSnowball(Wf + 50.0, 235.0, this.snowballSpeed * 0.95, -120.0);
        spawnSnowball(Wf + 265.0, 335.0, this.snowballSpeed * 1.22, -65.0);
      } else if (pat === 2) {
        makeWaveBird(HazardKind.SnowBird, Wf + 60.0, this.randRange(255.0, 320.0), this.birdSpeed * 1.15, 0.0, this.snowballDamage);
        makeWaveBird(HazardKind.SnowBird, Wf + 240.0, this.randRange(360.0, 425.0), this.birdSpeed * 1.15, 3.14, this.snowballDamage);
      } else {
        spawnSnowball(Wf + 50.0, 175.0, this.snowballSpeed * 0.78, -130.0);
        makeWaveBird(HazardKind.SnowBird, Wf + 170.0, this.randRange(340.0, 415.0), this.birdSpeed * 1.18, this.randRange(0.0, 6.28), this.snowballDamage);
      }
    } else if (this.theme === 'london') {
      const pat = this.pickNonRepeatingPattern(4);
      if (pat === 0) {
        const y = this.pickSafeAirY(145.0, 290.0, Wf + 60.0);
        makeWaveBird(HazardKind.FogCrow, Wf + 60.0, y - 22.0, this.crowSpeed, 0.0, this.crowDamage);
        makeWaveBird(HazardKind.FogCrow, Wf + 190.0, y + 48.0, this.crowSpeed, 3.14, this.crowDamage);
      } else if (pat === 1) {
        const y0 = this.nextRandInt() % 2 === 0 ? 132.0 : 272.0;
        const dir = y0 < 200.0 ? 1.0 : -1.0;
        for (let i = 0; i < 3; i++) {
          makeWaveBird(HazardKind.FogCrow, Wf + 60.0 + i * 118.0, y0 + dir * i * 54.0, this.crowSpeed * 1.08, i * 0.9, this.crowDamage);
        }
      } else if (pat === 2) {
        makeDivingCrow(Wf - 96.0, 124.0, 0.0);
        makeWaveBird(HazardKind.FogCrow, Wf + 70.0, 285.0, this.crowSpeed * 1.12, this.randRange(0.0, 6.28), this.crowDamage);
      } else {
        makeWaveBird(HazardKind.FogCrow, Wf + 60.0, 122.0, this.crowSpeed * 1.15, 0.0, this.crowDamage);
        makeWaveBird(HazardKind.FogCrow, Wf + 60.0, 326.0, this.crowSpeed * 1.15, 3.14, this.crowDamage);
        makeWaveBird(HazardKind.FogCrow, Wf + 300.0, 224.0, this.crowSpeed * 1.18, 1.57, this.crowDamage);
      }
    } else if (this.theme === 'newyork') {
      const spawnBrakeDrone = (entryY, brakeOffsetX, extraWarn) => {
        const dr = makeHazard(HazardKind.DivingCrow);
        dr.w = 82.0;
        dr.h = 66.0;
        dr.x = Wf + 60.0 + brakeOffsetX;
        dr.baseY = clamp(entryY, 118.0, 340.0);
        dr.y = dr.baseY;
        dr.brakeMode = true;
        dr.braked = false;
        dr.brakeX = Wf * 0.78 - brakeOffsetX * 0.35;
        dr.timer = 0.85 + extraWarn;
        dr.diving = false;
        dr.phase = this.randRange(0.0, 6.28318);
        dr.targetX = this.playerX + this.sleighW * 0.5;
        dr.targetY = this.playerY + this.sleighH * 0.5;
        dr.hpDamage = this.diveCrowDamage;
        dr.variant = 0;
        this.hazards.push(dr);
      };

      const spawnDiscoBall = (startX, startY, vySign) => {
        const db = makeHazard(HazardKind.DiscoRicochet);
        db.w = 48.0;
        db.h = 48.0;
        db.x = startX;
        db.y = clamp(startY, 124.0, 404.0);
        db.vx = -225.0;
        db.vy = vySign * 205.0;
        db.ricochetMinY = 104.0;
        db.ricochetMaxY = 468.0 - db.h;
        db.spinAngle = this.randRange(0.0, 6.28318);
        db.hpDamage = this.diveCrowDamage;
        db.variant = this.nextHazardVariant++ & 1;
        this.hazards.push(db);
      };

      const pat = this.pickNonRepeatingPattern(5);
      if (pat === 0) {
        const basePhase = this.randRange(0.0, 6.28318);
        for (let lane = 0; lane < 2; lane++) {
          const cY = lane === 0 ? 164.0 : 384.0;
          const phOff = lane === 0 ? 0.0 : Math.PI;
          for (let i = 0; i < 6; i++) {
            const s = makeHazard(HazardKind.ParadeSerpent);
            s.w = 44.0;
            s.h = 44.0;
            s.x = Wf + 50.0 + i * 54.0 + lane * 26.0;
            s.baseY = cY;
            s.serpentAmp = 36.0;
            s.serpentFreq = 2.85;
            s.serpentIdx = i;
            s.phase = basePhase + phOff - i * 0.45;
            s.y = cY + Math.sin(this.sceneTime * s.serpentFreq + s.phase) * s.serpentAmp;
            s.vx = 148.0;
            s.hpDamage = this.diveCrowDamage;
            s.variant = i === 0 ? 0 : 1;
            this.hazards.push(s);
          }
        }
      } else if (pat === 1) {
        let gapSlot = this.nextRandInt() % 3;
        if (gapSlot === this.lastNyWallGapSlot) gapSlot = (gapSlot + 1) % 3;
        this.lastNyWallGapSlot = gapSlot;
        const gapCenter = gapSlot === 0 ? 166.0 : gapSlot === 1 ? 276.0 : 382.0;
        for (let y = 114.0; y <= 414.0; y += 50.0) {
          if (Math.abs(y + 22.0 - gapCenter) < 62.0) continue;
          const s = makeHazard(HazardKind.ParadeSerpent);
          s.w = 44.0;
          s.h = 44.0;
          s.x = Wf + 60.0;
          s.baseY = y;
          s.serpentAmp = 10.0;
          s.serpentFreq = 2.2;
          s.serpentIdx = 1;
          s.phase = y * 0.02;
          s.y = y;
          s.vx = 152.0;
          s.hpDamage = this.diveCrowDamage;
          s.variant = 1;
          this.hazards.push(s);
        }
        spawnDiscoBall(Wf + 270.0, gapSlot === 0 ? 355.0 : 145.0, gapSlot === 0 ? -1.0 : 1.0);
      } else if (pat === 2) {
        spawnBrakeDrone(126.0, 0.0, 0.0);
        spawnBrakeDrone(248.0, 75.0, 0.34);
        spawnBrakeDrone(368.0, 150.0, 0.68);
      } else if (pat === 3) {
        const dir0 = this.nextRandInt() % 2 === 0 ? 1.0 : -1.0;
        spawnDiscoBall(Wf + 50.0, dir0 > 0 ? 132.0 : 382.0, dir0);
        spawnDiscoBall(Wf + 245.0, 255.0, -dir0);
        spawnDiscoBall(Wf + 440.0, dir0 > 0 ? 375.0 : 140.0, dir0);
      } else {
        makeBlimp(116.0, 0.0);
        makeBlimp(322.0, 0.15);
        spawnBrakeDrone(224.0, 55.0, 0.35);
        spawnDiscoBall(Wf + 220.0, this.nextRandInt() % 2 === 0 ? 140.0 : 365.0, this.nextRandInt() % 2 === 0 ? 1.0 : -1.0);
      }
    }
  }

  spawnBuff(screenW) {
    const basePhase = this.randRange(0.0, 6.28);
    if (this.theme === 'tokyo') {
      const isPara = this.nextRandInt() % 100 < 65;
      const item = {
        kind: isPara ? 'ParachuteBox' : 'NeonBag',
        x: isPara ? this.randRange(screenW * 0.58, screenW * 0.96) : screenW + 70.0,
        y: isPara ? -94.0 : 0,
        w: isPara ? 66.0 : 54.0,
        h: isPara ? 94.0 : 58.0,
        baseY: 0,
        vx: isPara ? this.scrollSpeed * 0.52 : this.scrollSpeed * 0.95,
        vy: isPara ? this.parachuteFallSpeed : 0,
        phase: basePhase,
        hpHeal: this.buffHpHeal,
        variant: this.nextBuffVariant++ & 1,
        collected: false,
      };
      if (!isPara) {
        item.baseY = this.randRange(125.0, 275.0);
        item.y = item.baseY;
      } else {
        item.baseY = item.y;
      }
      this.buffs.push(item);
    } else if (this.theme === 'taipei' || this.theme === 'newyork') {
      const baseX = screenW + 70.0;
      const baseY = this.randRange(155.0, 265.0);
      for (let i = 0; i < 3; i++) {
        const by = baseY - (i === 1 ? 36.0 : 0.0);
        this.buffs.push({
          kind: i === 1 ? 'StarPack' : 'SineBox',
          x: baseX + i * 74.0,
          y: by,
          w: 52.0,
          h: 56.0,
          baseY: by,
          vx: this.scrollSpeed * 0.92,
          vy: 0,
          phase: basePhase + i * 0.5,
          hpHeal: this.buffHpHeal,
          variant: this.nextBuffVariant++ & 1,
          collected: false,
        });
      }
    } else {
      const isBox = this.nextRandInt() % 100 < 62;
      const by = this.randRange(135.0, 300.0);
      this.buffs.push({
        kind: isBox ? 'SineBox' : 'StarPack',
        x: screenW + 70.0,
        y: by,
        w: isBox ? 64.0 : 52.0,
        h: isBox ? 76.0 : 52.0,
        baseY: by,
        vx: this.scrollSpeed * 0.92,
        vy: 0,
        phase: basePhase,
        hpHeal: this.buffHpHeal,
        variant: this.nextBuffVariant++ & 1,
        collected: false,
      });
    }
  }

  dropGift(ctx) {
    if (this.giftsLeft <= 0 || this.giftCooldown > 0.0) return;
    this.giftsLeft--;
    this.giftCooldown = this.giftCooldownDuration;

    this.gifts.push({
      x: this.playerX + this.sleighW * 0.34,
      y: this.playerY + this.sleighH * 0.72,
      vx: this.giftVxForward,
      vy: 20.0,
      rot: this.fxRandRange(-0.25, 0.25),
      rotSpeed: this.fxRandRange(-2.8, 2.8),
      colorIdx: this.nextFxRandInt() % 4,
      active: true,
    });

    this.playSfx(ctx, 'sfx_drop');
  }

  addPopup(
    x,
    y,
    text,
    colorRgb,
    hasPill = false,
    pillBgRgba = [12, 22, 46, 220],
    pillBorderRgb = [255, 224, 66],
    fontSize = 22
  ) {
    const life = hasPill ? 1.2 : 1.05;
    this.popups.push({
      x,
      y,
      vy: hasPill ? -64.0 : -58.0,
      life,
      maxLife: life,
      colorRgb,
      hasPill,
      pillBgRgba,
      pillBorderRgb,
      fontSize,
      text,
    });
  }

  activateSkill(ctx) {
    if (!this.hasActiveSkill || this.phase !== 'Playing') return;
    if (this.skillActiveTimer > 0.0 || this.skillCooldown > 0.0) return;
    if (this.equippedItemId === 'holy_carol') {
      this.carolRingActive = true;
      this.carolRingOriginX = this.playerX + this.sleighW * 0.5;
      this.carolRingOriginY = this.playerY + this.sleighH * 0.5;
      this.carolRingRadius = 32.0;
      this.skillActiveTimer = 0.0;
      this.skillCooldown = this.skillCooldownSec;
    } else {
      this.skillActiveTimer = this.skillDurationSec;
    }
    this.playSfx(ctx, 'sfx_skill');
    this.addPopup(this.playerX + this.sleighW * 0.5, this.playerY - 18.0, `${this.equippedItemName}!`, [255, 232, 92]);
  }

  isSkillActive(id) {
    return this.hasActiveSkill && this.skillActiveTimer > 0.0 && this.equippedItemId === id;
  }

  takeDamage(dmg, ctx) {
    if (this.invulnTimer > 0.0 || this.phase !== 'Playing') return;
    if (this.isSkillActive('guardian_bell')) return;
    if (dmg > 0) this.tookDamageThisRun = true;
    this.hp = Math.max(0, this.hp - dmg);
    this.comboCount = 0;
    this.invulnTimer = this.invulnDuration;
    this.hitFlashTimer = this.hitFlashDuration;
    this.playSfx(ctx, 'sfx_hit');

    this.addPopup(this.playerX + this.sleighW * 0.5, this.playerY - 12.0, `-${dmg} HP`, [255, 92, 92]);

    if (this.hp <= 0) {
      this.beginFlyUp(true, ctx);
    }
  }

  beginFlyUp(failed, ctx) {
    if (this.phase === 'FlyUp' || this.phase === 'ResultReport') return;
    this.missionFailed = failed;
    this.phase = 'FlyUp';
    this.flyUpTimer = 0.0;
    this.hazards = [];
    this.updrafts = [];
    this.buffs = [];
    this.gifts = [];
    this.levelMechanics.clearHazardsOnly();
    for (const h of this.houses) {
      for (const c of h.chimneys) c.scored = true;
    }
    if (failed) {
      this.earnedStars = 0;
    } else {
      this.earnedStars = 1;
      if (this.totalScore >= this.star2Score) this.earnedStars = 2;
      if (this.totalScore >= this.star3Score) this.earnedStars = 3;
      this.playSfx(ctx, 'sfx_win');
    }
    if (!this.twoPlayerMode) {
      const idx = clamp(this.levelId - 1, 0, 5);
      let needSave = false;
      if (this.earnedStars > ctx.save.data.levelStars[idx]) {
        ctx.save.data.levelStars[idx] = this.earnedStars;
        needSave = true;
      }
      if (!failed && !this.tookDamageThisRun && idx < ctx.save.data.levelNoDamage.length) {
        if (!ctx.save.data.levelNoDamage[idx]) {
          ctx.save.data.levelNoDamage[idx] = true;
          needSave = true;
        }
      }
      if (needSave) {
        ctx.save.save();
      }
    }
  }

  getPlayerHitbox() {
    const rw = this.sleighW * this.sleighHitboxShrink;
    const rh = this.sleighH * this.sleighHitboxShrink;
    const rx = this.playerX + (this.sleighW - rw) * 0.5;
    const ry = this.playerY + (this.sleighH - rh) * 0.5;
    return { rx, ry, rw, rh };
  }

  // ---- Drawing Methods ----

  drawActiveSkillEffects(g, ctx) {
    if (this.phase !== 'Playing') return;
    const W = this.viewW;
    const H = ctx.config.screenHeight();
    const pcx = this.playerX + this.sleighW * 0.5;
    const pcy = this.playerY + this.sleighH * 0.5;

    if (this.carolRingActive) {
      const maxR = Math.max(this.carolRingMaxRadius, W + 220.0);
      const fade = clamp(1.0 - (this.carolRingRadius / maxR) * 0.35, 0.35, 1.0);
      for (let k = 4; k >= 1; k--) {
        const ir = this.carolRingRadius - this.carolRingThickness * (0.45 + k * 0.32);
        if (ir > 8.0) {
          const ia = (0.34 / k) * fade;
          strokeCircle(g, this.carolRingOriginX, this.carolRingOriginY, ir, rgbaf(1.0, 0.88, 0.3, ia), this.carolRingThickness * 0.42);
        }
      }
      strokeCircle(g, this.carolRingOriginX, this.carolRingOriginY, this.carolRingRadius, rgbaf(1.0, 0.84, 0.18, 0.88 * fade), this.carolRingThickness);
      strokeCircle(
        g,
        this.carolRingOriginX,
        this.carolRingOriginY,
        this.carolRingRadius + this.carolRingThickness * 0.18,
        rgbaf(1.0, 0.98, 0.76, 0.92 * fade),
        this.carolRingThickness * 0.24
      );
    }

    if (!this.hasActiveSkill || this.skillActiveTimer <= 0.0) return;

    if (this.isSkillActive('rudolph_nose')) {
      const pitch = clamp(this.playerVy * 0.00055, -0.18, 0.18);
      const localNoseX = this.sleighW * 0.482;
      const localNoseY = -this.sleighH * 0.185;
      const noseX = pcx + localNoseX * Math.cos(pitch) - localNoseY * Math.sin(pitch);
      const noseY = pcy + localNoseX * Math.sin(pitch) + localNoseY * Math.cos(pitch);
      const pulse = 0.7 + 0.3 * Math.sin(this.sceneTime * 14.0);
      fillCircle(g, noseX, noseY, 13.0 * pulse, rgba(255, 62, 62, 95));
      fillCircle(g, noseX, noseY, 6.0, rgb(255, 78, 78));

      const liveScroll = this.currentScrollSpeed();
      let sx = this.playerX + this.sleighW * 0.34;
      let sy = this.playerY + this.sleighH * 0.72;
      let svx = this.giftVxForward + liveScroll;
      let svy = 20.0;
      const simDt = 0.028;
      let hitTarget = false;
      let hitX = sx;
      let hitY = sy;

      for (let step = 0; step < 68; step++) {
        let inUp = false;
        if (this.theme === 'alps') {
          for (const u of this.updrafts) {
            if (sx >= u.x && sx <= u.x + u.w) {
              inUp = true;
              break;
            }
          }
        }
        if (inUp) {
          svy *= Math.max(0.0, 1.0 - 8.0 * simDt);
          svx = this.updraftGlideVx + liveScroll;
        } else {
          svy += this.giftGravity * simDt;
        }
        const nextX = sx + svx * simDt;
        const nextY = sy + svy * simDt;
        if (nextY > H - 6.0 || nextX > W + 20.0) break;

        if (step % 2 === 0) {
          const a = clamp(1.0 - step / 72.0, 0.25, 0.95);
          const segCol = inUp ? rgbaf(0.35, 0.95, 1.0, a) : rgbaf(1.0, 0.26, 0.26, a);
          drawLine(g, sx, sy, nextX, nextY, segCol, 4.0);
        }
        sx = nextX;
        sy = nextY;

        for (const h of this.houses) {
          for (const c of h.chimneys) {
            if (c.scored) continue;
            const cx = h.x + c.offsetX;
            const cy = h.y - h.roofH * 0.65 - c.h + 12.0;
            if (sx >= cx - 6.0 && sx <= cx + c.w + 6.0 && sy >= cy - 6.0 && sy <= cy + c.h * 0.6) {
              hitTarget = true;
              hitX = sx;
              hitY = cy;
              break;
            }
          }
          if (hitTarget) break;
        }
        if (hitTarget) break;
      }

      if (hitTarget) {
        const tr = 15.0 + 4.0 * Math.sin(this.sceneTime * 12.0);
        strokeCircle(g, hitX, hitY, tr, rgb(255, 66, 66), 3.0);
        strokeCircle(g, hitX, hitY, tr * 0.5, rgb(255, 224, 72), 2.5);
      }
    } else if (this.isSkillActive('guardian_bell')) {
      const r = this.sleighW * 0.58 + 3.0 * Math.sin(this.sceneTime * 6.0);
      // 50% deeper cobalt/royal blue shield so it pops clearly against Alps light-blue sky
      fillCircle(g, pcx, pcy, r, rgba(16, 66, 178, 128));
      strokeCircle(g, pcx, pcy, r - 4.0, rgba(32, 104, 224, 188), 6.0);
      strokeCircle(g, pcx, pcy, r, rgba(78, 152, 255, 245), 3.5);
      strokeArc(g, pcx, pcy, r - 9.0, -2.55, 0.95, rgba(255, 255, 255, 240), 3.5);
      fillCircle(g, pcx + Math.cos(-1.35) * (r - 9.0), pcy + Math.sin(-1.35) * (r - 9.0), 3.5, rgba(255, 255, 255, 248));
      strokeArc(g, pcx, pcy, r - 8.0, 0.45, 0.65, rgba(96, 172, 255, 195), 2.8);

      for (let i = 0; i < 5; i++) {
        const cycle = (this.sceneTime * 0.62 + i * 0.2) % 1.0;
        const alpha = Math.sin(cycle * Math.PI);
        const ang = -2.4 + i * 1.25 + Math.sin(this.sceneTime * 1.6 + i) * 0.22;
        const dist = r + 10.0 + cycle * 22.0;
        const nx = pcx + Math.cos(ang) * dist;
        const ny = pcy + Math.sin(ang) * dist - cycle * 18.0;
        drawMusicalNote(g, nx, ny, 0.85 + 0.15 * alpha, i % 2 === 1, rgbaf(0.24, 0.54, 1.0, alpha * 0.95));
      }
    } else if (this.isSkillActive('magnet_sock')) {
      for (let i = 0; i < 2; i++) {
        const p = (this.sceneTime * 1.4 + i * 0.5) % 1.0;
        const r = 48.0 + p * 85.0;
        const a = (1.0 - p) * 0.68;
        // +100% ring thickness (3.0 -> 6.0)
        strokeCircle(g, pcx, pcy, r, rgbaf(1.0, 0.35, 0.65, a), 6.0);
      }
    }
  }

  drawPlayer(g, ctx) {
    let key;
    if (this.customSleighKey) {
      key = this.hitFlashTimer > 0.0 && this.customSleighHitKey ? this.customSleighHitKey : this.customSleighKey;
    } else {
      const isGirl = ctx.save.data.selectedCharacter === 'girl';
      if (this.hitFlashTimer > 0.0) {
        key = isGirl ? 'play_sleigh_girl_hit' : 'play_sleigh_boy_hit';
      } else {
        key = isGirl ? 'play_sleigh_girl' : 'play_sleigh_boy';
      }
    }

    const bmp = ctx.assets.getBitmap(key);
    let alpha = 1.0;
    if (this.invulnTimer > 0.0 && this.phase === 'Playing') {
      alpha = Math.sin(this.sceneTime * 22.0) > 0.0 ? 0.45 : 0.78;
    }
    let pitch = clamp(this.playerVy * 0.00055, -0.18, 0.18);
    if (this.phase === 'FlyUp') pitch = -0.32;

    if (bmp) {
      g.save();
      g.globalAlpha = alpha;
      g.translate(this.playerX + this.sleighW * 0.5, this.playerY + this.sleighH * 0.5);
      g.rotate(pitch);
      g.drawImage(bmp, -this.sleighW * 0.5, -this.sleighH * 0.5, this.sleighW, this.sleighH);
      g.restore();
    }
  }

  drawHud(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();

    // HP panel
    const hpPanelX = 96.0;
    const hpPanelY = 16.0;
    fillRoundRect(g, hpPanelX, hpPanelY, 126.0, 72.0, 16.0, rgba(14, 28, 56, 175));
    strokeRoundRect(g, hpPanelX, hpPanelY, 126.0, 72.0, 16.0, rgba(255, 255, 255, 95), 2.0);
    for (let i = 0; i < this.maxHp; i++) {
      const row = Math.floor(i / 3);
      const col = i % 3;
      const hx = hpPanelX + 27.0 + col * 36.0;
      const hy = hpPanelY + 23.0 + row * 28.0;
      drawHeart(g, hx, hy, 22.0, rgb(245, 62, 74), i < this.hp);
    }

    // Gift counter pill
    const giftPillW = 148.0;
    const giftPillX = W * 0.5 - giftPillW * 0.5;
    const giftPillY = 16.0;
    fillRoundRect(g, giftPillX, giftPillY, giftPillW, 54.0, 20.0, rgba(14, 28, 56, 190));
    strokeRoundRect(g, giftPillX, giftPillY, giftPillW, 54.0, 20.0, rgb(255, 214, 68), 2.5);
    drawGiftBoxVector(g, giftPillX + 34.0, giftPillY + 28.0, 28.0, 0, 0.0);
    drawText(
      g,
      `${this.giftsLeft}`,
      giftPillX + 94.0,
      giftPillY + 10.0,
      28,
      this.giftsLeft <= 3 ? rgb(255, 112, 112) : rgb(255, 255, 255),
      'center'
    );

    fillRoundRect(g, W * 0.5 - 78.0, giftPillY + 60.0, 156.0, 30.0, 12.0, rgba(14, 28, 56, 155));
    drawText(g, `Score ${this.totalScore}`, W * 0.5, giftPillY + 65.0, 17, rgb(255, 232, 118), 'center');

    // Progress bar panel
    const barPanelW = 286.0;
    const barPanelX = W - barPanelW - 22.0;
    const barPanelY = 16.0;
    fillRoundRect(g, barPanelX, barPanelY, barPanelW, 64.0, 16.0, rgba(14, 28, 56, 175));
    strokeRoundRect(g, barPanelX, barPanelY, barPanelW, 64.0, 16.0, rgba(255, 255, 255, 95), 2.0);

    const remain = Math.max(0.0, this.levelDuration - this.elapsed);
    const sec = Math.ceil(remain);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    drawText(g, `Lv${this.levelId} ${this.levelShortName}  ${mm}:${ss}`, barPanelX + 14.0, barPanelY + 9.0, 17, rgb(235, 246, 255), 'left');

    const prog = clamp(this.elapsed / Math.max(1.0, this.levelDuration), 0.0, 1.0);
    const trackX = barPanelX + 16.0;
    const trackY = barPanelY + 40.0;
    const trackW = barPanelW - 44.0;
    fillRoundRect(g, trackX, trackY, trackW, 12.0, 6.0, rgb(44, 62, 96));
    if (trackW * prog > 1.0) {
      fillRoundRect(g, trackX, trackY, trackW * prog, 12.0, 6.0, rgb(255, 212, 66));
    }
    fillCircle(g, trackX + trackW * prog, trackY + 6.0, 8.0, rgb(238, 62, 68));
    const fx = trackX + trackW + 10.0;
    drawLine(g, fx, trackY - 6.0, fx, trackY + 14.0, rgb(255, 255, 255), 2.5);
    fillTriangle(g, fx, trackY - 6.0, fx + 12.0, trackY - 1.0, fx, trackY + 4.0, rgb(255, 212, 66));

    if (this.phase !== 'ResultReport') {
      const bRect = this.backToBaseBtnRect(H);
      const disabled = this.isLockingGlobalButtons() || this.phase === 'FlyUp';
      drawFlatButton(
        g,
        bRect,
        'Base',
        20,
        rgb(46, 98, 168),
        rgb(26, 62, 114),
        rgb(255, 255, 255),
        bRect.contains(this.mouseX, this.mouseY),
        disabled,
        14.0
      );
    }

    if (this.hasMegaBag) {
      fillRoundRect(g, giftPillX + giftPillW + 8.0, giftPillY + 12.0, 82.0, 30.0, 12.0, rgb(238, 174, 34));
      drawText(g, '40 Bag', giftPillX + giftPillW + 49.0, giftPillY + 18.0, 15, rgb(255, 255, 255), 'center');
    }

    if (this.hasActiveSkill && this.phase !== 'ResultReport') {
      const sr = this.skillHudRect(H);
      const active = this.skillActiveTimer > 0.0;
      const ready = !active && this.skillCooldown <= 0.0;
      const hov = ready && sr.contains(this.mouseX, this.mouseY) && this.phase === 'Playing';

      const bgCol = active ? rgb(28, 86, 138) : ready ? rgb(24, 52, 98) : rgb(22, 30, 48);
      const borderCol = active ? rgb(94, 240, 255) : ready ? rgb(255, 214, 62) : rgb(98, 114, 142);
      fillRoundRect(g, sr.x, sr.y + 4.0, sr.w, sr.h, 16.0, rgba(0, 0, 0, 110));
      fillRoundRect(g, sr.x, sr.y, sr.w, sr.h, 16.0, bgCol);

      let ico = ctx.assets.getBitmap(ready || active ? this.equippedIconKey : this.equippedIconGreyKey);
      if (!ico) ico = ctx.assets.getBitmap(this.equippedIconKey);
      if (ico) {
        const pad = hov ? 4.0 : 7.0;
        g.drawImage(ico, sr.x + pad, sr.y + pad, sr.w - pad * 2.0, sr.h - pad * 2.0);
      }

      if (active) {
        const ratio = clamp(this.skillActiveTimer / Math.max(0.1, this.skillDurationSec), 0.0, 1.0);
        fillRoundRect(g, sr.x + 6.0, sr.y + sr.h - 12.0, (sr.w - 12.0) * ratio, 7.0, 3.0, rgb(94, 240, 255));
        drawOutlinedText(g, 16, rgb(255, 248, 178), rgb(16, 26, 48), sr.cx(), sr.y - 22.0, 'center', 2, `${this.skillActiveTimer.toFixed(1)}s`);
      } else if (this.skillCooldown > 0.0) {
        const ratio = clamp(this.skillCooldown / Math.max(0.1, this.skillCooldownSec), 0.0, 1.0);
        const maskH = sr.h * ratio;
        fillRoundRect(g, sr.x, sr.y + (sr.h - maskH), sr.w, maskH, 12.0, rgba(8, 14, 28, 175));
        drawOutlinedText(g, 26, rgb(235, 244, 255), rgb(12, 18, 34), sr.cx(), sr.cy() - 15.0, 'center', 2, `${Math.ceil(this.skillCooldown)}`);
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(this.sceneTime * 6.0);
        strokeRoundRect(g, sr.x - 3.0, sr.y - 3.0, sr.w + 6.0, sr.h + 6.0, 18.0, rgbaf(1.0, 0.86, 0.25, 0.35 + 0.55 * pulse), 3.0);
        drawOutlinedText(g, 15, rgb(255, 232, 92), rgb(16, 26, 48), sr.cx(), sr.y - 21.0, 'center', 2, 'Press E');
      }

      strokeRoundRect(g, sr.x, sr.y, sr.w, sr.h, 16.0, borderCol, active ? 3.5 : 2.5);
      fillRoundRect(g, sr.x + sr.w - 22.0, sr.y - 6.0, 26.0, 24.0, 6.0, ready ? rgb(238, 62, 68) : rgb(76, 88, 112));
      drawText(g, 'E', sr.x + sr.w - 9.0, sr.y - 3.0, 15, rgb(255, 255, 255), 'center');
    }
  }

  drawElfDialogue(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();
    const chimneySpotlight = this.elfDlgIdx === 1;

    if (chimneySpotlight) {
      let chimRect = new RectF(540.0, H - 230.0, 84.0, 96.0);
      let foundChimney = false;
      for (const h of this.houses) {
        for (const c of h.chimneys) {
          const cx = h.x + c.offsetX;
          const cy = h.y - h.roofH * 0.65 - c.h + 12.0;
          if (cx >= 260.0 && cx + c.w <= W - 120.0) {
            chimRect = new RectF(cx - 18.0, cy - 18.0, c.w + 36.0, c.h + 32.0);
            foundChimney = true;
            break;
          }
        }
        if (foundChimney) break;
      }
      if (!foundChimney) {
        for (const h of this.houses) {
          for (const c of h.chimneys) {
            const cx = h.x + c.offsetX;
            const cy = h.y - h.roofH * 0.65 - c.h + 12.0;
            if (cx + c.w > 40.0 && cx < W - 40.0) {
              chimRect = new RectF(cx - 18.0, cy - 18.0, c.w + 36.0, c.h + 32.0);
              foundChimney = true;
              break;
            }
          }
          if (foundChimney) break;
        }
      }
      TutorialOverlay.drawSpotlightDim(g, W, H, chimRect.x, chimRect.y, chimRect.w, chimRect.h, 0.72);
      strokeRoundRect(g, chimRect.x, chimRect.y, chimRect.w, chimRect.h, 14.0, rgb(255, 224, 72), 4.0);
    } else if (this.elfDlgIdx === 0) {
      const hudX = 86.0;
      const hudY = 8.0;
      const hudW = W - hudX - 12.0;
      const hudH = 106.0;
      TutorialOverlay.drawSpotlightDim(g, W, H, hudX, hudY, hudW, hudH, 0.72);
      strokeRoundRect(g, hudX, hudY, hudW, hudH, 16.0, rgb(255, 224, 72), 4.0);
    } else {
      TutorialOverlay.drawFullDim(g, W, H, ctx.config);
    }

    const elf = ctx.assets.getBitmap('elf_guide');
    if (elf) {
      const ew = elf.naturalWidth || elf.width;
      const eh = elf.naturalHeight || elf.height;
      const targetH = chimneySpotlight ? 286.0 : H * 0.62;
      const sc = targetH / Math.max(1.0, eh);
      const ey = chimneySpotlight ? 76.0 : H - eh * sc;
      g.drawImage(elf, 36.0, ey, ew * sc, eh * sc);
    }

    const bx = chimneySpotlight ? 304.0 : 340.0;
    const by = chimneySpotlight ? 124.0 : H - 228.0;
    const bw = W - bx - 44.0;
    const bh = chimneySpotlight ? 186.0 : 192.0;
    fillRoundRect(g, bx, by + 6.0, bw, bh, 22.0, rgba(0, 0, 0, 110));
    fillRoundRect(g, bx, by, bw, bh, 22.0, rgb(255, 250, 240));
    strokeRoundRect(g, bx, by, bw, bh, 22.0, rgb(232, 62, 68), 4.0);

    const lines = this.getL1TutorialLines(ctx);
    if (this.elfDlgIdx < lines.length) {
      const line = lines[this.elfDlgIdx];
      fillRoundRect(g, bx + 24.0, by - 22.0, 212.0, 42.0, 14.0, rgb(46, 168, 108));
      drawText(g, line.name || 'Guide Elf', bx + 130.0, by - 14.0, 24, rgb(255, 255, 255), 'center');
      drawWrappedUtf8Text(g, 23, rgb(38, 46, 62), bx + 32.0, by + 38.0, bw - 64.0, 10.0, line.text || '');
    }

    const blink = 0.55 + 0.45 * Math.sin(this.sceneTime * 5.0);
    drawText(g, 'Press Space ▶', bx + bw - 26.0, by + bh - 34.0, 17, rgbaf(0.45, 0.35, 0.25, blink), 'right');
  }

  drawResultReport(g, ctx) {
    const W = this.viewW;
    const H = ctx.config.screenHeight();

    g.fillStyle = rgba(8, 16, 32, 145);
    g.fillRect(0, 0, W, H);

    const spinDur = 0.92;
    const slapDur = 0.18;
    let cx = W * 0.5;
    let cy = H * 0.5;
    let angleRad = 0.0;
    let scaleX = 1.0;
    let scaleY = 1.0;
    let shadowOff = 10.0;

    if (this.reportTimer < spinDur) {
      const u = this.reportTimer / spinDur;
      const easeOut = 1.0 - (1.0 - u) * (1.0 - u);
      const startY = -280.0;
      cy = startY + (H * 0.5 - startY) * easeOut;
      cx = W * 0.5 + Math.sin(u * 6.283185) * 145.0 * (1.0 - u * 0.72);
      angleRad = -6.2831853 * (1.0 - easeOut);
      const flutter = 0.86 + 0.14 * Math.cos(u * 9.42477);
      const baseScale = 0.48 + 0.6 * easeOut;
      scaleX = baseScale * flutter;
      scaleY = baseScale;
      shadowOff = 24.0 * (1.0 - easeOut) + 12.0;
    } else if (this.reportTimer < spinDur + slapDur) {
      const v = (this.reportTimer - spinDur) / slapDur;
      const s = v < 0.45 ? 1.08 - 0.11 * (v / 0.45) : 0.97 + 0.03 * ((v - 0.45) / 0.55);
      scaleX = s;
      scaleY = s;
      shadowOff = 8.0;
    }

    const cardW = 580.0;
    const cardH = 506.0;
    const x = -cardW * 0.5;
    const y = -cardH * 0.5;

    g.save();
    g.translate(cx, cy);
    g.rotate(angleRad);
    g.scale(scaleX, scaleY);

    fillRoundRect(g, x + shadowOff * 0.8, y + shadowOff, cardW, cardH, 16.0, rgba(0, 0, 0, 115));
    fillRoundRect(g, x, y, cardW, cardH, 16.0, rgb(228, 198, 152));
    strokeRoundRect(g, x + 12.0, y + 12.0, cardW - 24.0, cardH - 24.0, 10.0, rgb(166, 126, 78), 3.0);

    fillRoundRect(g, x + 86.0, y - 16.0, cardW - 172.0, 56.0, 14.0, rgb(214, 52, 58));

    drawText(g, this.reportTitle, 0.0, y - 4.0, 28, rgb(255, 250, 236), 'center');
    drawText(g, this.levelName, 0.0, y + 48.0, 20, rgb(104, 72, 42), 'center');

    const starY = y + 112.0;
    const starLabels = [this.reportStar1Label, `${this.star2Score} pts`, `${this.star3Score} pts`];
    for (let i = 0; i < 3; i++) {
      const sx = (i - 1) * 116.0;
      const earned = i < this.earnedStars;
      const scol = earned ? rgb(252, 204, 42) : rgb(120, 96, 72);
      drawFivePointStar(g, sx, starY, 32.0, 14.0, scol);
      drawText(g, starLabels[i], sx, starY + 36.0, 17, earned ? rgb(112, 68, 18) : rgb(122, 96, 68), 'center');
    }

    const boxX = x + 46.0;
    const boxY = y + 170.0;
    const boxW = cardW - 92.0;
    const boxH = 160.0;
    fillRoundRect(g, boxX, boxY, boxW, boxH, 12.0, rgba(246, 232, 204, 215));

    const drawRow = (rowIdx, badgeCol, label, cnt, unitPts) => {
      const ry = boxY + 12.0 + rowIdx * 36.0;
      fillRoundRect(g, boxX + 18.0, ry + 2.0, 24.0, 22.0, 4.0, badgeCol);
      drawText(g, `${label} (${unitPts}) × ${cnt}`, boxX + 54.0, ry + 1.0, 20, rgb(76, 52, 32), 'left');
      drawText(g, `${cnt * unitPts} pts`, boxX + boxW - 20.0, ry + 1.0, 20, rgb(76, 52, 32), 'right');
    };
    drawRow(0, rgb(248, 198, 42), 'Yellow', this.countYellow, this.scoreYellow);
    drawRow(1, rgb(48, 154, 232), 'Blue', this.countBlue, this.scoreBlue);
    drawRow(2, rgb(232, 66, 68), 'Red', this.countRed, this.scoreRed);

    // Row 3: COMBO count & total combo bonus points
    {
      const ry = boxY + 12.0 + 3 * 36.0;
      fillRoundRect(g, boxX + 18.0, ry + 2.0, 24.0, 22.0, 4.0, rgb(186, 36, 118));
      strokeRoundRect(g, boxX + 18.0, ry + 2.0, 24.0, 22.0, 4.0, rgb(245, 192, 46), 2.0);
      drawText(g, `COMBO × ${this.comboTriggers}`, boxX + 54.0, ry + 1.0, 20, rgb(138, 32, 86), 'left');
      drawText(g, `+${this.totalComboBonus} pts`, boxX + boxW - 20.0, ry + 1.0, 20, rgb(138, 32, 86), 'right');
    }

    // Dashed divider line
    const dashY = y + 341.0;
    for (let dx = boxX + 8.0; dx < boxX + boxW - 14.0; dx += 18.0) {
      const dx2 = Math.min(dx + 10.0, boxX + boxW - 8.0);
      drawLine(g, dx, dashY, dx2, dashY, rgb(156, 116, 68), 2.5);
    }

    drawText(g, `Total: ${this.totalScore} pts`, 0.0, y + 352.0, 24, rgb(84, 48, 22), 'center');

    g.restore();

    if (!this.twoPlayerMode && this.reportTimer >= spinDur + slapDur) {
      const rReplay = this.reportReplayBtnRect(W, H);
      const rBase = this.reportBaseBtnRect(W, H);
      drawFlatButton(g, rReplay, 'Replay', 22, rgb(46, 168, 98), rgb(28, 122, 68), rgb(255, 255, 255), rReplay.contains(this.mouseX, this.mouseY), false, 16.0);
      drawFlatButton(g, rBase, 'Base', 22, rgb(226, 64, 68), rgb(168, 34, 38), rgb(255, 255, 255), rBase.contains(this.mouseX, this.mouseY), false, 16.0);
    }
  }

  // ---- Public Scene / GameplaySession API ----

  isLockingGlobalButtons() {
    return (
      this.phase === 'TutArrows' ||
      this.phase === 'TutSpace' ||
      this.phase === 'TutSkillE' ||
      this.phase === 'TutEncounter' ||
      this.phase === 'TutElfDialogue'
    );
  }

  resetSession(ctx) {
    this.loadLevelConfig(ctx);
    if (!this.twoPlayerMode) {
      ctx.audio.switchBgm(ctx.assets, this.bgmKey);
    }

    this.sceneTime = 0.0;
    this.elapsed = 0.0;
    this.bgScrollX = 0.0;
    this.playerX = 160.0;
    this.playerY = 175.0;
    this.playerVy = 0.0;
    this.hp = this.maxHp;
    this.giftsLeft = this.hasMegaBag ? this.megaBagCapacity : this.initialGifts;
    if (this.hasMegaBag) {
      this.giftCooldownDuration = Math.min(this.giftCooldownDuration, this.megaBagDropCooldownSec);
    }
    this.skillActiveTimer = 0.0;
    this.skillCooldown = this.hasActiveSkill ? this.skillInitialCooldownSec : 0.0;
    this.carolRingActive = false;
    this.carolRingRadius = 0.0;
    this.invulnTimer = 0.0;
    this.hitFlashTimer = 0.0;
    this.giftCooldown = 0.0;
    this.totalScore = 0;
    this.countYellow = 0;
    this.countBlue = 0;
    this.countRed = 0;
    this.earnedStars = 0;
    this.comboCount = 0;
    this.comboTriggers = 0;
    this.totalComboBonus = 0;
    this.lastPatternIdx = -1;
    this.nextHouseVariant = 0;
    this.nextHazardVariant = 0;
    this.lastKidGender = -1;
    this.sameKidGenderStreak = 0;
    this.lastKidOutfit = -1;
    this.nextBuffVariant = 0;
    this.surgeAnnounced = false;
    this.surgeBannerTimer = 0.0;
    this.missionFailed = false;
    this.tookDamageThisRun = false;
    this.levelMechanics.setSeed((this.worldRngState ^ 0xa5a5a5a5) >>> 0, this.twoPlayerMode);
    this.levelMechanics.reset();
    this.flyUpTimer = 0.0;
    this.reportTimer = 0.0;
    this.elfDlgIdx = 0;
    this.nextAirHazardTimer = 2.4;
    this.nextSpecialTimer = 2.6;
    this.nextBuffTimer = 2.8;

    this.houses = [];
    this.updrafts = [];
    this.hazards = [];
    this.buffs = [];
    this.gifts = [];
    this.popups = [];
    this.sparks = [];
    this.bgParticles = [];
    this.houseLowStreak = 0;
    this.houseHighStreak = 0;
    this.lastHouseLow = false;
    this.prevHouseLow = false;
    this.tutL1BuffSeen = ctx.save.data.tutorialGameplayL1Done;
    this.tutL1BirdSeen = ctx.save.data.tutorialGameplayL1Done;
    this.tutL1TreeSeen = ctx.save.data.tutorialGameplayL1Done;
    this.tutEncounterCompactLeft = false;
    this.firstL1PineSpawned = false;
    this.nextSnowballLongRange = false;
    this.tutEncounterText = '';

    const W = this.viewW;
    const H = ctx.config.screenHeight();

    let hx = 280.0;
    let idx = 0;
    while (hx < W + this.houseSpacing * 1.5) {
      this.spawnHouseAt(hx, H, idx >= 2);
      hx += this.houseSpacing + this.randRange(-30.0, 45.0);
      idx++;
    }

    if (!this.twoPlayerMode && this.levelId === 1 && !ctx.save.data.tutorialGameplayL1Done) {
      this.phase = 'TutArrows';
    } else {
      this.phase = 'Playing';
    }
  }

  onEnter(ctx) {
    this.twoPlayerMode = false;
    this.viewW = ctx.config.screenWidth();
    this.audioEnabled = true;
    this.customSleighKey = '';
    this.customSleighHitKey = '';
    this.forcedEquippedItem = '';
    this.resetSession(ctx);
  }

  init(ctx, lvlId, sleighKey, sleighHitKey, itemId, is2P, seed = 0) {
    this.twoPlayerMode = is2P;
    this.levelId = clamp(lvlId, 1, 6);
    this.viewW = is2P ? ctx.config.screenWidth() * 2 : ctx.config.screenWidth();
    this.audioEnabled = true;
    this.customSleighKey = sleighKey || '';
    this.customSleighHitKey = sleighHitKey || '';
    this.forcedEquippedItem = itemId || '';
    this.worldRngState = (seed !== 0 ? seed : 20261225) >>> 0;
    this.fxRngState = (this.worldRngState ^ 0x5a5a5a5a) >>> 0;
    this.resetSession(ctx);
  }

  handleEvent(ev, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();

    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      const mx = ev.x;
      const my = ev.y;

      if (this.phase === 'Playing') {
        if (this.backToBaseBtnRect(H).contains(mx, my)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_click');
          ctx.audio.playSfx(ctx.assets, 'sfx_transition');
          ctx.requestSceneChange('BasePlaceholder');
        } else if (this.hasActiveSkill && this.skillHudRect(H).contains(mx, my)) {
          this.activateSkill(ctx);
        }
      } else if (this.phase === 'ResultReport' && this.reportTimer >= 1.1) {
        if (this.reportReplayBtnRect(W, H).contains(mx, my)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_click');
          ctx.audio.playSfx(ctx.assets, 'sfx_transition');
          ctx.requestSceneChange('Gameplay');
        } else if (this.reportBaseBtnRect(W, H).contains(mx, my)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_click');
          ctx.audio.playSfx(ctx.assets, 'sfx_transition');
          ctx.requestSceneChange('BasePlaceholder');
        }
      }
    }
  }

  update(dt, ctx, ctrlOverride = null, allowAudio = true) {
    const ctrl = ctrlOverride || {
      up: ctx.input.up,
      down: ctx.input.down,
      left: ctx.input.left,
      right: ctx.input.right,
      dropJustPressed: ctx.input.spaceJustPressed,
      skillJustPressed: ctx.input.skillJustPressed,
    };

    this.audioEnabled = allowAudio;
    this.sceneTime += dt;
    const W = this.viewW;
    const H = ctx.config.screenHeight();

    for (const bp of this.bgParticles) {
      if (this.theme === 'northpole' || this.theme === 'alps') {
        bp.x -= bp.speed * 0.45 * dt;
        bp.y += bp.speed * dt;
        if (bp.y > H * 0.78) {
          bp.y = -8.0;
          bp.x = this.fxRandRange(0.0, W);
        }
        if (bp.x < -8.0) bp.x = W + 6.0;
      }
    }

    if (this.phase === 'TutArrows') {
      if (ctx.input.anyArrowPressed) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        this.phase = 'TutSpace';
      }
      return;
    }
    if (this.phase === 'TutSpace') {
      if (ctx.input.spaceJustPressed) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (this.getL1TutorialLines(ctx).length > 0) {
          this.elfDlgIdx = 0;
          this.phase = 'TutElfDialogue';
        } else {
          this.phase = 'Playing';
        }
      }
      return;
    }
    if (this.phase === 'TutEncounter') {
      if (ctx.input.spaceJustPressed) {
        ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
        if (this.tutL1BuffSeen && this.tutL1BirdSeen && this.tutL1TreeSeen) {
          ctx.save.data.tutorialGameplayL1Done = true;
          ctx.save.save();
        }
        this.phase = 'Playing';
      }
      return;
    }
    if (this.phase === 'TutSkillE') {
      if (ctx.input.skillJustPressed) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.save.data.tutorialSkillEDone = true;
        ctx.save.save();
        this.phase = 'Playing';
        this.activateSkill(ctx);
      }
      return;
    }
    if (this.phase === 'TutElfDialogue') {
      if (ctx.input.spaceJustPressed) {
        ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
        this.elfDlgIdx++;
        if (this.elfDlgIdx >= this.getL1TutorialLines(ctx).length) {
          this.phase = 'Playing';
        }
      }
      return;
    }

    if (this.phase === 'FlyUp') {
      this.flyUpTimer += dt;
      this.bgScrollX += this.scrollSpeed * 0.35 * dt;
      for (const h of this.houses) h.x -= this.scrollSpeed * dt;

      this.playerX += 110.0 * dt;
      this.playerY -= 360.0 * dt;

      for (let i = 0; i < 2; i++) {
        this.sparks.push({
          x: this.playerX + 16.0 + this.fxRandRange(-10.0, 10.0),
          y: this.playerY + this.sleighH * 0.6 + this.fxRandRange(-12.0, 12.0),
          vx: this.fxRandRange(-75.0, -20.0),
          vy: this.fxRandRange(30.0, 95.0),
          size: this.fxRandRange(5.0, 11.0),
          life: 0.65,
          maxLife: 0.65,
        });
      }
      for (const sp of this.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      this.sparks = this.sparks.filter((s) => s.life > 0.0);

      if (this.flyUpTimer >= 1.45) {
        this.phase = 'ResultReport';
        this.reportTimer = 0.0;
      }
      return;
    }

    if (this.phase === 'ResultReport') {
      this.reportTimer += dt;
      return;
    }

    this.elapsed += dt;
    const liveScroll = this.currentScrollSpeed();
    if (!this.surgeAnnounced && this.isInFinalSurge()) {
      this.surgeAnnounced = true;
      this.surgeBannerTimer = 3.2;
      this.playSfx(ctx, 'sfx_skill');
    }
    if (this.surgeBannerTimer > 0.0) {
      this.surgeBannerTimer = Math.max(0.0, this.surgeBannerTimer - dt);
    }

    this.levelMechanics.update(
      dt,
      liveScroll,
      this.sceneTime,
      W,
      H,
      Math.max(0.0, this.levelDuration - this.elapsed),
      this.bgScrollX,
      ctx.config.screenWidth()
    );
    {
      const mechSfx = this.levelMechanics.consumePendingSfx();
      if (mechSfx) {
        const sfxBoost = mechSfx === 'sfx_bigben_chime' ? 1.65 : 1.0;
        this.playSfx(ctx, mechSfx, sfxBoost);
      }
    }

    this.bgScrollX += liveScroll * 0.35 * dt;
    if (this.invulnTimer > 0.0) this.invulnTimer = Math.max(0.0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0.0) this.hitFlashTimer = Math.max(0.0, this.hitFlashTimer - dt);
    if (this.giftCooldown > 0.0) this.giftCooldown = Math.max(0.0, this.giftCooldown - dt);

    const vel = { vx: 0.0, vy: 0.0 };
    if (ctrl.left) vel.vx -= this.sleighSpeedX;
    if (ctrl.right) vel.vx += this.sleighSpeedX;
    if (ctrl.up) vel.vy -= this.sleighSpeedY;
    if (ctrl.down) vel.vy += this.sleighSpeedY;
    this.levelMechanics.modifyPlayerMotion(vel, this.playerX, this.playerY, this.sleighW, this.sleighH, this.sceneTime, this.isSkillActive('guardian_bell'));
    this.playerVy = vel.vy;
    this.playerX = clamp(this.playerX + vel.vx * dt, 16.0, W - this.sleighW - 16.0);
    const minTopY = this.theme === 'alps' ? 64.0 : 96.0;
    this.playerY = clamp(this.playerY + vel.vy * dt, minTopY, H - this.sleighH - 16.0);

    if (ctrl.dropJustPressed) {
      this.dropGift(ctx);
    }

    // Active Skill Timing & Trigger
    if (this.hasActiveSkill) {
      if (this.skillActiveTimer > 0.0) {
        this.skillActiveTimer -= dt;
        if (this.skillActiveTimer <= 0.0) {
          this.skillActiveTimer = 0.0;
          this.skillCooldown = this.skillCooldownSec;
        }
      } else if (this.skillCooldown > 0.0) {
        this.skillCooldown = Math.max(0.0, this.skillCooldown - dt);
        if (this.skillCooldown <= 0.0 && !this.twoPlayerMode && !ctx.save.data.tutorialSkillEDone) {
          this.phase = 'TutSkillE';
          return;
        }
      }
      if (ctrl.skillJustPressed) {
        this.activateSkill(ctx);
      }
    }

    for (const h of this.houses) h.x -= liveScroll * dt;
    this.houses = this.houses.filter((h) => h.x + h.w >= -120.0);
    let rightMost = 0.0;
    for (const h of this.houses) rightMost = Math.max(rightMost, h.x + h.w);
    if (rightMost < W + 220.0) {
      this.spawnHouseAt(rightMost + this.randRange(95.0, 165.0), H, true);
    }

    // Level 4 Updraft Columns
    if (this.theme === 'alps') {
      this.nextSpecialTimer -= dt;
      if (this.nextSpecialTimer <= 0.0) {
        this.updrafts.push({
          x: W + 40.0,
          w: this.updraftWidth,
          phase: this.randRange(0.0, 6.28),
        });
        this.nextSpecialTimer = this.updraftInterval * this.randRange(0.85, 1.15);
      }
      for (const u of this.updrafts) u.x -= liveScroll * dt;
      this.updrafts = this.updrafts.filter((u) => u.x + u.w >= -40.0);
    }

    // Level 6 Dedicated Dense Broadway Scissor Light Gates
    if (this.theme === 'newyork') {
      this.nyGateTimer -= dt;
      if (this.nyGateTimer <= 0.0) {
        let tooClose = false;
        for (const hz of this.hazards) {
          if (hz.kind === HazardKind.ScissorGate && hz.x > W - 360.0) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          const gapChoices = [184.0, 276.0, 366.0];
          let slot = this.nextRandInt() % 3;
          if (slot === this.lastNyGateSlot) slot = (slot + 1 + (this.nextRandInt() % 2)) % 3;
          this.lastNyGateSlot = slot;

          // Varied X-positions where warning line appears and blades extend (forces horizontal + vertical planning)
          const xZoneFracs = [0.78, 0.58, 0.38, 0.22];
          let xz = this.nextRandInt() % xZoneFracs.length;
          if (xz === this.lastNyGateXZone) xz = (xz + 1 + (this.nextRandInt() % (xZoneFracs.length - 1))) % xZoneFracs.length;
          this.lastNyGateXZone = xz;

          const gate = makeHazard(HazardKind.ScissorGate);
          gate.x = W + 56.0;
          gate.y = 80.0;
          gate.w = 34.0;
          gate.h = 435.0;
          gate.gateGapY = gapChoices[slot];
          gate.gateGapH = this.nyGateGapH;
          gate.gateTriggerX = W * xZoneFracs[xz];
          gate.gateWarnSec = this.nyGateWarnSec;
          gate.gateExtendSec = this.nyGateExtendSec;
          gate.gateState = 0;
          gate.gateStateTimer = 0.0;
          gate.gateCycle = 0.0;
          gate.hpDamage = this.nyGateDamage;
          gate.variant = this.nextHazardVariant++ & 1;
          this.hazards.push(gate);
        }
        const surgeMult = this.isInFinalSurge() ? 0.88 : 1.0;
        this.nyGateTimer = this.nyGateInterval * surgeMult;
      }
    }

    // Air hazards for L1~L6
    {
      this.nextAirHazardTimer -= dt;
      if (this.nextAirHazardTimer <= 0.0) {
        let airCount = 0;
        for (const hz of this.hazards) {
          if (getHazardFlags(hz.kind).destructibleByCarol) airCount++;
        }
        if (airCount < this.maxActiveHazards) {
          this.spawnAirHazard(W, H);
        }
        const baseInt =
          this.theme === 'northpole'
            ? this.birdInterval
            : this.theme === 'tokyo'
              ? this.diveCrowInterval
              : this.theme === 'taipei'
                ? this.lanternInterval
                : this.theme === 'alps'
                  ? this.snowballInterval
                  : this.theme === 'london'
                    ? this.crowInterval
                    : this.blimpInterval;
        this.nextAirHazardTimer = baseInt * this.currentSpawnIntervalMult() * this.randRange(0.82, 1.18);
      }
    }

    this.nextBuffTimer -= dt;
    if (this.nextBuffTimer <= 0.0) {
      this.spawnBuff(W);
      this.nextBuffTimer = this.buffInterval * this.randRange(0.85, 1.15);
    }

    // Update Hazards (100% synchronous speed scaling with liveScroll during Final Sprint!)
    const surgeRatio = liveScroll / Math.max(1.0, this.scrollSpeed);
    for (const hz of this.hazards) {
      if (hz.kind === HazardKind.SnowBird) {
        hz.x -= (liveScroll + hz.vx * surgeRatio) * dt;
        hz.y = hz.baseY + Math.sin(this.sceneTime * this.birdWaveFreq + hz.phase) * this.birdWaveAmp;
      } else if (hz.kind === HazardKind.DivingCrow) {
        if (hz.brakeMode && !hz.braked) {
          hz.x -= 580.0 * surgeRatio * dt;
          hz.y = hz.baseY + Math.sin(this.sceneTime * 12.0 + hz.phase) * 4.0;
          if (hz.x <= hz.brakeX) {
            hz.x = hz.brakeX;
            hz.braked = true;
            hz.targetX = this.playerX + this.sleighW * 0.5;
            hz.targetY = this.playerY + this.sleighH * 0.5;
          }
        } else if (!hz.diving) {
          hz.y = hz.baseY + Math.sin(this.sceneTime * 10.0 + hz.phase) * 5.0;
          if (!hz.brakeMode && hz.timer > this.diveCrowWarnSec * 0.3) {
            hz.targetX = this.playerX + this.sleighW * 0.5;
            hz.targetY = this.playerY + this.sleighH * 0.5;
          }
          hz.timer -= dt;
          if (hz.timer <= 0.0) {
            hz.diving = true;
            const cx = hz.x + hz.w * 0.5;
            const cy = hz.y + hz.h * 0.5;
            const dx = hz.targetX - cx;
            const dy = hz.targetY - cy;
            const len = Math.max(1.0, Math.hypot(dx, dy));
            const ux = Math.min(-0.25, dx / len);
            const uy = dy / len;
            const norm = Math.max(1.0, Math.hypot(ux, uy));
            const dashSpd = hz.brakeMode ? Math.max(this.diveCrowSpeed, 640.0) : this.diveCrowSpeed;
            hz.vx = (ux / norm) * dashSpd;
            hz.vy = (uy / norm) * dashSpd;
          }
        } else {
          hz.x += hz.vx * surgeRatio * dt;
          hz.y += hz.vy * dt;
        }
      } else if (hz.kind === HazardKind.ParadeSerpent) {
        hz.x -= (liveScroll + hz.vx * surgeRatio) * dt;
        hz.y = hz.baseY + Math.sin(this.sceneTime * hz.serpentFreq + hz.phase) * hz.serpentAmp;
      } else if (hz.kind === HazardKind.ScissorGate) {
        hz.x -= liveScroll * dt;
        hz.gateCycle += dt;
        if (hz.gateState === 0) {
          if (hz.x <= hz.gateTriggerX + liveScroll * hz.gateWarnSec) {
            hz.gateState = 1;
            hz.gateStateTimer = 0.0;
          }
        } else if (hz.gateState === 1) {
          hz.gateStateTimer += dt;
          if (hz.gateStateTimer >= hz.gateWarnSec) {
            hz.gateState = 2;
            hz.gateStateTimer = 0.0;
          }
        } else if (hz.gateState === 2) {
          hz.gateStateTimer += dt;
          if (hz.gateStateTimer >= hz.gateExtendSec) {
            hz.gateState = 3;
            hz.gateStateTimer = 0.0;
          }
        }
      } else if (hz.kind === HazardKind.DiscoRicochet) {
        hz.x += hz.vx * surgeRatio * dt;
        hz.y += hz.vy * dt;
        hz.spinAngle += 2.8 * dt;
        if (hz.y <= hz.ricochetMinY) {
          hz.y = hz.ricochetMinY;
          hz.vy = Math.abs(hz.vy);
        } else if (hz.y >= hz.ricochetMaxY) {
          hz.y = hz.ricochetMaxY;
          hz.vy = -Math.abs(hz.vy);
        }
      } else if (hz.kind === HazardKind.FogCrow) {
        hz.x -= (liveScroll + hz.vx * surgeRatio) * dt;
        hz.y = hz.baseY + Math.sin(this.sceneTime * this.crowWaveFreq + hz.phase) * this.crowWaveAmp;
      } else if (hz.kind === HazardKind.SkyLantern) {
        hz.x -= hz.vx * surgeRatio * dt;
        hz.y += hz.vy * dt;
        hz.x += Math.sin(this.sceneTime * 2.4 + hz.phase) * 18.0 * dt;
      } else if (hz.kind === HazardKind.Snowball) {
        hz.x -= (liveScroll + hz.vx * surgeRatio) * dt;
        hz.vy += this.snowballGravity * dt;
        hz.y += hz.vy * dt;
      } else if (hz.kind === HazardKind.BlimpWarning) {
        hz.timer -= dt;
        if (hz.timer <= 0.0) {
          hz.kind = HazardKind.BlimpActive;
          hz.x = W + 20.0;
        }
      } else if (hz.kind === HazardKind.BlimpActive) {
        hz.x -= hz.vx * surgeRatio * dt;
      } else if (hz.kind === HazardKind.TelescopeBeam) {
        hz.x -= liveScroll * dt;
        hz.beamAngleRad = hz.baseBeamAngleRad + Math.sin(this.sceneTime * hz.sweepSpeed + hz.phase) * hz.sweepAmpRad;
      } else {
        hz.x -= liveScroll * dt;
      }
    }
    this.hazards = this.hazards.filter((hz) => !(hz.x < -520.0 || hz.y < -140.0 || hz.y > H + 140.0));

    // Holy Carol golden ring clearing
    if (this.carolRingActive) {
      this.carolRingRadius += this.carolRingSpeed * dt;
      const maxR = Math.max(this.carolRingMaxRadius, W + 220.0);
      this.hazards = this.hazards.filter((hz) => {
        if (!getHazardFlags(hz.kind).destructibleByCarol) return true;
        const hcx = hz.x + hz.w * 0.5;
        const hcy = hz.y + hz.h * 0.5;
        const dist = Math.hypot(hcx - this.carolRingOriginX, hcy - this.carolRingOriginY);
        if (dist <= this.carolRingRadius + 24.0) {
          this.addPopup(hcx, hcy - 10.0, 'Cleared!', [255, 236, 118]);
          return false;
        }
        return true;
      });
      const clearedShards = this.levelMechanics.clearDestructiblesInRadius(
        this.carolRingOriginX,
        this.carolRingOriginY,
        this.carolRingRadius + 24.0
      );
      for (const pt of clearedShards) {
        this.addPopup(pt[0], pt[1] - 10.0, 'Cleared!', [255, 236, 118]);
      }
      if (this.carolRingRadius >= maxR) {
        this.carolRingActive = false;
      }
    }

    // Update Buffs
    for (const b of this.buffs) {
      b.x -= b.vx * surgeRatio * dt;
      if (b.kind === 'ParachuteBox') {
        b.y += b.vy * dt;
        b.x += Math.sin(this.sceneTime * 2.5 + b.phase) * 22.0 * dt;
      } else {
        b.y = b.baseY + Math.sin(this.sceneTime * this.buffWaveFreq + b.phase) * this.buffWaveAmp;
      }
    }
    this.buffs = this.buffs.filter((b) => !(b.collected || b.x + b.w < -80.0 || b.y > H + 60.0));

    // Update Dropped Gifts
    for (const gift of this.gifts) {
      if (!gift.active) continue;
      let inUpdraft = false;
      if (this.theme === 'alps') {
        for (const u of this.updrafts) {
          if (gift.x >= u.x && gift.x <= u.x + u.w) {
            inUpdraft = true;
            break;
          }
        }
      }
      if (inUpdraft) {
        gift.vy *= Math.max(0.0, 1.0 - 8.0 * dt);
        gift.vx = this.updraftGlideVx;
      } else {
        gift.vy += this.giftGravity * dt;
      }
      if (this.isSkillActive('magnet_sock')) {
        let bestDist = this.magnetRadiusPx;
        let targetX = 0.0;
        let targetY = 0.0;
        let found = false;
        for (const h of this.houses) {
          for (const c of h.chimneys) {
            if (c.scored) continue;
            const cx = h.x + c.offsetX + c.w * 0.5;
            const cy = h.y - h.roofH * 0.65 - c.h + 18.0;
            const d = Math.hypot(cx - gift.x, cy - gift.y);
            if (d < bestDist) {
              bestDist = d;
              targetX = cx;
              targetY = cy;
              found = true;
            }
          }
        }
        if (found) {
          const dx = targetX - gift.x;
          const dy = targetY - gift.y;
          const len = Math.max(1.0, Math.hypot(dx, dy));
          const pull = this.magnetPullSpeed;
          const lerp = Math.min(1.0, 9.0 * dt);
          gift.vx += ((dx / len) * pull - gift.vx) * lerp;
          gift.vy += ((dy / len) * pull - gift.vy) * lerp;
        }
      }
      this.levelMechanics.modifyGiftPhysics(gift, dt);
      gift.x += gift.vx * dt;
      gift.y += gift.vy * dt;
      gift.rot += gift.rotSpeed * dt;

      for (const h of this.houses) {
        for (const c of h.chimneys) {
          if (c.scored) continue;
          const cx = h.x + c.offsetX;
          const cy = h.y - h.roofH * 0.65 - c.h + 12.0;
          if (
            rectOverlap(
              gift.x - this.giftSize * 0.45,
              gift.y - this.giftSize * 0.45,
              this.giftSize * 0.9,
              this.giftSize * 0.9,
              cx - 6.0,
              cy - 6.0,
              c.w + 12.0,
              c.h * 0.55
            )
          ) {
            c.scored = true;
            gift.active = false;
            let pts = this.scoreRed;
            let textCol = [255, 244, 244];
            let borderCol = [255, 96, 102];
            let bgCol = [68, 14, 24, 232];
            if (c.color === 'Yellow') {
              pts = this.scoreYellow;
              this.countYellow++;
              textCol = [255, 244, 150];
              borderCol = [255, 214, 48];
              bgCol = [48, 32, 8, 235];
            } else if (c.color === 'Blue') {
              pts = this.scoreBlue;
              this.countBlue++;
              textCol = [220, 248, 255];
              borderCol = [72, 216, 255];
              bgCol = [10, 36, 68, 235];
            } else {
              this.countRed++;
            }
            this.comboCount++;
            const comboBonus =
              this.comboCount >= 2 ? Math.min(this.comboBonusMax, (this.comboCount - 1) * this.comboBonusPerStep) : 0;
            this.totalScore += pts + comboBonus;
            this.playSfx(ctx, 'sfx_score');
            this.addPopup(cx + c.w * 0.5, cy - 14.0, `+${pts}`, textCol, true, bgCol, borderCol, 22);
            if (this.comboCount >= 2) {
              this.comboTriggers++;
              this.totalComboBonus += comboBonus;
              this.addPopup(cx + c.w * 0.5, cy - 50.0, `COMBO x${this.comboCount}`, [255, 244, 128], true, [138, 18, 86, 238], [255, 224, 66], 20);
            }
            break;
          }
        }
        if (!gift.active) break;
      }

      if (gift.y > H + 50.0 || gift.x > W + 80.0) {
        gift.active = false;
        this.comboCount = 0;
      }
    }
    this.gifts = this.gifts.filter((gift) => gift.active);

    // Player Collisions
    if (this.phase === 'Playing') {
      const { rx: px, ry: py, rw: pw, rh: ph } = this.getPlayerHitbox();

      // 1. Buffs
      for (const b of this.buffs) {
        if (b.collected) continue;
        if (rectOverlap(px, py, pw, ph, b.x, b.y, b.w, b.h)) {
          b.collected = true;
          const oldHp = this.hp;
          this.hp = Math.min(this.maxHp, this.hp + b.hpHeal);
          this.playSfx(ctx, 'sfx_buff');
          this.addPopup(b.x + b.w * 0.5, b.y - 8.0, this.hp > oldHp ? '+1 HP' : 'Full HP', [255, 232, 92]);
        }
      }

      if (this.invulnTimer <= 0.0) {
        // 2. Houses & Chimneys
        const flatRoofTheme = this.theme === 'tokyo' || this.theme === 'newyork';
        for (const h of this.houses) {
          let hitHouse = rectOverlap(px, py, pw, ph, h.x + 4.0, h.y + 4.0, h.w - 8.0, h.h);
          if (!hitHouse) {
            if (flatRoofTheme) {
              hitHouse = rectOverlap(px, py, pw, ph, h.x - 4.0, h.y - h.roofH + 2.0, h.w + 8.0, h.roofH + 2.0);
            } else {
              hitHouse = rectIntersectsTriangle(
                px,
                py,
                pw,
                ph,
                h.x - 10.0,
                h.y + 4.0,
                h.x + h.w + 10.0,
                h.y + 4.0,
                h.x + h.w * 0.5,
                h.y - h.roofH + 3.0
              );
            }
          }
          if (hitHouse) {
            this.takeDamage(this.houseDamage, ctx);
            break;
          }
          for (const c of h.chimneys) {
            const cx = h.x + c.offsetX;
            const cy = h.y - h.roofH * 0.65 - c.h + 12.0;
            const bodyH = Math.max(8.0, h.y + 8.0 - (cy + 10.0));
            const hitBody = rectOverlap(px, py, pw, ph, cx + 2.0, cy + 10.0, c.w - 4.0, bodyH);
            const hitRim = rectOverlap(px, py, pw, ph, cx - 4.0, cy + 1.0, c.w + 8.0, 11.0);
            if (hitBody || hitRim) {
              this.takeDamage(this.chimneyDamage, ctx);
              break;
            }
          }
          if (this.invulnTimer > 0.0 || this.phase !== 'Playing') break;
        }

        // Level 1 Just-in-Time Encounter Tutorials (Buff / Bird / PineTree)
        if (!this.twoPlayerMode && this.levelId === 1 && !ctx.save.data.tutorialGameplayL1Done && this.phase === 'Playing') {
          if (!this.tutL1BuffSeen) {
            for (const b of this.buffs) {
              if (!b.collected && b.x > this.playerX + 60.0 && b.x < this.playerX + 360.0 && b.y > 70.0 && b.y < H - 90.0) {
                this.tutL1BuffSeen = true;
                this.tutEncounterCompactLeft = false;
                this.tutEncounterRect = new RectF(b.x - 22.0, b.y - 22.0, b.w + 44.0, b.h + 44.0);
                this.tutEncounterText = 'Look! A glowing yellow gift ahead—fly into it to recover 1 HP!';
                this.phase = 'TutEncounter';
                ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
                return;
              }
            }
          }
          if (!this.tutL1BirdSeen) {
            for (const hz of this.hazards) {
              const dx = hz.x - (this.playerX + this.sleighW);
              if (hz.kind === HazardKind.SnowBird && dx > 40.0 && dx < 320.0) {
                this.tutL1BirdSeen = true;
                this.tutEncounterCompactLeft = false;
                this.tutEncounterRect = new RectF(hz.x - 18.0, hz.y - 18.0, hz.w + 36.0, hz.h + 36.0);
                this.tutEncounterText = 'Watch out for birds above! Hitting airborne hazards costs sleigh HP!';
                this.phase = 'TutEncounter';
                ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
                return;
              }
            }
          }
          if (!this.tutL1TreeSeen) {
            for (const hz of this.hazards) {
              const dx = hz.x - (this.playerX + this.sleighW);
              const fullyVisibleOnRight = hz.x + hz.w <= W - 18.0 && hz.x >= W * 0.58;
              if (hz.kind === HazardKind.PineTree && (fullyVisibleOnRight || (dx > 40.0 && dx < 320.0))) {
                this.tutL1TreeSeen = true;
                this.tutEncounterCompactLeft = true;
                this.tutEncounterRect = new RectF(hz.x - 16.0, hz.y - 16.0, hz.w + 32.0, hz.h + 28.0);
                this.tutEncounterText = 'Watch the tall pine ahead! Hitting solid obstacles costs sleigh HP!';
                this.phase = 'TutEncounter';
                ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
                return;
              }
            }
          }
        }

        // 3. Level-Specific Mechanic Hazards
        if (this.invulnTimer <= 0.0 && this.phase === 'Playing') {
          const mechDmg = this.levelMechanics.checkPlayerDamage(px, py, pw, ph);
          if (mechDmg > 0) {
            this.takeDamage(mechDmg, ctx);
          }
        }

        // 4. Hazards
        if (this.invulnTimer <= 0.0 && this.phase === 'Playing') {
          for (const hz of this.hazards) {
            if (hz.kind === HazardKind.BlimpWarning) continue;
            let hit = false;
            if (hz.kind === HazardKind.TelescopeBeam) {
              if (this.theme === 'london' && (hz.variant & 1) === 1) {
                const poleX = hz.x - 44.0;
                const poleTopY = hz.y - 178.0;
                const hitFlag = rectOverlap(px, py, pw, ph, poleX + 2.0, poleTopY + 4.0, hz.w, hz.h);
                const hitPole = rectOverlap(px, py, pw, ph, poleX - 3.0, poleTopY, 8.0, 200.0);
                hit = hitFlag || hitPole;
              } else if ((hz.variant & 1) === 0) {
                const shX = hz.x + 12.0;
                const shY = hz.y - 16.0;
                const lensX = shX + Math.cos(hz.beamAngleRad) * 32.0;
                const lensY = shY + Math.sin(hz.beamAngleRad) * 32.0;
                hit = rectIntersectsCone(px, py, pw, ph, lensX, lensY, hz.beamLen, hz.beamAngleRad, hz.beamHalfRad);
              } else {
                hit = rectIntersectsCone(px, py, pw, ph, hz.x, hz.y, hz.beamLen, hz.beamAngleRad, hz.beamHalfRad);
              }
            } else if (hz.kind === HazardKind.ScissorGate) {
              if (hz.gateState === 2) {
                const gapTop = hz.gateGapY - hz.gateGapH * 0.5;
                const gapBot = hz.gateGapY + hz.gateGapH * 0.5;
                const hitTop = rectOverlap(px, py, pw, ph, hz.x + 5.0, 80.0, hz.w - 10.0, Math.max(0.0, gapTop - 80.0));
                const hitBot = rectOverlap(px, py, pw, ph, hz.x + 5.0, gapBot, hz.w - 10.0, Math.max(0.0, 515.0 - gapBot));
                hit = hitTop || hitBot;
              }
            } else if (hz.kind === HazardKind.PineTree) {
              hit = rectOverlap(px, py, pw, ph, hz.x + hz.w * 0.22, hz.y + 18.0, hz.w * 0.56, hz.h - 18.0);
            } else if (hz.kind === HazardKind.IcicleCliff) {
              hit = rectOverlap(px, py, pw, ph, hz.x + 10.0, hz.y, hz.w - 20.0, hz.h - 16.0);
            } else {
              hit = rectOverlap(px, py, pw, ph, hz.x + 8.0, hz.y + 8.0, hz.w - 16.0, hz.h - 16.0);
            }
            if (hit) {
              this.takeDamage(hz.hpDamage, ctx);
              break;
            }
          }
        }
      }
    }

    for (const p of this.popups) {
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.popups = this.popups.filter((f) => f.life > 0.0);

    if (this.phase === 'Playing') {
      if (this.elapsed >= this.levelDuration) {
        this.beginFlyUp(false, ctx);
      } else if (this.giftsLeft <= 0 && this.gifts.length === 0) {
        this.beginFlyUp(false, ctx);
      }
    }
  }

  render(g, ctx) {
    this.renderWorld(g, ctx, true);
  }

  renderWorld(g, ctx, drawSinglePlayerHud) {
    const W = this.viewW;
    const H = ctx.config.screenHeight();

    // ==== LAYER 1: Seamless Mirror-Tiled Pure Scenic Background ====
    const bg = ctx.assets.getBitmap(this.bgKey);
    if (bg) {
      const bw = bg.naturalWidth || bg.width;
      const bh = bg.naturalHeight || bg.height;
      const tileW = ctx.config.screenWidth();
      const drawH = H;
      const firstTile = Math.floor(this.bgScrollX / tileW);
      const startX = -(this.bgScrollX - firstTile * tileW);
      for (let i = 0; startX + i * tileW < W + tileW; i++) {
        const tileIdx = firstTile + i;
        const x = startX + i * tileW;
        if ((tileIdx & 1) !== 0) {
          g.save();
          g.translate(x + tileW + 1.0, 0);
          g.scale(-1, 1);
          g.drawImage(bg, 0, 0, bw, bh, 0, 0, tileW + 1.0, drawH);
          g.restore();
        } else {
          g.drawImage(bg, 0, 0, bw, bh, x, 0, tileW + 1.0, drawH);
        }
      }
    } else {
      g.fillStyle = rgb(16, 26, 62);
      g.fillRect(0, 0, W, H);
    }

    for (const bp of this.bgParticles) {
      if (this.theme === 'northpole' || this.theme === 'alps') {
        fillCircle(g, bp.x, bp.y, bp.size, rgba(255, 255, 255, 190));
      } else {
        const tw = 0.45 + 0.55 * Math.sin(this.sceneTime * 3.0 + bp.phase);
        fillCircle(g, bp.x, bp.y, bp.size * 0.7, rgbaf(1.0, 0.96, 0.78, tw * 0.65));
      }
    }

    // Level 4 Updraft Columns & LevelMechanics background layer
    this.levelMechanics.renderBehindEntities(g, W, H, this.sceneTime);
    for (const u of this.updrafts) {
      drawUpdraft(g, u, H, this.theme, this.sceneTime);
    }

    // ==== LAYER 2: Player Sleigh & Active Skill FX ====
    if (this.phase !== 'FlyUp' && this.phase !== 'ResultReport') {
      this.drawPlayer(g, ctx);
      this.drawActiveSkillEffects(g, ctx);
    }

    // ==== LAYER 3: Obstacles & Buffs ====
    for (const h of this.houses) drawHouseAndChimneys(g, h, H, this.theme);
    for (const hz of this.hazards) drawHazard(g, hz, ctx, this.theme, this.sceneTime, W);
    for (const b of this.buffs) drawBuff(g, b, ctx, this.theme, this.sceneTime);

    // ==== LAYER 4: Dropped Gifts & Popups ====
    for (const gift of this.gifts) drawGiftBoxVector(g, gift.x, gift.y, this.giftSize, gift.colorIdx, gift.rot);

    this.levelMechanics.renderForegroundOverlay(g, W, H, this.sceneTime, 26, 72);

    for (const p of this.popups) {
      const a = clamp(p.life / p.maxLife, 0.0, 1.0);
      if (p.hasPill) {
        g.save();
        g.font = fontSpec(p.fontSize, false);
        const tw = g.measureText(p.text).width;
        g.restore();
        const th = getLineHeight(p.fontSize);
        const padX = 12.0;
        const padY = 5.0;
        const [br, bgC, bb, ba] = p.pillBgRgba;
        const [er, eg, eb] = p.pillBorderRgb;
        fillRoundRect(g, p.x - tw * 0.5 - padX, p.y - padY, tw + padX * 2.0, th + padY * 2.0, 10.0, rgba(br, bgC, bb, Math.round(ba * a)));
        strokeRoundRect(g, p.x - tw * 0.5 - padX, p.y - padY, tw + padX * 2.0, th + padY * 2.0, 10.0, rgba(er, eg, eb, Math.round(255 * a)), 2.5);
      }
      const [cr, cg, cb] = p.colorRgb;
      drawOutlinedText(g, p.fontSize, rgba(cr, cg, cb, Math.round(a * 255)), rgba(12, 16, 28, Math.round(a * 240)), p.x, p.y, 'center', 2, p.text);
    }

    // Final Surge banner
    if (this.phase === 'Playing' && this.surgeBannerTimer > 0.0) {
      const alpha = clamp(this.surgeBannerTimer * 1.4, 0.0, 1.0);
      const pulse = 0.92 + 0.08 * Math.sin(this.sceneTime * 12.0);
      const bw = 270.0 * pulse;
      const bx = W * 0.5;
      const by = 104.0;
      fillRoundRect(g, bx - bw * 0.5, by, bw, 48.0, 16.0, rgba(182, 26, 36, Math.round(230 * alpha)));
      strokeRoundRect(g, bx - bw * 0.5, by, bw, 48.0, 16.0, rgba(255, 224, 66, Math.round(255 * alpha)), 3.0);
      drawOutlinedText(g, 26, rgba(255, 244, 148, Math.round(255 * alpha)), rgba(32, 12, 16, Math.round(240 * alpha)), bx, by + 8.0, 'center', 2, 'Final Rush!');
    }

    // ==== LAYER 5: HUD ====
    if (drawSinglePlayerHud) {
      this.drawHud(g, ctx);
    }

    // ==== Fly-Up Highest Layer ====
    if (this.phase === 'FlyUp') {
      for (const sp of this.sparks) {
        const a = clamp(sp.life / sp.maxLife, 0.0, 1.0);
        drawFourPointStar(g, sp.x, sp.y, sp.size * a, rgbaf(1.0, 0.88, 0.35, a));
      }
      this.drawPlayer(g, ctx);
    }

    // ==== Level 1 Tutorial & Result Report ====
    if (this.phase === 'TutArrows') {
      TutorialOverlay.drawFullDim(g, W, H, ctx.config);
      TutorialOverlay.drawArrowsPrompt(g, ctx.assets, ctx.config, W * 0.5, H * 0.45, this.sceneTime, 0.92);
      drawOutlinedText(g, 30, rgb(255, 248, 220), rgb(20, 32, 58), W * 0.5, H * 0.69, 'center', 2, 'Use Arrow Keys (↑ ↓ ← →) to fly!');
    } else if (this.phase === 'TutSpace') {
      TutorialOverlay.drawFullDim(g, W, H, ctx.config);
      TutorialOverlay.drawSpacebarPrompt(g, ctx.assets, ctx.config, W * 0.5, H * 0.46, this.sceneTime, 0.92);
      drawOutlinedText(g, 30, rgb(255, 248, 220), rgb(20, 32, 58), W * 0.5, H * 0.67, 'center', 2, 'Press SPACE to drop a gift!');
    } else if (this.phase === 'TutSkillE') {
      TutorialOverlay.drawFullDim(g, W, H, ctx.config);
      TutorialOverlay.drawEKeyPrompt(g, ctx.config, W * 0.5, H * 0.46, this.sceneTime, 0.96);
      drawOutlinedText(g, 30, rgb(255, 248, 220), rgb(20, 32, 58), W * 0.5, H * 0.67, 'center', 2, 'Skill ready! Press E to activate!');
    } else if (this.phase === 'TutEncounter') {
      TutorialOverlay.drawSpotlightDim(g, W, H, this.tutEncounterRect.x, this.tutEncounterRect.y, this.tutEncounterRect.w, this.tutEncounterRect.h, 0.72);
      strokeRoundRect(g, this.tutEncounterRect.x, this.tutEncounterRect.y, this.tutEncounterRect.w, this.tutEncounterRect.h, 14.0, rgb(255, 224, 72), 4.0);
      const elf = ctx.assets.getBitmap('elf_guide');
      if (elf) {
        const ew = elf.naturalWidth || elf.width;
        const eh = elf.naturalHeight || elf.height;
        const sc = (this.tutEncounterCompactLeft ? 286.0 : 310.0) / Math.max(1.0, eh);
        const ex = this.tutEncounterCompactLeft ? 22.0 : 34.0;
        g.drawImage(elf, ex, H - eh * sc, ew * sc, eh * sc);
      }
      const bx = this.tutEncounterCompactLeft ? 264.0 : 300.0;
      const bh = this.tutEncounterCompactLeft ? 186.0 : 162.0;
      const by = this.tutEncounterCompactLeft ? 506.0 : 528.0;
      const bw = this.tutEncounterCompactLeft ? Math.min(680.0, Math.max(460.0, this.tutEncounterRect.x - bx - 28.0)) : 928.0;
      fillRoundRect(g, bx, by, bw, bh, 22.0, rgba(248, 251, 255, 248));
      strokeRoundRect(g, bx, by, bw, bh, 22.0, rgb(42, 118, 205), 4.0);
      fillRoundRect(g, bx + 24.0, by - 24.0, 226.0, 44.0, 16.0, rgb(27, 138, 90));
      strokeRoundRect(g, bx + 24.0, by - 24.0, 226.0, 44.0, 16.0, rgb(255, 255, 255), 3.0);
      drawText(g, 'Guide Elf', bx + 137.0, by - 16.0, 24, rgb(255, 255, 255), 'center');
      drawWrappedUtf8Text(g, 24, rgb(24, 38, 62), bx + 32.0, by + 34.0, bw - 64.0, 10.0, this.tutEncounterText);
      const blink = 0.55 + 0.45 * Math.sin(this.sceneTime * 4.5);
      drawText(g, 'Press Space ▸', bx + bw - 26.0, by + bh - 34.0, 19, rgbaf(0.16, 0.42, 0.72, blink), 'right');
    } else if (this.phase === 'TutElfDialogue') {
      this.drawElfDialogue(g, ctx);
    } else if (this.phase === 'ResultReport') {
      this.drawResultReport(g, ctx);
    }
  }

  // Read-only state getters for TwoPlayerRaceScene HUD & Settlement
  getMaxHp() { return this.maxHp; }
  getHp() { return this.hp; }
  getGifts() { return this.giftsLeft; }
  getScore() { return this.totalScore; }
  getEarnedStars() { return this.earnedStars; }
  getLevelId() { return this.levelId; }
  getLevelShortName() { return this.levelShortName; }
  getEquippedItem() { return this.equippedItemId; }
  getSkillActiveSec() { return this.skillActiveTimer; }
  getSkillCooldownSec() { return this.skillCooldown; }
  getRemainingSec() { return Math.max(0.0, this.levelDuration - this.elapsed); }
  getProgressRatio() { return clamp(this.elapsed / Math.max(1.0, this.levelDuration), 0.0, 1.0); }
  isFinished() { return this.phase === 'ResultReport'; }
  isReportSettled() { return this.phase === 'ResultReport' && this.reportTimer >= 1.12; }
}

export const GameplaySession = GameplayScene;
