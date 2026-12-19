// AssetManager.js - 1:1 port of src/core/AssetManager.hpp
// Preloads all images from config/assets.json and stores audio paths for AudioManager.

export class AssetManager {
  constructor() {
    this.images = new Map();
    this.audioPaths = new Map();
    this.missingAssets = [];
  }

  async loadFromConfig(config, onProgress = null) {
    const imgEntries = Object.entries(config.assets?.images || {});
    const audioEntries = Object.entries(config.assets?.audio || {});

    for (const [key, path] of audioEntries) {
      this.audioPaths.set(key, path);
    }

    // Deduplicate identical file paths (e.g. obs_snow_bird & obs_crow -> obs_crow.png)
    const uniquePathToImage = new Map();
    const uniquePaths = [...new Set(imgEntries.map(([, p]) => p))];

    let loaded = 0;
    const total = uniquePaths.length;

    const loadOne = (path) =>
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          uniquePathToImage.set(path, img);
          loaded++;
          if (onProgress) onProgress(loaded, total);
          resolve();
        };
        img.onerror = () => {
          this.missingAssets.push(path);
          console.error(`[AssetManager] Failed to load image: ${path}`);
          loaded++;
          if (onProgress) onProgress(loaded, total);
          resolve();
        };
        img.src = path;
      });

    // Load in batches of 16 for fast, reliable browser loading
    const BATCH = 16;
    for (let i = 0; i < uniquePaths.length; i += BATCH) {
      const slice = uniquePaths.slice(i, i + BATCH);
      await Promise.all(slice.map(loadOne));
    }

    for (const [key, path] of imgEntries) {
      const img = uniquePathToImage.get(path);
      if (img) {
        this.images.set(key, img);
      }
    }

    // Wait briefly for web fonts if available (non-blocking if offline)
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }
  }

  getBitmap(key) {
    return this.images.get(key) || null;
  }

  getAudioPath(key) {
    return this.audioPaths.get(key) || null;
  }
}
