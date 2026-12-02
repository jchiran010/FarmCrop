/**
 * crops.js — Crop definitions (6 varieties), soil types, growth stages, and upgrades.
 */
(function (FT) {
  'use strict';

  const CROPS = {
    wheat: {
      id: 'wheat',
      name: 'Wheat',
      emoji: '🌾',
      cost: 10,
      waterNeed: 12,
      growthTime: 8,
      rewardScore: 35,
      rewardCoins: 22,
      witherTime: 16,
      color: '#f4c542',
      accent: '#d49b1a',
      badge: 'Low Water • Fast',
      preferredSoils: ['normal', 'loam'],
      description: 'Quick-growing grain that sips water gently. Thrives in normal and rich loam soil.'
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
      badge: 'Balanced • Sandy Lover',
      preferredSoils: ['sandy', 'loam'],
      description: 'Crisp root crop with steady returns. Grows fastest in sandy and rich loam soil.'
    },
    tomato: {
      id: 'tomato',
      name: 'Tomato',
      emoji: '🍅',
      cost: 24,
      waterNeed: 28,
      growthTime: 14,
      rewardScore: 95,
      rewardCoins: 50,
      witherTime: 14,
      color: '#ef233c',
      accent: '#2b9348',
      badge: 'Juicy • Loam Lover',
      preferredSoils: ['loam'],
      description: 'Vibrant vine crop with crisp mid-game value. Loves fertile loam soil.'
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
      preferredSoils: ['loam', 'normal'],
      description: 'Tall golden stalks demanding steady irrigation. Pays off handsomely when kept green.'
    },
    sunflower: {
      id: 'sunflower',
      name: 'Sunflower',
      emoji: '🌻',
      cost: 34,
      waterNeed: 26,
      growthTime: 15,
      rewardScore: 145,
      rewardCoins: 72,
      witherTime: 18,
      color: '#ffb703',
      accent: '#386641',
      badge: 'Sun Hardy • Efficient',
      preferredSoils: ['sandy', 'dry'],
      droughtHardy: true,
      description: 'Sun-resilient crop that thrives in sandy or dry plots and resists heatwaves.'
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
      preferredSoils: ['loam'],
      description: 'Prize autumn giant. Needs generous water and time, delivering massive arcade points.'
    }
  };

  const SOIL_TYPES = {
    normal: {
      id: 'normal',
      name: 'Plowed Soil',
      color: '#8d5b3c',
      cropBg: '#73482c',
      speedMult: 1.0,
      waterMult: 1.0,
      dryDecayMult: 1.0,
      note: 'Balanced soil (100% speed & water).'
    },
    dry: {
      id: 'dry',
      name: 'Dry Cracked Soil',
      color: '#b0895a',
      cropBg: '#967145',
      speedMult: 0.75,
      waterMult: 1.15,
      dryDecayMult: 1.25,
      note: 'Parched soil: slower growth (-25%) & dries faster. Sunflowers resist penalty!'
    },
    loam: {
      id: 'loam',
      name: 'Fertile Loam',
      color: '#5b3a24',
      cropBg: '#4a2e1b',
      speedMult: 1.25,
      waterMult: 0.9,
      dryDecayMult: 0.85,
      note: 'Rich dark soil: +25% growth speed & -10% water demand.'
    },
    sandy: {
      id: 'sandy',
      name: 'Sandy Soil',
      color: '#cfa968',
      cropBg: '#b8904f',
      speedMult: 0.85,
      waterMult: 1.15,
      dryDecayMult: 1.15,
      note: 'Warm sandy soil: Carrots & Sunflowers get +30% speed; heavy crops grow slower.'
    }
  };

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

  function getSoilModifiers(cropId, soilId) {
    const crop = CROPS[cropId];
    const soil = SOIL_TYPES[soilId] || SOIL_TYPES.normal;
    let speedMult = soil.speedMult;
    let waterMult = soil.waterMult;
    let dryDecayMult = soil.dryDecayMult;

    if (crop) {
      if (soil.id === 'dry' && crop.droughtHardy) {
        speedMult = 1.05;
        waterMult = 0.95;
        dryDecayMult = 0.85;
      } else if (soil.id === 'sandy' && crop.preferredSoils.includes('sandy')) {
        speedMult = 1.3;
        waterMult = 0.95;
      } else if (soil.id === 'loam' && crop.preferredSoils.includes('loam')) {
        speedMult = 1.32;
        waterMult = 0.88;
      }
    }
    return { speedMult, waterMult, dryDecayMult };
  }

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
  FT.SOIL_TYPES = SOIL_TYPES;
  FT.GROWTH_STAGES = GROWTH_STAGES;
  FT.getGrowthStage = getGrowthStage;
  FT.getWaterRate = getWaterRate;
  FT.getSoilModifiers = getSoilModifiers;
  FT.UPGRADES = UPGRADES;
})(window.FT = window.FT || {});
