// TutorialOverlay.js - 1:1 port of src/core/TutorialOverlay.hpp
// Implements full dim, spotlight cutout, pointing hand (left/right auto-switch),
// Space/Arrows/E key prompts, and SceneGuideOverlay (100% dimmed dialogue + spotlight prompt).

import {
  RectF,
  clamp,
  rgb,
  rgba,
  rgbaf,
  getLineHeight,
  drawText,
  drawOutlinedText,
  fillRoundRect,
  strokeRoundRect,
  fillEllipse,
  drawFlatButton,
  drawWrappedUtf8Text,
  drawTintedScaledBitmap,
} from './UiHelpers.js';

export const TutorialOverlay = {
  drawFullDim(g, screenW, screenH, cfg) {
    const alpha = cfg.game?.tutorial?.dim_alpha ?? 0.65;
    g.fillStyle = rgbaf(0, 0, 0, alpha);
    g.fillRect(0, 0, screenW, screenH);
  },

  drawSpotlightDim(g, screenW, screenH, rx, ry, rw, rh, alpha = 0.72) {
    const dim = rgbaf(0.02, 0.04, 0.10, alpha);
    const x0 = clamp(rx, 0, screenW);
    const y0 = clamp(ry, 0, screenH);
    const x1 = clamp(rx + rw, 0, screenW);
    const y1 = clamp(ry + rh, 0, screenH);
    g.fillStyle = dim;
    if (y0 > 0) g.fillRect(0, 0, screenW, y0);
    if (y1 < screenH) g.fillRect(0, y1, screenW, screenH - y1);
    if (x0 > 0) g.fillRect(0, y0, x0, y1 - y0);
    if (x1 < screenW) g.fillRect(x1, y0, screenW - x1, y1 - y0);
  },

  drawPointingHand(g, assets, cfg, targetX, targetY, timeSec) {
    const tut = cfg.game?.tutorial || {};
    const amp = tut.hand_bob_amp ?? 14.0;
    const speed = tut.hand_bob_speed ?? 5.5;
    const offset = (Math.sin(timeSec * speed) * 0.5 + 0.5) * amp;
    const onRightHalf = targetX >= cfg.screenWidth() * 0.5;
    if (onRightHalf) {
      const handR = assets.getBitmap('hand_pointer_right');
      if (handR) {
        const bw = handR.naturalWidth || handR.width;
        g.drawImage(handR, targetX - bw - offset, targetY + offset);
        return;
      }
      const hand = assets.getBitmap('hand_pointer');
      if (!hand) return;
      const bw = hand.naturalWidth || hand.width;
      const bh = hand.naturalHeight || hand.height;
      drawTintedScaledBitmap(g, hand, targetX - bw - offset, targetY + offset, bw, bh, 255, 255, 255, 1, true);
    } else {
      const hand = assets.getBitmap('hand_pointer');
      if (!hand) return;
      g.drawImage(hand, targetX + offset, targetY + offset);
    }
  },

  drawKeyCloudPrompt(g, assets, cfg, bmpKey, centerX, centerY, timeSec, baseScale = 1.0) {
    const bmp = assets.getBitmap(bmpKey);
    if (!bmp) return;
    const toggleSec = cfg.game?.tutorial?.space_toggle_sec ?? 0.45;
    const pressedPhase = (timeSec % (toggleSec * 2)) >= toggleSec;

    const bw = bmp.naturalWidth || bmp.width;
    const bh = bmp.naturalHeight || bmp.height;
    const scale = baseScale * (pressedPhase ? 0.94 : 1.0);
    const yShift = pressedPhase ? 5.0 : 0.0;
    const dw = bw * scale;
    const dh = bh * scale;
    const dx = centerX - dw * 0.5;
    const dy = centerY + yShift - dh * 0.5;

    if (pressedPhase) {
      drawTintedScaledBitmap(g, bmp, dx, dy, dw, dh, 255, 250, 220, 1.0, false);
    } else {
      g.drawImage(bmp, dx, dy, dw, dh);
    }
  },

  drawSpacebarPrompt(g, assets, cfg, centerX, centerY, timeSec, baseScale = 1.0) {
    this.drawKeyCloudPrompt(g, assets, cfg, 'prompt_space', centerX, centerY, timeSec, baseScale);
  },

  drawArrowsPrompt(g, assets, cfg, centerX, centerY, timeSec, baseScale = 1.0) {
    this.drawKeyCloudPrompt(g, assets, cfg, 'prompt_arrows', centerX, centerY, timeSec, baseScale);
  },

  drawEKeyPrompt(g, cfg, centerX, centerY, timeSec, baseScale = 1.0) {
    const toggleSec = cfg.game?.tutorial?.space_toggle_sec ?? 0.45;
    const pressedPhase = (timeSec % (toggleSec * 2)) >= toggleSec;

    const scale = baseScale * (pressedPhase ? 0.94 : 1.0);
    const yShift = pressedPhase ? 5.0 : 0.0;
    const kw = 112.0 * scale;
    const kh = 104.0 * scale;
    const x0 = centerX - kw * 0.5;
    const y0 = centerY - kh * 0.5 + yShift;

    fillEllipse(g, centerX, centerY + 10, kw * 0.95, kh * 0.68, rgba(255, 248, 224, 34));
    fillRoundRect(g, x0 - 4, y0 + 10, kw + 8, kh + 4, 18, rgb(138, 102, 54));
    const topFill = pressedPhase ? rgb(255, 232, 138) : rgb(255, 250, 236);
    fillRoundRect(g, x0, y0, kw, kh, 16, topFill);
    strokeRoundRect(g, x0, y0, kw, kh, 16, rgb(236, 174, 52), 4.0);
    strokeRoundRect(g, x0 + 8, y0 + 8, kw - 16, kh - 20, 10, rgba(255, 255, 255, 190), 2.2);

    const fSize = Math.round(54 * scale);
    const lh = getLineHeight(fSize);
    drawOutlinedText(g, fSize, rgb(214, 52, 58), rgb(255, 255, 255), centerX, y0 + (kh - lh) * 0.5 - 2, 'center', 2, 'E');
  },
};

export class SceneGuideOverlay {
  constructor() {
    this.mode = 'Inactive'; // 'Inactive' | 'Dialogue' | 'Prompt'
    this.dualSantaMode = false;
    this.hasDialogueSpotlight = false;
    this.dialogueSpotlight = new RectF(0, 0, 0, 0);

    this.lines = [];
    this.lineIdx = 0;
    this.steps = [];
    this.stepIdx = 0;
    this.elapsed = 0;
    this.slideTimer = 0;
    this.mouseX = 0;
    this.mouseY = 0;

    this.skipRect = new RectF(1096, 502, 114, 40);
  }

  clear() {
    this.mode = 'Inactive';
    this.dualSantaMode = false;
    this.hasDialogueSpotlight = false;
    this.lines = [];
    this.steps = [];
    this.lineIdx = 0;
    this.stepIdx = 0;
    this.elapsed = 0;
    this.slideTimer = 0;
  }

  start(dlgLines, promptSteps) {
    this.dualSantaMode = false;
    this.hasDialogueSpotlight = false;
    this.lines = dlgLines || [];
    this.steps = promptSteps || [];
    this.lineIdx = 0;
    this.stepIdx = 0;
    this.elapsed = 0;
    this.slideTimer = 0;
    if (this.lines.length > 0) {
      this.mode = 'Dialogue';
    } else if (this.steps.length > 0) {
      this.mode = 'Prompt';
    } else {
      this.mode = 'Inactive';
    }
  }

  startDualSanta(dlgLines, promptSteps, spotlightRect) {
    this.start(dlgLines, promptSteps);
    this.dualSantaMode = true;
    this.hasDialogueSpotlight = spotlightRect && spotlightRect.w > 1 && spotlightRect.h > 1;
    this.dialogueSpotlight = spotlightRect || new RectF(0, 0, 0, 0);
  }

  isActive() {
    return this.mode !== 'Inactive';
  }

  isDialogueActive() {
    return this.mode === 'Dialogue';
  }

  isPromptActive() {
    return this.mode === 'Prompt';
  }

  currentPromptId() {
    if (this.mode === 'Prompt' && this.stepIdx < this.steps.length) {
      return this.steps[this.stepIdx].id;
    }
    return '';
  }

  advancePrompt() {
    if (this.mode !== 'Prompt') return;
    this.stepIdx++;
    if (this.stepIdx >= this.steps.length) {
      this.mode = 'Inactive';
    }
  }

  update(dt, spaceJustPressed, audio, assets) {
    if (this.mode === 'Inactive') return;
    this.elapsed += dt;
    if (this.mode === 'Dialogue') {
      this.slideTimer = Math.min(1.0, this.slideTimer + dt * 3.6);
      if (spaceJustPressed) {
        audio.playSfx(assets, 'sfx_dialogue');
        this.lineIdx++;
        if (this.lineIdx >= this.lines.length) {
          this.mode = this.steps.length === 0 ? 'Inactive' : 'Prompt';
        }
      }
    }
  }

  onMouseMove(mx, my) {
    this.mouseX = mx;
    this.mouseY = my;
  }

  handleMouseDown(mx, my, button, audio, assets) {
    if (this.mode === 'Inactive') return false;
    if (button !== 1) return true;

    if (this.mode === 'Dialogue') {
      const curSkip = this.dualSantaMode ? new RectF(888, 502, 114, 40) : this.skipRect;
      if (curSkip.contains(mx, my)) {
        audio.playSfx(assets, 'sfx_click');
        this.mode = this.steps.length === 0 ? 'Inactive' : 'Prompt';
      }
      return true;
    }

    if (this.mode === 'Prompt' && this.stepIdx < this.steps.length) {
      if (this.steps[this.stepIdx].target.contains(mx, my)) {
        return false; // Let scene execute target button
      }
      return true; // Lock clicks outside target
    }
    return true;
  }

  render(g, assets, cfg, sw, sh) {
    if (this.mode === 'Inactive') return;

    if (this.mode === 'Dialogue' && this.lineIdx < this.lines.length) {
      // Supreme Principle: During ANY dialogue, 100% of background is dimmed
      TutorialOverlay.drawFullDim(g, sw, sh, cfg);

      const ease = 1.0 - Math.pow(1.0 - this.slideTimer, 3.0);
      const ln = this.lines[this.lineIdx];

      if (this.dualSantaMode) {
        const mrsSpeaking = ln.speaker.includes('Mrs');
        const santa = assets.getBitmap('santa_happy');
        if (santa) {
          const bw = santa.naturalWidth || santa.width;
          const bh = santa.naturalHeight || santa.height;
          const scale = 290.0 / Math.max(1, bh);
          const dw = bw * scale;
          const dh = bh * scale;
          const drawX = -dw - 20 + (24 - (-dw - 20)) * ease;
          const drawY = sh - dh;
          drawTintedScaledBitmap(
            g, santa, drawX, drawY, dw, dh,
            mrsSpeaking ? 185 : 255,
            mrsSpeaking ? 192 : 255,
            mrsSpeaking ? 205 : 255,
            1.0, false
          );
        }
        const mrs = assets.getBitmap('mrs_happy');
        if (mrs) {
          const bw = mrs.naturalWidth || mrs.width;
          const bh = mrs.naturalHeight || mrs.height;
          const scale = 290.0 / Math.max(1, bh);
          const dw = bw * scale;
          const dh = bh * scale;
          const targetX = sw - dw - 24;
          const startX = sw + 20;
          const drawX = startX + (targetX - startX) * ease;
          const drawY = sh - dh;
          drawTintedScaledBitmap(
            g, mrs, drawX, drawY, dw, dh,
            mrsSpeaking ? 255 : 185,
            mrsSpeaking ? 255 : 192,
            mrsSpeaking ? 255 : 205,
            1.0, false
          );
        }

        const bx = 266, by = 528, bw = 748, bh = 162;
        fillRoundRect(g, bx, by, bw, bh, 22, rgba(248, 251, 255, 248));
        strokeRoundRect(g, bx, by, bw, bh, 22, mrsSpeaking ? rgb(220, 72, 118) : rgb(212, 46, 52), 4);

        fillRoundRect(g, bx + 24, by - 24, 196, 44, 16, mrsSpeaking ? rgb(206, 58, 108) : rgb(205, 42, 48));
        strokeRoundRect(g, bx + 24, by - 24, 196, 44, 16, rgb(255, 255, 255), 3);

        drawText(g, ln.speaker, bx + 122, by - 16, 23, rgb(255, 255, 255), 'center');
        drawWrappedUtf8Text(g, 23, rgb(24, 38, 62), bx + 28, by + 32, bw - 56, 10, ln.text);

        const curSkip = new RectF(888, 502, 114, 40);
        drawFlatButton(
          g, curSkip, 'Skip', 19,
          rgb(220, 68, 64), rgb(165, 38, 36), rgb(255, 255, 255),
          curSkip.contains(this.mouseX, this.mouseY), false, 14
        );

        const blink = 0.55 + 0.45 * Math.sin(this.elapsed * 4.5);
        drawText(g, 'Press Space ▸', bx + bw - 26, by + bh - 34, 19, rgbaf(0.16, 0.42, 0.72, blink), 'right');
        return;
      }

      // Standard single-elf left slide
      let elfKey = 'elf_guide';
      if (ln.speaker.includes('Commander')) elfKey = 'elf_commander';
      else if (ln.speaker.includes('Mechanic')) elfKey = 'elf_mechanic_portrait';
      else if (ln.speaker.includes('Decorator')) elfKey = 'elf_decorator_portrait';
      else if (ln.speaker.includes('Navigator')) elfKey = 'elf_explorer_portrait';

      const elf = assets.getBitmap(elfKey) || assets.getBitmap('elf_guide');
      if (elf) {
        const bw = elf.naturalWidth || elf.width;
        const bh = elf.naturalHeight || elf.height;
        const scale = 330.0 / Math.max(1, bh);
        const dw = bw * scale;
        const dh = bh * scale;
        const targetX = 34.0;
        const startX = -dw - 20.0;
        const drawX = startX + (targetX - startX) * ease;
        const drawY = sh - dh;
        g.drawImage(elf, drawX, drawY, dw, dh);
      }

      const bx = 300, by = 528, bw = 928, bh = 162;
      fillRoundRect(g, bx, by, bw, bh, 22, rgba(248, 251, 255, 248));
      strokeRoundRect(g, bx, by, bw, bh, 22, rgb(42, 118, 205), 4);

      fillRoundRect(g, bx + 24, by - 24, 226, 44, 16, rgb(27, 138, 90));
      strokeRoundRect(g, bx + 24, by - 24, 226, 44, 16, rgb(255, 255, 255), 3);

      drawText(g, ln.speaker, bx + 137, by - 16, 24, rgb(255, 255, 255), 'center');
      drawWrappedUtf8Text(g, 24, rgb(24, 38, 62), bx + 32, by + 34, bw - 64, 10, ln.text);

      drawFlatButton(
        g, this.skipRect, 'Skip', 19,
        rgb(220, 68, 64), rgb(165, 38, 36), rgb(255, 255, 255),
        this.skipRect.contains(this.mouseX, this.mouseY), false, 14
      );

      const blink = 0.55 + 0.45 * Math.sin(this.elapsed * 4.5);
      drawText(g, 'Press Space ▸', bx + bw - 28, by + bh - 34, 19, rgbaf(0.16, 0.42, 0.72, blink), 'right');
      return;
    }

    if (this.mode === 'Prompt' && this.stepIdx < this.steps.length) {
      const s = this.steps[this.stepIdx];
      TutorialOverlay.drawSpotlightDim(g, sw, sh, s.target.x, s.target.y, s.target.w, s.target.h, 0.70);

      const pulse = 3.0 + 1.5 * Math.sin(this.elapsed * 5.0);
      strokeRoundRect(g, s.target.x - 4, s.target.y - 4, s.target.w + 8, s.target.h + 8, 18, rgb(255, 224, 72), pulse);

      TutorialOverlay.drawPointingHand(g, assets, cfg, s.handX, s.handY, this.elapsed);

      if (s.hint) {
        const pillW = 350;
        const pillH = 44;
        const px = clamp(s.target.cx() - pillW * 0.5, 24, sw - pillW - 24);
        const py = s.target.y > 90 ? s.target.y - pillH - 18 : s.target.y + s.target.h + 18;
        fillRoundRect(g, px, py, pillW, pillH, 16, rgb(255, 232, 74));
        strokeRoundRect(g, px, py, pillW, pillH, 16, rgb(255, 255, 255), 3);
        drawText(g, s.hint, px + pillW * 0.5, py + 10, 20, rgb(35, 30, 15), 'center');
      }
    }
  }
}
