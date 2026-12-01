/**
 * game.js — Core game state machine, simulation loop, resource & scoring logic, and persistence.
 */
(function (FT) {
  'use strict';

  const STORAGE_KEY = 'farm_tactician_save_v1';

  const STATES = {
    MAIN_MENU: 'MAIN_MENU',
    INSTRUCTIONS: 'INSTRUCTIONS',
    LEVEL_SELECT: 'LEVEL_SELECT',
    LEVEL_INTRO: 'LEVEL_INTRO',
    COUNTDOWN: 'COUNTDOWN',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    LEVEL_2_UNLOCKED: 'LEVEL_2_UNLOCKED',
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
      this.score = 0; // Live score (crop harvests - penalties)
      this.cropPointsEarned = 0;
      this.penaltyPoints = 0;
      this.harvestedCount = 0;
      this.failedCrops = 0;
      this.timeRemaining = 120;
      this.elapsed = 0;

      // Water accounting
      this.waterUsedByCrops = 0;
      this.waterUsedByChannels = 0;
      this.waterWastedByLeaks = 0;

      // Upgrades (Level 2)
      this.upgrades = {
        efficiency: 0,
        fertilizer: 0,
        sealant: 0,
        refill: 0
      };

      // Hazards
      this.heatwaveState = 'normal'; // 'normal' | 'warning' | 'active'
      this.leakCooldown = 18;
      this.lowWaterWarned = false;

      // Selection & interaction
      this.selectedTool = 'wheat'; // cropId | 'channel' | 'harvest' | 'remove' | 'repair'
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

      // Visual effects (particles + floating text + screen shake/flash)
      this.particles = [];
      this.floatingTexts = [];
      this.ambientTime = 0;
      this.confetti = [];

      // Final breakdown cache
      this.lastSummary = null;

      // Persistent save data
      this.saveData = this._loadSave();
      this.sound.setMuted(this.saveData.soundMuted);

      // Callback hooks for UI updates
      this.onStateChange = null;
      this.onHudSync = null;
      this.onAlert = null;
    }

    _defaultSave() {
      return {
        highScore: 0,
        bestHarvest: 0,
        bestEfficiency: 0,
        level2Unlocked: false,
        soundMuted: false
      };
    }

    _loadSave() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return this._defaultSave();
        const parsed = JSON.parse(raw);
        return {
          highScore: Number(parsed.highScore) || 0,
          bestHarvest: Number(parsed.bestHarvest) || 0,
          bestEfficiency: Number(parsed.bestEfficiency) || 0,
          level2Unlocked: Boolean(parsed.level2Unlocked),
          soundMuted: Boolean(parsed.soundMuted)
        };
      } catch (e) {
        return this._defaultSave();
      }
    }

    _persistSave() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
      } catch (e) {
        // Ignore storage errors in restricted environments
      }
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
      if (levelId === 2 && !this.saveData.level2Unlocked) {
        this.sound.playWarning();
        return false;
      }
      this.sound.playClick();
      this._setupLevel(levelId);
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
      this.failedCrops = 0;
      this.timeRemaining = cfg.duration;
      this.elapsed = 0;

      this.waterUsedByCrops = 0;
      this.waterUsedByChannels = 0;
      this.waterWastedByLeaks = 0;

      this.upgrades = {
        efficiency: 0,
        fertilizer: 0,
        sealant: 0,
        refill: 0
      };

      this.heatwaveState = 'normal';
      this.leakCooldown = cfg.hasLeaks ? 15 : Infinity;
      this.lowWaterWarned = false;

      this.selectedTool = cfg.availableCrops[0];
      this.hoverTile = null;
      this.tutorialDismissed = false;
      this.tutorialProgress = {
        selectedCrop: true, // Starting with Wheat selected
        plantedCrop: false,
        placedChannel: false,
        harvestedCrop: false
      };

      this.particles = [];
      this.floatingTexts = [];
      this.confetti = [];
      this.lastSummary = null;

      this.grid.recalculateNetwork(this.water);
      this._emitHudSync();
    }

    _beginCountdown() {
      this.countdownTimer = 2.6;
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
        this.grid.recalculateNetwork(this.water);
        this._alert(sealed > 0 ? `Sealed ${sealed} leaks & reinforced pipes!` : 'Pipes reinforced against leaks!');
      } else if (upgradeId === 'refill') {
        const prevWater = this.water;
        this.water = Math.min(this.maxWater, this.water + up.waterGain);
        this.refillWaterAdded += (this.water - prevWater);
        this.lowWaterWarned = false;
        this.grid.recalculateNetwork(this.water);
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

      // 1. Mature crops are always 1-click harvestable regardless of selected tool
      if (tile.type === 'crop' && !tile.withered && tile.progress >= 1) {
        return this._performHarvest(col, row, pos);
      }

      // 2. Repairing leaking channels works with Repair tool or Channel tool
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
        this.grid.recalculateNetwork(this.water);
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
        this.grid.recalculateNetwork(this.water);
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
            this._spawnFloatingText(pos.x, pos.y - 10, 'Clear with Shovel!', '#ff8fa3');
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
        this.grid.plantCrop(col, row, crop.id);
        this.grid.recalculateNetwork(this.water);
        const plantedTile = this.grid.getTile(col, row);
        if (plantedTile.connected && this.water > 0) {
          plantedTile.hydration = 50;
          plantedTile.waterStatus = 'yellow';
        } else {
          plantedTile.hydration = 10;
          plantedTile.waterStatus = 'red';
        }
        this.tutorialProgress.plantedCrop = true;
        this.sound.playPlant();
        this._spawnParticles(pos.x, pos.y, '#7f5539', 10, 'dust');
        this._spawnFloatingText(pos.x, pos.y - 14, `-${crop.cost}🪙`, '#ffe599');
        this._emitHudSync();
        return true;
      }

      return false;
    }

    _performHarvest(col, row, pos) {
      const harvest = this.grid.harvestCrop(col, row);
      if (!harvest) return false;

      const crop = FT.CROPS[harvest.cropId];
      // Up to +15% freshness bonus if crop spent >= 70% of life well-irrigated (Green)
      const optimalBonus = harvest.optimalRatio >= 0.7 ? Math.round(crop.rewardScore * 0.15) : 0;
      const gainedScore = crop.rewardScore + optimalBonus;
      const gainedCoins = crop.rewardCoins;

      this.score += gainedScore;
      this.cropPointsEarned += gainedScore;
      this.coins += gainedCoins;
      this.harvestedCount += 1;
      this.tutorialProgress.harvestedCrop = true;

      this.grid.recalculateNetwork(this.water);
      this.sound.playHarvest();
      this._spawnParticles(pos.x, pos.y, crop.color, 16, 'harvest');
      this._spawnFloatingText(
        pos.x,
        pos.y - 14,
        `+${gainedScore} pts  +${gainedCoins}🪙`,
        '#fff3b0'
      );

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
      this.grid.recalculateNetwork(this.water);
      this.sound.playRepair();
      this._spawnParticles(pos.x, pos.y, '#4cc9f0', 14, 'sparkle');
      this._spawnFloatingText(pos.x, pos.y - 14, `Repaired -${repairCost}🪙`, '#90e0ef');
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
        const num = Math.ceil(this.countdownTimer / 0.75);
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

      // Update Heatwaves (Level 2)
      this._updateHeatwave();

      // Update Irrigation Leaks (Level 2)
      this._updateLeaks(clampedDt);

      // Simulate Water & Crop Growth
      this._simulateFarm(clampedDt);

      // Check end conditions
      if (this._checkObjectiveReached()) return;

      if (this.timeRemaining <= 0) {
        this._handleTimeExpired();
        return;
      }

      this._emitHudSync();
    }

    _updateHeatwave() {
      if (!this.levelConfig.hasHeatwave) {
        this.heatwaveState = 'normal';
        return;
      }
      let nextState = 'normal';
      for (const win of this.levelConfig.heatwaveWindows) {
        if (this.elapsed >= win.start && this.elapsed <= win.end) {
          nextState = 'active';
          break;
        }
        if (this.elapsed >= win.warnAt && this.elapsed < win.start) {
          nextState = 'warning';
          break;
        }
      }
      if (nextState !== this.heatwaveState) {
        this.heatwaveState = nextState;
        if (nextState === 'warning') {
          this.sound.playWarning();
          this._alert('☀️ HEATWAVE INCOMING in 4s! Water demand will rise +50%!');
        } else if (nextState === 'active') {
          this.sound.playWarning();
          this._alert('🔥 HEATWAVE ACTIVE! Keep crops Green!');
        } else {
          this._alert('🌤️ Heatwave passed — water demand normalized.');
        }
      }
    }

    _updateLeaks(dt) {
      if (!this.levelConfig.hasLeaks || this.upgrades.sealant > 0) return;
      this.leakCooldown -= dt;
      if (this.leakCooldown <= 0) {
        const [minI, maxI] = this.levelConfig.leakInterval;
        this.leakCooldown = minI + Math.random() * (maxI - minI);
        const leakedTile = this.grid.triggerRandomLeak(this.levelConfig.maxActiveLeaks);
        if (leakedTile) {
          this.grid.recalculateNetwork(this.water);
          this.sound.playWarning();
          this._alert('🔧 Pipe Leak detected! Repair it or reroute water!');
        }
      }
    }

    _simulateFarm(dt) {
      const efficiencyMult = Math.max(0.5, 1 - this.upgrades.efficiency * 0.2);
      const fertilizerMult = 1 + this.upgrades.fertilizer * 0.25;
      const heatMult =
        this.heatwaveState === 'active' ? this.levelConfig.heatwaveMultiplier : 1;

      const net = this.grid.recalculateNetwork(this.water);

      // 1. Channel upkeep + leak waste
      if (this.water > 0) {
        const upkeep =
          net.connectedChannels *
          this.levelConfig.channelUpkeep *
          efficiencyMult *
          heatMult *
          dt;
        const leakLoss =
          net.leakingChannels * (this.levelConfig.leakWasteRate || 0) * dt;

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
          tile.totalAge += dt;

          // Mature crops hold steady without consuming growth water
          if (tile.progress >= 1) {
            tile.waterStatus = tile.connected ? 'green' : 'yellow';
            continue;
          }

          const baseRate = crop.waterNeed / crop.growthTime;
          const demandRate = baseRate * efficiencyMult * heatMult;

          if (tile.connected && this.water > 0.001) {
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
            const decayRate = this.heatwaveState === 'active' ? 16 : 9;
            tile.hydration = Math.max(0, tile.hydration - decayRate * dt);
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

          // Determine water indicator color & growth multiplier
          let growthMult = 0;
          if (tile.connected && !tile.reducedPressure && tile.hydration >= 60) {
            tile.waterStatus = 'green';
            tile.optimalTime += dt;
            growthMult = 1.0 * fertilizerMult;
          } else if (tile.hydration >= 18) {
            tile.waterStatus = 'yellow';
            growthMult = (tile.connected ? 0.5 : 0.25) * fertilizerMult;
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
          this._alert('🚨 WATER TANK EMPTY! Harvest ready crops or buy Water Tanker!');
        }
        networkNeedsRefresh = true;
      }

      if (networkNeedsRefresh) {
        this.grid.recalculateNetwork(this.water);
      }
    }

    getWaterEfficiencyPct() {
      const totalUsed =
        this.levelConfig.startingWater + this.refillWaterAdded - this.water;
      if (totalUsed <= 0.5) return 100;
      const pct = Math.round((this.waterUsedByCrops / totalUsed) * 100);
      return Math.max(0, Math.min(100, pct));
    }

    _checkObjectiveReached() {
      if (
        this.score >= this.levelConfig.targetScore &&
        this.harvestedCount >= this.levelConfig.targetHarvests
      ) {
        this._finishLevel(true, 'Objective Complete!');
        return true;
      }
      return false;
    }

    _handleTimeExpired() {
      const metScore = this.score >= this.levelConfig.targetScore;
      const metHarvest = this.harvestedCount >= this.levelConfig.targetHarvests;

      if (metScore && metHarvest) {
        this._finishLevel(true, 'Completed just in time!');
      } else {
        const reasons = [];
        if (!metScore) {
          reasons.push(`Score reached ${this.score} / ${this.levelConfig.targetScore}`);
        }
        if (!metHarvest) {
          reasons.push(`Harvested ${this.harvestedCount} / ${this.levelConfig.targetHarvests} crops`);
        }
        if (this.water <= 1) {
          reasons.push('Water tank ran dry — use shorter irrigation paths or higher-efficiency upgrades');
        }
        if (this.failedCrops > 0) {
          reasons.push(`${this.failedCrops} crop(s) withered without water`);
        }
        this._finishLevel(false, reasons.join(' • '));
      }
    }

    _finishLevel(won, reasonText) {
      const efficiencyPct = this.getWaterEfficiencyPct();
      const counts = this.grid.countCrops();
      const unharvestedPenalty = !won ? counts.mature * 10 : 0;
      const leakPenalty = Math.round(this.waterWastedByLeaks * 1.5);
      const totalPenalties = this.penaltyPoints + unharvestedPenalty + leakPenalty;

      const timeBonus = won ? Math.round(this.timeRemaining * 3) : 0;
      const waterBonus = won
        ? Math.round(this.water * 1.5 + efficiencyPct * 1.5)
        : 0;
      const objectiveBonus = won ? this.levelConfig.objectiveBonus : 0;

      const finalScore = Math.max(
        0,
        this.cropPointsEarned + timeBonus + waterBonus + objectiveBonus - totalPenalties
      );

      this.lastSummary = {
        won,
        levelId: this.currentLevelId,
        levelName: this.levelConfig.name,
        reasonText,
        cropPoints: this.cropPointsEarned,
        timeBonus,
        waterBonus,
        objectiveBonus,
        penalties: totalPenalties,
        witheredPenalty: this.penaltyPoints,
        leakPenalty,
        unharvestedPenalty,
        finalScore,
        harvestedCount: this.harvestedCount,
        targetHarvests: this.levelConfig.targetHarvests,
        targetScore: this.levelConfig.targetScore,
        waterRemaining: Math.round(this.water),
        efficiencyPct,
        timeRemaining: Math.ceil(this.timeRemaining),
        failedCrops: this.failedCrops
      };

      // Persist best records
      let newRecord = false;
      if (finalScore > this.saveData.highScore) {
        this.saveData.highScore = finalScore;
        newRecord = true;
      }
      if (this.harvestedCount > this.saveData.bestHarvest) {
        this.saveData.bestHarvest = this.harvestedCount;
      }
      if (won && efficiencyPct > this.saveData.bestEfficiency) {
        this.saveData.bestEfficiency = efficiencyPct;
      }
      this.lastSummary.newRecord = newRecord;

      if (won) {
        this.sound.playLevelComplete();
        this._spawnVictoryConfetti();
        if (this.currentLevelId === 1) {
          const firstUnlock = !this.saveData.level2Unlocked;
          this.saveData.level2Unlocked = true;
          this.lastSummary.firstUnlock = firstUnlock;
          this._persistSave();
          this.setState(STATES.LEVEL_COMPLETE);
        } else {
          this._persistSave();
          this.setState(STATES.VICTORY);
        }
      } else {
        this._persistSave();
        this.sound.playFail();
        this.setState(STATES.GAME_OVER);
      }
    }

    showLevel2UnlockedBanner() {
      this.sound.playUpgrade();
      this.setState(STATES.LEVEL_2_UNLOCKED);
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
