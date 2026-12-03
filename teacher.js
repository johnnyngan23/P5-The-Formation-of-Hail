// 5A8 雹的形成 — 教師後台系統（密碼：kcobaps1）
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  class TeacherDashboard {
    constructor() {
      this.isAuthenticated = false;
      this.items = [];
      this.filteredItems = [];
      this.currentClassFilter = 'ALL';
      this.currentSort = 'studentNo';
      this.searchQuery = '';
      this.activeTab = 'gallery';

      this.lightboxIndex = -1;
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
      this.isPanning = false;
      this.panStart = { x: 0, y: 0 };

      this.drawMode = 'pan';
      this.isDrawing = false;
      this.drawCanvas = null;
      this.drawCtx = null;

      this._cacheElements();
      this._bindEvents();
    }

    _cacheElements() {
      this.modal = document.getElementById('teacherModal');
      this.loginSection = document.getElementById('teacherLoginSection');
      this.mainSection = document.getElementById('teacherMainSection');
      this.passwordInput = document.getElementById('teacherPasswordInput');
      this.loginError = document.getElementById('teacherLoginError');
      this.loginSubmitBtn = document.getElementById('teacherLoginSubmitBtn');
      this.closeBtn = document.getElementById('closeTeacherModalBtn');

      this.tabGalleryBtn = document.getElementById('teacherTabGallery');
      this.tabSettingsBtn = document.getElementById('teacherTabSettings');
      this.galleryPane = document.getElementById('teacherGalleryPane');
      this.settingsPane = document.getElementById('teacherSettingsPane');

      this.classFilterBtns = document.querySelectorAll('[data-teacher-class]');
      this.sortSelect = document.getElementById('teacherSortSelect');
      this.searchInput = document.getElementById('teacherSearchInput');
      this.refreshBtn = document.getElementById('teacherRefreshBtn');
      this.statusBadge = document.getElementById('teacherSyncStatus');
      this.galleryGrid = document.getElementById('teacherGalleryGrid');

      this.gasUrlInput = document.getElementById('gasUrlInput');
      this.sheetNameInput = document.getElementById('sheetNameInput');
      this.saveGasBtn = document.getElementById('saveGasConfigBtn');
      this.copyShareLinkBtn = document.getElementById('copyShareLinkBtn');
      this.shareLinkPreview = document.getElementById('shareLinkPreview');
      this.openSheetLink = document.getElementById('openGoogleSheetLink');

      this.lightbox = document.getElementById('teacherLightbox');
      this.lightboxTitle = document.getElementById('lightboxTitle');
      this.lightboxMeta = document.getElementById('lightboxMeta');
      this.lightboxStage = document.getElementById('lightboxStage');
      this.lightboxTransform = document.getElementById('lightboxTransform');
      this.lightboxImg = document.getElementById('lightboxImg');
      this.drawCanvas = document.getElementById('lightboxDrawCanvas');
      this.drawCtx = this.drawCanvas.getContext('2d');
      this.zoomLabel = document.getElementById('lightboxZoomLabel');
      this.lightboxTableWrap = document.getElementById('lightboxDataStrip');
    }

    _bindEvents() {
      this.closeBtn.addEventListener('click', () => this.close());
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.close();
      });

      const tryLogin = () => {
        const val = this.passwordInput.value.trim();
        if (val === HailLab.APP_CONFIG.TEACHER_PASSWORD) {
          this.isAuthenticated = true;
          this.loginError.textContent = '';
          this.passwordInput.value = '';
          this._showMain();
          this.refreshData();
        } else {
          this.loginError.textContent = '密碼錯誤，請重新輸入。';
          this.passwordInput.focus();
        }
      };
      this.loginSubmitBtn.addEventListener('click', tryLogin);
      this.passwordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') tryLogin();
      });

      this.tabGalleryBtn.addEventListener('click', () => this._switchTab('gallery'));
      this.tabSettingsBtn.addEventListener('click', () => this._switchTab('settings'));

      this.classFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.currentClassFilter = btn.dataset.teacherClass;
          this.classFilterBtns.forEach((b) => b.classList.toggle('active', b === btn));
          this._renderGallery();
        });
      });
      this.sortSelect.addEventListener('change', () => {
        this.currentSort = this.sortSelect.value;
        this._renderGallery();
      });
      this.searchInput.addEventListener('input', () => {
        this.searchQuery = this.searchInput.value.trim();
        this._renderGallery();
      });
      this.refreshBtn.addEventListener('click', () => this.refreshData());

      this.openSheetLink.href = HailLab.APP_CONFIG.SPREADSHEET_URL;
      this.saveGasBtn.addEventListener('click', () => {
        const url = this.gasUrlInput.value.trim();
        const sheetName = this.sheetNameInput.value.trim() || HailLab.APP_CONFIG.DEFAULT_SHEET_NAME;
        HailLab.setEffectiveGasUrl(url);
        HailLab.setEffectiveSheetName(sheetName);
        this._updateShareLinkPreview();
        this._notify('已儲存雲端設定，正在重新載入資料...');
        this.refreshData();
      });
      this.copyShareLinkBtn.addEventListener('click', async () => {
        const link = this.shareLinkPreview.value;
        if (!link) return;
        try {
          await navigator.clipboard.writeText(link);
          this._notify('已複製學生專屬連線網址！');
        } catch (_) {
          this.shareLinkPreview.select();
          document.execCommand('copy');
          this._notify('已複製學生專屬連線網址！');
        }
      });

      document.getElementById('closeLightboxBtn').addEventListener('click', () => this._closeLightbox());
      document.getElementById('lightboxPrevBtn').addEventListener('click', () => this._stepLightbox(-1));
      document.getElementById('lightboxNextBtn').addEventListener('click', () => this._stepLightbox(1));
      document.getElementById('lightboxZoomInBtn').addEventListener('click', () => this._setZoom(this.zoom + 0.25));
      document.getElementById('lightboxZoomOutBtn').addEventListener('click', () => this._setZoom(this.zoom - 0.25));
      document.getElementById('lightboxZoomResetBtn').addEventListener('click', () => {
        this.zoom = 1.0;
        this.panX = 0;
        this.panY = 0;
        this._applyTransform();
      });
      document.getElementById('lightboxClearDrawBtn').addEventListener('click', () => this._clearAnnotations());
      document.getElementById('lightboxDownloadBtn').addEventListener('click', () => this._downloadActivePng());

      document.querySelectorAll('[data-lightbox-tool]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.drawMode = btn.dataset.lightboxTool;
          document.querySelectorAll('[data-lightbox-tool]').forEach((b) => b.classList.toggle('active', b === btn));
          this.lightboxStage.style.cursor = this.drawMode === 'pan' ? 'grab' : 'crosshair';
        });
      });

      this.lightboxStage.addEventListener('pointerdown', (e) => this._onStagePointerDown(e));
      window.addEventListener('pointermove', (e) => this._onStagePointerMove(e));
      window.addEventListener('pointerup', () => this._onStagePointerUp());
      this.lightboxStage.addEventListener(
        'wheel',
        (e) => {
          if (this.lightbox.classList.contains('hidden')) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.15 : -0.15;
          this._setZoom(this.zoom + delta);
        },
        { passive: false }
      );

      window.addEventListener('keydown', (e) => {
        if (!this.lightbox.classList.contains('hidden')) {
          if (e.key === 'Escape') this._closeLightbox();
          if (e.key === 'ArrowLeft') this._stepLightbox(-1);
          if (e.key === 'ArrowRight') this._stepLightbox(1);
        } else if (!this.modal.classList.contains('hidden') && e.key === 'Escape') {
          this.close();
        }
      });
    }

    open() {
      this.modal.classList.remove('hidden');
      this._syncSettingsInputs();
      if (this.isAuthenticated) {
        this._showMain();
        this.refreshData();
      } else {
        this.loginSection.classList.remove('hidden');
        this.mainSection.classList.add('hidden');
        this.loginError.textContent = '';
        setTimeout(() => this.passwordInput.focus(), 60);
      }
    }

    close() {
      this._closeLightbox();
      this.modal.classList.add('hidden');
    }

    _showMain() {
      this.loginSection.classList.add('hidden');
      this.mainSection.classList.remove('hidden');
    }

    _switchTab(tab) {
      this.activeTab = tab;
      this.tabGalleryBtn.classList.toggle('active', tab === 'gallery');
      this.tabSettingsBtn.classList.toggle('active', tab === 'settings');
      this.galleryPane.classList.toggle('hidden', tab !== 'gallery');
      this.settingsPane.classList.toggle('hidden', tab !== 'settings');
      if (tab === 'settings') this._syncSettingsInputs();
    }

    _syncSettingsInputs() {
      this.gasUrlInput.value = HailLab.getEffectiveGasUrl();
      this.sheetNameInput.value = HailLab.getEffectiveSheetName();
      this._updateShareLinkPreview();
    }

    _updateShareLinkPreview() {
      const gasUrl = this.gasUrlInput.value.trim() || HailLab.getEffectiveGasUrl();
      const sheetName = this.sheetNameInput.value.trim() || HailLab.getEffectiveSheetName();
      const base = `${window.location.origin}${window.location.pathname}`;
      if (gasUrl) {
        this.shareLinkPreview.value = `${base}?api=${encodeURIComponent(gasUrl)}&sheet=${encodeURIComponent(sheetName)}`;
      } else {
        this.shareLinkPreview.value = '請先貼上 Google Apps Script 網址並儲存';
      }
    }

    async refreshData() {
      this.statusBadge.textContent = '⏳ 正在載入同學作品...';
      this.statusBadge.className = 'sync-badge loading';

      const result = await HailLab.fetchAllSubmissions();
      this.items = result.items || [];

      if (result.mode === 'cloud') {
        this.statusBadge.textContent = `☁️ 雲端已同步（工作表：${result.sheetName}｜共 ${this.items.length} 份）`;
        this.statusBadge.className = 'sync-badge cloud';
      } else if (result.mode === 'local-fallback') {
        this.statusBadge.textContent = `⚠️ 雲端暫時無法連線（顯示本機 ${this.items.length} 份）`;
        this.statusBadge.className = 'sync-badge warn';
      } else {
        this.statusBadge.textContent = `💾 本機暫存模式（共 ${this.items.length} 份｜可在「雲端設定」連接 Google Sheets）`;
        this.statusBadge.className = 'sync-badge local';
      }

      this._renderGallery();
    }

    _renderGallery() {
      let list = [...this.items];
      if (this.currentClassFilter !== 'ALL') {
        list = list.filter((it) => it.className === this.currentClassFilter);
      }
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        list = list.filter(
          (it) =>
            String(it.studentNo).toLowerCase().includes(q) ||
            String(it.className).toLowerCase().includes(q)
        );
      }

      if (this.currentSort === 'studentNo') {
        list.sort((a, b) => {
          if (a.className !== b.className) return String(a.className).localeCompare(String(b.className));
          return (Number(a.studentNo) || 999) - (Number(b.studentNo) || 999);
        });
      } else {
        list.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
      }

      this.filteredItems = list;
      this.galleryGrid.innerHTML = '';

      if (list.length === 0) {
        this.galleryGrid.innerHTML = `
          <div class="teacher-empty">
            <div class="teacher-empty-icon">🖼️</div>
            <h4>目前沒有符合條件的同學圖表</h4>
            <p>當同學在觀測圖表按「上載至 Google Sheets」後，所有 PNG 圖表會自動顯示於此供放大解說。</p>
          </div>
        `;
        return;
      }

      list.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = 'submission-card';
        card.innerHTML = `
          <div class="submission-thumb-wrap">
            <img class="submission-thumb" src="${item.pngDataUrl || ''}" alt="${item.className} ${item.studentNo}號 圖表" loading="lazy" />
            <span class="submission-zoom-hint">🔍 點擊放大解說</span>
          </div>
          <div class="submission-info">
            <div class="submission-header-row">
              <span class="student-pill ${item.className === '5K' ? 'cls-5k' : 'cls-5c'}">${item.className} 班 ${item.studentNo} 號</span>
              <span class="source-dot ${item.source === 'cloud' ? 'cloud' : 'local'}">${item.source === 'cloud' ? '☁️ 雲端' : '💾 本機'}</span>
            </div>
            <div class="submission-meta">
              <span>記錄 ${item.recordCount || (item.records ? item.records.length : 0)} 級</span>
              <span>最大冰雹 ${item.maxDiameter || '--'} mm</span>
            </div>
            <div class="submission-time">${item.timestampStr || ''}</div>
          </div>
        `;
        card.addEventListener('click', () => this._openLightbox(idx));
        this.galleryGrid.appendChild(card);
      });
    }

    _openLightbox(index) {
      if (index < 0 || index >= this.filteredItems.length) return;
      this.lightboxIndex = index;
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
      this.drawMode = 'pan';
      document.querySelectorAll('[data-lightbox-tool]').forEach((b) => {
        b.classList.toggle('active', b.dataset.lightboxTool === 'pan');
      });
      this.lightboxStage.style.cursor = 'grab';

      const item = this.filteredItems[index];
      this.lightboxTitle.textContent = `${item.className} 班　${item.studentNo} 號同學 — 實驗觀測圖表`;
      this.lightboxMeta.textContent = `上載時間：${item.timestampStr || '--'} ｜ 記錄等級：${item.recordCount || 0} 級 ｜ 最大冰雹：${item.maxDiameter || '--'} mm (${index + 1}/${this.filteredItems.length})`;

      this.lightboxImg.onload = () => {
        this.drawCanvas.width = this.lightboxImg.naturalWidth || 960;
        this.drawCanvas.height = this.lightboxImg.naturalHeight || 560;
        this._clearAnnotations();
        this._applyTransform();
      };
      this.lightboxImg.src = item.pngDataUrl || '';

      const recs = item.records || [];
      if (recs.length) {
        this.lightboxTableWrap.innerHTML = recs
          .map(
            (r) =>
              `<span class="data-chip"><strong>Lv${r.level}</strong> (${r.updraftSpeed}m/s) → 頻率 ${r.collisionFrequency} ｜ ${r.diameterMm}mm ${r.comparisonName || ''}</span>`
          )
          .join('');
      } else {
        this.lightboxTableWrap.innerHTML = '<span class="data-chip">無附加數值明細</span>';
      }

      this.lightbox.classList.remove('hidden');
    }

    _closeLightbox() {
      this.lightbox.classList.add('hidden');
      this.lightboxIndex = -1;
    }

    _stepLightbox(delta) {
      if (this.filteredItems.length <= 1) return;
      const next = (this.lightboxIndex + delta + this.filteredItems.length) % this.filteredItems.length;
      this._openLightbox(next);
    }

    _setZoom(newZoom) {
      this.zoom = Math.max(0.6, Math.min(2.8, Number(newZoom.toFixed(2))));
      this._applyTransform();
    }

    _applyTransform() {
      this.lightboxTransform.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
      this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
    }

    _clearAnnotations() {
      this.drawCtx.clearRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
    }

    _getCanvasCoords(e) {
      const rect = this.drawCanvas.getBoundingClientRect();
      const scaleX = this.drawCanvas.width / rect.width;
      const scaleY = this.drawCanvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    }

    _onStagePointerDown(e) {
      if (this.lightbox.classList.contains('hidden')) return;
      if (e.target.closest('.lb-nav-btn')) return;
      if (this.drawMode === 'pan') {
        this.isPanning = true;
        this.panStart = { x: e.clientX - this.panX, y: e.clientY - this.panY };
        this.lightboxStage.style.cursor = 'grabbing';
      } else {
        this.isDrawing = true;
        const pt = this._getCanvasCoords(e);
        this.drawCtx.beginPath();
        this.drawCtx.moveTo(pt.x, pt.y);
        this.drawCtx.strokeStyle = this.drawMode === 'pen-red' ? 'rgba(239, 68, 68, 0.9)' : 'rgba(250, 204, 21, 0.65)';
        this.drawCtx.lineWidth = this.drawMode === 'pen-red' ? 5 : 16;
        this.drawCtx.lineCap = 'round';
        this.drawCtx.lineJoin = 'round';
      }
    }

    _onStagePointerMove(e) {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStart.x;
        this.panY = e.clientY - this.panStart.y;
        this._applyTransform();
      } else if (this.isDrawing) {
        const pt = this._getCanvasCoords(e);
        this.drawCtx.lineTo(pt.x, pt.y);
        this.drawCtx.stroke();
      }
    }

    _onStagePointerUp() {
      if (this.isPanning) {
        this.isPanning = false;
        this.lightboxStage.style.cursor = 'grab';
      }
      if (this.isDrawing) {
        this.isDrawing = false;
        this.drawCtx.closePath();
      }
    }

    _downloadActivePng() {
      const item = this.filteredItems[this.lightboxIndex];
      if (!item || !item.pngDataUrl) return;
      const a = document.createElement('a');
      a.href = item.pngDataUrl;
      a.download = `5A8_雹的形成_${item.className}_${item.studentNo}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    _notify(msg) {
      window.dispatchEvent(new CustomEvent('app:toast', { detail: { message: msg } }));
    }
  }

  HailLab.TeacherDashboard = TeacherDashboard;
})(window);
