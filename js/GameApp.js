// GameApp.js - 1:1 port of src/GameApp.hpp
// Fixed 60 FPS timestep, 1280x720 logical canvas, exact mouse coordinate inverse-mapping,
// left-click only enforcement, browser audio unlock on first gesture, and scene lifecycle.

import { ConfigManager } from './core/ConfigManager.js';
import { AssetManager } from './core/AssetManager.js';
import { SaveManager } from './core/SaveManager.js';
import { AudioManager } from './core/AudioManager.js';
import { TransitionManager } from './core/TransitionManager.js';
import { SettingsOverlay } from './core/SettingsOverlay.js';

import { PreGameIntroScene } from './scenes/PreGameIntroScene.js';
import { TitleIntroScene } from './scenes/TitleIntroScene.js';
import { CharacterSelectScene } from './scenes/CharacterSelectScene.js';
import { StoryCutsceneScene } from './scenes/StoryCutsceneScene.js';
import { BasePlaceholderScene } from './scenes/BasePlaceholderScene.js';
import { LevelSelectScene } from './scenes/LevelSelectScene.js';
import { ItemTreeScene } from './scenes/ItemTreeScene.js';
import { WorkshopScene } from './scenes/WorkshopScene.js';
import { GameplayScene } from './scenes/GameplayScene.js';
import { TwoPlayerControlsScene } from './scenes/TwoPlayerControlsScene.js';
import { TwoPlayerRaceScene } from './scenes/TwoPlayerRaceScene.js';

function createEmptyInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    spaceDown: false,
    spaceJustPressed: false,
    skillJustPressed: false,
    anyArrowPressed: false,

    p1Up: false,
    p1Down: false,
    p1Left: false,
    p1Right: false,
    p1DropJustPressed: false,
    p1SkillJustPressed: false,

    p2Up: false,
    p2Down: false,
    p2Left: false,
    p2Right: false,
    p2DropJustPressed: false,
    p2SkillJustPressed: false,
  };
}

export class GameApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');

    this.config = new ConfigManager();
    this.assets = new AssetManager();
    this.save = new SaveManager();
    this.audio = new AudioManager();
    this.transition = new TransitionManager();
    this.settings = new SettingsOverlay();

    this.currentScene = null;
    this.currentSceneId = 'TitleIntro';
    this.selectedLevelId = 1;
    this.twoPlayerFlow = {
      stage: 'None',
      levelId: 1,
      santaItem: '',
      mrsItem: '',
    };

    this.keysDown = new Set();
    this.prevSpaceDown = false;
    this.prevSkillDown = false;
    this.prevP1DropDown = false;
    this.prevP1SkillDown = false;
    this.prevP2DropDown = false;
    this.prevP2SkillDown = false;
    this.frameInput = createEmptyInput();

    this.lastTimeMs = 0;
    this.accumulator = 0;
    this.running = false;
  }

  createScene(id) {
    switch (id) {
      case 'PreGameIntro':
        return new PreGameIntroScene();
      case 'TitleIntro':
        return new TitleIntroScene();
      case 'CharacterSelect':
        return new CharacterSelectScene();
      case 'StoryCutscene':
        return new StoryCutsceneScene();
      case 'BasePlaceholder':
        return new BasePlaceholderScene();
      case 'LevelSelect':
        return new LevelSelectScene();
      case 'ItemTree':
        return new ItemTreeScene();
      case 'Workshop':
        return new WorkshopScene();
      case 'Gameplay':
        return new GameplayScene();
      case 'TwoPlayerControls':
        return new TwoPlayerControlsScene();
      case 'TwoPlayerRace':
        return new TwoPlayerRaceScene();
      default:
        return new TitleIntroScene();
    }
  }

  makeContext() {
    const app = this;
    return {
      config: this.config,
      assets: this.assets,
      save: this.save,
      audio: this.audio,
      transition: this.transition,
      enterTitleSeamless: () => {
        const c = app.makeContext();
        if (app.currentScene && app.currentScene.onExit) {
          app.currentScene.onExit(c);
        }
        app.currentSceneId = 'TitleIntro';
        app.currentScene = new TitleIntroScene(true);
        if (app.currentScene.onEnter) {
          app.currentScene.onEnter(c);
        }
      },
      requestSceneChange: (nextId) => {
        const dur = app.config.game?.transition?.duration_sec ?? 1.0;
        app.transition.start(dur, () => {
          const c = app.makeContext();
          if (app.currentScene && app.currentScene.onExit) {
            app.currentScene.onExit(c);
          }
          app.currentSceneId = nextId;
          if (nextId === 'BasePlaceholder') {
            app.twoPlayerFlow.stage = 'None';
            app.audio.switchBgm(app.assets, 'bgm_base');
          } else if (nextId === 'LevelSelect') {
            app.audio.switchBgm(app.assets, 'bgm_map');
          } else if (nextId === 'ItemTree') {
            app.audio.switchBgm(app.assets, 'bgm_tree');
          } else if (nextId === 'Workshop' || nextId === 'TwoPlayerControls') {
            app.audio.switchBgm(app.assets, 'bgm_workshop');
          } else if (nextId === 'TwoPlayerRace') {
            const bgmKey = app.config.twoPlayer?.race_rules?.bgm_key ?? 'bgm_two_player';
            app.audio.switchBgm(app.assets, bgmKey);
          } else if (nextId !== 'Gameplay') {
            app.audio.switchBgm(app.assets, 'bgm_title');
          }
          app.currentScene = app.createScene(nextId);
          if (app.currentScene.onEnter) {
            app.currentScene.onEnter(c);
          }
        });
      },
      spaceJustPressed: this.frameInput.spaceJustPressed,
      input: this.frameInput,
      get selectedLevelId() {
        return app.selectedLevelId;
      },
      set selectedLevelId(v) {
        app.selectedLevelId = v;
      },
      twoPlayerFlow: this.twoPlayerFlow,
    };
  }

  canvasCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) * this.config.screenWidth()) / rect.width,
      y: ((clientY - rect.top) * this.config.screenHeight()) / rect.height,
    };
  }

  clearAllKeys() {
    this.keysDown.clear();
    this.prevSpaceDown = false;
    this.prevSkillDown = false;
    this.prevP1DropDown = false;
    this.prevP1SkillDown = false;
    this.prevP2DropDown = false;
    this.prevP2SkillDown = false;
  }

  bindEvents() {
    const unlockOnce = () => {
      this.audio.unlock();
    };

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.running) return;
      const pt = this.canvasCoords(e.clientX, e.clientY);
      this.dispatchEvent({ type: 'mousemove', x: pt.x, y: pt.y });
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.running) return;
      unlockOnce();
      this.canvas.focus();
      const pt = this.canvasCoords(e.clientX, e.clientY);
      const btn = e.button === 0 ? 1 : e.button + 1;
      this.dispatchEvent({ type: 'mousedown', button: btn, x: pt.x, y: pt.y });
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.running) return;
      const pt = this.canvasCoords(e.clientX, e.clientY);
      const btn = e.button === 0 ? 1 : e.button + 1;
      this.dispatchEvent({ type: 'mouseup', button: btn, x: pt.x, y: pt.y });
    });

    window.addEventListener('wheel', (e) => {
      if (!this.running) return;
      const pt = this.canvasCoords(e.clientX, e.clientY);
      this.dispatchEvent({ type: 'wheel', deltaY: e.deltaY, x: pt.x, y: pt.y });
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (!this.running) return;
      unlockOnce();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'NumpadDivide'].includes(e.code)) {
        e.preventDefault();
      }
      const isRepeat = this.keysDown.has(e.code);
      this.keysDown.add(e.code);
      if (!isRepeat) {
        this.dispatchEvent({ type: 'keydown', code: e.code, key: e.key });
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.clearAllKeys();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clearAllKeys();
      } else if (this.audio.unlocked) {
        this.audio.unlock();
      }
    });
  }

  dispatchEvent(ev) {
    if (this.transition.isActive()) return;

    const lockedByTut = Boolean(this.currentScene && this.currentScene.isLockingGlobalButtons && this.currentScene.isLockingGlobalButtons());
    const { consumed, resetTriggered } = this.settings.handleEvent(
      ev,
      lockedByTut,
      this.config,
      this.assets,
      this.save,
      this.audio
    );

    if (resetTriggered && this.currentScene) {
      this.settings.open = false;
      this.twoPlayerFlow.stage = 'None';
      this.selectedLevelId = 1;
      const ctx = this.makeContext();
      if (this.currentScene.onExit) this.currentScene.onExit(ctx);
      this.audio.stopBgm();
      this.currentSceneId = 'PreGameIntro';
      this.currentScene = this.createScene('PreGameIntro');
      if (this.currentScene.onEnter) this.currentScene.onEnter(ctx);
      return;
    }

    if (!consumed && !this.settings.isOpen() && this.currentScene) {
      if (ev.type === 'mousedown' && ev.button !== 1) return;
      const ctx = this.makeContext();
      if (this.currentScene.handleEvent) {
        this.currentScene.handleEvent(ev, ctx);
      }
    }
  }

  updateInputState() {
    if (this.settings.isOpen() || this.transition.isActive()) {
      this.frameInput = createEmptyInput();
      this.prevSpaceDown = false;
      this.prevSkillDown = false;
      this.prevP1DropDown = false;
      this.prevP1SkillDown = false;
      this.prevP2DropDown = false;
      this.prevP2SkillDown = false;
      return;
    }

    const down = (code) => this.keysDown.has(code);
    const inp = this.frameInput;

    inp.up = down('ArrowUp');
    inp.down = down('ArrowDown');
    inp.left = down('ArrowLeft');
    inp.right = down('ArrowRight');
    inp.anyArrowPressed = inp.up || inp.down || inp.left || inp.right;

    const sp = down('Space');
    inp.spaceDown = sp;
    inp.spaceJustPressed = sp && !this.prevSpaceDown;
    this.prevSpaceDown = sp;

    const sk = down('KeyE');
    inp.skillJustPressed = sk && !this.prevSkillDown;
    this.prevSkillDown = sk;

    // 2P Split-Screen Controls
    inp.p1Up = down('KeyW');
    inp.p1Down = down('KeyS');
    inp.p1Left = down('KeyA');
    inp.p1Right = down('KeyD');
    const p1Drop = down('Space');
    inp.p1DropJustPressed = p1Drop && !this.prevP1DropDown;
    this.prevP1DropDown = p1Drop;
    const p1Skill = down('KeyE');
    inp.p1SkillJustPressed = p1Skill && !this.prevP1SkillDown;
    this.prevP1SkillDown = p1Skill;

    inp.p2Up = inp.up;
    inp.p2Down = inp.down;
    inp.p2Left = inp.left;
    inp.p2Right = inp.right;
    const p2Drop = down('Enter') || down('NumpadEnter');
    inp.p2DropJustPressed = p2Drop && !this.prevP2DropDown;
    this.prevP2DropDown = p2Drop;
    const p2Skill = down('Slash') || down('NumpadDivide');
    inp.p2SkillJustPressed = p2Skill && !this.prevP2SkillDown;
    this.prevP2SkillDown = p2Skill;
  }

  async init(onProgress) {
    await this.config.loadAll();
    this.canvas.width = this.config.screenWidth();
    this.canvas.height = this.config.screenHeight();
    document.title = this.config.windowTitle();

    this.save.load(this.config);
    this.selectedLevelId = this.save.data.selectedLevel;

    await this.assets.loadFromConfig(this.config, onProgress);
    this.audio.setBgmVolume(this.save.data.bgmVolume);
    this.audio.setSfxVolume(this.save.data.sfxVolume);
    await this.audio.preloadRaw(this.assets, ['bgm_title', 'bgm_base', 'sfx_click']);

    this.bindEvents();

    const ctx = this.makeContext();
    this.currentSceneId = 'PreGameIntro';
    this.currentScene = this.createScene(this.currentSceneId);
    if (this.currentScene.onEnter) {
      this.currentScene.onEnter(ctx);
    }

    window.__santaApp = this;
    return true;
  }

  start() {
    this.running = true;
    this.lastTimeMs = performance.now();
    this.accumulator = 0;

    const fixedDt = 1.0 / this.config.fps();

    const loop = (nowMs) => {
      if (!this.running) return;
      const elapsed = Math.min(0.1, Math.max(0, (nowMs - this.lastTimeMs) / 1000));
      this.lastTimeMs = nowMs;
      this.accumulator += elapsed;

      while (this.accumulator >= fixedDt) {
        this.step(fixedDt);
        this.accumulator -= fixedDt;
      }

      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  step(dt) {
    this.updateInputState();
    this.settings.update(dt);
    this.transition.update(dt);
    if (!this.settings.isOpen() && this.currentScene) {
      const ctx = this.makeContext();
      if (this.currentScene.update) {
        this.currentScene.update(dt, ctx);
      }
    }
  }

  render() {
    const W = this.config.screenWidth();
    const H = this.config.screenHeight();
    const g = this.g;

    g.fillStyle = 'rgb(10, 18, 36)';
    g.fillRect(0, 0, W, H);

    const ctx = this.makeContext();
    if (this.currentScene && this.currentScene.render) {
      this.currentScene.render(g, ctx);
    }

    const hideGear = Boolean(this.currentScene && this.currentScene.hideGlobalSettingsButton && this.currentScene.hideGlobalSettingsButton());
    const lockedByTut = Boolean(this.currentScene && this.currentScene.isLockingGlobalButtons && this.currentScene.isLockingGlobalButtons());
    if (!hideGear) {
      this.settings.renderTopLeftButton(g, this.config, lockedByTut);
    }
    this.settings.renderModal(g, this.config, this.save);

    this.transition.render(g, W, H);
    SettingsOverlay.renderBrightnessOverlay(g, this.config, this.save);
  }
}
