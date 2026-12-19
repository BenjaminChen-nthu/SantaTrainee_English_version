// SaveManager.js - 1:1 port of src/core/SaveManager.hpp
// Persists progress to localStorage (matching save/save_data.json schema).

const STORAGE_KEY = 'santa_trainee_save_en_v1';

function createDefaultSaveData() {
  return {
    selectedCharacter: 'boy',
    selectedLevel: 1,
    bgmVolume: 0.6,
    sfxVolume: 0.8,
    brightness: 1.0,
    tutorialCharSelectDone: false,
    tutorialCutsceneSpaceDone: false,
    tutorialBaseDone: false,
    tutorialMapDone: false,
    tutorialTreeDone: false,
    tutorialWorkshopDone: false,
    tutorialGameplayL1Done: false,
    tutorialSkillEDone: false,
    promptBaseMissionDone: false,
    promptBaseMapDone: false,
    promptBaseTreeDone: false,
    promptBaseWorkshopDone: false,
    promptBaseTwoPlayerDone: false,
    unlockedItemCount: 0,
    lastPromptedTreeStarTier: 0,
    unlockAllLevelsDebug: false,
    levelStars: [0, 0, 0, 0, 0, 0],
    levelNoDamage: [false, false, false, false, false, false],
    unlockedItems: [],
    equippedItem: '',
  };
}

export class SaveManager {
  constructor() {
    this.data = createDefaultSaveData();
    this.quickTestMode = false;
  }

  totalStars() {
    let sum = 0;
    for (const s of this.data.levelStars) {
      sum += Math.max(0, Math.min(3, s | 0));
    }
    return sum;
  }

  isLevel1Cleared() {
    return this.data.levelStars.length > 0 && this.data.levelStars[0] >= 1;
  }

  isAllLevelsMaxStars() {
    if (this.data.levelStars.length < 6) return false;
    return this.data.levelStars.every((s) => s >= 3);
  }

  isLevelUnlocked(levelId) {
    if (levelId <= 1) return true;
    if (this.data.unlockAllLevelsDebug) return true;
    const prevIdx = levelId - 2;
    if (prevIdx >= 0 && prevIdx < this.data.levelStars.length) {
      return this.data.levelStars[prevIdx] >= 1;
    }
    return false;
  }

  isItemUnlocked(id) {
    return this.data.unlockedItems.includes(id);
  }

  unlockItem(id) {
    if (!this.isItemUnlocked(id)) {
      this.data.unlockedItems.push(id);
      let equippable = 0;
      for (const s of this.data.unlockedItems) {
        if (s !== 'christmas_heart') equippable++;
      }
      this.data.unlockedItemCount = equippable;
      if (!this.data.equippedItem && id !== 'christmas_heart') {
        this.data.equippedItem = id;
      }
    }
  }

  isMapUnlocked() {
    return this.data.unlockAllLevelsDebug || this.isLevel1Cleared();
  }

  isTreeUnlocked() {
    return this.data.unlockAllLevelsDebug || this.isLevel1Cleared();
  }

  isWorkshopUnlocked() {
    return this.data.unlockAllLevelsDebug || this.data.unlockedItemCount > 0;
  }

  isTwoPlayerUnlocked() {
    return this.isItemUnlocked('christmas_heart');
  }

  currentReachedStarTier() {
    const ts = this.totalStars();
    let tier = 0;
    for (const t of [3, 6, 9, 12, 15, 18]) {
      if (ts >= t) tier = t;
    }
    return tier;
  }

  applyDefaults(cfg) {
    const ad = cfg.game?.audio_defaults || {};
    this.data = createDefaultSaveData();
    this.data.bgmVolume = ad.bgm_volume ?? 0.6;
    this.data.sfxVolume = ad.sfx_volume ?? 0.8;
    this.data.brightness = ad.brightness ?? 1.0;
  }

  load(cfg) {
    this.applyDefaults(cfg);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this.save();
        return false;
      }
      const root = JSON.parse(raw);
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const minB = cfg.game?.audio_defaults?.min_brightness ?? 0.3;

      this.data.selectedCharacter = root.selected_character || 'boy';
      this.data.selectedLevel = clamp(Number(root.selected_level ?? 1) | 0, 1, 6);
      this.data.bgmVolume = clamp(Number(root.bgm_volume ?? this.data.bgmVolume), 0, 1);
      this.data.sfxVolume = clamp(Number(root.sfx_volume ?? this.data.sfxVolume), 0, 1);
      this.data.brightness = clamp(Number(root.brightness ?? this.data.brightness), minB, 1);

      this.data.tutorialCharSelectDone = Boolean(root.tutorial_char_select_done);
      this.data.tutorialCutsceneSpaceDone = Boolean(root.tutorial_cutscene_space_done);
      this.data.tutorialBaseDone = Boolean(root.tutorial_base_done);
      this.data.tutorialMapDone = Boolean(root.tutorial_map_done);
      this.data.tutorialTreeDone = Boolean(root.tutorial_tree_done);
      this.data.tutorialWorkshopDone = Boolean(root.tutorial_workshop_done);
      this.data.tutorialGameplayL1Done = Boolean(root.tutorial_gameplay_l1_done);
      this.data.tutorialSkillEDone = Boolean(root.tutorial_skill_e_done);

      this.data.promptBaseMissionDone = Boolean(root.prompt_base_mission_done);
      this.data.promptBaseMapDone = Boolean(root.prompt_base_map_done);
      this.data.promptBaseTreeDone = Boolean(root.prompt_base_tree_done);
      this.data.promptBaseWorkshopDone = Boolean(root.prompt_base_workshop_done);
      this.data.promptBaseTwoPlayerDone = Boolean(root.prompt_base_two_player_done);

      this.data.unlockedItemCount = Math.max(0, Number(root.unlocked_item_count ?? 0) | 0);
      this.data.lastPromptedTreeStarTier = Math.max(0, Number(root.last_prompted_tree_star_tier ?? 0) | 0);
      this.data.unlockAllLevelsDebug = this.quickTestMode
        ? Boolean(root.unlock_all_levels_debug)
        : false;
      this.data.equippedItem = root.equipped_item || '';

      if (Array.isArray(root.level_stars) && root.level_stars.length === 6) {
        this.data.levelStars = root.level_stars.map((v) => clamp(Number(v) | 0, 0, 3));
      }
      if (Array.isArray(root.level_no_damage) && root.level_no_damage.length === 6) {
        this.data.levelNoDamage = root.level_no_damage.map((v) => Boolean(v));
      }
      if (Array.isArray(root.unlocked_items)) {
        this.data.unlockedItems = root.unlocked_items.filter((s) => typeof s === 'string' && s.length > 0);
      }
      return true;
    } catch {
      this.save();
      return false;
    }
  }

  save() {
    const payload = {
      selected_character: this.data.selectedCharacter,
      selected_level: this.data.selectedLevel,
      bgm_volume: this.data.bgmVolume,
      sfx_volume: this.data.sfxVolume,
      brightness: this.data.brightness,
      tutorial_char_select_done: this.data.tutorialCharSelectDone,
      tutorial_cutscene_space_done: this.data.tutorialCutsceneSpaceDone,
      tutorial_base_done: this.data.tutorialBaseDone,
      tutorial_map_done: this.data.tutorialMapDone,
      tutorial_tree_done: this.data.tutorialTreeDone,
      tutorial_workshop_done: this.data.tutorialWorkshopDone,
      tutorial_gameplay_l1_done: this.data.tutorialGameplayL1Done,
      tutorial_skill_e_done: this.data.tutorialSkillEDone,
      prompt_base_mission_done: this.data.promptBaseMissionDone,
      prompt_base_map_done: this.data.promptBaseMapDone,
      prompt_base_tree_done: this.data.promptBaseTreeDone,
      prompt_base_workshop_done: this.data.promptBaseWorkshopDone,
      prompt_base_two_player_done: this.data.promptBaseTwoPlayerDone,
      unlocked_item_count: this.data.unlockedItemCount,
      last_prompted_tree_star_tier: this.data.lastPromptedTreeStarTier,
      unlock_all_levels_debug: this.data.unlockAllLevelsDebug,
      level_stars: this.data.levelStars,
      level_no_damage: this.data.levelNoDamage,
      unlocked_items: this.data.unlockedItems,
      equipped_item: this.data.equippedItem,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  reset(cfg) {
    this.applyDefaults(cfg);
    this.save();
  }
}
