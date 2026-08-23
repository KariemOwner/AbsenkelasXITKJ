/**
 * SiHadir XI TKJ 1 - Main Application Controller
 * Routing, View Switching, Modals, Toasts, Theme Manager, and Login Autocomplete
 */

import { Storage } from './storage.js';
import { Auth } from './auth.js';
import { CloudSync } from './cloud-sync.js';
import { StudentPortal } from './student.js';
import { AdminPortal } from './admin.js';

class App {
  constructor() {
    this.currentView = 'login'; // 'login' | 'student' | 'admin'
    this.activeLoginTab = 'student'; // 'student' | 'admin'
    this.selectedStudentForLogin = null;
    this.studentPortal = new StudentPortal(this);
    this.adminPortal = new AdminPortal(this);
    this.theme = localStorage.getItem('sihadir_theme') || 'dark';
  }

  init() {
    this.applyTheme(this.theme);
    this.attachGlobalEvents();
    this.initCloudStatusWatcher();

    // Check existing session
    const session = Auth.getSession();
    if (session) {
      if (session.type === 'student') {
        this.navigate('student');
      } else if (session.type === 'admin') {
        this.navigate('admin');
      }
    } else {
      this.navigate('login');
    }
  }

  // --- View Routing ---
  navigate(viewName) {
    this.currentView = viewName;

    const navLogin = document.getElementById('view-login');
    const navStudent = document.getElementById('view-student');
    const navAdmin = document.getElementById('view-admin');
    const navUserBadge = document.getElementById('nav-user-badge');

    if (navLogin) navLogin.style.display = viewName === 'login' ? 'block' : 'none';
    if (navStudent) navStudent.style.display = viewName === 'student' ? 'block' : 'none';
    if (navAdmin) navAdmin.style.display = viewName === 'admin' ? 'block' : 'none';

    const session = Auth.getSession();
    const btnSidebar = document.getElementById('btn-global-sidebar-toggle');

    if (session && viewName !== 'login') {
      if (btnSidebar) btnSidebar.style.display = 'inline-flex';
      if (navUserBadge) {
        navUserBadge.style.display = 'flex';
        const nameEl = document.getElementById('nav-user-name');
        const roleEl = document.getElementById('nav-user-role');
        if (nameEl) nameEl.textContent = session.nama;
        if (roleEl) {
          roleEl.textContent = session.type === 'admin' 
            ? (session.role === 'admin' ? 'Wali Kelas' : 'Sekretaris') 
            : `Siswa No. ${session.no_absen}`;
        }
      }
    } else {
      if (btnSidebar) btnSidebar.style.display = 'none';
      if (navUserBadge) navUserBadge.style.display = 'none';
    }

    if (viewName === 'login') {
      this.studentPortal.unmount();
      this.renderLoginView();
    } else if (viewName === 'student') {
      this.studentPortal.mount();
    } else if (viewName === 'admin') {
      this.studentPortal.unmount();
      this.adminPortal.mount();
    }
  }

  // --- Login Screen Logic ---
  renderLoginView() {
    const container = document.getElementById('login-form-container');
    if (!container) return;

    container.innerHTML = `
      <div class="login-wrapper">
        <div class="login-card glass-card">
          <!-- Logo & Header -->
          <div class="login-header">
            <div class="brand-logo-glow">
              <span class="logo-icon">🌿</span>
            </div>
            <h1 class="login-title">Presensi <span class="accent-text">XI TKJ 1</span></h1>
            <p class="login-subtitle">SMK Karya Guna 2 Bekasi</p>
          </div>

          <!-- Unified Login Form -->
          <div id="login-unified-section">
            <form id="form-unified-login" class="login-form">
              <div class="form-group">
                <label class="form-label">Username / Nama / Absen</label>
                <div class="input-autocomplete-wrapper">
                  <span class="input-icon">👤</span>
                  <input type="text" id="login-unified-search" class="form-control input-with-icon" 
                         placeholder="Cari nama, absen, atau admin..." autocomplete="off" required />
                  <div id="student-suggestions-dropdown" class="suggestions-dropdown" style="display: none;"></div>
                </div>
              </div>

              <!-- Selected Student Chip -->
              <div id="selected-student-chip" class="selected-student-chip" style="display: none;">
                <div class="chip-avatar" id="chip-avatar">A</div>
                <div class="chip-info">
                  <div class="chip-name" id="chip-name">Nama Siswa</div>
                  <div class="chip-no" id="chip-no">Absen 0</div>
                </div>
                <button type="button" class="btn-chip-remove" id="btn-clear-selected-student">✕</button>
              </div>

              <div class="form-group">
                <label class="form-label">PIN / Password</label>
                <div class="input-icon-wrap">
                  <span class="input-icon">🔒</span>
                  <input type="password" id="login-unified-pin" class="form-control input-with-icon" 
                         placeholder="Masukkan PIN atau Password" required />
                </div>
              </div>

              <button type="submit" class="btn btn-primary btn-block btn-login-submit">
                Masuk
              </button>
            </form>
          </div>
        </div>
      </div>
    `;

    this.attachLoginEvents();
  }

  attachLoginEvents() {
    // Student Search Autocomplete
    const searchInput = document.getElementById('login-unified-search');
    const dropdown = document.getElementById('student-suggestions-dropdown');

    if (searchInput && dropdown) {
      searchInput.oninput = (e) => {
        const q = e.target.value;
        if (!q || !q.trim()) {
          dropdown.style.display = 'none';
          dropdown.innerHTML = '';
          return;
        }

        const matches = Auth.searchStudents(q);
        if (matches.length === 0) {
          dropdown.innerHTML = `<div class="suggestion-item no-match">Tidak ada siswa bernama "${this.escapeHtml(q)}". Coba masukkan nomor absen (1-34).</div>`;
          dropdown.style.display = 'block';
        } else {
          dropdown.innerHTML = matches.map(s => `
            <div class="suggestion-item" data-student-id="${s.id}">
              <div class="sug-avatar">${this.getInitials(s.nama)}</div>
              <div class="sug-info">
                <div class="sug-name">${this.highlightMatch(s.nama, q)}</div>
                <div class="sug-meta">No. Absen <strong>${s.no_absen}</strong> • XI TKJ 1</div>
              </div>
            </div>
          `).join('');
          dropdown.style.display = 'block';

          // Attach click on suggestions
          dropdown.querySelectorAll('.suggestion-item[data-student-id]').forEach(item => {
            item.onclick = () => {
              const sId = item.dataset.studentId;
              const student = Storage.getStudentById(sId);
              if (student) {
                this.selectStudentForLogin(student);
              }
            };
          });
        }
      };

      // Hide dropdown when click outside
      document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
          dropdown.style.display = 'none';
        }
      });
    }

    // Clear selected student
    const btnClear = document.getElementById('btn-clear-selected-student');
    if (btnClear) {
      btnClear.onclick = () => {
        this.selectedStudentForLogin = null;
        const chip = document.getElementById('selected-student-chip');
        if (chip) chip.style.display = 'none';
        if (searchInput) {
          searchInput.value = '';
          searchInput.style.display = 'block';
          searchInput.focus();
        }
      };
    }

    // Demo student chips
    document.querySelectorAll('.demo-chip').forEach(chip => {
      chip.onclick = (e) => {
        const no = e.target.dataset.absen;
        const s = Storage.getStudentById(no);
        if (s) {
          this.selectStudentForLogin(s);
        }
      };
    });

    // Demo admin chips
    document.querySelectorAll('.demo-chip-admin').forEach(chip => {
      chip.onclick = (e) => {
        const u = e.currentTarget.dataset.u;
        const p = e.currentTarget.dataset.p;
        const uInput = document.getElementById('login-admin-user');
        const pInput = document.getElementById('login-admin-pass');
        if (uInput && pInput) {
          uInput.value = u;
          pInput.value = p;
        }
      };
    });

    // Submit Unified Login
    const formUnified = document.getElementById('form-unified-login');
    if (formUnified) {
      formUnified.onsubmit = (e) => {
        e.preventDefault();
        const pin = document.getElementById('login-unified-pin').value;
        const query = searchInput ? searchInput.value.trim() : '';

        // Admin override
        if (query.toLowerCase() === 'admin' || query.toLowerCase() === 'sekre' || query.toLowerCase() === 'sekretaris') {
          const result = Auth.loginAdmin(query.toLowerCase(), pin);
          if (result.success) {
            this.toast(`Berhasil masuk sebagai ${result.session.nama}! ⚡`, 'success');
            this.navigate('admin');
          } else {
            this.toast(result.message, 'error');
          }
          return;
        }

        // Default to student
        const identifier = this.selectedStudentForLogin ? this.selectedStudentForLogin.id : query;
        const result = Auth.loginStudent(identifier, pin);

        if (result.success) {
          this.toast(`Selamat datang, ${result.student.nama}! 👋`, 'success');
          this.navigate('student');
        } else if (result.ambiguous) {
          // Show candidate selection modal
          this.showCandidateSelectionModal(result.candidates, pin);
        } else {
          this.toast(result.message, 'error');
        }
      };
    }
  }

  selectStudentForLogin(student) {
    this.selectedStudentForLogin = student;
    const searchInput = document.getElementById('login-unified-search');
    const dropdown = document.getElementById('student-suggestions-dropdown');
    const chip = document.getElementById('selected-student-chip');
    const chipName = document.getElementById('chip-name');
    const chipNo = document.getElementById('chip-no');
    const chipAvatar = document.getElementById('chip-avatar');

    if (dropdown) dropdown.style.display = 'none';
    if (searchInput) {
      searchInput.value = student.nama;
      searchInput.style.display = 'none';
    }

    if (chip && chipName && chipNo && chipAvatar) {
      chipName.textContent = student.nama;
      chipNo.textContent = `Absen No. ${student.no_absen} • XI TKJ 1`;
      chipAvatar.textContent = this.getInitials(student.nama);
      chip.style.display = 'flex';
    }

    const pinInput = document.getElementById('login-student-pin');
    if (pinInput) pinInput.focus();
  }

  showCandidateSelectionModal(candidates, pin) {
    this.showModal({
      title: '🔍 Pilih Nama Siswa',
      subtitle: `Ditemukan ${candidates.length} nama yang cocok. Silakan pilih salah satu:`,
      content: `
        <div class="candidate-list">
          ${candidates.map(s => `
            <div class="candidate-item" data-id="${s.id}">
              <div class="candidate-avatar">${this.getInitials(s.nama)}</div>
              <div class="candidate-info">
                <div class="candidate-name">${this.escapeHtml(s.nama)}</div>
                <div class="candidate-meta">No. Absen <strong>${s.no_absen}</strong> • XI TKJ 1</div>
              </div>
              <button class="btn btn-sm btn-primary">Pilih & Masuk</button>
            </div>
          `).join('')}
        </div>
      `
    });

    document.querySelectorAll('.candidate-item').forEach(item => {
      item.onclick = () => {
        const id = item.dataset.id;
        const res = Auth.loginStudent(id, pin);
        this.closeModal();
        if (res.success) {
          this.toast(`Selamat datang, ${res.student.nama}! 👋`, 'success');
          this.navigate('student');
        } else {
          this.toast(res.message, 'error');
        }
      };
    });
  }

  // --- Global Navbar & Events ---
  attachGlobalEvents() {
    // Global sidebar toggle button (Gemini-style)
    const btnSidebar = document.getElementById('btn-global-sidebar-toggle');
    if (btnSidebar) {
      btnSidebar.onclick = () => {
        if (this.currentView === 'student' && this.studentPortal) {
          this.studentPortal.toggleDrawer();
        } else if (this.currentView === 'admin' && this.adminPortal) {
          this.adminPortal.toggleDrawer();
        }
      };
    }

    // Theme toggle
    const themeBtn = document.getElementById('btn-toggle-theme');
    if (themeBtn) {
      themeBtn.onclick = () => {
        this.theme = this.theme === 'dark' ? 'light' : 'dark';
        this.applyTheme(this.theme);
      };
    }

    // Logout
    const logoutBtn = document.getElementById('btn-nav-logout');
    if (logoutBtn) {
      logoutBtn.onclick = () => {
        if (confirm('Keluar dari sesi ini?')) {
          Auth.logout();
          this.toast('Anda telah berhasil logout.', 'info');
          this.navigate('login');
        }
      };
    }

    // Modal close listeners
    const modalClose = document.getElementById('global-modal-close');
    const modalBackdrop = document.getElementById('global-modal-backdrop');
    if (modalClose) modalClose.onclick = () => this.closeModal();
    if (modalBackdrop) modalBackdrop.onclick = (e) => {
      if (e.target === modalBackdrop) this.closeModal();
    };

    // ESC key closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeModal();
    });

    // Cloud status bar click (Admin shortcut)
    const navCloud = document.getElementById('nav-cloud-badge');
    if (navCloud) {
      navCloud.onclick = () => {
        if (Auth.isAdmin()) {
          this.adminPortal.currentTab = 'cloud';
          this.navigate('admin');
        }
      };
    }

    // Listen for storage updates across tabs
    window.addEventListener('sihadir:attendance_updated', () => {
      if (this.currentView === 'student') this.studentPortal.render();
      if (this.currentView === 'admin') this.adminPortal.render();
    });
  }

  initCloudStatusWatcher() {
    const cloudEl = document.getElementById('nav-cloud-badge');
    const cloudText = document.getElementById('nav-cloud-text');

    CloudSync.onSync((event, data) => {
      if (cloudEl && cloudText) {
        if (data.status === 'connected') {
          cloudEl.className = 'nav-cloud-badge status-connected';
          cloudText.textContent = 'Cloud';
        } else if (data.status === 'syncing') {
          cloudEl.className = 'nav-cloud-badge status-syncing';
          cloudText.textContent = 'Sync...';
        } else if (data.status === 'error') {
          cloudEl.className = 'nav-cloud-badge status-error';
          cloudText.textContent = 'Offline';
        } else {
          cloudEl.className = 'nav-cloud-badge status-local';
          cloudText.textContent = 'Lokal';
        }
      }
    });

    // Initial check
    if (CloudSync.isCloudConfigured()) {
      if (cloudEl && cloudText) {
        cloudEl.className = 'nav-cloud-badge status-connected';
        cloudText.textContent = 'Cloud';
      }
    }
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sihadir_theme', theme);
    const btn = document.getElementById('btn-toggle-theme');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
  }

  // --- Modal System ---
  showModal({ title, subtitle = '', content }) {
    const modalEl = document.getElementById('global-modal');
    const titleEl = document.getElementById('global-modal-title');
    const subEl = document.getElementById('global-modal-subtitle');
    const bodyEl = document.getElementById('global-modal-body');

    if (!modalEl || !bodyEl) return;

    if (titleEl) titleEl.textContent = title;
    if (subEl) {
      subEl.textContent = subtitle;
      subEl.style.display = subtitle ? 'block' : 'none';
    }
    bodyEl.innerHTML = content;

    modalEl.classList.add('active');

    // Attach any #btn-close-modal inside content
    const closeBtn = bodyEl.querySelector('#btn-close-modal');
    if (closeBtn) {
      closeBtn.onclick = () => this.closeModal();
    }
  }

  closeModal() {
    const modalEl = document.getElementById('global-modal');
    if (modalEl) modalEl.classList.remove('active');
  }

  showImageModal(imgSrc, title = 'Lampiran Surat / Foto') {
    this.showModal({
      title: `📎 ${title}`,
      content: `
        <div class="image-viewer-wrap">
          <img src="${imgSrc}" alt="Lampiran" class="modal-large-img" />
          <div class="image-viewer-actions">
            <a href="${imgSrc}" download="lampiran_presensi_${Date.now()}" class="btn btn-outline">💾 Download Gambar</a>
            <button type="button" class="btn btn-primary" id="btn-close-modal">Tutup</button>
          </div>
        </div>
      `
    });
  }

  // --- Toast Notification System ---
  toast(message, type = 'info', durationMs = 3500) {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${type}`;

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'warning') icon = '⚠️';
    if (type === 'error') icon = '❌';

    toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-message">${this.escapeHtml(message)}</div>
    `;

    toastContainer.appendChild(toast);

    // Animate in
    setTimeout(() => toast.classList.add('show'), 10);

    // Remove
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, durationMs);
  }

  // --- Utilities ---
  getInitials(name) {
    if (!name) return 'S';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  highlightMatch(text, query) {
    if (!query) return this.escapeHtml(text);
    const escapedQ = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedQ})`, 'gi');
    return this.escapeHtml(text).replace(regex, '<span class="text-match">$1</span>');
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.SiHadirApp = new App();
  window.SiHadirApp.init();
});
