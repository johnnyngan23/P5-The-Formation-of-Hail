// 5A8 雹的形成 — 微觀粒子放大鏡（2D Canvas 雙模式模擬）
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  function drawRoundRect(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const radius = typeof r === 'number' ? r : (Array.isArray(r) ? r[0] : 8);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawOnionHailstone(ctx, cx, cy, radiusPx, layers, opts) {
    const options = opts || {};
    const visibleLayersCount = options.visibleLayersCount !== undefined ? options.visibleLayersCount : layers.length;
    const showCoreStar = options.showCoreStar !== undefined ? options.showCoreStar : true;
    const outline = options.outline !== undefined ? options.outline : true;

    const maxIdx = Math.max(0, Math.min(layers.length - 1, visibleLayersCount));
    const outerLayer = layers[maxIdx];
    const outerMm = outerLayer ? outerLayer.radiusMm : 2;

    ctx.save();

    for (let i = maxIdx; i >= 0; i--) {
      const layer = layers[i];
      const r = Math.max(2, (layer.radiusMm / outerMm) * radiusPx);

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);

      if (layer.type === 'core') {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (layer.type === 'rime') {
        const grad = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.22, r * 0.08, cx, cy, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.75, '#e6f2ff');
        grad.addColorStop(1, '#cde4fb');
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(0.65, '#60b8f0');
        grad.addColorStop(1, '#3b9be0');
        ctx.fillStyle = grad;
        ctx.fill();
      }

      ctx.strokeStyle = layer.type === 'rime' ? 'rgba(148, 197, 240, 0.85)' : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(0.8, radiusPx * 0.025);
      ctx.stroke();
    }

    if (showCoreStar && radiusPx >= 9) {
      const coreR = Math.max(3, Math.min(radiusPx * 0.25, 11));
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = Math.max(1, coreR * 0.18);
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * coreR, cy - Math.sin(a) * coreR);
        ctx.lineTo(cx + Math.cos(a) * coreR, cy + Math.sin(a) * coreR);
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.arc(cx - radiusPx * 0.3, cy - radiusPx * 0.3, Math.max(1.5, radiusPx * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    if (outline) {
      ctx.beginPath();
      ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(30, 64, 110, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawRealObjectIcon(ctx, cx, cy, radiusPx, comparison) {
    ctx.save();
    const r = Math.max(4, radiusPx);

    switch (comparison.shape) {
      case 'snowflake': {
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.stroke();
        }
        break;
      }
      case 'pea': {
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#bbf7d0');
        g.addColorStop(0.55, '#4ade80');
        g.addColorStop(1, '#15803d');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'blueberry': {
        const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#93c5fd');
        g.addColorStop(0.5, '#3b5bdb');
        g.addColorStop(1, '#1e295b');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.72, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'marble': {
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#e0f2fe');
        g.addColorStop(0.5, '#0ea5e9');
        g.addColorStop(1, '#0369a1');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = Math.max(1.5, r * 0.22);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.55, 0.3, 2.5);
        ctx.stroke();
        break;
      }
      case 'coin': {
        const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
        g.addColorStop(0, '#f8fafc');
        g.addColorStop(0.5, '#cbd5e1');
        g.addColorStop(1, '#94a3b8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.font = `700 ${Math.max(9, Math.round(r * 0.75))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$1', cx, cy + 1);
        break;
      }
      case 'walnut': {
        const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#d9a066');
        g.addColorStop(0.7, '#9c6631');
        g.addColorStop(1, '#6b421c');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.94, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c3717';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx, cy + r);
        ctx.stroke();
        break;
      }
      case 'pingpong': {
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#ffedd5');
        g.addColorStop(0.55, '#fb923c');
        g.addColorStop(1, '#c2410c');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'golf': {
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.75, '#e2e8f0');
        g.addColorStop(1, '#94a3b8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(100,116,139,0.28)';
        for (let gx = -0.5; gx <= 0.5; gx += 0.35) {
          for (let gy = -0.5; gy <= 0.5; gy += 0.35) {
            if (gx * gx + gy * gy <= 0.55) {
              ctx.beginPath();
              ctx.arc(cx + gx * r, cy + gy * r, Math.max(1.2, r * 0.08), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        break;
      }
      default: {
        const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r * 1.1);
        g.addColorStop(0, '#fff7ed');
        g.addColorStop(0.65, '#f5d0a9');
        g.addColorStop(1, '#c69362');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.84, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(146, 98, 52, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  class MicroscopeSimulator {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mode = 'cycle';
      this.physics = null;
      this.isExpanded = false;
      this.isPaused = false;

      this.simTime = 0;
      this.droplets = [];
      this.sparks = [];
      this.trailPoints = [];
      this.windStreaks = [];
      this.lastFrameTs = 0;
      this.rafId = null;

      this._initParticles();
      this._startLoop();
    }

    _initParticles() {
      this.droplets = Array.from({ length: 40 }, () => ({
        x: Math.random(),
        y: 0.1 + Math.random() * 0.58,
        r: 2.2 + Math.random() * 2.4,
        vx: 0.04 + Math.random() * 0.06,
        vy: -0.02 + Math.random() * 0.04,
      }));
      this.windStreaks = Array.from({ length: 14 }, () => ({
        x: 0.12 + Math.random() * 0.76,
        y: Math.random(),
        len: 16 + Math.random() * 22,
        speed: 0.35 + Math.random() * 0.45,
      }));
    }

    setExpanded(expanded) {
      this.isExpanded = expanded;
      if (expanded) this._resizeCanvas();
    }

    setMode(mode) {
      this.mode = mode === 'ruler' ? 'ruler' : 'cycle';
      if (this.mode === 'cycle') this.replayCycle();
    }

    togglePause() {
      this.isPaused = !this.isPaused;
      return this.isPaused;
    }

    replayCycle() {
      this.simTime = 0;
      this.trailPoints = [];
      this.sparks = [];
      this.isPaused = false;
    }

    updatePhysics(physicsData) {
      const changed = !this.physics || this.physics.level !== physicsData.level || this.physics.freezingTemp !== physicsData.freezingTemp;
      this.physics = physicsData;
      if (changed) {
        this.simTime = 0;
        this.trailPoints = [];
        this.sparks = [];
      }
    }

    _resizeCanvas() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
    }

    _startLoop() {
      const tick = (ts) => {
        this.rafId = requestAnimationFrame(tick);
        if (!this.isExpanded || !this.physics) {
          this.lastFrameTs = ts;
          return;
        }
        const dt = this.lastFrameTs ? Math.min((ts - this.lastFrameTs) / 1000, 0.05) : 0.016;
        this.lastFrameTs = ts;

        this._resizeCanvas();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = this.canvas.width / dpr;
        const h = this.canvas.height / dpr;

        this.ctx.save();
        this.ctx.scale(dpr, dpr);

        if (this.mode === 'cycle') {
          if (!this.isPaused) this.simTime += dt;
          this._renderCycleMode(this.ctx, w, h, dt);
        } else {
          this._renderRulerMode(this.ctx, w, h);
        }

        this.ctx.restore();
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _renderCycleMode(ctx, w, h, dt) {
      const p = this.physics;
      const totalCycles = p.cycles;

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0b2545');
      bgGrad.addColorStop(0.42, '#134074');
      bgGrad.addColorStop(0.76, '#1e527a');
      bgGrad.addColorStop(1, '#2d5b4e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const freezeLineY = h * 0.44;
      const zeroLineY = h * 0.74;

      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
      ctx.fillRect(0, 0, w, freezeLineY);

      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, freezeLineY);
      ctx.lineTo(w, freezeLineY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.beginPath();
      ctx.moveTo(0, zeroLineY);
      ctx.lineTo(w, zeroLineY);
      ctx.stroke();
      ctx.restore();

      ctx.font = '600 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(`❄️ 高空結冰層 (${p.freezingTemp}°C) — 快速結白冰`, 10, 18);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('💧 過冷水滴層 (0°C ~ -10°C) — 碰撞合併結透明冰', 10, freezeLineY + 16);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`⬆️ 雷暴上升氣流 (${p.updraftSpeed.toFixed(1)} m/s)`, 10, zeroLineY + 16);

      const windFactor = 0.7 + (p.level / 10) * 1.4;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const s of this.windStreaks) {
        if (!this.isPaused) {
          s.y -= s.speed * windFactor * dt;
          if (s.y < 0.05) s.y = 0.98;
        }
        const sx = s.x * w;
        const sy = s.y * h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - s.len);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 3, sy - s.len + 4);
        ctx.lineTo(sx, sy - s.len);
        ctx.lineTo(sx + 3, sy - s.len + 4);
        ctx.stroke();
      }
      ctx.restore();

      const secPerCycle = Math.max(0.85, 1.45 - p.level * 0.055);
      const totalCycleDuration = totalCycles * secPerCycle;
      const fallDuration = 1.35;
      const pauseAtEnd = 0.75;
      const loopDuration = totalCycleDuration + fallDuration + pauseAtEnd;

      const t = this.simTime % loopDuration;
      if (t < 0.04 && this.trailPoints.length > 8) {
        this.trailPoints = [];
      }

      let hailX = w * 0.5;
      let hailY = h * 0.5;
      let currentCompletedCycles = 0;
      let statusText = '';
      let isFalling = false;

      if (t < totalCycleDuration) {
        const cycleFloat = t / secPerCycle;
        currentCompletedCycles = Math.min(totalCycles, Math.floor(cycleFloat) + 1);
        const phase = (cycleFloat % 1) * Math.PI * 2;
        const xAmp = Math.min(w * 0.32, 65 + currentCompletedCycles * 5);
        const yMid = h * 0.42;
        const yAmp = h * 0.24;

        hailX = w * 0.5 + Math.sin(phase) * xAmp;
        hailY = yMid - Math.cos(phase) * yAmp;

        if (currentCompletedCycles === 1 && cycleFloat < 0.35) {
          statusText = '❄️ 步驟 1：雪晶核心受上升氣流托舉進入雲層';
        } else if (hailY < freezeLineY) {
          statusText = `🔄 第 ${currentCompletedCycles}/${totalCycles} 次循環：高空 ${p.freezingTemp}°C 急速結白冰`;
        } else {
          statusText = `💧 第 ${currentCompletedCycles}/${totalCycles} 次循環：碰撞過冷水滴合併成長`;
        }

        if (!this.isPaused && Math.random() < 0.2 + p.level * 0.05) {
          const ang = Math.random() * Math.PI * 2;
          this.sparks.push({
            x: hailX + Math.cos(ang) * 14,
            y: hailY + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 28,
            vy: Math.sin(ang) * 28,
            life: 0.35,
          });
        }
      } else if (t < totalCycleDuration + fallDuration) {
        isFalling = true;
        currentCompletedCycles = totalCycles;
        const fp = (t - totalCycleDuration) / fallDuration;
        hailX = w * 0.5 + fp * 26;
        hailY = h * 0.46 + fp * fp * (h * 0.5);
        statusText = `⬇️ 重力大於上升氣流！${p.diameterMm} mm 冰雹墜向地面`;
      } else {
        isFalling = true;
        currentCompletedCycles = totalCycles;
        hailX = w * 0.5 + 26;
        hailY = h - 22;
        statusText = `🎯 落地完成！共翻滾 ${totalCycles} 次 → ${p.comparison.emoji} ${p.comparison.name}`;
      }

      if (!this.isPaused) {
        this.trailPoints.push({ x: hailX, y: hailY });
        if (this.trailPoints.length > 55) this.trailPoints.shift();
      }

      for (const d of this.droplets) {
        if (!this.isPaused) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.x > 1.03) d.x = -0.03;
          if (d.y < 0.08 || d.y > 0.72) d.vy *= -1;
        }
        const dx = d.x * w;
        const dy = d.y * h;
        ctx.beginPath();
        ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
        ctx.fillStyle = dy < freezeLineY ? 'rgba(224, 242, 254, 0.75)' : 'rgba(56, 189, 248, 0.78)';
        ctx.fill();
      }

      if (this.trailPoints.length > 2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);
        for (let i = 1; i < this.trailPoints.length; i++) {
          ctx.lineTo(this.trailPoints[i].x, this.trailPoints[i].y);
        }
        ctx.strokeStyle = isFalling ? 'rgba(251, 146, 60, 0.65)' : 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        if (!this.isPaused) {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
        }
        if (sp.life <= 0) {
          this.sparks.splice(i, 1);
        } else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${sp.life * 2.6})`;
          ctx.fill();
        }
      }

      const progressRatio = currentCompletedCycles / Math.max(1, totalCycles);
      const targetVisualR = 11 + ((p.diameterMm - 4) / 56) * 23;
      const currentVisualR = 7 + (targetVisualR - 7) * progressRatio;

      drawOnionHailstone(ctx, hailX, hailY, currentVisualR, p.layers, {
        visibleLayersCount: currentCompletedCycles,
        showCoreStar: true,
      });

      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      drawRoundRect(ctx, 10, h - 34, w - 20, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 11.5px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusText, w / 2, h - 21);
    }

    _renderRulerMode(ctx, w, h) {
      const p = this.physics;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 頂部洋蔥冰層結構說明列
      const headerH = 26;
      const headerBottom = 8 + headerH;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      drawRoundRect(ctx, 10, 8, w - 20, headerH, 7);
      ctx.fill();
      ctx.font = '600 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(`🧅 洋蔥冰層：${p.cycles} 層（白冰＋透明冰交替）`, 18, 21);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`估計質量：${p.massGrams} g`, w - 18, 21);

      // 雙欄配置：左側放 0–70 mm 精密刻度尺與洋蔥冰雹，右側獨立區域放同比例實物對照，確保最大 60.5mm 巨雹絕不裁切重疊
      const marginL = 20;
      const marginR = 12;
      const rightBoxW = Math.max(96, Math.min(122, Math.round(w * 0.30)));
      const gapX = 14;
      const leftZoneW = Math.max(150, w - marginL - rightBoxW - gapX - marginR);
      const rulerY = h - 46;
      const maxScaleMm = 70;
      const availVertH = Math.max(110, rulerY - headerBottom - 36);

      // 以寬高兩者較嚴格者決定統一 mm 比例尺（冰雹與實物完全同比例！）
      const pxPerMm = Math.min(leftZoneW / maxScaleMm, availVertH / maxScaleMm);
      const rulerWidth = maxScaleMm * pxPerMm;
      const rulerStartX = marginL + Math.max(0, (leftZoneW - rulerWidth) / 2);

      // 1. 繪製毫米刻度尺主體
      ctx.fillStyle = '#f8fafc';
      drawRoundRect(ctx, rulerStartX - 6, rulerY, rulerWidth + 12, 38, 6);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let mm = 0; mm <= maxScaleMm; mm++) {
        const tx = rulerStartX + mm * pxPerMm;
        const isTen = mm % 10 === 0;
        const isFive = mm % 5 === 0;
        if (!isFive && pxPerMm < 2.2 && mm % 2 !== 0) continue;
        const tickLen = isTen ? 14 : isFive ? 9 : 5;

        ctx.strokeStyle = isTen ? '#0f172a' : '#475569';
        ctx.lineWidth = isTen ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(tx, rulerY);
        ctx.lineTo(tx, rulerY + tickLen);
        ctx.stroke();

        if (isTen) {
          ctx.fillStyle = '#0f172a';
          ctx.font = '700 9.5px monospace, sans-serif';
          ctx.fillText(String(mm), tx, rulerY + 16);
        }
      }
      ctx.fillStyle = '#64748b';
      ctx.font = '600 9px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('mm', rulerStartX + rulerWidth + 3, rulerY + 27);

      // 2. 繪製冰雹洋蔥狀剖面（左緣精準對齊 0 mm，右緣精準對齊 diameterMm）
      const hailDiameterPx = p.diameterMm * pxPerMm;
      const hailR = hailDiameterPx / 2;
      const hailLeftX = rulerStartX;
      const hailRightX = rulerStartX + hailDiameterPx;
      const centerZoneTop = headerBottom + 28;
      const hailCy = (centerZoneTop + (rulerY - 10)) / 2;

      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hailLeftX, rulerY);
      ctx.lineTo(hailLeftX, Math.max(headerBottom + 10, hailCy - hailR - 8));
      ctx.moveTo(hailRightX, rulerY);
      ctx.lineTo(hailRightX, Math.max(headerBottom + 10, hailCy - hailR - 8));
      ctx.stroke();
      ctx.restore();

      const dimY = Math.max(headerBottom + 14, hailCy - hailR - 8);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hailLeftX, dimY);
      ctx.lineTo(hailRightX, dimY);
      ctx.stroke();

      const badgeText = `${p.diameterMm.toFixed(1)} mm`;
      const badgeX = Math.max(rulerStartX + 34, Math.min(rulerStartX + rulerWidth - 34, (hailLeftX + hailRightX) / 2));
      ctx.fillStyle = '#0284c7';
      drawRoundRect(ctx, badgeX - 34, headerBottom + 4, 68, 19, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX, headerBottom + 13.5);

      drawOnionHailstone(ctx, hailLeftX + hailR, hailCy, Math.max(4.5, hailR), p.layers, {
        visibleLayersCount: p.layers.length - 1,
        showCoreStar: hailR >= 8,
      });

      // 3. 右側專屬實物同比例對照卡片（完全不與左側重疊）
      const boxX = w - rightBoxW - marginR;
      const boxY = headerBottom + 8;
      const boxH = h - boxY - 10;

      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      drawRoundRect(ctx, boxX, boxY, rightBoxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      const iconCx = boxX + rightBoxW / 2;
      const maxIconR = Math.min((rightBoxW - 18) / 2, (boxH - 54) / 2);
      const refR = Math.max(4.5, Math.min(maxIconR, (p.comparison.refMm * pxPerMm) / 2));
      const iconCy = boxY + 24 + (boxH - 56) / 2;

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10.5px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('同比例實物對照', iconCx, boxY + 8);

      drawRealObjectIcon(ctx, iconCx, iconCy, refR, p.comparison);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${p.comparison.emoji} ${p.comparison.shortName}`, iconCx, boxY + boxH - 18);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10px monospace, sans-serif';
      ctx.fillText(`約 ${p.comparison.refMm} mm`, iconCx, boxY + boxH - 6);
      ctx.restore();
    }

    dispose() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
    }
  }

  HailLab.drawRoundRect = drawRoundRect;
  HailLab.drawOnionHailstone = drawOnionHailstone;
  HailLab.MicroscopeSimulator = MicroscopeSimulator;
})(window);
