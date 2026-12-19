// CharacterSelectScene.js - 1:1 port of src/scenes/CharacterSelectScene.hpp

import {
  RectF,
  rgb,
  rgba,
  rgbaf,
  drawText,
  drawOutlinedText,
  fillRoundRect,
  strokeRoundRect,
  drawFlatButton,
} from '../core/UiHelpers.js';
import { TutorialOverlay } from '../core/TutorialOverlay.js';

export class CharacterSelectScene {
  constructor() {
    this.selected = 'boy';
    this.boyScale = 1.0;
    this.girlScale = 1.0;
    this.timeSec = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.tutorialActive = false;
    this.wasBoyHov = false;
    this.wasGirlHov = false;
    this.wasConfirmHov = false;
  }

  isLockingGlobalButtons() {
    return this.tutorialActive;
  }

  boyCardRect(ctx) {
    const cs = ctx.config.game?.character_select || {};
    const cw = cs.card_w ?? 310;
    const ch = cs.card_h ?? 400;
    const gap = cs.card_gap ?? 140;
    const cy = cs.card_y ?? 140;
    const cx = ctx.config.screenWidth() * 0.5;
    return new RectF(cx - gap * 0.5 - cw, cy, cw, ch);
  }

  girlCardRect(ctx) {
    const cs = ctx.config.game?.character_select || {};
    const cw = cs.card_w ?? 310;
    const ch = cs.card_h ?? 400;
    const gap = cs.card_gap ?? 140;
    const cy = cs.card_y ?? 140;
    const cx = ctx.config.screenWidth() * 0.5;
    return new RectF(cx + gap * 0.5, cy, cw, ch);
  }

  confirmBtnRect(ctx) {
    const cs = ctx.config.game?.character_select || {};
    return new RectF(
      cs.confirm_btn_x ?? 520,
      cs.confirm_btn_y ?? 592,
      cs.confirm_btn_w ?? 240,
      cs.confirm_btn_h ?? 66
    );
  }

  drawCharacterCard(g, ctx, baseRect, scale, isSelected, bmpKey, label) {
    const cs = ctx.config.game?.character_select || {};
    const w = baseRect.w * scale;
    const h = baseRect.h * scale;
    const x = baseRect.cx() - w * 0.5;
    const y = baseRect.cy() - h * 0.5;

    if (isSelected) {
      const pulseSpeed = cs.glow_pulse_speed ?? 4.2;
      const maxThick = cs.glow_max_thickness ?? 10.0;
      const p = 0.65 + 0.35 * Math.sin(this.timeSec * pulseSpeed);
      for (let layer = 3; layer >= 1; layer--) {
        const expand = layer * 5.0 * p;
        const alpha = (0.28 / layer) * p + 0.12;
        strokeRoundRect(g, x - expand, y - expand, w + expand * 2, h + expand * 2, 26, rgbaf(1.0, 0.85, 0.2, alpha), maxThick * 0.6);
      }
    }

    fillRoundRect(g, x, y + 6, w, h, 22, rgba(0, 0, 0, 95));
    fillRoundRect(g, x, y, w, h, 22, isSelected ? rgb(30, 82, 138) : rgb(24, 54, 96));

    const bmp = ctx.assets.getBitmap(bmpKey);
    if (bmp) {
      const bw = bmp.naturalWidth || bmp.width;
      const bh = bmp.naturalHeight || bmp.height;
      const availW = w - 28;
      const availH = h - 64;
      const fit = Math.min(availW / bw, availH / bh);
      const dw = bw * fit;
      const dh = bh * fit;
      g.drawImage(bmp, x + (w - dw) * 0.5, y + (h - 52) - dh, dw, dh);
    }

    fillRoundRect(g, x + 12, y + h - 48, w - 24, 38, 12, rgba(12, 28, 54, 210));
    drawText(g, label, x + w * 0.5, y + h - 41, 22, rgb(255, 255, 255), 'center');

    const borderCol = isSelected ? rgb(255, 218, 65) : rgb(130, 195, 240);
    strokeRoundRect(g, x, y, w, h, 22, borderCol, isSelected ? 5 : 3);
  }

  onEnter(ctx) {
    this.selected = ctx.save.data.selectedCharacter || 'boy';
    this.boyScale = 1.0;
    this.girlScale = 1.0;
    this.timeSec = 0;
    this.tutorialActive = !ctx.save.data.tutorialCharSelectDone;
    this.wasBoyHov = false;
    this.wasGirlHov = false;
    this.wasConfirmHov = false;
  }

  onExit() {}

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      const bh = this.boyCardRect(ctx).contains(this.mouseX, this.mouseY);
      const gh = this.girlCardRect(ctx).contains(this.mouseX, this.mouseY);
      const ch = !this.tutorialActive && this.confirmBtnRect(ctx).contains(this.mouseX, this.mouseY);
      if ((bh && !this.wasBoyHov) || (gh && !this.wasGirlHov) || (ch && !this.wasConfirmHov)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_hover');
      }
      this.wasBoyHov = bh;
      this.wasGirlHov = gh;
      this.wasConfirmHov = ch;
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      const mx = ev.x;
      const my = ev.y;

      if (this.boyCardRect(ctx).contains(mx, my)) {
        this.selected = 'boy';
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (this.tutorialActive) {
          this.tutorialActive = false;
          ctx.save.data.tutorialCharSelectDone = true;
          ctx.save.save();
        }
        return;
      }
      if (this.girlCardRect(ctx).contains(mx, my)) {
        this.selected = 'girl';
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (this.tutorialActive) {
          this.tutorialActive = false;
          ctx.save.data.tutorialCharSelectDone = true;
          ctx.save.save();
        }
        return;
      }

      if (this.tutorialActive) return;

      if (this.confirmBtnRect(ctx).contains(mx, my)) {
        ctx.save.data.selectedCharacter = this.selected;
        ctx.save.save();
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.audio.playSfx(ctx.assets, 'sfx_transition');
        ctx.requestSceneChange('StoryCutscene');
      }
    }
  }

  update(dt, ctx) {
    this.timeSec += dt;
    const cs = ctx.config.game?.character_select || {};
    const hovScale = cs.hover_scale ?? 1.06;
    const lerpSpd = cs.scale_lerp_speed ?? 10.0;

    const targetBoy = this.boyCardRect(ctx).contains(this.mouseX, this.mouseY) ? hovScale : 1.0;
    const targetGirl = this.girlCardRect(ctx).contains(this.mouseX, this.mouseY) ? hovScale : 1.0;
    this.boyScale += (targetBoy - this.boyScale) * Math.min(1.0, lerpSpd * dt);
    this.girlScale += (targetGirl - this.girlScale) * Math.min(1.0, lerpSpd * dt);
  }

  render(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();
    const cs = ctx.config.game?.character_select || {};

    const sky = ctx.assets.getBitmap('starry_sky');
    if (sky) {
      g.drawImage(sky, 0, 0, W, H);
    }

    drawOutlinedText(g, 44, rgb(255, 255, 255), rgb(16, 48, 88), W * 0.5, cs.header_y ?? 62, 'center', 4, cs.header_text ?? 'Pick Hero');

    const br = this.boyCardRect(ctx);
    const gr = this.girlCardRect(ctx);

    drawOutlinedText(g, 38, rgb(255, 232, 120), rgb(16, 48, 88), W * 0.5, br.cy() - 20, 'center', 3, cs.or_text ?? 'OR');

    const cb = this.confirmBtnRect(ctx);
    drawFlatButton(
      g, cb, cs.confirm_text ?? 'OK', 28,
      rgb(46, 178, 98), rgb(28, 126, 66), rgb(255, 255, 255),
      !this.tutorialActive && cb.contains(this.mouseX, this.mouseY),
      this.tutorialActive, 22
    );

    if (this.tutorialActive) {
      TutorialOverlay.drawFullDim(g, W, H, ctx.config);
      this.drawCharacterCard(g, ctx, br, this.boyScale, this.selected === 'boy', 'boy_trainee', 'Boy Elf');
      this.drawCharacterCard(g, ctx, gr, this.girlScale, this.selected === 'girl', 'girl_trainee', 'Girl Elf');

      const pointRight = (this.timeSec % 2.2) >= 1.1;
      const tx = pointRight ? gr.cx() : br.cx();
      const ty = pointRight ? gr.cy() + 45 : br.cy() + 45;
      TutorialOverlay.drawPointingHand(g, ctx.assets, ctx.config, tx, ty, this.timeSec);
    } else {
      this.drawCharacterCard(g, ctx, br, this.boyScale, this.selected === 'boy', 'boy_trainee', 'Boy Elf');
      this.drawCharacterCard(g, ctx, gr, this.girlScale, this.selected === 'girl', 'girl_trainee', 'Girl Elf');
    }
  }
}
