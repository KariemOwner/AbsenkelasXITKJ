/**
 * SiHadir XI TKJ 1 - AI Agent Module
 * Handles AI requests using Groq (Primary) and OpenRouter (Fallback).
 */

import { Storage } from './storage.js';

export class AIAgent {
  static getApiKeys() {
    const settings = Storage.getSettings();
    return {
      groq: settings.groqApiKey || '',
      openRouter: settings.openRouterApiKey || ''
    };
  }

  static async fetchWithTimeout(resource, options, timeout = 15000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(resource, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      throw error;
    }
  }

  static async fetchGroq(messages, model = 'llama-3.1-8b-instant', isJsonMode = false) {
    const keys = this.getApiKeys();
    if (!keys.groq) throw new Error('Groq API Key belum diatur di Pengaturan.');

    const body = {
      model: model,
      messages: messages,
      temperature: 0.2
    };

    if (isJsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${keys.groq}`
      },
      body: JSON.stringify(body)
    };

    const res = await this.fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', options, 15000);

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || 'Gagal menghubungi Groq API');
    }

    const data = await res.json();
    return data.choices[0].message.content;
  }

  static async fetchOpenRouter(messages, model = 'google/gemini-2.0-flash-exp:free', isJsonMode = false) {
    const keys = this.getApiKeys();
    if (!keys.openRouter) throw new Error('OpenRouter API Key belum diatur di Pengaturan.');

    const body = {
      model: model,
      messages: messages,
      temperature: 0.2
    };

    if (isJsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${keys.openRouter}`,
        'HTTP-Referer': window.location.href,
        'X-Title': 'SiHadir XI TKJ 1'
      },
      body: JSON.stringify(body)
    };

    const res = await this.fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', options, 15000);

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || 'Gagal menghubungi OpenRouter API');
    }

    const data = await res.json();
    return data.choices[0].message.content;
  }

  static async fetchGroqWithFallback(messages, isJsonMode = false) {
    const modelsToTry = [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'gemma2-9b-it',
      'mixtral-8x7b-32768'
    ];
    let lastError = null;
    for (const m of modelsToTry) {
      try {
        return await this.fetchGroq(messages, m, isJsonMode);
      } catch (e) {
        lastError = e;
        console.warn(`Groq model ${m} failed, trying next...`, e);
      }
    }
    throw lastError;
  }

  static async fetchOpenRouterWithFallback(messages, isJsonMode = false) {
    const modelsToTry = [
      'google/gemini-2.0-flash-exp:free',
      'google/gemini-1.5-pro-exp:free',
      'meta-llama/llama-3.1-8b-instruct:free',
      'openrouter/free'
    ];
    let lastError = null;
    for (const m of modelsToTry) {
      try {
        return await this.fetchOpenRouter(messages, m, isJsonMode);
      } catch (e) {
        lastError = e;
        console.warn(`OpenRouter model ${m} failed, trying next...`, e);
      }
    }
    throw lastError;
  }

  static async callAI(messages, isJsonMode = false) {
    try {
      return await this.fetchGroqWithFallback(messages, isJsonMode);
    } catch (e) {
      console.warn('All Groq models failed, fallback to OpenRouter...', e);
      try {
        return await this.fetchOpenRouterWithFallback(messages, isJsonMode);
      } catch (e2) {
        throw new Error(`AI Request Gagal. Groq: ${e.message} | OpenRouter: ${e2.message}`);
      }
    }
  }

  // Khusus untuk AI Chatbot Siswa
  static async chatStudent(userMessage, chatHistory = []) {
    const systemPrompt = `Kamu adalah AI Asisten Siswa SMK Karya Guna 2 Bekasi (kg2.sch.id), khususnya untuk kelas XI TKJ 1.
Tugas utama kamu adalah membantu siswa dalam kegiatan belajar mengajar, menjawab pertanyaan seputar sekolah, IT, Jaringan (TKJ), dan pendidikan umum (termasuk update data/berita terbaru seperti pengetahuan lingkungan, teknologi, geografi, dll).

ATURAN SANGAT PENTING:
1. JANGAN menjawab pertanyaan di luar konteks pembelajaran, sekolah, IT, atau edukasi umum. Jika ditanya hal yang sama sekali tidak relevan (misal: game, gosip selebriti), tolak dengan sopan dan arahkan kembali ke pelajaran.
2. Jawab dengan bahasa Indonesia yang ramah, santai tapi sopan, gunakan emoji secukupnya.
3. Selalu berusaha memberikan informasi yang akurat dan terbaru sesuai datamu.
4. Jangan memberikan kunci jawaban instan untuk soal, tapi bantu siswa memahami cara menyelesaikannya.
5. Format jawabanmu menggunakan Markdown.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...chatHistory,
      { role: 'user', content: userMessage }
    ];

    try {
      const keys = this.getApiKeys();
      if (keys.openRouter) {
        try {
          return await this.fetchOpenRouterWithFallback(messages, false);
        } catch (err) {
          return await this.fetchGroqWithFallback(messages, false);
        }
      } else {
        return await this.fetchGroqWithFallback(messages, false);
      }
    } catch (error) {
      throw error;
    }
  }

  // Khusus untuk AI Agent Helper (Admin)
  static async extractAttendanceFromText(rawText, dateStr) {
    const students = Storage.getStudents();
    const studentsListStr = students.map(s => `${s.no_absen}. ${s.nama}`).join('\n');

    const prompt = `Berikut adalah data raw/kasar laporan kehadiran kelas XI TKJ 1 untuk tanggal ${dateStr}.
Tugasmu adalah mengekstrak siapa saja siswa yang SAKIT, IZIN, atau ALPHA dari teks tersebut.

Daftar 34 Siswa Kelas XI TKJ 1:
${studentsListStr}

Data Laporan Kasar:
"""
${rawText}
"""

Instruksi:
Cocokkan nama di laporan kasar dengan daftar siswa di atas. 
Kembalikan hasilnya HANYA dalam format JSON object dengan struktur berikut, tanpa teks penjelasan apapun sebelum/sesudahnya.
{
  "extracted": [
    { "no_absen": (integer), "nama": "(string, nama dari daftar resmi)", "status": "(string: 'sakit', 'izin', atau 'alpha')", "alasan": "(string, keterangan spesifik jika ada, misal 'Sakit demam', atau 'Acara keluarga', atau '-' jika tidak ada)" }
  ]
}`;

    const messages = [
      { role: 'system', content: 'Kamu adalah AI data extractor yang ahli dan presisi. Kamu hanya merespon dengan format JSON murni.' },
      { role: 'user', content: prompt }
    ];

    try {
      const response = await this.callAI(messages, true);
      const parsed = JSON.parse(response);
      return parsed.extracted || [];
    } catch (error) {
      console.error('Error parsing AI response:', error);
      throw new Error('Gagal memproses data dari AI. Pastikan format teks laporan dapat dibaca.');
    }
  }

  // Utility membaca text dari PDF File
  static async extractTextFromPDF(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedarray = new Uint8Array(e.target.result);
          const pdf = await pdfjsLib.getDocument(typedarray).promise;
          let fullText = '';
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\\n';
          }
          resolve(fullText);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  }

  // Utility membaca text dari Excel File
  static async extractTextFromExcel(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          let fullText = '';
          workbook.SheetNames.forEach(sheetName => {
            const sheet = workbook.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            fullText += `Sheet: ${sheetName}\\n${csv}\\n\\n`;
          });
          resolve(fullText);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  }
}

window.AIAgent = AIAgent;
