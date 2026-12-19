// UiHelpers.js - 1:1 port of src/core/UiHelpers.hpp + Allegro-compatible Canvas2D drawing primitives

export const FONT_FAMILY_MAIN = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif';
export const FONT_FAMILY_BUBBLE = '"Sniglet", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

export class RectF {
  constructor(x = 0, y = 0, w = 0, h = 0) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  contains(px, py) {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
  }

  cx() {
    return this.x + this.w * 0.5;
  }

  cy() {
    return this.y + this.h * 0.5;
  }
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function pointInCircle(px, py, cx, cy, r) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

export function rgb(r, g, b) {
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

export function rgba(r, g, b, a255) {
  return `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${(a255 / 255).toFixed(4)})`;
}

export function rgbaf(rf, gf, bf, af) {
  return `rgba(${Math.round(rf * 255)}, ${Math.round(gf * 255)}, ${Math.round(bf * 255)}, ${clamp(af, 0, 1).toFixed(4)})`;
}

export function fontSpec(sizePx, isBubble = false, weight = 700) {
  const family = isBubble ? FONT_FAMILY_BUBBLE : FONT_FAMILY_MAIN;
  return `${weight} ${Math.round(sizePx)}px ${family}`;
}

export function getLineHeight(sizePx) {
  return Math.round(sizePx * 1.2);
}

export function drawText(g, text, x, y, sizePx, color, align = 'left', isBubble = false, weight = 700) {
  if (!text) return;
  g.save();
  g.font = fontSpec(sizePx, isBubble, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'top';
  g.fillText(String(text), x, y);
  g.restore();
}

export function drawOutlinedText(g, sizePx, fillCol, outlineCol, x, y, align, thickness, text, isBubble = false, weight = 700) {
  if (!text) return;
  g.save();
  g.font = fontSpec(sizePx, isBubble, weight);
  g.textAlign = align;
  g.textBaseline = 'top';
  g.lineJoin = 'round';
  g.miterLimit = 2;
  g.strokeStyle = outlineCol;
  g.lineWidth = thickness * 2;
  g.strokeText(String(text), x, y);
  g.fillStyle = fillCol;
  g.fillText(String(text), x, y);
  g.restore();
}

export function roundRectPath(g, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  g.beginPath();
  g.moveTo(x + rad, y);
  g.lineTo(x + w - rad, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rad);
  g.lineTo(x + w, y + h - rad);
  g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  g.lineTo(x + rad, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rad);
  g.lineTo(x, y + rad);
  g.quadraticCurveTo(x, y, x + rad, y);
  g.closePath();
}

export function fillRoundRect(g, x, y, w, h, r, color) {
  g.fillStyle = color;
  roundRectPath(g, x, y, w, h, r);
  g.fill();
}

export function strokeRoundRect(g, x, y, w, h, r, color, lineWidth = 2) {
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  roundRectPath(g, x, y, w, h, r);
  g.stroke();
}

export function fillCircle(g, cx, cy, r, color) {
  if (r <= 0) return;
  g.fillStyle = color;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
}

export function strokeCircle(g, cx, cy, r, color, lineWidth = 2) {
  if (r <= 0) return;
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
}

export function fillEllipse(g, cx, cy, rx, ry, color) {
  if (rx <= 0 || ry <= 0) return;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

export function fillTriangle(g, x1, y1, x2, y2, x3, y3, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.closePath();
  g.fill();
}

export function drawLine(g, x1, y1, x2, y2, color, lineWidth = 2, lineCap = 'butt') {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lineWidth;
  g.lineCap = lineCap;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

export function drawFlatButton(g, rect, label, fontSize, bgColor, shadowColor, textColor, hovered, disabled = false, radius = 18.0) {
  const scale = hovered && !disabled ? 1.05 : 1.0;
  const bw = rect.w * scale;
  const bh = rect.h * scale;
  const bx = rect.cx() - bw * 0.5;
  const by = rect.cy() - bh * 0.5;

  const useBg = disabled ? rgb(130, 140, 155) : bgColor;
  const useShadow = disabled ? rgb(90, 98, 110) : shadowColor;

  fillRoundRect(g, bx, by + 5, bw, bh, radius, useShadow);
  fillRoundRect(g, bx, by, bw, bh, radius, useBg);
  strokeRoundRect(g, bx + 1.5, by + 1.5, bw - 3, bh - 3, radius, rgba(255, 255, 255, 85), 2.5);

  if (fontSize > 0 && label) {
    const lh = getLineHeight(fontSize);
    drawText(g, label, bx + bw * 0.5, by + (bh - lh) * 0.5 - 1, fontSize, textColor, 'center');
  }
}

export function drawWrappedUtf8Text(g, fontSize, color, x, y, maxWidth, lineSpacing, text, weight = 700) {
  if (!text) return;
  g.save();
  g.font = fontSpec(fontSize, false, weight);
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'top';

  const paragraphs = String(text).split('\n');
  let curY = y;
  const lh = getLineHeight(fontSize);

  for (const para of paragraphs) {
    const words = para.split(/(\s+)/).filter((t) => t.length > 0);
    let currentLine = '';
    for (const token of words) {
      const candidate = currentLine + token;
      if (currentLine.length > 0 && g.measureText(candidate).width > maxWidth) {
        g.fillText(currentLine.trimEnd(), x, curY);
        curY += lh + lineSpacing;
        currentLine = token.trimStart();
      } else {
        currentLine = candidate;
      }
    }
    if (currentLine.length > 0) {
      g.fillText(currentLine.trimEnd(), x, curY);
      curY += lh + lineSpacing;
    } else {
      curY += lh + lineSpacing;
    }
  }
  g.restore();
}

// Reusable offscreen canvas for exact Allegro multiplicative bitmap tinting
let _tintCanvas = null;
let _tintCtx = null;

function ensureTintCanvas(w, h) {
  const cw = Math.max(1, Math.ceil(w));
  const ch = Math.max(1, Math.ceil(h));
  if (!_tintCanvas) {
    _tintCanvas = document.createElement('canvas');
    _tintCtx = _tintCanvas.getContext('2d');
  }
  if (_tintCanvas.width < cw || _tintCanvas.height < ch) {
    _tintCanvas.width = Math.max(_tintCanvas.width, cw);
    _tintCanvas.height = Math.max(_tintCanvas.height, ch);
  }
  return { canvas: _tintCanvas, ctx: _tintCtx };
}

export function drawTintedScaledBitmap(g, bmp, dx, dy, dw, dh, tintR = 255, tintG = 255, tintB = 255, alpha = 1.0, flipH = false) {
  if (!bmp || dw <= 0 || dh <= 0 || alpha <= 0) return;
  const isPureWhite = tintR >= 254 && tintG >= 254 && tintB >= 254;
  if (isPureWhite) {
    g.save();
    g.globalAlpha *= alpha;
    if (flipH) {
      g.translate(dx + dw, dy);
      g.scale(-1, 1);
      g.drawImage(bmp, 0, 0, dw, dh);
    } else {
      g.drawImage(bmp, dx, dy, dw, dh);
    }
    g.restore();
    return;
  }

  const w = Math.max(1, Math.ceil(dw));
  const h = Math.max(1, Math.ceil(dh));
  const { canvas: tc, ctx: tg } = ensureTintCanvas(w, h);
  tg.clearRect(0, 0, w, h);
  tg.globalCompositeOperation = 'source-over';
  tg.drawImage(bmp, 0, 0, w, h);
  tg.globalCompositeOperation = 'multiply';
  tg.fillStyle = rgb(tintR, tintG, tintB);
  tg.fillRect(0, 0, w, h);
  tg.globalCompositeOperation = 'destination-in';
  tg.drawImage(bmp, 0, 0, w, h);
  tg.globalCompositeOperation = 'source-over';

  g.save();
  g.globalAlpha *= alpha;
  if (flipH) {
    g.translate(dx + dw, dy);
    g.scale(-1, 1);
    g.drawImage(tc, 0, 0, w, h, 0, 0, dw, dh);
  } else {
    g.drawImage(tc, 0, 0, w, h, dx, dy, dw, dh);
  }
  g.restore();
}

export function drawBitmapAnchored(g, bmp, cx, bottomY, scaleX = 1.0, scaleY = 1.0, angleRad = 0.0, flipH = false) {
  if (!bmp) return;
  const bw = bmp.naturalWidth || bmp.width;
  const bh = bmp.naturalHeight || bmp.height;
  g.save();
  g.translate(cx, bottomY);
  if (angleRad !== 0) g.rotate(angleRad);
  g.scale(flipH ? -scaleX : scaleX, scaleY);
  g.drawImage(bmp, -bw * 0.5, -bh, bw, bh);
  g.restore();
}

export function drawStarIcon(g, cx, cy, outerR, innerR, fillCol) {
  g.fillStyle = fillCol;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.5 + i * (Math.PI / 5);
    const r = i % 2 === 0 ? outerR : innerR;
    const vx = cx + Math.cos(a) * r;
    const vy = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(vx, vy);
    else g.lineTo(vx, vy);
  }
  g.closePath();
  g.fill();
}
