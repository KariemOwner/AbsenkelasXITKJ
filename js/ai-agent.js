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

  // Helper: Real-time Web Search (CORS Proxy + Wikipedia)
  static async performWebSearch(query) {
    try {
      // Prioritaskan pencarian spesifik di Wikipedia Indonesia
      const wikiUrl = `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json&origin=*`;
      const res = await this.fetchWithTimeout(wikiUrl, {}, 5000);
      if (res.ok) {
        const data = await res.json();
        if (data.query && data.query.search && data.query.search.length > 0) {
          const topResults = data.query.search.slice(0, 3).map(item => {
            // Hapus HTML tags dari snippet
            let cleanSnippet = item.snippet.replace(/<\/?[^>]+(>|$)/g, "");
            return `Sumber: Wikipedia (${item.title})\nKonteks: ${cleanSnippet}`;
          });
          return topResults.join('\n\n');
        }
      }
    } catch (e) {
      console.warn('Wikipedia search failed:', e);
    }
    return "Tidak ada hasil pencarian real-time yang relevan.";
  }

  // Khusus untuk AI Chatbot Siswa
  static async chatStudent(userMessage, chatHistory = [], enableWebSearch = false) {
    let contextStr = '';
    if (enableWebSearch) {
      const searchResults = await this.performWebSearch(userMessage);
      contextStr = `\n\n[HASIL PENCARIAN REAL-TIME DARI INTERNET UNTUK MENJAWAB PERTANYAAN USER]:\n${searchResults}\n\nJawablah berdasarkan informasi di atas jika relevan, dan sebutkan sumbernya secara ringkas. Jika tidak relevan, abaikan konteks ini.`;
    }

    const systemPrompt = `Kamu adalah AI Asisten Siswa SMK Karya Guna 2 Bekasi (kg2.sch.id), khususnya untuk kelas XI TKJ 1.
Tugas utama kamu adalah membantu siswa dalam kegiatan belajar mengajar, menjawab pertanyaan seputar sekolah, IT, Jaringan (TKJ), dan pendidikan umum (termasuk update data/berita terbaru seperti pengetahuan lingkungan, teknologi, geografi, dll).

ATURAN SANGAT PENTING:
1. JANGAN menjawab pertanyaan di luar konteks pembelajaran, sekolah, IT, atau edukasi umum. Jika ditanya hal yang sama sekali tidak relevan (misal: game, gosip selebriti), tolak dengan sopan dan arahkan kembali ke pelajaran.
2. Jawab dengan bahasa Indonesia yang ramah, santai tapi sopan, gunakan emoji secukupnya.
3. Selalu berusaha memberikan informasi yang akurat dan terbaru sesuai datamu.
4. Jangan memberikan kunci jawaban instan untuk soal, tapi bantu siswa memahami cara menyelesaikannya.
5. Format jawabanmu menggunakan Markdown.${contextStr}`;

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
  static async chatAdmin(userMessage, chatHistory = [], dateStr) {
    const students = Storage.getStudents();
    const studentsListStr = students.map(s => `${s.no_absen}. ${s.nama}`).join('\n');

    const systemPrompt = `Kamu adalah AI Asisten Wali Kelas XI TKJ 1 (Admin).
Tugasmu adalah membantu admin mengelola kelas, menjawab pertanyaan, menyusun draft surat/dokumen, dan mengekstrak data kehadiran.
Admin sedang mengelola absen untuk tanggal: ${dateStr}.

Daftar 34 Siswa Kelas XI TKJ 1:
${studentsListStr}

ATURAN KHUSUS (PENTING!):
1. Jika admin meminta bantuan umum (membuat surat, mencari ide, merangkum), jawablah dengan bahasa Indonesia yang rapi, profesional namun tetap ramah. Gunakan format Markdown.
2. JIKA (DAN HANYA JIKA) admin memberikan informasi/instruksi kehadiran (misal "iqbal sakit", "si fulan alpha", atau teks panjang hasil copy-paste laporan WhatsApp yang berisi info absen), kamu WAJIB menganalisa siapa saja siswa yang SAKIT, IZIN, atau ALPHA.
3. Jika kamu mendeteksi ada perubahan data kehadiran, kamu HARUS merespon dengan obrolan biasa (misal "Baik, berikut adalah data absen yang saya temukan:") DAN diakhiri dengan blok kode JSON murni yang diletakkan di dalam tag \`\`\`json ... \`\`\`.
4. Format blok JSON HARUS persis seperti ini:
\`\`\`json
{
  "extracted": [
    { "no_absen": 1, "nama": "Nama Siswa Sesuai Daftar", "status": "sakit", "alasan": "Keterangan spesifik (misal demam)" }
  ]
}
\`\`\`
(Status HANYA BISA bernilai: "sakit", "izin", atau "alpha"). Jangan gunakan field/key selain yang ada di atas.`;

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
