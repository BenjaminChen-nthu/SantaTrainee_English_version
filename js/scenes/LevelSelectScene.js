// LevelSelectScene.js - 1:1 port of src/scenes/LevelSelectScene.hpp
// Big-screen 6-level carousel with -35 deg comic "No Hit!" badge (isolated from 2P),
// padlock overlay, green checkmark badge, 2P level picker, and SceneGuideOverlay.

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
  fillTriangle,
  drawLine,
  drawFlatButton,
} from '../core/UiHelpers.js';
import { SceneGuideOverlay } from '../core/TutorialOverlay.js';

export class LevelSelectScene {
  constructor() {
    this.mouseX = 0;
    this.mouseY = 0;
    this.animTime = 0;
    this.viewedLevel = 1;

    this.cardRect = new RectF(368, 182, 544, 296);
    this.leftBtn = new RectF(216, 282, 104, 96);
    this.rightBtn = new RectF(960, 282, 104, 96);
    this.selectBtn = new RectF(550, 496, 180, 54);
    this.backBtn = new RectF(28, 636, 178, 56);

    this.guide = new SceneGuideOverlay();
  }

  isLockingGlobalButtons() {
    return this.guide.isActive();
  }

  drawStar(g, cx, cy, outerR, innerR, lit) {
    const vx = [];
    const vy = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + i * (Math.PI / 5);
      const r = i % 2 === 0 ? outerR : innerR;
      vx.push(cx + Math.cos(a) * r);
      vy.push(cy + Math.sin(a) * r);
    }
    const fill = lit ? rgb(255, 212, 46) : rgb(138, 152, 170);
    const rim = lit ? rgb(224, 148, 18) : rgb(95, 108, 126);

    g.fillStyle = fill;
    g.strokeStyle = rim;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      if (i === 0) g.moveTo(vx[i], vy[i]);
      else g.lineTo(vx[i], vy[i]);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }

  drawArrowButton(g, r, pointingRight, hovered) {
    const cx = r.cx();
    const cy = r.cy();
    const sc = hovered ? 1.07 : 1.0;
    const hw = 38 * sc;
    const hh = 42 * sc;

    const outerFill = hovered ? rgb(112, 206, 240) : rgb(82, 172, 212);
    const outerRim = rgb(232, 246, 255);
    const innerTri = rgb(255, 255, 255);

    if (pointingRight) {
      const x0 = cx - hw * 0.78;
      const y0 = cy - hh;
      const y1 = cy + hh;
      const x2 = cx + hw;
      fillTriangle(g, x0, y0, x0, y1, x2, cy, outerFill);
      g.strokeStyle = outerRim;
      g.lineWidth = 4.5;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0, y1);
      g.lineTo(x2, cy);
      g.closePath();
      g.stroke();
      fillTriangle(g, cx - hw * 0.42, cy - hh * 0.52, cx - hw * 0.42, cy + hh * 0.52, cx + hw * 0.45, cy, innerTri);
    } else {
      const x0 = cx + hw * 0.78;
      const y0 = cy - hh;
      const y1 = cy + hh;
      const x2 = cx - hw;
      fillTriangle(g, x0, y0, x0, y1, x2, cy, outerFill);
      g.strokeStyle = outerRim;
      g.lineWidth = 4.5;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0, y1);
      g.lineTo(x2, cy);
      g.closePath();
      g.stroke();
      fillTriangle(g, cx + hw * 0.42, cy - hh * 0.52, cx + hw * 0.42, cy + hh * 0.52, cx - hw * 0.45, cy, innerTri);
    }
  }

  drawPadlock(g, cx, cy) {
    g.save();
    g.strokeStyle = rgb(230, 238, 248);
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy - 16, 18, Math.PI, Math.PI * 2);
    g.stroke();
    g.restore();

    fillRoundRect(g, cx - 26, cy - 14, 52, 44, 10, rgb(255, 206, 56));
    strokeRoundRect(g, cx - 26, cy - 14, 52, 44, 10, rgb(255, 255, 255), 3);
    fillCircle(g, cx, cy + 4, 5.5, rgb(48, 56, 74));
    fillTriangle(g, cx - 4, cy + 16, cx + 4, cy + 16, cx, cy + 5, rgb(48, 56, 74));
  }

  drawGreenCheckmarkBadge(g, cx, cy) {
    fillCircle(g, cx, cy, 27, rgb(42, 196, 98));
    strokeCircle(g, cx, cy, 27, rgb(255, 255, 255), 3.5);
    g.save();
    g.strokeStyle = rgb(255, 255, 255);
    g.lineWidth = 5.5;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(cx - 11, cy + 1);
    g.lineTo(cx - 2, cy + 10);
    g.lineTo(cx + 13, cy - 9);
    g.stroke();
    g.restore();
  }

  getLevelField(ctx, lvlId, field, defVal) {
    const arr = ctx.config.levels?.levels || [];
    for (const lv of arr) {
      if ((lv.id | 0) === lvlId) {
        return lv[field] ?? defVal;
      }
    }
    return defVal;
  }

  onEnter(ctx) {
    this.animTime = 0;
    const is2P = ctx.twoPlayerFlow.stage === 'SelectLevel';
    this.viewedLevel = is2P
      ? clamp(ctx.twoPlayerFlow.levelId, 1, 6)
      : clamp(ctx.save.data.selectedLevel, 1, 6);
    ctx.audio.switchBgm(ctx.assets, 'bgm_map');

    this.guide.clear();
    if (!is2P && !ctx.save.data.tutorialMapDone) {
      this.viewedLevel = 1;
      const arr = ctx.config.dialogueBaseMap?.map_intro || [];
      const dlg = arr.map((item) => ({
        speaker: item.speaker ?? 'Navigator Elf',
        text: item.text ?? '',
      }));
      const stepRight = {
        id: 'right_arrow',
        target: new RectF(this.rightBtn.x - 8, this.rightBtn.y - 8, this.rightBtn.w + 16, this.rightBtn.h + 16),
        handX: this.rightBtn.x + 20,
        handY: this.rightBtn.y + this.rightBtn.h - 8,
        hint: 'Click → for Stage 2!',
      };
      const stepSelect = {
        id: 'select_btn',
        target: new RectF(this.selectBtn.x - 8, this.selectBtn.y - 8, this.selectBtn.w + 16, this.selectBtn.h + 16),
        handX: this.selectBtn.x + this.selectBtn.w * 0.65,
        handY: this.selectBtn.y + this.selectBtn.h * 0.70,
        hint: 'Click "Select" to pick!',
      };
      this.guide.start(dlg, [stepRight, stepSelect]);
    }
  }

  onExit() {}

  update(dt, ctx) {
    this.animTime += dt;
    if (this.guide.isActive()) {
      this.guide.update(dt, ctx.input.spaceJustPressed, ctx.audio, ctx.assets);
    }
  }

  render(g, ctx) {
    const sw = ctx.config.screenWidth();
    const sh = ctx.config.screenHeight();
    const is2P = ctx.twoPlayerFlow.stage === 'SelectLevel';

    // 1. Background
    const bg = ctx.assets.getBitmap('bg_level_select_screen');
    if (bg) g.drawImage(bg, 0, 0, sw, sh);

    // 1b. 2P mode badge
    if (is2P) {
      fillRoundRect(g, 88, 18, 170, 50, 16, rgb(236, 172, 30));
      strokeRoundRect(g, 88, 18, 170, 50, 16, rgb(255, 255, 255), 3);
      drawText(g, '2P Race', 173, 29, 24, rgb(255, 255, 255), 'center');
    }

    // 2. Three large stars above preview card
    const earnedStars = ctx.save.data.levelStars[this.viewedLevel - 1] ?? 0;
    this.drawStar(g, 560, 126, 32, 14.5, earnedStars >= 1);
    this.drawStar(g, 640, 122, 34, 15.5, earnedStars >= 2);
    this.drawStar(g, 720, 126, 32, 14.5, earnedStars >= 3);

    // 3. Center white rounded preview card
    fillRoundRect(g, this.cardRect.x, this.cardRect.y, this.cardRect.w, this.cardRect.h, 20, rgb(248, 252, 255));
    strokeRoundRect(g, this.cardRect.x, this.cardRect.y, this.cardRect.w, this.cardRect.h, 20, rgb(198, 224, 242), 4);

    const unlocked = is2P || ctx.save.isLevelUnlocked(this.viewedLevel);
    const bgKey = this.getLevelField(ctx, this.viewedLevel, 'bg_key', 'bg_level1_northpole');
    const imgX = this.cardRect.x + 12;
    const imgY = this.cardRect.y + 12;
    const imgW = this.cardRect.w - 24;
    const imgH = 228;
    const lbg = ctx.assets.getBitmap(bgKey);
    if (lbg) g.drawImage(lbg, imgX, imgY, imgW, imgH);

    if (!unlocked) {
      g.fillStyle = rgba(12, 20, 38, 170);
      g.fillRect(imgX, imgY, imgW, imgH);
      this.drawPadlock(g, imgX + imgW * 0.5, imgY + imgH * 0.44);
      drawText(g, `Clear Lv${this.viewedLevel - 1} first`, imgX + imgW * 0.5, imgY + imgH * 0.72, 20, rgb(255, 232, 120), 'center');
    }

    // Comic-style -35 deg rotated "No Hit!" badge (strictly isolated from 2P!)
    const noDamageCleared = Boolean(ctx.save.data.levelNoDamage[this.viewedLevel - 1]);
    if (!is2P && unlocked && noDamageCleared) {
      const pulse = 1.0 + 0.035 * Math.sin(this.animTime * 4.5);
      const badgeX = this.cardRect.x + 60;
      const badgeY = this.cardRect.y + 44;
      const badgeText = 'No Hit!';

      g.save();
      g.translate(badgeX, badgeY);
      g.rotate(-35 * (Math.PI / 180));
      g.scale(pulse, pulse);

      // Hard comic ink drop shadow
      drawText(g, badgeText, 4, -13, 30, rgb(20, 12, 6), 'center', false, 900);
      // Thick comic black outline
      g.save();
      g.font = '900 30px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.lineJoin = 'round';
      g.strokeStyle = rgb(24, 16, 8);
      g.lineWidth = 6.5;
      g.strokeText(badgeText, 0, -17);
      g.restore();
      // Warm comic orange-red inner depth layer
      drawText(g, badgeText, 1.5, -15, 30, rgb(235, 96, 14), 'center', false, 900);
      // Vibrant comic yellow foreground
      drawText(g, badgeText, 0, -17, 30, rgb(255, 232, 32), 'center', false, 900);
      // Crisp comic action accent ticks
      drawLine(g, 72, -20, 82, -28, rgb(255, 248, 180), 2.6, 'round');
      drawLine(g, 76, -8, 88, -10, rgb(255, 232, 32), 2.4, 'round');
      g.restore();
    }

    // Level title strip
    const title = this.getLevelField(ctx, this.viewedLevel, 'name', 'Unknown');
    drawText(g, title, this.cardRect.cx(), this.cardRect.y + this.cardRect.h - 44, 26, rgb(30, 52, 82), 'center');

    // 4. Left / Right arrows
    if (this.viewedLevel > 1) {
      const hL = !this.guide.isActive() && this.leftBtn.contains(this.mouseX, this.mouseY);
      this.drawArrowButton(g, this.leftBtn, false, hL);
    }
    if (this.viewedLevel < 6) {
      const hR = !this.guide.isDialogueActive() && this.rightBtn.contains(this.mouseX, this.mouseY);
      this.drawArrowButton(g, this.rightBtn, true, hR);
    }

    // 5. Action button below card
    if (is2P) {
      const hSel = this.selectBtn.contains(this.mouseX, this.mouseY);
      drawFlatButton(g, this.selectBtn, 'OK', 26, rgb(44, 194, 98), rgb(26, 138, 66), rgb(255, 255, 255), hSel, false, 16);
    } else {
      const isCurrentSelected = this.viewedLevel === ctx.save.data.selectedLevel;
      if (isCurrentSelected && unlocked) {
        this.drawGreenCheckmarkBadge(g, this.selectBtn.cx(), this.selectBtn.cy());
      } else if (unlocked) {
        const hSel = !this.guide.isDialogueActive() && this.selectBtn.contains(this.mouseX, this.mouseY);
        drawFlatButton(g, this.selectBtn, 'Select', 26, rgb(245, 168, 30), rgb(196, 120, 12), rgb(255, 255, 255), hSel, false, 16);
      } else {
        drawFlatButton(g, this.selectBtn, 'Locked', 26, rgb(108, 120, 138), rgb(76, 86, 102), rgb(210, 218, 228), false, true, 16);
      }
    }

    // 6. Back button
    const hBack = !this.guide.isActive() && this.backBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(g, this.backBtn, 'Base', 26, rgb(216, 54, 58), rgb(156, 30, 34), rgb(255, 255, 255), hBack, false, 16);

    // 7. Guide overlay
    this.guide.render(g, ctx.assets, ctx.config, sw, sh);
  }

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      this.guide.onMouseMove(this.mouseX, this.mouseY);
    } else if (ev.type === 'mousedown') {
      if (ev.button !== 1) return;
      this.mouseX = ev.x;
      this.mouseY = ev.y;

      if (this.guide.handleMouseDown(this.mouseX, this.mouseY, ev.button, ctx.audio, ctx.assets)) {
        return;
      }

      const is2P = ctx.twoPlayerFlow.stage === 'SelectLevel';

      if (this.viewedLevel > 1 && this.leftBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        this.viewedLevel--;
        return;
      }
      if (this.viewedLevel < 6 && this.rightBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        this.viewedLevel++;
        if (this.guide.isPromptActive() && this.guide.currentPromptId() === 'right_arrow') {
          this.guide.advancePrompt();
        }
        return;
      }

      if (is2P && this.selectBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_score');
        ctx.twoPlayerFlow.levelId = this.viewedLevel;
        ctx.twoPlayerFlow.stage = 'SelectSantaItem';
        ctx.requestSceneChange('Workshop');
        return;
      }

      const unlocked = ctx.save.isLevelUnlocked(this.viewedLevel);
      if (!is2P && unlocked && this.viewedLevel !== ctx.save.data.selectedLevel && this.selectBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_score');
        ctx.save.data.selectedLevel = this.viewedLevel;
        ctx.selectedLevelId = this.viewedLevel;
        if (this.guide.isPromptActive() && this.guide.currentPromptId() === 'select_btn') {
          ctx.save.data.tutorialMapDone = true;
          this.guide.advancePrompt();
        }
        ctx.save.save();
        return;
      }

      if (this.backBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.twoPlayerFlow.stage = 'None';
        ctx.requestSceneChange('BasePlaceholder');
      }
    }
  }
}
