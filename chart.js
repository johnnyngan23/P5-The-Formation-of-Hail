// 5A8 雹的形成 — 觀測圖表繪製與 PNG 匯出模組
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  function aggregateRecordsByLevel(records) {
    const byLevel = new Map();
    for (const r of records) {
      byLevel.set(Number(r.level), r);
    }
    return byLevel;
  }

  function renderObservationChart(canvas, records, studentInfo) {
    const info = studentInfo || {};
    const width = 960;
    const height = 560;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    const byLevel = aggregateRecordsByLevel(records);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#f1f7fd');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, width - 2, height - 2);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 24px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('⛈️ 5A8 冰雹的形成 — 探究觀測圖表', 34, 22);

    const cls = info.className || '未選擇';
    const num = info.studentNo || '--';
    const nowStr = info.timestampStr || new Date().toLocaleString('zh-HK', { hour12: false });

    ctx.fillStyle = '#0284c7';
    HailLab.drawRoundRect(ctx, width - 280, 18, 246, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`班別：${cls}　｜　學號：${num}`, width - 157, 36);

    ctx.fillStyle = '#475569';
    ctx.font = '500 13.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`記錄筆數：${byLevel.size} / 10 級　｜　時間：${nowStr}　｜　柱頂顯示：洋蔥冰雹比例、直徑 (mm) 與實物對照`, 34, 56);

    const padL = 86;
    const padR = 36;
    const padT = 112;
    const padB = 82;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const plotBottom = padT + plotH;

    ctx.fillStyle = '#ffffff';
    HailLab.drawRoundRect(ctx, padL, padT - 12, plotW, plotH + 12, 8);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    let maxVal = 200;
    for (const rec of byLevel.values()) {
      if (rec.collisionFrequency > 185) maxVal = Math.ceil((rec.collisionFrequency + 25) / 20) * 20;
    }

    const ySteps = 5;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= ySteps; i++) {
      const val = Math.round((maxVal / ySteps) * i);
      const y = plotBottom - (plotH * i) / ySteps;

      ctx.strokeStyle = i === 0 ? '#334155' : '#e2e8f0';
      ctx.lineWidth = i === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = '600 13px monospace, sans-serif';
      ctx.fillText(String(val), padL - 12, y);
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, padT - 10);
    ctx.lineTo(padL, plotBottom);
    ctx.stroke();

    ctx.save();
    ctx.translate(24, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 15px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('碰撞合併頻率（次／分）', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 15px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('對流強度（1 – 10 級）', padL + plotW / 2, plotBottom + 44);

    const slotW = plotW / 10;
    const barW = Math.min(48, slotW * 0.58);

    for (let lv = 1; lv <= 10; lv++) {
      const cx = padL + slotW * (lv - 0.5);
      const rec = byLevel.get(lv);

      ctx.fillStyle = rec ? '#0f172a' : '#94a3b8';
      ctx.font = rec ? '700 13.5px "Noto Sans TC", sans-serif' : '500 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${lv} 級`, cx, plotBottom + 10);

      const speedRef = (12.0 + ((lv - 1) * 33.0) / 9).toFixed(0);
      ctx.fillStyle = '#64748b';
      ctx.font = '500 10.5px sans-serif';
      ctx.fillText(`${speedRef}m/s`, cx, plotBottom + 27);

      if (!rec) {
        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx - barW / 2, plotBottom - 16, barW, 15);
        ctx.restore();
        continue;
      }

      const barH = Math.max(8, (rec.collisionFrequency / maxVal) * plotH);
      const barX = cx - barW / 2;
      const barY = plotBottom - barH;

      const hue = 205 - (lv - 1) * 14;
      const barGrad = ctx.createLinearGradient(0, barY, 0, plotBottom);
      barGrad.addColorStop(0, `hsl(${hue}, 82%, 52%)`);
      barGrad.addColorStop(1, `hsl(${hue + 10}, 78%, 38%)`);

      ctx.fillStyle = barGrad;
      HailLab.drawRoundRect(ctx, barX, barY, barW, barH, [7, 7, 0, 0]);
      ctx.fill();

      if (barH >= 24) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px monospace, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${rec.collisionFrequency}`, cx, barY + Math.min(16, barH / 2));
      }

      // 棒上展示冰雹大小（洋蔥冰雹比例圖示 + mm 數值 + 實物簡稱）
      const hailRadiusPx = Math.max(5.5, Math.min(20, 4.5 + (rec.diameterMm / 62) * 16));
      const hailCy = Math.max(padT + 14, barY - hailRadiusPx - 24);

      const layers = rec.layers && rec.layers.length ? rec.layers : [
        { type: 'core', radiusMm: 1.5 },
        { type: 'rime', radiusMm: rec.diameterMm / 2 },
      ];
      HailLab.drawOnionHailstone(ctx, cx, hailCy, hailRadiusPx, layers, {
        visibleLayersCount: layers.length - 1,
        showCoreStar: hailRadiusPx >= 9,
        outline: true,
      });

      ctx.fillStyle = '#0369a1';
      ctx.font = '800 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${rec.diameterMm}mm`, cx, barY - 10);

      ctx.fillStyle = '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(rec.comparisonShort || rec.comparisonName || '', cx, hailCy - hailRadiusPx - 3);
    }

    if (byLevel.size === 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
      HailLab.drawRoundRect(ctx, padL + plotW / 2 - 190, padT + plotH / 2 - 36, 380, 72, 14);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.font = '700 17px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('尚未記錄實驗數據，請先在主畫面按「記錄此組數據」', padL + plotW / 2, padT + plotH / 2);
    }

    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('圖例：長條高度＝碰撞合併頻率（次/分）｜ 棒上圓球＝冰雹比例直徑（mm）與實物對照', width - 34, height - 10);
  }

  function exportChartAsPngDataUrl(records, studentInfo) {
    const offscreen = document.createElement('canvas');
    renderObservationChart(offscreen, records, studentInfo);
    return offscreen.toDataURL('image/png');
  }

  function downloadChartPng(records, studentInfo) {
    const dataUrl = exportChartAsPngDataUrl(records, studentInfo);
    const cls = (studentInfo.className || '5A8').replace(/[^\w-]/g, '');
    const num = String(studentInfo.studentNo || '00').replace(/[^\w-]/g, '');
    const filename = `5A8_雹的形成_${cls}_${num}.png`;

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return filename;
  }

  HailLab.aggregateRecordsByLevel = aggregateRecordsByLevel;
  HailLab.renderObservationChart = renderObservationChart;
  HailLab.exportChartAsPngDataUrl = exportChartAsPngDataUrl;
  HailLab.downloadChartPng = downloadChartPng;
})(window);
