/**
 * SiHadir XI TKJ 1 - Automated Test Suite
 */

import { INITIAL_STUDENTS, INITIAL_ADMINS, INITIAL_SETTINGS } from './js/data-initial.js';

// Mock localStorage for Node environment
class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

globalThis.localStorage = new MockLocalStorage();
globalThis.window = {
  dispatchEvent: () => {}
};
globalThis.CustomEvent = class {};

async function runTests() {
  console.log('🧪 Running Updated Test Suite for SiHadir XI TKJ 1...\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      failed++;
    }
  }

  const { Storage } = await import('./js/storage.js');
  const { Auth } = await import('./js/auth.js');

  // Test 1: Students count
  const students = Storage.getStudents();
  assert(students.length === 34, `Initial students count should be 34 (got ${students.length})`);
  assert(students[0].nama === "Afgiansyah Nanda Hilman", `Student 1 should be Afgiansyah Nanda Hilman`);
  assert(students[33].nama === "Zahwa Aina Putri", `Student 34 should be Zahwa Aina Putri`);

  // Test 2: Fuzzy Search
  const searchMuh = Auth.searchStudents('muhammad');
  assert(searchMuh.length >= 5, `Search "muhammad" should find at least 5 students (got ${searchMuh.length})`);

  const searchAndika = Auth.searchStudents('andika');
  assert(searchAndika.length >= 1 && searchAndika[0].nama.includes('Andika'), `Search "andika" should find Muhammad Andika Winata`);

  // Test 3: Schedule Logic (Senin-Jumat vs Sabtu-Minggu)
  // 2026-08-23 is Sunday (Day 0) -> Should be Libur
  const sundayAttendance = Storage.getAttendanceForDate('2026-08-23');
  const allSundayLibur = sundayAttendance.every(s => s.status === 'libur');
  assert(allSundayLibur, `Sunday (2026-08-23) should be marked as Libur (got ${sundayAttendance[0].status})`);

  // 2026-08-22 is Saturday (Day 6) -> Should be Libur
  const saturdayAttendance = Storage.getAttendanceForDate('2026-08-22');
  const allSaturdayLibur = saturdayAttendance.every(s => s.status === 'libur');
  assert(allSaturdayLibur, `Saturday (2026-08-22) should be marked as Libur (got ${saturdayAttendance[0].status})`);

  // 2026-08-24 is Monday (Day 1) -> Should be Hadir Otomatis
  const mondayAttendance = Storage.getAttendanceForDate('2026-08-24');
  const allMondayHadir = mondayAttendance.every(s => s.status === 'hadir' && s.isAutoHadir === true);
  assert(allMondayHadir, `Monday (2026-08-24) should be Hadir Otomatis for all 34 students`);

  // Test 4: Submit Sakit & Izin on Monday
  Storage.setStudentAttendance('2026-08-24', 16, {
    status: 'sakit',
    reason: 'Demam tinggi dan flu',
    category: 'Sakit'
  });

  Storage.setStudentAttendance('2026-08-24', 3, {
    status: 'izin',
    reason: 'Lomba Jaringan TKJ SMK',
    category: 'Lomba / Event'
  });

  const updatedMonday = Storage.getAttendanceForDate('2026-08-24');
  const s16 = updatedMonday.find(s => s.no_absen === 16);
  const s3 = updatedMonday.find(s => s.no_absen === 3);

  assert(s16.status === 'sakit' && s16.reason === 'Demam tinggi dan flu', `Student #16 status on Monday should be Sakit`);
  assert(s3.status === 'izin' && s3.reason.includes('Lomba'), `Student #3 status on Monday should be Izin`);

  // Test 5: Monthly Matrix Rekap (Weekends are Libur)
  const monthlyRekap = Storage.getMonthlyRekap('2026-08');
  assert(monthlyRekap.matrix.length === 34, `Monthly rekap should include all 34 students`);
  const m16 = monthlyRekap.matrix.find(m => m.no_absen === 16);
  assert(m16.summary.S >= 1, `Monthly rekap for student #16 should record at least 1 Sakit`);

  // Test 6: Weekend Alpha restriction
  const sundayAlphaRes = Storage.markUnrecordedAsAlpha('2026-08-23', 'Admin');
  assert(sundayAlphaRes.success === false, `Marking Alpha on Sunday should be rejected`);

  // Test 7: Weekday Alpha marking
  const mondayAlphaRes = Storage.markUnrecordedAsAlpha('2026-08-24', 'Admin');
  assert(mondayAlphaRes.success === true && mondayAlphaRes.count === 32, `Marking Alpha on Monday should mark the remaining 32 students as Alpha`);

  console.log(`\n========================================`);
  console.log(`📊 Test Summary: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
