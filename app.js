// 5A8 雹的形成 — 主應用程式控制器
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  class HailInquiryApp {
    constructor() {
      this.student = {
        className: '5K',
        studentNo: '',
        loggedIn: false,
      };

      this.state = {
        level: HailLab.APP_CONFIG.DEFAULT_UPDRAFT_LEVEL,
        freezingTemp: HailLab.APP_CONFIG.DEFAULT_FREEZING_TEMP,
        physics: null,
        records: [],
        microscopeExpanded: false,
        microscopeMode: 'cycle',
      };

      this.scene3d = null;
      this.microscope = null;
      this.teacherDashboard = null;

      this._cacheElements();
      this._initModules();
      this._bindEvents();
      this._restoreSessionIfAny();
      this._updateSimulation();
    }

    _cacheElements() {
      this.loginOverlay = document.getElementById('loginOverlay');
      this.classBtns = document.querySelectorAll('.class-btn');
      this.studentNoInput = document.getElementById('studentNoInput');
      this.loginErrorMsg = document.getElementById('loginErrorMsg');
      this.startLabBtn = document.getElementById('startLabBtn');

      this.appHud = document.getElementById('appHud');
      this.studentBadgeBtn = document.getElementById('studentBadgeBtn');
      this.studentBadgeText = document.getElementById('studentBadgeText');
      this.camBtns = document.querySelectorAll('.cam-btn');

      this.updraftSlider = document.getElementById('updraftSlider');
      this.levelMinusBtn = document.getElementById('levelMinusBtn');
      this.levelPlusBtn = document.getElementById('levelPlusBtn');
      this.updraftValueBadge = document.getElementById('updraftValueBadge');
      this.stormIntensityLabel = document.getElementById('stormIntensityLabel');

      this.tempSlider = document.getElementById('tempSlider');
      this.tempValueBadge = document.getElementById('tempValueBadge');
      this.resetTempBtn = document.getElementById('resetTempBtn');

      this.metricCycles = document.getElementById('metricCycles');
      this.metricCollision = document.getElementById('metricCollision');
      this.metricDiameter = document.getElementById('metricDiameter');
      this.metricObject = document.getElementById('metricObject');

      this.miniOnionCanvas = document.getElementById('miniOnionCanvas');
      this.stageTitleText = document.getElementById('stageTitleText');
      this.onionLayersSummary = document.getElementById('onionLayersSummary');
      this.observationNoteText = document.getElementById('observationNoteText');

      this.recordDataBtn = document.getElementById('recordDataBtn');
      this.recordCountBadge = document.getElementById('recordCountBadge');

      this.microscopeWrapper = document.getElementById('microscopeWrapper');
      this.microscopeToggleBtn = document.getElementById('microscopeToggleBtn');
      this.microscopePanel = document.getElementById('microscopePanel');
      this.microscopeCollapseBtn = document.getElementById('microscopeCollapseBtn');
      this.fabSizeBadge = document.getElementById('fabSizeBadge');
      this.microTabBtns = document.querySelectorAll('.micro-tab');
      this.microPauseBtn = document.getElementById('microPauseBtn');
      this.microReplayBtn = document.getElementById('microReplayBtn');
      this.microCycleControls = document.getElementById('microCycleControls');
      this.microRulerFooter = document.getElementById('microRulerFooter');

      this.openChartModalBtn = document.getElementById('openChartModalBtn');
      this.chartModal = document.getElementById('chartModal');
      this.closeChartModalBtn = document.getElementById('closeChartModalBtn');
      this.chartModalStudentSub = document.getElementById('chartModalStudentSub');
      this.observationChartCanvas = document.getElementById('observationChartCanvas');
      this.recordsTableBody = document.getElementById('recordsTableBody');
      this.recordsTableCount = document.getElementById('recordsTableCount');
      this.clearRecordsBtn = document.getElementById('clearRecordsBtn');
      this.downloadPngBtn = document.getElementById('downloadPngBtn');
      this.uploadSheetsBtn = document.getElementById('uploadSheetsBtn');
      this.uploadStatusText = document.getElementById('uploadStatusText');

      this.openTeacherBtn = document.getElementById('openTeacherBtn');
      this.loginOpenTeacherBtn = document.getElementById('loginOpenTeacherBtn');
      this.toastContainer = document.getElementById('toastContainer');
    }

    _initModules() {
      try {
        if (typeof global.THREE !== 'undefined') {
          const container = document.getElementById('scene3dContainer');
          this.scene3d = new HailLab.HailMacroScene(container);
        } else {
          this.showToast('3D 引擎載入失敗，請確認網路連線後重新整理');
        }
      } catch (err) {
        console.error('3D 場景初始化失敗:', err);
        this.showToast('3D 場景初始化異常，已切換為安全模式');
      }

      const microCanvas = document.getElementById('microscopeCanvas');
      this.microscope = new HailLab.MicroscopeSimulator(microCanvas);
      this.teacherDashboard = new HailLab.TeacherDashboard();
    }

    _bindEvents() {
      this.classBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.student.className = btn.dataset.class;
          this.classBtns.forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      const handleLogin = () => {
        const rawNo = this.studentNoInput.value.trim();
        const num = parseInt(rawNo, 10);
        if (!rawNo || Number.isNaN(num) || num < 1 || num > 45) {
          this.loginErrorMsg.textContent = '請輸入有效學號（1 至 45）！';
          this.studentNoInput.focus();
          return;
        }
        this.loginErrorMsg.textContent = '';
        this.student.studentNo = String(num);
        this.student.loggedIn = true;
        this._saveSession();
        this._enterLab();
      };

      this.startLabBtn.addEventListener('click', handleLogin);
      this.studentNoInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleLogin();
      });

      this.studentBadgeBtn.addEventListener('click', () => {
        this.loginOverlay.classList.remove('hidden');
        this.studentNoInput.value = this.student.studentNo;
        this.classBtns.forEach((b) => b.classList.toggle('active', b.dataset.class === this.student.className));
      });

      this.camBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.camBtns.forEach((b) => b.classList.toggle('active', b === btn));
          if (this.scene3d) this.scene3d.setCameraPreset(btn.dataset.cam);
        });
      });

      this.updraftSlider.addEventListener('input', () => {
        this.state.level = Number(this.updraftSlider.value);
        this._updateSimulation();
      });
      this.levelMinusBtn.addEventListener('click', () => {
        if (this.state.level > 1) {
          this.state.level -= 1;
          this.updraftSlider.value = String(this.state.level);
          this._updateSimulation();
        }
      });
      this.levelPlusBtn.addEventListener('click', () => {
        if (this.state.level < 10) {
          this.state.level += 1;
          this.updraftSlider.value = String(this.state.level);
          this._updateSimulation();
        }
      });

      this.tempSlider.addEventListener('input', () => {
        this.state.freezingTemp = Number(this.tempSlider.value);
        this._updateSimulation();
      });
      this.resetTempBtn.addEventListener('click', () => {
        this.state.freezingTemp = -10;
        this.tempSlider.value = '-10';
        this._updateSimulation();
        this.showToast('❄️ 已重設為標準高空結冰層溫度 -10°C');
      });

      this.recordDataBtn.addEventListener('click', () => this._recordCurrentExperiment());

      this.microscopeToggleBtn.addEventListener('click', () => this._setMicroscopeExpanded(true));
      this.microscopeCollapseBtn.addEventListener('click', () => this._setMicroscopeExpanded(false));

      this.microTabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.microMode;
          this.state.microscopeMode = mode;
          this.microTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
          this.microCycleControls.classList.toggle('hidden', mode !== 'cycle');
          this.microRulerFooter.classList.toggle('hidden', mode !== 'ruler');
          this.microscope.setMode(mode);
          this.microPauseBtn.textContent = '⏸️ 暫停';
        });
      });

      this.microPauseBtn.addEventListener('click', () => {
        const paused = this.microscope.togglePause();
        this.microPauseBtn.textContent = paused ? '▶️ 繼續' : '⏸️ 暫停';
      });
      this.microReplayBtn.addEventListener('click', () => {
        this.microscope.replayCycle();
        this.microPauseBtn.textContent = '⏸️ 暫停';
      });

      this.openChartModalBtn.addEventListener('click', () => this._openChartModal());
      this.closeChartModalBtn.addEventListener('click', () => this.chartModal.classList.add('hidden'));
      this.chartModal.addEventListener('click', (e) => {
        if (e.target === this.chartModal) this.chartModal.classList.add('hidden');
      });

      this.clearRecordsBtn.addEventListener('click', () => {
        if (this.state.records.length === 0) return;
        this.state.records = [];
        this._refreshRecordCountBadge();
        this._renderChartAndTable();
        this.uploadStatusText.textContent = '';
        this.showToast('已清空目前所有實驗紀錄');
      });

      this.downloadPngBtn.addEventListener('click', () => {
        const fileName = HailLab.downloadChartPng(this.state.records, this.student);
        this.showToast(`⬇️ 已下載圖表：${fileName}`);
      });

      this.uploadSheetsBtn.addEventListener('click', () => this._handleUploadToSheets());

      this.openTeacherBtn.addEventListener('click', () => this.teacherDashboard.open());
      this.loginOpenTeacherBtn.addEventListener('click', () => this.teacherDashboard.open());

      window.addEventListener('app:toast', (e) => {
        if (e.detail && e.detail.message) this.showToast(e.detail.message);
      });
    }

    _restoreSessionIfAny() {
      try {
        HailLab.getEffectiveGasUrl();
        const raw = sessionStorage.getItem(HailLab.STORAGE_KEYS.STUDENT_SESSION);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.className && parsed.studentNo) {
            this.student = { ...parsed, loggedIn: true };
            this._enterLab();
          }
        }
      } catch (_) {
        // ignore
      }
    }

    _saveSession() {
      try {
        sessionStorage.setItem(
          HailLab.STORAGE_KEYS.STUDENT_SESSION,
          JSON.stringify({
            className: this.student.className,
            studentNo: this.student.studentNo,
          })
        );
      } catch (_) {
        // ignore
      }
    }

    _enterLab() {
      this.studentBadgeText.textContent = `${this.student.className} 班 ${this.student.studentNo} 號`;
      this.loginOverlay.classList.add('hidden');
      this.appHud.classList.remove('hidden');
      this.showToast(`歡迎 ${this.student.className} 班 ${this.student.studentNo} 號同學開始探究！`);
    }

    _setMicroscopeExpanded(expanded) {
      this.state.microscopeExpanded = expanded;
      this.microscopeWrapper.classList.toggle('collapsed', !expanded);
      this.microscopeToggleBtn.classList.toggle('hidden', expanded);
      this.microscopePanel.classList.toggle('hidden', !expanded);
      this.microscopeToggleBtn.setAttribute('aria-expanded', String(expanded));
      this.microscope.setExpanded(expanded);
    }

    _updateSimulation() {
      const p = HailLab.calculateHailPhysics(this.state.level, this.state.freezingTemp);
      this.state.physics = p;

      this.updraftValueBadge.textContent = `第 ${p.level} 級｜${p.updraftSpeed.toFixed(1)} m/s`;
      this.stormIntensityLabel.textContent = p.stormIntensityText;
      this.tempValueBadge.textContent = `${p.freezingTemp}°C`;

      this.metricCycles.textContent = `${p.cycles} 次`;
      this.metricCollision.innerHTML = `${p.collisionFrequency} <small>次/分</small>`;
      this.metricDiameter.innerHTML = `${p.diameterMm.toFixed(1)} <small>mm</small>`;
      this.metricObject.textContent = `${p.comparison.emoji} ${p.comparison.shortName}`;

      this.stageTitleText.textContent = p.stageLabel;
      this.onionLayersSummary.textContent = `雪晶核心 ＋ ${p.cycles} 層洋蔥冰殼`;
      this.observationNoteText.textContent = p.observationNote;
      this.fabSizeBadge.textContent = `${p.diameterMm.toFixed(1)}mm`;

      this._renderMiniOnion(p);
      if (this.scene3d) this.scene3d.updatePhysics(p);
      if (this.microscope) this.microscope.updatePhysics(p);
    }

    _renderMiniOnion(p) {
      const ctx = this.miniOnionCanvas.getContext('2d');
      const w = this.miniOnionCanvas.width;
      const h = this.miniOnionCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const r = 11 + ((p.diameterMm - 4) / 57) * 20;
      HailLab.drawOnionHailstone(ctx, w / 2, h / 2, r, p.layers, {
        visibleLayersCount: p.layers.length - 1,
        showCoreStar: true,
      });
    }

    _recordCurrentExperiment() {
      const p = this.state.physics;
      if (!p) return;

      const record = {
        level: p.level,
        updraftSpeed: p.updraftSpeed,
        freezingTemp: p.freezingTemp,
        cycles: p.cycles,
        collisionFrequency: p.collisionFrequency,
        diameterMm: p.diameterMm,
        comparisonName: p.comparison.name,
        comparisonShort: p.comparison.shortName,
        comparisonEmoji: p.comparison.emoji,
        layers: p.layers,
        recordedAt: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      };

      const idx = this.state.records.findIndex((r) => r.level === record.level);
      if (idx >= 0) {
        this.state.records[idx] = record;
      } else {
        this.state.records.push(record);
      }
      this.state.records.sort((a, b) => a.level - b.level);

      this._refreshRecordCountBadge(true);
      this.showToast(`✅ 已記錄第 ${p.level} 級（頻率 ${p.collisionFrequency} 次/分｜冰雹 ${p.diameterMm} mm ${p.comparison.shortName}）`);
    }

    _refreshRecordCountBadge(animate) {
      const uniqueCount = HailLab.aggregateRecordsByLevel(this.state.records).size;
      this.recordCountBadge.textContent = String(uniqueCount);
      if (animate) {
        this.recordCountBadge.classList.remove('pulse');
        void this.recordCountBadge.offsetWidth;
        this.recordCountBadge.classList.add('pulse');
      }
    }

    _openChartModal() {
      this.chartModalStudentSub.textContent = `${this.student.className} 班 ${this.student.studentNo} 號｜橫軸：對流強度（1–10 級）｜縱軸：碰撞合併頻率｜棒上展示冰雹大小`;
      this.uploadStatusText.textContent = '';
      this.uploadStatusText.className = 'upload-status-text';
      this._renderChartAndTable();
      this.chartModal.classList.remove('hidden');
    }

    _renderChartAndTable() {
      HailLab.renderObservationChart(this.observationChartCanvas, this.state.records, this.student);

      const list = [...this.state.records].sort((a, b) => a.level - b.level);
      this.recordsTableCount.textContent = String(list.length);

      if (list.length === 0) {
        this.recordsTableBody.innerHTML = '<tr><td colspan="6" class="empty-row">尚未記錄任何實驗數值</td></tr>';
        return;
      }

      this.recordsTableBody.innerHTML = list
        .map(
          (r) => `
          <tr>
            <td><strong>${r.level} 級</strong></td>
            <td>${r.updraftSpeed.toFixed(1)}</td>
            <td>${r.cycles} 次</td>
            <td><strong>${r.collisionFrequency}</strong></td>
            <td>${r.diameterMm}mm ${r.comparisonEmoji}</td>
            <td><button type="button" class="del-row-btn" data-del-level="${r.level}" title="刪除此筆">✕</button></td>
          </tr>
        `
        )
        .join('');

      this.recordsTableBody.querySelectorAll('[data-del-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lv = Number(btn.dataset.delLevel);
          this.state.records = this.state.records.filter((r) => r.level !== lv);
          this._refreshRecordCountBadge();
          this._renderChartAndTable();
        });
      });
    }

    async _handleUploadToSheets() {
      if (this.state.records.length === 0) {
        this.uploadStatusText.className = 'upload-status-text error';
        this.uploadStatusText.textContent = '⚠️ 請先在主畫面至少記錄 1 組實驗數據再上載！';
        return;
      }

      this.uploadSheetsBtn.disabled = true;
      const origText = this.uploadSheetsBtn.textContent;
      this.uploadSheetsBtn.textContent = '⏳ 正在生成 PNG 並上載中...';
      this.uploadStatusText.className = 'upload-status-text';
      this.uploadStatusText.textContent = '正在傳送觀測數據與 PNG 圖表...';

      try {
        const pngDataUrl = HailLab.exportChartAsPngDataUrl(this.state.records, this.student);
        const res = await HailLab.uploadSubmissionToGoogleSheets({
          className: this.student.className,
          studentNo: this.student.studentNo,
          records: this.state.records,
          pngDataUrl,
        });

        this.uploadStatusText.className = 'upload-status-text success';
        this.uploadStatusText.textContent = `✅ ${res.message}`;
        this.showToast(res.mode === 'cloud' ? '☁️ 已成功上載至 Google Sheets！' : '💾 已儲存圖表（教師後台立即可檢視）');
      } catch (err) {
        this.uploadStatusText.className = 'upload-status-text error';
        this.uploadStatusText.textContent = `❌ 上載失敗：${err.message || err}（圖表已自動保留於本機教師後台）`;
      } finally {
        this.uploadSheetsBtn.disabled = false;
        this.uploadSheetsBtn.textContent = origText;
      }
    }

    showToast(message) {
      const el = document.createElement('div');
      el.className = 'toast-item';
      el.textContent = message;
      this.toastContainer.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s';
        setTimeout(() => el.remove(), 260);
      }, 2800);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.__hailApp = new HailInquiryApp();
  });
})(window);
