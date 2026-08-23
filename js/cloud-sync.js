/**
 * SiHadir XI TKJ 1 - Cloud Sync Engine
 * Real-time Firebase & Cloud Storage Integration with Offline-First Cache
 */

class CloudSyncEngine {
  constructor() {
    this.status = 'local'; // 'local' | 'connecting' | 'connected' | 'error' | 'syncing'
    this.listeners = [];
    this.pollInterval = null;
    this.lastSyncTime = null;
  }

  // Register listener for sync status changes and data updates
  onSync(callback) {
    this.listeners.push(callback);
  }

  notify(event, payload) {
    this.listeners.forEach(cb => {
      try {
        cb(event, payload);
      } catch (err) {
        console.error('Sync listener error:', err);
      }
    });
  }

  // Get current Firebase configuration
  getConfig() {
    try {
      const saved = localStorage.getItem('sihadir_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.firebaseConfig || {};
      }
    } catch (e) {
      console.error(e);
    }
    return {};
  }

  isCloudConfigured() {
    const cfg = this.getConfig();
    return !!(cfg && cfg.databaseURL && cfg.databaseURL.trim().length > 5);
  }

  // Clean Database URL
  getDbBaseUrl() {
    const cfg = this.getConfig();
    if (!cfg || !cfg.databaseURL) return null;
    let url = cfg.databaseURL.trim();
    if (url.endsWith('/')) url = url.slice(0, -1);
    return url;
  }

  // Test Cloud Connection
  async testConnection(testConfig = null) {
    const cfg = testConfig || this.getConfig();
    if (!cfg || !cfg.databaseURL) {
      return { success: false, message: 'URL Firebase Database belum diisi.' };
    }

    let url = cfg.databaseURL.trim();
    if (url.endsWith('/')) url = url.slice(0, -1);

    try {
      const res = await fetch(`${url}/ping.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timestamp: Date.now(), ping: 'ok', class: 'XI TKJ 1' })
      });

      if (res.ok) {
        return { success: true, message: 'Koneksi ke Firebase Realtime Database Berhasil! 🟢' };
      } else {
        return { success: false, message: `Gagal menghubungkan ke Firebase. Status: ${res.status} (${res.statusText})` };
      }
    } catch (err) {
      return { success: false, message: `Error koneksi: ${err.message}. Pastikan URL Database benar dan Rules Firebase mengizinkan read/write.` };
    }
  }

  // Push full or partial database to Cloud
  async pushData(path, data) {
    if (!this.isCloudConfigured()) {
      return { success: true, mode: 'local' };
    }

    const baseUrl = this.getDbBaseUrl();
    this.status = 'syncing';
    this.notify('status_change', { status: this.status });

    try {
      const url = `${baseUrl}/${path}.json`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (res.ok) {
        this.status = 'connected';
        this.lastSyncTime = new Date();
        this.notify('status_change', { status: this.status, lastSync: this.lastSyncTime });
        return { success: true };
      } else {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
    } catch (err) {
      console.warn('Cloud push failed, continuing in offline mode:', err.message);
      this.status = 'error';
      this.notify('status_change', { status: this.status, error: err.message });
      return { success: false, error: err.message };
    }
  }

  // Pull data from Cloud
  async pullData(path) {
    if (!this.isCloudConfigured()) {
      return null;
    }

    const baseUrl = this.getDbBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/${path}.json`);
      if (res.ok) {
        const data = await res.json();
        this.status = 'connected';
        this.lastSyncTime = new Date();
        this.notify('status_change', { status: this.status, lastSync: this.lastSyncTime });
        return data;
      }
    } catch (err) {
      console.warn('Cloud pull failed:', err.message);
      this.status = 'error';
      this.notify('status_change', { status: this.status, error: err.message });
    }
    return null;
  }

  // Start Background Sync polling for real-time updates
  startRealtimeSync(onRemoteUpdateCallback, intervalMs = 10000) {
    if (this.pollInterval) clearInterval(this.pollInterval);

    if (!this.isCloudConfigured()) {
      this.status = 'local';
      this.notify('status_change', { status: this.status });
      return;
    }

    this.status = 'connected';
    this.notify('status_change', { status: this.status });

    // Initial pull
    this.pullData('attendance').then(remoteAttendance => {
      if (remoteAttendance && onRemoteUpdateCallback) {
        onRemoteUpdateCallback(remoteAttendance);
      }
    });

    // Periodic pull
    this.pollInterval = setInterval(async () => {
      if (this.isCloudConfigured()) {
        const remoteData = await this.pullData('attendance');
        if (remoteData && onRemoteUpdateCallback) {
          onRemoteUpdateCallback(remoteData);
        }
      }
    }, intervalMs);
  }

  stopRealtimeSync() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

export const CloudSync = new CloudSyncEngine();
