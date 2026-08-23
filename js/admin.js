/**
 * SiHadir XI TKJ 1 - Admin & Rekapitulasi Module
 * Daily Attendance Grid, Reason Editor, Password Reset, WhatsApp Share, Daily/Weekly/Monthly Rekap, CSV/PDF Export
 */

import { Storage } from './storage.js';
import { Auth } from './auth.js';
import { CloudSync } from './cloud-sync.js';

export class AdminPortal {
  constructor(app) {
    this.app = app;
    this.currentTab = 'daily'; // 'daily' | 'rekap' | 'students' | 'cloud'
    this.rekapSubTab = 'daily'; // 'daily' | 'weekly' | 'monthly'
    this.selectedDate = Storage.getTodayString();
    this.selectedMonth = this.getCurrentYearMonth();
    this.weeklyStart = this.getCurrentWeekMonday();
    this.weeklyEnd = this.getCurrentWeekFriday();
    this.searchQuery = '';
    this.statusFilter = 'all'; // 'all' | 'hadir' | 'sakit' | 'izin' | 'alpha'
    this.isDrawerOpen = false;
  }

  toggleDrawer(open) {
    this.isDrawerOpen = typeof open === 'boolean' ? open : !this.isDrawerOpen;
    const drawer = document.getElementById('admin-drawer-panel');
    const backdrop = document.getElementById('admin-drawer-backdrop');
    
    if (drawer && backdrop) {
      if (this.isDrawerOpen) {
        drawer.classList.add('open');
        backdrop.classList.add('show');
      } else {
        drawer.classList.remove('open');
        backdrop.classList.remove('show');
      }
    }
  }

  getCurrentYearMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  getCurrentWeekMonday() {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(d.setDate(diff));
    const y = monday.getFullYear();
    const m = String(monday.getMonth() + 1).padStart(2, '0');
    const dayStr = String(monday.getDate()).padStart(2, '0');
    return `${y}-${m}-${dayStr}`;
  }

  getCurrentWeekFriday() {
    const mon = new Date(this.getCurrentWeekMonday());
    mon.setDate(mon.getDate() + 4);
    const y = mon.getFullYear();
    const m = String(mon.getMonth() + 1).padStart(2, '0');
    const dayStr = String(mon.getDate()).padStart(2, '0');
    return `${y}-${m}-${dayStr}`;
  }

  mount() {
    const session = Auth.getSession();
    if (!session || session.type !== 'admin') return;

    this.render();
  }

  render() {
    const session = Auth.getSession();
    const container = document.getElementById('admin-view-container');
    if (!container) return;

    container.innerHTML = `
      <!-- COLLAPSIBLE GEMINI-STYLE SIDE DRAWER & BACKDROP -->
      <div class="drawer-backdrop ${this.isDrawerOpen ? 'show' : ''}" id="admin-drawer-backdrop"></div>
      
      <aside class="drawer-side-panel ${this.isDrawerOpen ? 'open' : ''}" id="admin-drawer-panel">
        <div class="drawer-header">
          <div class="drawer-header-brand">
            <span class="drawer-brand-logo">🌿</span>
            <div>
              <div class="drawer-school-name">SMK Karya Guna 2 Bekasi</div>
              <div class="drawer-class-name">Presensi XI TKJ 1</div>
            </div>
          </div>
          <button class="btn-drawer-close" id="btn-close-admin-drawer" title="Tutup Menu">✕</button>
        </div>

        <div class="drawer-profile-card">
          <div class="drawer-profile-avatar">👨‍🏫</div>
          <h3 class="drawer-student-name">${session.nama}</h3>
          <div class="drawer-student-badge">${session.role === 'admin' ? 'Wali Kelas' : 'Sekretaris'}</div>
        </div>

        <nav class="drawer-nav-list">
          <button class="drawer-nav-btn ${this.currentTab === 'daily' ? 'active' : ''}" data-tab="daily">
            <span class="nav-icon">📅</span> Presensi Harian
          </button>
          <button class="drawer-nav-btn ${this.currentTab === 'rekap' ? 'active' : ''}" data-tab="rekap">
            <span class="nav-icon">📊</span> Rekapitulasi
          </button>
          <button class="drawer-nav-btn ${this.currentTab === 'students' ? 'active' : ''}" data-tab="students">
            <span class="nav-icon">👥</span> Data Siswa
          </button>
          <button class="drawer-nav-btn ${this.currentTab === 'ai-helper' ? 'active' : ''}" data-tab="ai-helper">
            <span class="nav-icon">🤖</span> AI Agent Helper
          </button>
          <button class="drawer-nav-btn ${this.currentTab === 'cloud' ? 'active' : ''}" data-tab="cloud">
            <span class="nav-icon">☁️</span> Pengaturan & Cloud
          </button>
        </nav>
      </aside>

      <div class="admin-dashboard">
        <!-- Admin Header Minimalist -->
        <div class="admin-header-bar glass-card">
          <div class="admin-profile-info">
            <div class="avatar-admin">🌿</div>
            <div>
              <h1 class="admin-title">Presensi XI TKJ 1 • SMK Karya Guna 2 Bekasi</h1>
              <p class="admin-role-badge">
                <span class="role-tag ${session.role === 'admin' ? 'tag-admin' : 'tag-sekre'}">
                  ${session.role === 'admin' ? 'Wali Kelas' : 'Sekretaris'}
                </span>
                • ${session.nama}
              </p>
            </div>
          </div>
        </div>

        <!-- Dynamic Sub-view Container -->
        <div id="admin-subview-body">
          ${this.renderSubView()}
        </div>
      </div>
    `;

    // Re-attach events after DOM is updated
    this.attachEvents();
  }

  renderSubView() {
    switch (this.currentTab) {
      case 'daily':
        return this.renderDailyAttendanceView();
      case 'rekap':
        return this.renderRekapCenterView();
      case 'students':
        return this.renderStudentsManagementView();
      case 'ai-helper':
        return this.renderAIAgentView();
      case 'cloud':
        return this.renderCloudSettingsView();
      default:
        return this.renderDailyAttendanceView();
    }
  }

  // ==========================================
  // VIEW 1: DAILY ATTENDANCE MANAGEMENT
  // ==========================================
  renderDailyAttendanceView() {
    const list = Storage.getAttendanceForDate(this.selectedDate);
    const stats = Storage.getDailyStats(this.selectedDate);

    // Apply filter and search
    let filtered = list.filter(item => {
      const matchSearch = !this.searchQuery || 
        item.nama.toLowerCase().includes(this.searchQuery.toLowerCase()) || 
        String(item.no_absen).includes(this.searchQuery);
      
      const matchStatus = this.statusFilter === 'all' || item.status === this.statusFilter;
      return matchSearch && matchStatus;
    });

    return `
      <!-- Stats Overview Cards -->
      <div class="stats-kpi-grid">
        <div class="kpi-card glass-card kpi-total">
          <div class="kpi-icon">👥</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.total}</div>
            <div class="kpi-label">Total Siswa XI TKJ 1</div>
          </div>
        </div>

        <div class="kpi-card glass-card kpi-hadir">
          <div class="kpi-icon">🟢</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.hadir}</div>
            <div class="kpi-label">Hadir Hari Ini</div>
          </div>
        </div>

        <div class="kpi-card glass-card kpi-sakit">
          <div class="kpi-icon">🟠</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.sakit}</div>
            <div class="kpi-label">Sakit</div>
          </div>
        </div>

        <div class="kpi-card glass-card kpi-izin">
          <div class="kpi-icon">🟡</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.izin}</div>
            <div class="kpi-label">Izin</div>
          </div>
        </div>

        <div class="kpi-card glass-card kpi-alpha">
          <div class="kpi-icon">🔴</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.alpha}</div>
            <div class="kpi-label">Alpha (Tanpa Kabar)</div>
          </div>
        </div>

        <div class="kpi-card glass-card kpi-persen">
          <div class="kpi-icon">📊</div>
          <div class="kpi-info">
            <div class="kpi-num">${stats.percentage}%</div>
            <div class="kpi-label">Tingkat Kehadiran</div>
          </div>
        </div>
      </div>

      <!-- Controls & Filter Toolbar -->
      <div class="toolbar-card glass-card">
        <div class="toolbar-row">
          <div class="date-picker-wrap">
            <label for="admin-date-input" class="toolbar-label">📅 Tanggal Presensi:</label>
            <input type="date" id="admin-date-input" class="form-control input-date-main" value="${this.selectedDate}" />
            <button class="btn btn-sm btn-outline" id="btn-set-today">Hari Ini</button>
            ${stats.isWeekend ? '<span class="status-pill status-libur">🏖️ Libur Akhir Pekan</span>' : '<span class="status-pill status-hadir">🏫 Hari Sekolah Aktif</span>'}
          </div>

          <div class="quick-actions-wrap">
            <button class="btn btn-sm btn-outline-success" id="btn-bulk-hadir" ${stats.isWeekend ? 'disabled title="Hari libur akhir pekan"' : ''}>
              ✅ Set Semua Hadir
            </button>
            <button class="btn btn-sm btn-outline-danger" id="btn-bulk-alpha" ${stats.isWeekend ? 'disabled title="Hari libur akhir pekan"' : ''}>
              ⚠️ Tandai Tanpa Kabar Jadi Alpha
            </button>
            <button class="btn btn-sm btn-wa" id="btn-copy-wa-daily">
              💬 Salin Format WA
            </button>
          </div>
        </div>

        ${stats.isWeekend ? `
          <div class="weekend-alert-banner" style="margin-top: 6px; margin-bottom: 0;">
            <span class="weekend-icon">🏖️</span>
            <div class="weekend-text">
              <strong>Hari Libur Akhir Pekan (Sabtu / Minggu)</strong>
              <p>Jadwal sekolah aktif adalah hari Senin s.d. Jumat. Siswa yang tidak ada keterangan khusus otomatis berstatus Libur.</p>
            </div>
          </div>
        ` : ''}

        <div class="search-filter-row">
          <div class="search-box">
            <span class="search-icon">🔍</span>
            <input type="text" id="admin-search-student" class="form-control search-input" placeholder="Cari nama siswa atau no absen..." value="${this.escapeHtml(this.searchQuery)}" />
          </div>

          <div class="filter-pills">
            <button class="filter-pill ${this.statusFilter === 'all' ? 'active' : ''}" data-filter="all">Semua (${stats.total})</button>
            <button class="filter-pill ${this.statusFilter === 'hadir' ? 'active' : ''}" data-filter="hadir">🟢 Hadir (${stats.hadir})</button>
            <button class="filter-pill ${this.statusFilter === 'sakit' ? 'active' : ''}" data-filter="sakit">🟠 Sakit (${stats.sakit})</button>
            <button class="filter-pill ${this.statusFilter === 'izin' ? 'active' : ''}" data-filter="izin">🟡 Izin (${stats.izin})</button>
            <button class="filter-pill ${this.statusFilter === 'alpha' ? 'active' : ''}" data-filter="alpha">🔴 Alpha (${stats.alpha})</button>
          </div>
        </div>
      </div>

      <!-- Main Attendance Table -->
      <div class="table-card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Daftar Kehadiran Siswa (${this.formatDateIndo(this.selectedDate)})</h2>
            <p class="card-subtitle">Klik tombol status untuk mengubah kehadiran siswa secara instan</p>
          </div>
          <span class="badge-count">${filtered.length} Siswa Ditampilkan</span>
        </div>

        <div class="table-responsive">
          <table class="data-table table-hover">
            <thead>
              <tr>
                <th style="width: 50px; text-align: center;">No</th>
                <th style="width: 250px;">Nama Siswa</th>
                <th style="width: 270px; text-align: center;">Ubah Status (1-Klik)</th>
                <th style="width: 90px; text-align: center;">Jam</th>
                <th>Alasan / Keterangan</th>
                <th style="width: 130px; text-align: center;">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `
                <tr><td colspan="6" class="text-center py-4 text-muted">Tidak ada data siswa yang cocok dengan pencarian / filter.</td></tr>
              ` : filtered.map(item => `
                <tr class="row-status-${item.status}">
                  <td style="text-align: center;"><strong>${item.no_absen}</strong></td>
                  <td>
                    <div class="student-name-cell">
                      <div>
                        <div class="student-name-text">${this.escapeHtml(item.nama)}</div>
                        <small class="text-muted">${item.gender === 'L' ? 'Laki-laki' : 'Perempuan'} • Absen ${item.no_absen}</small>
                      </div>
                    </div>
                  </td>
                  <td style="text-align: center;">
                    <div class="status-btn-group">
                      <button class="btn-toggle-status ${item.status === 'hadir' ? 'active-hadir' : ''}" 
                              data-student-id="${item.studentId}" data-set-status="hadir" title="Set Hadir">
                        H
                      </button>
                      <button class="btn-toggle-status ${item.status === 'sakit' ? 'active-sakit' : ''}" 
                              data-student-id="${item.studentId}" data-set-status="sakit" title="Set Sakit">
                        S
                      </button>
                      <button class="btn-toggle-status ${item.status === 'izin' ? 'active-izin' : ''}" 
                              data-student-id="${item.studentId}" data-set-status="izin" title="Set Izin">
                        I
                      </button>
                      <button class="btn-toggle-status ${item.status === 'alpha' ? 'active-alpha' : ''}" 
                              data-student-id="${item.studentId}" data-set-status="alpha" title="Set Alpha">
                        A
                      </button>
                    </div>
                  </td>
                  <td style="text-align: center;">
                    <span class="font-mono text-sm">${item.time || '-'}</span>
                  </td>
                  <td>
                    <div class="reason-cell-wrap">
                      ${item.reason !== '-' ? `
                        <span class="reason-text">${this.escapeHtml(item.reason)}</span>
                      ` : `
                        <span class="text-muted font-italic">${item.isAutoHadir ? 'Hadir Otomatis' : '-'}</span>
                      `}
                      ${item.fileAttachment ? `
                        <button class="btn btn-xs btn-outline btn-view-evidence" data-img="${encodeURIComponent(item.fileAttachment)}" title="Lihat Surat/Bukti">
                          📎 Bukti
                        </button>
                      ` : ''}
                    </div>
                  </td>
                  <td style="text-align: center;">
                    <div class="btn-action-cell">
                      <button class="btn btn-xs btn-outline btn-edit-reason" data-student-id="${item.studentId}" title="Edit Alasan">
                        ✏️ Edit
                      </button>
                      <button class="btn btn-xs btn-outline-danger btn-reset-row" data-student-id="${item.studentId}" title="Reset ke Hadir Otomatis">
                        🔄
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==========================================
  // VIEW 2: PUSAT REKAPITULASI
  // ==========================================
  renderRekapCenterView() {
    return `
      <div class="rekap-center-container">
        <!-- Rekap Sub Navigation -->
        <div class="rekap-nav-bar glass-card">
          <div class="rekap-tabs">
            <button class="rekap-tab-btn ${this.rekapSubTab === 'daily' ? 'active' : ''}" data-rekap-tab="daily">
              📅 Rekap Harian
            </button>
            <button class="rekap-tab-btn ${this.rekapSubTab === 'weekly' ? 'active' : ''}" data-rekap-tab="weekly">
              📆 Rekap Mingguan (Senin - Jumat)
            </button>
            <button class="rekap-tab-btn ${this.rekapSubTab === 'monthly' ? 'active' : ''}" data-rekap-tab="monthly">
              📊 Rekap Bulanan (Matriks 1 Bulan)
            </button>
          </div>

          <div class="rekap-export-actions">
            <button class="btn btn-sm btn-success" id="btn-export-csv">
              📥 Download CSV
            </button>
            <button class="btn btn-sm btn-primary" id="btn-print-rekap">
              🖨️ Cetak PDF / Print
            </button>
            <button class="btn btn-sm btn-wa" id="btn-copy-wa-rekap">
              💬 Format WhatsApp
            </button>
          </div>
        </div>

        <!-- Rekap Content Area -->
        <div id="rekap-subcontent">
          ${this.renderRekapSubContent()}
        </div>
      </div>
    `;
  }

  renderRekapSubContent() {
    if (this.rekapSubTab === 'daily') {
      return this.renderDailyRekapContent();
    } else if (this.rekapSubTab === 'weekly') {
      return this.renderWeeklyRekapContent();
    } else {
      return this.renderMonthlyRekapContent();
    }
  }

  renderDailyRekapContent() {
    const list = Storage.getAttendanceForDate(this.selectedDate);
    const stats = Storage.getDailyStats(this.selectedDate);
    const settings = Storage.getSettings();

    return `
      <div class="rekap-paper glass-card print-target" id="print-area">
        <div class="rekap-header">
          <div class="school-badge-box">🏫</div>
          <div class="school-title-wrap">
            <h2>REKAPITULASI PRESENSI HARIAN SISWA</h2>
            <h3>KELAS ${settings.className} - ${settings.schoolName}</h3>
            <p>Hari/Tanggal: <strong>${this.formatDateIndo(this.selectedDate)}</strong> | Tahun Ajaran: ${settings.academicYear}</p>
          </div>
        </div>

        <div class="rekap-summary-mini">
          <span>Total Siswa: <strong>${stats.total}</strong></span>
          <span>🟢 Hadir: <strong>${stats.hadir}</strong></span>
          <span>🟠 Sakit: <strong>${stats.sakit}</strong></span>
          <span>🟡 Izin: <strong>${stats.izin}</strong></span>
          <span>🔴 Alpha: <strong>${stats.alpha}</strong></span>
          <span>📊 Kehadiran: <strong>${stats.percentage}%</strong></span>
        </div>

        <div class="table-responsive">
          <table class="report-table">
            <thead>
              <tr>
                <th style="width: 40px; text-align: center;">No</th>
                <th>Nama Siswa</th>
                <th style="width: 60px; text-align: center;">L/P</th>
                <th style="width: 100px; text-align: center;">Status</th>
                <th style="width: 80px; text-align: center;">Waktu</th>
                <th>Alasan / Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(s => `
                <tr>
                  <td style="text-align: center;">${s.no_absen}</td>
                  <td><strong>${this.escapeHtml(s.nama)}</strong></td>
                  <td style="text-align: center;">${s.gender}</td>
                  <td style="text-align: center;">
                    <span class="report-status-badge badge-${s.status}">
                      ${s.status.toUpperCase()}
                    </span>
                  </td>
                  <td style="text-align: center;">${s.time}</td>
                  <td>${this.escapeHtml(s.reason)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="report-signature-row">
          <div class="sig-box">
            <p>Mengetahui,<br>Ketua Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.ketuaKelasName})</strong></p>
          </div>
          <div class="sig-box">
            <p>Wali Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.waliKelasName})</strong></p>
          </div>
        </div>
      </div>
    `;
  }

  renderWeeklyRekapContent() {
    const weeklyData = Storage.getWeeklyRekap(this.weeklyStart, this.weeklyEnd);
    const settings = Storage.getSettings();

    return `
      <div class="rekap-toolbar-date glass-card">
        <label>Rentang Tanggal Mingguan:</label>
        <input type="date" id="weekly-start-input" class="form-control input-sm" value="${this.weeklyStart}" />
        <span>s.d.</span>
        <input type="date" id="weekly-end-input" class="form-control input-sm" value="${this.weeklyEnd}" />
        <button class="btn btn-sm btn-outline" id="btn-apply-weekly">Terapkan</button>
      </div>

      <div class="rekap-paper glass-card print-target" id="print-area">
        <div class="rekap-header">
          <div class="school-badge-box">🏫</div>
          <div class="school-title-wrap">
            <h2>REKAPITULASI PRESENSI MINGGUAN SISWA</h2>
            <h3>KELAS ${settings.className} - ${settings.schoolName}</h3>
            <p>Periode: <strong>${this.formatDateIndo(this.weeklyStart)} s.d. ${this.formatDateIndo(this.weeklyEnd)}</strong></p>
          </div>
        </div>

        <div class="table-responsive">
          <table class="report-table matrix-table">
            <thead>
              <tr>
                <th rowspan="2" style="width: 35px; text-align: center;">No</th>
                <th rowspan="2" style="width: 220px;">Nama Siswa</th>
                <th colspan="${weeklyData.days.length}" style="text-align: center;">Hari & Tanggal</th>
                <th colspan="4" style="text-align: center;">Total</th>
                <th rowspan="2" style="width: 60px; text-align: center;">%</th>
              </tr>
              <tr>
                ${weeklyData.days.map(d => `
                  <th style="text-align: center; font-size: 11px;">
                    ${d.shortDay}<br>${d.dateStr.split('-')[2]}
                  </th>
                `).join('')}
                <th style="width: 30px; text-align: center; background: rgba(16, 185, 129, 0.2);">H</th>
                <th style="width: 30px; text-align: center; background: rgba(245, 158, 11, 0.2);">S</th>
                <th style="width: 30px; text-align: center; background: rgba(59, 130, 246, 0.2);">I</th>
                <th style="width: 30px; text-align: center; background: rgba(239, 68, 68, 0.2);">A</th>
              </tr>
            </thead>
            <tbody>
              ${weeklyData.matrix.map(row => `
                <tr>
                  <td style="text-align: center;">${row.no_absen}</td>
                  <td><strong>${this.escapeHtml(row.nama)}</strong></td>
                  ${weeklyData.days.map(d => {
                    const st = row.dailyStatus[d.dateStr] || { status: '-', label: '-' };
                    return `<td style="text-align: center;" class="cell-status cell-${st.status}"><strong>${st.label}</strong></td>`;
                  }).join('')}
                  <td style="text-align: center; font-weight: bold; color: #10B981;">${row.summary.H}</td>
                  <td style="text-align: center; font-weight: bold; color: #F59E0B;">${row.summary.S}</td>
                  <td style="text-align: center; font-weight: bold; color: #3B82F6;">${row.summary.I}</td>
                  <td style="text-align: center; font-weight: bold; color: #EF4444;">${row.summary.A}</td>
                  <td style="text-align: center; font-weight: bold;">${row.summary.percentage}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="legend-box">
          <small><strong>Keterangan:</strong> H = Hadir, S = Sakit, I = Izin, A = Alpha, L = Libur/Akhir Pekan</small>
        </div>

        <div class="report-signature-row">
          <div class="sig-box">
            <p>Mengetahui,<br>Ketua Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.ketuaKelasName})</strong></p>
          </div>
          <div class="sig-box">
            <p>Wali Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.waliKelasName})</strong></p>
          </div>
        </div>
      </div>
    `;
  }

  renderMonthlyRekapContent() {
    const monthlyData = Storage.getMonthlyRekap(this.selectedMonth);
    const settings = Storage.getSettings();

    return `
      <div class="rekap-toolbar-date glass-card">
        <label>Pilih Bulan Rekapitulasi:</label>
        <input type="month" id="monthly-select-input" class="form-control input-sm" value="${this.selectedMonth}" />
        <button class="btn btn-sm btn-outline" id="btn-apply-monthly">Tampilkan</button>
      </div>

      <div class="rekap-paper glass-card print-target print-landscape" id="print-area">
        <div class="rekap-header">
          <div class="school-badge-box">🏫</div>
          <div class="school-title-wrap">
            <h2>REKAPITULASI PRESENSI BULANAN SISWA (MATRIKS)</h2>
            <h3>KELAS ${settings.className} - ${settings.schoolName}</h3>
            <p>Bulan: <strong>${this.formatMonthName(this.selectedMonth)}</strong> | Tahun Ajaran: ${settings.academicYear}</p>
          </div>
        </div>

        <div class="table-responsive">
          <table class="report-table matrix-table monthly-table">
            <thead>
              <tr>
                <th rowspan="2" style="width: 30px; text-align: center;">No</th>
                <th rowspan="2" style="width: 180px;">Nama Siswa</th>
                <th colspan="${monthlyData.schoolDays.length}" style="text-align: center;">Tanggal (1 - ${monthlyData.schoolDays.length})</th>
                <th colspan="4" style="text-align: center;">Total</th>
                <th rowspan="2" style="width: 50px; text-align: center;">%</th>
              </tr>
              <tr>
                ${monthlyData.schoolDays.map(sd => `
                  <th style="text-align: center; font-size: 10px; padding: 2px; ${sd.isWeekend ? 'background: rgba(239, 68, 68, 0.15); color: #EF4444;' : ''}">
                    ${sd.day}
                  </th>
                `).join('')}
                <th style="width: 25px; text-align: center; background: rgba(16, 185, 129, 0.2);">H</th>
                <th style="width: 25px; text-align: center; background: rgba(245, 158, 11, 0.2);">S</th>
                <th style="width: 25px; text-align: center; background: rgba(59, 130, 246, 0.2);">I</th>
                <th style="width: 25px; text-align: center; background: rgba(239, 68, 68, 0.2);">A</th>
              </tr>
            </thead>
            <tbody>
              ${monthlyData.matrix.map(row => `
                <tr>
                  <td style="text-align: center;">${row.no_absen}</td>
                  <td style="white-space: nowrap;"><strong>${this.escapeHtml(row.nama)}</strong></td>
                  ${monthlyData.schoolDays.map(sd => {
                    const st = row.dailyStatus[sd.day] || { status: '-', label: '-' };
                    return `<td style="text-align: center; padding: 2px;" class="cell-status cell-${st.status}">${st.label}</td>`;
                  }).join('')}
                  <td style="text-align: center; font-weight: bold; color: #10B981;">${row.summary.H}</td>
                  <td style="text-align: center; font-weight: bold; color: #F59E0B;">${row.summary.S}</td>
                  <td style="text-align: center; font-weight: bold; color: #3B82F6;">${row.summary.I}</td>
                  <td style="text-align: center; font-weight: bold; color: #EF4444;">${row.summary.A}</td>
                  <td style="text-align: center; font-weight: bold;">${row.summary.percentage}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="legend-box">
          <small><strong>Keterangan:</strong> H = Hadir, S = Sakit, I = Izin, A = Alpha, L = Libur/Minggu</small>
        </div>

        <div class="report-signature-row">
          <div class="sig-box">
            <p>Mengetahui,<br>Ketua Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.ketuaKelasName})</strong></p>
          </div>
          <div class="sig-box">
            <p>Wali Kelas XI TKJ 1</p>
            <div class="sig-space"></div>
            <p><strong>(${settings.waliKelasName})</strong></p>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // VIEW 3: MANAJEMEN SISWA & RESET PASSWORD
  // ==========================================
  renderStudentsManagementView() {
    const students = Storage.getStudents();

    return `
      <div class="students-management-container">
        <div class="toolbar-card glass-card">
          <div class="toolbar-row">
            <div>
              <h2 class="card-title">Manajemen Akun Siswa XI TKJ 1</h2>
              <p class="card-subtitle">Kelola daftar 34 siswa, edit data, dan reset PIN / password jika lupa</p>
            </div>
            <div>
              <button class="btn btn-primary" id="btn-add-student">
                ➕ Tambah Siswa Baru
              </button>
            </div>
          </div>
        </div>

        <div class="table-card glass-card">
          <div class="card-header">
            <span class="card-title">Daftar Akun Siswa (Total: ${students.length})</span>
            <span class="badge-hint">PIN Default: 123456</span>
          </div>

          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width: 50px; text-align: center;">Absen</th>
                  <th>Nama Lengkap Siswa</th>
                  <th style="width: 80px; text-align: center;">Gender</th>
                  <th style="width: 120px; text-align: center;">Status PIN</th>
                  <th style="width: 250px; text-align: center;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${students.map(s => `
                  <tr>
                    <td style="text-align: center;"><strong>${s.no_absen}</strong></td>
                    <td>
                      <div class="student-name-cell">
                        <div>
                          <strong>${this.escapeHtml(s.nama)}</strong><br>
                          <small class="text-muted">Panggilan: ${(s.panggilan || []).join(', ')}</small>
                        </div>
                      </div>
                    </td>
                    <td style="text-align: center;">
                      <span class="gender-pill gender-${s.gender}">${s.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</span>
                    </td>
                    <td style="text-align: center;">
                      <span class="pin-status-pill ${s.pin === '123456' ? 'pin-default' : 'pin-custom'}">
                        ${s.pin === '123456' ? '🔑 Default (123456)' : '🔒 Diubah Siswa'}
                      </span>
                    </td>
                    <td style="text-align: center;">
                      <div class="btn-action-group">
                        <button class="btn btn-xs btn-warning btn-reset-student-pin" data-id="${s.id}" data-name="${this.escapeHtml(s.nama)}" title="Reset PIN ke 123456">
                          🔑 Reset PIN
                        </button>
                        <button class="btn btn-xs btn-outline btn-edit-student" data-id="${s.id}" title="Edit Data Siswa">
                          ✏️ Edit
                        </button>
                        <button class="btn btn-xs btn-outline-danger btn-delete-student" data-id="${s.id}" data-name="${this.escapeHtml(s.nama)}" title="Hapus Siswa">
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // VIEW 4: AI AGENT HELPER
  // ==========================================
  renderAIAgentView() {
    return `
      <div class="chat-container admin-ai-chat" style="height: 600px; display: flex; flex-direction: column;">
        <div class="glass-card" style="margin-bottom: 15px; padding: 15px;">
          <h2 class="card-title">🤖 AI Agent Helper (Admin)</h2>
          <p class="card-subtitle">Chat dengan AI untuk buat dokumen, ubah absen, atau upload rekap (PDF/Excel).</p>
        </div>

        <div class="chat-messages" id="admin-chat-area" style="flex: 1; overflow-y: auto; padding: 10px; background: rgba(0,0,0,0.1); border-radius: 8px; margin-bottom: 15px;">
          <div class="chat-bubble ai">
            <div class="bubble-avatar">✨</div>
            <div class="bubble-content">
              Halo Admin! Mau dibantu apa hari ini? Anda bisa upload file absen dengan icon 📎, atau suruh saya bikin dokumen resmi.
            </div>
          </div>
        </div>
        
        <div class="chat-input-area" style="display: flex; gap: 10px; align-items: center; background: var(--bg-surface-elevated); padding: 10px; border-radius: 8px;">
          <button class="btn btn-icon" id="btn-admin-ai-upload" title="Upload Dokumen/Rekap" style="font-size: 1.2rem; padding: 5px 10px;">📎</button>
          <input type="file" id="admin-ai-file" accept=".pdf,.xlsx,.xls" style="display:none;" />
          
          <input type="text" id="admin-chat-input" class="form-control" placeholder="Ketik pesan atau absen manual..." style="flex: 1;" autocomplete="off" />
          <button class="btn btn-primary" id="btn-admin-send-chat" style="padding: 8px 16px;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
          </button>
        </div>
        <div class="chat-disclaimer" style="text-align: center; font-size: 0.8rem; margin-top: 5px; color: var(--text-muted);">
          AI dapat melakukan kesalahan. Harap periksa hasil pembuatan dokumen atau perubahan absen.
        </div>
      </div>
    `;
  }

  // ==========================================
  // VIEW 5: CLOUD & BACKUP SETTINGS
  // ==========================================
  renderCloudSettingsView() {
    const settings = Storage.getSettings();
    const cfg = settings.firebaseConfig || {};

    return `
      <div class="cloud-settings-container">
        <!-- Firebase Cloud Config Card -->
        <div class="glass-card cloud-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">☁️ Pengaturan Firebase Cloud Database (Real-time Sync)</h2>
              <p class="card-subtitle">Hubungkan ke Firebase Realtime Database gratis selamanya agar data terupdate otomatis di semua HP/laptop siswa & guru</p>
            </div>
            <div class="cloud-status-indicator" id="cloud-status-box">
              <span class="pulse-dot"></span> <span id="cloud-status-text">Memeriksa status...</span>
            </div>
          </div>

          <form id="form-firebase-config" class="modal-form">
            <div class="form-group">
              <label class="form-label">Firebase Realtime Database URL: <span class="text-danger">*</span></label>
              <input type="url" id="fb-database-url" class="form-control" placeholder="https://absen-tkj-default-rtdb.firebaseio.com" value="${this.escapeHtml(cfg.databaseURL || '')}" />
              <small class="text-muted">Dapatkan URL ini gratis di Firebase Console -> Realtime Database</small>
            </div>

            <div class="form-group">
              <label class="form-label">Project ID (Opsional):</label>
              <input type="text" id="fb-project-id" class="form-control" placeholder="absen-tkj-1" value="${this.escapeHtml(cfg.projectId || '')}" />
            </div>

            <div class="form-actions">
              <button type="button" class="btn btn-outline" id="btn-test-cloud-connection">
                🔌 Uji Koneksi Cloud
              </button>
              <button type="submit" class="btn btn-primary">
                💾 Simpan Konfigurasi Cloud
              </button>
            </div>
          </form>

          <div class="guide-box">
            <h4>📖 Cara Setup Firebase Gratis Selamanya (2 Menit):</h4>
            <ol>
              <li>Buka <a href="https://console.firebase.google.com" target="_blank" rel="noopener">Firebase Console</a> lalu login dengan akun Google.</li>
              <li>Klik <strong>"Create a project"</strong> -> Beri nama misal <code>absen-tkj1</code> -> Lanjutkan (Spark Plan 100% Free Forever).</li>
              <li>Di menu kiri, klik <strong>Build -> Realtime Database</strong> -> Klik <strong>Create Database</strong>.</li>
              <li>Pilih lokasi (misal Singapore / United States) -> Pilih <strong>Start in test mode</strong> (atau set Rules <code>".read": true, ".write": true</code>).</li>
              <li>Salin URL Database yang muncul di bagian atas (contoh: <code>https://absen-tkj1-default-rtdb.asia-southeast1.firebasedatabase.app</code>) lalu tempel ke kolom di atas dan klik <strong>Simpan</strong>. Selesai! 🎉</li>
            </ol>
          </div>
        </div>

        <!-- AI API Settings -->
        <div class="glass-card" style="margin-top: 20px;">
          <div class="card-header">
            <h2 class="card-title">🤖 Pengaturan API AI (Groq & OpenRouter)</h2>
          </div>
          <form id="form-ai-settings" class="modal-form">
            <div class="form-group">
              <label class="form-label">Groq API Key (Utama):</label>
              <input type="password" id="setting-groq" class="form-control" placeholder="gsk_..." value="${this.escapeHtml(settings.groqApiKey || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">OpenRouter API Key (Fallback / Siswa):</label>
              <input type="password" id="setting-openrouter" class="form-control" placeholder="sk-or-v1-..." value="${this.escapeHtml(settings.openRouterApiKey || '')}" />
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">Simpan API Keys</button>
            </div>
          </form>
        </div>

        <!-- System Settings & Broadcast -->
        <div class="glass-card" style="margin-top: 20px;">
          <div class="card-header">
            <h2 class="card-title">⚙️ Pengaturan Kelas & Pengumuman</h2>
          </div>

          <form id="form-system-settings" class="modal-form">
            <div class="grid-2-col">
              <div class="form-group">
                <label class="form-label">Nama Wali Kelas:</label>
                <input type="text" id="setting-walikelas" class="form-control" value="${this.escapeHtml(settings.waliKelasName)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Nama Ketua Kelas:</label>
                <input type="text" id="setting-ketuakelas" class="form-control" value="${this.escapeHtml(settings.ketuaKelasName)}" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Teks Broadcast Pengumuman Kelas (Tampil di Dashboard Siswa):</label>
              <textarea id="setting-announcement" class="form-control" rows="3">${this.escapeHtml(settings.announcement)}</textarea>
            </div>

            <div class="form-actions">
              <button type="submit" class="btn btn-primary">Simpan Pengaturan</button>
            </div>
          </form>
        </div>

        <!-- Backup & Database Management -->
        <div class="glass-card">
          <div class="card-header">
            <h2 class="card-title">💾 Backup & Restore Database</h2>
          </div>

          <div class="backup-actions-grid">
            <div class="backup-item">
              <h4>Download Backup JSON</h4>
              <p class="text-muted">Simpan salinan cadangan semua data siswa, rekap presensi, dan pengaturan ke file JSON.</p>
              <button class="btn btn-outline" id="btn-download-backup">📥 Download Backup JSON</button>
            </div>

            <div class="backup-item">
              <h4>Restore Database dari JSON</h4>
              <p class="text-muted">Pulihkan data dari file backup JSON yang sebelumnya sudah diunduh.</p>
              <input type="file" id="input-restore-file" accept=".json" style="display:none;" />
              <button class="btn btn-outline-warning" id="btn-trigger-restore">📤 Upload & Restore JSON</button>
            </div>

            <div class="backup-item">
              <h4>Reset Data ke Awal (34 Siswa TKJ 1)</h4>
              <p class="text-muted">Mengembalikan data ke 34 siswa asli dan menghapus seluruh catatan absensi demo.</p>
              <button class="btn btn-outline-danger" id="btn-factory-reset">⚠️ Reset ke Data Default</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==========================================
  // ATTACH EVENTS & MODALS
  // ==========================================
  attachEvents() {
    // Drawer Open/Close Triggers
    const btnCloseDrawer = document.getElementById('btn-close-admin-drawer');
    if (btnCloseDrawer) {
      btnCloseDrawer.onclick = () => this.toggleDrawer(false);
    }
    
    const backdrop = document.getElementById('admin-drawer-backdrop');
    if (backdrop) {
      backdrop.onclick = () => this.toggleDrawer(false);
    }

    // Navigation Tabs (Drawer Buttons)
    document.querySelectorAll('.drawer-nav-btn').forEach(btn => {
      btn.onclick = (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.currentTab = tab;
        this.toggleDrawer(false);
        this.render();
      };
    });

    // Date picker daily
    const dateInput = document.getElementById('admin-date-input');
    if (dateInput) {
      dateInput.onchange = (e) => {
        this.selectedDate = e.target.value;
        this.render();
      };
    }

    // Today button
    const btnToday = document.getElementById('btn-set-today');
    if (btnToday) {
      btnToday.onclick = () => {
        this.selectedDate = Storage.getTodayString();
        this.render();
      };
    }

    // Search student
    const searchInput = document.getElementById('admin-search-student');
    if (searchInput) {
      searchInput.oninput = (e) => {
        this.searchQuery = e.target.value;
        const subview = document.getElementById('admin-subview-body');
        if (subview && this.currentTab === 'daily') {
          subview.innerHTML = this.renderSubView();
          this.attachEvents();
        }
      };
    }

    // Filter pills
    document.querySelectorAll('.filter-pill').forEach(pill => {
      pill.onclick = (e) => {
        this.statusFilter = e.currentTarget.dataset.filter;
        const subview = document.getElementById('admin-subview-body');
        if (subview && this.currentTab === 'daily') {
          subview.innerHTML = this.renderSubView();
          this.attachEvents();
        }
      };
    });

    // 1-Click Status Toggles in Table
    document.querySelectorAll('.btn-toggle-status').forEach(btn => {
      btn.onclick = (e) => {
        const studentId = e.currentTarget.dataset.studentId;
        const newStatus = e.currentTarget.dataset.setStatus;
        this.handleQuickStatusToggle(studentId, newStatus);
      };
    });

    // Edit Reason Button
    document.querySelectorAll('.btn-edit-reason').forEach(btn => {
      btn.onclick = (e) => {
        const studentId = e.currentTarget.dataset.studentId;
        this.openEditReasonModal(studentId);
      };
    });

    // Reset Row Button
    document.querySelectorAll('.btn-reset-row').forEach(btn => {
      btn.onclick = (e) => {
        const studentId = e.currentTarget.dataset.studentId;
        Storage.resetStudentAttendance(this.selectedDate, studentId);
        this.app.toast('Status dikembalikan ke Hadir Otomatis! 🟢', 'success');
        this.render();
      };
    });

    // Bulk Set All Hadir
    const btnBulkHadir = document.getElementById('btn-bulk-hadir');
    if (btnBulkHadir) {
      btnBulkHadir.onclick = () => {
        if (confirm(`Set semua siswa menjadi Hadir untuk tanggal ${this.formatDateIndo(this.selectedDate)}?`)) {
          Storage.resetAllForDate(this.selectedDate);
          this.app.toast('Semua siswa telah di-set Hadir Otomatis! 🟢', 'success');
          this.render();
        }
      };
    }

    // Bulk Alpha for unrecorded
    const btnBulkAlpha = document.getElementById('btn-bulk-alpha');
    if (btnBulkAlpha) {
      btnBulkAlpha.onclick = () => {
        if (confirm(`Tandai semua siswa yang belum ada keterangan sakit/izin sebagai Alpha (tanpa kabar) untuk tanggal ${this.formatDateIndo(this.selectedDate)}?`)) {
          const res = Storage.markUnrecordedAsAlpha(this.selectedDate, 'Admin');
          this.app.toast(`${res.count} siswa berhasil ditandai Alpha! 🔴`, 'warning');
          this.render();
        }
      };
    }

    // Copy WA Daily
    const btnWaDaily = document.getElementById('btn-copy-wa-daily');
    if (btnWaDaily) {
      btnWaDaily.onclick = () => this.copyWhatsAppSummary();
    }

    // Rekap sub-tabs
    document.querySelectorAll('.rekap-tab-btn').forEach(btn => {
      btn.onclick = (e) => {
        this.rekapSubTab = e.currentTarget.dataset.rekapTab;
        this.render();
      };
    });

    // Weekly apply
    const btnApplyWeekly = document.getElementById('btn-apply-weekly');
    if (btnApplyWeekly) {
      btnApplyWeekly.onclick = () => {
        const s = document.getElementById('weekly-start-input').value;
        const e = document.getElementById('weekly-end-input').value;
        if (s && e) {
          this.weeklyStart = s;
          this.weeklyEnd = e;
          this.render();
        }
      };
    }

    // Monthly apply
    const btnApplyMonthly = document.getElementById('btn-apply-monthly');
    if (btnApplyMonthly) {
      btnApplyMonthly.onclick = () => {
        const m = document.getElementById('monthly-select-input').value;
        if (m) {
          this.selectedMonth = m;
          this.render();
        }
      };
    }

    // Export CSV
    const btnCsv = document.getElementById('btn-export-csv');
    if (btnCsv) {
      btnCsv.onclick = () => this.exportCurrentRekapToCSV();
    }

    // Print Rekap
    const btnPrint = document.getElementById('btn-print-rekap');
    if (btnPrint) {
      btnPrint.onclick = () => window.print();
    }

    // Copy WA Rekap
    const btnWaRekap = document.getElementById('btn-copy-wa-rekap');
    if (btnWaRekap) {
      btnWaRekap.onclick = () => this.copyWhatsAppSummary();
    }

    // Evidence images
    document.querySelectorAll('.btn-view-evidence').forEach(btn => {
      btn.onclick = (e) => {
        // Karena ada button di dalam td, e.target bisa jadi elemen anaknya. Sebaiknya pakai e.currentTarget
        const img = decodeURIComponent(e.currentTarget.dataset.img || '');
        if (img) {
          if (img.startsWith('http')) {
            window.open(img, '_blank', 'noopener,noreferrer');
          } else {
            this.app.showImageModal(img, 'Surat Keterangan / Lampiran Presensi');
          }
        }
      };
    });

    // Students Management Events
    const btnAddStudent = document.getElementById('btn-add-student');
    if (btnAddStudent) {
      btnAddStudent.onclick = () => this.openAddStudentModal();
    }

    document.querySelectorAll('.btn-reset-student-pin').forEach(btn => {
      btn.onclick = (e) => {
        const id = e.currentTarget.dataset.id;
        const name = e.currentTarget.dataset.name;
        if (confirm(`Reset PIN siswa "${name}" ke default (123456)?`)) {
          Storage.resetStudentPin(id);
          this.app.toast(`PIN siswa "${name}" berhasil di-reset ke 123456! 🔑`, 'success');
          this.render();
        }
      };
    });

    document.querySelectorAll('.btn-edit-student').forEach(btn => {
      btn.onclick = (e) => {
        const id = e.currentTarget.dataset.id;
        this.openEditStudentModal(id);
      };
    });

    document.querySelectorAll('.btn-delete-student').forEach(btn => {
      btn.onclick = (e) => {
        const id = e.currentTarget.dataset.id;
        const name = e.currentTarget.dataset.name;
        if (confirm(`Hapus data siswa "${name}" dari sistem?`)) {
          Storage.deleteStudent(id);
          this.app.toast(`Data siswa "${name}" telah dihapus.`, 'info');
          this.render();
        }
      };
    });

    // Cloud & Backup Events
    this.attachCloudEvents();
  }

  attachCloudEvents() {
    // Cloud Status
    const statusBox = document.getElementById('cloud-status-box');
    const statusText = document.getElementById('cloud-status-text');
    if (statusBox && statusText) {
      if (CloudSync.isCloudConfigured()) {
        statusBox.className = 'cloud-status-indicator status-connected';
        statusText.textContent = '🟢 Firebase Terhubung (Online)';
      } else {
        statusBox.className = 'cloud-status-indicator status-local';
        statusText.textContent = '🟡 Mode Lokal (LocalStorage)';
      }
    }

    // Test Cloud connection
    const btnTest = document.getElementById('btn-test-cloud-connection');
    if (btnTest) {
      btnTest.onclick = async () => {
        const url = document.getElementById('fb-database-url').value;
        if (!url) {
          this.app.toast('Harap masukkan URL Database Firebase terlebih dahulu!', 'warning');
          return;
        }
        btnTest.disabled = true;
        btnTest.textContent = '🔄 Menguji Koneksi...';
        const res = await CloudSync.testConnection({ databaseURL: url });
        btnTest.disabled = false;
        btnTest.textContent = '🔌 Uji Koneksi Cloud';
        if (res.success) {
          this.app.toast(res.message, 'success');
        } else {
          this.app.toast(res.message, 'error');
        }
      };
    }

    // Save Firebase Config
    const fbForm = document.getElementById('form-firebase-config');
    if (fbForm) {
      fbForm.onsubmit = (e) => {
        e.preventDefault();
        const url = document.getElementById('fb-database-url').value.trim();
        const pid = document.getElementById('fb-project-id').value.trim();

        const currentSettings = Storage.getSettings();
        currentSettings.firebaseConfig = {
          databaseURL: url,
          projectId: pid
        };
        Storage.saveSettings(currentSettings);
        this.app.toast('Konfigurasi Cloud Database berhasil disimpan! ☁️', 'success');
        this.render();
      };
    }

    // Save System Settings
    const sysForm = document.getElementById('form-system-settings');
    if (sysForm) {
      sysForm.onsubmit = (e) => {
        e.preventDefault();
        const wk = document.getElementById('setting-walikelas').value.trim();
        const kk = document.getElementById('setting-ketuakelas').value.trim();
        const ann = document.getElementById('setting-announcement').value.trim();

        Storage.saveSettings({
          waliKelasName: wk,
          ketuaKelasName: kk,
          announcement: ann
        });
        this.app.toast('Pengaturan kelas berhasil diperbarui!', 'success');
      };
    }

    // Save AI Settings
    const aiForm = document.getElementById('form-ai-settings');
    if (aiForm) {
      aiForm.onsubmit = (e) => {
        e.preventDefault();
        const groq = document.getElementById('setting-groq').value.trim();
        const or = document.getElementById('setting-openrouter').value.trim();

        Storage.saveSettings({
          groqApiKey: groq,
          openRouterApiKey: or
        });
        this.app.toast('API Keys untuk AI Agent berhasil disimpan! 🤖', 'success');
      };
    }

    // Download Backup
    const btnBackup = document.getElementById('btn-download-backup');
    if (btnBackup) {
      btnBackup.onclick = () => {
        const jsonStr = Storage.exportFullDatabase();
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Backup_Presensi_XI_TKJ1_${Storage.getTodayString()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.app.toast('Backup JSON berhasil diunduh! 💾', 'success');
      };
    }

    // Restore Backup Trigger
    const btnTriggerRestore = document.getElementById('btn-trigger-restore');
    const inputRestore = document.getElementById('input-restore-file');
    if (btnTriggerRestore && inputRestore) {
      btnTriggerRestore.onclick = () => inputRestore.click();
      inputRestore.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (re) => {
            const res = Storage.importFullDatabase(re.target.result);
            if (res.success) {
              this.app.toast('Database berhasil dipulihkan dari file JSON! 🎉', 'success');
              this.render();
            } else {
              this.app.toast(res.message, 'error');
            }
          };
          reader.readAsText(file);
        }
      };
    }

    // Factory Reset
    const btnFactoryReset = document.getElementById('btn-factory-reset');
    if (btnFactoryReset) {
      btnFactoryReset.onclick = () => {
        if (confirm('PERINGATAN: Ini akan mereset database kembali ke daftar 34 siswa awal dan menghapus seluruh catatan absensi. Lanjutkan?')) {
          Storage.resetToDefaultData();
          this.app.toast('Database telah di-reset ke data bawaan 34 siswa XI TKJ 1.', 'info');
          this.render();
        }
      };
    }

    // AI Agent Helper Events
    const chatInput = document.getElementById('admin-chat-input');
    const btnSendChat = document.getElementById('btn-admin-send-chat');
    const btnUpload = document.getElementById('btn-admin-ai-upload');
    const fileInput = document.getElementById('admin-ai-file');
    
    if (chatInput && btnSendChat && btnUpload && fileInput) {
      this.adminChatHistory = this.adminChatHistory || [];
      
      const sendAdminChat = async (text, fileContext = '') => {
        const chatArea = document.getElementById('admin-chat-area');
        if (!text && !fileContext) return;
        
        let displayUserText = text;
        let promptText = text;

        if (fileContext) {
          displayUserText = `📎 *[Mengirim Dokumen]*\n${text}`;
          promptText = `Tolong proses/analisa dokumen berikut:\n\n"""\n${fileContext}\n"""\n\nPesan Tambahan: ${text}`;
        }
        
        // Render user bubble
        chatArea.insertAdjacentHTML('beforeend', `
          <div class="chat-bubble user">
            <div class="bubble-content">${marked.parse(displayUserText)}</div>
          </div>
        `);
        
        chatInput.value = '';
        chatInput.disabled = true;
        btnSendChat.disabled = true;
        btnUpload.disabled = true;

        const thinkingId = 'think-admin-' + Date.now();
        chatArea.insertAdjacentHTML('beforeend', `
          <div class="chat-bubble ai" id="container-${thinkingId}">
            <div class="bubble-avatar">✨</div>
            <div class="bubble-content" id="${thinkingId}">
              <span class="pulse-dot" style="display:inline-block; width:10px; height:10px;"></span> Mengetik...
            </div>
          </div>
        `);
        chatArea.scrollTop = chatArea.scrollHeight;

        try {
          if (!window.AIAgent) throw new Error('AI Agent tidak tersedia.');
          const response = await window.AIAgent.chatAdmin(promptText, this.adminChatHistory, this.selectedDate);
          
          this.adminChatHistory.push({ role: 'user', content: promptText });
          this.adminChatHistory.push({ role: 'assistant', content: response });

          // Cek apakah ada block JSON
          let finalResponse = response;
          let jsonBlock = null;
          const jsonRegex = /```json\s*(\{[\s\S]*?\})\s*```/;
          const match = response.match(jsonRegex);
          if (match) {
            finalResponse = response.replace(jsonRegex, '').trim();
            try {
              jsonBlock = JSON.parse(match[1]);
            } catch (e) {
              console.warn("Gagal parse JSON dari AI", e);
            }
          }

          let htmlContent = marked.parse(finalResponse);
          
          // Tambahkan tombol download dokumen jika response panjang
          if (finalResponse.length > 100) {
            htmlContent += `
              <div style="margin-top: 15px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.1);">
                <button class="btn btn-outline btn-sm btn-download-doc" data-content="${encodeURIComponent(finalResponse)}">
                  📄 Download sbg Dokumen (TXT)
                </button>
              </div>
            `;
          }
          
          // Jika ada JSON (konfirmasi perubahan absen)
          if (jsonBlock && jsonBlock.extracted && jsonBlock.extracted.length > 0) {
            const tableRows = jsonBlock.extracted.map(item => `
              <tr>
                <td>${item.no_absen}</td>
                <td>${this.escapeHtml(item.nama)}</td>
                <td><span class="status-pill status-${item.status.toLowerCase()}">${item.status.toUpperCase()}</span></td>
                <td>${this.escapeHtml(item.alasan)}</td>
              </tr>
            `).join('');

            const tableHtml = `
              <div class="ai-confirm-card" style="margin-top: 15px; background: var(--bg-surface-elevated); padding: 12px; border-radius: 8px; border: 1px solid var(--primary-light);">
                <h4 style="margin-top:0; margin-bottom: 10px; font-size: 0.95rem;">Konfirmasi Perubahan Absen</h4>
                <div class="table-responsive" style="margin-bottom: 10px;">
                  <table class="data-table" style="font-size: 0.85rem;">
                    <thead><tr><th>No</th><th>Nama</th><th>Status</th><th>Alasan</th></tr></thead>
                    <tbody>${tableRows}</tbody>
                  </table>
                </div>
                <button class="btn btn-success btn-sm btn-apply-ai-chat" data-json="${encodeURIComponent(JSON.stringify(jsonBlock.extracted))}">
                  ✅ Terapkan ke Data Hari Ini
                </button>
              </div>
            `;
            htmlContent += tableHtml;
          }

          document.getElementById(thinkingId).innerHTML = htmlContent;

          // Event listeners untuk tombol-tombol yang baru di-render
          document.querySelectorAll(`#container-${thinkingId} .btn-download-doc`).forEach(btn => {
            btn.onclick = (e) => {
              const content = decodeURIComponent(e.currentTarget.dataset.content);
              const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Dokumen_AI_${Date.now()}.txt`;
              a.click();
              URL.revokeObjectURL(url);
            };
          });

          document.querySelectorAll(`#container-${thinkingId} .btn-apply-ai-chat`).forEach(btn => {
            btn.onclick = (e) => {
              const data = JSON.parse(decodeURIComponent(e.currentTarget.dataset.json));
              let applied = 0;
              data.forEach(item => {
                const student = Storage.getStudents().find(s => String(s.no_absen) === String(item.no_absen));
                if (student) {
                  Storage.setStudentAttendance(this.selectedDate, student.id, {
                    status: item.status.toLowerCase(),
                    reason: item.alasan || '-',
                    category: item.status.toUpperCase(),
                    updatedBy: 'AI Agent'
                  });
                  applied++;
                }
              });
              this.app.toast(`${applied} data presensi berhasil diupdate oleh AI Agent! 🤖`, 'success');
              // Hapus tombol supaya gak diklik dua kali
              e.currentTarget.style.display = 'none';
              e.currentTarget.insertAdjacentHTML('afterend', '<span class="text-success">✅ Berhasil diterapkan!</span>');
            };
          });

        } catch (err) {
          document.getElementById(thinkingId).innerHTML = `<span class="text-danger">⚠️ ${err.message || 'Gagal memproses data.'}</span>`;
        }

        chatInput.disabled = false;
        btnSendChat.disabled = false;
        btnUpload.disabled = false;
        chatInput.focus();
        chatArea.scrollTop = chatArea.scrollHeight;
      };

      btnSendChat.onclick = () => sendAdminChat(chatInput.value.trim());
      chatInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendAdminChat(chatInput.value.trim());
        }
      };

      btnUpload.onclick = () => fileInput.click();
      fileInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        try {
          this.app.toast('Sedang membaca file...', 'info');
          let rawText = '';
          if (file.name.toLowerCase().endsWith('.pdf')) {
            rawText = await window.AIAgent.extractTextFromPDF(file);
          } else if (file.name.toLowerCase().endsWith('.xls') || file.name.toLowerCase().endsWith('.xlsx')) {
            rawText = await window.AIAgent.extractTextFromExcel(file);
          } else {
            throw new Error('Format file tidak didukung. Harap upload PDF atau Excel.');
          }
          
          sendAdminChat(chatInput.value.trim() || 'Tolong ekstrak absen dari dokumen ini', rawText);
        } catch (err) {
          this.app.toast(err.message || 'Gagal membaca file', 'error');
        }
        fileInput.value = '';
      };
    }
  }

  // ==========================================
  // ACTION HANDLERS & MODALS
  // ==========================================
  handleQuickStatusToggle(studentId, newStatus) {
    const student = Storage.getStudentById(studentId);
    if (!student) return;

    if (newStatus === 'hadir') {
      Storage.resetStudentAttendance(this.selectedDate, studentId);
      this.app.toast(`${student.nama} di-set Hadir Otomatis! 🟢`, 'success');
    } else {
      let defaultReason = '-';
      if (newStatus === 'sakit') defaultReason = 'Sakit (Laporan Admin)';
      if (newStatus === 'izin') defaultReason = 'Izin (Laporan Admin)';
      if (newStatus === 'alpha') defaultReason = 'Tidak ada keterangan / tanpa kabar';

      Storage.setStudentAttendance(this.selectedDate, studentId, {
        status: newStatus,
        reason: defaultReason,
        category: newStatus.toUpperCase(),
        updatedBy: 'Admin'
      });
      this.app.toast(`${student.nama} di-set ${newStatus.toUpperCase()}!`, 'info');
    }

    this.render();
  }

  openEditReasonModal(studentId) {
    const student = Storage.getStudentById(studentId);
    if (!student) return;

    const list = Storage.getAttendanceForDate(this.selectedDate);
    const rec = list.find(s => String(s.studentId) === String(studentId)) || {
      status: 'hadir',
      reason: '',
      time: '-'
    };

    this.app.showModal({
      title: '✏️ Edit Status & Alasan Presensi',
      subtitle: `Siswa: ${student.nama} (Absen ${student.no_absen}) • Tanggal: ${this.formatDateIndo(this.selectedDate)}`,
      content: `
        <form id="form-edit-reason" class="modal-form">
          <div class="form-group">
            <label class="form-label">Status Presensi:</label>
            <select id="edit-status-select" class="form-control">
              <option value="hadir" ${rec.status === 'hadir' ? 'selected' : ''}>🟢 Hadir</option>
              <option value="sakit" ${rec.status === 'sakit' ? 'selected' : ''}>🟠 Sakit</option>
              <option value="izin" ${rec.status === 'izin' ? 'selected' : ''}>🟡 Izin</option>
              <option value="alpha" ${rec.status === 'alpha' ? 'selected' : ''}>🔴 Alpha</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Alasan / Keterangan Detail:</label>
            <textarea id="edit-reason-text" class="form-control" rows="3" placeholder="Tuliskan keterangan detail...">${this.escapeHtml(rec.reason === '-' ? '' : rec.reason)}</textarea>
          </div>

          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
          </div>
        </form>
      `
    });

    const form = document.getElementById('form-edit-reason');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const st = document.getElementById('edit-status-select').value;
        const reason = document.getElementById('edit-reason-text').value.trim() || '-';

        if (st === 'hadir' && (reason === '-' || !reason)) {
          Storage.resetStudentAttendance(this.selectedDate, studentId);
        } else {
          Storage.setStudentAttendance(this.selectedDate, studentId, {
            status: st,
            reason: reason,
            category: st.toUpperCase(),
            updatedBy: 'Admin (Edit Manual)'
          });
        }

        this.app.closeModal();
        this.app.toast(`Data presensi ${student.nama} berhasil diperbarui!`, 'success');
        this.render();
      };
    }
  }

  openAddStudentModal() {
    this.app.showModal({
      title: '➕ Tambah Siswa Baru',
      subtitle: 'Kelas XI TKJ 1',
      content: `
        <form id="form-add-student" class="modal-form">
          <div class="form-group">
            <label class="form-label">Nomor Absen:</label>
            <input type="number" id="new-no-absen" class="form-control" placeholder="Contoh: 35" min="1" required />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Lengkap Siswa: <span class="text-danger">*</span></label>
            <input type="text" id="new-student-name" class="form-control" placeholder="Masukkan nama lengkap" required />
          </div>
          <div class="form-group">
            <label class="form-label">Jenis Kelamin:</label>
            <select id="new-student-gender" class="form-control">
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">PIN Awal (Default: 123456):</label>
            <input type="text" id="new-student-pin" class="form-control" value="123456" />
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-primary">Tambah Siswa</button>
          </div>
        </form>
      `
    });

    const form = document.getElementById('form-add-student');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const no = parseInt(document.getElementById('new-no-absen').value, 10);
        const name = document.getElementById('new-student-name').value.trim();
        const gender = document.getElementById('new-student-gender').value;
        const pin = document.getElementById('new-student-pin').value.trim() || '123456';

        if (!name) return;

        Storage.addStudent({ no_absen: no, nama: name, gender, pin });
        this.app.closeModal();
        this.app.toast(`Siswa "${name}" berhasil ditambahkan! 🎉`, 'success');
        this.render();
      };
    }
  }

  openEditStudentModal(studentId) {
    const student = Storage.getStudentById(studentId);
    if (!student) return;

    this.app.showModal({
      title: '✏️ Edit Data Siswa',
      subtitle: `Siswa: ${student.nama}`,
      content: `
        <form id="form-edit-student-data" class="modal-form">
          <div class="form-group">
            <label class="form-label">Nomor Absen:</label>
            <input type="number" id="edit-no-absen" class="form-control" value="${student.no_absen}" min="1" required />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Lengkap:</label>
            <input type="text" id="edit-student-name" class="form-control" value="${this.escapeHtml(student.nama)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Jenis Kelamin:</label>
            <select id="edit-student-gender" class="form-control">
              <option value="L" ${student.gender === 'L' ? 'selected' : ''}>Laki-laki</option>
              <option value="P" ${student.gender === 'P' ? 'selected' : ''}>Perempuan</option>
            </select>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan Perubahan</button>
          </div>
        </form>
      `
    });

    const form = document.getElementById('form-edit-student-data');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const no = parseInt(document.getElementById('edit-no-absen').value, 10);
        const name = document.getElementById('edit-student-name').value.trim();
        const gender = document.getElementById('edit-student-gender').value;

        Storage.updateStudent(studentId, { no_absen: no, nama: name, gender });
        this.app.closeModal();
        this.app.toast('Data siswa berhasil diperbarui!', 'success');
        this.render();
      };
    }
  }

  // ==========================================
  // WHATSAPP SHARE GENERATOR
  // ==========================================
  copyWhatsAppSummary() {
    const list = Storage.getAttendanceForDate(this.selectedDate);
    const stats = Storage.getDailyStats(this.selectedDate);
    const settings = Storage.getSettings();

    const sakitList = list.filter(s => s.status === 'sakit');
    const izinList = list.filter(s => s.status === 'izin');
    const alphaList = list.filter(s => s.status === 'alpha');

    let text = `📢 *LAPORAN PRESENSI KELAS ${settings.className}*\n`;
    text += `📅 *Hari/Tanggal:* ${this.formatDateIndo(this.selectedDate)}${stats.isWeekend ? ' (Libur Akhir Pekan)' : ''}\n`;
    text += `🏫 *Sekolah:* ${settings.schoolName}\n`;
    text += `------------------------------------\n`;
    text += `👥 *Total Siswa:* ${stats.total}\n`;
    if (stats.isWeekend) {
      text += `🏖️ *Status:* Libur Akhir Pekan (Sabtu / Minggu)\n`;
      if (stats.sakit > 0) text += `🟠 *Lapor Sakit:* ${stats.sakit} siswa\n`;
      if (stats.izin > 0) text += `🟡 *Pengajuan Izin:* ${stats.izin} siswa\n`;
    } else {
      text += `🟢 *Hadir:* ${stats.hadir} siswa (${stats.percentage}%)\n`;
      text += `🟠 *Sakit:* ${stats.sakit} siswa\n`;
      text += `🟡 *Izin:* ${stats.izin} siswa\n`;
      text += `🔴 *Alpha:* ${stats.alpha} siswa\n`;
    }
    text += `\n`;

    if (sakitList.length > 0) {
      text += `*🟠 SISWA SAKIT (${sakitList.length}):*\n`;
      sakitList.forEach(s => {
        text += `• ${s.no_absen}. ${s.nama} (${s.reason !== '-' ? s.reason : 'Sakit'})\n`;
      });
      text += `\n`;
    }

    if (izinList.length > 0) {
      text += `*🟡 SISWA IZIN (${izinList.length}):*\n`;
      izinList.forEach(s => {
        text += `• ${s.no_absen}. ${s.nama} (${s.reason !== '-' ? s.reason : 'Izin'})\n`;
      });
      text += `\n`;
    }

    if (alphaList.length > 0) {
      text += `*🔴 SISWA ALPHA (${alphaList.length}):*\n`;
      alphaList.forEach(s => {
        text += `• ${s.no_absen}. ${s.nama}\n`;
      });
      text += `\n`;
    }

    text += `_Wali Kelas: ${settings.waliKelasName}_\n`;
    text += `_Di-generate otomatis oleh SiHadir TKJ_`;

    navigator.clipboard.writeText(text).then(() => {
      this.app.toast('Format Laporan WhatsApp berhasil disalin ke Clipboard! 📋 Siap di-paste ke grup.', 'success');
    }).catch(() => {
      // Fallback
      prompt('Salin teks laporan WhatsApp di bawah ini:', text);
    });
  }

  // ==========================================
  // CSV EXPORT GENERATOR
  // ==========================================
  exportCurrentRekapToCSV() {
    const settings = Storage.getSettings();

    if (this.rekapSubTab === 'daily') {
      const list = Storage.getAttendanceForDate(this.selectedDate);
      let csv = `No;Nama Siswa;Status;Waktu;Alasan\r\n`;
      list.forEach(s => {
        const cleanReason = (s.reason || '-').replace(/;/g, ',').replace(/\n/g, ' ');
        csv += `${s.no_absen};"${s.nama}";${s.status};${s.time};"${cleanReason}"\r\n`;
      });
      this.downloadCSVFile(csv, `Rekap_Presensi_Harian_${settings.className}_${this.selectedDate}.csv`);
    } else if (this.rekapSubTab === 'weekly') {
      const weeklyData = Storage.getWeeklyRekap(this.weeklyStart, this.weeklyEnd);
      let csv = `No;Nama Siswa;Gender;` + weeklyData.days.map(d => `${d.shortDay} (${d.dateStr})`).join(';') + `;Total H;Total S;Total I;Total A;% Kehadiran\r\n`;
      weeklyData.matrix.forEach(r => {
        const dayCols = weeklyData.days.map(d => (r.dailyStatus[d.dateStr] ? r.dailyStatus[d.dateStr].label : '-')).join(';');
        csv += `${r.no_absen};"${r.nama}";${r.gender};${dayCols};${r.summary.H};${r.summary.S};${r.summary.I};${r.summary.A};${r.summary.percentage}%\r\n`;
      });
      this.downloadCSVFile(csv, `Rekap_Presensi_Mingguan_${settings.className}_${this.weeklyStart}_sd_${this.weeklyEnd}.csv`);
    } else {
      const monthlyData = Storage.getMonthlyRekap(this.selectedMonth);
      let csv = `No;Nama Siswa;Gender;` + monthlyData.schoolDays.map(sd => `Tgl ${sd.day}`).join(';') + `;Total H;Total S;Total I;Total A;% Kehadiran\r\n`;
      monthlyData.matrix.forEach(r => {
        const dayCols = monthlyData.schoolDays.map(sd => (r.dailyStatus[sd.day] ? r.dailyStatus[sd.day].label : '-')).join(';');
        csv += `${r.no_absen};"${r.nama}";${r.gender};${dayCols};${r.summary.H};${r.summary.S};${r.summary.I};${r.summary.A};${r.summary.percentage}%\r\n`;
      });
      this.downloadCSVFile(csv, `Rekap_Presensi_Bulanan_${settings.className}_${this.selectedMonth}.csv`);
    }
  }

  downloadCSVFile(csvContent, fileName) {
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    this.app.toast(`File "${fileName}" berhasil diunduh! 📥`, 'success');
  }

  // --- Utility Helpers ---
  getInitials(name) {
    if (!name) return 'S';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  formatDateIndo(dateStr) {
    if (!dateStr || dateStr === '-') return '-';
    const [y, m, d] = dateStr.split('-');
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${parseInt(d, 10)} ${months[parseInt(m, 10) - 1]} ${y}`;
  }

  formatMonthName(yearMonthStr) {
    if (!yearMonthStr) return '';
    const [y, m] = yearMonthStr.split('-');
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return `${months[parseInt(m, 10) - 1]} ${y}`;
  }

  escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
