// 5A8 雹的形成 — 冰雹物理模擬與實物對照計算模組
// 上升氣流：1–10 級（12.0–45.0 m/s），高空結冰層溫度預設 -10°C（可調 -20°C 至 -5°C）
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  const REAL_OBJECT_REFERENCES = [
    { maxMm: 5.5,  name: '雪粒 / 小軟雹', shortName: '雪粒',   emoji: '❄️', refMm: 4,  color: '#e2f1ff', shape: 'snowflake' },
    { maxMm: 9.5,  name: '豌豆',         shortName: '豌豆',   emoji: '🫛', refMm: 7,  color: '#67c258', shape: 'pea' },
    { maxMm: 14.5, name: '藍莓',         shortName: '藍莓',   emoji: '🫐', refMm: 12, color: '#4d6bd6', shape: 'blueberry' },
    { maxMm: 20.5, name: '玻璃彈珠',     shortName: '彈珠',   emoji: '🔮', refMm: 17, color: '#38bdf8', shape: 'marble' },
    { maxMm: 27.0, name: '一元硬幣',     shortName: '硬幣',   emoji: '🪙', refMm: 24, color: '#cbd5e1', shape: 'coin' },
    { maxMm: 34.5, name: '核桃',         shortName: '核桃',   emoji: '🌰', refMm: 31, color: '#b47b4a', shape: 'walnut' },
    { maxMm: 41.5, name: '乒乓球',       shortName: '乒乓球', emoji: '🏓', refMm: 40, color: '#fb923c', shape: 'pingpong' },
    { maxMm: 48.0, name: '高爾夫球',     shortName: '高爾夫', emoji: '⛳', refMm: 43, color: '#f8fafc', shape: 'golf' },
    { maxMm: 56.5, name: '雞蛋',         shortName: '雞蛋',   emoji: '🥚', refMm: 53, color: '#fde6c4', shape: 'egg' },
    { maxMm: 999,  name: '大雞蛋',       shortName: '大雞蛋', emoji: '🥚', refMm: 62, color: '#fcd9a8', shape: 'largeEgg' },
  ];

  function levelToUpdraftSpeed(level) {
    const clamped = Math.max(1, Math.min(10, Number(level) || 1));
    const speed = 12.0 + ((clamped - 1) * (45.0 - 12.0)) / 9;
    return Number(speed.toFixed(1));
  }

  function getRealObjectComparison(diameterMm) {
    for (const item of REAL_OBJECT_REFERENCES) {
      if (diameterMm <= item.maxMm) {
        return item;
      }
    }
    return REAL_OBJECT_REFERENCES[REAL_OBJECT_REFERENCES.length - 1];
  }

  function buildOnionLayers(cycles, diameterMm, temp) {
    const maxRadius = diameterMm / 2;
    const coreRadius = Math.max(1.2, Math.min(2.6, maxRadius * 0.24));
    const layers = [
      {
        index: 0,
        type: 'core',
        label: '雪晶核心',
        radiusMm: Number(coreRadius.toFixed(2)),
        color: '#ffffff',
        stroke: '#cfe8ff',
        opacity: 0.98,
      },
    ];

    const remaining = Math.max(0.5, maxRadius - coreRadius);
    for (let i = 1; i <= cycles; i++) {
      const progress = i / cycles;
      const radiusMm = coreRadius + remaining * progress;
      const isOpaqueRime = temp <= -15 ? i % 3 !== 0 : i % 2 === 1;
      layers.push({
        index: i,
        type: isOpaqueRime ? 'rime' : 'glaze',
        label: isOpaqueRime ? '不透明白冰層（高空急凍）' : '半透明清冰層（液膜緩凍）',
        radiusMm: Number(radiusMm.toFixed(2)),
        color: isOpaqueRime ? '#f1f7ff' : '#8fd3ff',
        stroke: isOpaqueRime ? '#b8d7f5' : '#4fa8e8',
        opacity: isOpaqueRime ? 0.94 : 0.72,
      });
    }

    return layers;
  }

  function getStageDescription(lv, speed, temp, cycles, diameterMm, comparison) {
    if (lv <= 2) {
      return {
        stageLabel: lv === 1 ? '雪粒 → 細小軟雹' : '小型冰雹（豌豆）',
        stormIntensityText: '弱對流',
        observationNote: `上升氣流較弱（${speed.toFixed(1)} m/s），雪粒在 ${temp}°C 結冰層只翻滾 ${cycles} 次便因重力降落，直徑約 ${diameterMm} mm（如${comparison.name}）。`,
      };
    }
    if (lv <= 4) {
      return {
        stageLabel: '輕度冰雹形成',
        stormIntensityText: '中弱對流',
        observationNote: `上升氣流達 ${speed.toFixed(1)} m/s，冰粒反覆上下翻滾 ${cycles} 次並與過冷水滴碰撞，包覆出 ${cycles} 層冰殼，長成 ${diameterMm} mm（如${comparison.name}）。`,
      };
    }
    if (lv <= 6) {
      return {
        stageLabel: '中大型洋蔥冰雹',
        stormIntensityText: '中強雷暴對流',
        observationNote: `強勁氣流（${speed.toFixed(1)} m/s）使冰雹在 ${temp}°C 雲層中翻滾 ${cycles} 次，形成清晰的洋蔥狀透明與白色冰層，直徑達 ${diameterMm} mm（如${comparison.name}）。`,
      };
    }
    if (lv <= 8) {
      return {
        stageLabel: '強雷暴大型冰雹',
        stormIntensityText: '強烈雷暴',
        observationNote: `猛烈上升氣流（${speed.toFixed(1)} m/s）托住沉重冰雹翻滾 ${cycles} 次，碰撞合併極為頻繁，直徑增至 ${diameterMm} mm（如${comparison.name}）才墜落！`,
      };
    }
    return {
      stageLabel: '超級單體巨型冰雹',
      stormIntensityText: '極端強對流',
      observationNote: `極端雷暴上升氣流（${speed.toFixed(1)} m/s）讓冰雹在 ${temp}°C 高空狂烈翻滾 ${cycles} 次，層層加厚成 ${diameterMm} mm 巨雹（如${comparison.name}），威力驚人！`,
    };
  }

  function calculateHailPhysics(level, freezingTemp) {
    const lv = Math.max(1, Math.min(10, Math.round(Number(level) || 1)));
    const temp = Math.max(-20, Math.min(-5, Math.round(freezingTemp === undefined ? -10 : Number(freezingTemp))));
    const updraftSpeed = levelToUpdraftSpeed(lv);

    let tempFactor = 1.0;
    if (temp > -10) {
      tempFactor = 1 - (temp - -10) * 0.035;
    } else if (temp < -10) {
      if (temp >= -14) {
        tempFactor = 1 + (-10 - temp) * 0.015;
      } else {
        tempFactor = 1.06 - (-14 - temp) * 0.018;
      }
    }

    const cycles = Math.max(1, Math.round(lv * (0.85 + 0.15 * tempFactor)));
    const baseCollisionFreq = [12, 22, 34, 48, 64, 82, 102, 124, 148, 175][lv - 1];
    const collisionFrequency = Math.round(baseCollisionFreq * tempFactor);

    const baseDiameterTable = [4.0, 7.5, 12.0, 17.5, 23.5, 30.5, 38.0, 44.5, 52.5, 60.5];
    const diameterMm = Number((baseDiameterTable[lv - 1] * tempFactor).toFixed(1));

    const radiusCm = (diameterMm / 2) / 10;
    const densityGPerCm3 = lv <= 2 ? 0.55 : Math.min(0.9, 0.65 + lv * 0.028);
    const massGrams = Number(((4 / 3) * Math.PI * Math.pow(radiusCm, 3) * densityGPerCm3).toFixed(1));

    const layers = buildOnionLayers(cycles, diameterMm, temp);
    const comparison = getRealObjectComparison(diameterMm);
    const stageInfo = getStageDescription(lv, updraftSpeed, temp, cycles, diameterMm, comparison);

    return {
      level: lv,
      updraftSpeed,
      freezingTemp: temp,
      cycles,
      collisionFrequency,
      diameterMm,
      massGrams,
      layers,
      comparison,
      stageLabel: stageInfo.stageLabel,
      stormIntensityText: stageInfo.stormIntensityText,
      observationNote: stageInfo.observationNote,
    };
  }

  HailLab.REAL_OBJECT_REFERENCES = REAL_OBJECT_REFERENCES;
  HailLab.levelToUpdraftSpeed = levelToUpdraftSpeed;
  HailLab.getRealObjectComparison = getRealObjectComparison;
  HailLab.calculateHailPhysics = calculateHailPhysics;
})(window);
