// PreGameIntroScene.js - Muted MP4 Opening Video Player + Seamless Starry Sky Handoff
// Plays assets/video/intro_opening.mp4 (4 stitched clips with smooth crossfades ending
// seamlessly on the exact top half of intro_panorama.png), keeps the bottom-right "Skip ▸"
// button, and displays the hot-pink circular "PLAY" button upon completion/skip.

import {
  RectF,
  clamp,
  rgb,
  rgba,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  strokeCircle,
} from '../core/UiHelpers.js';

let sharedIntroVideo = null;

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export class PreGameIntroScene {
  constructor() {
    this.ready = false;
    this.readyTime = 0.0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.hoverEnter = false;
    this.hoverSkip = false;
    this.video = null;
    this.videoFailed = false;
    this.startedAt = 0;
    this._onEnded = null;
    this._onError = null;
  }

  hideGlobalSettingsButton() {
    return true;
  }

  isLockingGlobalButtons() {
    return true;
  }

  getOrCreateVideo() {
    if (!sharedIntroVideo) {
      const v = document.createElement('video');
      v.src = './assets/video/intro_opening.mp4';
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.preload = 'auto';
      sharedIntroVideo = v;
    }
    return sharedIntroVideo;
  }

  onEnter() {
    this.ready = false;
    this.readyTime = 0.0;
    this.hoverEnter = false;
    this.hoverSkip = false;
    this.videoFailed = false;
    this.startedAt = performance.now();

    const v = this.getOrCreateVideo();
    this.video = v;

    this._onEnded = () => {
      if (!this.ready) {
        this.ready = true;
        this.readyTime = 0.0;
      }
    };
    this._onError = () => {
      this.videoFailed = true;
      this.ready = true;
      this.readyTime = 0.0;
    };
    v.addEventListener('ended', this._onEnded);
    v.addEventListener('error', this._onError);

    try {
      v.pause();
      v.currentTime = 0;
    } catch {
      // Ignore if metadata not loaded yet
    }
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Retry once metadata is ready if browser deferred autoplay
        v.addEventListener(
          'canplay',
          () => {
            if (!this.ready) v.play().catch(() => {});
          },
          { once: true }
        );
      });
    }
  }

  onExit() {
    if (this.video) {
      if (this._onEnded) this.video.removeEventListener('ended', this._onEnded);
      if (this._onError) this.video.removeEventListener('error', this._onError);
      this._onEnded = null;
      this._onError = null;
      try {
        this.video.pause();
      } catch {
        // ignore
      }
    }
  }

  skipBtnRect() {
    return new RectF(1124, 658, 134, 40);
  }

  enterBtnCenter() {
    return { cx: 640, cy: 360, r: 108 };
  }

  isInsideEnterBtn(mx, my) {
    const { cx, cy, r } = this.enterBtnCenter();
    return Math.hypot(mx - cx, my - cy) <= r + 8;
  }

  finishToReady() {
    if (this.video) {
      try {
        this.video.pause();
      } catch {
        // ignore
      }
    }
    this.ready = true;
    this.readyTime = 0.0;
  }

  triggerEnterGame(ctx) {
    if (this.video) {
      try {
        this.video.pause();
      } catch {
        // ignore
      }
    }
    ctx.audio.unlock();
    ctx.audio.playSfx(ctx.assets, 'sfx_click');
    ctx.audio.startBgm(ctx.assets, 'bgm_title', ctx.save.data.bgmVolume);
    if (ctx.enterTitleSeamless) {
      ctx.enterTitleSeamless();
    } else {
      ctx.requestSceneChange('TitleIntro');
    }
  }

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      this.hoverEnter = this.ready && this.isInsideEnterBtn(ev.x, ev.y);
      this.hoverSkip = !this.ready && this.skipBtnRect().contains(ev.x, ev.y);
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      if (this.ready && this.isInsideEnterBtn(ev.x, ev.y)) {
        this.triggerEnterGame(ctx);
      } else if (!this.ready && this.skipBtnRect().contains(ev.x, ev.y)) {
        this.finishToReady();
      } else if (!this.ready && this.video && this.video.paused && !this.video.ended) {
        // If browser blocked autoplay, any click resumes playback immediately
        this.video.play().catch(() => {});
      }
    } else if (ev.type === 'keydown') {
      if (this.ready && (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'NumpadEnter')) {
        this.triggerEnterGame(ctx);
      }
    }
  }

  update(dt) {
    if (this.ready) {
      this.readyTime += dt;
    } else if (this.video && this.video.ended) {
      this.finishToReady();
    }
  }

  drawStarryBackdrop(g, ctx, W, H) {
    const pano = ctx.assets.getBitmap('intro_panorama');
    if (pano) {
      g.drawImage(pano, 0, 0, pano.width, pano.height * 0.5, 0, 0, W, H);
    } else {
      const sky = ctx.assets.getBitmap('starry_sky');
      if (sky) {
        g.drawImage(sky, 0, 0, W, H);
      } else {
        g.fillStyle = '#091b33';
        g.fillRect(0, 0, W, H);
      }
    }
  }

  drawEnterButton(g) {
    const { cx, cy, r } = this.enterBtnCenter();
    const pop = easeOutCubic(clamp(this.readyTime / 0.45, 0, 1));
    const pulse = 1.0 + Math.sin(this.readyTime * 3.2) * 0.025;
    const hoverScale = this.hoverEnter ? 1.06 : 1.0;
    const sc = pop * pulse * hoverScale;

    g.save();
    g.translate(cx, cy);
    g.scale(sc, sc);

    // Soft translucent outer halo ring (matching reference image_3d5e28.png)
    fillCircle(g, 0, 0, r + 18, rgba(255, 255, 255, 36));
    strokeCircle(g, 0, 0, r + 18, rgba(255, 255, 255, 48), 2.0);

    // Thick white offset crescent ring on right / bottom-right
    fillCircle(g, 5, 5, r + 6, rgb(255, 255, 255));

    // Main vibrant hot-pink / magenta circle
    fillCircle(g, -2, -2, r, rgb(255, 0, 88));

    // Slightly counter-clockwise tilted bold white rounded text "PLAY"
    g.save();
    g.rotate(-0.085);
    drawText(g, 'PLAY', 0, -21, 46, rgba(140, 0, 44, 90), 'center', false, 900);
    drawText(g, 'PLAY', -1, -23, 46, rgb(255, 255, 255), 'center', false, 900);
    g.restore();

    g.restore();
  }

  render(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();

    if (!this.ready) {
      // Draw exact intro_panorama top half underneath so final 0.7s dissolves
      // seamlessly into the pixel-identical PNG without any H.264 color shift
      this.drawStarryBackdrop(g, ctx, W, H);

      if (this.video && this.video.readyState >= 2) {
        let videoAlpha = 1.0;
        const dur = this.video.duration;
        if (Number.isFinite(dur) && dur > 2.0) {
          const remaining = dur - this.video.currentTime;
          if (remaining < 0.7) {
            videoAlpha = clamp(remaining / 0.7, 0, 1);
          }
        }
        if (videoAlpha > 0.001) {
          g.save();
          g.globalAlpha = videoAlpha;
          g.drawImage(this.video, 0, 0, W, H);
          g.restore();
        }
      }

      // Bottom-right "Skip ▸" pill button
      const sr = this.skipBtnRect();
      fillRoundRect(
        g,
        sr.x,
        sr.y,
        sr.w,
        sr.h,
        20,
        this.hoverSkip ? rgba(20, 38, 68, 228) : rgba(12, 24, 48, 178)
      );
      strokeRoundRect(
        g,
        sr.x,
        sr.y,
        sr.w,
        sr.h,
        20,
        this.hoverSkip ? rgba(255, 232, 130, 235) : rgba(255, 255, 255, 135),
        2.0
      );
      drawText(g, 'Skip ▸', sr.cx(), sr.y + 10, 17, rgb(245, 250, 255), 'center');
      return;
    }

    // Pixel-identical starry sky backdrop (exact top half of intro_panorama)
    this.drawStarryBackdrop(g, ctx, W, H);
    this.drawEnterButton(g);
  }
}
