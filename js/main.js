// main.js - Bootstrapper for Santa Trainee HTML5 Canvas Web Port
// Loads assets with progress bar, then immediately starts the silent 6-scene
// PreGameIntroScene. Clicking the final "PLAY" button unlocks Web Audio
// and seamlessly hands off to TitleIntroScene with bgm_title.

import { GameApp } from './GameApp.js';

async function boot() {
  const canvas = document.getElementById('game-canvas');
  const overlay = document.getElementById('loading-overlay');
  const barFill = document.getElementById('loading-bar-fill');
  const statusEl = document.getElementById('loading-status');

  const app = new GameApp(canvas);

  try {
    await app.init((loaded, total) => {
      const pct = total > 0 ? Math.round((loaded / total) * 100) : 100;
      if (barFill) barFill.style.width = `${pct}%`;
      if (statusEl) statusEl.textContent = `Loading assets... (${loaded}/${total})`;
    });

    // Immediately hide loading overlay (no slow fade overlapping Scene 1)
    if (overlay) {
      overlay.classList.add('hidden');
      overlay.style.display = 'none';
    }
    if (canvas) canvas.focus();
    app.render();
    app.start();

    // Helper for QA automation to jump directly into TitleIntro with audio unlocked
    window.__santaStartNow = () => {
      app.audio.unlock();
      app.audio.startBgm(app.assets, 'bgm_title', app.save.data.bgmVolume);
      if (app.currentSceneId === 'PreGameIntro') {
        app.makeContext().enterTitleSeamless();
      }
    };
    window.__santaApp = app;
  } catch (err) {
    console.error('[Boot Error]', err);
    if (statusEl) {
      statusEl.textContent = `Load failed: ${err.message} (Open via START_PREVIEW.bat or GitHub Pages)`;
      statusEl.style.color = '#ff9d9d';
    }
  }
}

boot();
