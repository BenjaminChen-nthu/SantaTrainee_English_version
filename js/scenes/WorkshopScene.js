// WorkshopScene.js - 1:1 port of src/scenes/WorkshopScene.hpp
// High-tech sleigh modification workshop + 2P item picker (Santa/Mrs. Claus at x = 742).

import {
  RectF,
  rgb,
  rgba,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  fillTriangle,
  drawFlatButton,
  drawWrappedUtf8Text,
  drawBitmapAnchored,
} from '../core/UiHelpers.js';
import { SceneGuideOverlay } from '../core/TutorialOverlay.js';

export class WorkshopScene {
  constructor() {
    this.unlockedList = [];
    this.viewIdx = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.animTime = 0;

    this.screenRect = new RectF(896, 118, 232, 384);
    this.upBtn = new RectF(968, 174, 88, 38);
    this.iconRect = new RectF(934, 224, 156, 156);
    this.downBtn = new RectF(968, 392, 88, 38);
    this.selectBtn = new RectF(928, 442, 168, 48);
    this.backBtn = new RectF(28, 636, 178, 56);

    this.guide = new SceneGuideOverlay();
  }

  isLockingGlobalButtons() {
    return this.guide.isActive();
  }

  drawTriBtn(g, r, up, hovered, disabled) {
    const bg = disabled
      ? rgb(76, 92, 108)
      : hovered
      ? rgb(138, 224, 255)
      : rgb(92, 182, 220);
    fillRoundRect(g, r.x, r.y, r.w, r.h, 10, bg);
    strokeRoundRect(g, r.x, r.y, r.w, r.h, 10, rgb(235, 248, 255), 2.5);
    const cx = r.cx();
    const cy = r.cy();
    if (up) {
      fillTriangle(g, cx - 14, cy + 8, cx + 14, cy + 8, cx, cy - 9, rgb(255, 255, 255));
    } else {
      fillTriangle(g, cx - 14, cy - 8, cx + 14, cy - 8, cx, cy + 9, rgb(255, 255, 255));
    }
  }

  onEnter(ctx) {
    this.animTime = 0;
    ctx.audio.switchBgm(ctx.assets, 'bgm_workshop');

    const is2PSanta = ctx.twoPlayerFlow.stage === 'SelectSantaItem';
    const is2PMrs = ctx.twoPlayerFlow.stage === 'SelectMrsItem';
    const is2P = is2PSanta || is2PMrs;

    this.unlockedList = [];
    const arr = ctx.config.items?.items || [];
    for (const j of arr) {
      const type = j.type ?? 'active';
      if (type === 'special') continue;
      const id = j.id ?? '';
      if (is2P || ctx.save.isItemUnlocked(id) || ctx.save.data.unlockAllLevelsDebug) {
        this.unlockedList.push({
          id,
          name: j.name ?? '',
          type,
          iconKey: j.icon ?? '',
          description: j.description ?? '',
        });
      }
    }

    this.viewIdx = 0;
    const targetId = is2PSanta
      ? ctx.twoPlayerFlow.santaItem
      : is2PMrs
      ? ctx.twoPlayerFlow.mrsItem
      : ctx.save.data.equippedItem;
    for (let i = 0; i < this.unlockedList.length; i++) {
      if (this.unlockedList[i].id === targetId) {
        this.viewIdx = i;
        break;
      }
    }

    this.guide.clear();
    if (!is2P && !ctx.save.data.tutorialWorkshopDone && this.unlockedList.length > 0) {
      const dlgArr = ctx.config.dialogueBaseMap?.workshop_intro || [];
      const dlg = dlgArr.map((item) => ({
        speaker: item.speaker ?? 'Mechanic Elf',
        text: item.text ?? '',
      }));
      const steps = [];
      if (this.unlockedList.length > 1) {
        steps.push({
          id: 'down_arrow',
          target: new RectF(this.downBtn.x - 6, this.downBtn.y - 6, this.downBtn.w + 12, this.downBtn.h + 12),
          handX: this.downBtn.x - 42,
          handY: this.downBtn.y + 8,
          hint: 'Use arrows to browse items!',
        });
      }
      steps.push({
        id: 'select_item',
        target: new RectF(this.selectBtn.x - 6, this.selectBtn.y - 6, this.selectBtn.w + 12, this.selectBtn.h + 12),
        handX: this.selectBtn.x - 44,
        handY: this.selectBtn.y + 6,
        hint: 'Click to equip this item!',
      });
      this.guide.start(dlg, steps);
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
    const is2PSanta = ctx.twoPlayerFlow.stage === 'SelectSantaItem';
    const is2PMrs = ctx.twoPlayerFlow.stage === 'SelectMrsItem';
    const is2P = is2PSanta || is2PMrs;

    // 1. Background
    const bg = ctx.assets.getBitmap('bg_workshop');
    if (bg) g.drawImage(bg, 0, 0, sw, sh);

    // 1b. 2P top-left badge
    if (is2P) {
      fillRoundRect(g, 88, 16, 256, 60, 18, is2PSanta ? rgb(212, 46, 52) : rgb(206, 58, 108));
      strokeRoundRect(g, 88, 16, 256, 60, 18, rgb(255, 255, 255), 3);
      const av = ctx.assets.getBitmap(is2PSanta ? 'santa_happy' : 'mrs_happy');
      if (av) {
        const bw = av.naturalWidth || av.width;
        const bh = av.naturalHeight || av.height;
        const sc = 52 / Math.max(1, bw, bh);
        g.drawImage(av, 98, 20, bw * sc, bh * sc);
      }
      drawText(g, '2P Race', 160, 21, 22, rgb(255, 246, 150), 'left');
      drawText(g, is2PSanta ? 'Santa Item' : 'Mrs. Claus Item', 160, 47, 18, rgb(255, 255, 255), 'left');
    }

    // 2. Animated workshop mechanic elves + 2P rider standing at x = 742
    {
      const weldPhase = Math.sin(this.animTime * 5.0);
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_welder'), 248 + weldPhase * 4, 366, 1.15, 1.15, 0.07 + weldPhase * 0.08);
      if (weldPhase > -0.1) {
        const sx = 286;
        const sy = 326;
        for (let i = 0; i < 6; i++) {
          const a = this.animTime * 11 + i * 1.05;
          const dist = 6 + ((this.animTime * 48 + i * 7) % 22);
          fillCircle(g, sx + Math.cos(a) * dist, sy + Math.sin(a) * dist, 2.8, i % 2 === 0 ? rgb(255, 248, 145) : rgb(255, 185, 50));
        }
      }
      const mechBob = Math.sin(this.animTime * 5.8) * 3.5;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_mechanic'), 490, 524 + mechBob, 1.18, 1.18, Math.sin(this.animTime * 5.8) * 0.07);
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_clipboard'), 616, 488, 1.12, 1.12, Math.sin(this.animTime * 2.4) * 0.05);

      if (is2P) {
        const rider = ctx.assets.getBitmap(is2PSanta ? 'santa_happy' : 'mrs_happy');
        if (rider) {
          const bh = rider.naturalHeight || rider.height;
          const sc = 220 / Math.max(1, bh);
          const bob = Math.abs(Math.sin(this.animTime * 2.6)) * 4;
          drawBitmapAnchored(g, rider, 742, 668 - bob, sc, sc, Math.sin(this.animTime * 2.0) * 0.03);
        }
      }
    }

    // 3. Right cabinet screen UI
    if (this.unlockedList.length > 0) {
      const cur = this.unlockedList[this.viewIdx];
      drawText(g, cur.name, this.screenRect.cx(), 134, 22, rgb(255, 255, 255), 'center');

      const multi = this.unlockedList.length > 1;
      const hUp = multi && !this.guide.isActive() && this.upBtn.contains(this.mouseX, this.mouseY);
      const hDown = multi && !this.guide.isDialogueActive() && this.downBtn.contains(this.mouseX, this.mouseY);
      this.drawTriBtn(g, this.upBtn, true, hUp, !multi);
      this.drawTriBtn(g, this.downBtn, false, hDown, !multi);

      const hoverIcon = !this.guide.isActive() && this.iconRect.contains(this.mouseX, this.mouseY);
      const pulse = hoverIcon ? 1.08 : 1.0 + Math.sin(this.animTime * 3.2) * 0.03;
      fillCircle(g, this.iconRect.cx(), this.iconRect.cy(), 68, rgba(110, 224, 255, hoverIcon ? 90 : 45));

      const bmp = ctx.assets.getBitmap(cur.iconKey);
      if (bmp) {
        const bw = bmp.naturalWidth || bmp.width;
        const bh = bmp.naturalHeight || bmp.height;
        const sc = (146 / Math.max(1, bw)) * pulse;
        const dw = bw * sc;
        const dh = bh * sc;
        g.drawImage(bmp, this.iconRect.cx() - dw * 0.5, this.iconRect.cy() - dh * 0.5, dw, dh);
      }

      if (is2P) {
        const hSel = this.selectBtn.contains(this.mouseX, this.mouseY);
        drawFlatButton(g, this.selectBtn, 'OK', 22, rgb(44, 194, 98), rgb(26, 138, 66), rgb(255, 255, 255), hSel, false, 14);
      } else {
        const isEquipped = cur.id === ctx.save.data.equippedItem;
        if (isEquipped) {
          drawFlatButton(g, this.selectBtn, '✓ Used', 22, rgb(44, 194, 98), rgb(26, 138, 66), rgb(255, 255, 255), false, false, 14);
        } else {
          const hSel = !this.guide.isDialogueActive() && this.selectBtn.contains(this.mouseX, this.mouseY);
          drawFlatButton(g, this.selectBtn, 'Select', 22, rgb(245, 168, 30), rgb(196, 120, 12), rgb(255, 255, 255), hSel, false, 14);
        }
      }

      if (hoverIcon) {
        const bx = 496;
        const by = 190;
        const bw = 376;
        const bh = 186;
        fillTriangle(g, bx + bw - 4, by + 76, bx + bw - 4, by + 112, bx + bw + 34, by + 98, rgba(248, 252, 255, 248));
        fillRoundRect(g, bx, by, bw, bh, 18, rgba(248, 252, 255, 248));
        strokeRoundRect(g, bx, by, bw, bh, 18, rgb(112, 212, 245), 3.5);
        drawText(g, cur.name, bx + 20, by + 16, 22, rgb(22, 42, 74), 'left');
        drawWrappedUtf8Text(g, 18, rgb(38, 56, 86), bx + 20, by + 54, bw - 40, 8, cur.description);
      }
    } else {
      drawWrappedUtf8Text(
        g, 18, rgb(190, 218, 238),
        this.screenRect.x + 18, this.screenRect.y + 150,
        this.screenRect.w - 36, 8,
        'No items yet—unlock them at the Tree!'
      );
    }

    // 4. Back button
    const hBack = !this.guide.isActive() && this.backBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(g, this.backBtn, 'Base', 26, rgb(216, 54, 58), rgb(156, 30, 34), rgb(255, 255, 255), hBack, false, 16);

    // 5. Guide overlay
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

      const is2PSanta = ctx.twoPlayerFlow.stage === 'SelectSantaItem';
      const is2PMrs = ctx.twoPlayerFlow.stage === 'SelectMrsItem';

      if (this.unlockedList.length > 0) {
        if (this.unlockedList.length > 1 && this.upBtn.contains(this.mouseX, this.mouseY)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_click');
          this.viewIdx = (this.viewIdx - 1 + this.unlockedList.length) % this.unlockedList.length;
          return;
        }
        if (this.unlockedList.length > 1 && this.downBtn.contains(this.mouseX, this.mouseY)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_click');
          this.viewIdx = (this.viewIdx + 1) % this.unlockedList.length;
          if (this.guide.isPromptActive() && this.guide.currentPromptId() === 'down_arrow') {
            this.guide.advancePrompt();
          }
          return;
        }
        if (this.selectBtn.contains(this.mouseX, this.mouseY)) {
          ctx.audio.playSfx(ctx.assets, 'sfx_score');
          if (is2PSanta) {
            ctx.twoPlayerFlow.santaItem = this.unlockedList[this.viewIdx].id;
            ctx.twoPlayerFlow.stage = 'SelectMrsItem';
            ctx.requestSceneChange('Workshop');
            return;
          }
          if (is2PMrs) {
            ctx.twoPlayerFlow.mrsItem = this.unlockedList[this.viewIdx].id;
            ctx.twoPlayerFlow.stage = 'ShowControls';
            ctx.requestSceneChange('TwoPlayerControls');
            return;
          }
          ctx.save.data.equippedItem = this.unlockedList[this.viewIdx].id;
          if (this.guide.isPromptActive() && this.guide.currentPromptId() === 'select_item') {
            ctx.save.data.tutorialWorkshopDone = true;
            this.guide.advancePrompt();
          }
          ctx.save.save();
          return;
        }
      }

      if (this.backBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.twoPlayerFlow.stage = 'None';
        ctx.requestSceneChange('BasePlaceholder');
      }
    }
  }
}
