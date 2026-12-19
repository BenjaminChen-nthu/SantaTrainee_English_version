// GameplayRenderers.js - 1:1 port of GameplayScene.hpp drawing helpers (lines 1480-2498)
// Houses & chimneys, all 6 levels' hazards & skins, buffs, gifts, updrafts, hearts, stars, musical notes.

import {
  clamp,
  rgb,
  rgba,
  rgbaf,
  drawText,
  fillRoundRect,
  strokeRoundRect,
  fillCircle,
  strokeCircle,
  fillEllipse,
  fillTriangle,
  drawLine,
} from '../core/UiHelpers.js';
import { HazardKind } from './HazardFlags.js';

function strokeEllipse(g, cx, cy, rx, ry, color, lineWidth = 2) {
  if (rx <= 0 || ry <= 0) return;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

function strokeArc(g, cx, cy, r, startRad, deltaRad, color, lineWidth = 2) {
  if (r <= 0) return;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.arc(cx, cy, r, startRad, startRad + deltaRad, deltaRad < 0);
  g.stroke();
  g.restore();
}

function strokeTriangle(g, x1, y1, x2, y2, x3, y3, color, lineWidth = 2) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  g.stroke();
  g.restore();
}

function fillRect2(g, x1, y1, x2, y2, color) {
  g.fillStyle = color;
  g.fillRect(x1, y1, x2 - x1, y2 - y1);
}

function strokeRect2(g, x1, y1, x2, y2, color, lineWidth = 2) {
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.strokeRect(x1, y1, x2 - x1, y2 - y1);
}

export function drawHeart(g, cx, cy, size, col, filled) {
  const r = size * 0.28;
  const useCol = filled ? col : rgba(40, 52, 72, 165);
  fillCircle(g, cx - r * 0.92, cy - r * 0.35, r, useCol);
  fillCircle(g, cx + r * 0.92, cy - r * 0.35, r, useCol);
  fillTriangle(g, cx - r * 1.88, cy - r * 0.08, cx + r * 1.88, cy - r * 0.08, cx, cy + r * 2.15, useCol);
}

export function drawFourPointStar(g, cx, cy, r, col) {
  const inner = r * 0.28;
  fillTriangle(g, cx, cy - r, cx - inner, cy, cx + inner, cy, col);
  fillTriangle(g, cx, cy + r, cx - inner, cy, cx + inner, cy, col);
  fillTriangle(g, cx - r, cy, cx, cy - inner, cx, cy + inner, col);
  fillTriangle(g, cx + r, cy, cx, cy - inner, cx, cy + inner, col);
}

export function drawFivePointStar(g, cx, cy, outerR, innerR, col) {
  g.save();
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = -1.5707963 + i * 0.6283185;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.restore();
}

export function drawGiftBoxVector(g, cx, cy, sz, colorIdx, rot) {
  const bodies = [rgb(235, 58, 66), rgb(48, 168, 232), rgb(52, 184, 108), rgb(168, 92, 230)];
  const ribbons = [rgb(255, 214, 64), rgb(255, 232, 92), rgb(245, 76, 82), rgb(255, 224, 96)];
  const idx = ((colorIdx | 0) % 4 + 4) % 4;
  const body = bodies[idx];
  const rib = ribbons[idx];

  g.save();
  g.translate(cx, cy);
  g.rotate(rot);

  const hs = sz * 0.5;
  fillRoundRect(g, -hs, -hs, sz, sz, 4.0, body);
  fillRect2(g, -sz * 0.14, -hs, sz * 0.14, hs, rib);
  fillRect2(g, -hs, -sz * 0.14, hs, sz * 0.14, rib);
  fillEllipse(g, -sz * 0.18, -hs - 2.0, sz * 0.18, sz * 0.11, rib);
  fillEllipse(g, sz * 0.18, -hs - 2.0, sz * 0.18, sz * 0.11, rib);

  g.restore();
}

export function drawUpdraft(g, u, screenH, theme, sceneTime) {
  const cx = u.x + u.w * 0.5;
  const topY = 128.0;
  const botY = screenH - 18.0;
  const totalH = botY - topY;

  if (theme === 'alps') {
    const slices = 22;
    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const y0 = botY - t0 * totalH;
      const y1 = botY - t1 * totalH;
      const halfW0 = u.w * (0.11 + 0.42 * Math.pow(t0, 1.35));
      const halfW1 = u.w * (0.11 + 0.42 * Math.pow(t1, 1.35));
      const sway0 = Math.sin(sceneTime * 4.2 + u.phase + t0 * 5.2) * (8.0 + 10.0 * t0);
      const sway1 = Math.sin(sceneTime * 4.2 + u.phase + t1 * 5.2) * (8.0 + 10.0 * t1);
      const alpha = 0.44 + 0.20 * Math.sin(t0 * 3.1415926);

      // Crisp frosted-white tornado mist so it stands out sharply from blue Alps sky
      fillTriangle(g, cx + sway0 - halfW0, y0, cx + sway0 + halfW0, y0, cx + sway1 + halfW1, y1, rgbaf(0.95, 0.99, 1.0, alpha));
      fillTriangle(g, cx + sway0 - halfW0, y0, cx + sway1 + halfW1, y1, cx + sway1 - halfW1, y1, rgbaf(1.0, 1.0, 1.0, alpha * 0.90));
    }
    // Bold pure-white swirling airflow rings
    for (let r = 0; r < 11; r++) {
      const prog = (sceneTime * 0.62 + u.phase * 0.15 + r / 11.0) % 1.0;
      const ry = botY - prog * totalH;
      const rx = u.w * (0.13 + 0.44 * Math.pow(prog, 1.35));
      const sway = Math.sin(sceneTime * 4.2 + u.phase + prog * 5.2) * (8.0 + 10.0 * prog);
      const fade = Math.sin(prog * 3.1415926);
      strokeEllipse(g, cx + sway, ry, rx, Math.max(5.5, rx * 0.25), rgbaf(1.0, 1.0, 1.0, Math.min(1.0, 0.98 * fade)), 4.2);
    }
    // Upward spiraling pure-white wind ribbon streaks
    for (let s = 0; s < 4; s++) {
      g.save();
      g.beginPath();
      for (let k = 0; k <= 18; k++) {
        const t = k / 18;
        const ry = botY - t * totalH;
        const rx = u.w * (0.12 + 0.40 * Math.pow(t, 1.35));
        const sway = Math.sin(sceneTime * 4.2 + u.phase + t * 5.2) * (8.0 + 10.0 * t);
        const ang = sceneTime * 5.4 + s * 1.57 + t * 7.2;
        const px = cx + sway + Math.cos(ang) * rx;
        if (k === 0) g.moveTo(px, ry);
        else g.lineTo(px, ry);
      }
      g.strokeStyle = rgba(255, 255, 255, 220);
      g.lineWidth = 3.2;
      g.lineCap = 'round';
      g.stroke();
      g.restore();
    }
    const topSway = Math.sin(sceneTime * 4.2 + u.phase + 5.2) * 18.0;
    strokeEllipse(g, cx + topSway, topY + 8.0, u.w * 0.54, 16.0, rgba(255, 255, 255, 252), 4.6);
    strokeEllipse(g, cx + topSway, topY + 14.0, u.w * 0.42, 11.0, rgba(235, 248, 255, 240), 3.4);
    for (let p = 0; p < 12; p++) {
      const prog = (sceneTime * 0.72 + p * 0.13 + u.phase * 0.2) % 1.0;
      const py = botY - prog * totalH;
      const rad = u.w * (0.14 + 0.4 * Math.pow(prog, 1.35));
      const ang = sceneTime * 6.5 + p * 1.4;
      const px = cx + Math.cos(ang) * rad;
      fillCircle(g, px, py, 3.6, rgbaf(1.0, 1.0, 1.0, 0.95 * Math.sin(prog * 3.14159)));
    }
    return;
  }

  fillRect2(g, u.x, 96.0, u.x + u.w, screenH, rgba(140, 240, 255, 36));
  drawLine(g, u.x, 96.0, u.x, screenH, rgba(180, 250, 255, 70), 2.0);
  drawLine(g, u.x + u.w, 96.0, u.x + u.w, screenH, rgba(180, 250, 255, 70), 2.0);
}

export function drawHouseAndChimneys(g, h, screenH, theme) {
  const x = h.x;
  const y = h.y;
  const w = h.w;
  const height = screenH - y + 10.0;
  const variant = h.styleIdx & 1;

  for (const c of h.chimneys) {
    const cx = x + c.offsetX;
    const cy = y - h.roofH * 0.65 - c.h + 12.0;
    let mainCol, rimCol, stripeCol;
    if (c.scored) {
      mainCol = rgb(122, 84, 62);
      rimCol = rgb(96, 64, 46);
      stripeCol = rgb(142, 102, 78);
    } else if (c.color === 'Yellow') {
      mainCol = rgb(248, 198, 42);
      rimCol = rgb(218, 158, 18);
      stripeCol = rgb(255, 224, 96);
    } else if (c.color === 'Blue') {
      mainCol = rgb(48, 154, 232);
      rimCol = rgb(28, 118, 192);
      stripeCol = rgb(96, 188, 248);
    } else {
      mainCol = rgb(232, 66, 68);
      rimCol = rgb(186, 38, 42);
      stripeCol = rgb(248, 108, 104);
    }
    fillRect2(g, cx, cy + 10.0, cx + c.w, y + 8.0, mainCol);
    for (let by = cy + 20.0; by < y - 6.0; by += 14.0) {
      fillRect2(g, cx + 3.0, by, cx + c.w - 3.0, by + 3.0, stripeCol);
    }
    fillRoundRect(g, cx - 5.0, cy, c.w + 10.0, 12.0, 3.0, rimCol);
    fillRect2(g, cx + 4.0, cy + 2.0, cx + c.w - 4.0, cy + 6.0, rgb(32, 26, 34));
  }

  if (theme === 'tokyo' || theme === 'newyork') {
    let wallCol, roofBodyCol, trimCol, winLitCol;
    if (theme === 'tokyo') {
      if (variant === 0) {
        wallCol = rgb(66, 48, 118);
        roofBodyCol = rgb(38, 26, 78);
        trimCol = rgb(255, 86, 162);
        winLitCol = rgb(255, 224, 118);
      } else {
        wallCol = rgb(36, 86, 118);
        roofBodyCol = rgb(22, 54, 78);
        trimCol = rgb(62, 242, 232);
        winLitCol = rgb(255, 242, 168);
      }
    } else {
      if (variant === 0) {
        wallCol = rgb(156, 74, 62);
        roofBodyCol = rgb(92, 42, 38);
        trimCol = rgb(255, 212, 72);
        winLitCol = rgb(255, 236, 146);
      } else {
        wallCol = rgb(92, 108, 138);
        roofBodyCol = rgb(56, 68, 96);
        trimCol = rgb(112, 232, 255);
        winLitCol = rgb(255, 226, 108);
      }
    }

    fillRect2(g, x, y, x + w, y + height, wallCol);
    strokeRect2(g, x, y, x + w, y + height, rgba(255, 255, 255, 55), 2.0);
    fillRect2(g, x - 6.0, y - h.roofH, x + w + 6.0, y + 4.0, roofBodyCol);
    fillRect2(g, x - 6.0, y - h.roofH, x + w + 6.0, y - h.roofH + 6.0, trimCol);
    if (variant === 0) {
      fillRoundRect(g, x + 16.0, y - h.roofH * 0.65, w - 32.0, h.roofH * 0.4, 4.0, trimCol);
    } else {
      for (let sx = x + 14.0; sx < x + w - 10.0; sx += 26.0) {
        drawLine(g, sx, y - h.roofH + 8.0, sx, y, rgba(255, 255, 255, 85), 2.0);
      }
    }

    const cols = w > 220.0 ? 4 : 3;
    const gapX = (w - 28.0) / cols;
    for (let row = 0; row < 5; row++) {
      const wy = y + 20.0 + row * 40.0;
      if (wy + 24.0 > screenH) break;
      for (let col = 0; col < cols; col++) {
        const wx = x + 16.0 + col * gapX;
        const lit = (row * 7 + col * 3 + variant) % 3 !== 0;
        const wc = lit ? winLitCol : rgb(30, 38, 66);
        fillRoundRect(g, wx, wy, 22.0, 22.0, 2.0, wc);
      }
    }
  } else {
    let wallCol, roofCol, trimCol;
    if (theme === 'northpole') {
      if (variant === 0) {
        wallCol = rgb(246, 224, 192);
        roofCol = rgb(224, 64, 68);
        trimCol = rgb(176, 98, 56);
      } else {
        wallCol = rgb(214, 242, 232);
        roofCol = rgb(52, 132, 218);
        trimCol = rgb(38, 92, 152);
      }
    } else if (theme === 'taipei') {
      if (variant === 0) {
        wallCol = rgb(236, 186, 146);
        roofCol = rgb(206, 62, 52);
        trimCol = rgb(158, 54, 42);
      } else {
        wallCol = rgb(232, 238, 224);
        roofCol = rgb(42, 152, 134);
        trimCol = rgb(28, 108, 96);
      }
    } else if (theme === 'alps') {
      if (variant === 0) {
        wallCol = rgb(198, 136, 86);
        roofCol = rgb(126, 74, 46);
        trimCol = rgb(92, 52, 30);
      } else {
        wallCol = rgb(232, 218, 196);
        roofCol = rgb(64, 108, 118);
        trimCol = rgb(112, 76, 52);
      }
    } else {
      // London
      if (variant === 0) {
        wallCol = rgb(192, 108, 92);
        roofCol = rgb(76, 82, 106);
        trimCol = rgb(238, 232, 218);
      } else {
        wallCol = rgb(236, 224, 196);
        roofCol = rgb(118, 62, 78);
        trimCol = rgb(86, 62, 48);
      }
    }

    fillRect2(g, x, y, x + w, y + height, wallCol);
    if (theme === 'alps' && variant === 0) {
      for (let ly = y + 14.0; ly < screenH; ly += 14.0) {
        drawLine(g, x, ly, x + w, ly, trimCol, 1.8);
      }
    } else if (theme === 'london' && variant === 1) {
      for (let bx = x + 36.0; bx < x + w - 20.0; bx += 44.0) {
        drawLine(g, bx, y, bx, y + height, trimCol, 3.0);
      }
      drawLine(g, x, y + 12.0, x + w, y + 12.0, trimCol, 3.0);
    } else if (theme === 'taipei' && variant === 0) {
      for (let lx = x + 30.0; lx < x + w - 20.0; lx += 52.0) {
        fillCircle(g, lx, y + 14.0, 6.0, rgb(255, 76, 56));
        fillCircle(g, lx, y + 14.0, 2.5, rgb(255, 224, 96));
      }
    }

    fillTriangle(g, x - 14.0, y + 4.0, x + w + 14.0, y + 4.0, x + w * 0.5, y - h.roofH, roofCol);
    if (theme === 'alps' || theme === 'northpole') {
      drawLine(g, x - 14.0, y + 4.0, x + w * 0.5, y - h.roofH, rgb(248, 252, 255), 7.0, 'round');
      drawLine(g, x + w + 14.0, y + 4.0, x + w * 0.5, y - h.roofH, rgb(248, 252, 255), 7.0, 'round');
    } else {
      drawLine(g, x - 14.0, y + 4.0, x + w * 0.5, y - h.roofH, trimCol, 3.0);
      drawLine(g, x + w + 14.0, y + 4.0, x + w * 0.5, y - h.roofH, trimCol, 3.0);
    }
    for (let sx = x - 8.0; sx <= x + w + 8.0; sx += 20.0) {
      fillCircle(g, sx, y + 4.0, 8.5, rgb(252, 254, 255));
    }
    const cols = w > 220.0 ? 3 : 2;
    const gapX = w / (cols + 1);
    for (let row = 0; row < 2; row++) {
      const wy = y + 26.0 + row * 56.0;
      if (wy + 34.0 > screenH) break;
      for (let col = 0; col < cols; col++) {
        const wx = x + gapX * (col + 1) - 16.0;
        fillRoundRect(g, wx - 2.0, wy - 2.0, 36.0, 38.0, 4.0, trimCol);
        fillRoundRect(g, wx, wy, 32.0, 34.0, 3.0, rgb(255, 224, 112));
        drawLine(g, wx + 16.0, wy, wx + 16.0, wy + 34.0, trimCol, 2.5);
        drawLine(g, wx, wy + 17.0, wx + 32.0, wy + 17.0, trimCol, 2.5);
      }
    }
  }
}

export function drawAngerMark(g, cx, cy, r) {
  const red = rgb(245, 36, 36);
  const wht = rgb(255, 255, 255);
  const d = r * 0.34;
  const arm = r * 0.68;
  const dirs = [
    [0.0, -1.0],
    [0.0, 1.0],
    [-1.0, 0.0],
    [1.0, 0.0],
  ];
  for (let i = 0; i < 4; i++) {
    const dx = dirs[i][0];
    const dy = dirs[i][1];
    const px = -dy;
    const py = dx;
    const vx = cx + dx * d;
    const vy = cy + dy * d;
    const ax = vx + (dx + px) * arm;
    const ay = vy + (dy + py) * arm;
    const bx = vx + (dx - px) * arm;
    const by = vy + (dy - py) * arm;
    drawLine(g, ax, ay, vx, vy, wht, 4.6, 'round');
    drawLine(g, bx, by, vx, vy, wht, 4.6, 'round');
    drawLine(g, ax, ay, vx, vy, red, 2.8, 'round');
    drawLine(g, bx, by, vx, vy, red, 2.8, 'round');
  }
}

export function drawHazard(g, hz, ctx, theme, sceneTime, viewW) {
  const variant = hz.variant & 1;
  const cx = hz.x + hz.w * 0.5;
  const cy = hz.y + hz.h * 0.5;

  if (hz.kind === HazardKind.PineTree) {
    const bmp = ctx.assets.getBitmap('obs_pine_tree');
    if (bmp) {
      g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
    }
    if (variant === 1) {
      drawFivePointStar(g, cx, hz.y + 10.0, 11.0, 5.0, rgb(255, 224, 62));
      fillCircle(g, cx - 12.0, hz.y + hz.h * 0.45, 4.5, rgb(255, 68, 76));
      fillCircle(g, cx + 10.0, hz.y + hz.h * 0.58, 4.5, rgb(255, 214, 58));
      fillCircle(g, cx - 6.0, hz.y + hz.h * 0.72, 4.5, rgb(76, 216, 255));
    }
  } else if (hz.kind === HazardKind.SnowBird) {
    const forceCrow = theme === 'taipei';
    const isCrow = forceCrow || variant === 0;
    const key = isCrow ? (forceCrow ? 'obs_crow' : 'obs_snow_bird') : 'obs_snow_eagle';
    const bmp = ctx.assets.getBitmap(key) || ctx.assets.getBitmap('obs_crow');
    if (bmp) {
      g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
    }
    if (isCrow) {
      drawAngerMark(g, hz.x + hz.w * 0.16, hz.y + hz.h * 0.18, 9.5);
    }
  } else if (hz.kind === HazardKind.DivingCrow) {
    const showAim = !hz.diving && (!hz.brakeMode || hz.braked);
    if (showAim) {
      const flash = 0.5 + 0.5 * Math.sin(sceneTime * 20.0);
      const dx = hz.targetX - cx;
      const dy = hz.targetY - cy;
      const dist = Math.max(1.0, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;
      const lineLen = Math.min(dist + 220.0, viewW * 0.9);
      for (let d = 24.0; d < lineLen; d += 28.0) {
        const d2 = Math.min(d + 15.0, lineLen);
        drawLine(g, cx + ux * d, cy + uy * d, cx + ux * d2, cy + uy * d2, rgbaf(1.0, 0.24, 0.26, 0.58 + 0.42 * flash), 3.2);
      }
      const bx = cx;
      const by = hz.y - 18.0;
      fillCircle(g, bx, by, 16.0, rgbaf(0.95, 0.18, 0.22, 0.9));
      strokeCircle(g, bx, by, 16.0, rgb(255, 246, 196), 2.5);
      drawText(g, '!', bx, by - 12.0, 22, rgb(255, 255, 255), 'center');
    }
    if (theme === 'newyork') {
      const bmp = ctx.assets.getBitmap('obs_orange_drone');
      if (bmp) g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
    } else {
      const isCrow = theme === 'taipei' || variant === 0;
      const bmp = ctx.assets.getBitmap(isCrow ? 'obs_crow' : 'obs_snow_eagle') || ctx.assets.getBitmap('obs_crow');
      if (bmp) g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
      if (isCrow) {
        drawAngerMark(g, hz.x + hz.w * 0.16, hz.y + hz.h * 0.18, 9.5);
      }
    }
  } else if (hz.kind === HazardKind.SkyLantern) {
    if (variant === 1) {
      drawLine(g, cx, hz.y + hz.h - 2.0, cx, hz.y + hz.h + 13.0, rgb(255, 214, 62), 3.0);
      fillCircle(g, cx, hz.y + hz.h + 13.0, 3.0, rgb(236, 62, 62));
    }
    const bmp = ctx.assets.getBitmap('obs_sky_lantern');
    if (bmp) {
      g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
    } else {
      fillRoundRect(g, hz.x, hz.y, hz.w, hz.h, 12.0, rgb(255, 138, 42));
    }
  } else if (hz.kind === HazardKind.FogCrow) {
    const bmp = ctx.assets.getBitmap('obs_fog_crow');
    if (bmp) g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
  } else if (hz.kind === HazardKind.IcicleCliff) {
    const topCol = variant === 0 ? rgb(132, 198, 232) : rgb(232, 246, 255);
    const spkL = variant === 0 ? rgb(176, 232, 250) : rgb(122, 206, 246);
    const spkR = variant === 0 ? rgb(232, 250, 255) : rgb(208, 242, 255);
    fillRoundRect(g, hz.x, hz.y, hz.w, 34.0, 10.0, topCol);
    const spikes = 4;
    const sw = hz.w / spikes;
    for (let i = 0; i < spikes; i++) {
      const sx = hz.x + i * sw;
      const spikeH = i === 1 || i === 2 ? hz.h - 26.0 : hz.h * 0.65 - 26.0;
      fillTriangle(g, sx + 2.0, hz.y + 26.0, sx + sw - 2.0, hz.y + 26.0, sx + sw * 0.5, hz.y + 26.0 + spikeH, spkL);
      fillTriangle(g, sx + sw * 0.5, hz.y + 26.0, sx + sw - 2.0, hz.y + 26.0, sx + sw * 0.5, hz.y + 26.0 + spikeH, spkR);
    }
  } else if (hz.kind === HazardKind.Snowball) {
    const r = hz.w * 0.5;
    if (variant === 0) {
      fillCircle(g, cx, cy, r, rgb(244, 250, 255));
      fillCircle(g, cx - r * 0.25, cy - r * 0.22, r * 0.45, rgb(255, 255, 255));
      strokeCircle(g, cx, cy, r, rgb(66, 118, 168), 3.5);
    } else {
      fillCircle(g, cx, cy, r, rgb(162, 224, 252));
      fillTriangle(g, cx - r * 0.6, cy - r * 0.2, cx + r * 0.2, cy - r * 0.7, cx + r * 0.5, cy + r * 0.3, rgb(232, 248, 255));
      strokeCircle(g, cx, cy, r, rgb(44, 96, 148), 3.5);
    }
  } else if (hz.kind === HazardKind.BlimpWarning) {
    const W = viewW;
    const flash = 0.45 + 0.55 * Math.sin(sceneTime * 18.0);
    for (let dx = 40.0; dx < W - 80.0; dx += 36.0) {
      drawLine(g, dx, cy, dx + 20.0, cy, rgbaf(1.0, 0.24, 0.24, flash), 3.5);
    }
    const bx = W - 52.0;
    fillCircle(g, bx, cy, 24.0, rgbaf(0.95, 0.22, 0.24, 0.85 + 0.15 * flash));
    strokeCircle(g, bx, cy, 24.0, rgb(255, 255, 255), 3.0);
    drawText(g, '!', bx, cy - 16.0, 28, rgb(255, 255, 255), 'center');
  } else if (hz.kind === HazardKind.BlimpActive) {
    const bmp = ctx.assets.getBitmap(variant === 0 ? 'obs_blimp' : 'obs_red_helicopter') || ctx.assets.getBitmap('obs_blimp');
    if (bmp) g.drawImage(bmp, hz.x, hz.y, hz.w, hz.h);
  } else if (hz.kind === HazardKind.TelescopeBeam) {
    if (theme === 'tokyo' && variant === 1) {
      g.save();
      g.translate(hz.x, hz.y + 12.0);
      g.rotate(hz.beamAngleRad + 1.5707963);

      const signW = 54.0;
      const signH = hz.beamLen - 16.0;
      drawLine(g, -14.0, 8.0, -14.0, -10.0, rgb(132, 144, 168), 3.5);
      drawLine(g, 14.0, 8.0, 14.0, -10.0, rgb(132, 144, 168), 3.5);
      const fw = Math.max(signW, 78.0);
      const fh = Math.max(signH, 166.0);
      fillRoundRect(g, -fw * 0.5, -fh, fw, fh - 8.0, 10.0, rgb(12, 10, 32));
      const borderCol = hz.subVariant === 0 ? rgb(255, 44, 188) : rgb(44, 244, 255);
      const accentCol = hz.subVariant === 0 ? rgb(44, 244, 255) : rgb(255, 224, 52);
      strokeRoundRect(g, -fw * 0.5, -fh, fw, fh - 8.0, 10.0, borderCol, 3.6);
      strokeRoundRect(g, -fw * 0.5 + 5.0, -fh + 5.0, fw - 10.0, fh - 18.0, 7.0, accentCol, 2.0);
      const bulbPhase = Math.floor(sceneTime * 9.0 + hz.phase);
      for (let bi = 0; bi < 7; bi++) {
        const by = -fh + 18.0 + bi * ((fh - 38.0) / 6.0);
        const lit = (bi + bulbPhase) % 2 === 0;
        const bCol = lit ? rgb(255, 236, 78) : rgb(255, 66, 196);
        fillCircle(g, -fw * 0.5 + 3.0, by, lit ? 3.2 : 2.1, bCol);
        fillCircle(g, fw * 0.5 - 3.0, by, lit ? 3.2 : 2.1, bCol);
      }
      if (hz.subVariant === 0) {
        strokeArc(g, 0.0, -fh + 34.0, 22.0, 3.14159, 3.14159, rgb(255, 58, 128), 3.0);
        strokeArc(g, 0.0, -fh + 34.0, 17.5, 3.14159, 3.14159, rgb(255, 214, 52), 2.8);
        strokeArc(g, 0.0, -fh + 34.0, 13.0, 3.14159, 3.14159, rgb(56, 248, 146), 2.6);
        strokeArc(g, 0.0, -fh + 34.0, 8.5, 3.14159, 3.14159, rgb(48, 228, 255), 2.4);
        strokeRoundRect(g, -28.0, -fh + 44.0, 48.0, 26.0, 5.0, rgb(52, 236, 255), 2.4);
        strokeTriangle(g, 20.0, -fh + 41.0, 32.0, -fh + 57.0, 20.0, -fh + 73.0, rgb(255, 62, 204), 2.4);
        drawText(g, 'OPEN', -3.0, -fh + 48.0, 15, rgb(138, 252, 255), 'center');
        drawLine(g, -14.0, -fh + 82.0, -22.0, -fh + 100.0, rgb(255, 238, 56), 3.2);
        drawLine(g, -22.0, -fh + 100.0, -10.0, -fh + 100.0, rgb(255, 238, 56), 3.2);
        drawLine(g, -10.0, -fh + 100.0, -18.0, -fh + 120.0, rgb(255, 238, 56), 3.2);
        drawHeart(g, 14.0, -fh + 98.0, 18.0, rgb(255, 54, 168), false);
        drawFivePointStar(g, 16.0, -fh + 116.0, 8.0, 3.5, rgb(255, 234, 72));
        strokeRoundRect(g, -28.0, -40.0, 56.0, 22.0, 6.0, rgb(255, 76, 224), 2.4);
        drawText(g, 'START', 0.0, -38.0, 15, rgb(255, 246, 138), 'center');
      } else {
        strokeTriangle(g, -24.0, -fh + 48.0, -4.0, -fh + 48.0, -14.0, -fh + 80.0, rgb(255, 214, 78), 2.4);
        strokeCircle(g, -14.0, -fh + 42.0, 10.5, rgb(255, 62, 198), 2.6);
        strokeCircle(g, -14.0, -fh + 30.0, 7.5, rgb(168, 92, 255), 2.4);
        fillCircle(g, -14.0, -fh + 21.0, 3.2, rgb(255, 52, 86));
        drawLine(g, 6.0, -fh + 40.0, 10.0, -fh + 78.0, rgb(56, 244, 255), 2.4);
        drawLine(g, 28.0, -fh + 40.0, 24.0, -fh + 78.0, rgb(56, 244, 255), 2.4);
        drawLine(g, 4.0, -fh + 40.0, 30.0, -fh + 40.0, rgb(255, 72, 212), 2.6);
        drawLine(g, 10.0, -fh + 78.0, 24.0, -fh + 78.0, rgb(56, 244, 255), 2.4);
        drawLine(g, 20.0, -fh + 26.0, 14.0, -fh + 72.0, rgb(255, 232, 68), 2.6);
        for (let pi = 0; pi < 3; pi++) {
          fillCircle(g, 13.0 + pi * 4.0, -fh + 72.0, 2.1, rgb(255, 76, 198));
        }
        drawFivePointStar(g, -18.0, -fh + 104.0, 10.5, 4.5, rgb(255, 232, 58));
        drawHeart(g, 10.0, -fh + 102.0, 19.0, rgb(255, 58, 134), false);
        strokeCircle(g, -2.0, -fh + 114.0, 4.0, rgb(56, 252, 162), 2.2);
        strokeRoundRect(g, -28.0, -44.0, 56.0, 26.0, 6.0, rgb(52, 246, 255), 2.4);
        drawText(g, 'HELLO', 0.0, -40.0, 15, rgb(255, 92, 216), 'center');
      }
      g.restore();
    } else if (theme === 'taipei' && variant === 1) {
      const stickLen = hz.beamLen - 6.0;
      const handleLen = 40.0;
      const spreadRad = 0.165;
      const colA = hz.subVariant === 0 ? rgb(46, 224, 255) : rgb(255, 224, 54);
      const colB = hz.subVariant === 0 ? rgb(255, 68, 206) : rgb(76, 242, 92);
      const coreCol = rgb(255, 255, 255);
      for (let si = 0; si < 2; si++) {
        const ang = hz.beamAngleRad + (si === 0 ? -spreadRad : spreadRad);
        const dirX = Math.cos(ang);
        const dirY = Math.sin(ang);
        const baseX = hz.x + (si === 0 ? 7.0 : -7.0);
        const baseY = hz.y + 18.0;
        const gripEndX = baseX + dirX * handleLen;
        const gripEndY = baseY + dirY * handleLen;
        const tipX = baseX + dirX * stickLen;
        const tipY = baseY + dirY * stickLen;
        drawLine(g, baseX, baseY, gripEndX, gripEndY, rgb(38, 42, 52), 11.0);
        drawLine(g, baseX + dirX * 14.0, baseY + dirY * 14.0, baseX + dirX * 26.0, baseY + dirY * 26.0, rgb(192, 202, 218), 10.5);
        fillCircle(g, baseX + dirX * 20.0, baseY + dirY * 20.0, 2.5, si === 0 ? colA : colB);
        drawLine(g, gripEndX, gripEndY, tipX, tipY, si === 0 ? colA : colB, 12.5);
        fillCircle(g, tipX, tipY, 6.2, si === 0 ? colA : colB);
        drawLine(g, gripEndX + dirX * 4.0, gripEndY + dirY * 4.0, tipX, tipY, coreCol, 4.2);
      }
    } else if (theme === 'london' && variant === 1) {
      const poleX = hz.x - 44.0;
      const poleBotY = hz.y + 22.0;
      const poleTopY = hz.y - 178.0;
      drawLine(g, poleX, poleBotY, poleX, poleTopY, rgb(214, 174, 68), 5.0);
      fillCircle(g, poleX, poleTopY - 4.0, 6.0, rgb(255, 224, 96));
      const fx0 = poleX + 2.0;
      const fy0 = poleTopY + 4.0;
      const fw = hz.w;
      const fh = hz.h;
      const fx1 = fx0 + fw;
      const fy1 = fy0 + fh;
      const fcx = fx0 + fw * 0.5;
      const fcy = fy0 + fh * 0.5;
      fillRect2(g, fx0, fy0, fx1, fy1, rgb(1, 33, 105));
      drawLine(g, fx0 + 2.0, fy0 + 2.0, fx1 - 2.0, fy1 - 2.0, rgb(255, 255, 255), 11.0);
      drawLine(g, fx0 + 2.0, fy1 - 2.0, fx1 - 2.0, fy0 + 2.0, rgb(255, 255, 255), 11.0);
      drawLine(g, fx0 + 2.0, fy0 + 2.0, fx1 - 2.0, fy1 - 2.0, rgb(200, 16, 46), 4.6);
      drawLine(g, fx0 + 2.0, fy1 - 2.0, fx1 - 2.0, fy0 + 2.0, rgb(200, 16, 46), 4.6);
      fillRect2(g, fcx - 10.5, fy0, fcx + 10.5, fy1, rgb(255, 255, 255));
      fillRect2(g, fx0, fcy - 10.5, fx1, fcy + 10.5, rgb(255, 255, 255));
      fillRect2(g, fcx - 6.0, fy0, fcx + 6.0, fy1, rgb(200, 16, 46));
      fillRect2(g, fx0, fcy - 6.0, fx1, fcy + 6.0, rgb(200, 16, 46));
      strokeRect2(g, fx0, fy0, fx1, fy1, rgb(240, 244, 255), 1.8);
    } else {
      const shX = hz.x + 12.0;
      const shY = hz.y - 16.0;
      const beamOx = variant === 0 ? shX + Math.cos(hz.beamAngleRad) * 32.0 : hz.x;
      const beamOy = variant === 0 ? shY + Math.sin(hz.beamAngleRad) * 32.0 : hz.y;
      const x1 = beamOx + Math.cos(hz.beamAngleRad - hz.beamHalfRad) * hz.beamLen;
      const y1 = beamOy + Math.sin(hz.beamAngleRad - hz.beamHalfRad) * hz.beamLen;
      const x2 = beamOx + Math.cos(hz.beamAngleRad + hz.beamHalfRad) * hz.beamLen;
      const y2 = beamOy + Math.sin(hz.beamAngleRad + hz.beamHalfRad) * hz.beamLen;

      const pulse = 0.85 + 0.15 * Math.sin(sceneTime * 5.0 + hz.phase);
      const beamFill = variant === 0 ? rgbaf(1.0, 0.92, 0.36, 0.34 * pulse) : rgbaf(0.38, 0.96, 1.0, 0.32 * pulse);
      const beamEdge = variant === 0 ? rgbaf(1.0, 0.95, 0.52, 0.78) : rgbaf(0.56, 0.98, 1.0, 0.78);
      fillTriangle(g, beamOx, beamOy, x1, y1, x2, y2, beamFill);
      drawLine(g, beamOx, beamOy, x1, y1, beamEdge, 2.2);
      drawLine(g, beamOx, beamOy, x2, y2, beamEdge, 2.2);

      if (variant === 0) {
        const kidKeys = [
          'obs_kid_boy_1', 'obs_kid_boy_2', 'obs_kid_boy_3',
          'obs_kid_girl_1', 'obs_kid_girl_2', 'obs_kid_girl_3',
        ];
        const sleeveRgb = [
          [196, 48, 42], [46, 78, 122], [62, 108, 72],
          [216, 104, 128], [92, 174, 164], [214, 168, 68],
        ];
        const mittenRgb = [
          [244, 234, 212], [232, 184, 62], [196, 48, 46],
          [248, 244, 238], [132, 196, 184], [148, 46, 62],
        ];
        const ks = clamp(hz.kidStyle | 0, 0, 5);
        const kidBmp = ctx.assets.getBitmap(kidKeys[ks]) || ctx.assets.getBitmap('obs_flashlight_kid');
        if (kidBmp) {
          const kw = 58.0;
          const kh = 80.0;
          g.drawImage(kidBmp, hz.x - kw * 0.5, hz.y + 22.0 - kh, kw, kh);
        }
        const dxA = Math.cos(hz.beamAngleRad);
        const dyA = Math.sin(hz.beamAngleRad);
        const handX = shX + dxA * 20.0;
        const handY = shY + dyA * 20.0;
        const flEndX = shX + dxA * 32.0;
        const flEndY = shY + dyA * 32.0;
        const slCol = rgb(sleeveRgb[ks][0], sleeveRgb[ks][1], sleeveRgb[ks][2]);
        const mtCol = rgb(mittenRgb[ks][0], mittenRgb[ks][1], mittenRgb[ks][2]);
        drawLine(g, shX, shY, handX, handY, rgb(66, 40, 26), 11.0, 'round');
        drawLine(g, shX, shY, handX, handY, slCol, 8.2, 'round');
        drawLine(g, handX, handY, flEndX, flEndY, rgb(56, 38, 22), 9.5, 'round');
        drawLine(g, handX, handY, flEndX, flEndY, rgb(248, 198, 52), 6.8, 'round');
        fillCircle(g, flEndX, flEndY, 4.4, rgb(255, 250, 178));
        fillCircle(g, handX, handY, 5.6, mtCol);
        strokeCircle(g, handX, handY, 5.6, rgb(66, 40, 26), 1.6);
      } else {
        const colBase =
          theme === 'tokyo' ? rgb(56, 68, 118) :
          theme === 'taipei' ? rgb(42, 136, 126) :
          theme === 'london' ? rgb(58, 66, 78) :
          rgb(138, 152, 178);
        const colTrim =
          theme === 'tokyo' ? rgb(66, 236, 248) :
          theme === 'taipei' ? rgb(255, 214, 72) :
          theme === 'london' ? rgb(228, 178, 62) :
          rgb(255, 224, 82);
        const baseY = hz.y + 24.0;
        fillTriangle(g, hz.x - 13.0, baseY, hz.x + 13.0, baseY, hz.x - 6.0, hz.y - 4.0, colBase);
        fillTriangle(g, hz.x + 13.0, baseY, hz.x + 6.0, hz.y - 4.0, hz.x - 6.0, hz.y - 4.0, colBase);
        drawLine(g, hz.x - 11.0, baseY - 6.0, hz.x + 11.0, baseY - 6.0, colTrim, 2.5);
        drawLine(g, hz.x - 8.0, hz.y + 8.0, hz.x + 8.0, hz.y + 8.0, colTrim, 2.5);
        fillCircle(g, hz.x, hz.y - 2.0, 7.5, colTrim);
        strokeCircle(g, hz.x, hz.y - 2.0, 7.5, rgb(255, 255, 255), 2.0);
      }
    }
  } else if (hz.kind === HazardKind.ParadeSerpent) {
    const r = hz.w * 0.5;
    const isLeader = hz.serpentIdx === 0;
    const bodyCol = isLeader ? rgb(255, 198, 42) : hz.serpentIdx & 1 ? rgb(232, 54, 96) : rgb(56, 206, 246);
    const rimCol = isLeader ? rgb(255, 252, 224) : rgb(255, 238, 176);
    fillCircle(g, cx, cy, r, bodyCol);
    strokeCircle(g, cx, cy, r, rimCol, isLeader ? 3.2 : 2.5);
    drawFivePointStar(g, cx, cy, r * 0.56, r * 0.25, rgb(255, 252, 214));
    if (isLeader) {
      fillTriangle(g, cx - r - 6.0, cy, cx - r + 4.0, cy - 8.0, cx - r + 4.0, cy + 8.0, rgb(255, 232, 92));
    }
  } else if (hz.kind === HazardKind.ScissorGate) {
    const gapTop = hz.gateGapY - hz.gateGapH * 0.5;
    const gapBot = hz.gateGapY + hz.gateGapH * 0.5;
    let topEndY = 104.0;
    let botStartY = 492.0;
    const isWarn = hz.gateState === 1;
    const isClosed = hz.gateState === 2;
    if (isClosed) {
      topEndY = gapTop;
      botStartY = gapBot;
    } else if (isWarn) {
      const p = clamp(hz.gateStateTimer / Math.max(0.01, hz.gateWarnSec || 0.90), 0.0, 1.0);
      topEndY = 104.0 + (gapTop - 104.0) * (0.28 * p);
      botStartY = 492.0 - (492.0 - gapBot) * (0.28 * p);
    }
    fillRoundRect(g, hz.x - 4.0, 76.0, hz.w + 8.0, 26.0, 6.0, rgb(44, 48, 76));
    fillRoundRect(g, hz.x - 4.0, 492.0, hz.w + 8.0, 26.0, 6.0, rgb(44, 48, 76));
    strokeRoundRect(g, hz.x - 4.0, 76.0, hz.w + 8.0, 26.0, 6.0, rgb(255, 214, 72), 2.2);
    strokeRoundRect(g, hz.x - 4.0, 492.0, hz.w + 8.0, 26.0, 6.0, rgb(255, 214, 72), 2.2);

    if (isWarn) {
      const flash = 0.5 + 0.5 * Math.sin(sceneTime * 22.0);
      const warnCol = rgbaf(1.0, 0.32, 0.42, 0.55 + 0.45 * flash);
      for (let y = topEndY; y < gapTop; y += 22.0) {
        drawLine(g, cx, y, cx, Math.min(y + 12.0, gapTop), warnCol, 4.0);
      }
      for (let y = gapBot; y < botStartY; y += 22.0) {
        drawLine(g, cx, y, cx, Math.min(y + 12.0, botStartY), warnCol, 4.0);
      }
      drawLine(g, hz.x - 6.0, gapTop, hz.x + hz.w + 6.0, gapTop, rgb(92, 255, 168), 3.0);
      drawLine(g, hz.x - 6.0, gapBot, hz.x + hz.w + 6.0, gapBot, rgb(92, 255, 168), 3.0);
      fillCircle(g, cx, gapTop - 16.0, 12.0, rgb(232, 42, 62));
      drawText(g, '!', cx, gapTop - 27.0, 20, rgb(255, 255, 255), 'center');
    }
    if (topEndY > 104.0) {
      fillRect2(g, hz.x + 3.0, 102.0, hz.x + hz.w - 3.0, topEndY, rgb(255, 62, 162));
      fillRect2(g, hz.x + 11.0, 102.0, hz.x + hz.w - 11.0, topEndY, rgb(255, 242, 186));
    }
    if (botStartY < 492.0) {
      fillRect2(g, hz.x + 3.0, botStartY, hz.x + hz.w - 3.0, 492.0, rgb(255, 62, 162));
      fillRect2(g, hz.x + 11.0, botStartY, hz.x + hz.w - 11.0, 492.0, rgb(255, 242, 186));
    }
  } else if (hz.kind === HazardKind.DiscoRicochet) {
    const boundY = hz.vy > 0.0 ? hz.ricochetMaxY + hz.h * 0.5 : hz.ricochetMinY + hz.h * 0.5;
    let tHit = Math.abs(hz.vy) > 1.0 ? Math.max(0.0, (boundY - cy) / hz.vy) : 0.0;
    tHit = Math.min(tHit, 1.35);
    const hitX = cx + hz.vx * tHit;
    const hitY = cy + hz.vy * tHit;
    const dashCol = rgba(128, 242, 255, 165);
    const segLen = Math.hypot(hitX - cx, hitY - cy);
    if (segLen > 28.0) {
      const ux = (hitX - cx) / segLen;
      const uy = (hitY - cy) / segLen;
      for (let d = 28.0; d < segLen; d += 22.0) {
        const d2 = Math.min(d + 11.0, segLen);
        drawLine(g, cx + ux * d, cy + uy * d, cx + ux * d2, cy + uy * d2, dashCol, 2.2);
      }
      const refLen = 110.0;
      const normRef = Math.max(1.0, Math.hypot(hz.vx, -hz.vy));
      const rux = hz.vx / normRef;
      const ruy = -hz.vy / normRef;
      for (let d = 4.0; d < refLen; d += 22.0) {
        const d2 = Math.min(d + 11.0, refLen);
        drawLine(g, hitX + rux * d, hitY + ruy * d, hitX + rux * d2, hitY + ruy * d2, rgba(255, 168, 246, 150), 2.2);
      }
    }
    const r = hz.w * 0.5;
    const ledPalette = [
      [255, 58, 178],
      [56, 244, 255],
      [255, 230, 52],
      [255, 76, 66],
      [76, 255, 138],
      [92, 148, 255],
    ];
    for (let ray = 0; ray < 8; ray++) {
      const ang = hz.spinAngle * 1.35 + ray * (3.14159265 * 0.25);
      const pulse = 0.78 + 0.22 * Math.sin(sceneTime * 11.0 + ray * 1.4);
      const innerR = r * 0.88;
      const outerR = r + (22.0 + 10.0 * pulse);
      const spread = 0.13;
      const [cr, cg, cb] = ledPalette[ray % 6];
      fillTriangle(
        g,
        cx + Math.cos(ang) * innerR,
        cy + Math.sin(ang) * innerR,
        cx + Math.cos(ang - spread) * outerR,
        cy + Math.sin(ang - spread) * outerR,
        cx + Math.cos(ang + spread) * outerR,
        cy + Math.sin(ang + spread) * outerR,
        rgba(cr, cg, cb, 135 * pulse)
      );
      drawLine(
        g,
        cx + Math.cos(ang) * innerR,
        cy + Math.sin(ang) * innerR,
        cx + Math.cos(ang) * (outerR + 6.0),
        cy + Math.sin(ang) * (outerR + 6.0),
        rgba(cr, cg, cb, 210 * pulse),
        2.0
      );
    }
    strokeCircle(g, cx, cy - r - 2.5, 4.8, rgb(220, 232, 248), 2.2);
    fillCircle(g, cx, cy, r, rgb(24, 26, 40));
    fillCircle(g, cx - r * 0.14, cy - r * 0.16, r * 0.74, rgb(38, 42, 66));
    strokeCircle(g, cx, cy, r, rgb(138, 168, 224), 2.4);
    strokeArc(g, cx, cy, r - 3.5, 3.55, 1.15, rgba(255, 255, 255, 165), 2.2);
    for (let i = 0; i < 8; i++) {
      const a = hz.spinAngle * 1.1 + i * (3.14159265 * 0.25);
      const lx = cx + Math.cos(a) * (r * 0.66);
      const ly = cy + Math.sin(a) * (r * 0.66);
      const [cr, cg, cb] = ledPalette[i % 6];
      fillCircle(g, lx, ly, 4.9, rgb(cr, cg, cb));
      fillCircle(g, lx, ly, 2.3, rgb(255, 255, 255));
    }
    for (let i = 0; i < 4; i++) {
      const a = -hz.spinAngle * 0.9 + i * (3.14159265 * 0.5) + 0.4;
      const lx = cx + Math.cos(a) * (r * 0.31);
      const ly = cy + Math.sin(a) * (r * 0.31);
      const [cr, cg, cb] = ledPalette[(i + 2) % 6];
      fillCircle(g, lx, ly, 4.5, rgb(cr, cg, cb));
      fillCircle(g, lx, ly, 2.1, rgb(255, 255, 255));
    }
    const cIdx = Math.floor(sceneTime * 6.0) % 6;
    const [cr, cg, cb] = ledPalette[cIdx];
    fillCircle(g, cx, cy, 4.6, rgb(cr, cg, cb));
    fillCircle(g, cx, cy, 2.2, rgb(255, 255, 255));
    drawFourPointStar(g, cx - r * 0.48, cy - r * 0.48, 9.5, rgb(255, 255, 255));
  } else if (hz.kind === HazardKind.Antenna) {
    if (theme === 'newyork') {
      const rodCol = variant === 0 ? rgb(198, 212, 232) : rgb(172, 136, 236);
      const sparkCol = variant === 0 ? rgb(255, 224, 68) : rgb(76, 242, 255);
      fillTriangle(g, cx, hz.y + 4.0, hz.x + 4.0, hz.y + hz.h, hz.x + hz.w - 4.0, hz.y + hz.h, rodCol);
      fillCircle(g, cx, hz.y + 6.0, 6.0, sparkCol);
      if (Math.sin(sceneTime * 16.0 + hz.x) > 0.0) {
        drawFourPointStar(g, cx, hz.y + 4.0, 15.0, sparkCol);
      }
    } else {
      const towerCol = variant === 0 ? rgb(236, 66, 72) : rgb(242, 82, 178);
      const stripeCol = variant === 0 ? rgb(248, 250, 255) : rgb(72, 240, 255);
      fillTriangle(g, cx, hz.y + 6.0, hz.x, hz.y + hz.h, hz.x + hz.w, hz.y + hz.h, towerCol);
      fillRect2(g, cx - 5.0, hz.y + hz.h * 0.35, cx + 5.0, hz.y + hz.h * 0.52, stripeCol);
      fillRect2(g, cx - 8.0, hz.y + hz.h * 0.68, cx + 8.0, hz.y + hz.h * 0.82, stripeCol);
      if (Math.sin(sceneTime * 7.0 + hz.x) > 0.0) {
        fillCircle(g, cx, hz.y + 5.0, 11.0, rgba(255, 86, 86, 110));
      }
      fillCircle(g, cx, hz.y + 5.0, 5.5, rgb(255, 232, 92));
    }
  }
}

export function drawBuff(g, b, ctx, theme, sceneTime) {
  const cx = b.x + b.w * 0.5;
  const cy = b.y + b.h * 0.5;
  const ringR = Math.max(b.w, b.h) * 0.56;
  const variant = b.variant & 1;

  if (theme === 'northpole') {
    if (variant === 0) {
      fillRoundRect(g, cx - 17.0, cy - 12.0, 32.0, 30.0, 6.0, rgb(228, 56, 64));
      strokeArc(g, cx + 15.0, cy + 3.0, 8.0, -1.57, 3.14, rgb(255, 240, 212), 4.0);
      fillEllipse(g, cx - 1.0, cy - 12.0, 15.0, 5.0, rgb(112, 62, 34));
      fillCircle(g, cx - 5.0, cy - 13.0, 4.0, rgb(255, 252, 245));
      fillCircle(g, cx + 4.0, cy - 12.0, 3.8, rgb(255, 252, 245));
      drawHeart(g, cx - 1.0, cy + 4.0, 14.0, rgb(255, 232, 96), true);
    } else {
      drawGiftBoxVector(g, cx, cy, 40.0, 0, 0.0);
      drawFivePointStar(g, cx, cy - 22.0, 11.0, 5.0, rgb(255, 232, 72));
    }
  } else if (theme === 'tokyo') {
    if (variant === 0 && b.kind === 'ParachuteBox') {
      const bmp = ctx.assets.getBitmap('buff_parachute_box');
      if (bmp) g.drawImage(bmp, b.x, b.y, b.w, b.h);
      else drawGiftBoxVector(g, cx, cy, 40.0, 1, 0.0);
    } else if (variant === 0) {
      fillRoundRect(g, cx - 18.0, cy - 12.0, 36.0, 32.0, 8.0, rgb(255, 86, 158));
      fillRect2(g, cx - 18.0, cy - 2.0, cx + 18.0, cy + 6.0, rgb(56, 242, 248));
      strokeArc(g, cx, cy - 10.0, 10.0, 3.14159, 3.14159, rgb(255, 232, 92), 4.0);
    } else {
      fillRoundRect(g, cx - 19.0, cy - 6.0, 38.0, 22.0, 5.0, rgb(255, 248, 236));
      fillRect2(g, cx - 19.0, cy + 3.0, cx + 19.0, cy + 8.0, rgb(255, 96, 128));
      fillCircle(g, cx, cy - 12.0, 8.0, rgb(236, 46, 62));
      fillTriangle(g, cx - 5.0, cy - 19.0, cx + 5.0, cy - 19.0, cx, cy - 15.0, rgb(66, 198, 92));
    }
  } else if (theme === 'taipei') {
    if (variant === 0) {
      fillRoundRect(g, cx - 14.0, cy - 12.0, 28.0, 30.0, 6.0, rgb(246, 206, 152));
      fillRect2(g, cx - 16.0, cy - 15.0, cx + 16.0, cy - 10.0, rgb(255, 98, 82));
      drawLine(g, cx + 4.0, cy - 25.0, cx + 1.0, cy - 12.0, rgb(255, 232, 86), 4.5);
      for (let k = -1; k <= 1; k++) {
        fillCircle(g, cx + k * 7.0, cy + 12.0, 3.2, rgb(62, 38, 26));
      }
    } else {
      fillCircle(g, cx, cy + 4.0, 17.0, rgb(228, 46, 54));
      fillTriangle(g, cx - 12.0, cy - 16.0, cx + 12.0, cy - 16.0, cx, cy - 4.0, rgb(228, 46, 54));
      drawLine(g, cx - 10.0, cy - 9.0, cx + 10.0, cy - 9.0, rgb(255, 218, 66), 4.0);
      drawFivePointStar(g, cx, cy + 5.0, 9.0, 4.0, rgb(255, 224, 72));
    }
  } else if (theme === 'alps') {
    if (variant === 0) {
      fillEllipse(g, cx, cy + 6.0, 20.0, 15.0, rgb(224, 134, 48));
      fillEllipse(g, cx, cy - 6.0, 17.0, 6.0, rgb(168, 36, 46));
      strokeEllipse(g, cx, cy - 6.0, 18.0, 6.5, rgb(255, 214, 112), 2.5);
      drawLine(g, cx + 6.0, cy - 8.0, cx + 18.0, cy - 22.0, rgb(255, 224, 132), 3.0);
    } else {
      drawGiftBoxVector(g, cx, cy, 40.0, 1, 0.0);
      strokeCircle(g, cx, cy, 24.0, rgba(148, 242, 255, 180), 2.5);
    }
  } else if (theme === 'london') {
    if (variant === 0) {
      fillCircle(g, cx, cy + 3.0, 16.0, rgb(248, 242, 228));
      strokeCircle(g, cx, cy + 3.0, 16.0, rgb(218, 172, 52), 2.5);
      strokeArc(g, cx + 15.0, cy + 3.0, 8.0, -1.57, 3.14, rgb(218, 172, 52), 3.5);
      drawLine(g, cx - 14.0, cy + 3.0, cx - 24.0, cy - 6.0, rgb(248, 242, 228), 5.0);
      drawHeart(g, cx, cy + 4.0, 12.0, rgb(226, 56, 68), true);
    } else {
      drawFivePointStar(g, cx, cy, 22.0, 10.0, rgb(255, 214, 52));
      drawHeart(g, cx, cy + 1.0, 12.0, rgb(232, 52, 64), true);
    }
  } else {
    if (variant === 0) {
      fillCircle(g, cx, cy + 3.0, 17.0, rgb(238, 48, 62));
      fillCircle(g, cx - 6.0, cy - 2.0, 5.0, rgba(255, 180, 180, 145));
      drawLine(g, cx, cy - 14.0, cx + 2.0, cy - 22.0, rgb(132, 82, 42), 3.0);
      fillEllipse(g, cx + 8.0, cy - 17.0, 7.0, 4.0, rgb(76, 218, 112));
    } else {
      fillCircle(g, cx, cy, 18.0, rgb(255, 222, 68));
      strokeCircle(g, cx, cy, 18.0, rgb(96, 242, 255), 3.0);
      drawFourPointStar(g, cx, cy, 14.0, rgb(255, 255, 232));
    }
  }

  for (let i = 0; i < 6; i++) {
    const ang = sceneTime * 1.45 + b.phase + i * 1.0471975;
    const tw = 0.5 + 0.5 * Math.sin(sceneTime * 8.5 + b.phase + i * 1.7);
    const dist = ringR * (0.86 + 0.14 * tw);
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist * 0.9;
    const sr = 6.0 + 7.5 * tw;
    const brightYellow = rgbaf(1.0, 0.88, 0.14, 0.55 + 0.45 * tw);
    drawFourPointStar(g, sx, sy, sr, brightYellow);
    if (tw > 0.45) {
      drawFourPointStar(g, sx, sy, sr * 0.48, rgbaf(1.0, 0.96, 0.45, tw));
    }
  }
}

export function drawMusicalNote(g, cx, cy, scale, doubleNote, col) {
  const rx = 4.6 * scale;
  const ry = 3.4 * scale;
  const stemH = 14.5 * scale;
  fillEllipse(g, cx, cy, rx, ry, col);
  drawLine(g, cx + rx * 0.78, cy, cx + rx * 0.78, cy - stemH, col, 2.0 * scale);
  if (doubleNote) {
    const dx = 9.5 * scale;
    const dy = -2.2 * scale;
    fillEllipse(g, cx + dx, cy + dy, rx, ry, col);
    drawLine(g, cx + dx + rx * 0.78, cy + dy, cx + dx + rx * 0.78, cy + dy - stemH, col, 2.0 * scale);
    drawLine(g, cx + rx * 0.78, cy - stemH, cx + dx + rx * 0.78, cy + dy - stemH, col, 3.0 * scale);
  } else {
    drawLine(g, cx + rx * 0.78, cy - stemH, cx + rx * 0.78 + 6.5 * scale, cy - stemH + 4.5 * scale, col, 2.4 * scale);
  }
}

export { strokeArc };
