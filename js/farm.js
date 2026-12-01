/**
 * farm.js — FarmGrid data model, tile state mutations, and crop/channel helpers.
 */
(function (FT) {
  'use strict';

  class FarmGrid {
    constructor() {
      this.cols = 6;
      this.rows = 5;
      this.source = { col: 0, row: 2 };
      this.tiles = [];
      this.networkStats = {
        hasWater: true,
        connectedChannels: 0,
        leakingChannels: 0,
        irrigatedCrops: 0,
        dryCrops: 0
      };
    }

    init(levelConfig) {
      this.cols = levelConfig.cols;
      this.rows = levelConfig.rows;
      this.source = { col: levelConfig.source.col, row: levelConfig.source.row };
      this.tiles = [];

      const rockSet = new Set(
        (levelConfig.rocks || []).map((rk) => `${rk.col},${rk.row}`)
      );

      for (let r = 0; r < this.rows; r++) {
        const rowArr = [];
        for (let c = 0; c < this.cols; c++) {
          let type = 'empty';
          if (c === this.source.col && r === this.source.row) {
            type = 'source';
          } else if (rockSet.has(`${c},${r}`)) {
            type = 'rock';
          }
          rowArr.push(this._createTile(c, r, type));
        }
        this.tiles.push(rowArr);
      }
    }

    _createTile(col, row, type) {
      return {
        col,
        row,
        type,
        connected: false,
        flowDist: Infinity,
        leaksOnPath: Infinity,
        reducedPressure: false,
        leaking: false,
        mask: { n: false, e: false, s: false, w: false },
        // Crop-specific fields
        cropId: null,
        progress: 0,
        hydration: 0,
        waterStatus: 'red',
        optimalTime: 0,
        totalAge: 0,
        dryTimer: 0,
        withered: false,
        animTimer: 0,
        decorSeed: ((col * 73856093) ^ (row * 19349663)) & 255
      };
    }

    inBounds(col, row) {
      return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
    }

    getTile(col, row) {
      if (!this.inBounds(col, row)) return null;
      return this.tiles[row][col];
    }

    canPlant(col, row) {
      const tile = this.getTile(col, row);
      return Boolean(tile && tile.type === 'empty');
    }

    plantCrop(col, row, cropId) {
      const tile = this.getTile(col, row);
      if (!tile || tile.type !== 'empty') return false;

      tile.type = 'crop';
      tile.cropId = cropId;
      tile.progress = 0;
      tile.hydration = 42;
      tile.waterStatus = 'yellow';
      tile.optimalTime = 0;
      tile.totalAge = 0;
      tile.dryTimer = 0;
      tile.withered = false;
      tile.animTimer = 0.35;
      tile.leaking = false;
      return true;
    }

    canPlaceChannel(col, row) {
      const tile = this.getTile(col, row);
      return Boolean(tile && tile.type === 'empty');
    }

    placeChannel(col, row) {
      const tile = this.getTile(col, row);
      if (!tile || tile.type !== 'empty') return false;

      tile.type = 'channel';
      tile.leaking = false;
      tile.animTimer = 0.3;
      return true;
    }

    removeTile(col, row) {
      const tile = this.getTile(col, row);
      if (!tile) return null;
      if (tile.type !== 'channel' && tile.type !== 'crop') return null;

      const removedType = tile.type;
      const wasWithered = tile.withered;
      const cropId = tile.cropId;
      this.tiles[row][col] = this._createTile(col, row, 'empty');
      return { removedType, wasWithered, cropId };
    }

    harvestCrop(col, row) {
      const tile = this.getTile(col, row);
      if (!tile || tile.type !== 'crop' || tile.withered || tile.progress < 1) {
        return null;
      }
      const result = {
        cropId: tile.cropId,
        optimalRatio: tile.totalAge > 0 ? tile.optimalTime / tile.totalAge : 1,
        hydration: tile.hydration
      };
      this.tiles[row][col] = this._createTile(col, row, 'empty');
      return result;
    }

    repairChannel(col, row) {
      const tile = this.getTile(col, row);
      if (!tile || tile.type !== 'channel' || !tile.leaking) return false;
      tile.leaking = false;
      tile.animTimer = 0.35;
      return true;
    }

    sealAllLeaks() {
      let sealed = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.tiles[r][c];
          if (t.type === 'channel' && t.leaking) {
            t.leaking = false;
            t.animTimer = 0.35;
            sealed++;
          }
        }
      }
      return sealed;
    }

    triggerRandomLeak(maxActive) {
      const candidates = [];
      let currentLeaks = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.tiles[r][c];
          if (t.type === 'channel') {
            if (t.leaking) {
              currentLeaks++;
            } else if (t.connected) {
              candidates.push(t);
            }
          }
        }
      }
      if (currentLeaks >= maxActive || candidates.length === 0) return null;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      pick.leaking = true;
      pick.animTimer = 0.4;
      return pick;
    }

    recalculateNetwork(tankWater) {
      this.networkStats = FT.Irrigation.solveNetwork(
        this.tiles,
        this.cols,
        this.rows,
        this.source,
        tankWater
      );
      return this.networkStats;
    }

    countCrops() {
      let planted = 0;
      let mature = 0;
      let withered = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.tiles[r][c];
          if (t.type === 'crop') {
            if (t.withered) {
              withered++;
            } else {
              planted++;
              if (t.progress >= 1) mature++;
            }
          }
        }
      }
      return { planted, mature, withered };
    }

    countChannels() {
      let total = 0;
      let connected = 0;
      let leaking = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.tiles[r][c];
          if (t.type === 'channel') {
            total++;
            if (t.connected) connected++;
            if (t.leaking) leaking++;
          }
        }
      }
      return { total, connected, leaking };
    }
  }

  FT.FarmGrid = FarmGrid;
})(window.FT = window.FT || {});
