/**
 * SiHadir XI TKJ 1 - Authentication & Smart Student Search
 * Handles fuzzy name matching, nick names, Muhammad variations, PIN verification, and Admin roles
 */

import { Storage } from './storage.js';

class AuthManager {
  constructor() {
    this.currentSession = Storage.getCurrentSession();
  }

  // Normalize string for fuzzy search
  normalize(str) {
    if (!str) return '';
    return str
      .toLowerCase()
      .trim()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
      .replace(/\s+/g, ' ');
  }

  /**
   * Search students by query (absen number, full name, nickname, or word fragments)
   */
  searchStudents(query) {
    const students = Storage.getStudents();
    if (!query || !query.trim()) return [];

    const rawQuery = query.trim();
    const normQuery = this.normalize(rawQuery);

    // 1. Direct match by nomor absen
    const num = parseInt(rawQuery, 10);
    if (!isNaN(num) && num > 0 && num <= 100 && /^\d+$/.test(rawQuery)) {
      const matchByNo = students.filter(s => Number(s.no_absen) === num);
      if (matchByNo.length > 0) return matchByNo;
    }

    // 2. Score-based fuzzy matching
    const queryTokens = normQuery.split(' ').filter(Boolean);

    // Normalize common variations like "muhamad" -> "muhammad", "moch" -> "mohammad", "m" -> "muhammad"
    const expandedQueryTokens = queryTokens.map(t => {
      if (t === 'muhamad' || t === 'muh' || t === 'md' || t === 'm') return 'muhammad';
      if (t === 'moch' || t === 'mohd' || t === 'mohamad') return 'mohammad';
      return t;
    });

    const results = [];

    students.forEach(student => {
      const normName = this.normalize(student.nama);
      const nameTokens = normName.split(' ');
      const normPanggilan = (student.panggilan || []).map(p => this.normalize(p));
      let score = 0;

      // Exact full name match
      if (normName === normQuery) {
        score += 100;
      }
      // Name starts with query
      else if (normName.startsWith(normQuery)) {
        score += 50;
      }
      // Name includes full query string
      else if (normName.includes(normQuery)) {
        score += 30;
      }

      // Check token intersections
      let matchedTokens = 0;
      expandedQueryTokens.forEach(qToken => {
        // Check if token matches student name parts
        const matchedInName = nameTokens.some(nToken => {
          if (nToken === qToken) return true;
          // Handle 'm' vs 'muhammad'
          if ((nToken === 'm' || nToken === 'muhammad' || nToken === 'mohammad') && (qToken === 'muhammad' || qToken === 'm' || qToken === 'mohammad')) return true;
          if (nToken.startsWith(qToken) && qToken.length >= 2) return true;
          return false;
        });

        // Check if token matches nicknames
        const matchedInPanggilan = normPanggilan.some(p => p.includes(qToken) || qToken.includes(p));

        if (matchedInName || matchedInPanggilan) {
          matchedTokens++;
          score += 15;
        }
      });

      if (matchedTokens === expandedQueryTokens.length && expandedQueryTokens.length > 0) {
        score += 25; // matched all typed keywords
      }

      if (score > 0) {
        results.push({ student, score });
      }
    });

    // Sort by score descending, then by no_absen
    results.sort((a, b) => b.score - a.score || Number(a.student.no_absen) - Number(b.student.no_absen));

    return results.map(r => r.student);
  }

  /**
   * Student / Parent Login
   * @param {string|number} identifier - Student ID, No Absen, or Student Name
   * @param {string} pin - Student PIN (default: '123456')
   */
  loginStudent(identifier, pin) {
    if (!identifier) {
      return { success: false, message: 'Harap pilih atau masukkan nama / nomor absen siswa!' };
    }

    const students = Storage.getStudents();
    let targetStudent = null;

    // Check if identifier is student object or student ID
    if (typeof identifier === 'object' && identifier.id) {
      targetStudent = students.find(s => String(s.id) === String(identifier.id));
    } else {
      // Direct ID / Absen match
      targetStudent = students.find(s => String(s.id) === String(identifier) || String(s.no_absen) === String(identifier));
      
      // If not found, try search
      if (!targetStudent) {
        const matches = this.searchStudents(String(identifier));
        if (matches.length === 1) {
          targetStudent = matches[0];
        } else if (matches.length > 1) {
          return {
            success: false,
            ambiguous: true,
            candidates: matches,
            message: `Ditemukan ${matches.length} siswa yang mirip. Silakan pilih salah satu dari daftar di bawah!`
          };
        }
      }
    }

    if (!targetStudent) {
      return { success: false, message: 'Data siswa tidak ditemukan. Periksa kembali nama atau nomor absen!' };
    }

    // Verify PIN
    const studentPin = String(targetStudent.pin || '123456').trim();
    const inputPin = String(pin || '').trim();

    if (studentPin !== inputPin) {
      return {
        success: false,
        message: 'PIN / Password salah! (Default awal: 123456 atau hubungi Wali Kelas jika lupa).'
      };
    }

    // Create session
    const session = {
      type: 'student',
      studentId: targetStudent.id,
      no_absen: targetStudent.no_absen,
      nama: targetStudent.nama,
      gender: targetStudent.gender,
      loginAt: new Date().toISOString()
    };

    Storage.setSession(session);
    this.currentSession = session;

    return { success: true, session, student: targetStudent };
  }

  /**
   * Admin / Sekretaris Login
   */
  loginAdmin(username, password) {
    if (!username || !password) {
      return { success: false, message: 'Username dan password wajib diisi!' };
    }

    const admins = Storage.getAdmins();
    const admin = admins.find(
      a => a.username.toLowerCase() === username.trim().toLowerCase() && a.password === password.trim()
    );

    if (!admin) {
      return { success: false, message: 'Username atau Password Admin/Sekretaris salah!' };
    }

    const session = {
      type: 'admin',
      role: admin.role, // 'admin' | 'sekretaris'
      nama: admin.nama,
      username: admin.username,
      loginAt: new Date().toISOString()
    };

    Storage.setSession(session);
    this.currentSession = session;

    return { success: true, session, admin };
  }

  /**
   * Logout
   */
  logout() {
    Storage.clearSession();
    this.currentSession = null;
    return { success: true };
  }

  /**
   * Get Current Active Session
   */
  getSession() {
    return Storage.getCurrentSession();
  }

  isLoggedIn() {
    return !!this.getSession();
  }

  isAdmin() {
    const s = this.getSession();
    return s && s.type === 'admin';
  }

  isStudent() {
    const s = this.getSession();
    return s && s.type === 'student';
  }
}

export const Auth = new AuthManager();
