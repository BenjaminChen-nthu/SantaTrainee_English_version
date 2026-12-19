// TitleIntroScene.js - 1:1 port of src/scenes/TitleIntroScene.hpp

import {
  RectF,
  rgb,
  rgba,
  rgbaf,
  drawOutlinedText,
  fillCircle,
  strokeCircle,
  drawLine,
  drawFlatButton,
  drawTintedScaledBitmap,
} from '../core/UiHelpers.js';

export class TitleIntroScene {
  constructor(skipStarryHold = false) {
    this.skipStarryHold = skipStarryHold;
    this.stage = skipStarryHold ? 'PanningDown' : 'StarryHold'; // 'StarryHold' | 'PanningDown' | 'TitleDropping' | 'Ready'
    this.timer = 0;
    this.globalTime = 0;
    this.cameraY = 0;

    this.titleY = -260;
    this.titleVy = 0;
    this.bounceCount = 0;

    this.radarAngle = 0;
    this.elfSpawnTimer = 0;
    this.elves = [];
    this.lights = [];

    this.mouseX = 0;
    this.mouseY = 0;
    this.wasStartHovered = false;
  }

  isLockingGlobalButtons() {
    return false;
  }

  startBtnRect(ctx) {
    const ti = ctx.config.game?.title_intro || {};
    return new RectF(
      ti.start_btn_x ?? 515,
      ti.start_btn_y ?? 445,
      ti.start_btn_w ?? 250,
      ti.start_btn_h ?? 74
    );
  }

  initBaseLights() {
    this.lights = [
      { x: 640, y: 325, r: 255 / 255, g: 230 / 255, b: 80 / 255, phase: 0.0 },
      { x: 605, y: 385, r: 255 / 255, g: 90 / 255, b: 90 / 255, phase: 1.1 },
      { x: 675, y: 392, r: 90 / 255, g: 235 / 255, b: 255 / 255, phase: 2.3 },
      { x: 575, y: 455, r: 255 / 255, g: 220 / 255, b: 75 / 255, phase: 0.7 },
      { x: 640, y: 468, r: 255 / 255, g: 100 / 255, b: 120 / 255, phase: 1.9 },
      { x: 705, y: 458, r: 110 / 255, g: 255 / 255, b: 165 / 255, phase: 3.0 },
      { x: 548, y: 530, r: 90 / 255, g: 235 / 255, b: 255 / 255, phase: 0.4 },
      { x: 612, y: 540, r: 255 / 255, g: 225 / 255, b: 85 / 255, phase: 2.5 },
      { x: 688, y: 535, r: 255 / 255, g: 95 / 255, b: 95 / 255, phase: 1.5 },
      { x: 735, y: 525, r: 255 / 255, g: 225 / 255, b: 85 / 255, phase: 3.6 },
    ];
  }

  spawnElf(ctx) {
    const ti = ctx.config.game?.title_intro || {};
    const spdMin = ti.elf_speed_min ?? 95;
    const spdMax = ti.elf_speed_max ?? 165;
    const spd = spdMin + Math.random() * (spdMax - spdMin);

    const e = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      bobPhase: Math.random() * Math.PI * 2,
      active: true,
    };

    const flyOut = Math.random() < 0.5;
    const toRight = Math.random() < 0.5;

    if (flyOut) {
      e.x = 640 + (Math.random() * 80 - 40);
      e.y = 440 + (Math.random() * 100 - 50);
      e.vx = toRight ? spd : -spd;
      e.vy = -14 - Math.random() * 24;
    } else {
      e.x = toRight ? -30 : ctx.config.screenWidth() + 30;
      e.y = 260 + Math.random() * 190;
      e.vx = toRight ? spd : -spd;
      e.vy = (470 - e.y) * 0.14;
    }
    this.elves.push(e);
  }

  onEnter(ctx) {
    this.stage = this.skipStarryHold ? 'PanningDown' : 'StarryHold';
    this.timer = 0;
    this.globalTime = 0;
    this.cameraY = 0;
    const ti = ctx.config.game?.title_intro || {};
    this.titleY = ti.title_start_y ?? -260;
    this.titleVy = 0;
    this.bounceCount = 0;
    this.radarAngle = 0;
    this.elfSpawnTimer = 0.6;
    this.elves = [];
    this.initBaseLights();
    this.wasStartHovered = false;
  }

  onExit() {}

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      if (this.stage === 'Ready') {
        const hov = this.startBtnRect(ctx).contains(this.mouseX, this.mouseY);
        if (hov && !this.wasStartHovered) {
          ctx.audio.playSfx(ctx.assets, 'sfx_hover');
        }
        this.wasStartHovered = hov;
      }
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      if (this.stage === 'Ready' && this.startBtnRect(ctx).contains(ev.x, ev.y)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.audio.playSfx(ctx.assets, 'sfx_transition');
        ctx.requestSceneChange('CharacterSelect');
      }
    }
  }

  update(dt, ctx) {
    this.globalTime += dt;
    const ti = ctx.config.game?.title_intro || {};
    const screenH = ctx.config.screenHeight();

    this.radarAngle += (ti.radar_speed_rad ?? 2.4) * dt;
    this.elfSpawnTimer -= dt;
    if (this.elfSpawnTimer <= 0) {
      this.spawnElf(ctx);
      this.elfSpawnTimer = ti.elf_spawn_interval_sec ?? 2.2;
    }
    for (const e of this.elves) {
      if (!e.active) continue;
      e.x += e.vx * dt;
      e.y += (e.vy + Math.sin(this.globalTime * 4.5 + e.bobPhase) * 18) * dt;
      if (e.x < -100 || e.x > ctx.config.screenWidth() + 100 || e.y < -80 || e.y > screenH + 80) {
        e.active = false;
      }
    }
    this.elves = this.elves.filter((e) => e.active);

    if (this.stage === 'StarryHold') {
      this.timer += dt;
      if (this.timer >= (ti.starry_hold_sec ?? 3.0)) {
        this.stage = 'PanningDown';
        this.timer = 0;
      }
    } else if (this.stage === 'PanningDown') {
      this.timer += dt;
      const panDur = ti.pan_duration_sec ?? 2.0;
      const t = Math.min(this.timer / panDur, 1.0);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) * 0.5;
      this.cameraY = screenH * ease;
      if (t >= 1.0) {
        this.cameraY = screenH;
        this.stage = 'TitleDropping';
      }
    } else if (this.stage === 'TitleDropping') {
      const gravity = ti.title_gravity ?? 2200;
      const targetY = ti.title_target_y ?? 145;
      const bounce = ti.title_bounce ?? 0.36;
      this.titleVy += gravity * dt;
      this.titleY += this.titleVy * dt;
      if (this.titleY >= targetY) {
        this.titleY = targetY;
        if (this.bounceCount === 0) {
          ctx.audio.playSfx(ctx.assets, 'sfx_title_drop');
        }
        if (Math.abs(this.titleVy) > 120 && this.bounceCount < 2) {
          this.titleVy = -this.titleVy * bounce;
          this.bounceCount++;
        } else {
          this.titleVy = 0;
          this.stage = 'Ready';
        }
      }
    }
  }

  render(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();
    const ti = ctx.config.game?.title_intro || {};

    const pano = ctx.assets.getBitmap('intro_panorama');
    if (pano) {
      g.drawImage(pano, 0, -this.cameraY, W, H * 2);
    }

    const baseOffsetY = H - this.cameraY;
    if (baseOffsetY < H + 40) {
      for (const l of this.lights) {
        const pulse = 0.45 + 0.55 * Math.sin(this.globalTime * 4.5 + l.phase);
        fillCircle(g, l.x, l.y + baseOffsetY, 10 * pulse, rgbaf(l.r, l.g, l.b, 0.35 * pulse));
        fillCircle(g, l.x, l.y + baseOffsetY, 4, rgbaf(l.r, l.g, l.b, 0.7 + 0.3 * pulse));
      }

      const rx = ti.radar_x ?? 700;
      const ry = (ti.radar_y ?? 310) + baseOffsetY;
      const rr = ti.radar_radius ?? 38;
      strokeCircle(g, rx, ry, rr, rgba(120, 245, 255, 110), 2);
      const sweepX = rx + Math.cos(this.radarAngle) * rr;
      const sweepY = ry + Math.sin(this.radarAngle) * rr;
      drawLine(g, rx, ry, sweepX, sweepY, rgba(140, 255, 255, 210), 3);
      const waveR = (this.globalTime * 32) % rr;
      const waveA = 1.0 - waveR / rr;
      strokeCircle(g, rx, ry, waveR, rgbaf(0.45, 0.95, 1.0, 0.65 * waveA), 2);

      const elfBmp = ctx.assets.getBitmap('elf_flying');
      const elfScale = ti.elf_scale ?? 0.28;
      if (elfBmp) {
        const ew = elfBmp.naturalWidth || elfBmp.width;
        const eh = elfBmp.naturalHeight || elfBmp.height;
        const dw = ew * elfScale;
        const dh = eh * elfScale;
        for (const e of this.elves) {
          if (!e.active) continue;
          drawTintedScaledBitmap(
            g, elfBmp,
            e.x - dw * 0.5, e.y + baseOffsetY - dh * 0.5, dw, dh,
            255, 255, 255, 1.0, e.vx < 0
          );
        }
      }
    }

    if (this.stage === 'TitleDropping' || this.stage === 'Ready') {
      const logo = ctx.assets.getBitmap('title_logo');
      if (logo) {
        const lw = logo.naturalWidth || logo.width;
        g.drawImage(logo, (W - lw) * 0.5, this.titleY);
      } else {
        drawOutlinedText(g, 72, rgb(240, 175, 88), rgb(78, 38, 12), W * 0.5, this.titleY, 'center', 5, ti.title_line1 ?? 'SANTA');
        drawOutlinedText(g, 64, rgb(240, 175, 88), rgb(78, 38, 12), W * 0.5, this.titleY + 95, 'center', 5, ti.title_line2 ?? 'TRAINEE');
      }
    }

    if (this.stage === 'Ready') {
      const btn = this.startBtnRect(ctx);
      const hov = btn.contains(this.mouseX, this.mouseY);
      drawFlatButton(g, btn, 'START', 32, rgb(235, 56, 62), rgb(168, 28, 34), rgb(255, 255, 255), hov, false, 24);
    }
  }
}
