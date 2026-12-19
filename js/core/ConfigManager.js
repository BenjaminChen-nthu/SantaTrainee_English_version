// ConfigManager.js - 1:1 port of src/core/ConfigManager.hpp
// Loads all config/*.json files at runtime without hardcoding.

function parseLenientJson(text) {
  // Strip UTF-8 BOM and trailing commas before } or ] (matches SimpleJson.hpp tolerance)
  const cleaned = text
    .replace(/^\uFEFF/, '')
    .replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(cleaned);
}

async function fetchJson(path) {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Failed to load ${path}: HTTP ${res.status}`);
  }
  const text = await res.text();
  return parseLenientJson(text);
}

export class ConfigManager {
  constructor() {
    this.game = {};
    this.assets = {};
    this.levels = {};
    this.items = {};
    this.twoPlayer = {};
    this.dialogueBaseMap = {};
    this.dialogueL1Tutorial = {};
    this.introDialogue = [];
    this.twoPlayerIntroDialogue = [];
  }

  async loadAll() {
    const [
      game,
      assets,
      levels,
      items,
      twoPlayer,
      dialogueBaseMap,
      dialogueL1Tutorial,
      dialogueIntro,
      dialogueTwoPlayer,
    ] = await Promise.all([
      fetchJson('config/game_config.json'),
      fetchJson('config/assets.json'),
      fetchJson('config/levels.json'),
      fetchJson('config/items.json'),
      fetchJson('config/two_player.json'),
      fetchJson('config/dialogue_base_map.json'),
      fetchJson('config/dialogue_l1_tutorial.json'),
      fetchJson('config/dialogue_intro.json'),
      fetchJson('config/dialogue_two_player.json'),
    ]);

    this.game = game || {};
    this.assets = assets || {};
    this.levels = levels || {};
    this.items = items || {};
    this.twoPlayer = twoPlayer || {};
    this.dialogueBaseMap = dialogueBaseMap || {};
    this.dialogueL1Tutorial = dialogueL1Tutorial || {};

    this.introDialogue = Array.isArray(dialogueIntro?.lines)
      ? dialogueIntro.lines.map((ln) => ({
          speaker: ln.speaker ?? 'santa',
          name: ln.name ?? '',
          text: ln.text ?? '',
        }))
      : [];

    this.twoPlayerIntroDialogue = Array.isArray(dialogueTwoPlayer?.intro)
      ? dialogueTwoPlayer.intro.map((ln) => ({
          speaker: ln.speaker ?? 'Santa',
          name: ln.speaker ?? 'Santa',
          text: ln.text ?? '',
        }))
      : [];

    return true;
  }

  screenWidth() {
    return this.game?.window?.width ?? 1280;
  }

  screenHeight() {
    return this.game?.window?.height ?? 720;
  }

  fps() {
    return this.game?.window?.fps ?? 60;
  }

  windowTitle() {
    return this.game?.window?.title ?? 'Santa Trainee';
  }
}
