import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const DEFAULT_AI_MODEL = 'gemini-4-hydrogen';

// Shared Gemini AI client (server-side only)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not set in environment variables.');
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

// 1. API: Parse receipt image using Gemini Interactions API
app.post('/api/ai/parse-receipt', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 wajib disertakan.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY tidak tersedia).',
      });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const todayIso = new Date().toISOString().split('T')[0];

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_MODEL,
      store: false,
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Kamu adalah asisten OCR & Analisis Struk Keuangan Indonesia yang sangat teliti.
Analisis gambar struk/nota/bukti pembayaran/faktur ini dan ekstrak data selengkap dan seakurat mungkin dalam format JSON terstruktur.

Kategori yang disarankan dapat berupa salah satu dari:
- "Makanan & Minuman"
- "Belanja & Groceries"
- "Transportasi"
- "Tagihan & Utilitas"
- "Kesehatan & Farmasi"
- "Hiburan & Rekreasi"
- "Kebutuhan Rumah"
- "Pendidikan & Kerja"
- "Lainnya"

Jika ada item/barang belanjaan tertera, ekstrak setiap baris nama barang, kuantitas (quantity), harga satuan (price dalam Rupiah integer), total per item, dan perkiraan kategori item tersebut.
Jika harga tidak ada desimal, gunakan integer.
Jika tanggal struk tidak tertera jelas, gunakan tanggal hari ini (${todayIso}).`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            merchant: { type: 'string', description: 'Nama toko/merchant/kasir/restoran' },
            date: { type: 'string', description: 'Tanggal transaksi format YYYY-MM-DD' },
            time: { type: 'string', description: 'Waktu transaksi format HH:mm' },
            receiptNumber: { type: 'string', description: 'Nomor nota/struk/referensi jika ada' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string', description: 'Nama produk/item' },
                  quantity: { type: 'number', description: 'Jumlah kuantitas' },
                  price: { type: 'number', description: 'Harga satuan dalam Rupiah' },
                  total: { type: 'number', description: 'Total harga item dalam Rupiah' },
                  category: { type: 'string', description: 'Kategori item' },
                },
                required: ['name', 'quantity', 'price', 'total'],
              },
            },
            subtotal: { type: 'number', description: 'Subtotal sebelum diskon dan pajak' },
            tax: { type: 'number', description: 'PPN / Pajak (0 jika tidak ada)' },
            serviceCharge: { type: 'number', description: 'Biaya layanan / Service charge (0 jika tidak ada)' },
            discount: { type: 'number', description: 'Potongan harga / diskon (0 jika tidak ada)' },
            total: { type: 'number', description: 'Total akhir yang dibayarkan dalam Rupiah' },
            paymentMethod: { type: 'string', description: 'Metode pembayaran (Tunai, QRIS, Debit BCA, dll.)' },
            suggestedCategory: { type: 'string', description: 'Kategori utama pengeluaran' },
            confidence: { type: 'number', description: 'Tingkat keyakinan ekstraksi antara 0 dan 1' },
            notes: { type: 'string', description: 'Catatan ringkas ekstraksi struk' },
          },
          required: ['merchant', 'date', 'items', 'total', 'suggestedCategory'],
        },
      },
    });

    const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, {});
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/parse-receipt:', error);
    return res.status(500).json({
      error: 'Gagal memproses struk dengan AI.',
      details: error?.message || 'Unknown error',
    });
  }
});

// 2. API: Parse natural language chat into financial transactions or quick query
app.post('/api/ai/parse-chat', async (req, res) => {
  try {
    const { message, financialContext } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Pesan wajib diisi.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY tidak tersedia).',
      });
    }

    const currentDate = new Date().toISOString().split('T')[0];
    const userAccounts: Array<{ id: string; name: string; type: string; provider: string; balance?: number }> =
      financialContext?.availableAccounts || [];

    const accountsContextStr =
      userAccounts.length > 0
        ? userAccounts
            .map(
              (a) =>
                `- ID: ${a.id} | Nama: "${a.name}" | Tipe: ${a.type} | Provider: ${a.provider} | Saldo: Rp ${a.balance || 0}`
            )
            .join('\n')
        : '- (Belum ada akun kustom, gunakan akun standar seperti BCA, Mandiri, GoPay, DANA, OVO, Cash)';

    const systemPrompt = `Kamu adalah ArthaAI, asisten pencatat transaksi keuangan pribadi Indonesia yang ramah, ringkas, dan akurat.

DAFTAR REKENING & DOMPET PENGGUNA YANG TERDAFTAR DI APLIKASI:
${accountsContextStr}

ATURAN WAJIB PEMILIHAN AKUN ('accountName' & 'destinationAccountName'):
1. Cocokkan akun pembayaran PERSIS dengan apa yang disebut pengguna:
   - "bca" / "qris bca" / "debit bca" -> pilih nama akun BCA pengguna dari daftar di atas.
   - "mandiri" / "livin" -> pilih nama akun Mandiri pengguna.
   - "bri" / "brimo" -> pilih nama akun BRI pengguna.
   - "bni" / "wondr" -> pilih nama akun BNI pengguna.
   - "bsi" -> pilih nama akun BSI pengguna.
   - "cimb" / "octo" -> pilih nama akun CIMB pengguna.
   - "jago" -> pilih nama akun Bank Jago pengguna.
   - "seabank" -> pilih nama akun SeaBank pengguna.
   - "gopay" / "gojek" -> pilih nama akun GoPay pengguna.
   - "ovo" -> pilih nama akun OVO pengguna.
   - "dana" -> pilih nama akun DANA pengguna.
   - "shopee" / "spay" / "shopeepay" -> pilih nama akun ShopeePay pengguna.
   - "cash" / "tunai" / "dompet" -> pilih nama akun tipe 'cash' jika tersedia.
   - Jika tidak menyebut nama bank/dompet:
     * Pengeluaran kecil harian -> pilih akun tipe 'cash' jika ada.
     * Pemasukan / Gaji -> pilih rekening bank utama.
2. Jika TRANSFER / TOP UP: 'accountName' adalah pengirim dan 'destinationAccountName' adalah penerima.
3. Jika pengguna hanya BERTANYA atau KONSULTASI tanpa menyebut nominal transaksi untuk dicatat, set action = "FINANCIAL_ADVICE" dan transactions = [].
4. Konversi nominal: '25rb'/'25k' = 25000, '1.5jt' = 1500000, '500rb' = 500000.
5. Gunakan kategori dari: ["Makanan & Minuman", "Belanja & Groceries", "Transportasi", "Tagihan & Utilitas", "Hiburan & Rekreasi", "Kesehatan & Farmasi", "Pendidikan & Kerja", "Investasi & Tabungan", "Gaji & Pendapatan", "Bisnis & Sampingan", "Hadiah & Bonus", "Transfer Antar Rekening", "Lain-lain"].
6. Tanggal Hari Ini: ${currentDate}.`;

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_MODEL,
      store: false,
      system_instruction: systemPrompt,
      input: message,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              description: 'ADD_TRANSACTION, FINANCIAL_ADVICE, QUERY_FINANCES, atau TRANSFER',
            },
            aiReply: {
              type: 'string',
              description: 'Respon percakapan yang ramah dan informatif dalam Bahasa Indonesia',
            },
            transactions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', description: 'expense, income, atau transfer' },
                  amount: { type: 'number', description: 'Jumlah nominal dalam Rupiah (integer)' },
                  title: { type: 'string', description: 'Judul / keterangan transaksi' },
                  category: { type: 'string', description: 'Kategori transaksi' },
                  accountName: { type: 'string', description: 'Nama akun asal / dompet' },
                  destinationAccountName: { type: 'string', description: 'Nama akun tujuan (khusus transfer)' },
                  date: { type: 'string', description: 'Format YYYY-MM-DD' },
                  notes: { type: 'string', description: 'Catatan tambahan' },
                  tags: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: ['type', 'amount', 'title', 'category', 'accountName', 'date'],
              },
            },
            financialInsight: {
              type: 'string',
              description: 'Insight atau tips finansial singkat yang relevan',
            },
          },
          required: ['action', 'aiReply', 'transactions'],
        },
      },
    });

    const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, {
      action: 'FINANCIAL_ADVICE',
      aiReply: 'Pesan telah diterima.',
      transactions: [],
    });
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/parse-chat:', error);
    return res.status(500).json({
      error: 'Gagal memproses pesan AI chat.',
      details: error?.message || 'Unknown error',
    });
  }
});

// 3. API: Comprehensive Financial Audit & Strategic Recommendations
app.post('/api/ai/recommendations', async (req, res) => {
  try {
    const { financialProfile } = req.body;
    if (!financialProfile) {
      return res.status(400).json({ error: 'Data ringkasan keuangan (financialProfile) wajib disertakan.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY tidak tersedia).',
      });
    }

    const systemInstruction = `Kamu adalah perencana keuangan pribadi profesional bersertifikat (Certified Financial Planner / CFP) untuk nasabah di Indonesia.
Tugasmu adalah mengaudit data keuangan riil nasabah (rekening, saldo, arus kas bulanan, kategori pengeluaran, anggaran, target tabungan, serta hutang/cicilan) dan menyusun laporan rekomendasi strategis yang konkret, jujur, terukur dalam Rupiah, dan mudah dieksekusi.

Aturan ketat:
- Seluruh analisis dan angka HARUS merujuk pada data riil yang diberikan, jangan mengarang nominal yang tidak ada di data.
- Gunakan Bahasa Indonesia profesional namun mudah dipahami, tanpa jargon kosong.
- Berikan 4 hingga 5 rekomendasi prioritas dengan langkah aksi nyata (2-3 langkah konkret per rekomendasi).
- Pastikan total needsPercent + wantsPercent + savingsInvestPercent = 100.
- Jika terdapat risiko mendesak (misalnya pengeluaran melebihi pemasukan, anggaran jebol, dana darurat < 3 bulan, atau cicilan mendekati jatuh tempo), tuliskan secara jelas di array "warnings".`;

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: `Analisis data keuangan riil berikut dan hasilkan rekomendasi keuangan strategis dalam format JSON:\n${JSON.stringify(
        financialProfile
      )}`,
      generation_config: { thinking_level: 'medium' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: {
              type: 'string',
              description: 'Ringkasan evaluasi kondisi keuangan keseluruhan (2-3 kalimat padat berbasis angka riil)',
            },
            allocationPlan: {
              type: 'object',
              properties: {
                needsPercent: { type: 'number', description: 'Persentase ideal kebutuhan pokok (misal 50)' },
                wantsPercent: { type: 'number', description: 'Persentase ideal gaya hidup/keinginan (misal 25)' },
                savingsInvestPercent: {
                  type: 'number',
                  description: 'Persentase ideal tabungan, dana darurat & investasi (misal 25)',
                },
                rationale: {
                  type: 'string',
                  description: 'Alasan singkat penyesuaian rasio alokasi berdasarkan kondisi riil nasabah',
                },
              },
              required: ['needsPercent', 'wantsPercent', 'savingsInvestPercent', 'rationale'],
            },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string', description: 'Judul rekomendasi yang spesifik dan actionable' },
                  category: {
                    type: 'string',
                    enum: ['Penghematan', 'Dana Darurat', 'Hutang & Cicilan', 'Investasi', 'Anggaran', 'Arus Kas'],
                  },
                  priority: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
                  impactEstimate: {
                    type: 'string',
                    description: 'Estimasi dampak finansial terukur (misal: Potensi hemat ~Rp 450.000/bulan)',
                  },
                  diagnosis: {
                    type: 'string',
                    description: 'Temuan faktual dari data keuangan pengguna',
                  },
                  actionSteps: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '2 hingga 3 langkah eksekusi konkret',
                  },
                },
                required: ['id', 'title', 'category', 'priority', 'impactEstimate', 'diagnosis', 'actionSteps'],
              },
            },
            warnings: {
              type: 'array',
              items: { type: 'string' },
              description: 'Peringatan risiko keuangan penting jika ada (array kosong jika kondisi aman)',
            },
          },
          required: ['executiveSummary', 'allocationPlan', 'recommendations', 'warnings'],
        },
      },
    });

    const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, {});
    return res.json({
      ...parsed,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error in /api/ai/recommendations:', error);
    return res.status(500).json({
      error: 'Gagal menyusun rekomendasi keuangan AI. Silakan coba lagi.',
      details: error?.message || 'Unknown error',
    });
  }
});

// 4. API: Interactive Multi-Turn AI Financial Consultation
app.post('/api/ai/consult', async (req, res) => {
  try {
    const { message, history = [], financialProfile } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Pertanyaan konsultasi wajib diisi.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY tidak tersedia).',
      });
    }

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map(
            (m: { role?: string; content?: string }) =>
              `${m.role === 'assistant' ? 'Konsultan' : 'Nasabah'}: ${String(m.content || '').slice(0, 1200)}`
          )
          .join('\n')
      : '';

    const systemInstruction = `Kamu adalah Artha Advisor, konsultan keuangan pribadi profesional (CFP) di Indonesia.
Kamu sedang berkonsultasi langsung dengan nasabah menggunakan data keuangan riil mereka berikut:
${JSON.stringify(financialProfile || {})}

Panduan jawaban konsultasi:
1. Jawab pertanyaan nasabah secara mendalam, terstruktur, objektif, dan langsung merujuk pada angka riil dari profil keuangan mereka (total saldo, pemasukan, pengeluaran, kategori boros, hutang/cicilan, target tabungan, atau rasio tabungan).
2. Jika nasabah bertanya simulasi keputusan (misalnya: beli barang/cicilan baru, melunasi hutang lebih cepat, alokasi gaji, atau instrumen investasi seperti RDPU/SBN/Obligasi/Saham), berikan hitung-hitungan konkret dalam Rupiah dan sebutkan risiko serta alternatif terbaiknya.
3. Susun jawaban dengan rapi menggunakan poin bernomor atau paragraf pendek agar sangat nyaman dibaca. Hindari kalimat basa-basi berlebihan.
4. Sertakan 3 saran pertanyaan lanjutan singkat yang relevan pada array "followUpSuggestions".`;

    const promptInput = recentHistory
      ? `Riwayat percakapan sebelumnya:\n${recentHistory}\n\nPertanyaan terbaru nasabah:\n${message}`
      : message;

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: promptInput,
      generation_config: { thinking_level: 'medium' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Jawaban konsultasi keuangan yang terstruktur, jelas, dan berbasis data riil nasabah',
            },
            followUpSuggestions: {
              type: 'array',
              items: { type: 'string' },
              description: '3 saran pertanyaan lanjutan yang relevan untuk nasabah',
            },
          },
          required: ['reply', 'followUpSuggestions'],
        },
      },
    });

    const parsed = parseJsonSafe<{ reply?: string; followUpSuggestions?: string[] }>(
      interaction.output_text,
      {}
    );

    if (!parsed.reply) {
      return res.status(502).json({
        error: 'Respon AI tidak lengkap. Silakan kirim ulang pertanyaan Anda.',
      });
    }

    return res.json({
      reply: parsed.reply,
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions.slice(0, 3)
        : [],
    });
  } catch (error: any) {
    console.error('Error in /api/ai/consult:', error);
    return res.status(500).json({
      error: 'Gagal terhubung ke Konsultan Keuangan AI. Silakan coba lagi.',
      details: error?.message || 'Unknown error',
    });
  }
});

// 5. API: Legacy quick financial insights endpoint (upgraded to Interactions API)
app.post('/api/ai/insights', async (req, res) => {
  try {
    const { summaryData } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY tidak tersedia).',
      });
    }

    const interaction = await ai.interactions.create({
      model: DEFAULT_AI_MODEL,
      store: false,
      input: `Analisis data ringkasan keuangan berikut dan berikan penilaian kesehatan finansial (0-100), diagnosis, kategori pengeluaran tertinggi, estimasi potensi penghematan, serta 3 rekomendasi taktis dalam Bahasa Indonesia.\nData: ${JSON.stringify(
        summaryData
      )}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            healthScore: { type: 'number', description: 'Skor kesehatan finansial 0-100' },
            status: { type: 'string', description: 'Misal: Perlu Perhatian, Sehat, Sangat Sehat, Prima' },
            summary: { type: 'string', description: 'Ringkasan analisis komprehensif' },
            topSpendingCategory: { type: 'string', description: 'Kategori pengeluaran terbesar' },
            potentialSavings: { type: 'string', description: 'Estimasi nominal/area yang bisa dihemat' },
            actionableTips: {
              type: 'array',
              items: { type: 'string' },
              description: '3 tips aksi nyata untuk meningkatkan tabungan',
            },
          },
          required: ['healthScore', 'status', 'summary', 'actionableTips'],
        },
      },
    });

    const parsed = parseJsonSafe<Record<string, unknown>>(interaction.output_text, {});
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/insights:', error);
    return res.status(500).json({ error: 'Gagal membuat analisis finansial AI.' });
  }
});

// Serve static assets in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

// Start server if executed directly as main script (e.g. node server.ts / tsx server.ts)
const PORT = process.env.PORT || 3000;
const isDirectExecution =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js')) &&
  !process.argv.some((arg) => arg.includes('vite'));

if (isDirectExecution) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
