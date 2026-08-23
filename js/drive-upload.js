/**
 * SiHadir - Google Drive Uploader
 * Mengirim file base64 ke Google Apps Script (GAS) untuk disimpan di Google Drive
 */

// Ganti URL ini dengan URL Web App dari Google Apps Script Anda nanti
window.GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbx5Qp0WVpdjRecm-erpZpCSFMk7l3_GiZXcy4cYJU73e_mIPDl1SMjkOAY1lqj0ptYDTA/exec"; 
// Folder ID utama tempat menyimpan semua folder siswa
window.GAS_PARENT_FOLDER_ID = "1MlhOi_eEb8uCf8J1O1u5tXzxizBIRXBj";

class DriveUploader {
  /**
   * Mengupload file ke Google Drive
   * @param {File} file Object file dari input file
   * @param {string} studentName Nama lengkap siswa
   * @param {string} date Tanggal dengan format YYYY-MM-DD
   * @param {function} onProgress Callback opsional untuk progress
   * @returns {Promise<string>} Mengembalikan URL file Google Drive
   */
  static async upload(file, studentName, date, onProgress) {
    if (!window.GAS_WEB_APP_URL || window.GAS_WEB_APP_URL.trim() === "") {
      throw new Error("URL Google Apps Script belum disetting. Harap berikan URL Web App ke sistem.");
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        const base64Data = e.target.result;
        
        try {
          const payload = {
            data: base64Data,
            mimeType: file.type,
            fileName: file.name,
            studentName: studentName,
            date: date,
            parentFolderId: window.GAS_PARENT_FOLDER_ID
          };

          const response = await fetch(window.GAS_WEB_APP_URL, {
            method: 'POST',
            mode: 'cors', // Penting untuk request lintas origin ke script.google.com
            headers: {
              'Content-Type': 'text/plain;charset=utf-8', // GAS Web App doPost bekerja paling baik dengan text/plain
            },
            body: JSON.stringify(payload)
          });

          const result = await response.json();
          
          if (result.success) {
            resolve(result.webViewLink || result.fileUrl);
          } else {
            reject(new Error(result.error || "Gagal mengupload ke Google Drive."));
          }
        } catch (error) {
          console.error("Drive Upload Error:", error);
          reject(new Error("Terjadi kesalahan jaringan saat mengupload file ke Drive. Pastikan koneksi stabil."));
        }
      };

      reader.onerror = () => {
        reject(new Error("Gagal membaca file secara lokal sebelum upload."));
      };

      reader.readAsDataURL(file);
    });
  }
}

window.DriveUploader = DriveUploader;
