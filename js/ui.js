/**
 * ui.js — Canvas 2D renderer (multi-source pipes, soil types, 6 crops, weather) & 20-level DOM UI.
 */
(function (FT) {
  'use strict';

  class FarmUI {
    constructor(game) {
      this.game = game;
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewW = 0;
      this.viewH = 0;

      this.board = { x: 0, y: 0, tileSize: 64, width: 0, height: 0, tankX: 0, tankW: 0 };

      this.alertTimer = null;
      this._lastDockSignature = '';
      this._cacheElements();
      this._bindEvents();
      this.resize();
      this.syncAllOverlays();
    }

    _cacheElements() {
      this.el = {
        hudTop: document.getElementById('hud-top'),
        hudBanners: document.getElementById('hud-banners'),
        hudDock: document.getElementById('hud-dock'),
        hudLevelBadge: document.getElementById('hud-level-badge'),
        hudWeatherBadge: document.getElementById('hud-weather-badge'),
        hudObjText: document.getElementById('hud-obj-text'),
        hudObjBar: document.getElementById('hud-obj-bar'),
        hudWaterText: document.getElementById('hud-water-text'),
        hudWaterBar: document.getElementById('hud-water-bar'),
        hudCoinsText: document.getElementById('hud-coins-text'),
        hudCropsText: document.getElementById('hud-crops-text'),
        hudScoreText: document.getElementById('hud-score-text'),
        hudTimerCard: document.getElementById('hud-timer-card'),
        hudTimerText: document.getElementById('hud-timer-text'),
        btnHudSound: document.getElementById('btn-hud-sound'),
        btnHudPause: document.getElementById('btn-hud-pause'),
        btnHudRestart: document.getElementById('btn-hud-restart'),
        btnHudHome: document.getElementById('btn-hud-home'),

        alertBanner: document.getElementById('alert-banner'),
        tutorialCard: document.getElementById('tutorial-card'),
        tutorialTitle: document.getElementById('tutorial-title'),
        tutorialText: document.getElementById('tutorial-text'),
        btnDismissTutorial: document.getElementById('btn-dismiss-tutorial'),

        cropButtons: document.getElementById('crop-buttons'),
        toolButtons: document.getElementById('tool-buttons'),
        upgradesSection: document.getElementById('upgrades-section'),
        upgradeButtons: document.getElementById('upgrade-buttons'),
        inspectorBody: document.getElementById('inspector-body'),

        overlayCountdown: document.getElementById('overlay-countdown'),
        countdownLevelLabel: document.getElementById('countdown-level-label'),
        countdownValue: document.getElementById('countdown-value'),

        overlayMenu: document.getElementById('overlay-menu'),
        menuBestScore: document.getElementById('menu-best-score'),
        menuLevelsCleared: document.getElementById('menu-levels-cleared'),
        menuTotalStars: document.getElementById('menu-total-stars'),
        menuBestEff: document.getElementById('menu-best-eff'),
        btnPlay: document.getElementById('btn-play'),
        btnHowToPlay: document.getElementById('btn-how-to-play'),
        btnMenuSound: document.getElementById('btn-menu-sound'),
        btnResetSave: document.getElementById('btn-reset-save'),

        overlayInstructions: document.getElementById('overlay-instructions'),
        btnInstBack: document.getElementById('btn-inst-back'),

        overlayLevels: document.getElementById('overlay-levels'),
        mapNextCallout: document.getElementById('map-next-callout'),
        mapProgressText: document.getElementById('map-progress-text'),
        mapStarsText: document.getElementById('map-stars-text'),
        mapProgressBar: document.getElementById('map-progress-bar'),
        worldMapContainer: document.getElementById('world-map-container'),
        btnLevelsBack: document.getElementById('btn-levels-back'),

        overlayIntro: document.getElementById('overlay-intro'),
        introBadge: document.getElementById('intro-badge'),
        introTitle: document.getElementById('intro-title'),
        introDesc: document.getElementById('intro-desc'),
        introObjectives: document.getElementById('intro-objectives'),
        btnIntroBack: document.getElementById('btn-intro-back'),
        btnIntroStart: document.getElementById('btn-intro-start'),

        overlayPause: document.getElementById('overlay-pause'),
        btnPauseResume: document.getElementById('btn-pause-resume'),
        btnPauseRestart: document.getElementById('btn-pause-restart'),
        btnPauseSound: document.getElementById('btn-pause-sound'),
        btnPauseMap: document.getElementById('btn-pause-map'),
        btnPauseHome: document.getElementById('btn-pause-home'),

        overlayConfirmReset: document.getElementById('overlay-confirm-reset'),
        btnResetCancel: document.getElementById('btn-reset-cancel'),
        btnResetConfirm: document.getElementById('btn-reset-confirm'),

        overlaySummary: document.getElementById('overlay-summary'),
        summaryBadge: document.getElementById('summary-badge'),
        summaryTitle: document.getElementById('summary-title'),
        summaryStars: document.getElementById('summary-stars'),
        summarySubtitle: document.getElementById('summary-subtitle'),
        summaryBreakdown: document.getElementById('summary-breakdown'),
        summaryActions: document.getElementById('summary-actions')
      };
    }

    _bindEvents() {
      window.addEventListener('resize', () => this.resize());

      window.addEventListener('keydown', (e) => {
        const S = FT.STATES;
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          if (this.game.state === S.PLAYING) this.game.pauseGame();
          else if (this.game.state === S.PAUSED) this.game.resumeGame();
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.game.state !== FT.STATES.PLAYING) return;
        e.preventDefault();
        const cell = this._clientToCell(e.clientX, e.clientY);
        if (cell) {
          this.game.hoverTile = cell;
          this.game.handleTileClick(cell.col, cell.row, (c, r) => this._cellCenter(c, r));
          this._renderInspector();
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this.game.state !== FT.STATES.PLAYING) return;
        const cell = this._clientToCell(e.clientX, e.clientY);
        const prev = this.game.hoverTile;
        const changed =
          (!prev && cell) ||
          (prev && !cell) ||
          (prev && cell && (prev.col !== cell.col || prev.row !== cell.row));
        this.game.hoverTile = cell;
        if (changed) this._renderInspector();
      });

      this.canvas.addEventListener('pointerleave', () => {
        this.game.hoverTile = null;
        this._renderInspector();
      });

      this.el.btnPlay.addEventListener('click', () => this.game.openLevelSelect());
      this.el.btnHowToPlay.addEventListener('click', () => this.game.openInstructions());
      this.el.btnMenuSound.addEventListener('click', () => {
        this.game.toggleSound();
        this._syncSoundButtons();
      });
      this.el.btnResetSave.addEventListener('click', () => {
        this.game.sound.playClick();
        this.el.overlayConfirmReset.classList.remove('hidden');
      });
      this.el.btnResetCancel.addEventListener('click', () => {
        this.game.sound.playClick();
        this.el.overlayConfirmReset.classList.add('hidden');
      });
      this.el.btnResetConfirm.addEventListener('click', () => {
        this.game.sound.playClick();
        this.game.resetProgress();
        this.el.overlayConfirmReset.classList.add('hidden');
        this._syncMenuStats();
      });

      this.el.btnInstBack.addEventListener('click', () => this.game.openMainMenu());
      this.el.btnLevelsBack.addEventListener('click', () => this.game.openMainMenu());
      this.el.btnIntroBack.addEventListener('click', () => this.game.openLevelSelect());
      this.el.btnIntroStart.addEventListener('click', () => this.game.startLevelFromIntro());

      this.el.btnHudSound.addEventListener('click', () => {
        this.game.toggleSound();
        this._syncSoundButtons();
      });
      this.el.btnHudPause.addEventListener('click', () => this.game.pauseGame());
      this.el.btnHudRestart.addEventListener('click', () => this.game.restartCurrentLevel());
      this.el.btnHudHome.addEventListener('click', () => this.game.openLevelSelect());
      this.el.btnDismissTutorial.addEventListener('click', () => this.game.dismissTutorial());

      this.el.btnPauseResume.addEventListener('click', () => this.game.resumeGame());
      this.el.btnPauseRestart.addEventListener('click', () => this.game.restartCurrentLevel());
      this.el.btnPauseSound.addEventListener('click', () => {
        this.game.toggleSound();
        this._syncSoundButtons();
      });
      this.el.btnPauseMap.addEventListener('click', () => this.game.openLevelSelect());
      this.el.btnPauseHome.addEventListener('click', () => this.game.openMainMenu());
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.viewW = Math.max(320, rect.width);
      this.viewH = Math.max(320, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
      this._computeBoardLayout();
    }

    _computeBoardLayout() {
      const topH = this.el.hudTop.classList.contains('hidden') ? 24 : this.el.hudTop.offsetHeight + 12;
      const dockH = this.el.hudDock.classList.contains('hidden') ? 24 : this.el.hudDock.offsetHeight + 12;
      const bannerH = this.el.hudBanners.classList.contains('hidden') ? 0 : Math.min(82, this.el.hudBanners.offsetHeight + 6);

      const cols = this.game.grid.cols;
      const rows = this.game.grid.rows;

      const availW = Math.max(240, this.viewW - 40);
      const availH = Math.max(160, this.viewH - topH - dockH - bannerH - 16);

      const tileSize = Math.floor(Math.min(availW / (cols + 1.35), availH / rows, 84));
      const clampedTile = Math.max(32, tileSize);

      const tankW = Math.round(clampedTile * 0.92);
      const gap = Math.round(clampedTile * 0.24);
      const gridW = cols * clampedTile;
      const gridH = rows * clampedTile;

      const totalW = tankW + gap + gridW;
      const startX = Math.round((this.viewW - totalW) / 2);
      const startY = Math.round(topH + bannerH + (availH - gridH) / 2);

      this.board = {
        tankX: startX,
        tankW,
        x: startX + tankW + gap,
        y: startY,
        tileSize: clampedTile,
        width: gridW,
        height: gridH
      };
    }

    _clientToCell(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const { x, y, tileSize } = this.board;
      const col = Math.floor((px - x) / tileSize);
      const row = Math.floor((py - y) / tileSize);
      if (col >= 0 && col < this.game.grid.cols && row >= 0 && row < this.game.grid.rows) {
        return { col, row };
      }
      return null;
    }

    _cellCenter(col, row) {
      const { x, y, tileSize } = this.board;
      return {
        x: x + col * tileSize + tileSize / 2,
        y: y + row * tileSize + tileSize / 2
      };
    }

    showAlert(message) {
      this.el.alertBanner.textContent = message;
      this.el.alertBanner.classList.remove('hidden');
      if (this.alertTimer) clearTimeout(this.alertTimer);
      this.alertTimer = setTimeout(() => {
        this.el.alertBanner.classList.add('hidden');
      }, 4200);
    }

    syncAllOverlays() {
      const S = FT.STATES;
      const st = this.game.state;

      const inPlayView =
        st === S.PLAYING || st === S.COUNTDOWN || st === S.PAUSED || st === S.RESTART;

      this.el.hudTop.classList.toggle('hidden', !inPlayView);
      this.el.hudBanners.classList.toggle('hidden', !inPlayView);
      this.el.hudDock.classList.toggle('hidden', !inPlayView);

      this.el.overlayCountdown.classList.toggle('hidden', st !== S.COUNTDOWN);
      this.el.overlayMenu.classList.toggle('hidden', st !== S.MAIN_MENU);
      this.el.overlayInstructions.classList.toggle('hidden', st !== S.INSTRUCTIONS);
      this.el.overlayLevels.classList.toggle('hidden', st !== S.LEVEL_SELECT);
      this.el.overlayIntro.classList.toggle('hidden', st !== S.LEVEL_INTRO);
      this.el.overlayPause.classList.toggle('hidden', st !== S.PAUSED);

      const isSummary =
        st === S.LEVEL_COMPLETE || st === S.GAME_OVER || st === S.VICTORY;
      this.el.overlaySummary.classList.toggle('hidden', !isSummary);

      this._syncSoundButtons();

      if (st === S.MAIN_MENU) {
        this._syncMenuStats();
      } else if (st === S.LEVEL_SELECT) {
        this._renderWorldMap();
      } else if (st === S.LEVEL_INTRO) {
        this._syncLevelIntro();
      } else if (st === S.COUNTDOWN) {
        this.el.countdownLevelLabel.textContent = `LEVEL ${this.game.levelConfig.id} • ${this.game.levelConfig.name.toUpperCase()}`;
        this.el.alertBanner.classList.add('hidden');
        this._lastDockSignature = '';
        this.syncHud();
      } else if (st === S.PLAYING) {
        this._lastDockSignature = '';
        this.syncHud();
      } else if (isSummary) {
        this._renderSummaryOverlay();
      }

      requestAnimationFrame(() => this._computeBoardLayout());
    }

    _syncSoundButtons() {
      const muted = this.game.sound.isMuted();
      this.el.btnMenuSound.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
      this.el.btnPauseSound.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
      this.el.btnHudSound.textContent = muted ? '🔇' : '🔊';
    }

    _syncMenuStats() {
      const s = this.game.saveData;
      const cleared = this.game.getCompletedCount();
      this.el.menuBestScore.textContent = s.highScore;
      this.el.menuLevelsCleared.textContent = `${cleared}/${FT.TOTAL_LEVELS}`;
      this.el.menuTotalStars.textContent = `${s.totalStars}/${FT.TOTAL_LEVELS * 3} ★`;
      this.el.menuBestEff.textContent = `${s.bestEfficiency}%`;
    }

    _renderWorldMap() {
      const g = this.game;
      const completed = g.getCompletedCount();
      const total = FT.TOTAL_LEVELS;
      const pct = Math.round((completed / total) * 100);
      const nextId = g.saveData.highestUnlockedLevel;
      const nextCfg = FT.LEVELS[nextId];

      this.el.mapNextCallout.textContent =
        completed >= total
          ? '🏆 All 20 Levels Completed! Replay any stage for 3★!'
          : `Next Unlocked: Level ${nextId} — ${nextCfg.name} (${nextCfg.difficulty})`;
      this.el.mapProgressText.textContent = `Completed: ${completed} / ${total} (${pct}%)`;
      this.el.mapStarsText.textContent = `★ ${g.saveData.totalStars} / ${total * 3}`;
      this.el.mapProgressBar.style.width = `${pct}%`;

      this.el.worldMapContainer.innerHTML = '';

      for (const world of FT.WORLDS) {
        const band = document.createElement('div');
        band.className = 'world-band';
        band.style.borderLeft = `6px solid ${world.theme}`;

        const heading = document.createElement('div');
        heading.className = 'world-title';
        heading.textContent = world.name;
        band.appendChild(heading);

        const grid = document.createElement('div');
        grid.className = 'world-nodes';

        for (const lvlId of world.levels) {
          const cfg = FT.LEVELS[lvlId];
          const isDone = g.isLevelCompleted(lvlId);
          const isUnlocked = g.isLevelUnlocked(lvlId);
          const isCurrent = isUnlocked && !isDone;
          const stars = g.saveData.bestStarsPerLevel[String(lvlId)] || 0;
          const best = g.saveData.bestScorePerLevel[String(lvlId)] || 0;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `level-node ${isDone ? 'completed' : isCurrent ? 'unlocked-next' : 'locked'}`;
          btn.disabled = !isUnlocked;

          const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
          const statusIcon = isDone ? '✅' : isUnlocked ? '▶' : '🔒';

          btn.innerHTML = `
            <div class="node-top">
              <span>LVL ${lvlId}</span>
              <span>${statusIcon}</span>
            </div>
            <div class="node-name">${cfg.name}</div>
            <div class="node-diff">${cfg.difficulty} • ${cfg.cols}×${cfg.rows}</div>
            <div class="node-bottom">
              <span class="node-stars">${isUnlocked ? starStr : 'Locked'}</span>
              <span>${best > 0 ? `${best} pts` : `${cfg.targetScore} goal`}</span>
            </div>
          `;

          btn.addEventListener('click', () => g.selectLevel(lvlId));
          grid.appendChild(btn);
        }

        band.appendChild(grid);
        this.el.worldMapContainer.appendChild(band);
      }
    }

    _syncLevelIntro() {
      const cfg = this.game.levelConfig;
      this.el.introBadge.textContent = `LEVEL ${cfg.id} OF ${FT.TOTAL_LEVELS} • ${cfg.difficulty.toUpperCase()}`;
      this.el.introBadge.className = `level-tag ${cfg.worldId >= 3 ? 'tag-drought' : ''}`;
      this.el.introTitle.textContent = cfg.name;
      this.el.introDesc.textContent = cfg.briefing;

      const objLines = [
        `<div><strong>🎯 Target Score:</strong> ${cfg.targetScore} points</div>`,
        `<div><strong>🧺 Target Harvests:</strong> ${cfg.targetHarvests} crops</div>`
      ];
      if (cfg.cropTargets) {
        const parts = Object.entries(cfg.cropTargets).map(
          ([k, v]) => `${FT.CROPS[k].emoji} ${v} ${FT.CROPS[k].name}`
        );
        objLines.push(`<div><strong>🌾 Required Mix:</strong> ${parts.join(', ')}</div>`);
      }
      if (cfg.minEfficiency > 0) {
        objLines.push(`<div><strong>💧 Min Water Efficiency:</strong> ${cfg.minEfficiency}%</div>`);
      }
      if (cfg.minRepairs > 0) {
        objLines.push(`<div><strong>🔧 Pipe Repairs Required:</strong> ${cfg.minRepairs}+</div>`);
      }

      const hazards = [];
      if (cfg.weatherMode === 'sunny') hazards.push('☀️ Sunny Season: +25% water consumption');
      if (cfg.hasRain) hazards.push('🌧️ Rainstorms: Close Tank Valve during rain to save water!');
      if (cfg.hasHeatwave) hazards.push('🔥 Heatwaves: Temporary +45% water surge');
      if (cfg.hasLeaks) hazards.push('🔧 Pipe Leaks: Wastes water until repaired');
      if (cfg.soilZones && cfg.soilZones.length > 0) hazards.push('🌱 Special Soil Zones (Dry / Sandy / Fertile Loam)');
      if (cfg.hasCropRotation) hazards.push('🔄 Crop Rotation: Avoid planting same crop twice on a plot');
      if (cfg.hasUpgrades) hazards.push('🛒 Farm Upgrades Shop enabled');

      this.el.introObjectives.innerHTML = `
        ${objLines.join('')}
        <div style="margin-top:6px;"><strong>💧 Water:</strong> ${cfg.startingWater} L &nbsp;|&nbsp; <strong>🪙 Coins:</strong> ${cfg.startingCoins} &nbsp;|&nbsp; <strong>⏱️ Time:</strong> ${cfg.duration}s</div>
        ${hazards.length ? `<div style="margin-top:6px;">${hazards.join('<br>')}</div>` : ''}
      `;
    }

    syncHud() {
      const g = this.game;
      const cfg = g.levelConfig;
      if (!cfg) return;

      this.el.hudLevelBadge.textContent = `LVL ${cfg.id} • ${cfg.name.toUpperCase()}`;

      // Weather badge
      const wb = this.el.hudWeatherBadge;
      if (g.weatherState === 'rain' || g.weatherState === 'rain_warning') {
        wb.textContent = g.weatherState === 'rain' ? '🌧️ Raining (Free Water!)' : '🌦️ Rain Soon';
        wb.className = 'weather-badge rain';
      } else if (g.weatherState === 'heatwave' || g.weatherState === 'heatwave_warning') {
        wb.textContent = g.weatherState === 'heatwave' ? '🔥 HEATWAVE (+45%)' : '☀️ Heatwave Soon';
        wb.className = 'weather-badge heat';
      } else if (g.weatherState === 'sunny') {
        wb.textContent = '☀️ Sunny (+25% Water)';
        wb.className = 'weather-badge heat';
      } else {
        wb.className = 'weather-badge hidden';
      }

      // Live multi-objective readout
      const objParts = [`${g.score}/${cfg.targetScore} pts`, `${g.harvestedCount}/${cfg.targetHarvests} crops`];
      const eff = g.getWaterEfficiencyPct();
      if (cfg.minEfficiency > 0) objParts.push(`Eff ${eff}/${cfg.minEfficiency}%`);
      if (cfg.minRepairs > 0) objParts.push(`Fix ${g.repairsCount}/${cfg.minRepairs}`);
      if (cfg.cropTargets) {
        const cropStr = Object.entries(cfg.cropTargets)
          .map(([k, v]) => `${FT.CROPS[k].emoji}${g.harvestedByCrop[k] || 0}/${v}`)
          .join(' ');
        objParts.push(cropStr);
      }
      this.el.hudObjText.textContent = `Goal: ${objParts.join(' • ')}`;

      const scorePct = Math.min(1, g.score / cfg.targetScore);
      const harvestPct = Math.min(1, g.harvestedCount / cfg.targetHarvests);
      const totalProg = Math.round(((scorePct + harvestPct) / 2) * 100);
      this.el.hudObjBar.style.width = `${totalProg}%`;

      const waterRounded = Math.ceil(g.water);
      this.el.hudWaterText.textContent = `${waterRounded} / ${g.maxWater} L`;
      const waterPct = Math.max(0, Math.min(100, (g.water / g.maxWater) * 100));
      this.el.hudWaterBar.style.width = `${waterPct}%`;
      this.el.hudWaterBar.classList.toggle('low', waterPct <= 25);

      this.el.hudCoinsText.textContent = g.coins;
      const counts = g.grid.countCrops();
      this.el.hudCropsText.textContent = `${counts.planted} / ${g.harvestedCount}`;
      this.el.hudScoreText.textContent = g.score;

      const secs = Math.ceil(g.timeRemaining);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      this.el.hudTimerText.textContent = `${mm}:${ss}`;
      this.el.hudTimerCard.classList.toggle('urgent', secs <= 20);

      const tut = g.getCurrentTutorialStep();
      if (tut && g.state === FT.STATES.PLAYING) {
        this.el.tutorialTitle.textContent = tut.title;
        this.el.tutorialText.textContent = tut.text;
        this.el.tutorialCard.classList.remove('hidden');
      } else {
        this.el.tutorialCard.classList.add('hidden');
      }

      if (g.state === FT.STATES.COUNTDOWN) {
        const val = Math.ceil(g.countdownTimer / 0.7);
        this.el.countdownValue.textContent = val > 0 ? String(val) : 'FARM!';
      }

      this._syncDockButtons();
    }

    _syncDockButtons() {
      const g = this.game;
      const cfg = g.levelConfig;
      const chCounts = g.grid.countChannels();

      const sig = [
        cfg.id,
        g.selectedTool,
        g.coins,
        Math.floor(g.water),
        chCounts.leaking,
        g.tankValveOpen ? 1 : 0,
        g.weatherState,
        g.upgrades.efficiency,
        g.upgrades.fertilizer,
        g.upgrades.sealant,
        g.upgrades.refill
      ].join('|');

      if (sig === this._lastDockSignature) return;
      this._lastDockSignature = sig;

      this.el.cropButtons.innerHTML = '';
      for (const cropId of cfg.availableCrops) {
        const c = FT.CROPS[cropId];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tool-btn ${g.selectedTool === cropId ? 'active' : ''}`;
        btn.disabled = g.coins < c.cost;
        btn.innerHTML = `
          <span class="tool-emoji">${c.emoji}</span>
          <span class="tool-name">${c.name}</span>
          <span class="tool-meta">${c.cost}🪙 • ${c.waterNeed}L</span>
        `;
        btn.addEventListener('click', () => {
          g.setTool(cropId);
          this._renderInspector();
        });
        this.el.cropButtons.appendChild(btn);
      }

      const tools = [
        { id: 'channel', emoji: '🟦', name: 'Channel', meta: `${cfg.channelCost}🪙` },
        { id: 'harvest', emoji: '🧺', name: 'Harvest', meta: '1-Click' },
        { id: 'remove', emoji: '🪓', name: 'Remove', meta: `+${cfg.channelRefund}🪙 pipe` }
      ];
      if (cfg.hasLeaks) {
        tools.push({
          id: 'repair',
          emoji: '🔧',
          name: 'Repair',
          meta: `${cfg.repairCost}🪙`,
          alert: chCounts.leaking > 0
        });
      }

      this.el.toolButtons.innerHTML = '';
      for (const tl of tools) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tool-btn ${g.selectedTool === tl.id ? 'active' : ''} ${tl.alert ? 'pulse-alert' : ''}`;
        btn.innerHTML = `
          <span class="tool-emoji">${tl.emoji}</span>
          <span class="tool-name">${tl.name}</span>
          <span class="tool-meta">${tl.meta}</span>
        `;
        btn.addEventListener('click', () => {
          g.setTool(tl.id);
          this._renderInspector();
        });
        this.el.toolButtons.appendChild(btn);
      }

      if (cfg.hasValveControl) {
        const vBtn = document.createElement('button');
        vBtn.type = 'button';
        const closed = !g.tankValveOpen;
        const shouldAlert = g.weatherState === 'rain' && g.tankValveOpen;
        vBtn.className = `tool-btn ${closed ? 'valve-closed' : ''} ${shouldAlert ? 'pulse-alert' : ''}`;
        vBtn.innerHTML = `
          <span class="tool-emoji">${closed ? '🔒' : '🚰'}</span>
          <span class="tool-name">Valve</span>
          <span class="tool-meta">${closed ? 'CLOSED' : 'OPEN'}</span>
        `;
        vBtn.addEventListener('click', () => g.toggleValve());
        this.el.toolButtons.appendChild(vBtn);
      }

      this.el.upgradesSection.classList.toggle('hidden', !cfg.hasUpgrades);
      if (cfg.hasUpgrades) {
        this.el.upgradeButtons.innerHTML = '';
        for (const upId of ['efficiency', 'fertilizer', 'sealant', 'refill']) {
          if (upId === 'sealant' && !cfg.hasLeaks) continue;
          const up = FT.UPGRADES[upId];
          const lvl = g.upgrades[upId] || 0;
          const maxed = lvl >= up.maxLevel;
          const cost = g.getUpgradeCost(upId);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tool-btn';
          btn.disabled = maxed || g.coins < cost;
          btn.title = up.description;
          btn.innerHTML = `
            <span class="tool-emoji">${up.icon}</span>
            <span class="tool-name">${up.name}</span>
            <span class="tool-meta">${maxed ? 'MAX' : `${cost}🪙 (${lvl}/${up.maxLevel})`}</span>
          `;
          btn.addEventListener('click', () => {
            g.buyUpgrade(upId);
            this._renderInspector();
          });
          this.el.upgradeButtons.appendChild(btn);
        }
      }

      this._renderInspector();
    }

    _renderInspector() {
      const g = this.game;
      const hover = g.hoverTile;
      if (hover) {
        const t = g.grid.getTile(hover.col, hover.row);
        if (t && t.type === 'crop') {
          const c = FT.CROPS[t.cropId];
          const stage = FT.getGrowthStage(t.progress);
          const soil = FT.SOIL_TYPES[t.soilType] || FT.SOIL_TYPES.normal;
          const statusLabels = {
            green: '🟢 Optimal Water (100% speed)',
            yellow: '🟡 Needs More Water (Slow)',
            red: '🔴 Disconnected / Dry (Paused)'
          };
          const statusText = t.withered
            ? '🥀 Withered — Clear with Remove tool'
            : t.progress >= 1
            ? '✨ MATURE — Click to Harvest!'
            : statusLabels[t.waterStatus];
          const rotNote = t.rotationFatigue ? ' • ⚠️ Repeat (-40%)' : t.rotationBonus ? ' • ↻ Rotated (+15%)' : '';
          this.el.inspectorBody.innerHTML = `
            <strong>${c.emoji} ${c.name} (${stage.label})</strong> • ${soil.name}<br>
            Growth: ${Math.round(t.progress * 100)}% • Hydration: ${Math.round(t.hydration)}%${rotNote}<br>
            ${statusText}
          `;
          return;
        }
        if (t && t.type === 'empty' && (t.soilType !== 'normal' || (g.levelConfig.hasCropRotation && t.lastCropId))) {
          const soil = FT.SOIL_TYPES[t.soilType] || FT.SOIL_TYPES.normal;
          const prev = t.lastCropId ? `<br>↻ Previous: ${FT.CROPS[t.lastCropId].emoji} ${FT.CROPS[t.lastCropId].name} (plant another!)` : '';
          this.el.inspectorBody.innerHTML = `
            <strong>${soil.name}</strong><br>${soil.note}${prev}
          `;
          return;
        }
        if (t && t.type === 'channel') {
          const stateText = t.leaking
            ? '🔧 LEAKING! Wastes water & drops downstream pressure.'
            : !g.tankValveOpen
            ? '🔒 Tank Valve CLOSED — pipe paused.'
            : t.connected
            ? '🟦 Connected & Flowing to adjacent plots.'
            : '🔴 Disconnected — connect to Water Source.';
          this.el.inspectorBody.innerHTML = `<strong>Irrigation Channel</strong><br>${stateText}`;
          return;
        }
        if (t && t.type === 'source') {
          this.el.inspectorBody.innerHTML = `
            <strong>🚰 Main Water Source</strong><br>
            Feeds adjacent crops &amp; connected channels. Tank: ${Math.ceil(g.water)} L left.
          `;
          return;
        }
        if (t && t.type === 'rock') {
          this.el.inspectorBody.innerHTML = `
            <strong>🪨 Granite Boulder</strong><br>Impassable terrain — route your irrigation around it.
          `;
          return;
        }
      }

      const crop = FT.CROPS[g.selectedTool];
      if (crop) {
        const effMult = Math.max(0.5, 1 - g.upgrades.efficiency * 0.2);
        const adjWater = Math.round(crop.waterNeed * effMult * 10) / 10;
        this.el.inspectorBody.innerHTML = `
          <strong>${crop.emoji} ${crop.name}</strong> (${crop.badge})<br>
          Cost: <strong>${crop.cost}🪙</strong> • Water: <strong>${adjWater} L</strong> • Time: <strong>${crop.growthTime}s</strong><br>
          Reward: <strong>+${crop.rewardScore} pts</strong> &amp; <strong>+${crop.rewardCoins}🪙</strong>
        `;
      } else if (g.selectedTool === 'channel') {
        this.el.inspectorBody.innerHTML = `
          <strong>🟦 Irrigation Channel</strong> (${g.levelConfig.channelCost}🪙)<br>
          Carries water to 4 adjacent plots (N/S/E/W). Keep paths compact!
        `;
      } else if (g.selectedTool === 'repair') {
        this.el.inspectorBody.innerHTML = `
          <strong>🔧 Pipe Repair</strong> (${g.levelConfig.repairCost || 8}🪙)<br>
          Click a leaking pipe to seal it and restore full downstream pressure.
        `;
      } else if (g.selectedTool === 'remove') {
        this.el.inspectorBody.innerHTML = `
          <strong>🪓 Remove / Reposition</strong><br>
          Remove channels (+${g.levelConfig.channelRefund}🪙 refund) or clear withered crops.
        `;
      } else {
        this.el.inspectorBody.innerHTML = `
          <strong>🧺 Harvest Tool</strong><br>Click any glowing mature crop to harvest points &amp; coins!
        `;
      }
    }

    _renderSummaryOverlay() {
      const g = this.game;
      const st = g.state;
      const sum = g.lastSummary;
      if (!sum) return;

      if (st === FT.STATES.VICTORY) {
        this.el.summaryBadge.textContent = '🏆 FINAL ACHIEVEMENT: MASTER FARMER';
        this.el.summaryTitle.textContent = '🎉 ULTIMATE FARM CHALLENGE CLEARED!';
        this.el.summaryStars.textContent = '★'.repeat(sum.stars) + '☆'.repeat(3 - sum.stars);
        this.el.summaryStars.classList.remove('hidden');
        this.el.summarySubtitle.textContent =
          'Congratulations! You conquered all 20 levels across all 5 worlds and earned the rank of MASTER FARMER!';

        this.el.summaryBreakdown.innerHTML = `
          <div class="breakdown-row"><span>Final Achievement</span><strong>🏅 MASTER FARMER</strong></div>
          <div class="breakdown-row"><span>Total Levels Completed</span><strong>${sum.levelsCompleted} / ${FT.TOTAL_LEVELS}</strong></div>
          <div class="breakdown-row"><span>Total Stars Earned</span><strong>★ ${sum.totalStars} / ${FT.TOTAL_LEVELS * 3}</strong></div>
          <div class="breakdown-row"><span>Total Harvested Crops</span><strong>${sum.harvestedCount}</strong></div>
          <div class="breakdown-row"><span>Water Efficiency</span><strong>${sum.efficiencyPct}%</strong></div>
          <div class="breakdown-row"><span>Coins Remaining</span><strong>${sum.coinsRemaining} 🪙</strong></div>
          <div class="breakdown-row breakdown-total"><span>TOTAL SCORE</span><span>${sum.finalScore} pts</span></div>
        `;

        this.el.summaryActions.innerHTML = '';
        this._addSummaryBtn('🔄 Replay Level 20', 'btn btn-primary btn-lg', () => g.restartCurrentLevel());
        this._addSummaryBtn('🗺️ World Map', 'btn btn-secondary', () => g.openLevelSelect());
        this._addSummaryBtn('🏠 Main Menu', 'btn btn-outline', () => g.openMainMenu());
        return;
      }

      if (st === FT.STATES.LEVEL_COMPLETE) {
        this.el.summaryBadge.textContent = sum.newRecord ? '🏆 NEW LEVEL RECORD!' : `LEVEL ${sum.levelId} COMPLETE`;
        this.el.summaryTitle.textContent = `🌿 ${sum.levelName} Cleared!`;
        this.el.summaryStars.textContent = '★'.repeat(sum.stars) + '☆'.repeat(3 - sum.stars);
        this.el.summaryStars.classList.remove('hidden');
        this.el.summarySubtitle.textContent =
          sum.levelId < FT.TOTAL_LEVELS
            ? `Level ${sum.levelId + 1} (${FT.LEVELS[sum.levelId + 1].name}) is now unlocked!`
            : 'Stage cleared!';
      } else {
        this.el.summaryBadge.textContent = 'STAGE FAILED';
        this.el.summaryTitle.textContent = `🥀 ${sum.levelName} Incomplete`;
        this.el.summaryStars.classList.add('hidden');
        this.el.summarySubtitle.textContent = sum.reasonText || 'Objective not completed before time ran out.';
      }

      this.el.summaryBreakdown.innerHTML = `
        <div class="breakdown-row"><span>Harvested Crops</span><strong>${sum.harvestedCount} / ${sum.targetHarvests}</strong></div>
        <div class="breakdown-row"><span>Water Efficiency</span><strong>${sum.efficiencyPct}% (${sum.waterRemaining} L left)</strong></div>
        <div class="breakdown-row"><span>Crop Harvest Points</span><span class="bonus-val">+${sum.cropPoints}</span></div>
        <div class="breakdown-row"><span>Time Bonus (${sum.timeRemaining}s left)</span><span class="bonus-val">+${sum.timeBonus}</span></div>
        <div class="breakdown-row"><span>Water Efficiency Bonus</span><span class="bonus-val">+${sum.waterBonus}</span></div>
        <div class="breakdown-row"><span>Objective Bonus</span><span class="bonus-val">+${sum.objectiveBonus}</span></div>
        <div class="breakdown-row"><span>Penalties</span><span class="penalty-val">-${sum.penalties}</span></div>
        <div class="breakdown-row breakdown-total"><span>FINAL SCORE</span><span>${sum.finalScore} pts</span></div>
      `;

      this.el.summaryActions.innerHTML = '';
      if (st === FT.STATES.LEVEL_COMPLETE) {
        if (sum.levelId < FT.TOTAL_LEVELS) {
          this._addSummaryBtn(`▶ Next: Level ${sum.levelId + 1}`, 'btn btn-primary btn-lg', () =>
            g.selectLevel(sum.levelId + 1)
          );
        }
        this._addSummaryBtn('🔄 Replay', 'btn btn-secondary', () => g.restartCurrentLevel());
        this._addSummaryBtn('🗺️ World Map', 'btn btn-outline', () => g.openLevelSelect());
      } else {
        this._addSummaryBtn('🔄 Retry Level', 'btn btn-primary btn-lg', () => g.restartCurrentLevel());
        this._addSummaryBtn('🗺️ World Map', 'btn btn-secondary', () => g.openLevelSelect());
        this._addSummaryBtn('🏠 Main Menu', 'btn btn-outline', () => g.openMainMenu());
      }
    }

    _addSummaryBtn(label, cls, onClick) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = cls;
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      this.el.summaryActions.appendChild(btn);
    }

    // ==================== CANVAS RENDERING ====================
    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      this._drawEnvironment(ctx);

      const S = FT.STATES;
      const showBoard =
        this.game.state === S.PLAYING ||
        this.game.state === S.COUNTDOWN ||
        this.game.state === S.PAUSED ||
        this.game.state === S.LEVEL_COMPLETE ||
        this.game.state === S.GAME_OVER ||
        this.game.state === S.VICTORY;

      if (showBoard) {
        this._drawWaterTank(ctx);
        this._drawFarmGrid(ctx);
        this._drawParticles(ctx);
        this._drawFloatingTexts(ctx);
      } else {
        this._drawMenuFarmShowcase(ctx);
      }

      if (this.game.state === S.PLAYING) {
        if (this.game.weatherState === 'heatwave') this._drawHeatwaveEffect(ctx);
        else if (this.game.weatherState === 'rain') this._drawRainEffect(ctx);
      }

      if (this.game.confetti.length > 0 && (this.game.state === S.VICTORY || this.game.state === S.LEVEL_COMPLETE)) {
        this._drawConfetti(ctx);
      }

      ctx.restore();
    }

    _drawEnvironment(ctx) {
      const w = this.viewW;
      const h = this.viewH;
      const t = this.game.ambientTime;
      const isDrought =
        this.game.state !== FT.STATES.MAIN_MENU &&
        (this.game.weatherState === 'heatwave' || this.game.weatherState === 'sunny' || this.game.currentLevelId >= 17);
      const isRain = this.game.state === FT.STATES.PLAYING && this.game.weatherState === 'rain';

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isRain) {
        bg.addColorStop(0, '#447a57');
        bg.addColorStop(1, '#2f5d40');
      } else if (isDrought) {
        bg.addColorStop(0, '#7ea844');
        bg.addColorStop(1, '#5a822b');
      } else {
        bg.addColorStop(0, '#62b346');
        bg.addColorStop(1, '#418931');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      const stripeW = 54;
      for (let x = 0; x < w; x += stripeW * 2) {
        ctx.fillRect(x, 0, stripeW, h);
      }

      const treeSpots = [
        { x: 46, y: 92, r: 26 },
        { x: w - 48, y: 105, r: 28 },
        { x: 52, y: h - 108, r: 24 },
        { x: w - 54, y: h - 115, r: 27 }
      ];
      for (let i = 0; i < treeSpots.length; i++) {
        const ts = treeSpots[i];
        const sway = Math.sin(t * 1.4 + i) * 2.5;
        ctx.fillStyle = 'rgba(15, 35, 10, 0.2)';
        ctx.beginPath();
        ctx.ellipse(ts.x + 5, ts.y + 12, ts.r, ts.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6f4518';
        ctx.fillRect(ts.x - 4, ts.y + 4, 8, 16);
        ctx.fillStyle = isDrought ? '#4f8f2d' : '#2d7a2b';
        ctx.beginPath();
        ctx.arc(ts.x + sway, ts.y, ts.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isDrought ? '#6db03f' : '#49a63d';
        ctx.beginPath();
        ctx.arc(ts.x - 5 + sway, ts.y - 6, ts.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!isRain) {
        const sunGrad = ctx.createRadialGradient(w * 0.12, 0, 10, w * 0.18, 0, w * 0.75);
        sunGrad.addColorStop(0, isDrought ? 'rgba(255, 220, 130, 0.3)' : 'rgba(255, 240, 170, 0.22)');
        sunGrad.addColorStop(1, 'rgba(255, 240, 170, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.fillStyle = 'rgba(255, 248, 200, 0.35)';
      for (let i = 0; i < 14; i++) {
        const mx = ((i * 137 + t * 14) % (w + 40)) - 20;
        const my = (i * 89 + Math.sin(t + i) * 18) % h;
        ctx.beginPath();
        ctx.arc(mx, my, 2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawMenuFarmShowcase(ctx) {
      const cx = this.viewW / 2;
      const cy = this.viewH / 2;
      const t = this.game.ambientTime;

      ctx.save();
      ctx.globalAlpha = 0.45;
      const cols = 6;
      const rows = 4;
      const size = Math.min(72, this.viewW / 9);
      const startX = cx - (cols * size) / 2;
      const startY = cy - (rows * size) / 2;
      const icons = ['wheat', 'carrot', 'tomato', 'corn', 'sunflower', 'pumpkin'];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = startX + c * size;
          const py = startY + r * size;
          this._roundRect(ctx, px + 3, py + 3, size - 6, size - 6, 10);
          ctx.fillStyle = '#7f5539';
          ctx.fill();

          if (r === 1) {
            ctx.fillStyle = '#2ec4f1';
            ctx.fillRect(px + 3, py + size * 0.34, size - 6, size * 0.32);
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            const offset = (t * 45 + c * 18) % (size - 16);
            ctx.fillRect(px + 6 + offset, py + size * 0.46, 10, 4);
          } else {
            this._drawCropVisual(ctx, icons[(c + r) % icons.length], px + size / 2, py + size / 2, size * 0.4, 1.0, t + c);
          }
        }
      }
      ctx.restore();
    }

    _drawWaterTank(ctx) {
      const { tankX, tankW, x, y, tileSize, height } = this.board;
      const sources = this.game.grid.sources;
      const tankH = Math.min(height * 0.85, tileSize * 2.3);
      const tankY = y + height / 2 - tankH / 2;
      const pipeRight = tankX + tankW;
      const manifoldX = pipeRight + (x - pipeRight) * 0.45;
      const pipeActive = this.game.water > 0 && this.game.tankValveOpen;

      // Manifold pipes connecting Tank to every left-edge Water Source
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = Math.max(6, tileSize * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pipeRight - 2, y + height / 2);
      ctx.lineTo(manifoldX, y + height / 2);
      for (const src of sources) {
        const sy = y + src.row * tileSize + tileSize / 2;
        const sx = x + src.col * tileSize + 6;
        ctx.moveTo(manifoldX, y + height / 2);
        ctx.lineTo(manifoldX, sy);
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      if (pipeActive) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(3, tileSize * 0.11);
        ctx.stroke();
      }

      // Tank shadow & body
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      this._roundRect(ctx, tankX + 4, tankY + 6, tankW, tankH, 14);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = this.game.tankValveOpen ? '#94a3b8' : '#38bdf8';
      ctx.lineWidth = 3;
      this._roundRect(ctx, tankX, tankY, tankW, tankH, 14);
      ctx.fill();
      ctx.stroke();

      const pad = 7;
      const winX = tankX + pad;
      const winY = tankY + pad + 14;
      const winW = tankW - pad * 2;
      const winH = tankH - pad * 2 - 22;

      ctx.fillStyle = '#1e293b';
      this._roundRect(ctx, winX, winY, winW, winH, 8);
      ctx.fill();

      const ratio = Math.max(0, Math.min(1, this.game.water / this.game.maxWater));
      if (ratio > 0) {
        const fillH = winH * ratio;
        const fillY = winY + winH - fillH;
        ctx.save();
        this._roundRect(ctx, winX, winY, winW, winH, 8);
        ctx.clip();

        const wg = ctx.createLinearGradient(0, fillY, 0, winY + winH);
        wg.addColorStop(0, '#38bdf8');
        wg.addColorStop(1, '#0284c7');
        ctx.fillStyle = wg;
        ctx.fillRect(winX, fillY, winW, fillH);

        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        const waveY = fillY + Math.sin(this.game.ambientTime * 4) * 2;
        ctx.fillRect(winX, waveY, winW, 3);
        ctx.restore();
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${Math.max(10, Math.round(tileSize * 0.16))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(this.game.tankValveOpen ? 'TANK' : 'CLOSED', tankX + tankW / 2, tankY + 14);
      ctx.fillStyle = ratio <= 0.2 ? '#fca5a5' : '#bae6fd';
      ctx.fillText(`${Math.ceil(this.game.water)}L`, tankX + tankW / 2, tankY + tankH - 5);
    }

    _drawFarmGrid(ctx) {
      const grid = this.game.grid;
      const { x, y, tileSize, width, height } = this.board;
      const t = this.game.ambientTime;

      ctx.fillStyle = '#5c3a21';
      this._roundRect(ctx, x - 10, y - 10, width + 20, height + 20, 18);
      ctx.fill();
      ctx.fillStyle = '#3d6b28';
      this._roundRect(ctx, x - 4, y - 4, width + 8, height + 8, 14);
      ctx.fill();

      for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
          const tile = grid.tiles[r][c];
          const px = x + c * tileSize;
          const py = y + r * tileSize;
          const isHovered =
            this.game.hoverTile &&
            this.game.hoverTile.col === c &&
            this.game.hoverTile.row === r;

          this._drawTile(ctx, tile, px, py, tileSize, t, isHovered);
        }
      }
    }

    _drawTile(ctx, tile, px, py, size, t, isHovered) {
      const pad = 3;
      const bx = px + pad;
      const by = py + pad;
      const bs = size - pad * 2;
      const soil = FT.SOIL_TYPES[tile.soilType] || FT.SOIL_TYPES.normal;

      if (tile.type === 'empty') {
        ctx.fillStyle = soil.color;
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.fill();

        if (tile.soilType === 'dry') {
          ctx.strokeStyle = 'rgba(72, 45, 22, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx + 8, by + bs * 0.3);
          ctx.lineTo(bx + bs * 0.5, by + bs * 0.55);
          ctx.lineTo(bx + bs - 10, by + bs * 0.35);
          ctx.stroke();
        } else if (tile.soilType === 'sandy') {
          ctx.fillStyle = 'rgba(255, 240, 190, 0.32)';
          ctx.beginPath();
          ctx.arc(bx + bs * 0.3, by + bs * 0.35, 2, 0, Math.PI * 2);
          ctx.arc(bx + bs * 0.7, by + bs * 0.65, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (tile.soilType === 'loam') {
          ctx.fillStyle = 'rgba(30, 15, 5, 0.25)';
          ctx.beginPath();
          ctx.arc(bx + bs * 0.28, by + bs * 0.3, 2.2, 0, Math.PI * 2);
          ctx.arc(bx + bs * 0.68, by + bs * 0.72, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = 'rgba(65, 36, 18, 0.24)';
        ctx.lineWidth = 2;
        for (let i = 1; i <= 3; i++) {
          const ly = by + (bs * i) / 4;
          ctx.beginPath();
          ctx.moveTo(bx + 8, ly);
          ctx.lineTo(bx + bs - 8, ly);
          ctx.stroke();
        }

        // Subtle rotation indicator when Crop Rotation is enabled
        if (this.game.levelConfig.hasCropRotation && tile.lastCropId) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.font = `${Math.max(10, Math.round(size * 0.22))}px sans-serif`;
          ctx.textAlign = 'right';
          ctx.fillText(FT.CROPS[tile.lastCropId].emoji, bx + bs - 5, by + 15);
        }
      } else if (tile.type === 'rock') {
        ctx.fillStyle = '#607443';
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.fill();
        this._drawRock(ctx, px + size / 2, py + size / 2, size * 0.36);
      } else if (tile.type === 'source') {
        ctx.fillStyle = '#475569';
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.fill();
        this._drawWaterSourceTile(ctx, px + size / 2, py + size / 2, bs, tile.connected, t);
      } else if (tile.type === 'channel') {
        ctx.fillStyle = '#5a7d3c';
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.fill();
        this._drawChannelTile(ctx, tile, px, py, size, t);
      } else if (tile.type === 'crop') {
        ctx.fillStyle = soil.cropBg;
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.fill();
        this._drawCropTile(ctx, tile, px, py, size, t);
      }

      if (isHovered && this.game.state === FT.STATES.PLAYING) {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        this._roundRect(ctx, bx, by, bs, bs, 10);
        ctx.stroke();

        if (tile.type === 'empty') {
          ctx.globalAlpha = 0.45;
          if (this.game.selectedTool === 'channel') {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + size * 0.34, py + size * 0.34, size * 0.32, size * 0.32);
          } else if (FT.CROPS[this.game.selectedTool]) {
            this._drawCropVisual(ctx, this.game.selectedTool, px + size / 2, py + size / 2, size * 0.32, 0.7, t);
          }
        }
        ctx.restore();
      }
    }

    _drawRock(ctx, cx, cy, r) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx + 3, cy + r * 0.45, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78828c';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy + r * 0.35);
      ctx.lineTo(cx - r * 0.55, cy - r * 0.65);
      ctx.lineTo(cx + r * 0.25, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.1);
      ctx.lineTo(cx + r * 0.75, cy + r * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9aa5b1';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy - r * 0.52);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.65);
      ctx.lineTo(cx + r * 0.4, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.35, cy - r * 0.05);
      ctx.closePath();
      ctx.fill();
    }

    _drawWaterSourceTile(ctx, cx, cy, bs, hasWater, t) {
      const r = bs * 0.39;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hasWater ? '#0284c7' : this.game.tankValveOpen ? '#7f1d1d' : '#475569';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      if (hasWater) {
        const pulse = (Math.sin(t * 4) + 1) * 0.5;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.35 + pulse * 0.35), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawChannelTile(ctx, tile, px, py, size, t) {
      const cx = px + size / 2;
      const cy = py + size / 2;
      const rimW = size * 0.38;
      const waterW = size * 0.24;
      const half = size / 2;

      const drawArms = (width, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(cx - width / 2, cy - width / 2, width, width);
        if (tile.mask.n) ctx.fillRect(cx - width / 2, py, width, half);
        if (tile.mask.s) ctx.fillRect(cx - width / 2, cy, width, half);
        if (tile.mask.w) ctx.fillRect(px, cy - width / 2, half, width);
        if (tile.mask.e) ctx.fillRect(cx, cy - width / 2, half, width);
      };

      drawArms(rimW, '#64748b');

      const innerColor = tile.connected
        ? '#2ec4f1'
        : !this.game.tankValveOpen && tile.flowDist < Infinity
        ? '#64748b'
        : '#c94c4c';
      drawArms(waterW, innerColor);

      if (tile.connected) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        const pulse = (Math.sin(t * 5 - tile.flowDist) + 1) * 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 3 + pulse * 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.game.tankValveOpen) {
        ctx.fillStyle = '#ef233c';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tile.leaking) {
        for (let i = 0; i < 4; i++) {
          const ang = t * 6 + i * 1.57;
          const dist = ((t * 28 + i * 7) % 18) + 4;
          ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        const badgeR = size * 0.17 + Math.sin(t * 8) * 1.5;
        ctx.fillStyle = '#ef233c';
        ctx.beginPath();
        ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.round(size * 0.2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', cx, cy + 1);
      }
    }

    _drawCropTile(ctx, tile, px, py, size, t) {
      const pad = 3;
      const bx = px + pad;
      const by = py + pad;
      const bs = size - pad * 2;
      const cx = px + size / 2;
      const cy = py + size / 2;

      const statusColorMap = {
        green: '#38b000',
        yellow: '#ffbe0b',
        red: '#ef233c'
      };
      const ringColor = tile.withered ? '#7f1d1d' : statusColorMap[tile.waterStatus] || '#ef233c';

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = tile.progress >= 1 && !tile.withered ? 3.5 : 2.5;
      this._roundRect(ctx, bx, by, bs, bs, 10);
      ctx.stroke();

      if (tile.progress >= 1 && !tile.withered) {
        const glow = 0.22 + (Math.sin(t * 5) + 1) * 0.12;
        ctx.fillStyle = `rgba(255, 214, 10, ${glow})`;
        this._roundRect(ctx, bx + 2, by + 2, bs - 4, bs - 4, 8);
        ctx.fill();
      }

      const bounce = tile.animTimer > 0 ? 1 + Math.sin(tile.animTimer * 18) * 0.14 : 1;
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.scale(bounce, bounce);
      if (tile.withered) {
        this._drawWitheredVisual(ctx, size * 0.34);
      } else {
        this._drawCropVisual(ctx, tile.cropId, 0, 0, size * 0.35, tile.progress, t + tile.decorSeed);
      }
      ctx.restore();

      ctx.fillStyle = ringColor;
      ctx.strokeStyle = '#1b2618';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx + bs - 8, by + 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!tile.withered) {
        const barW = bs - 12;
        const barX = bx + 6;
        const barY = by + bs - 9;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        this._roundRect(ctx, barX, barY, barW, 5, 3);
        ctx.fill();

        ctx.fillStyle = tile.progress >= 1 ? '#ffd60a' : '#80ed99';
        this._roundRect(ctx, barX, barY, Math.max(2, barW * tile.progress), 5, 3);
        ctx.fill();
      }
    }

    _drawCropVisual(ctx, cropId, x, y, r, progress, t) {
      const sway = Math.sin(t * 2.5) * 2.2;

      if (progress < 0.25) {
        ctx.fillStyle = '#5c3a21';
        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.25, r * 0.55, r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e9c46a';
        ctx.beginPath();
        ctx.arc(x - r * 0.16, y + r * 0.18, r * 0.12, 0, Math.PI * 2);
        ctx.arc(x + r * 0.16, y + r * 0.22, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      if (progress < 0.6) {
        ctx.strokeStyle = '#52b788';
        ctx.lineWidth = Math.max(2, r * 0.14);
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.35);
        ctx.quadraticCurveTo(x + sway * 0.5, y, x + sway, y - r * 0.25);
        ctx.stroke();

        ctx.fillStyle = '#74c69d';
        ctx.beginPath();
        ctx.ellipse(x - r * 0.22 + sway, y - r * 0.22, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x + r * 0.22 + sway, y - r * 0.22, r * 0.22, r * 0.12, 0.5, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      const mature = progress >= 1;

      if (cropId === 'wheat') {
        const stalkColor = mature ? '#f4c542' : '#95d5b2';
        for (let i = -1; i <= 1; i++) {
          const sx = x + i * r * 0.32;
          ctx.strokeStyle = mature ? '#d49b1a' : '#52b788';
          ctx.lineWidth = Math.max(2, r * 0.11);
          ctx.beginPath();
          ctx.moveTo(sx, y + r * 0.42);
          ctx.lineTo(sx + sway, y - r * 0.45);
          ctx.stroke();

          ctx.fillStyle = stalkColor;
          ctx.beginPath();
          ctx.ellipse(sx + sway, y - r * 0.42, r * 0.15, r * 0.3, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cropId === 'carrot') {
        ctx.fillStyle = '#38b000';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(x + i * r * 0.2 + sway * 0.7, y - r * 0.32, r * 0.15, r * 0.32, i * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = mature ? '#ff7b00' : '#ffaa5a';
        ctx.beginPath();
        ctx.moveTo(x - r * 0.32, y - r * 0.05);
        ctx.lineTo(x + r * 0.32, y - r * 0.05);
        ctx.lineTo(x, y + r * 0.58);
        ctx.closePath();
        ctx.fill();
      } else if (cropId === 'tomato') {
        ctx.strokeStyle = '#2b9348';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.45);
        ctx.lineTo(x + sway * 0.6, y - r * 0.35);
        ctx.stroke();

        const tr = mature ? r * 0.28 : r * 0.2;
        const tomColor = mature ? '#ef233c' : '#80b918';
        ctx.fillStyle = tomColor;
        ctx.beginPath();
        ctx.arc(x - r * 0.24 + sway * 0.4, y + r * 0.05, tr, 0, Math.PI * 2);
        ctx.arc(x + r * 0.24 + sway * 0.4, y - r * 0.1, tr, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#55a630';
        ctx.beginPath();
        ctx.arc(x + sway * 0.5, y - r * 0.38, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (cropId === 'corn') {
        ctx.strokeStyle = '#38b000';
        ctx.lineWidth = Math.max(3, r * 0.18);
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.48);
        ctx.lineTo(x + sway, y - r * 0.52);
        ctx.stroke();

        ctx.fillStyle = mature ? '#ffd60a' : '#c7f9cc';
        ctx.beginPath();
        ctx.ellipse(x + sway * 0.6, y - r * 0.08, r * 0.24, r * 0.4, 0.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#52b788';
        ctx.beginPath();
        ctx.ellipse(x - r * 0.22 + sway * 0.4, y + r * 0.12, r * 0.14, r * 0.32, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x + r * 0.24 + sway * 0.4, y + r * 0.12, r * 0.14, r * 0.32, 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (cropId === 'sunflower') {
        ctx.strokeStyle = '#386641';
        ctx.lineWidth = Math.max(3, r * 0.14);
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.46);
        ctx.lineTo(x + sway, y - r * 0.18);
        ctx.stroke();

        const headX = x + sway;
        const headY = y - r * 0.2;
        const petals = 8;
        ctx.fillStyle = mature ? '#ffb703' : '#d9ed92';
        for (let i = 0; i < petals; i++) {
          const ang = (Math.PI * 2 * i) / petals + t * 0.3;
          ctx.beginPath();
          ctx.ellipse(
            headX + Math.cos(ang) * r * 0.28,
            headY + Math.sin(ang) * r * 0.28,
            r * 0.18,
            r * 0.1,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = '#582f0e';
        ctx.beginPath();
        ctx.arc(headX, headY, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#2d6a4f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x - r * 0.35, y - r * 0.25, r * 0.25, 0, Math.PI);
        ctx.stroke();

        const pr = mature ? r * 0.54 : r * 0.38;
        ctx.fillStyle = mature ? '#f26419' : '#70a347';
        ctx.beginPath();
        ctx.ellipse(x - pr * 0.32, y + r * 0.08, pr * 0.62, pr * 0.78, 0, 0, Math.PI * 2);
        ctx.ellipse(x + pr * 0.32, y + r * 0.08, pr * 0.62, pr * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = mature ? '#ff7f2a' : '#8ac926';
        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.08, pr * 0.56, pr * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#40916c';
        ctx.fillRect(x - 3, y - pr * 0.9, 6, pr * 0.32);
      }
    }

    _drawWitheredVisual(ctx, r) {
      ctx.strokeStyle = '#6b4f3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.4);
      ctx.quadraticCurveTo(-r * 0.3, -r * 0.1, -r * 0.5, r * 0.05);
      ctx.moveTo(0, r * 0.4);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.05, r * 0.45, r * 0.15);
      ctx.stroke();
    }

    _drawHeatwaveEffect(ctx) {
      const pulse = 0.12 + (Math.sin(this.game.ambientTime * 4) + 1) * 0.05;
      ctx.fillStyle = `rgba(255, 125, 0, ${pulse})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    _drawRainEffect(ctx) {
      const t = this.game.ambientTime;
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 45; i++) {
        const rx = ((i * 97 + t * 140) % (this.viewW + 60)) - 30;
        const ry = ((i * 71 + t * 380) % (this.viewH + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 14);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawParticles(ctx) {
      for (const p of this.game.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawFloatingTexts(ctx) {
      for (const ft of this.game.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 0.5));
        ctx.font = '900 14px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15, 25, 15, 0.85)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    _drawConfetti(ctx) {
      for (const c of this.game.confetti) {
        ctx.save();
        ctx.translate(c.x * this.viewW, c.y * this.viewH);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }
  }

  FT.FarmUI = FarmUI;
})(window.FT = window.FT || {});
