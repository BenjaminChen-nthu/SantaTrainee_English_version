// TwoPlayerControlsScene.js - 1:1 port of src/scenes/TwoPlayerControlsScene.hpp
// Side-by-side P1 (Santa, Top half) & P2 (Mrs. Claus, Bottom half) control guide
// before entering the 2-Player split-screen race.

import {
  RectF,
  rgb,
  rgba,
  rgbaf,
  drawText,
  drawOutlinedText,
  drawFlatButton,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  fillTriangle,
} from '../core/UiHelpers.js';

export class TwoPlayerControlsScene {
  constructor() {
    this.animTime = 0.0;
    this.mouseX = 0.0;
    this.mouseY = 0.0;

    this.backBtn = new RectF(34, 634, 176, 56);
    this.confirmBtn = new RectF(515, 628, 250, 64);
  }

  onEnter() {
    this.animTime = 0.0;
  }

  onExit() {}

  update(dt) {
    this.animTime += dt;
  }

  drawKeycap(g, x, y, w, h, label, fontSize, topCol, sideCol, textCol) {
    // 3D beveled keycap base
    fillRoundRect(g, x, y + 5, w, h, 10, sideCol);
    fillRoundRect(g, x, y, w, h, 10, topCol);
    strokeRoundRect(g, x, y, w, h, 10, rgba(255, 255, 255, 190), 2.0);
    if (label && fontSize > 0) {
      drawText(g, label, x + w * 0.5, y + (h - fontSize) * 0.5 - 1, fontSize, textCol, 'center');
    }
  }

  drawArrowKeycap(g, x, y, w, h, dir, topCol, sideCol, arrowCol) {
    this.drawKeycap(g, x, y, w, h, '', 0, topCol, sideCol, arrowCol);
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const s = 9.5;
    if (dir === 0) {
      // Up
      fillTriangle(g, cx, cy - s, cx - s, cy + s * 0.7, cx + s, cy + s * 0.7, arrowCol);
    } else if (dir === 1) {
      // Down
      fillTriangle(g, cx, cy + s, cx - s, cy - s * 0.7, cx + s, cy - s * 0.7, arrowCol);
    } else if (dir === 2) {
      // Left
      fillTriangle(g, cx - s, cy, cx + s * 0.7, cy - s, cx + s * 0.7, cy + s, arrowCol);
    } else {
      // Right
      fillTriangle(g, cx + s, cy, cx - s * 0.7, cy - s, cx - s * 0.7, cy + s, arrowCol);
    }
  }

  drawMiniGiftIcon(g, cx, cy, sz) {
    const hs = sz * 0.5;
    fillRoundRect(g, cx - hs, cy - hs, sz, sz, 4, rgb(232, 56, 66));
    g.fillStyle = rgb(255, 214, 64);
    g.fillRect(cx - sz * 0.14, cy - hs, sz * 0.28, sz);
    g.fillRect(cx - hs, cy - sz * 0.14, sz, sz * 0.28);
  }

  drawMiniStarIcon(g, cx, cy, r) {
    const vx = [];
    const vy = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + i * (Math.PI / 5);
      const rad = i % 2 === 0 ? r : r * 0.45;
      vx.push(cx + Math.cos(a) * rad);
      vy.push(cy + Math.sin(a) * rad);
    }
    g.fillStyle = rgb(255, 214, 58);
    g.beginPath();
    g.moveTo(vx[0], vy[0]);
    for (let i = 1; i < 10; i++) g.lineTo(vx[i], vy[i]);
    g.closePath();
    g.fill();
  }

  drawPlayerCard(g, ctx, x, y, w, h, isSanta) {
    const accent = isSanta ? rgb(228, 68, 66) : rgb(44, 152, 224);
    const headerBg = isSanta ? rgb(186, 44, 48) : rgb(32, 118, 188);
    const keyTop = rgb(248, 251, 255);
    const keySide = rgb(164, 184, 210);
    const keyText = rgb(28, 42, 72);

    // Card drop shadow & body
    fillRoundRect(g, x + 4, y + 6, w, h, 22, rgba(6, 12, 28, 130));
    fillRoundRect(g, x, y, w, h, 22, rgba(24, 42, 78, 238));
    strokeRoundRect(g, x, y, w, h, 22, accent, 4.0);

    // Header pill
    fillRoundRect(g, x + 18, y + 16, w - 36, 54, 14, headerBg);
    drawOutlinedText(
      g,
      26,
      rgb(255, 255, 255),
      rgb(16, 24, 44),
      x + w * 0.5,
      y + 28,
      'center',
      2,
      isSanta ? 'P1 Santa (Top)' : 'P2 Mrs. Claus (Bottom)'
    );

    // Character & Sleigh visual showcase strip
    const stripY = y + 84;
    fillRoundRect(g, x + 24, stripY, w - 48, 92, 14, rgba(14, 26, 52, 195));
    const bob = Math.sin(this.animTime * 3.5 + (isSanta ? 0.0 : 1.5)) * 4.0;
    const ch = ctx.assets.getBitmap(isSanta ? 'santa_happy' : 'mrs_happy');
    if (ch) {
      const sc = 78.0 / Math.max(1, ch.height);
      g.drawImage(ch, x + 76, stripY + 8 + bob * 0.4, ch.width * sc, ch.height * sc);
    }
    const sl = ctx.assets.getBitmap(isSanta ? 'play_sleigh_santa' : 'play_sleigh_mrs');
    if (sl) {
      const sc = 152.0 / Math.max(1, sl.width);
      g.drawImage(sl, x + w - 216, stripY + 18 + bob, sl.width * sc, sl.height * sc);
    }

    // Row 1: Movement Keys
    const r1Y = y + 196;
    fillRoundRect(g, x + 24, r1Y, w - 48, 114, 14, rgba(32, 54, 96, 200));
    drawText(g, 'Move', x + 44, r1Y + 26, 22, rgb(255, 236, 136), 'left');
    drawText(
      g,
      isSanta ? 'W / A / S / D' : 'Arrow Keys',
      x + 44,
      r1Y + 60,
      16,
      rgb(198, 218, 244),
      'left'
    );

    const kx = x + w - 220;
    const ky = r1Y + 10;
    const ks = 44;
    const kg = 8;
    if (isSanta) {
      this.drawKeycap(g, kx + ks + kg, ky, ks, ks, 'W', 21, keyTop, keySide, keyText);
      this.drawKeycap(g, kx, ky + ks + kg, ks, ks, 'A', 21, keyTop, keySide, keyText);
      this.drawKeycap(g, kx + ks + kg, ky + ks + kg, ks, ks, 'S', 21, keyTop, keySide, keyText);
      this.drawKeycap(g, kx + (ks + kg) * 2, ky + ks + kg, ks, ks, 'D', 21, keyTop, keySide, keyText);
    } else {
      this.drawArrowKeycap(g, kx + ks + kg, ky, ks, ks, 0, keyTop, keySide, keyText);
      this.drawArrowKeycap(g, kx, ky + ks + kg, ks, ks, 2, keyTop, keySide, keyText);
      this.drawArrowKeycap(g, kx + ks + kg, ky + ks + kg, ks, ks, 1, keyTop, keySide, keyText);
      this.drawArrowKeycap(g, kx + (ks + kg) * 2, ky + ks + kg, ks, ks, 3, keyTop, keySide, keyText);
    }

    // Row 2: Drop Gift
    const r2Y = r1Y + 126;
    fillRoundRect(g, x + 24, r2Y, w - 48, 66, 14, rgba(32, 54, 96, 200));
    this.drawMiniGiftIcon(g, x + 56, r2Y + 33, 26);
    drawText(g, 'Drop Gift', x + 82, r2Y + 19, 22, rgb(255, 255, 255), 'left');
    if (isSanta) {
      this.drawKeycap(
        g,
        x + w - 236,
        r2Y + 10,
        190,
        44,
        'SPACE',
        21,
        rgb(255, 238, 178),
        rgb(206, 158, 56),
        rgb(76, 44, 12)
      );
    } else {
      this.drawKeycap(
        g,
        x + w - 216,
        r2Y + 10,
        170,
        44,
        'ENTER',
        21,
        rgb(255, 238, 178),
        rgb(206, 158, 56),
        rgb(76, 44, 12)
      );
    }

    // Row 3: Active Skill
    const r3Y = r2Y + 78;
    fillRoundRect(g, x + 24, r3Y, w - 48, 66, 14, rgba(32, 54, 96, 200));
    this.drawMiniStarIcon(g, x + 56, r3Y + 33, 14);
    drawText(g, 'Use Skill', x + 82, r3Y + 19, 22, rgb(255, 255, 255), 'left');
    this.drawKeycap(
      g,
      x + w - 166,
      r3Y + 10,
      120,
      44,
      isSanta ? 'E' : '/',
      21,
      rgb(186, 238, 255),
      rgb(84, 168, 208),
      rgb(16, 48, 76)
    );
  }

  render(g, ctx) {
    const sw = ctx.config.screenWidth();
    const sh = ctx.config.screenHeight();

    // Festive starry bridge backdrop
    g.fillStyle = rgb(16, 30, 62);
    g.fillRect(0, 0, sw, sh);
    g.fillStyle = rgb(22, 42, 82);
    g.fillRect(0, sh * 0.52, sw, sh * 0.48);

    // Twinkling stars
    for (let i = 0; i < 36; i++) {
      const sx = (i * 197.3 + 43.0) % sw;
      const sy = (i * 91.7 + 21.0) % (sh * 0.55);
      const tw = 0.45 + 0.55 * Math.sin(this.animTime * 2.8 + i * 0.9);
      fillCircle(g, sx, sy, 2.0 + (i % 3) * 0.7, rgbaf(1.0, 0.96, 0.78, tw * 0.75));
    }

    // Top Title
    drawOutlinedText(
      g,
      36,
      rgb(255, 234, 108),
      rgb(12, 22, 44),
      sw * 0.5,
      22,
      'center',
      3,
      '2P Race — Controls'
    );
    drawText(
      g,
      'Check your controls, then click "OK" to start the race!',
      sw * 0.5,
      68,
      19,
      rgb(212, 232, 255),
      'center'
    );

    // Side-by-side P1 & P2 control cards
    this.drawPlayerCard(g, ctx, 56, 106, 556, 488, true);
    this.drawPlayerCard(g, ctx, 668, 106, 556, 488, false);

    // ONLY two buttons: Base (bottom-left) & OK (bottom-center)
    const hBack = this.backBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(
      g,
      this.backBtn,
      'Base',
      24,
      rgb(216, 54, 58),
      rgb(156, 30, 34),
      rgb(255, 255, 255),
      hBack,
      false,
      16
    );

    const hConf = this.confirmBtn.contains(this.mouseX, this.mouseY);
    drawFlatButton(
      g,
      this.confirmBtn,
      'OK',
      28,
      rgb(46, 174, 98),
      rgb(26, 126, 68),
      rgb(255, 255, 255),
      hConf,
      false,
      18
    );
  }

  handleEvent(ev, ctx) {
    if (ev.type === 'mousemove') {
      this.mouseX = ev.x;
      this.mouseY = ev.y;
    } else if (ev.type === 'mousedown' && ev.button === 1) {
      this.mouseX = ev.x;
      this.mouseY = ev.y;

      if (this.backBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.twoPlayerFlow.stage = 'None';
        ctx.requestSceneChange('BasePlaceholder');
        return;
      }
      if (this.confirmBtn.contains(this.mouseX, this.mouseY)) {
        ctx.audio.playSfx(ctx.assets, 'sfx_click');
        ctx.twoPlayerFlow.stage = 'InRace';
        ctx.requestSceneChange('TwoPlayerRace');
        return;
      }
    }
  }
}
