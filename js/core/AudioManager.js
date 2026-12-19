// AudioManager.js - 1:1 port of src/core/AudioManager.hpp
// Uses Web Audio API (fetch + decodeAudioData + looping AudioBufferSourceNode) for BOTH
// BGM and SFX, with preloaded raw ArrayBuffers for instant BGM start, automatic AudioContext
// resume before node start, and self-healing retry on any user gesture.

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.unlocked = false;

    this.bgmVol = 0.6;
    this.sfxVol = 0.8;

    this.currentBgmKey = '';
    this.bgmSource = null;
    this.bgmGain = null;
    this.rawAudioCache = new Map();
    this.bgmBufferCache = new Map();
    this.bgmPendingDecode = new Map();
    this._bgmRequestId = 0;

    this.pendingBgmKey = '';
    this.pendingAssets = null;

    this.sfxBufferCache = new Map();
    this.sfxPendingDecode = new Map();
    this.lastSfxTime = new Map();
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    return this.ctx;
  }

  // Pre-fetch raw MP3 bytes during loading screen (before intro video starts)
  // so bgm_title & bgm_base start instantly without competing with video streaming.
  async preloadRaw(assets, keys) {
    await Promise.all(
      keys.map(async (key) => {
        if (this.rawAudioCache.has(key)) return;
        const path = assets.getAudioPath(key);
        if (!path) return;
        try {
          const r = await fetch(path);
          if (r.ok) {
            const buf = await r.arrayBuffer();
            this.rawAudioCache.set(key, buf);
          }
        } catch (err) {
          console.warn(`[AudioManager] Preload failed (${key}):`, err);
        }
      })
    );
  }

  unlock() {
    const ctx = this.ensureContext();
    this.unlocked = true;

    const resumePromise =
      ctx && ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve();

    resumePromise.then(() => {
      if (this.pendingBgmKey && this.pendingAssets) {
        const key = this.pendingBgmKey;
        const assets = this.pendingAssets;
        this.pendingBgmKey = '';
        this._playBgmBuffer(assets, key);
      } else if (
        this.currentBgmKey &&
        this.pendingAssets &&
        !this.bgmSource &&
        !this.bgmPendingDecode.has(this.currentBgmKey)
      ) {
        // Self-heal if a previous BGM attempt was dropped while suspended
        this._playBgmBuffer(this.pendingAssets, this.currentBgmKey);
      }
    });
  }

  startBgm(assets, key, volume) {
    this.bgmVol = Math.max(0, Math.min(1, volume));
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.bgmVol;
    }

    if (this.currentBgmKey === key && (this.bgmSource || this.bgmPendingDecode.has(key))) {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended' && this.unlocked) {
        ctx.resume().catch(() => {});
      }
      return;
    }

    this.pendingAssets = assets;
    if (!this.unlocked) {
      this.stopBgm();
      this.currentBgmKey = key;
      this.pendingBgmKey = key;
      return;
    }

    this._playBgmBuffer(assets, key);
  }

  async _getAudioBuffer(assets, key, bufferCache, pendingMap) {
    if (bufferCache.has(key)) {
      return bufferCache.get(key);
    }
    if (pendingMap.has(key)) {
      return pendingMap.get(key);
    }
    const path = assets.getAudioPath(key);
    const ctx = this.ensureContext();
    if (!path || !ctx) return null;

    const promise = (async () => {
      try {
        let rawBuf;
        if (this.rawAudioCache.has(key)) {
          // Slice a fresh copy because decodeAudioData detaches the ArrayBuffer
          rawBuf = this.rawAudioCache.get(key).slice(0);
        } else {
          const r = await fetch(path);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          rawBuf = await r.arrayBuffer();
        }
        const decoded = await ctx.decodeAudioData(rawBuf);
        bufferCache.set(key, decoded);
        pendingMap.delete(key);
        return decoded;
      } catch (err) {
        console.warn(`[AudioManager] Audio load/decode failed (${key}):`, err);
        pendingMap.delete(key);
        return null;
      }
    })();

    pendingMap.set(key, promise);
    return promise;
  }

  _playBgmBuffer(assets, key) {
    const path = assets.getAudioPath(key);
    if (!path) return;

    this._stopBgmNodes();
    this.currentBgmKey = key;
    this.pendingBgmKey = '';
    this.pendingAssets = assets;
    const reqId = ++this._bgmRequestId;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const startWithBuffer = async (buffer) => {
      if (!buffer || reqId !== this._bgmRequestId || this.currentBgmKey !== key) {
        return;
      }
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {}
      }
      if (reqId !== this._bgmRequestId || this.currentBgmKey !== key) {
        return;
      }
      this._stopBgmNodes();
      try {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = this.bgmVol;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        this.bgmSource = src;
        this.bgmGain = gain;
      } catch (err) {
        console.warn(`[AudioManager] BGM start failed (${key}):`, err);
        this.pendingBgmKey = key;
        this.pendingAssets = assets;
      }
    };

    const cached = this.bgmBufferCache.get(key);
    if (cached) {
      startWithBuffer(cached);
    } else {
      this._getAudioBuffer(assets, key, this.bgmBufferCache, this.bgmPendingDecode)
        .then(startWithBuffer);
    }
  }

  _stopBgmNodes() {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop(0);
        this.bgmSource.disconnect();
      } catch {}
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      try {
        this.bgmGain.disconnect();
      } catch {}
      this.bgmGain = null;
    }
  }

  switchBgm(assets, key) {
    this.startBgm(assets, key, this.bgmVol);
  }

  stopBgm() {
    this._bgmRequestId++;
    this._stopBgmNodes();
    this.currentBgmKey = '';
    this.pendingBgmKey = '';
  }

  setBgmVolume(v) {
    this.bgmVol = Math.max(0, Math.min(1, v));
    if (this.bgmGain) {
      this.bgmGain.gain.value = this.bgmVol;
    }
  }

  setSfxVolume(v) {
    this.sfxVol = Math.max(0, Math.min(1, v));
  }

  playSfx(assets, key, gainMult = 1.0) {
    if (this.sfxVol <= 0.001) return;
    if (!this.unlocked) return;

    const now = performance.now() * 0.001;
    const prev = this.lastSfxTime.get(key);
    if (prev !== undefined && now - prev < 0.045) {
      return;
    }
    this.lastSfxTime.set(key, now);

    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const gainVal = Math.max(0, Math.min(1.85, this.sfxVol * gainMult));
    const cached = this.sfxBufferCache.get(key);
    if (cached) {
      this._triggerBuffer(ctx, cached, gainVal);
    } else {
      this._getAudioBuffer(assets, key, this.sfxBufferCache, this.sfxPendingDecode).then((decoded) => {
        if (decoded && this.unlocked) {
          this._triggerBuffer(ctx, decoded, gainVal);
        }
      });
    }
  }

  _triggerBuffer(ctx, buffer, gainVal) {
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = gainVal;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
    } catch {}
  }

  shutdown() {
    this.stopBgm();
  }
}
