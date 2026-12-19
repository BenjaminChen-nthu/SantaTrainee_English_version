// ItemTreeScene.js - 1:1 port of src/scenes/ItemTreeScene.hpp
// Vertical-scroll cozy cabin Christmas tree with S-curved golden light ribbons,
// sequential color-restore unlock animations, and Christmas Star (18★) unlock.

import {
  RectF,
  clamp,
  rgb,
  rgba,
  rgbaf,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  drawLine,
  drawFlatButton,
  drawStarIcon,
} from '../core/UiHelpers.js';
import { SceneGuideOverlay } from '../core/TutorialOverlay.js';

export class ItemTreeScene {
  constructor() {
    this.items = [];
    this.treeHeight = 1920;
    this.scrollY = 1200;
    this.maxScroll = 1200;
    this.draggingThumb = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.animTime = 0;

    this.unlockQueue = [];
    this.activeUnlockIdx = -1;
    this.unlockAnimTimer = 0;
    this.unlockSoundPlayed = false;

    this.trackRect = new RectF(1214, 66, 30, 588);
    this.backBtn = new RectF(28, 636, 178, 56);

    this.guide = new SceneGuideOverlay();
  }

  isLockingGlobalButtons() {
    return this.guide.isActive() || this.activeUnlockIdx !== -1 || this.unlockQueue.length > 0;
  }

  meetsUnlockRequirement(it, save) {
    if (it.requireAllMaxStars) {
      return save.isAllLevelsMaxStars();
    }
    return save.totalStars() >= it.requiredStars;
  }

  getThumbRect() {
    const thumbH = 96;
    const ratio = this.maxScroll > 0 ? clamp(this.scrollY / this.maxScroll, 0, 1) : 0;
    const ty = this.trackRect.y + 6 + ratio * (this.trackRect.h - thumbH - 12);
    return new RectF(this.trackRect.x + 3, ty, this.trackRect.w - 6, thumbH);
  }

  setScrollFromMouseY(my) {
    const thumbH = 96;
    const usable = this.trackRect.h - thumbH - 12;
    if (usable <= 1) return;
    const ratio = clamp((my - (this.trackRect.y + 6 + thumbH * 0.5)) / usable, 0, 1);
    this.scrollY = ratio * this.maxScroll;
  }

  drawPadlock(g, cx, cy, alpha = 1.0) {
    g.save();
    g.strokeStyle = rgbaf(0.92, 0.95, 1.0, alpha);
    g.lineWidth = 5.5;
    g.beginPath();
    g.arc(cx, cy - 12, 14, Math.PI, Math.PI * 2);
    g.stroke();
    g.restore();

    fillRoundRect(g, cx - 20, cy - 10, 40, 34, 8, rgbaf(1.0, 0.82, 0.22, alpha));
    strokeRoundRect(g, cx - 20, cy - 10, 40, 34, 8, rgbaf(1.0, 1.0, 1.0, alpha), 2.5);
    fillCircle(g, cx, cy + 5, 4.5, rgbaf(0.18, 0.22, 0.30, alpha));
  }

  drawGoldenRibbon(g, x0, y0, x1, y1, progress) {
    if (progress <= 0.01) return;
    const segs = 28;
    const maxSeg = Math.max(1, Math.floor(segs * clamp(progress, 0, 1)));
    const cx0 = x0 < 640 ? x0 + 210 : x0 - 210;
    const cy0 = y0 - 75;
    const cx1 = x1 < 640 ? x1 + 210 : x1 > 640 ? x1 - 210 : x1 + 110;
    const cy1 = y1 + 75;

    const evalPt = (t) => {
      const u = 1 - t;
      return {
        x: u * u * u * x0 + 3 * u * u * t * cx0 + 3 * u * t * t * cx1 + t * t * t * x1,
        y: u * u * u * y0 + 3 * u * u * t * cy0 + 3 * u * t * t * cy1 + t * t * t * y1,
      };
    };

    const pts = [];
    for (let i = 0; i <= maxSeg; i++) {
      pts.push(evalPt(i / segs));
    }

    const strokeCurve = (color, width) => {
      g.save();
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) g.moveTo(pts[i].x, pts[i].y);
        else g.lineTo(pts[i].x, pts[i].y);
      }
      g.stroke();
      g.restore();
    };

    strokeCurve(rgba(255, 210, 50, 72), 20);
    strokeCurve(rgba(255, 232, 95, 165), 10);
    strokeCurve(rgba(255, 252, 200, 235), 4);

    const spT = ((this.animTime * 0.45) % 1.0) * progress;
    const sp = evalPt(spT);
    drawStarIcon(g, sp.x, sp.y, 9.0, 3.8, rgb(255, 252, 180));
  }

  queuePendingUnlocks(ctx) {
    this.unlockQueue = [];
    for (let i = 0; i < this.items.length; i++) {
      if (!ctx.save.isItemUnlocked(this.items[i].id) && this.meetsUnlockRequirement(this.items[i], ctx.save)) {
        this.unlockQueue.push(i);
      }
    }
  }

  onEnter(ctx) {
    this.animTime = 0;
    this.draggingThumb = false;
    this.activeUnlockIdx = -1;
    this.unlockAnimTimer = 0;
    this.unlockSoundPlayed = false;
    ctx.audio.switchBgm(ctx.assets, 'bgm_tree');

    const arr = ctx.config.items?.items || [];
    this.items = arr.map((j) => ({
      id: j.id ?? '',
      name: j.name ?? '',
      iconKey: j.icon ?? '',
      iconGreyKey: j.icon_grey ?? '',
      requiredStars: j.required_stars ?? 3,
      requireAllMaxStars: Boolean(j.require_all_max_stars),
      noCircleBg: Boolean(j.no_circle_bg),
      hideMaxStarTag: Boolean(j.hide_max_star_tag),
      x: j.tree_x ?? 640,
      y: j.tree_y ?? 1500,
    }));

    const sh = ctx.config.screenHeight();
    this.maxScroll = Math.max(0, this.treeHeight - sh);
    this.scrollY = this.maxScroll;

    this.queuePendingUnlocks(ctx);

    this.guide.clear();
    if (!ctx.save.data.tutorialTreeDone) {
      const dlgArr = ctx.config.dialogueBaseMap?.tree_intro || [];
      const dlg = dlgArr.map((item) => ({
        speaker: item.speaker ?? 'Decorator Elf',
        text: item.text ?? '',
      }));
      const stepBar = {
        id: 'scrollbar',
        target: new RectF(this.trackRect.x - 10, this.trackRect.y - 6, this.trackRect.w + 20, this.trackRect.h + 12),
        handX: this.trackRect.x - 54,
        handY: this.trackRect.y + this.trackRect.h * 0.65,
        hint: 'Drag slider to view the tree!',
      };
      this.guide.start(dlg, [stepBar]);
    }
  }

  onExit() {}

  update(dt, ctx) {
    this.animTime += dt;
    if (this.guide.isActive()) {
      this.guide.update(dt, ctx.input.spaceJustPressed, ctx.audio, ctx.assets);
      return;
    }

    if (this.activeUnlockIdx === -1 && this.unlockQueue.length > 0) {
      this.activeUnlockIdx = this.unlockQueue.shift();
      this.unlockAnimTimer = 0;
      this.unlockSoundPlayed = false;
    }

    if (this.activeUnlockIdx >= 0 && this.activeUnlockIdx < this.items.length) {
      const it = this.items[this.activeUnlockIdx];
      const targetY = clamp(it.y - ctx.config.screenHeight() * 0.5, 0, this.maxScroll);
      this.scrollY += (targetY - this.scrollY) * Math.min(1.0, dt * 8.0);
      this.unlockAnimTimer += dt;
      if (this.unlockAnimTimer >= 0.35 && !this.unlockSoundPlayed) {
        this.unlockSoundPlayed = true;
        ctx.audio.playSfx(ctx.assets, 'sfx_unlock');
      }
      if (this.unlockAnimTimer >= 2.0) {
        ctx.save.unlockItem(it.id);
        ctx.save.save();
        this.activeUnlockIdx = -1;
        this.unlockAnimTimer = 0;
      }
    }
  }

  render(g, ctx) {
    const sw = ctx.config.screenWidth();
    const sh = ctx.config.screenHeight();

    // 1. Tall cozy cabin Christmas Tree background
    const bg = ctx.assets.getBitmap('bg_item_tree_long');
    if (bg) {
      g.drawImage(bg, 0, -this.scrollY, sw, this.treeHeight);
    }

    // 2. Golden Light Ribbons
    for (let i = 0; i + 1 < this.items.length; i++) {
      const unlocked = ctx.save.isItemUnlocked(this.items[i].id);
      let ribbonProg = unlocked ? 1.0 : 0.0;
      if (this.activeUnlockIdx === i && this.unlockAnimTimer > 1.25) {
        ribbonProg = clamp((this.unlockAnimTimer - 1.25) / 0.70, 0, 1);
      }
      if (ribbonProg > 0.01) {
        this.drawGoldenRibbon(
          g,
          this.items[i].x,
          this.items[i].y - this.scrollY,
          this.items[i + 1].x,
          this.items[i + 1].y - this.scrollY,
          ribbonProg
        );
      }
    }

    // 3. Draw 6 Ornament Item Nodes
    const curStars = ctx.save.totalStars();
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const sy = it.y - this.scrollY;
      if (sy < -180 || sy > sh + 180) continue;

      const isUnlocked = ctx.save.isItemUnlocked(it.id);
      const isAnimating = this.activeUnlockIdx === i;
      let colorBlend = isUnlocked ? 1.0 : 0.0;
      let popScale = 1.0;

      if (isAnimating) {
        colorBlend = clamp((this.unlockAnimTimer - 0.35) / 0.90, 0, 1);
        popScale = 1.0 + 0.18 * Math.sin(colorBlend * Math.PI);
      }

      if (!it.noCircleBg && colorBlend > 0.05) {
        const pulseR = 76 + Math.sin(this.animTime * 3.5 + i) * 5;
        fillCircle(g, it.x, sy, pulseR, rgbaf(1.0, 0.88, 0.25, 0.28 * colorBlend));
      }

      const targetWidth = it.noCircleBg ? 154 : 132;

      // Grey base icon
      if (colorBlend < 0.99) {
        const gbmp = ctx.assets.getBitmap(it.iconGreyKey);
        if (gbmp) {
          const bw = gbmp.naturalWidth || gbmp.width;
          const bh = gbmp.naturalHeight || gbmp.height;
          const sc = (targetWidth / Math.max(1, bw)) * popScale;
          const dw = bw * sc;
          const dh = bh * sc;
          g.save();
          g.globalAlpha = 1.0 - colorBlend;
          g.drawImage(gbmp, it.x - dw * 0.5, sy - dh * 0.5, dw, dh);
          g.restore();
        }
      }

      // Full-color icon fading in
      if (colorBlend > 0.01) {
        const cbmp = ctx.assets.getBitmap(it.iconKey);
        if (cbmp) {
          const bw = cbmp.naturalWidth || cbmp.width;
          const bh = cbmp.naturalHeight || cbmp.height;
          const sc = (targetWidth / Math.max(1, bw)) * popScale;
          const dw = bw * sc;
          const dh = bh * sc;
          g.save();
          g.globalAlpha = colorBlend;
          g.drawImage(cbmp, it.x - dw * 0.5, sy - dh * 0.5, dw, dh);
          g.restore();
        }
      }

      // Padlock
      if (colorBlend < 0.7) {
        const shakeX = isAnimating ? Math.sin(this.unlockAnimTimer * 45) * 5 : 0;
        this.drawPadlock(g, it.x + shakeX, sy - 4, 1.0 - colorBlend);
      }

      // Unlock starburst particles
      if (isAnimating && colorBlend > 0.05 && colorBlend < 0.98) {
        for (let p = 0; p < 10; p++) {
          const a = p * ((Math.PI * 2) / 10) + this.unlockAnimTimer * 2.5;
          const dist = 48 + colorBlend * 62;
          drawStarIcon(
            g,
            it.x + Math.cos(a) * dist,
            sy + Math.sin(a) * dist,
            10 * (1.0 - colorBlend * 0.4),
            4.2,
            rgb(255, 242, 110)
          );
        }
      }

      // Label & Star requirement pill
      const lblY = sy + (it.noCircleBg ? 78 : 72);
      g.save();
      g.font = '700 22px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
      const nameW = g.measureText(it.name).width;
      g.restore();
      const pillW = Math.max(216, Math.ceil(nameW) + 28);
      fillRoundRect(g, it.x - pillW * 0.5, lblY, pillW, 56, 14, rgba(18, 28, 44, 212));
      strokeRoundRect(
        g,
        it.x - pillW * 0.5,
        lblY,
        pillW,
        56,
        14,
        isUnlocked || colorBlend > 0.5 ? rgb(255, 214, 58) : rgb(138, 152, 172),
        2.5
      );
      drawText(g, it.name, it.x, lblY + 4, 22, rgb(255, 255, 255), 'center');
      if (isUnlocked || colorBlend > 0.8) {
        drawText(g, '✓ Owned', it.x, lblY + 30, 18, rgb(98, 240, 140), 'center');
      } else {
        drawStarIcon(g, it.x - 36, lblY + 40, 9.0, 4.0, rgb(255, 214, 48));
        let reqStr = `${curStars} / ${it.requiredStars}`;
        if (it.requireAllMaxStars && !it.hideMaxStarTag) reqStr += ' (Max ★)';
        drawText(g, reqStr, it.x + 10, lblY + 30, 18, rgb(255, 232, 140), 'center');
      }
    }

    // 4. Right-side Vertical Scrollbar
    fillRoundRect(g, this.trackRect.x, this.trackRect.y, this.trackRect.w, this.trackRect.h, 15, rgba(248, 232, 206, 228));
    strokeRoundRect(g, this.trackRect.x, this.trackRect.y, this.trackRect.w, this.trackRect.h, 15, rgb(168, 126, 86), 3);
    const thumb = this.getThumbRect();
    fillRoundRect(g, thumb.x, thumb.y, thumb.w, thumb.h, 12, this.draggingThumb ? rgb(255, 216, 72) : rgb(244, 178, 36));
    strokeRoundRect(g, thumb.x, thumb.y, thumb.w, thumb.h, 12, rgb(255, 248, 212), 2.5);

    // 5. Top-right Star Counter Pill
    {
      const px = 1044;
      const py = 18;
      fillRoundRect(g, px, py, 150, 48, 16, rgba(32, 24, 18, 224));
      strokeRoundRect(g, px, py, 150, 48, 16, rgb(255, 214, 62), 3);
      drawStarIcon(g, px + 30, py + 24, 15, 6.8, rgb(255, 214, 48));
      drawText(g, `${curStars} / 18`, px + 94, py + 11, 22, rgb(255, 255, 255), 'center');
    }

    // 6. Back button
    const inputLocked = this.activeUnlockIdx !== -1 || this.guide.isActive();
    const hBack = !inputLocked && this.backBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(g, this.backBtn, 'Base', 26, rgb(216, 54, 58), rgb(156, 30, 34), rgb(255, 255, 255), hBack, inputLocked, 16);

    // 7. Guide overlay
    this.guide.render(g, ctx.assets, ctx.config, sw, sh);
  }

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
      this.guide.onMouseMove(this.mouseX, this.mouseY);
      if (this.activeUnlockIdx !== -1) return;
      if (this.draggingThumb && !this.guide.isDialogueActive()) {
        this.setScrollFromMouseY(this.mouseY);
      }
    } else if (ev.type === 'wheel') {
      if (this.activeUnlockIdx !== -1 || this.guide.isActive()) return;
      const step = Math.sign(ev.deltaY) * 75;
      this.scrollY = clamp(this.scrollY + step, 0, this.maxScroll);
    } else if (ev.type === 'mousedown') {
      if (ev.button !== 1) return;
      this.mouseX = ev.x;
      this.mouseY = ev.y;

      if (this.activeUnlockIdx !== -1) return;
      if (this.guide.handleMouseDown(this.mouseX, this.mouseY, ev.button, ctx.audio, ctx.assets)) {
        return;
      }

      if (this.trackRect.contains(this.mouseX, this.mouseY) || this.getThumbRect().contains(this.mouseX, this.mouseY)) {
        this.draggingThumb = true;
        this.setScrollFromMouseY(this.mouseY);
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (this.guide.isPromptActive() && this.guide.currentPromptId() === 'scrollbar') {
          ctx.save.data.tutorialTreeDone = true;
          ctx.save.save();
          this.guide.advancePrompt();
        }
        return;
      }
      if (this.backBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.requestSceneChange('BasePlaceholder');
      }
    } else if (ev.type === 'mouseup') {
      if (ev.button === 1) {
        this.draggingThumb = false;
      }
    }
  }
}
