/**
 * crops.js — Crop definitions, growth stages, water requirements, and level configs.
 */
(function (FT) {
  'use strict';

  const CROPS = {
    wheat: {
      id: 'wheat',
      name: 'Wheat',
      emoji: '🌾',
      cost: 10,
      waterNeed: 12,        // Total liters needed over growth duration
      growthTime: 8,        // Seconds to reach 100% under optimal irrigation
      rewardScore: 35,
      rewardCoins: 22,
      witherTime: 16,       // Seconds at 0% hydration before withering
      color: '#f4c542',
      accent: '#d49b1a',
      badge: 'Low Water • Fast',
      description: 'Quick-growing grain that sips water gently. Ideal for tight budgets and fast returns.'
    },
    carrot: {
      id: 'carrot',
      name: 'Carrot',
      emoji: '🥕',
      cost: 18,
      waterNeed: 22,
      growthTime: 12,
      rewardScore: 70,
      rewardCoins: 38,
      witherTime: 15,
      color: '#ff7b29',
      accent: '#3ea344',
      badge: 'Balanced • Reliable',
      description: 'Crisp root vegetable with balanced water usage, steady growth, and solid harvest value.'
    },
    corn: {
      id: 'corn',
      name: 'Corn',
      emoji: '🌽',
      cost: 30,
      waterNeed: 36,
      growthTime: 16,
      rewardScore: 125,
      rewardCoins: 65,
      witherTime: 14,
      color: '#ffd93d',
      accent: '#4d9e38',
      badge: 'High Yield • Thirsty',
      description: 'Tall golden stalks demanding steady irrigation. Pays off handsomely when kept green.'
    },
    pumpkin: {
      id: 'pumpkin',
      name: 'Pumpkin',
      emoji: '🎃',
      cost: 45,
      waterNeed: 50,
      growthTime: 22,
      rewardScore: 220,
      rewardCoins: 105,
      witherTime: 14,
      color: '#f26419',
      accent: '#2f7a32',
      badge: 'Premium • Heavy Water',
      description: 'Prize autumn giant. Needs generous water and time, delivering massive arcade points.'
    }
  };

  /**
   * Growth stages derived from normalized progress (0..1).
   */
  const GROWTH_STAGES = [
    { id: 'seed', label: 'Seed', min: 0 },
    { id: 'sprout', label: 'Sprout', min: 0.25 },
    { id: 'growing', label: 'Growing', min: 0.6 },
    { id: 'mature', label: 'Mature', min: 1.0 }
  ];

  function getGrowthStage(progress) {
    if (progress >= 1) return GROWTH_STAGES[3];
    if (progress >= 0.6) return GROWTH_STAGES[2];
    if (progress >= 0.25) return GROWTH_STAGES[1];
    return GROWTH_STAGES[0];
  }

  function getWaterRate(cropId) {
    const crop = CROPS[cropId];
    return crop ? crop.waterNeed / crop.growthTime : 0;
  }

  /**
   * Level definitions for Level 1 (Green Valley) and Level 2 (Drought Survival).
   */
  const LEVELS = {
    1: {
      id: 1,
      name: 'GREEN VALLEY',
      subtitle: 'Beginner Farm',
      cols: 6,
      rows: 5,
      source: { col: 0, row: 2 },
      rocks: [],
      duration: 120,
      startingWater: 280,
      maxWater: 280,
      startingCoins: 110,
      channelCost: 5,
      channelRefund: 5,
      channelUpkeep: 0.08,
      availableCrops: ['wheat', 'carrot', 'corn'],
      targetScore: 600,
      targetHarvests: 8,
      objectiveBonus: 150,
      hasLeaks: false,
      hasHeatwave: false,
      hasUpgrades: false,
      heatwaveWindows: [],
      tutorialSteps: [
        {
          id: 'select_crop',
          title: '1. Select a Crop',
          text: 'Click Wheat, Carrot, or Corn in the Crop Panel below to inspect and pick your seed.'
        },
        {
          id: 'plant_crop',
          title: '2. Plant on Soil',
          text: 'Click an empty grass plot near the Water Tank (or anywhere on the grid) to plant.'
        },
        {
          id: 'place_channel',
          title: '3. Route Irrigation',
          text: 'Select the Irrigation Channel tool and connect tiles from the Water Tank to touch your crops.'
        },
        {
          id: 'harvest_crop',
          title: '4. Grow & Harvest',
          text: 'Watch crops turn Green and mature! Click any glowing ripe crop to harvest points & coins.'
        }
      ],
      briefing: 'Learn the ropes in Green Valley! Plant crops, connect irrigation channels from the Water Tank, keep plots Green, and hit 600 pts + 8 harvests before time runs out.'
    },
    2: {
      id: 2,
      name: 'DROUGHT SURVIVAL',
      subtitle: 'Drought Challenge',
      cols: 7,
      rows: 5,
      source: { col: 0, row: 2 },
      rocks: [
        { col: 2, row: 1 },
        { col: 3, row: 3 },
        { col: 5, row: 1 }
      ],
      duration: 120,
      startingWater: 215,
      maxWater: 260,
      startingCoins: 125,
      channelCost: 6,
      channelRefund: 4,
      repairCost: 8,
      channelUpkeep: 0.09,
      availableCrops: ['wheat', 'carrot', 'corn', 'pumpkin'],
      targetScore: 850,
      targetHarvests: 10,
      objectiveBonus: 250,
      hasLeaks: true,
      leakInterval: [18, 24],
      leakWasteRate: 1.2,
      maxActiveLeaks: 2,
      hasHeatwave: true,
      heatwaveWindows: [
        { warnAt: 26, start: 30, end: 50 },
        { warnAt: 72, start: 76, end: 96 }
      ],
      heatwaveMultiplier: 1.45,
      hasUpgrades: true,
      briefing: 'Water is scarce! Route channels around boulders, watch for pipe leaks, survive two intense Heatwaves, and spend coins wisely on upgrades to reach 850 pts & 10 harvests.'
    }
  };

  const UPGRADES = {
    efficiency: {
      id: 'efficiency',
      name: 'Drip Pipes',
      icon: '💧',
      baseCost: 45,
      costStep: 20,
      maxLevel: 2,
      description: '-20% water used by crops & channels per level'
    },
    fertilizer: {
      id: 'fertilizer',
      name: 'Bio Boost',
      icon: '⚡',
      baseCost: 45,
      costStep: 20,
      maxLevel: 2,
      description: '+25% faster crop growth speed per level'
    },
    sealant: {
      id: 'sealant',
      name: 'Pipe Sealant',
      icon: '🛡️',
      baseCost: 40,
      costStep: 0,
      maxLevel: 1,
      description: 'Repairs all leaks now & prevents future leaks'
    },
    refill: {
      id: 'refill',
      name: 'Water Tanker',
      icon: '🚰',
      baseCost: 50,
      costStep: 15,
      maxLevel: 2,
      waterGain: 55,
      description: 'Emergency +55 L water refill (max 2 uses)'
    }
  };

  FT.CROPS = CROPS;
  FT.GROWTH_STAGES = GROWTH_STAGES;
  FT.getGrowthStage = getGrowthStage;
  FT.getWaterRate = getWaterRate;
  FT.LEVELS = LEVELS;
  FT.UPGRADES = UPGRADES;
})(window.FT = window.FT || {});
