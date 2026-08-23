/**
 * SiHadir XI TKJ 1 - Central Storage & Persistence Layer
 * Integrates LocalStorage and Firebase Cloud Sync with Smart Auto-Hadir logic
 */

import { INITIAL_STUDENTS, INITIAL_ADMINS, INITIAL_SETTINGS } from './data-initial.js';
import { CloudSync } from './cloud-sync.js';

const KEYS = {
  STUDENTS: 'sihadir_students',
  ADMINS: 'sihadir_admins',
  SETTINGS: 'sihadir_settings',
  ATTENDANCE: 'sihadir_attendance',
  SESSION: 'sihadir_session'
};

class StorageManager {
  constructor() {
    this.init();
  }

  init() {
    if (!localStorage.getItem(KEYS.STUDENTS)) {
      localStorage.setItem(KEYS.STUDENTS, JSON.stringify(INITIAL_STUDENTS));
    }
    if (!localStorage.getItem(KEYS.ADMINS)) {
      localStorage.setItem(KEYS.ADMINS, JSON.stringify(INITIAL_ADMINS));
    }
    if (!localStorage.getItem(KEYS.SETTINGS)) {
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    }
    if (!localStorage.getItem(KEYS.ATTENDANCE)) {
      localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify({}));
    }

    // Start cloud background listener
    CloudSync.startRealtimeSync((remoteAttendance) => {
      if (remoteAttendance && typeof remoteAttendance === 'object') {
        const local = this.getRawAttendance();
        const merged = { ...local, ...remoteAttendance };
        localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent('sihadir:attendance_updated'));
      }
    });
  }

  // --- Date Helpers ---
  getTodayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getCurrentTimeString() {
    const d = new Date();
    return d.toTimeString().substring(0, 5); // HH:mm
  }

  // --- Students Management ---
  getStudents() {
    try {
      const data = localStorage.getItem(KEYS.STUDENTS);
      return data ? JSON.parse(data) : INITIAL_STUDENTS;
    } catch (e) {
      console.error(e);
      return INITIAL_STUDENTS;
    }
  }

  saveStudents(students) {
    localStorage.setItem(KEYS.STUDENTS, JSON.stringify(students));
    CloudSync.pushData('students', students);
    window.dispatchEvent(new CustomEvent('sihadir:students_updated'));
  }

  getStudentById(id) {
    const students = this.getStudents();
    return students.find(s => String(s.id) === String(id) || String(s.no_absen) === String(id));
  }

  updateStudentPin(studentId, newPin) {
    const students = this.getStudents();
    const idx = students.findIndex(s => String(s.id) === String(studentId));
    if (idx !== -1) {
      students[idx].pin = String(newPin);
      this.saveStudents(students);
      return { success: true };
    }
    return { success: false, message: 'Siswa tidak ditemukan.' };
  }

  resetStudentPin(studentId) {
    return this.updateStudentPin(studentId, '123456');
  }

  updateStudent(studentId, updatedData) {
    const students = this.getStudents();
    const idx = students.findIndex(s => String(s.id) === String(studentId));
    if (idx !== -1) {
      students[idx] = { ...students[idx], ...updatedData };
      this.saveStudents(students);
      return { success: true, student: students[idx] };
    }
    return { success: false, message: 'Siswa tidak ditemukan.' };
  }

  addStudent(studentData) {
    const students = this.getStudents();
    const maxId = students.reduce((max, s) => Math.max(max, Number(s.id) || 0), 0);
    const maxNoAbsen = students.reduce((max, s) => Math.max(max, Number(s.no_absen) || 0), 0);
    
    const newStudent = {
      id: maxId + 1,
      no_absen: studentData.no_absen || (maxNoAbsen + 1),
      nama: studentData.nama.trim(),
      panggilan: studentData.panggilan || [studentData.nama.trim().split(' ')[0].toLowerCase()],
      pin: studentData.pin || '123456',
      gender: studentData.gender || 'L'
    };

    students.push(newStudent);
    // Sort by no_absen
    students.sort((a, b) => Number(a.no_absen) - Number(b.no_absen));
    this.saveStudents(students);
    return { success: true, student: newStudent };
  }

  deleteStudent(studentId) {
    let students = this.getStudents();
    students = students.filter(s => String(s.id) !== String(studentId));
    this.saveStudents(students);
    return { success: true };
  }

  // --- Admins Management ---
  getAdmins() {
    try {
      const data = localStorage.getItem(KEYS.ADMINS);
      return data ? JSON.parse(data) : INITIAL_ADMINS;
    } catch (e) {
      console.error(e);
      return INITIAL_ADMINS;
    }
  }

  saveAdmins(admins) {
    localStorage.setItem(KEYS.ADMINS, JSON.stringify(admins));
    CloudSync.pushData('admins', admins);
  }

  // --- Settings Management ---
  getSettings() {
    try {
      const data = localStorage.getItem(KEYS.SETTINGS);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed.announcement && parsed.announcement.includes('Selamat datang di Sistem Presensi Digital')) {
          parsed.announcement = INITIAL_SETTINGS.announcement;
          parsed.schoolName = INITIAL_SETTINGS.schoolName;
          localStorage.setItem(KEYS.SETTINGS, JSON.stringify(parsed));
        }
        return { ...INITIAL_SETTINGS, ...parsed, schoolName: INITIAL_SETTINGS.schoolName };
      }
      return INITIAL_SETTINGS;
    } catch (e) {
      console.error(e);
      return INITIAL_SETTINGS;
    }
  }

  saveSettings(newSettings) {
    const updated = { ...this.getSettings(), ...newSettings };
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(updated));
    CloudSync.pushData('settings', updated);
    window.dispatchEvent(new CustomEvent('sihadir:settings_updated'));
  }

  // --- Attendance System (Smart Auto-Hadir Engine) ---
  getRawAttendance() {
    try {
      const data = localStorage.getItem(KEYS.ATTENDANCE);
      return data ? JSON.parse(data) : {};
    } catch (e) {
      console.error(e);
      return {};
    }
  }

  saveRawAttendance(rawAttendance) {
    localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(rawAttendance));
    CloudSync.pushData('attendance', rawAttendance);
    window.dispatchEvent(new CustomEvent('sihadir:attendance_updated'));
  }

  /**
   * Get attendance for all students on a specific date.
   * Schedule: Monday - Friday (Senin s.d. Jumat).
   * Saturday (6) and Sunday (0) are weekends (Libur).
   * If a student doesn't have an explicit record on a weekday, they default to 'hadir' (Hadir Otomatis).
   */
  getAttendanceForDate(dateStr) {
    const students = this.getStudents();
    const raw = this.getRawAttendance();
    const dateRecords = raw[dateStr] || {};

    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday or Saturday

    return students.map(student => {
      const record = dateRecords[student.id];
      if (record) {
        return {
          studentId: student.id,
          no_absen: student.no_absen,
          nama: student.nama,
          gender: student.gender,
          status: record.status, // 'hadir' | 'sakit' | 'izin' | 'alpha'
          isAutoHadir: false,
          time: record.time || '-',
          reason: record.reason || '-',
          category: record.category || '-',
          fileAttachment: record.fileAttachment || null,
          updatedBy: record.updatedBy || 'Siswa/Wali',
          updatedAt: record.updatedAt || null
        };
      } else if (isWeekend) {
        // Saturday / Sunday: LIBUR AKHIR PEKAN
        return {
          studentId: student.id,
          no_absen: student.no_absen,
          nama: student.nama,
          gender: student.gender,
          status: 'libur',
          isAutoHadir: false,
          time: '-',
          reason: 'Libur Akhir Pekan (Sabtu/Minggu)',
          category: 'Libur',
          fileAttachment: null,
          updatedBy: 'Jadwal Sekolah (Senin-Jumat)',
          updatedAt: null
        };
      } else {
        // Monday to Friday: HADIR OTOMATIS
        return {
          studentId: student.id,
          no_absen: student.no_absen,
          nama: student.nama,
          gender: student.gender,
          status: 'hadir',
          isAutoHadir: true,
          time: '-',
          reason: '-',
          category: '-',
          fileAttachment: null,
          updatedBy: 'Sistem (Otomatis)',
          updatedAt: null
        };
      }
    });
  }

  /**
   * Set or update attendance record for a student on a specific date
   */
  setStudentAttendance(dateStr, studentId, { status, reason = '-', category = '-', fileAttachment = null, updatedBy = 'Siswa/Wali' }) {
    const raw = this.getRawAttendance();
    if (!raw[dateStr]) {
      raw[dateStr] = {};
    }

    const currentTime = this.getCurrentTimeString();
    raw[dateStr][studentId] = {
      status: status.toLowerCase(),
      reason: reason ? reason.trim() : '-',
      category: category || '-',
      fileAttachment: fileAttachment || null,
      time: currentTime,
      updatedBy: updatedBy,
      updatedAt: new Date().toISOString()
    };

    this.saveRawAttendance(raw);
    return { success: true, record: raw[dateStr][studentId] };
  }

  /**
   * Reset/delete student's explicit record (returning them to default state)
   */
  resetStudentAttendance(dateStr, studentId) {
    const raw = this.getRawAttendance();
    if (raw[dateStr] && raw[dateStr][studentId]) {
      delete raw[dateStr][studentId];
      if (Object.keys(raw[dateStr]).length === 0) {
        delete raw[dateStr];
      }
      this.saveRawAttendance(raw);
      return { success: true };
    }
    return { success: true };
  }

  /**
   * Mark all unrecorded students as Alpha on a specific date (Weekdays only)
   */
  markUnrecordedAsAlpha(dateStr, updatedBy = 'Admin') {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      return { success: false, message: 'Hari ini adalah akhir pekan (Sabtu/Minggu). Tidak dapat menandai Alpha pada hari libur.', count: 0 };
    }

    const students = this.getStudents();
    const raw = this.getRawAttendance();
    if (!raw[dateStr]) raw[dateStr] = {};

    let markedCount = 0;
    const time = this.getCurrentTimeString();

    students.forEach(student => {
      if (!raw[dateStr][student.id]) {
        raw[dateStr][student.id] = {
          status: 'alpha',
          reason: 'Tidak ada keterangan / tanpa kabar',
          category: 'Tanpa Keterangan',
          fileAttachment: null,
          time: time,
          updatedBy: updatedBy,
          updatedAt: new Date().toISOString()
        };
        markedCount++;
      }
    });

    this.saveRawAttendance(raw);
    return { success: true, count: markedCount };
  }

  /**
   * Reset all records for a date back to Hadir Otomatis
   */
  resetAllForDate(dateStr) {
    const raw = this.getRawAttendance();
    if (raw[dateStr]) {
      delete raw[dateStr];
      this.saveRawAttendance(raw);
    }
    return { success: true };
  }

  /**
   * Get single student's attendance history for a given month (YYYY-MM)
   */
  getStudentHistoryForMonth(studentId, yearMonthStr) {
    const [year, month] = yearMonthStr.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const raw = this.getRawAttendance();
    const history = [];

    const stats = { hadir: 0, sakit: 0, izin: 0, alpha: 0, totalDays: 0 };
    const today = this.getTodayString();

    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${yearMonthStr}-${dayStr}`;
      
      // Skip future dates
      if (dateStr > today) continue;

      const dayOfWeek = new Date(year, month - 1, day).getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Saturday or Sunday
      const record = raw[dateStr] ? raw[dateStr][studentId] : null;

      if (record) {
        stats.totalDays++;
        const st = record.status.toLowerCase();
        stats[st] = (stats[st] || 0) + 1;
        history.push({
          date: dateStr,
          day: day,
          dayName: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][dayOfWeek],
          status: record.status,
          isAutoHadir: false,
          time: record.time,
          reason: record.reason,
          fileAttachment: record.fileAttachment
        });
      } else if (!isWeekend) {
        // Hadir Otomatis on normal school days (Senin - Jumat)
        stats.totalDays++;
        stats.hadir++;
        history.push({
          date: dateStr,
          day: day,
          dayName: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][dayOfWeek],
          status: 'hadir',
          isAutoHadir: true,
          time: '-',
          reason: '-'
        });
      }
    }

    const attendancePercentage = stats.totalDays > 0 
      ? Math.round((stats.hadir / stats.totalDays) * 100) 
      : 100;

    return {
      history: history.reverse(), // most recent first
      stats: { ...stats, percentage: attendancePercentage }
    };
  }

  /**
   * Get Daily Summary Statistics
   */
  getDailyStats(dateStr) {
    const list = this.getAttendanceForDate(dateStr);
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const total = list.length;
    let hadir = 0, sakit = 0, izin = 0, alpha = 0, libur = 0;

    list.forEach(item => {
      if (item.status === 'hadir') hadir++;
      else if (item.status === 'sakit') sakit++;
      else if (item.status === 'izin') izin++;
      else if (item.status === 'alpha') alpha++;
      else if (item.status === 'libur') libur++;
    });

    const activeTotal = total - libur;
    const percentage = activeTotal > 0 ? Math.round((hadir / activeTotal) * 100) : (isWeekend ? 100 : 100);

    return { total, hadir, sakit, izin, alpha, libur, isWeekend, percentage };
  }

  /**
   * Get Monthly Rekap Matrix for all 34 students
   */
  getMonthlyRekap(yearMonthStr) {
    const [year, month] = yearMonthStr.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const students = this.getStudents();
    const raw = this.getRawAttendance();
    const today = this.getTodayString();

    // Generate list of active school days in this month
    const schoolDays = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${yearMonthStr}-${dayStr}`;
      const dayOfWeek = new Date(year, month - 1, day).getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Saturday & Sunday Libur

      schoolDays.push({
        day,
        dateStr,
        dayOfWeek,
        dayName: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][dayOfWeek],
        isWeekend: isWeekend,
        isFuture: dateStr > today
      });
    }

    const matrix = students.map(student => {
      const dailyStatus = {};
      let totalH = 0, totalS = 0, totalI = 0, totalA = 0;
      let countedDays = 0;

      schoolDays.forEach(sd => {
        const record = raw[sd.dateStr] ? raw[sd.dateStr][student.id] : null;

        if (record) {
          countedDays++;
          const st = record.status.toLowerCase();
          if (st === 'hadir') { totalH++; dailyStatus[sd.day] = { status: 'hadir', label: 'H', reason: record.reason }; }
          else if (st === 'sakit') { totalS++; dailyStatus[sd.day] = { status: 'sakit', label: 'S', reason: record.reason }; }
          else if (st === 'izin') { totalI++; dailyStatus[sd.day] = { status: 'izin', label: 'I', reason: record.reason }; }
          else if (st === 'alpha') { totalA++; dailyStatus[sd.day] = { status: 'alpha', label: 'A', reason: record.reason }; }
        } else if (sd.isWeekend) {
          dailyStatus[sd.day] = { status: 'libur', label: 'L' };
        } else if (sd.isFuture) {
          dailyStatus[sd.day] = { status: 'future', label: '-' };
        } else {
          countedDays++;
          totalH++;
          dailyStatus[sd.day] = { status: 'hadir', label: 'H', reason: '-' };
        }
      });

      const percentage = countedDays > 0 ? Math.round((totalH / countedDays) * 100) : 100;

      return {
        studentId: student.id,
        no_absen: student.no_absen,
        nama: student.nama,
        gender: student.gender,
        dailyStatus,
        summary: { H: totalH, S: totalS, I: totalI, A: totalA, totalDays: countedDays, percentage }
      };
    });

    return {
      yearMonthStr,
      schoolDays,
      matrix
    };
  }

  /**
   * Get Weekly Rekap Matrix (e.g. Mon-Fri or specific date range)
   */
  getWeeklyRekap(startDateStr, endDateStr) {
    const students = this.getStudents();
    const raw = this.getRawAttendance();
    const today = this.getTodayString();

    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    const days = [];

    let cur = new Date(start);
    while (cur <= end) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;
      const dayOfWeek = cur.getDay();

      days.push({
        dateStr,
        dayName: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][dayOfWeek],
        shortDay: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][dayOfWeek],
        isWeekend: dayOfWeek === 0,
        isFuture: dateStr > today
      });
      cur.setDate(cur.getDate() + 1);
    }

    const matrix = students.map(student => {
      const dailyStatus = {};
      let totalH = 0, totalS = 0, totalI = 0, totalA = 0;
      let countedDays = 0;

      days.forEach(dayInfo => {
        const record = raw[dayInfo.dateStr] ? raw[dayInfo.dateStr][student.id] : null;

        if (record) {
          countedDays++;
          const st = record.status.toLowerCase();
          if (st === 'hadir') { totalH++; dailyStatus[dayInfo.dateStr] = { status: 'hadir', label: 'H', reason: record.reason }; }
          else if (st === 'sakit') { totalS++; dailyStatus[dayInfo.dateStr] = { status: 'sakit', label: 'S', reason: record.reason }; }
          else if (st === 'izin') { totalI++; dailyStatus[dayInfo.dateStr] = { status: 'izin', label: 'I', reason: record.reason }; }
          else if (st === 'alpha') { totalA++; dailyStatus[dayInfo.dateStr] = { status: 'alpha', label: 'A', reason: record.reason }; }
        } else if (dayInfo.isWeekend) {
          dailyStatus[dayInfo.dateStr] = { status: 'libur', label: 'L' };
        } else if (dayInfo.isFuture) {
          dailyStatus[dayInfo.dateStr] = { status: 'future', label: '-' };
        } else {
          countedDays++;
          totalH++;
          dailyStatus[dayInfo.dateStr] = { status: 'hadir', label: 'H', reason: '-' };
        }
      });

      const percentage = countedDays > 0 ? Math.round((totalH / countedDays) * 100) : 100;

      return {
        studentId: student.id,
        no_absen: student.no_absen,
        nama: student.nama,
        gender: student.gender,
        dailyStatus,
        summary: { H: totalH, S: totalS, I: totalI, A: totalA, totalDays: countedDays, percentage }
      };
    });

    return {
      startDateStr,
      endDateStr,
      days,
      matrix
    };
  }

  // --- Session Management ---
  getCurrentSession() {
    try {
      const data = localStorage.getItem(KEYS.SESSION);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  }

  setSession(sessionData) {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(sessionData));
  }

  clearSession() {
    localStorage.removeItem(KEYS.SESSION);
  }

  // --- Backup & Restore Database ---
  exportFullDatabase() {
    return JSON.stringify({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      students: this.getStudents(),
      admins: this.getAdmins(),
      settings: this.getSettings(),
      attendance: this.getRawAttendance()
    }, null, 2);
  }

  importFullDatabase(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.students && Array.isArray(data.students)) {
        localStorage.setItem(KEYS.STUDENTS, JSON.stringify(data.students));
      }
      if (data.admins && Array.isArray(data.admins)) {
        localStorage.setItem(KEYS.ADMINS, JSON.stringify(data.admins));
      }
      if (data.settings) {
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify(data.settings));
      }
      if (data.attendance) {
        localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(data.attendance));
      }
      CloudSync.pushData('attendance', data.attendance || {});
      return { success: true };
    } catch (err) {
      return { success: false, message: 'Format JSON database tidak valid: ' + err.message };
    }
  }

  resetToDefaultData() {
    localStorage.setItem(KEYS.STUDENTS, JSON.stringify(INITIAL_STUDENTS));
    localStorage.setItem(KEYS.ADMINS, JSON.stringify(INITIAL_ADMINS));
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify({}));
    CloudSync.pushData('attendance', {});
    return { success: true };
  }
}

export const Storage = new StorageManager();
