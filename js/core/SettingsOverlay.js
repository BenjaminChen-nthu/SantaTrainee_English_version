// SettingsOverlay.js - Web Official Release Settings Modal
// Controls BGM volume, SFX volume, Brightness, Reset Progress, and Resume Game.
// Manual Save/Load buttons and QuickTest debug controls are removed for clean web play.

import {
  RectF,
  clamp,
  pointInCircle,
  rgb,
  rgba,
  rgbaf,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  strokeCircle,
  drawFlatButton,
} from './UiHelpers.js';

export class SettingsOverlay {
  constructor() {
    this.open = false;
    this.draggingSlider = -1; // 0=BGM, 1=SFX, 2=Brightness
    this.mouseX = 0;
    this.mouseY = 0;
    this.toastMsg = '';
    this.toastTimer = 0;
  }

  isOpen() {
    return this.open;
  }

  panelRect(cfg) {
    const ui = cfg.game?.settings_ui || {};
    const w = ui.panel_w ?? 540;
    const h = ui.panel_h ?? 460;
    return new RectF((cfg.screenWidth() - w) * 0.5, (cfg.screenHeight() - h) * 0.5, w, h);
  }

  sliderRect(cfg, idx) {
    const p = this.panelRect(cfg);
    return new RectF(p.x + 170, p.y + 108 + idx * 68, p.w - 245, 18);
  }

  resetBtnRect(cfg) {
    const p = this.panelRect(cfg);
    return new RectF(p.cx() - 108, p.y + 318, 216, 46);
  }

  closeBtnRect(cfg) {
    const p = this.panelRect(cfg);
    return new RectF(p.cx() - 108, p.y + p.h - 68, 216, 48);
  }

  updateSliderFromMouse(mx, cfg, save, audio) {
    if (this.draggingSlider < 0) return;
    const r = this.sliderRect(cfg, this.draggingSlider);
    const t = clamp((mx - r.x) / r.w, 0, 1);
    if (this.draggingSlider === 0) {
      save.data.bgmVolume = t;
      audio.setBgmVolume(t);
    } else if (this.draggingSlider === 1) {
      save.data.sfxVolume = t;
      audio.setSfxVolume(t);
    } else if (this.draggingSlider === 2) {
      const minB = cfg.game?.audio_defaults?.min_brightness ?? 0.3;
      save.data.brightness = minB + t * (1 - minB);
    }
  }

  update(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
    }
  }

  // Returns { consumed: boolean, resetTriggered: boolean }
  handleEvent(ev, lockedByTutorial, cfg, assets, save, audio) {
    let resetTriggered = false;
    const ui = cfg.game?.settings_ui || {};
    const bx = ui.button_x ?? 42;
    const by = ui.button_y ?? 42;
    const br = ui.button_radius ?? 26;

    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      if (this.open && this.draggingSlider >= 0) {
        this.updateSliderFromMouse(this.mouseX, cfg, save, audio);
        return { consumed: true, resetTriggered };
      }
      return { consumed: this.open, resetTriggered };
    }

    if (ev.type === 'mouseup' && ev.button === 1) {
      if (this.open && this.draggingSlider >= 0) {
        this.draggingSlider = -1;
        save.save();
        return { consumed: true, resetTriggered };
      }
      return { consumed: this.open, resetTriggered };
    }

    if (ev.type === 'mousedown') {
      if (ev.button !== 1) return { consumed: this.open, resetTriggered };
      const mx = ev.x;
      const my = ev.y;
      this.mouseX = mx;
      this.mouseY = my;

      if (!this.open) {
        if (!lockedByTutorial && pointInCircle(mx, my, bx, by, br)) {
          this.open = true;
          audio.playSfx(assets, 'sfx_click');
          return { consumed: true, resetTriggered };
        }
        return { consumed: false, resetTriggered };
      }

      for (let i = 0; i < 3; i++) {
        const sr = this.sliderRect(cfg, i);
        const hit = new RectF(sr.x - 14, sr.y - 16, sr.w + 28, sr.h + 32);
        if (hit.contains(mx, my)) {
          this.draggingSlider = i;
          this.updateSliderFromMouse(mx, cfg, save, audio);
          audio.playSfx(assets, 'sfx_click');
          return { consumed: true, resetTriggered };
        }
      }

      if (this.resetBtnRect(cfg).contains(mx, my)) {
        save.reset(cfg);
        audio.setBgmVolume(save.data.bgmVolume);
        audio.setSfxVolume(save.data.sfxVolume);
        this.toastMsg = 'All progress reset!';
        this.toastTimer = 2.2;
        resetTriggered = true;
        audio.playSfx(assets, 'sfx_click');
        return { consumed: true, resetTriggered };
      }

      if (this.closeBtnRect(cfg).contains(mx, my) || pointInCircle(mx, my, bx, by, br)) {
        this.open = false;
        this.draggingSlider = -1;
        save.save();
        audio.playSfx(assets, 'sfx_click');
        return { consumed: true, resetTriggered };
      }

      return { consumed: true, resetTriggered };
    }

    if (this.open && ev.type === 'keydown' && ev.code === 'Escape') {
      this.open = false;
      this.draggingSlider = -1;
      save.save();
      audio.playSfx(assets, 'sfx_click');
      return { consumed: true, resetTriggered };
    }

    return { consumed: this.open, resetTriggered };
  }

  renderTopLeftButton(g, cfg, lockedByTutorial) {
    const ui = cfg.game?.settings_ui || {};
    const bx = ui.button_x ?? 42;
    const by = ui.button_y ?? 42;
    const br = ui.button_radius ?? 26;
    const hov = !lockedByTutorial && !this.open && pointInCircle(this.mouseX, this.mouseY, bx, by, br);
    const r = hov ? br * 1.08 : br;

    const fill = lockedByTutorial ? rgb(120, 125, 135) : rgb(235, 56, 62);
    const shadow = lockedByTutorial ? rgb(80, 84, 92) : rgb(175, 32, 38);

    fillCircle(g, bx, by + 3, r, shadow);
    fillCircle(g, bx, by, r, fill);
    for (let i = -1; i <= 1; i++) {
      const ly = by + i * 7.5;
      fillRoundRect(g, bx - 11, ly - 2, 22, 4, 2, rgb(255, 255, 255));
    }
  }

  renderModal(g, cfg, save) {
    if (!this.open) return;
    g.fillStyle = rgba(8, 16, 30, 175);
    g.fillRect(0, 0, cfg.screenWidth(), cfg.screenHeight());

    const p = this.panelRect(cfg);
    fillRoundRect(g, p.x, p.y + 8, p.w, p.h, 24, rgba(0, 0, 0, 90));
    fillRoundRect(g, p.x, p.y, p.w, p.h, 24, rgb(245, 250, 255));
    strokeRoundRect(g, p.x, p.y, p.w, p.h, 24, rgb(42, 130, 200), 4);

    drawText(g, 'Settings', p.cx(), p.y + 26, 30, rgb(22, 62, 110), 'center');

    const names = ['BGM Vol', 'SFX Vol', 'Bright.'];
    const minB = cfg.game?.audio_defaults?.min_brightness ?? 0.3;
    const vals = [
      save.data.bgmVolume,
      save.data.sfxVolume,
      (save.data.brightness - minB) / (1 - minB),
    ];
    const pcts = [
      Math.round(save.data.bgmVolume * 100),
      Math.round(save.data.sfxVolume * 100),
      Math.round(save.data.brightness * 100),
    ];

    for (let i = 0; i < 3; i++) {
      const sr = this.sliderRect(cfg, i);
      drawText(g, names[i], p.x + 42, sr.y - 4, 20, rgb(35, 55, 80), 'left');
      fillRoundRect(g, sr.x, sr.y, sr.w, sr.h, 9, rgb(205, 220, 235));
      const fillW = sr.w * clamp(vals[i], 0, 1);
      if (fillW > 2) {
        fillRoundRect(g, sr.x, sr.y, fillW, sr.h, 9, rgb(46, 165, 225));
      }
      const knobX = sr.x + fillW;
      fillCircle(g, knobX, sr.cy(), 13, rgb(235, 56, 62));
      strokeCircle(g, knobX, sr.cy(), 13, rgb(255, 255, 255), 3);
      drawText(g, `${pcts[i]}%`, sr.x + sr.w + 18, sr.y - 4, 20, rgb(35, 55, 80), 'left');
    }

    const rb = this.resetBtnRect(cfg);
    drawFlatButton(
      g,
      rb,
      'Reset',
      18,
      rgb(225, 130, 45),
      rgb(175, 92, 25),
      rgb(255, 255, 255),
      rb.contains(this.mouseX, this.mouseY),
      false,
      12
    );

    if (this.toastTimer > 0 && this.toastMsg) {
      drawText(g, this.toastMsg, p.cx(), p.y + 280, 16, rgb(30, 135, 72), 'center');
    }

    const cb = this.closeBtnRect(cfg);
    drawFlatButton(
      g,
      cb,
      'Resume',
      18,
      rgb(235, 56, 62),
      rgb(175, 32, 38),
      rgb(255, 255, 255),
      cb.contains(this.mouseX, this.mouseY),
      false,
      14
    );
  }

  static renderBrightnessOverlay(g, cfg, save) {
    const darkAlpha = clamp(1.0 - save.data.brightness, 0, 0.75);
    if (darkAlpha > 0.005) {
      g.fillStyle = rgbaf(0, 0, 0, darkAlpha);
      g.fillRect(0, 0, cfg.screenWidth(), cfg.screenHeight());
    }
  }
}
