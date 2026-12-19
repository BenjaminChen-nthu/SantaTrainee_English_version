// BasePlaceholderScene.js - 1:1 port of src/scenes/BasePlaceholderScene.hpp
// Full 5-Zone Sci-Fi Bridge Santa Base Hub with animated elves, glow states, and SceneGuideOverlay.

import {
  RectF,
  clamp,
  rgb,
  rgba,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  fillTriangle,
  drawLine,
  drawBitmapAnchored,
  drawStarIcon,
} from '../core/UiHelpers.js';
import { SceneGuideOverlay } from '../core/TutorialOverlay.js';

export class BasePlaceholderScene {
  constructor() {
    this.mouseX = 0;
    this.mouseY = 0;
    this.animTime = 0;
    this.hoveredZone = -1; // 0=Workshop, 1=Map, 2=Mission, 3=Tree, 4=TwoPlayerSleigh
    this.prevHoveredZone = -1;
    this.guide = new SceneGuideOverlay();

    this.zWorkshop = new RectF(54, 258, 300, 206);
    this.zMap = new RectF(446, 34, 388, 202);
    this.zMission = new RectF(908, 98, 338, 308);
    this.zTree = new RectF(1086, 396, 188, 310);
    this.zTwoPlayerSleigh = new RectF(164, 524, 358, 175);
  }

  isLockingGlobalButtons() {
    return this.guide.isActive();
  }

  loadDialogue(ctx, key) {
    const arr = ctx.config.dialogueBaseMap?.[key];
    if (!Array.isArray(arr)) return [];
    return arr.map((item) => ({
      speaker: item.speaker ?? 'Commander Elf',
      text: item.text ?? '',
    }));
  }

  getLevelBgKey(ctx, lvlId) {
    const arr = ctx.config.levels?.levels || [];
    for (const lv of arr) {
      if ((lv.id | 0) === lvlId) {
        return lv.bg_key || 'bg_level1_northpole';
      }
    }
    return 'bg_level1_northpole';
  }

  drawFloatingLabelArrow(g, cx, topY, text, activeHighlight) {
    const bob = Math.sin(this.animTime * 4.8) * 5.0;
    const textCol = activeHighlight ? rgb(255, 246, 120) : rgb(255, 255, 255);
    const arrowCol = rgb(255, 224, 58);

    drawText(g, text, cx + 2, topY + 2, 24, rgba(12, 22, 46, 210), 'center');
    drawText(g, text, cx, topY, 24, textCol, 'center');

    const ay = topY + 42 + bob;
    fillTriangle(g, cx - 13, ay, cx + 13, ay, cx, ay + 15, rgba(12, 22, 46, 180));
    fillTriangle(g, cx - 11, ay - 2, cx + 11, ay - 2, cx, ay + 12, arrowCol);
  }

  setupBaseGuideIfNeeded(ctx) {
    this.guide.clear();
    if (!ctx.save.data.tutorialBaseDone) {
      const dlg = this.loadDialogue(ctx, 'base_intro');
      const step = {
        id: 'mission',
        target: this.zMission,
        handX: this.zMission.x + this.zMission.w * 0.42,
        handY: this.zMission.y + this.zMission.h * 0.56,
        hint: 'Click "Mission" to take off!',
      };
      this.guide.start(dlg, [step]);
      return;
    }
    if (ctx.save.isMapUnlocked() && !ctx.save.data.promptBaseMapDone) {
      const dlg = this.loadDialogue(ctx, 'base_unlock_map');
      const step = {
        id: 'map',
        target: this.zMap,
        handX: this.zMap.x + this.zMap.w * 0.50,
        handY: this.zMap.y + this.zMap.h * 0.65,
        hint: 'Click screen for "Stages"!',
      };
      this.guide.start(dlg, [step]);
      return;
    }
    const reachedTier = ctx.save.currentReachedStarTier();
    const needTreeFirst = ctx.save.isTreeUnlocked() && ctx.save.data.promptBaseMapDone && !ctx.save.data.promptBaseTreeDone;
    const needTreeNewTier = ctx.save.isTreeUnlocked() && reachedTier > ctx.save.data.lastPromptedTreeStarTier && reachedTier > 0;
    if (needTreeFirst || needTreeNewTier) {
      const dlg = needTreeFirst ? this.loadDialogue(ctx, 'base_unlock_tree') : [];
      const step = {
        id: 'tree',
        target: this.zTree,
        handX: this.zTree.x + 24,
        handY: this.zTree.y + 135,
        hint: needTreeNewTier ? 'Stars ready! Unlock new item!' : 'Click tree for "Items"!',
      };
      this.guide.start(dlg, [step]);
      return;
    }
    if (ctx.save.isWorkshopUnlocked() && !ctx.save.data.promptBaseWorkshopDone) {
      const dlg = this.loadDialogue(ctx, 'base_unlock_workshop');
      const step = {
        id: 'workshop',
        target: this.zWorkshop,
        handX: this.zWorkshop.x + this.zWorkshop.w * 0.55,
        handY: this.zWorkshop.y + this.zWorkshop.h * 0.55,
        hint: 'Click sleigh for "Upgrade"!',
      };
      this.guide.start(dlg, [step]);
      return;
    }
    if (ctx.save.isTwoPlayerUnlocked() && !ctx.save.data.promptBaseTwoPlayerDone) {
      const dlg = ctx.config.twoPlayerIntroDialogue.map((ln) => ({
        speaker: ln.speaker,
        text: ln.text,
      }));
      const step = {
        id: 'two_player',
        target: this.zTwoPlayerSleigh,
        handX: this.zTwoPlayerSleigh.x + this.zTwoPlayerSleigh.w * 0.52,
        handY: this.zTwoPlayerSleigh.y + this.zTwoPlayerSleigh.h * 0.45,
        hint: 'Click for "2P Race"!',
      };
      this.guide.startDualSanta(dlg, [step], this.zTwoPlayerSleigh);
    }
  }

  onEnter(ctx) {
    this.animTime = 0;
    this.hoveredZone = -1;
    this.prevHoveredZone = -1;
    ctx.twoPlayerFlow.stage = 'None';
    ctx.selectedLevelId = clamp(ctx.save.data.selectedLevel, 1, 6);
    ctx.audio.switchBgm(ctx.assets, 'bgm_base');
    this.setupBaseGuideIfNeeded(ctx);
  }

  onExit() {}

  update(dt, ctx) {
    this.animTime += dt;
    if (this.guide.isActive()) {
      this.guide.update(dt, ctx.input.spaceJustPressed, ctx.audio, ctx.assets);
    }

    this.hoveredZone = -1;
    const checkZone = (idx, r, unlocked, pid) => {
      if (!unlocked) return;
      if (this.guide.isDialogueActive()) return;
      if (this.guide.isPromptActive() && this.guide.currentPromptId() !== pid) return;
      if (r.contains(this.mouseX, this.mouseY)) {
        this.hoveredZone = idx;
      }
    };

    checkZone(0, this.zWorkshop, ctx.save.isWorkshopUnlocked(), 'workshop');
    checkZone(1, this.zMap, ctx.save.isMapUnlocked(), 'map');
    checkZone(2, this.zMission, true, 'mission');
    checkZone(3, this.zTree, ctx.save.isTreeUnlocked(), 'tree');
    checkZone(4, this.zTwoPlayerSleigh, ctx.save.isTwoPlayerUnlocked(), 'two_player');

    if (this.hoveredZone !== -1 && this.hoveredZone !== this.prevHoveredZone) {
      ctx.audio.playSfx(ctx.assets, 'sfx_hover');
    }
    this.prevHoveredZone = this.hoveredZone;
  }

  render(g, ctx) {
    const sw = ctx.config.screenWidth();
    const sh = ctx.config.screenHeight();

    // 1. Static spaceship bridge background
    const baseBgKey = ctx.save.isTwoPlayerUnlocked() ? 'bg_base_bridge_2p' : 'bg_base_bridge';
    const bg = ctx.assets.getBitmap(baseBgKey);
    if (bg) {
      g.drawImage(bg, 0, 0, sw, sh);
    }

    // 2. Big Monitor dynamic preview
    const selLvl = clamp(ctx.save.data.selectedLevel, 1, 6);
    const lbg = ctx.assets.getBitmap(this.getLevelBgKey(ctx, selLvl));
    if (lbg) {
      g.drawImage(lbg, 456, 44, 368, 178);
      g.fillStyle = rgba(20, 90, 145, 28);
      g.fillRect(456, 44, 368, 178);
    }

    // 2b. Monitor frame
    const mapGlow = this.hoveredZone === 1 || (this.guide.isPromptActive() && this.guide.currentPromptId() === 'map');
    drawBitmapAnchored(g, ctx.assets.getBitmap(mapGlow ? 'base_obj_screen_glow' : 'base_obj_screen'), 640, 240);

    // 3. Launch bay doorway
    const doorGlow = this.hoveredZone === 2 || (this.guide.isPromptActive() && this.guide.currentPromptId() === 'mission');
    drawBitmapAnchored(g, ctx.assets.getBitmap(doorGlow ? 'base_obj_door_glow' : 'base_obj_door'), 1078, 408);

    // 3b. Airport Marshaller Elf
    {
      const bob = Math.sin(this.animTime * 4.4) * 3.5;
      const tilt = Math.sin(this.animTime * 3.8) * 0.08;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_marshaller'), 996, 366 + bob, 1, 1, tilt);
    }

    // 4. Console Operator Elf -> Chair backrest
    {
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_console'), 630, 306);
      const chair = ctx.assets.getBitmap('base_fg_chair');
      if (chair) g.drawImage(chair, 600, 260);
    }

    // 5. Workshop Zone
    {
      const weldPhase = Math.sin(this.animTime * 5.2);
      const weldTilt = 0.08 + weldPhase * 0.09;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_welder'), 118 + weldPhase * 4, 368, 1, 1, weldTilt);

      const sleighGlow = this.hoveredZone === 0 || (this.guide.isPromptActive() && this.guide.currentPromptId() === 'workshop');
      drawBitmapAnchored(g, ctx.assets.getBitmap(sleighGlow ? 'base_obj_sleigh_glow' : 'base_obj_sleigh'), 206, 464);

      if (weldPhase > -0.1) {
        const sx = 152;
        const sy = 326;
        for (let i = 0; i < 6; i++) {
          const a = this.animTime * 11 + i * 1.05;
          const dist = 6 + ((this.animTime * 48 + i * 7) % 20);
          const px = sx + Math.cos(a) * dist;
          const py = sy + Math.sin(a) * dist;
          fillCircle(g, px, py, 2.5, i % 2 === 0 ? rgb(255, 245, 140) : rgb(255, 180, 50));
        }
        fillCircle(g, sx, sy, 5 + weldPhase * 3, rgba(255, 255, 210, 220));
      }

      const mechBob = Math.sin(this.animTime * 6.0) * 3.5;
      const mechTilt = Math.sin(this.animTime * 6.0) * 0.07;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_mechanic'), 294, 486 + mechBob, 1, 1, mechTilt);

      const clipTilt = Math.sin(this.animTime * 2.4) * 0.05;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_clipboard'), 358, 430, 1, 1, clipTilt);
    }

    // 6. Central Commander Platform
    {
      const isGirl = ctx.save.data.selectedCharacter === 'girl';
      const hero = ctx.assets.getBitmap(isGirl ? 'base_char_girl' : 'base_char_boy');
      const sway = Math.sin(this.animTime * 2.3) * 0.065;
      const bob = Math.abs(Math.sin(this.animTime * 2.3)) * 2.5;
      drawBitmapAnchored(g, hero, 588, 486 - bob, 1, 1, sway);
    }
    {
      const lift = Math.sin(this.animTime * 2.8) * 7.0;
      const px = [756, 782, 804, 828, 852, 876];
      const py = [
        486 + lift * 0.40,
        492 + lift * 0.25,
        512 + Math.sin(this.animTime * 3.0 + 1.0) * 2.0,
        544 + Math.sin(this.animTime * 3.0 + 2.0) * 2.0,
        580 + Math.sin(this.animTime * 3.0 + 3.0) * 2.0,
        618,
      ];
      const paper = rgb(248, 240, 212);
      const ink = rgb(185, 170, 138);
      for (let i = 0; i < 5; i++) {
        drawLine(g, px[i], py[i], px[i + 1], py[i + 1], paper, 24);
        fillCircle(g, px[i + 1], py[i + 1], 12, paper);
        const mx = (px[i] + px[i + 1]) * 0.5;
        const my = (py[i] + py[i + 1]) * 0.5;
        drawLine(g, mx - 6, my + 2, mx + 6, my - 2, ink, 2);
      }
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_list'), 764, 514 + lift * 0.45, 1, 1, Math.sin(this.animTime * 2.8) * 0.04);
    }

    // 6b. Lower-Left Zone (Tailor Elves OR 2P Santa Sleigh)
    if (ctx.save.isTwoPlayerUnlocked()) {
      const tpGlow = this.hoveredZone === 4 || (this.guide.isPromptActive() && this.guide.currentPromptId() === 'two_player');
      const bob = Math.sin(this.animTime * 2.4) * 2.5;
      drawBitmapAnchored(
        g,
        ctx.assets.getBitmap(tpGlow ? 'base_obj_santa_sleigh_glow' : 'base_obj_santa_sleigh'),
        this.zTwoPlayerSleigh.cx(),
        this.zTwoPlayerSleigh.y + this.zTwoPlayerSleigh.h + bob
      );
    } else {
      const t1 = Math.sin(this.animTime * 6.5) * 2.5;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tailor_4'), 398, 616 + t1, 1, 1, Math.sin(this.animTime * 3.2) * 0.04);
      const t2 = Math.sin(this.animTime * 3.5 + 1.0) * 4.5;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tailor_coat'), 470, 648 + t2, 1, 1, Math.sin(this.animTime * 3.5) * 0.06);
      const t3 = Math.sin(this.animTime * 5.2 + 0.5) * 0.07;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tailor_scissors'), 174, 672, 1, 1, t3);
      const t4 = Math.sin(this.animTime * 4.8 + 2.1) * 0.07;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tailor_5'), 252, 668, 1, 1, t4, true);
      const t5x = Math.sin(this.animTime * 4.2) * 8.0;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tailor_iron'), 542 + t5x, 686, 1, 1, Math.sin(this.animTime * 4.2) * 0.05);

      const tbl = ctx.assets.getBitmap('base_fg_tables');
      if (tbl) g.drawImage(tbl, 120, 534);
    }

    // 7. Christmas Tree Zone
    {
      const treeGlow = this.hoveredZone === 3 || (this.guide.isPromptActive() && this.guide.currentPromptId() === 'tree');
      drawBitmapAnchored(g, ctx.assets.getBitmap(treeGlow ? 'base_obj_tree_glow' : 'base_obj_tree'), 1184, 706);

      const towerSway = Math.sin(this.animTime * 2.5) * 0.055;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_tower'), 1074, 702, 1, 1, towerSway);

      const passBob = Math.abs(Math.sin(this.animTime * 3.8)) * 9.0;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_decorator'), 994, 694 - passBob, 1, 1, Math.sin(this.animTime * 3.8) * 0.05);

      const sortTilt = Math.sin(this.animTime * 3.1 + 1.2) * 0.06;
      drawBitmapAnchored(g, ctx.assets.getBitmap('base_elf_ornament_sort'), 912, 706, 1, 1, sortTilt);
    }

    // 8. Floating labels + arrows
    this.drawFloatingLabelArrow(g, 1044, 38, 'Mission', this.hoveredZone === 2);
    if (ctx.save.isMapUnlocked()) {
      this.drawFloatingLabelArrow(g, 640, 2, 'Stages', this.hoveredZone === 1);
    }
    if (ctx.save.isTreeUnlocked()) {
      this.drawFloatingLabelArrow(g, 1180, 336, 'Items', this.hoveredZone === 3);
    }
    if (ctx.save.isWorkshopUnlocked()) {
      this.drawFloatingLabelArrow(g, 206, 196, 'Upgrade', this.hoveredZone === 0);
    }
    if (ctx.save.isTwoPlayerUnlocked()) {
      this.drawFloatingLabelArrow(g, this.zTwoPlayerSleigh.cx(), 462, '2P Race', this.hoveredZone === 4);
    }

    // 9. Top-right Star Counter Pill
    {
      const px = sw - 168;
      const py = 18;
      fillRoundRect(g, px, py, 146, 52, 16, rgba(44, 110, 168, 232));
      strokeRoundRect(g, px, py, 146, 52, 16, rgb(142, 224, 255), 3);
      drawStarIcon(g, px + 34, py + 26, 17, 7.5, rgb(255, 214, 48));
      drawText(g, String(ctx.save.totalStars()), px + 96, py + 11, 24, rgb(255, 255, 255), 'center');
    }

    // 10. Scene Guide Overlay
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

      if (this.hoveredZone === 4 && ctx.save.isTwoPlayerUnlocked()) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (!ctx.save.data.promptBaseTwoPlayerDone) {
          ctx.save.data.promptBaseTwoPlayerDone = true;
          ctx.save.save();
        }
        this.guide.advancePrompt();
        ctx.twoPlayerFlow.stage = 'SelectLevel';
        ctx.twoPlayerFlow.levelId = clamp(ctx.save.data.selectedLevel, 1, 6);
        ctx.requestSceneChange('LevelSelect');
      } else if (this.hoveredZone === 2) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (!ctx.save.data.tutorialBaseDone) {
          ctx.save.data.tutorialBaseDone = true;
          ctx.save.data.promptBaseMissionDone = true;
          ctx.save.save();
        }
        this.guide.advancePrompt();
        ctx.selectedLevelId = clamp(ctx.save.data.selectedLevel, 1, 6);
        ctx.requestSceneChange('Gameplay');
      } else if (this.hoveredZone === 1 && ctx.save.isMapUnlocked()) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        if (!ctx.save.data.promptBaseMapDone) {
          ctx.save.data.promptBaseMapDone = true;
          ctx.save.save();
        }
        this.guide.advancePrompt();
        ctx.requestSceneChange('LevelSelect');
      } else if (this.hoveredZone === 3 && ctx.save.isTreeUnlocked()) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.save.data.promptBaseTreeDone = true;
        ctx.save.data.lastPromptedTreeStarTier = Math.max(
          ctx.save.data.lastPromptedTreeStarTier,
          ctx.save.currentReachedStarTier()
        );
        ctx.save.save();
        this.guide.advancePrompt();
        ctx.requestSceneChange('ItemTree');
      } else if (this.hoveredZone === 0 && ctx.save.isWorkshopUnlocked()) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.save.data.promptBaseWorkshopDone = true;
        ctx.save.save();
        this.guide.advancePrompt();
        ctx.requestSceneChange('Workshop');
      }
    }
  }
}
