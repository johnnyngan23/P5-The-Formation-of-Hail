// 5A8 雹的形成 — 系統設定檔
// 若老師已完成 Google Apps Script 部署，只需把部署後的「網頁應用程式網址」貼到 GAS_WEB_APP_URL 即可讓全班 iPad 自動連線。
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  const APP_CONFIG = {
    APP_TITLE: '5A8 雹的形成',
    CLASSES: ['5K', '5C'],
    TEACHER_PASSWORD: 'kcobaps1',

    // 目標 Google Sheets 試算表
    SPREADSHEET_ID: '1KVizXLHAxhfVQ42Op3mg7_B44aOaCmH5kAgpyHyovQ0',
    SPREADSHEET_URL:
      'https://docs.google.com/spreadsheets/d/1KVizXLHAxhfVQ42Op3mg7_B44aOaCmH5kAgpyHyovQ0/edit?gid=0#gid=0',

    // 上載時自動建立／寫入的新工作表名稱
    DEFAULT_SHEET_NAME: '5A8_雹的形成_數據紀錄',

    // Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)
    GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbzgzOOScaKEtZ-6xhATM6MdfVOGpTa-5VKlXwvVto_cJHjtnbl7dBaO-TYGHTJBDjwW/exec',

    // 預設物理參數
    DEFAULT_UPDRAFT_LEVEL: 4,
    DEFAULT_FREEZING_TEMP: -10, // °C
  };

  const STORAGE_KEYS = {
    GAS_URL: 'hail_lab_gas_url_v1',
    SHEET_NAME: 'hail_lab_sheet_name_v1',
    LOCAL_SUBMISSIONS: 'hail_lab_local_submissions_v1',
    STUDENT_SESSION: 'hail_lab_student_session_v1',
  };

  function getEffectiveGasUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramUrl = params.get('api');
      if (paramUrl && paramUrl.startsWith('https://script.google.com/')) {
        localStorage.setItem(STORAGE_KEYS.GAS_URL, paramUrl.trim());
        return paramUrl.trim();
      }
      const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
      if (saved && saved.trim()) return saved.trim();
    } catch (_) {
      // ignore storage errors
    }
    return APP_CONFIG.GAS_WEB_APP_URL.trim();
  }

  function setEffectiveGasUrl(url) {
    try {
      if (url && url.trim()) {
        localStorage.setItem(STORAGE_KEYS.GAS_URL, url.trim());
      } else {
        localStorage.removeItem(STORAGE_KEYS.GAS_URL);
      }
    } catch (_) {
      // ignore
    }
  }

  function getEffectiveSheetName() {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramSheet = params.get('sheet');
      if (paramSheet && paramSheet.trim()) {
        localStorage.setItem(STORAGE_KEYS.SHEET_NAME, paramSheet.trim());
        return paramSheet.trim();
      }
      const saved = localStorage.getItem(STORAGE_KEYS.SHEET_NAME);
      if (saved && saved.trim()) return saved.trim();
    } catch (_) {
      // ignore
    }
    return APP_CONFIG.DEFAULT_SHEET_NAME;
  }

  function setEffectiveSheetName(name) {
    try {
      if (name && name.trim()) {
        localStorage.setItem(STORAGE_KEYS.SHEET_NAME, name.trim());
      } else {
        localStorage.removeItem(STORAGE_KEYS.SHEET_NAME);
      }
    } catch (_) {
      // ignore
    }
  }

  HailLab.APP_CONFIG = APP_CONFIG;
  HailLab.STORAGE_KEYS = STORAGE_KEYS;
  HailLab.getEffectiveGasUrl = getEffectiveGasUrl;
  HailLab.setEffectiveGasUrl = setEffectiveGasUrl;
  HailLab.getEffectiveSheetName = getEffectiveSheetName;
  HailLab.setEffectiveSheetName = setEffectiveSheetName;
})(window);
