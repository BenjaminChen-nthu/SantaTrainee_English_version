// StoryCutsceneScene.js - 1:1 port of src/scenes/StoryCutsceneScene.hpp

import {
  RectF,
  rgb,
  rgba,
  rgbaf,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  drawFlatButton,
  drawWrappedUtf8Text,
  drawTintedScaledBitmap,
} from '../core/UiHelpers.js';
import { TutorialOverlay } from '../core/TutorialOverlay.js';

export class StoryCutsceneScene {
  constructor() {
    this.skyScrollX = 0;
    this.timeSec = 0;
    this.advanceCooldown = 0;
    this.lineIndex = 0;
    this.leftPopT = 0;
    this.rightPopT = 0;
    this.spacePromptActive = false;

    this.mouseX = 0;
    this.mouseY = 0;
    this.wasSkipHov = false;
  }

  isLockingGlobalButtons() {
    return false;
  }

  skipBtnRect(ctx) {
    const sc = ctx.config.game?.story_cutscene || {};
    return new RectF(
      sc.skip_btn_x ?? 1126,
      sc.skip_btn_y ?? 24,
      sc.skip_btn_w ?? 126,
      sc.skip_btn_h ?? 44
    );
  }

  advanceDialogue(ctx) {
    if (this.advanceCooldown > 0) return;
    this.advanceCooldown = 0.14;

    if (this.spacePromptActive) {
      this.spacePromptActive = false;
      ctx.save.data.tutorialCutsceneSpaceDone = true;
      ctx.save.save();
    }
    ctx.audio.playSfx(ctx.assets, 'sfx_dialogue');
    if (this.lineIndex + 1 < ctx.config.introDialogue.length) {
      this.lineIndex++;
    } else {
      ctx.audio.playSfx(ctx.assets, 'sfx_transition');
      ctx.requestSceneChange('BasePlaceholder');
    }
  }

  onEnter(ctx) {
    this.skyScrollX = 0;
    this.timeSec = 0;
    this.advanceCooldown = 0.25;
    this.lineIndex = 0;
    this.leftPopT = 0;
    this.rightPopT = 0;
    this.spacePromptActive = !ctx.save.data.tutorialCutsceneSpaceDone;
    this.wasSkipHov = false;
  }

  onExit() {}

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      const hov = this.skipBtnRect(ctx).contains(this.mouseX, this.mouseY);
      if (hov && !this.wasSkipHov) ctx.audio.playSfx(ctx.assets, 'sfx_hover');
      this.wasSkipHov = hov;
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      if (this.skipBtnRect(ctx).contains(ev.x, ev.y)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.audio.playSfx(ctx.assets, 'sfx_transition');
        ctx.requestSceneChange('BasePlaceholder');
      }
    } else if (ev.type === 'keydown' && ev.code === 'Space') {
      this.advanceDialogue(ctx);
    }
  }

  update(dt, ctx) {
    this.timeSec += dt;
    if (this.advanceCooldown > 0) this.advanceCooldown -= dt;

    if (ctx.spaceJustPressed) {
      this.advanceDialogue(ctx);
    }

    const sc = ctx.config.game?.story_cutscene || {};
    const W = ctx.config.screenWidth();

    this.skyScrollX += (sc.sky_scroll_speed ?? 115) * dt;
    if (this.skyScrollX >= W) this.skyScrollX -= W;

    const popSpd = sc.portrait_pop_speed ?? 7.5;
    this.leftPopT = Math.min(1.0, this.leftPopT + dt * popSpd * 0.35);
    if (this.leftPopT > 0.6) {
      this.rightPopT = Math.min(1.0, this.rightPopT + dt * popSpd * 0.35);
    }
  }

  render(g, ctx) {
    const W = ctx.config.screenWidth();
    const H = ctx.config.screenHeight();
    const sc = ctx.config.game?.story_cutscene || {};

    // 1. Seamless scrolling starry sky
    const sky = ctx.assets.getBitmap('starry_sky');
    if (sky) {
      g.drawImage(sky, -this.skyScrollX, 0, W, H);
      g.drawImage(sky, W - this.skyScrollX, 0, W, H);
    }

    // 2. Flying sleigh + sparkle trail
    const sleighKey = ctx.save.data.selectedCharacter === 'girl' ? 'sleigh_girl' : 'sleigh_boy';
    const sleigh = ctx.assets.getBitmap(sleighKey);
    const sx = sc.sleigh_x ?? 640;
    const sy = (sc.sleigh_y ?? 215) + Math.sin(this.timeSec * (sc.sleigh_bob_speed ?? 2.5)) * (sc.sleigh_bob_amp ?? 12);
    const sScale = sc.sleigh_scale ?? 0.85;

    for (let i = 0; i < 8; i++) {
      const phase = (this.timeSec * 2.2 + i * 0.25) % 1.0;
      const px = sx - 165 - phase * 190;
      const py = sy + 28 + Math.sin(phase * 9 + i) * 16;
      fillCircle(g, px, py, (1 - phase) * 5.5, rgbaf(1.0, 0.88, 0.35, (1 - phase) * 0.85));
    }

    if (sleigh) {
      const bw = sleigh.naturalWidth || sleigh.width;
      const bh = sleigh.naturalHeight || sleigh.height;
      g.drawImage(sleigh, sx - bw * sScale * 0.5, sy - bh * sScale * 0.5, bw * sScale, bh * sScale);
    }

    let speaker = 'santa';
    let speakerName = 'Santa';
    let lineText = '';
    if (this.lineIndex < ctx.config.introDialogue.length) {
      speaker = ctx.config.introDialogue[this.lineIndex].speaker;
      speakerName = ctx.config.introDialogue[this.lineIndex].name;
      lineText = ctx.config.introDialogue[this.lineIndex].text;
    }
    const santaSpeaking = speaker === 'santa';
    const dim = sc.inactive_dim ?? 0.48;

    // 3. Bottom-anchored portraits
    const pScale = sc.portrait_scale ?? 0.86;
    const drawBottomAnchoredPortrait = (key, targetX, startX, popT, active) => {
      const bmp = ctx.assets.getBitmap(key);
      if (!bmp || popT <= 0.01) return;
      const ease = 1.0 - Math.pow(1.0 - popT, 3.0);
      const cx = startX + (targetX - startX) * ease;
      const bw = bmp.naturalWidth || bmp.width;
      const bh = bmp.naturalHeight || bmp.height;
      const scNow = pScale * (active ? 1.04 : 0.96);
      const dw = bw * scNow;
      const dh = bh * scNow;
      const tintV = Math.round((active ? 1.0 : dim) * 255);
      drawTintedScaledBitmap(g, bmp, cx - dw * 0.5, H - dh, dw, dh, tintV, tintV, tintV, 1.0, false);
    };

    drawBottomAnchoredPortrait('santa_portrait', sc.left_portrait_x ?? 165, -220, this.leftPopT, santaSpeaking);
    const traineeKey = ctx.save.data.selectedCharacter === 'girl' ? 'girl_trainee' : 'boy_trainee';
    drawBottomAnchoredPortrait(traineeKey, sc.right_portrait_x ?? 1115, W + 220, this.rightPopT, !santaSpeaking);

    // 4. Dialogue Box
    const dx = sc.dialog_x ?? 315;
    const dy = sc.dialog_y ?? 510;
    const dw = sc.dialog_w ?? 650;
    const dh = sc.dialog_h ?? 175;

    fillRoundRect(g, dx, dy + 6, dw, dh, 22, rgba(0, 0, 0, 110));
    fillRoundRect(g, dx, dy, dw, dh, 22, rgba(246, 251, 255, 242));
    strokeRoundRect(g, dx, dy, dw, dh, 22, rgb(45, 145, 215), 4);

    const pillCol = santaSpeaking ? rgb(225, 52, 58) : rgb(42, 152, 218);
    fillRoundRect(g, dx + 22, dy - 22, 198, 42, 14, pillCol);
    drawText(g, speakerName, dx + 121, dy - 13, 21, rgb(255, 255, 255), 'center');

    drawWrappedUtf8Text(g, 23, rgb(26, 46, 74), dx + 28, dy + 34, dw - 56, 8, lineText);

    const blink = 0.55 + 0.45 * Math.sin(this.timeSec * 5.0);
    drawText(g, 'Press Space ▶', dx + dw - 24, dy + dh - 30, 16, rgbaf(0.18, 0.42, 0.68, blink), 'right');

    // 5. Spacebar Cloud Prompt
    if (this.spacePromptActive) {
      TutorialOverlay.drawSpacebarPrompt(g, ctx.assets, ctx.config, W * 0.5, dy - 95, this.timeSec);
    }

    // 6. Skip button
    const sb = this.skipBtnRect(ctx);
    drawFlatButton(
      g, sb, 'Skip >>', 20,
      rgb(48, 128, 196), rgb(28, 86, 142), rgb(255, 255, 255),
      sb.contains(this.mouseX, this.mouseY), false, 14
    );
  }
}
