/**
 * game.js — 20-level state machine, simulation loop, star ratings, objectives & persistence.
 */
(function (FT) {
  'use strict';

  const STORAGE_KEY_V2 = 'farm_tactician_save_v2';
  const STORAGE_KEY_V1 = 'farm_tactician_save_v1';

  const STATES = {
    MAIN_MENU: 'MAIN_MENU',
    INSTRUCTIONS: 'INSTRUCTIONS',
    LEVEL_SELECT: 'LEVEL_SELECT',
    LEVEL_INTRO: 'LEVEL_INTRO',
    COUNTDOWN: 'COUNTDOWN',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
    RESTART: 'RESTART'
  };

  class FarmGame {
    constructor(soundManager) {
      this.sound = soundManager;
      this.grid = new FT.FarmGrid();
      this.state = STATES.MAIN_MENU;
      this.currentLevelId = 1;
      this.levelConfig = FT.LEVELS[1];

      // Active gameplay resources
      this.water = 0;
      this.maxWater = 0;
      this.refillWaterAdded = 0;
      this.coins = 0;
      this.score = 0;
      this.cropPointsEarned = 0;
      this.penaltyPoints = 0;
      this.harvestedCount = 0;
      this.harvestedByCrop = {};
      this.failedCrops = 0;
      this.repairsCount = 0;
      this.timeRemaining = 120;
      this.elapsed = 0;
      this.tankValveOpen = true;

      // Water accounting
      this.waterUsedByCrops = 0;
      this.waterUsedByChannels = 0;
      this.waterWastedByLeaks = 0;

      // Upgrades
      this.upgrades = {
        efficiency: 0,
        fertilizer: 0,
        sealant: 0,
        refill: 0
      };

      // Weather & Hazards
      this.weatherState = 'normal'; // 'normal' | 'sunny' | 'rain_warning' | 'rain' | 'heatwave_warning' | 'heatwave'
      this.heatwaveState = 'normal'; // legacy alias ('normal' | 'warning' | 'active')
      this.leakCooldown = Infinity;
      this.lowWaterWarned = false;

      // Selection & interaction
      this.selectedTool = 'wheat';
      this.hoverTile = null;

      // Tutorial (Level 1)
      this.tutorialDismissed = false;
      this.tutorialProgress = {
        selectedCrop: false,
        plantedCrop: false,
        placedChannel: false,
        harvestedCrop: false
      };

      // Countdown
      this.countdownTimer = 0;
      this.lastCountdownNum = 4;

      // Visual effects
      this.particles = [];
      this.floatingTexts = [];
      this.ambientTime = 0;
      this.confetti = [];

      // Final breakdown cache
      this.lastSummary = null;

      // Persistent save data
      this.saveData = this._loadSave();
      this.sound.setMuted(this.saveData.soundMuted);

      this.onStateChange = null;
      this.onHudSync = null;
      this.onAlert = null;
    }

    _defaultSave() {
      return {
        highestUnlockedLevel: 1,
        completedLevels: {},
        bestScorePerLevel: {},
        bestStarsPerLevel: {},
        bestEfficiencyPerLevel: {},
        totalStars: 0,
        highScore: 0,
        bestHarvest: 0,
        bestEfficiency: 0,
        soundMuted: false,
        settings: { showTooltips: true }
      };
    }

    _loadSave() {
      try {
        const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
        if (rawV2) {
          const p = JSON.parse(rawV2);
          const save = Object.assign(this._defaultSave(), p);
          save.highestUnlockedLevel = Math.max(
            1,
            Math.min(FT.TOTAL_LEVELS, Number(save.highestUnlockedLevel) || 1)
          );
          save.completedLevels = save.completedLevels || {};
          save.bestScorePerLevel = save.bestScorePerLevel || {};
          save.bestStarsPerLevel = save.bestStarsPerLevel || {};
          save.bestEfficiencyPerLevel = save.bestEfficiencyPerLevel || {};
          save.totalStars = this._sumStars(save.bestStarsPerLevel);
          save.soundMuted = Boolean(save.soundMuted);
          return save;
        }

        // Migrate v1 save if present
        const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
        if (rawV1) {
          const v1 = JSON.parse(rawV1);
          const save = this._defaultSave();
          save.highScore = Number(v1.highScore) || 0;
          save.bestHarvest = Number(v1.bestHarvest) || 0;
          save.bestEfficiency = Number(v1.bestEfficiency) || 0;
          save.soundMuted = Boolean(v1.soundMuted);
          if (v1.level2Unlocked) {
            save.highestUnlockedLevel = 2;
            save.completedLevels['1'] = true;
            save.bestStarsPerLevel['1'] = 2;
            save.totalStars = 2;
          }
          return save;
        }
      } catch (e) {
        // Ignore storage errors
      }
      return this._defaultSave();
    }

    _sumStars(starsMap) {
      let sum = 0;
      for (const k of Object.keys(starsMap || {})) {
        sum += Number(starsMap[k]) || 0;
      }
      return sum;
    }

    _persistSave() {
      try {
        this.saveData.totalStars = this._sumStars(this.saveData.bestStarsPerLevel);
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(this.saveData));
      } catch (e) {
        // Ignore storage errors
      }
    }

    isLevelUnlocked(levelId) {
      return levelId >= 1 && levelId <= this.saveData.highestUnlockedLevel;
    }

    isLevelCompleted(levelId) {
      return Boolean(this.saveData.completedLevels[String(levelId)]);
    }

    getCompletedCount() {
      let count = 0;
      for (let i = 1; i <= FT.TOTAL_LEVELS; i++) {
        if (this.isLevelCompleted(i)) count++;
      }
      return count;
    }

    resetProgress() {
      const muted = this.saveData.soundMuted;
      this.saveData = this._defaultSave();
      this.saveData.soundMuted = muted;
      this._persistSave();
      this._emitHudSync();
    }

    toggleSound() {
      const next = !this.sound.isMuted();
      this.sound.setMuted(next);
      this.saveData.soundMuted = next;
      this._persistSave();
      if (!next) this.sound.playClick();
      return next;
    }

    toggleValve() {
      if (this.state !== STATES.PLAYING || !this.levelConfig.hasValveControl) return false;
      this.tankValveOpen = !this.tankValveOpen;
      this.grid.recalculateNetwork(this.water, this.tankValveOpen);
      this.sound.playClick();
      this._alert(
        this.tankValveOpen
          ? '🚰 Tank Valve OPEN — pipe water flowing.'
          : '🔒 Tank Valve CLOSED — saving tank water!'
      );
      this._emitHudSync();
      return true;
    }

    setState(nextState) {
      this.state = nextState;
      if (this.onStateChange) {
        this.onStateChange(nextState, this);
      }
    }

    openLevelSelect() {
      this.sound.playClick();
      this.setState(STATES.LEVEL_SELECT);
    }

    openInstructions() {
      this.sound.playClick();
      this.setState(STATES.INSTRUCTIONS);
    }

    openMainMenu() {
      this.sound.playClick();
      this.particles = [];
      this.floatingTexts = [];
      this.confetti = [];
      this.setState(STATES.MAIN_MENU);
    }

    selectLevel(levelId) {
      const id = Number(levelId);
      if (!FT.LEVELS[id] || !this.isLevelUnlocked(id)) {
        this.sound.playWarning();
        return false;
      }
      this.sound.playClick();
      this._setupLevel(id);
      this.setState(STATES.LEVEL_INTRO);
      return true;
    }

    startLevelFromIntro() {
      this.sound.playClick();
      this._beginCountdown();
    }

    restartCurrentLevel() {
      this.sound.playClick();
      this.setState(STATES.RESTART);
      this._setupLevel(this.currentLevelId);
      this._beginCountdown();
    }

    pauseGame() {
      if (this.state !== STATES.PLAYING) return;
      this.sound.playClick();
      this.setState(STATES.PAUSED);
    }

    resumeGame() {
      if (this.state !== STATES.PAUSED) return;
      this.sound.playClick();
      this.setState(STATES.PLAYING);
    }

    _setupLevel(levelId) {
      const cfg = FT.LEVELS[levelId] || FT.LEVELS[1];
      this.currentLevelId = cfg.id;
      this.levelConfig = cfg;
      this.grid.init(cfg);

      this.water = cfg.startingWater;
      this.maxWater = cfg.maxWater;
      this.refillWaterAdded = 0;
      this.coins = cfg.startingCoins;
      this.score = 0;
      this.cropPointsEarned = 0;
      this.penaltyPoints = 0;
      this.harvestedCount = 0;
      this.harvestedByCrop = {};
      for (const k of Object.keys(FT.CROPS)) this.harvestedByCrop[k] = 0;
      this.failedCrops = 0;
      this.repairsCount = 0;
      this.timeRemaining = cfg.duration;
      this.elapsed = 0;
      this.tankValveOpen = true;

      this.waterUsedByCrops = 0;
      this.waterUsedByChannels = 0;
      this.waterWastedByLeaks = 0;

      this.upgrades = {
        efficiency: 0,
        fertilizer: 0,
        sealant: 0,
        refill: 0
      };

      this.weatherState = cfg.weatherMode === 'sunny' ? 'sunny' : 'normal';
      this.heatwaveState = 'normal';
      this.leakCooldown = cfg.hasLeaks ? (cfg.leakInterval ? cfg.leakInterval[0] : 18) : Infinity;
      this.lowWaterWarned = false;

      this.selectedTool = cfg.availableCrops[0];
      this.hoverTile = null;
      this.tutorialDismissed = false;
      this.tutorialProgress = {
        selectedCrop: true,
        plantedCrop: false,
        placedChannel: false,
        harvestedCrop: false
      };

      this.particles = [];
      this.floatingTexts = [];
      this.confetti = [];
      this.lastSummary = null;

      this.grid.recalculateNetwork(this.water, this.tankValveOpen);
      this._emitHudSync();
    }

    _beginCountdown() {
      this.countdownTimer = 2.4;
      this.lastCountdownNum = 4;
      this.setState(STATES.COUNTDOWN);
    }

    setTool(toolId) {
      if (this.selectedTool === toolId) return;
      this.selectedTool = toolId;
      this.sound.playClick();
      if (this.levelConfig.availableCrops.includes(toolId)) {
        this.tutorialProgress.selectedCrop = true;
      }
      this._emitHudSync();
    }

    dismissTutorial() {
      this.tutorialDismissed = true;
      this.sound.playClick();
      this._emitHudSync();
    }

    getCurrentTutorialStep() {
      if (this.currentLevelId !== 1 || this.tutorialDismissed) return null;
      const steps = this.levelConfig.tutorialSteps;
      if (!steps) return null;
      if (!this.tutorialProgress.plantedCrop) return steps[1];
      if (!this.tutorialProgress.placedChannel) return steps[2];
      if (!this.tutorialProgress.harvestedCrop) return steps[3];
      return null;
    }

    getUpgradeCost(upgradeId) {
      const up = FT.UPGRADES[upgradeId];
      if (!up) return Infinity;
      const lvl = this.upgrades[upgradeId] || 0;
      return up.baseCost + lvl * up.costStep;
    }

    buyUpgrade(upgradeId) {
      if (this.state !== STATES.PLAYING || !this.levelConfig.hasUpgrades) return false;
      const up = FT.UPGRADES[upgradeId];
      if (!up) return false;

      const curLvl = this.upgrades[upgradeId] || 0;
      if (curLvl >= up.maxLevel) {
        this._alert('Upgrade already maxed!');
        return false;
      }

      const cost = this.getUpgradeCost(upgradeId);
      if (this.coins < cost) {
        this.sound.playWarning();
        this._alert(`Need ${cost} coins for ${up.name}!`);
        return false;
      }

      this.coins -= cost;
      this.upgrades[upgradeId] = curLvl + 1;
      this.sound.playUpgrade();

      if (upgradeId === 'sealant') {
        const sealed = this.grid.sealAllLeaks();
        this.repairsCount += sealed;
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);
        this._alert(sealed > 0 ? `Sealed ${sealed} leaks & reinforced pipes!` : 'Pipes reinforced against leaks!');
      } else if (upgradeId === 'refill') {
        const prevWater = this.water;
        this.water = Math.min(this.maxWater, this.water + up.waterGain);
        this.refillWaterAdded += this.water - prevWater;
        this.lowWaterWarned = false;
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);
        this._alert(`+${Math.round(this.water - prevWater)} L Water Added!`);
      } else {
        this._alert(`${up.name} Lv.${this.upgrades[upgradeId]} active!`);
      }

      this._emitHudSync();
      return true;
    }

    handleTileClick(col, row, cellCenterFn) {
      if (this.state !== STATES.PLAYING) return false;
      const tile = this.grid.getTile(col, row);
      if (!tile) return false;

      const pos = cellCenterFn ? cellCenterFn(col, row) : { x: 0, y: 0 };

      // 1. Mature crops are always 1-click harvestable
      if (tile.type === 'crop' && !tile.withered && tile.progress >= 1) {
        return this._performHarvest(col, row, pos);
      }

      // 2. Repair leaking channels with Repair or Channel tool
      if (
        tile.type === 'channel' &&
        tile.leaking &&
        (this.selectedTool === 'repair' || this.selectedTool === 'channel')
      ) {
        return this._performRepair(col, row, pos);
      }

      // 3. Tool-specific actions
      if (this.selectedTool === 'channel') {
        if (tile.type !== 'empty') {
          this._spawnFloatingText(pos.x, pos.y - 10, 'Plot occupied', '#ffe599');
          return false;
        }
        const cost = this.levelConfig.channelCost;
        if (this.coins < cost) {
          this.sound.playWarning();
          this._spawnFloatingText(pos.x, pos.y - 10, `Need ${cost}🪙`, '#ff6b6b');
          return false;
        }
        this.coins -= cost;
        this.grid.placeChannel(col, row);
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);
        this.tutorialProgress.placedChannel = true;

        const placed = this.grid.getTile(col, row);
        if (placed.connected) {
          this.sound.playWater();
          this._spawnParticles(pos.x, pos.y, '#4cc9f0', 10, 'water');
        } else {
          this.sound.playClick();
          this._spawnParticles(pos.x, pos.y, '#b08968', 7, 'dust');
        }
        this._emitHudSync();
        return true;
      }

      if (this.selectedTool === 'remove') {
        const res = this.grid.removeTile(col, row);
        if (!res) {
          this._spawnFloatingText(pos.x, pos.y - 10, 'Cannot remove', '#ffd166');
          return false;
        }
        if (res.removedType === 'channel') {
          const refund = this.levelConfig.channelRefund || 0;
          this.coins += refund;
          this._spawnFloatingText(pos.x, pos.y - 12, `+${refund}🪙`, '#ffd166');
        } else {
          this._spawnFloatingText(pos.x, pos.y - 12, 'Cleared', '#d8f3dc');
        }
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);
        this.sound.playClick();
        this._spawnParticles(pos.x, pos.y, '#a98467', 8, 'dust');
        this._emitHudSync();
        return true;
      }

      if (this.selectedTool === 'repair') {
        if (tile.type === 'channel' && tile.leaking) {
          return this._performRepair(col, row, pos);
        }
        this._spawnFloatingText(pos.x, pos.y - 10, 'No leak here', '#bde0fe');
        return false;
      }

      if (this.selectedTool === 'harvest') {
        if (tile.type === 'crop' && !tile.withered) {
          const pct = Math.round(tile.progress * 100);
          this._spawnFloatingText(pos.x, pos.y - 12, `Growing ${pct}%`, '#fff3b0');
        }
        return false;
      }

      // 4. Planting a crop
      const crop = FT.CROPS[this.selectedTool];
      if (crop) {
        if (!this.levelConfig.availableCrops.includes(crop.id)) return false;
        if (tile.type !== 'empty') {
          if (tile.type === 'crop' && tile.withered) {
            this._spawnFloatingText(pos.x, pos.y - 10, 'Clear with Remove!', '#ff8fa3');
          } else if (tile.type === 'crop') {
            const pct = Math.round(tile.progress * 100);
            this._spawnFloatingText(pos.x, pos.y - 10, `${cropLabel(tile.cropId)} ${pct}%`, '#fff3b0');
          } else {
            this._spawnFloatingText(pos.x, pos.y - 10, 'Empty soil only', '#ffe599');
          }
          return false;
        }
        if (this.coins < crop.cost) {
          this.sound.playWarning();
          this._spawnFloatingText(pos.x, pos.y - 10, `Need ${crop.cost}🪙`, '#ff6b6b');
          return false;
        }
        this.coins -= crop.cost;
        this.grid.plantCrop(col, row, crop.id, this.levelConfig.hasCropRotation);
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);

        const plantedTile = this.grid.getTile(col, row);
        if (this.weatherState === 'rain' || (plantedTile.connected && this.water > 0)) {
          plantedTile.hydration = 52;
          plantedTile.waterStatus = 'yellow';
        } else {
          plantedTile.hydration = 10;
          plantedTile.waterStatus = 'red';
        }
        this.tutorialProgress.plantedCrop = true;
        this.sound.playPlant();
        this._spawnParticles(pos.x, pos.y, '#7f5539', 10, 'dust');

        if (plantedTile.rotationFatigue) {
          this._spawnFloatingText(pos.x, pos.y - 14, 'Repeat crop! -40% spd', '#ff9f1c');
        } else if (plantedTile.rotationBonus) {
          this._spawnFloatingText(pos.x, pos.y - 14, 'Rotated! +15% pts', '#80ed99');
        } else {
          this._spawnFloatingText(pos.x, pos.y - 14, `-${crop.cost}🪙`, '#ffe599');
        }
        this._emitHudSync();
        return true;
      }

      return false;
    }

    _performHarvest(col, row, pos) {
      const harvest = this.grid.harvestCrop(col, row);
      if (!harvest) return false;

      const crop = FT.CROPS[harvest.cropId];
      const optimalBonus = harvest.optimalRatio >= 0.7 ? Math.round(crop.rewardScore * 0.15) : 0;
      const rotationDelta = harvest.rotationFatigue
        ? -Math.round(crop.rewardScore * 0.25)
        : harvest.rotationBonus
        ? Math.round(crop.rewardScore * 0.15)
        : 0;
      const gainedScore = Math.max(10, crop.rewardScore + optimalBonus + rotationDelta);
      const gainedCoins = crop.rewardCoins;

      this.score += gainedScore;
      this.cropPointsEarned += gainedScore;
      this.coins += gainedCoins;
      this.harvestedCount += 1;
      this.harvestedByCrop[harvest.cropId] = (this.harvestedByCrop[harvest.cropId] || 0) + 1;
      this.tutorialProgress.harvestedCrop = true;

      this.grid.recalculateNetwork(this.water, this.tankValveOpen);
      this.sound.playHarvest();
      this._spawnParticles(pos.x, pos.y, crop.color, 16, 'harvest');
      this._spawnFloatingText(pos.x, pos.y - 14, `+${gainedScore} pts  +${gainedCoins}🪙`, '#fff3b0');

      this._checkObjectiveReached();
      this._emitHudSync();
      return true;
    }

    _performRepair(col, row, pos) {
      const repairCost = this.levelConfig.repairCost || 8;
      if (this.coins < repairCost) {
        this.sound.playWarning();
        this._spawnFloatingText(pos.x, pos.y - 10, `Need ${repairCost}🪙`, '#ff6b6b');
        return false;
      }
      this.coins -= repairCost;
      this.grid.repairChannel(col, row);
      this.repairsCount += 1;
      this.grid.recalculateNetwork(this.water, this.tankValveOpen);
      this.sound.playRepair();
      this._spawnParticles(pos.x, pos.y, '#4cc9f0', 14, 'sparkle');
      this._spawnFloatingText(pos.x, pos.y - 14, `Repaired -${repairCost}🪙`, '#90e0ef');
      this._checkObjectiveReached();
      this._emitHudSync();
      return true;
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.08);
      this.ambientTime += clampedDt;

      this._updateParticles(clampedDt);
      this._updateFloatingTexts(clampedDt);
      this._updateConfetti(clampedDt);

      if (this.state === STATES.COUNTDOWN) {
        this.countdownTimer -= clampedDt;
        const num = Math.ceil(this.countdownTimer / 0.7);
        if (num !== this.lastCountdownNum && num >= 1 && num <= 3) {
          this.lastCountdownNum = num;
          this.sound.playCountdown(false);
        }
        if (this.countdownTimer <= 0) {
          this.sound.playCountdown(true);
          this.setState(STATES.PLAYING);
        }
        return;
      }

      if (this.state !== STATES.PLAYING) return;

      this.elapsed += clampedDt;
      this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);

      this._updateWeather();
      this._updateLeaks(clampedDt);
      this._simulateFarm(clampedDt);

      if (this._checkObjectiveReached()) return;

      if (this.timeRemaining <= 0) {
        this._handleTimeExpired();
        return;
      }

      this._emitHudSync();
    }

    _updateWeather() {
      const cfg = this.levelConfig;
      let nextWeather = cfg.weatherMode === 'sunny' ? 'sunny' : 'normal';

      if (cfg.hasHeatwave) {
        for (const win of cfg.heatwaveWindows) {
          if (this.elapsed >= win.start && this.elapsed <= win.end) {
            nextWeather = 'heatwave';
            break;
          }
          if (this.elapsed >= win.warnAt && this.elapsed < win.start) {
            nextWeather = 'heatwave_warning';
            break;
          }
        }
      }

      if (nextWeather === 'normal' && cfg.hasRain) {
        for (const win of cfg.rainWindows) {
          if (this.elapsed >= win.start && this.elapsed <= win.end) {
            nextWeather = 'rain';
            break;
          }
          if (this.elapsed >= win.warnAt && this.elapsed < win.start) {
            nextWeather = 'rain_warning';
            break;
          }
        }
      }

      if (nextWeather !== this.weatherState) {
        this.weatherState = nextWeather;
        if (nextWeather === 'heatwave_warning') {
          this.sound.playWarning();
          this._alert('☀️ HEATWAVE INCOMING in 4s! Water demand rises +45%!');
        } else if (nextWeather === 'heatwave') {
          this.sound.playWarning();
          this._alert('🔥 HEATWAVE ACTIVE! Keep priority crops Green!');
        } else if (nextWeather === 'rain_warning') {
          this.sound.playClick();
          this._alert('🌦️ RAIN CLOUDS APPROACHING! Close Tank Valve when rain hits!');
        } else if (nextWeather === 'rain') {
          this.sound.playWater();
          this._alert('🌧️ RAINFALL! Crops hydrate naturally — close Tank Valve to save water!');
        } else {
          this._alert('🌤️ Weather cleared.');
        }
      }

      this.heatwaveState =
        this.weatherState === 'heatwave'
          ? 'active'
          : this.weatherState === 'heatwave_warning'
          ? 'warning'
          : 'normal';
    }

    _updateLeaks(dt) {
      if (!this.levelConfig.hasLeaks || this.upgrades.sealant > 0) return;
      this.leakCooldown -= dt;
      if (this.leakCooldown <= 0) {
        const [minI, maxI] = this.levelConfig.leakInterval;
        this.leakCooldown = minI + Math.random() * (maxI - minI);
        const leakedTile = this.grid.triggerRandomLeak(this.levelConfig.maxActiveLeaks);
        if (leakedTile) {
          this.grid.recalculateNetwork(this.water, this.tankValveOpen);
          this.sound.playWarning();
          this._alert('🔧 Pipe Leak detected! Repair it with the Wrench!');
        }
      }
    }

    _simulateFarm(dt) {
      const cfg = this.levelConfig;
      const efficiencyMult = Math.max(0.5, 1 - this.upgrades.efficiency * 0.2);
      const fertilizerMult = 1 + this.upgrades.fertilizer * 0.25;

      const isRain = this.weatherState === 'rain';
      const isHeat = this.weatherState === 'heatwave';
      const isSunny = this.weatherState === 'sunny';
      const weatherWaterMult = isHeat ? cfg.heatwaveMultiplier : isSunny ? cfg.sunnyMultiplier : 1;

      const net = this.grid.recalculateNetwork(this.water, this.tankValveOpen);

      // Rain gently replenishes tank slightly (+0.45 L/s)
      if (isRain && this.water < this.maxWater) {
        const gained = Math.min(this.maxWater - this.water, 0.45 * dt);
        this.water += gained;
        this.refillWaterAdded += gained;
      }

      // 1. Channel upkeep + leak waste (only when tankValveOpen and tank has water)
      if (this.water > 0 && this.tankValveOpen) {
        const upkeep =
          net.connectedChannels *
          cfg.channelUpkeep *
          efficiencyMult *
          weatherWaterMult *
          dt;
        const leakLoss = net.leakingChannels * (cfg.leakWasteRate || 0) * dt;

        const actualUpkeep = Math.min(this.water, upkeep);
        this.water -= actualUpkeep;
        this.waterUsedByChannels += actualUpkeep;

        const actualLeak = Math.min(this.water, leakLoss);
        this.water -= actualLeak;
        this.waterWastedByLeaks += actualLeak;
      }

      // 2. Crop hydration & growth
      let networkNeedsRefresh = false;

      for (let r = 0; r < this.grid.rows; r++) {
        for (let c = 0; c < this.grid.cols; c++) {
          const tile = this.grid.tiles[r][c];
          if (tile.animTimer > 0) {
            tile.animTimer = Math.max(0, tile.animTimer - dt);
          }

          if (tile.type !== 'crop' || tile.withered) continue;

          const crop = FT.CROPS[tile.cropId];
          const soilMod = FT.getSoilModifiers(tile.cropId, tile.soilType);
          tile.totalAge += dt;

          if (tile.progress >= 1) {
            tile.waterStatus = isRain || tile.connected ? 'green' : 'yellow';
            continue;
          }

          const baseRate = crop.waterNeed / crop.growthTime;
          const cropWeatherMult = crop.droughtHardy ? 1.0 : weatherWaterMult;
          const demandRate = baseRate * efficiencyMult * soilMod.waterMult * cropWeatherMult;

          if (isRain) {
            // Natural rain hydrates every plot directly without draining the tank
            tile.hydration = Math.min(100, tile.hydration + 28 * dt);
            tile.dryTimer = 0;
          } else if (tile.connected && this.water > 0.001) {
            const pressureFactor = tile.reducedPressure ? 0.6 : 1.0;
            const maxHydration = tile.reducedPressure ? 54 : 100;
            const draw = Math.min(this.water, demandRate * pressureFactor * dt);

            this.water -= draw;
            this.waterUsedByCrops += draw;

            const expectedDraw = demandRate * dt;
            const fillRatio = expectedDraw > 0 ? draw / expectedDraw : 1;
            const targetHydration = Math.min(maxHydration, 100 * fillRatio);
            if (tile.hydration < targetHydration) {
              tile.hydration = Math.min(maxHydration, tile.hydration + 36 * dt);
            } else if (tile.hydration > maxHydration) {
              tile.hydration = Math.max(maxHydration, tile.hydration - 18 * dt);
            }
            tile.dryTimer = 0;
          } else {
            const baseDecay = isHeat ? 16 : isSunny ? 11 : 9;
            tile.hydration = Math.max(0, tile.hydration - baseDecay * soilMod.dryDecayMult * dt);
            if (tile.hydration <= 0.5) {
              tile.dryTimer += dt;
              if (tile.dryTimer >= crop.witherTime) {
                tile.withered = true;
                this.failedCrops += 1;
                this.penaltyPoints += 25;
                this.score = Math.max(0, this.score - 25);
                networkNeedsRefresh = true;
                this.sound.playWarning();
                this._alert(`🥀 A ${crop.name} withered without water! (-25 pts)`);
                continue;
              }
            }
          }

          const rotationSpeed = tile.rotationFatigue ? 0.6 : 1.0;
          let growthMult = 0;
          if ((isRain || (tile.connected && !tile.reducedPressure)) && tile.hydration >= 60) {
            tile.waterStatus = 'green';
            tile.optimalTime += dt;
            growthMult = 1.0 * fertilizerMult * soilMod.speedMult * rotationSpeed;
          } else if (tile.hydration >= 18) {
            tile.waterStatus = 'yellow';
            growthMult =
              (tile.connected ? 0.5 : 0.25) * fertilizerMult * soilMod.speedMult * rotationSpeed;
          } else {
            tile.waterStatus = 'red';
            growthMult = 0;
          }

          if (growthMult > 0) {
            const prev = tile.progress;
            tile.progress = Math.min(1, tile.progress + (growthMult * dt) / crop.growthTime);
            if (prev < 1 && tile.progress >= 1) {
              tile.animTimer = 0.45;
              this.sound.playClick();
            }
          }
        }
      }

      if (this.water <= 0.01) {
        this.water = 0;
        if (!this.lowWaterWarned) {
          this.lowWaterWarned = true;
          this.sound.playWarning();
          this._alert('🚨 WATER TANK EMPTY! Harvest ripe crops or use Water Tanker!');
        }
        networkNeedsRefresh = true;
      }

      if (networkNeedsRefresh) {
        this.grid.recalculateNetwork(this.water, this.tankValveOpen);
      }
    }

    getWaterEfficiencyPct() {
      const totalUsed =
        this.levelConfig.startingWater + this.refillWaterAdded - this.water;
      if (totalUsed <= 0.5) return 100;
      // Credit crop water (and rain savings on rain levels)
      const pct = Math.round((this.waterUsedByCrops / totalUsed) * 100);
      return Math.max(0, Math.min(100, pct));
    }

    getObjectiveStatus() {
      const cfg = this.levelConfig;
      const eff = this.getWaterEfficiencyPct();
      const scoreOk = this.score >= cfg.targetScore;
      const harvestOk = this.harvestedCount >= cfg.targetHarvests;
      const repairsOk = this.repairsCount >= (cfg.minRepairs || 0);
      const effOk = eff >= (cfg.minEfficiency || 0);

      let cropsOk = true;
      const missingCrops = [];
      if (cfg.cropTargets) {
        for (const [cropId, need] of Object.entries(cfg.cropTargets)) {
          const have = this.harvestedByCrop[cropId] || 0;
          if (have < need) {
            cropsOk = false;
            missingCrops.push(`${FT.CROPS[cropId].name} (${have}/${need})`);
          }
        }
      }

      return {
        allMet: scoreOk && harvestOk && cropsOk && repairsOk && effOk,
        scoreOk,
        harvestOk,
        cropsOk,
        repairsOk,
        effOk,
        eff,
        missingCrops
      };
    }

    _checkObjectiveReached() {
      const status = this.getObjectiveStatus();
      if (status.allMet) {
        this._finishLevel(true, 'Objective Complete!');
        return true;
      }
      return false;
    }

    _handleTimeExpired() {
      const status = this.getObjectiveStatus();
      if (status.allMet) {
        this._finishLevel(true, 'Completed just in time!');
        return;
      }

      const cfg = this.levelConfig;
      const reasons = [];
      if (!status.scoreOk) reasons.push(`Score ${this.score} / ${cfg.targetScore}`);
      if (!status.harvestOk) reasons.push(`Harvests ${this.harvestedCount} / ${cfg.targetHarvests}`);
      if (!status.cropsOk) reasons.push(`Crop quota: ${status.missingCrops.join(', ')}`);
      if (!status.repairsOk) reasons.push(`Repairs ${this.repairsCount} / ${cfg.minRepairs}`);
      if (!status.effOk) reasons.push(`Water efficiency ${status.eff}% / ${cfg.minEfficiency}%`);
      if (this.water <= 1) reasons.push('Tank water ran dry');
      if (this.failedCrops > 0) reasons.push(`${this.failedCrops} crop(s) withered`);

      this._finishLevel(false, reasons.join(' • '));
    }

    _calculateStars(won, effPct, timeLeft) {
      if (!won) return 0;
      const cfg = this.levelConfig;
      const effReq2 = Math.max(58, cfg.minEfficiency || 0);
      const effReq3 = Math.max(70, (cfg.minEfficiency || 0) + 4);

      if (effPct >= effReq3 && timeLeft >= 20 && this.failedCrops === 0) return 3;
      if (effPct >= effReq2 && (timeLeft >= 10 || this.failedCrops === 0)) return 2;
      return 1;
    }

    _finishLevel(won, reasonText) {
      const cfg = this.levelConfig;
      const efficiencyPct = this.getWaterEfficiencyPct();
      const counts = this.grid.countCrops();
      const unharvestedPenalty = !won ? counts.mature * 10 : 0;
      const leakPenalty = Math.round(this.waterWastedByLeaks * 1.5);
      const totalPenalties = this.penaltyPoints + unharvestedPenalty + leakPenalty;

      const timeBonus = won ? Math.round(this.timeRemaining * 3) : 0;
      const waterBonus = won
        ? Math.round(this.water * 1.5 + efficiencyPct * 1.5)
        : 0;
      const objectiveBonus = won ? cfg.objectiveBonus : 0;

      const finalScore = Math.max(
        0,
        this.cropPointsEarned + timeBonus + waterBonus + objectiveBonus - totalPenalties
      );

      const stars = this._calculateStars(won, efficiencyPct, this.timeRemaining);
      const key = String(this.currentLevelId);

      // Non-destructive best-record updates
      let newRecord = false;
      const prevLevelBest = this.saveData.bestScorePerLevel[key] || 0;
      if (won && finalScore > prevLevelBest) {
        this.saveData.bestScorePerLevel[key] = finalScore;
        newRecord = true;
      }
      if (finalScore > this.saveData.highScore) {
        this.saveData.highScore = finalScore;
      }
      if (this.harvestedCount > this.saveData.bestHarvest) {
        this.saveData.bestHarvest = this.harvestedCount;
      }
      if (won && efficiencyPct > this.saveData.bestEfficiency) {
        this.saveData.bestEfficiency = efficiencyPct;
      }
      if (won) {
        this.saveData.completedLevels[key] = true;
        this.saveData.bestStarsPerLevel[key] = Math.max(
          this.saveData.bestStarsPerLevel[key] || 0,
          stars
        );
        this.saveData.bestEfficiencyPerLevel[key] = Math.max(
          this.saveData.bestEfficiencyPerLevel[key] || 0,
          efficiencyPct
        );
        if (this.currentLevelId < FT.TOTAL_LEVELS) {
          this.saveData.highestUnlockedLevel = Math.max(
            this.saveData.highestUnlockedLevel,
            this.currentLevelId + 1
          );
        }
      }

      this._persistSave();

      this.lastSummary = {
        won,
        levelId: this.currentLevelId,
        levelName: cfg.name,
        difficulty: cfg.difficulty,
        reasonText,
        stars,
        newRecord,
        cropPoints: this.cropPointsEarned,
        timeBonus,
        waterBonus,
        objectiveBonus,
        penalties: totalPenalties,
        finalScore,
        harvestedCount: this.harvestedCount,
        targetHarvests: cfg.targetHarvests,
        targetScore: cfg.targetScore,
        waterRemaining: Math.round(this.water),
        coinsRemaining: this.coins,
        efficiencyPct,
        timeRemaining: Math.ceil(this.timeRemaining),
        failedCrops: this.failedCrops,
        repairsCount: this.repairsCount,
        levelsCompleted: this.getCompletedCount(),
        totalStars: this.saveData.totalStars
      };

      if (won) {
        this.sound.playLevelComplete();
        this._spawnVictoryConfetti();
        if (this.currentLevelId === FT.TOTAL_LEVELS) {
          this.setState(STATES.VICTORY);
        } else {
          this.setState(STATES.LEVEL_COMPLETE);
        }
      } else {
        this.sound.playFail();
        this.setState(STATES.GAME_OVER);
      }
    }

    _spawnParticles(x, y, color, count, kind) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const speed = 40 + Math.random() * 90;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'harvest' ? 35 : 15),
          size: kind === 'water' ? 3 + Math.random() * 3 : 3.5 + Math.random() * 3.5,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          gravity: kind === 'sparkle' ? 20 : 140
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    _spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color: color || '#ffffff',
        life: 1.15,
        maxLife: 1.15
      });
    }

    _updateFloatingTexts(dt) {
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    _spawnVictoryConfetti() {
      const palette = ['#ffd166', '#06d6a0', '#4cc9f0', '#ef476f', '#ff9f1c'];
      this.confetti = [];
      for (let i = 0; i < 80; i++) {
        this.confetti.push({
          x: Math.random(),
          y: -Math.random() * 0.4,
          vx: (Math.random() - 0.5) * 0.25,
          vy: 0.22 + Math.random() * 0.35,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          color: palette[i % palette.length]
        });
      }
    }

    _updateConfetti(dt) {
      if (this.confetti.length === 0) return;
      for (const c of this.confetti) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        if (c.y > 1.1) {
          c.y = -0.05;
          c.x = Math.random();
        }
      }
    }

    _alert(msg) {
      if (this.onAlert) this.onAlert(msg);
    }

    _emitHudSync() {
      if (this.onHudSync) this.onHudSync(this);
    }
  }

  function cropLabel(cropId) {
    return FT.CROPS[cropId] ? FT.CROPS[cropId].name : 'Crop';
  }

  FT.STATES = STATES;
  FT.FarmGame = FarmGame;
})(window.FT = window.FT || {});
