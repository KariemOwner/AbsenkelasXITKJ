/**
 * SiHadir XI TKJ 1 - Student & Parent Portal Module
 * Live Attendance, Smart Auto-Hadir, Sakit/Izin Submission, Personal Stats & History
 */

import { Storage } from './storage.js';
import { Auth } from './auth.js';

export class StudentPortal {
  constructor(app) {
    this.app = app;
    this.student = null;
    this.timerInterval = null;
    this.selectedMonth = this.getCurrentYearMonth();
    this.currentTab = 'home'; // 'home', 'history', 'stats', 'pin'
    this.isDrawerOpen = false;
  }

  getCurrentYearMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  mount() {
    const session = Auth.getSession();
    if (!session || session.type !== 'student') return;

    this.student = Storage.getStudentById(session.studentId);
    if (!this.student) return;

    this.render();
    this.startLiveClock();
    this.attachEvents();
  }

  unmount() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  startLiveClock() {
    const update = () => {
      const clockEl = document.getElementById('student-live-clock');
      const dateEl = document.getElementById('student-live-date');
      const greetingEl = document.getElementById('student-greeting-text');

      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');

      if (clockEl) {
        clockEl.textContent = `${hours}:${mins}:${secs} WIB`;
      }

      if (dateEl) {
        const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const months = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        dateEl.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
      }

      if (greetingEl) {
        const h = now.getHours();
        let greet = 'Selamat Malam';
        let emoji = '🌙';
        if (h >= 4 && h < 11) {
          greet = 'Selamat Pagi';
          emoji = '☀️';
        } else if (h >= 11 && h < 15) {
          greet = 'Selamat Siang';
          emoji = '🌤️';
        } else if (h >= 15 && h < 18) {
          greet = 'Selamat Sore';
          emoji = '🌇';
        }
        greetingEl.innerHTML = `${greet}, <span class="highlight-name">${this.student.nama}</span> ${emoji}`;
      }
    };

    update();
    this.timerInterval = setInterval(update, 1000);
  }

  render() {
    const today = Storage.getTodayString();
    const todayAttendance = Storage.getAttendanceForDate(today);
    const myTodayRecord = todayAttendance.find(a => String(a.studentId) === String(this.student.id)) || {
      status: 'hadir',
      isAutoHadir: true,
      reason: '-',
      time: '-'
    };

    const settings = Storage.getSettings();
    const historyData = Storage.getStudentHistoryForMonth(this.student.id, this.selectedMonth);

    const container = document.getElementById('student-view-container');
    if (!container) return;

    container.innerHTML = `
      <div class="student-dashboard-wrapper">
        <!-- COLLAPSIBLE GEMINI-STYLE SIDE DRAWER & BACKDROP -->
        <div class="drawer-backdrop ${this.isDrawerOpen ? 'show' : ''}" id="student-drawer-backdrop"></div>

        <aside class="drawer-side-panel ${this.isDrawerOpen ? 'open' : ''}" id="student-drawer-panel">
          <div class="drawer-header">
            <div class="drawer-header-brand">
              <span class="drawer-brand-logo">🌿</span>
              <div>
                <div class="drawer-school-name">SMK Karya Guna 2 Bekasi</div>
                <div class="drawer-class-name">Kelas XI TKJ 1</div>
              </div>
            </div>
            <button class="btn-drawer-close" id="btn-close-student-drawer" title="Tutup Menu">✕</button>
          </div>

          <div class="drawer-profile-card">
            <div class="avatar-large">${this.getInitials(this.student.nama)}</div>
            <h3 class="drawer-student-name">${this.student.nama}</h3>
            <div class="drawer-student-badge">Absen ${this.student.no_absen} • XI TKJ 1</div>
          </div>

          <nav class="drawer-nav-list">
            <button class="drawer-nav-btn ${this.currentTab === 'home' ? 'active' : ''}" data-tab="home">
              <span class="nav-btn-icon">🏠</span>
              <span>Beranda & Presensi</span>
            </button>
            <button class="drawer-nav-btn ${this.currentTab === 'history' ? 'active' : ''}" data-tab="history">
              <span class="nav-btn-icon">📅</span>
              <span>Riwayat Absen</span>
            </button>
            <button class="drawer-nav-btn ${this.currentTab === 'stats' ? 'active' : ''}" data-tab="stats">
              <span class="nav-btn-icon">📊</span>
              <span>Statistik Kehadiran</span>
            </button>
            <button class="drawer-nav-btn ${this.currentTab === 'chat' ? 'active' : ''}" data-tab="chat">
              <span class="nav-btn-icon">💬</span>
              <span>AI Assistant</span>
            </button>
            <button class="drawer-nav-btn ${this.currentTab === 'pin' ? 'active' : ''}" data-tab="pin">
              <span class="nav-btn-icon">🔑</span>
              <span>Ganti PIN</span>
            </button>
          </nav>

          <div class="drawer-footer-info">
            <div class="footer-info-title">Informasi Kelas:</div>
            <div class="footer-info-item">👨‍🏫 Wali: <strong>${this.escapeHtml(settings.waliKelasName || 'Bpk. Guru')}</strong></div>
            <div class="footer-info-item">📅 Jadwal: <strong>Senin – Jumat</strong></div>
          </div>
        </aside>

        <!-- ACTIVE TAB MAIN CONTENT -->
        <div class="student-active-view">
          ${this.renderActiveTab(myTodayRecord, historyData, settings)}
        </div>
      </div>
    `;

    this.attachEvents();
  }

  getTabNameBadge() {
    switch (this.currentTab) {
      case 'history': return '<span class="pill-tab-name">📅 Riwayat Absen</span>';
      case 'stats': return '<span class="pill-tab-name">📊 Statistik</span>';
      case 'chat': return '<span class="pill-tab-name">💬 AI Assistant</span>';
      case 'pin': return '<span class="pill-tab-name">🔑 Ganti PIN</span>';
      default: return '<span class="pill-tab-name">🏠 Beranda</span>';
    }
  }

  toggleDrawer(open) {
    this.isDrawerOpen = typeof open === 'boolean' ? open : !this.isDrawerOpen;
    const drawer = document.getElementById('student-drawer-panel');
    const backdrop = document.getElementById('student-drawer-backdrop');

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

  renderActiveTab(myTodayRecord, historyData, settings) {
    if (this.currentTab === 'history') {
      return this.renderHistoryTab(historyData);
    }
    if (this.currentTab === 'stats') {
      return this.renderStatsTab(historyData);
    }
    if (this.currentTab === 'chat') {
      return this.renderChatTab();
    }
    if (this.currentTab === 'pin') {
      return this.renderPinTab();
    }
    // Default: Home Tab
    return this.renderHomeTab(myTodayRecord, historyData, settings);
  }

  renderHomeTab(myTodayRecord, historyData, settings) {
    const firstName = (this.student.nama || 'Siswa').split(' ')[0];

    return `
      <!-- Sleek Top Hero Card -->
      <div class="hero-card-modern glass-card">
        <div class="hero-modern-top">
          <span class="badge-school-pill">🌿 XI TKJ 1 • SMK KG 2 Bekasi</span>
          <span class="status-pill status-${myTodayRecord.status}">
            ${this.getStatusBadgeIcon(myTodayRecord.status)} ${this.getStatusLabel(myTodayRecord.status)}
          </span>
        </div>

        <div class="hero-modern-body">
          <h1 id="student-greeting-text" class="greeting-modern-title">
            Hai, <span class="highlight-name">${firstName}</span> 👋
          </h1>
          <div class="live-clock-modern">
            <span id="student-live-clock">--:--:-- WIB</span>
            <span class="bullet">•</span>
            <span id="student-live-date">--</span>
          </div>
        </div>
      </div>

      <!-- Announcement (if any) -->
      ${settings.announcement ? `
      <div class="announcement-banner-modern">
        <div class="announcement-badge-icon">📢</div>
        <div class="announcement-content-wrap">
          <div class="announcement-head">Pengumuman</div>
          <div class="announcement-msg">${this.escapeHtml(settings.announcement)}</div>
        </div>
      </div>` : ''}

      <!-- Weekend Alert (if Saturday or Sunday) -->
      ${myTodayRecord.status === 'libur' ? `
      <div class="weekend-banner-modern">
        <span class="weekend-emoji">🏖️</span>
        <div class="weekend-info">
          <div class="weekend-head">Hari Ini Libur (${new Date().getDay() === 6 ? 'Sabtu' : 'Minggu'})</div>
          <div class="weekend-sub">Presensi sekolah aktif hari Senin s.d. Jumat (Otomatis Hadir).</div>
        </div>
      </div>` : ''}

      <!-- Active Absence Alert (if student already submitted) -->
      ${(myTodayRecord.status === 'sakit' || myTodayRecord.status === 'izin' || myTodayRecord.status === 'alpha') ? `
      <div class="active-absence-banner alert-${myTodayRecord.status}">
        <div class="absence-icon-circle">
          ${myTodayRecord.status === 'sakit' ? '💊' : (myTodayRecord.status === 'izin' ? '📝' : '⚠️')}
        </div>
        <div class="absence-details">
          <div class="absence-headline">
            Pengajuan ${this.getStatusLabel(myTodayRecord.status)} Aktif (${myTodayRecord.time || '-'})
          </div>
          <div class="absence-reason-text">${this.escapeHtml(myTodayRecord.reason)}</div>
          ${myTodayRecord.fileAttachment ? `
            <button class="btn btn-xs btn-outline" id="btn-view-my-attachment" style="margin-top: 6px;">
              📎 Lihat Lampiran Surat
            </button>
          ` : ''}
        </div>
        <button class="btn btn-xs btn-outline-danger btn-cancel-absence" id="btn-cancel-my-absence" title="Batalkan">
          Batalkan
        </button>
      </div>` : ''}

      <!-- Sleek Modern Action Tiles -->
      <div class="action-section-modern">
        <div class="section-title-row">
          <span class="section-main-title">Layanan Presensi</span>
          <span class="section-sub-hint">Otomatis Hadir jika masuk sekolah</span>
        </div>

        <div class="action-tiles-grid">
          <!-- 1. Lapor Sakit -->
          <button class="action-tile-btn tile-sakit" id="btn-open-sakit-modal">
            <div class="tile-icon-box">💊</div>
            <div class="tile-info">
              <div class="tile-title">Lapor Sakit</div>
              <div class="tile-desc">Upload surat dokter / keterangan</div>
            </div>
            <div class="tile-arrow">➔</div>
          </button>

          <!-- 2. Ajukan Izin -->
          <button class="action-tile-btn tile-izin" id="btn-open-izin-modal">
            <div class="tile-icon-box">📝</div>
            <div class="tile-info">
              <div class="tile-title">Ajukan Izin</div>
              <div class="tile-desc">Keperluan keluarga / tugas luar</div>
            </div>
            <div class="tile-arrow">➔</div>
          </button>
        </div>
      </div>

      <!-- Quick Summary Metric Row -->
      <div class="quick-summary-grid">
        <div class="quick-summary-box">
          <span class="qs-num text-hadir">${historyData.stats.hadir}</span>
          <span class="qs-label">Hadir (${this.formatMonthName(this.selectedMonth)})</span>
        </div>
        <div class="quick-summary-box">
          <span class="qs-num text-sakit">${historyData.stats.sakit}</span>
          <span class="qs-label">Sakit</span>
        </div>
        <div class="quick-summary-box">
          <span class="qs-num text-izin">${historyData.stats.izin}</span>
          <span class="qs-label">Izin</span>
        </div>
        <div class="quick-summary-box">
          <span class="qs-num text-persen">${historyData.stats.percentage}%</span>
          <span class="qs-label">Kehadiran</span>
        </div>
      </div>
    `;
  }



  renderHistoryTab(historyData) {
    return `
      <div class="history-card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Riwayat Presensi Harian</h2>
            <p class="card-subtitle">Catatan presensi bulan ${this.formatMonthName(this.selectedMonth)}</p>
          </div>
          <div class="month-filter-wrap">
            <input type="month" id="student-month-select" class="input-month" value="${this.selectedMonth}" />
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 150px;">Tanggal</th>
                <th style="width: 130px;">Status</th>
                <th style="width: 90px;">Jam</th>
                <th>Keterangan</th>
                <th style="width: 80px; text-align: center;">Bukti</th>
              </tr>
            </thead>
            <tbody>
              ${historyData.history.length === 0 ? `
                <tr><td colspan="5" class="text-center py-4 text-muted">Belum ada catatan presensi pada bulan ini.</td></tr>
              ` : historyData.history.map(item => `
                <tr>
                  <td>
                    <strong>${item.dayName}</strong>, <span class="text-muted">${this.formatDateIndo(item.date)}</span>
                  </td>
                  <td>
                    <span class="status-pill status-${item.status}">
                      ${this.getStatusBadgeIcon(item.status)} ${this.getStatusLabel(item.status)}
                    </span>
                  </td>
                  <td><span class="font-mono text-sm">${item.time || '-'}</span></td>
                  <td>
                    ${item.reason !== '-' ? `<span>${this.escapeHtml(item.reason)}</span>` : '<span class="text-muted">-</span>'}
                  </td>
                  <td style="text-align: center;">
                    ${item.fileAttachment ? `
                      <button class="btn btn-xs btn-outline btn-view-row-attachment" data-img="${encodeURIComponent(item.fileAttachment)}">
                        Lihat
                      </button>
                    ` : '<span class="text-muted">-</span>'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  renderStatsTab(historyData) {
    return `
      <div class="stats-overview-card glass-card">
        <div class="stats-header">
          <div>
            <h2 class="card-title">Statistik Kehadiran</h2>
            <p class="card-subtitle">Bulan: ${this.formatMonthName(this.selectedMonth)}</p>
          </div>
          <div class="month-filter-wrap">
            <input type="month" id="student-month-select" class="input-month" value="${this.selectedMonth}" />
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-box stat-hadir">
            <div class="stat-num">${historyData.stats.hadir}</div>
            <div class="stat-label">Hadir</div>
          </div>
          <div class="stat-box stat-sakit">
            <div class="stat-num">${historyData.stats.sakit}</div>
            <div class="stat-label">Sakit</div>
          </div>
          <div class="stat-box stat-izin">
            <div class="stat-num">${historyData.stats.izin}</div>
            <div class="stat-label">Izin</div>
          </div>
          <div class="stat-box stat-alpha">
            <div class="stat-num">${historyData.stats.alpha}</div>
            <div class="stat-label">Alpha</div>
          </div>
          <div class="stat-box stat-persen">
            <div class="stat-num">${historyData.stats.percentage}%</div>
            <div class="stat-label">Kehadiran</div>
          </div>
        </div>

        <div class="stats-detail-card" style="margin-top: 20px;">
          <h3 style="font-size: 1rem; font-weight: 700; margin-bottom: 8px;">Ringkasan Kehadiran:</h3>
          <p style="font-size: 0.9rem; color: var(--text-muted); line-height: 1.6;">
            Total <strong>${historyData.stats.hadir} hari</strong> tercatat Hadir dari total <strong>${historyData.history.length} hari efektif sekolah</strong> pada bulan ${this.formatMonthName(this.selectedMonth)}. Tingkat kehadiran Anda adalah <strong>${historyData.stats.percentage}%</strong>.
          </p>
        </div>
      </div>
    `;
  }

  renderChatTab() {
    return `
      <div class="chat-container">
        <div class="chat-messages" id="chat-messages-area">
          <div class="chat-bubble ai">
            <div class="bubble-avatar">✨</div>
            <div class="bubble-content">
              Halo ${this.escapeHtml(this.student.nama)}! 👋 Ada yang bisa saya bantu terkait sekolah hari ini?
            </div>
          </div>
        </div>

        <div class="chat-input-area">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; padding: 0 4px; pointer-events: auto; width: 100%; max-width: 800px;">
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 0.85rem; color: var(--text-muted);">
              <input type="checkbox" id="toggle-web-search" />
              <span>🌐 Aktifkan Web Search (Beta)</span>
            </label>
            <span style="font-size: 0.75rem; color: var(--text-muted);">Powered by Wikipedia & AI</span>
          </div>
          <div class="chat-input-wrapper">
            <input type="text" id="chat-input" placeholder="Tanyakan ke AI..." autocomplete="off" />
            <button id="btn-send-chat" aria-label="Kirim Pesan">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
            </button>
          </div>
          <div class="chat-disclaimer">AI dapat melakukan kesalahan. Harap verifikasi informasi penting.</div>
        </div>
      </div>
    `;
  }

  renderPinTab() {
    return `
      <div class="glass-card" style="max-width: 500px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">🔑 Ganti PIN Akun</h2>
            <p class="card-subtitle">Ubah PIN untuk keamanan login siswa & orang tua</p>
          </div>
        </div>

        <form id="form-change-pin-inline" class="modal-form">
          <div class="form-group">
            <label class="form-label">PIN Lama:</label>
            <input type="password" id="inline-old-pin" class="form-control" placeholder="Masukkan PIN saat ini" required />
          </div>

          <div class="form-group">
            <label class="form-label">PIN Baru:</label>
            <input type="password" id="inline-new-pin" class="form-control" placeholder="Minimal 4 karakter" required />
          </div>

          <div class="form-group">
            <label class="form-label">Konfirmasi PIN Baru:</label>
            <input type="password" id="inline-confirm-pin" class="form-control" placeholder="Ulangi PIN baru" required />
          </div>

          <button type="submit" class="btn btn-primary btn-block">
            Simpan PIN Baru
          </button>
        </form>
      </div>
    `;
  }

  attachEvents() {
    // Drawer Open/Close Trigger
    const btnToggle = document.getElementById('btn-toggle-student-drawer');
    if (btnToggle) {
      btnToggle.onclick = () => this.toggleDrawer(true);
    }

    const btnClose = document.getElementById('btn-close-student-drawer');
    if (btnClose) {
      btnClose.onclick = () => this.toggleDrawer(false);
    }

    const backdrop = document.getElementById('student-drawer-backdrop');
    if (backdrop) {
      backdrop.onclick = () => this.toggleDrawer(false);
    }

    // Drawer Nav Buttons
    document.querySelectorAll('.drawer-nav-btn').forEach(btn => {
      btn.onclick = (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.toggleDrawer(false);
        if (tab && tab !== this.currentTab) {
          this.currentTab = tab;
          this.render();
        }
      };
    });

    // Inline PIN Change Form
    const inlinePinForm = document.getElementById('form-change-pin-inline');
    if (inlinePinForm) {
      inlinePinForm.onsubmit = (e) => {
        e.preventDefault();
        const oldPin = document.getElementById('inline-old-pin').value;
        const newPin = document.getElementById('inline-new-pin').value;
        const confirmPin = document.getElementById('inline-confirm-pin').value;

        if (newPin !== confirmPin) {
          this.app.toast('Konfirmasi PIN baru tidak cocok!', 'error');
          return;
        }

        const res = Auth.changeStudentPin(this.student.id, oldPin, newPin);
        if (res.success) {
          this.app.toast('PIN berhasil diubah!', 'success');
          this.currentTab = 'home';
          this.render();
        } else {
          this.app.toast(res.message, 'error');
        }
      };
    }

    // Open Sakit Modal
    const btnSakit = document.getElementById('btn-open-sakit-modal');
    if (btnSakit) {
      btnSakit.onclick = () => this.openSakitModal();
    }

    // Open Izin Modal
    const btnIzin = document.getElementById('btn-open-izin-modal');
    if (btnIzin) {
      btnIzin.onclick = () => this.openIzinModal();
    }

    // Cancel / Reset My Absence
    const btnCancel = document.getElementById('btn-cancel-my-absence');
    if (btnCancel) {
      btnCancel.onclick = () => {
        if (confirm('Batalkan pengajuan izin/sakit hari ini dan kembali ke status Hadir Otomatis?')) {
          const today = Storage.getTodayString();
          Storage.resetStudentAttendance(today, this.student.id);
          this.app.toast('Status kehadiran telah dikembalikan ke Hadir Otomatis! 🟢', 'success');
          this.render();
        }
      };
    }

    // Change Month
    const monthSelect = document.getElementById('student-month-select');
    if (monthSelect) {
      monthSelect.onchange = (e) => {
        this.selectedMonth = e.target.value;
        this.render();
      };
    }

    // View my attachment
    const btnMyAtt = document.getElementById('btn-view-my-attachment');
    if (btnMyAtt) {
      btnMyAtt.onclick = () => {
        const today = Storage.getTodayString();
        const records = Storage.getAttendanceForDate(today);
        const myRec = records.find(r => String(r.studentId) === String(this.student.id));
        if (myRec && myRec.fileAttachment) {
          if (myRec.fileAttachment.startsWith('http')) {
            window.open(myRec.fileAttachment, '_blank', 'noopener,noreferrer');
          } else {
            this.app.showImageModal(myRec.fileAttachment, `Surat / Lampiran - ${this.student.nama}`);
          }
        }
      };
    }

    // Row attachments
    document.querySelectorAll('.btn-view-row-attachment').forEach(btn => {
      btn.onclick = (e) => {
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

    // Chat Events
    const chatInput = document.getElementById('chat-input');
    const btnSendChat = document.getElementById('btn-send-chat');
    if (chatInput && btnSendChat) {
      this.chatHistory = this.chatHistory || [];

      const sendMsg = async () => {
        const text = chatInput.value.trim();
        if (!text) return;
        
        const chatArea = document.getElementById('chat-messages-area');
        
        // Add user bubble
        chatArea.insertAdjacentHTML('beforeend', `
          <div class="chat-bubble user">
            <div class="bubble-content">${this.escapeHtml(text)}</div>
          </div>
        `);
        chatInput.value = '';
        chatInput.disabled = true;
        btnSendChat.disabled = true;
        
        // Add thinking bubble
        const thinkingId = 'think-' + Date.now();
        const useWebSearch = document.getElementById('toggle-web-search')?.checked || false;
        
        chatArea.insertAdjacentHTML('beforeend', `
          <div class="chat-bubble ai" id="container-${thinkingId}">
            <div class="bubble-avatar">✨</div>
            <div class="bubble-content" id="${thinkingId}">
              <span class="pulse-dot" style="display:inline-block; width:10px; height:10px;"></span> ${useWebSearch ? 'Mencari informasi di internet...' : 'Mengetik...'}
            </div>
          </div>
        `);
        chatArea.scrollTop = chatArea.scrollHeight;

        try {
          if (!window.AIAgent) throw new Error('AI Agent tidak tersedia.');
          const response = await window.AIAgent.chatStudent(text, this.chatHistory, useWebSearch);
          
          // Update history
          this.chatHistory.push({ role: 'user', content: text });
          this.chatHistory.push({ role: 'assistant', content: response });
          
          // Render markdown
          const parsedRes = marked.parse(response);
          document.getElementById(thinkingId).innerHTML = parsedRes;
        } catch (err) {
          document.getElementById(thinkingId).innerHTML = `<span class="text-danger">⚠️ ${err.message || 'Gagal merespon. Pastikan API key sudah diatur Admin.'}</span>`;
        }

        chatInput.disabled = false;
        btnSendChat.disabled = false;
        chatInput.focus();
        chatArea.scrollTop = chatArea.scrollHeight;
      };

      btnSendChat.onclick = sendMsg;
      chatInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendMsg();
        }
      };
    }
  }

  openSakitModal() {
    const today = Storage.getTodayString();
    this.app.showModal({
      title: '💊 Formulir Lapor Sakit',
      subtitle: `Siswa: ${this.student.nama} (Absen ${this.student.no_absen})`,
      content: `
        <form id="form-lapor-sakit" class="modal-form">
          <div class="form-group">
            <label class="form-label">Tanggal Sakit:</label>
            <input type="date" id="sakit-date" class="form-control" value="${today}" required />
          </div>

          <div class="form-group">
            <label class="form-label">Keterangan Sakit / Gejala: <span class="text-danger">*</span></label>
            <textarea id="sakit-reason" class="form-control" rows="3" placeholder="Contoh: Demam tinggi dan flu sejak semalam, sedang istirahat di rumah..." required></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Upload Foto Surat Dokter / Bukti Istirahat (Opsional):</label>
            <input type="file" id="sakit-file" class="form-control file-input" accept="image/*,.pdf" />
            <small class="text-muted">Format: JPG, PNG, atau PDF. Maksimal 2MB.</small>
            <div id="sakit-file-preview" class="file-preview-box"></div>
          </div>

          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-warning">Kirim Laporan Sakit</button>
          </div>
        </form>
      `
    });

    let uploadedFile = null;
    let uploadedBase64 = null;
    const fileInput = document.getElementById('sakit-file');
    const previewBox = document.getElementById('sakit-file-preview');

    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          if (file.size > 2.5 * 1024 * 1024) {
            this.app.toast('Ukuran file terlalu besar! Maksimal 2MB.', 'error');
            fileInput.value = '';
            return;
          }
          uploadedFile = file;
          const reader = new FileReader();
          reader.onload = (re) => {
            uploadedBase64 = re.target.result;
            previewBox.innerHTML = `
              <div class="preview-thumb-wrap">
                <img src="${uploadedBase64}" alt="Preview" class="preview-thumb" />
                <span class="preview-name">${file.name}</span>
              </div>
            `;
          };
          reader.readAsDataURL(file);
        }
      };
    }

    const form = document.getElementById('form-lapor-sakit');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const date = document.getElementById('sakit-date').value;
        const reason = document.getElementById('sakit-reason').value;
        const submitBtn = form.querySelector('button[type="submit"]');

        if (!reason.trim()) {
          this.app.toast('Harap isi keterangan sakit!', 'warning');
          return;
        }

        let fileUrl = null;
        if (uploadedFile) {
          submitBtn.disabled = true;
          const originalText = submitBtn.innerHTML;
          submitBtn.innerHTML = '<span class="spinner"></span> Sedang Mengupload...';
          try {
            fileUrl = await window.DriveUploader.upload(uploadedFile, this.student.nama, date);
          } catch (err) {
            this.app.toast(err.message || 'Gagal mengupload lampiran.', 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            return;
          }
        }

        Storage.setStudentAttendance(date, this.student.id, {
          status: 'sakit',
          reason: reason.trim(),
          category: 'Sakit',
          fileAttachment: fileUrl,
          updatedBy: 'Siswa/Wali'
        });

        this.app.closeModal();
        this.app.toast(`Laporan sakit berhasil dicatat untuk tanggal ${this.formatDateIndo(date)}!`, 'success');
        this.render();
      };
    }
  }

  openIzinModal() {
    const today = Storage.getTodayString();
    this.app.showModal({
      title: '📝 Formulir Pengajuan Izin',
      subtitle: `Siswa: ${this.student.nama} (Absen ${this.student.no_absen})`,
      content: `
        <form id="form-ajukan-izin" class="modal-form">
          <div class="form-group">
            <label class="form-label">Tanggal Izin:</label>
            <input type="date" id="izin-date" class="form-control" value="${today}" required />
          </div>

          <div class="form-group">
            <label class="form-label">Kategori Izin:</label>
            <select id="izin-category" class="form-control">
              <option value="Keperluan Keluarga">Acara / Keperluan Keluarga</option>
              <option value="Lomba / Event">Mengikuti Lomba / Kejuaraan / Event TKJ</option>
              <option value="Keperluan Dinas/Sekolah">Tugas Sekolah / Ekstrakurikuler</option>
              <option value="Kepentingan Mendesak">Kepentingan Mendesak / Tak Terduga</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Alasan Izin Lengkap: <span class="text-danger">*</span></label>
            <textarea id="izin-reason" class="form-control" rows="3" placeholder="Contoh: Menghadiri pernikahan kakak di luar kota bersama keluarga..." required></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Upload Foto Surat Izin Orang Tua / Bukti (Opsional):</label>
            <input type="file" id="izin-file" class="form-control file-input" accept="image/*,.pdf" />
            <small class="text-muted">Format: JPG, PNG, atau PDF. Maksimal 2MB.</small>
            <div id="izin-file-preview" class="file-preview-box"></div>
          </div>

          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-primary">Ajukan Izin</button>
          </div>
        </form>
      `
    });

    let uploadedFile = null;
    let uploadedBase64 = null;
    const fileInput = document.getElementById('izin-file');
    const previewBox = document.getElementById('izin-file-preview');

    if (fileInput) {
      fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          if (file.size > 2.5 * 1024 * 1024) {
            this.app.toast('Ukuran file terlalu besar! Maksimal 2MB.', 'error');
            fileInput.value = '';
            return;
          }
          uploadedFile = file;
          const reader = new FileReader();
          reader.onload = (re) => {
            uploadedBase64 = re.target.result;
            previewBox.innerHTML = `
              <div class="preview-thumb-wrap">
                <img src="${uploadedBase64}" alt="Preview" class="preview-thumb" />
                <span class="preview-name">${file.name}</span>
              </div>
            `;
          };
          reader.readAsDataURL(file);
        }
      };
    }

    const form = document.getElementById('form-ajukan-izin');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const date = document.getElementById('izin-date').value;
        const category = document.getElementById('izin-category').value;
        const reason = document.getElementById('izin-reason').value;
        const submitBtn = form.querySelector('button[type="submit"]');

        if (!reason.trim()) {
          this.app.toast('Harap isi alasan izin!', 'warning');
          return;
        }

        let fileUrl = null;
        if (uploadedFile) {
          submitBtn.disabled = true;
          const originalText = submitBtn.innerHTML;
          submitBtn.innerHTML = '<span class="spinner"></span> Sedang Mengupload...';
          try {
            fileUrl = await window.DriveUploader.upload(uploadedFile, this.student.nama, date);
          } catch (err) {
            this.app.toast(err.message || 'Gagal mengupload lampiran.', 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            return;
          }
        }

        Storage.setStudentAttendance(date, this.student.id, {
          status: 'izin',
          reason: `${category}: ${reason.trim()}`,
          category: category,
          fileAttachment: fileUrl,
          updatedBy: 'Siswa/Wali'
        });

        this.app.closeModal();
        this.app.toast(`Pengajuan izin berhasil dicatat untuk tanggal ${this.formatDateIndo(date)}!`, 'success');
        this.render();
      };
    }
  }

  openChangePinModal() {
    this.app.showModal({
      title: '🔑 Ganti PIN / Password Akun',
      subtitle: `Siswa: ${this.student.nama}`,
      content: `
        <form id="form-change-pin" class="modal-form">
          <div class="form-group">
            <label class="form-label">PIN / Password Saat Ini:</label>
            <input type="password" id="old-pin" class="form-control" placeholder="Masukkan PIN lama (default: 123456)" required />
          </div>
          <div class="form-group">
            <label class="form-label">PIN / Password Baru:</label>
            <input type="password" id="new-pin" class="form-control" placeholder="Minimal 4-6 karakter/angka" minlength="4" required />
          </div>
          <div class="form-group">
            <label class="form-label">Konfirmasi PIN Baru:</label>
            <input type="password" id="confirm-pin" class="form-control" placeholder="Ulangi PIN baru" minlength="4" required />
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline" id="btn-close-modal">Batal</button>
            <button type="submit" class="btn btn-primary">Simpan PIN Baru</button>
          </div>
        </form>
      `
    });

    const form = document.getElementById('form-change-pin');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const oldPin = document.getElementById('old-pin').value;
        const newPin = document.getElementById('new-pin').value;
        const confirmPin = document.getElementById('confirm-pin').value;

        if (oldPin !== (this.student.pin || '123456')) {
          this.app.toast('PIN lama tidak sesuai!', 'error');
          return;
        }

        if (newPin !== confirmPin) {
          this.app.toast('Konfirmasi PIN baru tidak sama!', 'error');
          return;
        }

        Storage.updateStudentPin(this.student.id, newPin);
        this.student.pin = newPin;
        this.app.closeModal();
        this.app.toast('PIN berhasil diubah! Jangan sampai lupa ya.', 'success');
      };
    }
  }

  // --- Utility Helpers ---
  getInitials(name) {
    if (!name) return 'S';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  getStatusCardClass(status) {
    switch (status) {
      case 'hadir': return 'card-status-hadir';
      case 'sakit': return 'card-status-sakit';
      case 'izin': return 'card-status-izin';
      case 'alpha': return 'card-status-alpha';
      default: return 'card-status-hadir';
    }
  }

  getStatusBadgeIcon(status) {
    switch (status) {
      case 'hadir': return '🟢';
      case 'sakit': return '🟠';
      case 'izin': return '🟡';
      case 'alpha': return '🔴';
      case 'libur': return '🏖️';
      default: return '⚪';
    }
  }

  getStatusGiantIcon(status) {
    switch (status) {
      case 'hadir': return '✅';
      case 'sakit': return '💊';
      case 'izin': return '📝';
      case 'alpha': return '❌';
      case 'libur': return '🏖️';
      default: return '✅';
    }
  }

  getStatusLabel(status) {
    switch (status) {
      case 'hadir': return 'Hadir (Masuk)';
      case 'sakit': return 'Sakit';
      case 'izin': return 'Izin';
      case 'alpha': return 'Alpha';
      case 'libur': return 'Libur Akhir Pekan';
      default: return 'Hadir';
    }
  }

  getStatusExplanation(record) {
    switch (record.status) {
      case 'hadir':
        return 'Anda tercatat masuk dan mengikuti pembelajaran hari ini secara otomatis.';
      case 'sakit':
        return `Anda telah melaporkan kondisi sakit pada pukul ${record.time || 'hari ini'}. Semoga lekas sembuh!`;
      case 'izin':
        return `Anda telah mengajukan izin ketidakhadiran pada pukul ${record.time || 'hari ini'}.`;
      case 'alpha':
        return 'Anda tercatat belum hadir dan belum ada konfirmasi izin/sakit. Silakan hubungi Wali Kelas.';
      default:
        return 'Tercatat Hadir.';
    }
  }

  formatDateIndo(dateStr) {
    if (!dateStr || dateStr === '-') return '-';
    const [y, m, d] = dateStr.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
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
