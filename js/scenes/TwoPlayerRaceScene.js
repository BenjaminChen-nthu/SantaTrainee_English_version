// TwoPlayerRaceScene.js - 1:1 port of src/scenes/TwoPlayerRaceScene.hpp
// Dual 2560x720 virtual worlds rendered at uniform 0.5x scale into top/bottom
// 1280x360 viewports with shared deterministic worldRngState, compact top-edge HUDs,
// 5-second dual-report hold, and 2/3-1/3 winner settlement screen.

import { GameplaySession } from './GameplayScene.js';
import {
  RectF,
  clamp,
  rgb,
  rgba,
  drawText,
  drawOutlinedText,
  drawFlatButton,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  fillTriangle,
  drawLine,
} from '../core/UiHelpers.js';

export class TwoPlayerRaceScene {
  constructor() {
    this.p1 = new GameplaySession(); // Top: Santa (WASD + Space + E)
    this.p2 = new GameplaySession(); // Bottom: Mrs. Claus (Arrows + Enter + /)

    this.inSettlement = false;
    this.bothReportHoldTimer = 0.0;
    this.reportHoldDuration = 5.0;
    this.animTime = 0.0;
    this.mouseX = 0.0;
    this.mouseY = 0.0;

    this.backBtn = new RectF(28, 636, 178, 56);
    this.raceBackBtn = new RectF(16, 668, 118, 40);
  }

  drawStar(g, cx, cy, outerR, innerR, fill) {
    const vx = [];
    const vy = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + i * (Math.PI / 5);
      const r = i % 2 === 0 ? outerR : innerR;
      vx.push(cx + Math.cos(a) * r);
      vy.push(cy + Math.sin(a) * r);
    }
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(vx[0], vy[0]);
    for (let i = 1; i < 10; i++) g.lineTo(vx[i], vy[i]);
    g.closePath();
    g.fill();
  }

  drawHeart(g, cx, cy, r, filled) {
    const col = filled ? rgb(242, 62, 78) : rgb(70, 78, 96);
    fillCircle(g, cx - r * 0.48, cy - r * 0.22, r * 0.55, col);
    fillCircle(g, cx + r * 0.48, cy - r * 0.22, r * 0.55, col);
    fillTriangle(g, cx - r * 1.0, cy - r * 0.05, cx + r * 1.0, cy - r * 0.05, cx, cy + r * 1.08, col);
  }

  drawMiniGiftBox(g, cx, cy, sz) {
    const hs = sz * 0.5;
    fillRoundRect(g, cx - hs, cy - hs, sz, sz, 3, rgb(235, 58, 66));
    g.fillStyle = rgb(255, 214, 64);
    g.fillRect(cx - sz * 0.14, cy - hs, sz * 0.28, sz);
    g.fillRect(cx - hs, cy - sz * 0.14, sz, sz * 0.28);
  }

  // Compact top-edge HUD mirroring GameplayScene exactly, with ZERO sidebars
  drawTopHudBar(g, ctx, s, isSanta, yTop) {
    // 1. Top-left Hearts pill (offset right on Top half to clear global Settings button)
    const hpX = yTop < 10.0 ? 84.0 : 16.0;
    const hpY = yTop + 10.0;
    const hpW = 112.0;
    const hpH = 54.0;
    fillRoundRect(g, hpX, hpY, hpW, hpH, 12, rgba(14, 28, 56, 178));
    strokeRoundRect(g, hpX, hpY, hpW, hpH, 12, rgba(255, 255, 255, 95), 2.0);
    for (let i = 0; i < s.getMaxHp(); i++) {
      const hx = hpX + 24.0 + (i % 3) * 32.0;
      const hy = hpY + 17.0 + Math.floor(i / 3) * 22.0;
      this.drawHeart(g, hx, hy, 8.2, i < s.getHp());
    }

    // 2. Equipped Item Skill Icon (right beside Hearts along top edge)
    const itemId = s.getEquippedItem();
    const hasItemBox = Boolean(itemId && itemId !== 'christmas_heart');
    if (hasItemBox) {
      const sx = hpX + hpW + 12.0;
      const sy = yTop + 10.0;
      const sz = 54.0;
      const isPassive = itemId === 'mega_gift_bag';
      const active = !isPassive && s.getSkillActiveSec() > 0.0;
      const ready = !isPassive && !active && s.getSkillCooldownSec() <= 0.0;

      const bgCol = active ? rgb(28, 86, 138) : ready ? rgb(24, 52, 98) : rgb(22, 30, 48);
      const rimCol = active ? rgb(94, 240, 255) : ready ? rgb(255, 214, 62) : rgb(98, 114, 142);
      fillRoundRect(g, sx, sy, sz, sz, 12, bgCol);

      const iconKey = isPassive || ready || active ? `item_${itemId}` : `item_${itemId}_grey`;
      const ico = ctx.assets.getBitmap(iconKey) || ctx.assets.getBitmap(`item_${itemId}`);
      if (ico) {
        g.drawImage(ico, sx + 5, sy + 5, sz - 10, sz - 10);
      }

      if (active) {
        const abuf = `${s.getSkillActiveSec().toFixed(1)}s`;
        drawOutlinedText(g, 15, rgb(122, 244, 255), rgb(12, 20, 38), sx + sz * 0.5, sy + sz + 2, 'center', 2, abuf);
      } else if (!isPassive && s.getSkillCooldownSec() > 0.0) {
        fillRoundRect(g, sx, sy, sz, sz, 12, rgba(8, 14, 28, 145));
        const cdStr = String(Math.ceil(s.getSkillCooldownSec()));
        drawOutlinedText(g, 22, rgb(235, 244, 255), rgb(12, 18, 34), sx + sz * 0.5, sy + 15, 'center', 2, cdStr);
      } else if (isPassive) {
        drawOutlinedText(g, 15, rgb(138, 255, 168), rgb(12, 20, 38), sx + sz * 0.5, sy + sz + 2, 'center', 2, '40 Bag');
      }

      strokeRoundRect(g, sx, sy, sz, sz, 12, rimCol, active ? 3.0 : 2.0);
      if (!isPassive) {
        fillRoundRect(g, sx + sz - 18, sy - 4, 22, 20, 5, ready ? rgb(238, 62, 68) : rgb(76, 88, 112));
        drawText(g, isSanta ? 'E' : '/', sx + sz - 7, sy - 3, 15, rgb(255, 255, 255), 'center');
      }
    }

    // 2b. Player Avatar Badge right beside the item icon
    {
      const ax = hasItemBox ? hpX + hpW + 12.0 + 54.0 + 12.0 : hpX + hpW + 12.0;
      const ay = yTop + 10.0;
      const asz = 54.0;
      const avBg = isSanta ? rgb(168, 36, 44) : rgb(176, 54, 118);
      const avRim = isSanta ? rgb(255, 224, 96) : rgb(255, 198, 232);
      fillRoundRect(g, ax, ay, asz, asz, 12, avBg);
      const avBmp = ctx.assets.getBitmap(isSanta ? 'santa_happy' : 'mrs_happy');
      if (avBmp) {
        const bw = avBmp.width;
        const bh = avBmp.height;
        const srcH = bh * 0.56;
        const srcW = Math.min(bw, srcH * 1.05);
        const srcX = (bw - srcW) * 0.5;
        g.drawImage(avBmp, srcX, 0, srcW, srcH, ax + 3, ay + 3, asz - 6, asz - 6);
      }
      strokeRoundRect(g, ax, ay, asz, asz, 12, avRim, 2.5);
      drawOutlinedText(
        g,
        15,
        avRim,
        rgb(14, 20, 38),
        ax + asz + 8,
        ay + 18,
        'left',
        2,
        isSanta ? 'Santa' : 'Mrs. Claus'
      );
    }

    // 3. Top-center Gifts & Score pill
    const gpW = 132.0;
    const gpH = 42.0;
    const gpX = 640.0 - gpW * 0.5;
    const gpY = yTop + 10.0;
    fillRoundRect(g, gpX, gpY, gpW, gpH, 16, rgba(14, 28, 56, 190));
    strokeRoundRect(g, gpX, gpY, gpW, gpH, 16, rgb(255, 214, 68), 2.5);
    this.drawMiniGiftBox(g, gpX + 30.0, gpY + gpH * 0.5, 22.0);
    drawText(
      g,
      String(s.getGifts()),
      gpX + 84.0,
      gpY + 9.0,
      22,
      s.getGifts() <= 3 ? rgb(255, 112, 112) : rgb(255, 255, 255),
      'center'
    );
    const scStr = `Score ${s.getScore()}`;
    fillRoundRect(g, 640.0 - 64.0, gpY + 46.0, 128.0, 24.0, 10, rgba(14, 28, 56, 160));
    drawText(g, scStr, 640.0, gpY + 49.0, 15, rgb(255, 232, 118), 'center');

    // 4. Top-right Level Name, Timer & Progress Bar
    const bpW = 266.0;
    const bpH = 54.0;
    const bpX = 1280.0 - bpW - 16.0;
    const bpY = yTop + 10.0;
    fillRoundRect(g, bpX, bpY, bpW, bpH, 14, rgba(14, 28, 56, 178));
    strokeRoundRect(g, bpX, bpY, bpW, bpH, 14, rgba(255, 255, 255, 95), 2.0);

    const remSec = Math.max(0, Math.ceil(s.getRemainingSec()));
    const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
    const ss = String(remSec % 60).padStart(2, '0');
    const tbuf = `Lv${s.getLevelId()} ${s.getLevelShortName()}  ${mm}:${ss}`;
    drawText(g, tbuf, bpX + 12.0, bpY + 7.0, 15, rgb(235, 246, 255), 'left');

    const prog = s.getProgressRatio();
    const trackX = bpX + 14.0;
    const trackY = bpY + 34.0;
    const trackW = bpW - 40.0;
    fillRoundRect(g, trackX, trackY, trackW, 10.0, 5, rgb(44, 62, 96));
    if (trackW * prog > 1) {
      fillRoundRect(g, trackX, trackY, trackW * prog, 10.0, 5, rgb(255, 212, 66));
    }
    fillCircle(g, trackX + trackW * prog, trackY + 5.0, 6.5, rgb(238, 62, 68));
    const fx = trackX + trackW + 9.0;
    drawLine(g, fx, trackY - 5.0, fx, trackY + 12.0, rgb(255, 255, 255), 2.0);
    fillTriangle(g, fx, trackY - 5.0, fx + 10.0, trackY - 1.0, fx, trackY + 3.0, rgb(255, 212, 66));
  }

  // Full-width 1280x360 viewport rendered at uniform 0.5x scale (virtual 2560x720 -> zero distortion!)
  renderViewportHalf(g, ctx, s, yTop) {
    g.save();
    g.beginPath();
    g.rect(0, yTop, 1280, 360);
    g.clip();
    g.translate(0, yTop);
    g.scale(0.5, 0.5);
    s.renderWorld(g, ctx, false);
    g.restore();
  }

  renderSettlementScreen(g, ctx) {
    const sw = ctx.config.screenWidth();
    const sh = ctx.config.screenHeight();

    const s1 = this.p1.getEarnedStars();
    const s2 = this.p2.getEarnedStars();
    const sc1 = this.p1.getScore();
    const sc2 = this.p2.getScore();

    // Comparison order: 1) Stars first, 2) Score if stars tied
    let winner = 0; // 1 = Santa, 2 = Mrs. Claus, 0 = Tie
    if (s1 > s2 || (s1 === s2 && sc1 > sc2)) winner = 1;
    else if (s2 > s1 || (s1 === s2 && sc2 > sc1)) winner = 2;

    const splitX = winner === 1 ? (sw * 2.0) / 3.0 : winner === 2 ? sw / 3.0 : sw * 0.5;

    const winBg = rgb(248, 208, 66);
    const loseBg = rgb(132, 140, 152);
    const tieBg1 = rgb(236, 188, 64);
    const tieBg2 = rgb(228, 174, 78);

    const leftBg = winner === 1 ? winBg : winner === 2 ? loseBg : tieBg1;
    const rightBg = winner === 2 ? winBg : winner === 1 ? loseBg : tieBg2;

    g.fillStyle = leftBg;
    g.fillRect(0, 0, splitX, sh);
    g.fillStyle = rightBg;
    g.fillRect(splitX, 0, sw - splitX, sh);
    drawLine(g, splitX, 0, splitX, sh, rgb(255, 255, 255), 6.0);

    const drawPlayerPane = (x0, w, isSanta, isWin, isTie, stars, score) => {
      const cx = x0 + w * 0.5;
      const verdict = isTie ? 'Tie' : isWin ? 'Win!' : 'Nice Try';
      const vCol = isWin || isTie ? rgb(166, 36, 28) : rgb(46, 52, 64);

      drawText(g, verdict, cx + 2, 114, 44, rgba(255, 255, 255, 180), 'center');
      drawText(g, verdict, cx, 112, 44, vCol, 'center');
      drawText(g, isSanta ? 'Santa' : 'Mrs. Claus', cx, 172, 28, rgb(38, 32, 26), 'center');

      const bmpKey = isSanta
        ? isWin || isTie
          ? 'santa_happy'
          : 'santa_sad'
        : isWin || isTie
        ? 'mrs_happy'
        : 'mrs_sad';
      const bmp = ctx.assets.getBitmap(bmpKey);
      if (bmp) {
        const targetH = isWin || isTie ? 265.0 : 210.0;
        const sc = targetH / Math.max(1, bmp.height);
        const bob = isWin || isTie ? Math.abs(Math.sin(this.animTime * 4.0)) * 10.0 : 0.0;
        g.drawImage(bmp, cx - bmp.width * sc * 0.5, 224.0 - bob, bmp.width * sc, bmp.height * sc);
      }

      const cardW = Math.min(310.0, w - 44.0);
      const cardY = 506.0;
      fillRoundRect(g, cx - cardW * 0.5, cardY, cardW, 114.0, 18, rgba(255, 252, 244, 232));
      strokeRoundRect(
        g,
        cx - cardW * 0.5,
        cardY,
        cardW,
        114.0,
        18,
        isWin || isTie ? rgb(220, 146, 18) : rgb(92, 100, 114),
        3.5
      );

      for (let i = 0; i < 3; i++) {
        this.drawStar(
          g,
          cx + (i - 1) * 52.0,
          cardY + 36.0,
          18.0,
          8.2,
          i < stars ? rgb(255, 200, 32) : rgb(176, 182, 194)
        );
      }
      const st = `Stars: ${stars} ★   Score: ${score}`;
      drawText(g, st, cx, cardY + 72.0, 22, rgb(38, 42, 56), 'center');
    };

    drawPlayerPane(0, splitX, true, winner === 1, winner === 0, s1, sc1);
    drawPlayerPane(splitX, sw - splitX, false, winner === 2, winner === 0, s2, sc2);

    fillRoundRect(g, sw * 0.5 - 280, 18, 560, 60, 18, rgba(22, 34, 58, 236));
    strokeRoundRect(g, sw * 0.5 - 280, 18, 560, 60, 18, rgb(255, 224, 72), 3.0);
    drawText(g, '2P Race Results', sw * 0.5, 22, 26, rgb(255, 236, 120), 'center');
    drawText(g, 'Winner: Most Stars first, then Highest Score', sw * 0.5, 52, 16, rgb(224, 236, 250), 'center');

    const hBack = this.backBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(
      g,
      this.backBtn,
      'Base',
      26,
      rgb(216, 54, 58),
      rgb(156, 30, 34),
      rgb(255, 255, 255),
      hBack,
      false,
      16
    );
  }

  onEnter(ctx) {
    this.animTime = 0.0;
    this.inSettlement = false;
    this.bothReportHoldTimer = 0.0;
    this.reportHoldDuration = ctx.config.twoPlayer?.race_rules?.report_hold_sec ?? 5.0;

    const lvl = clamp(ctx.twoPlayerFlow.levelId || 1, 1, 6);
    const sharedSeed = (Math.floor(Math.random() * 0x7fffffff) + 20261225) >>> 0;

    this.p1.init(
      ctx,
      lvl,
      'play_sleigh_santa',
      'play_sleigh_santa_hit',
      ctx.twoPlayerFlow.santaItem || '',
      true,
      sharedSeed
    );
    this.p2.init(
      ctx,
      lvl,
      'play_sleigh_mrs',
      'play_sleigh_mrs_hit',
      ctx.twoPlayerFlow.mrsItem || '',
      true,
      sharedSeed
    );

    const bgmKey = ctx.config.twoPlayer?.race_rules?.bgm_key ?? 'bgm_two_player';
    ctx.audio.switchBgm(ctx.assets, bgmKey);
  }

  onExit() {}

  update(dt, ctx) {
    this.animTime += dt;
    if (this.inSettlement) return;

    const c1 = {
      up: ctx.input.p1Up,
      down: ctx.input.p1Down,
      left: ctx.input.p1Left,
      right: ctx.input.p1Right,
      dropJustPressed: ctx.input.p1DropJustPressed,
      skillJustPressed: ctx.input.p1SkillJustPressed,
    };

    const c2 = {
      up: ctx.input.p2Up,
      down: ctx.input.p2Down,
      left: ctx.input.p2Left,
      right: ctx.input.p2Right,
      dropJustPressed: ctx.input.p2DropJustPressed,
      skillJustPressed: ctx.input.p2SkillJustPressed,
    };

    this.p1.update(dt, ctx, c1, true);
    this.p2.update(dt, ctx, c2, true);

    if (
      this.p1.isFinished() &&
      this.p1.isReportSettled() &&
      this.p2.isFinished() &&
      this.p2.isReportSettled()
    ) {
      this.bothReportHoldTimer += dt;
      if (this.bothReportHoldTimer >= this.reportHoldDuration) {
        this.inSettlement = true;
        ctx.audio.playSfx(ctx.assets, 'sfx_win');
      }
    }
  }

  render(g, ctx) {
    if (this.inSettlement) {
      this.renderSettlementScreen(g, ctx);
      return;
    }

    // Top Half (Santa, full 1280x360, y = 0..360)
    this.renderViewportHalf(g, ctx, this.p1, 0.0);
    if (!this.p1.isFinished()) this.drawTopHudBar(g, ctx, this.p1, true, 0.0);

    // Bottom Half (Mrs. Claus, full 1280x360, y = 360..720)
    this.renderViewportHalf(g, ctx, this.p2, 360.0);
    if (!this.p2.isFinished()) this.drawTopHudBar(g, ctx, this.p2, false, 360.0);

    // Crisp golden split divider
    drawLine(g, 0, 360, 1280, 360, rgb(255, 224, 72), 4.0);

    // Mid-race safe Return to Base button (bottom-left)
    const hRaceBack = this.raceBackBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(
      g,
      this.raceBackBtn,
      'Base',
      18,
      rgb(212, 54, 58),
      rgb(148, 28, 32),
      rgb(255, 255, 255),
      hRaceBack,
      false,
      12
    );

    // Subtle countdown pill when both reports are settled
    if (
      this.p1.isFinished() &&
      this.p1.isReportSettled() &&
      this.p2.isFinished() &&
      this.p2.isReportSettled()
    ) {
      const rem = Math.max(1, Math.ceil(this.reportHoldDuration - this.bothReportHoldTimer));
      const msg = `Both finished! Results in (${rem}s)`;
      fillRoundRect(g, 455, 338, 370, 44, 16, rgb(22, 34, 58));
      strokeRoundRect(g, 455, 338, 370, 44, 16, rgb(255, 224, 72), 3.0);
      drawText(g, msg, 640, 348, 20, rgb(255, 236, 110), 'center');
    }
  }

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      this.mouseX = ev.x;
      this.mouseY = ev.y;

      if (
        (this.inSettlement && this.backBtn.contains(this.mouseX, this.mouseY)) ||
        (!this.inSettlement && this.raceBackBtn.contains(this.mouseX, this.mouseY))
      ) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.twoPlayerFlow.stage = 'None';
        ctx.requestSceneChange('BasePlaceholder');
        return;
      }
    } else if (ev.type === 'keydown' && ev.code === 'Escape') {
      ctx.audio.playSfx(ctx.assets, 'sfx_click');
      ctx.twoPlayerFlow.stage = 'None';
      ctx.requestSceneChange('BasePlaceholder');
    }
  }
}
