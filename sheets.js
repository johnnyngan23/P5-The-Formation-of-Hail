// 5A8 雹的形成 — Google Sheets 雲端上載與教師後台資料同步模組
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  function getLocalSubmissions() {
    try {
      const raw = localStorage.getItem(HailLab.STORAGE_KEYS.LOCAL_SUBMISSIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalSubmission(entry) {
    try {
      const list = getLocalSubmissions();
      const filtered = list.filter((item) => item.id !== entry.id);
      filtered.unshift(entry);
      localStorage.setItem(HailLab.STORAGE_KEYS.LOCAL_SUBMISSIONS, JSON.stringify(filtered.slice(0, 60)));
    } catch (_) {
      try {
        const list = getLocalSubmissions().slice(0, 14);
        list.unshift(entry);
        localStorage.setItem(HailLab.STORAGE_KEYS.LOCAL_SUBMISSIONS, JSON.stringify(list));
      } catch (_) {
        // ignore
      }
    }
  }

  async function uploadSubmissionToGoogleSheets({ className, studentNo, records, pngDataUrl }) {
    const sheetName = HailLab.getEffectiveSheetName();
    const gasUrl = HailLab.getEffectiveGasUrl();
    const timestamp = new Date().toISOString();
    const timestampStr = new Date().toLocaleString('zh-HK', { hour12: false });

    const sortedRecords = [...records].sort((a, b) => a.level - b.level);
    const maxDiameter = sortedRecords.reduce((m, r) => Math.max(m, Number(r.diameterMm) || 0), 0);
    const maxCollision = sortedRecords.reduce((m, r) => Math.max(m, Number(r.collisionFrequency) || 0), 0);

    const entry = {
      id: `${className}_${studentNo}_${Date.now()}`,
      className,
      studentNo: String(studentNo),
      timestamp,
      timestampStr,
      sheetName,
      recordCount: sortedRecords.length,
      maxDiameter,
      maxCollision,
      records: sortedRecords.map((r) => ({
        level: r.level,
        updraftSpeed: r.updraftSpeed,
        freezingTemp: r.freezingTemp,
        cycles: r.cycles,
        collisionFrequency: r.collisionFrequency,
        diameterMm: r.diameterMm,
        comparisonName: r.comparisonName,
      })),
      pngDataUrl,
      source: gasUrl ? 'cloud' : 'local',
    };

    saveLocalSubmission(entry);

    if (!gasUrl) {
      return {
        ok: true,
        mode: 'local',
        sheetName,
        message:
          '已儲存圖表至本機紀錄（教師後台可即時檢視）。若需跨 iPad 上載至 Google Sheets，請於「教師後台 → 雲端設定」貼上 Apps Script 網址。',
      };
    }

    const payload = {
      action: 'submit',
      spreadsheetId: HailLab.APP_CONFIG.SPREADSHEET_ID,
      sheetName,
      submission: {
        id: entry.id,
        className: entry.className,
        studentNo: entry.studentNo,
        timestamp: entry.timestamp,
        timestampStr: entry.timestampStr,
        recordCount: entry.recordCount,
        maxDiameter: entry.maxDiameter,
        maxCollision: entry.maxCollision,
        recordsJson: JSON.stringify(entry.records),
        pngDataUrl: entry.pngDataUrl,
      },
    };

    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`雲端伺服器回應錯誤 (${response.status})`);
    }

    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      data = { ok: true };
    }

    if (data && data.ok === false) {
      throw new Error(data.error || 'Google Sheets 寫入失敗');
    }

    return {
      ok: true,
      mode: 'cloud',
      sheetName: (data && data.sheetName) || sheetName,
      driveUrl: data && data.driveUrl ? data.driveUrl : '',
      message: `已成功上載至 Google Sheets 工作表「${(data && data.sheetName) || sheetName}」！`,
    };
  }

  function safeJsonParse(str, fallback) {
    try {
      return JSON.parse(str);
    } catch (_) {
      return fallback;
    }
  }

  async function fetchAllSubmissions() {
    const localList = getLocalSubmissions();
    const gasUrl = HailLab.getEffectiveGasUrl();
    const sheetName = HailLab.getEffectiveSheetName();

    if (!gasUrl) {
      return {
        mode: 'local',
        sheetName,
        items: localList,
        error: null,
      };
    }

    try {
      const url = `${gasUrl}${gasUrl.includes('?') ? '&' : '?'}action=list&sheetName=${encodeURIComponent(sheetName)}&t=${Date.now()}`;
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        throw new Error((data && data.error) || '無法讀取工作表資料');
      }

      const cloudItems = (data.items || []).map((item) => ({
        ...item,
        records: typeof item.records === 'string' ? safeJsonParse(item.records, []) : (item.records || []),
        source: 'cloud',
      }));

      const seen = new Set(cloudItems.map((i) => i.id));
      const merged = [...cloudItems];
      for (const loc of localList) {
        if (!seen.has(loc.id)) merged.push(loc);
      }

      return {
        mode: 'cloud',
        sheetName: data.sheetName || sheetName,
        items: merged,
        error: null,
      };
    } catch (err) {
      return {
        mode: 'local-fallback',
        sheetName,
        items: localList,
        error: err.message || '雲端連線失敗，暫顯示本機紀錄',
      };
    }
  }

  HailLab.getLocalSubmissions = getLocalSubmissions;
  HailLab.uploadSubmissionToGoogleSheets = uploadSubmissionToGoogleSheets;
  HailLab.fetchAllSubmissions = fetchAllSubmissions;
})(window);
