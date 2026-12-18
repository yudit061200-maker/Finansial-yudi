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

const FAST_AI_MODEL = 'gemini-3.5-flash-lite';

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

function parseJsonStrict<T>(raw: string | undefined): T {
  if (!raw || !raw.trim()) {
    throw new Error('Respon AI kosong.');
  }
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('Format JSON respon AI tidak valid.');
  }
}

async function createInteractionWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0]
): Promise<{ output_text?: string }> {
  let lastError: any;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await ai.interactions.create({ ...params, stream: false } as any);
      return result as { output_text?: string };
    } catch (err: any) {
      lastError = err;
      const status = Number(err?.status || err?.code || 0);
      const isRetryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!isRetryable || attempt === 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatGeminiError(error: any, fallbackMessage: string): { status: number; message: string } {
  const rawStatus = Number(error?.status || error?.code || 0);
  const rawMessage = String(error?.message || '');

  if (rawStatus === 429 || /quota|rate limit|resource_exhausted/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Permintaan ke layanan AI sedang padat. Tunggu beberapa detik lalu coba lagi.',
    };
  }
  if (rawStatus === 401 || rawStatus === 403 || /api key|permission|unauthorized/i.test(rawMessage)) {
    return {
      status: 503,
      message: 'Koneksi layanan AI belum terotorisasi. Periksa konfigurasi kunci API server.',
    };
  }
  if (rawStatus === 504 || /timeout|deadline/i.test(rawMessage)) {
    return {
      status: 504,
      message: 'Analisis AI membutuhkan waktu terlalu lama. Silakan klik Coba Lagi.',
    };
  }
  return {
    status: 500,
    message: fallbackMessage,
  };
}

function compactFinancialProfile(profile: any) {
  if (!profile || typeof profile !== 'object') return {};
  return {
    asOfDate: profile.asOfDate,
    totalNetWorth: profile.totalNetWorth,
    currentSisaKas: profile.currentSisaKas,
    monthlyIncome: profile.monthlyIncome,
    monthlyExpense: profile.monthlyExpense,
    netCashflow: profile.netCashflow,
    savingsRatePercent: profile.savingsRatePercent,
    emergencyFundMonths: profile.emergencyFundMonths,
    accounts: Array.isArray(profile.accounts) ? profile.accounts.slice(0, 12) : [],
    topExpenseCategories: Array.isArray(profile.topExpenseCategories)
      ? profile.topExpenseCategories.slice(0, 6)
      : [],
    budgets: Array.isArray(profile.budgets) ? profile.budgets.slice(0, 10) : [],
    goals: Array.isArray(profile.goals) ? profile.goals.slice(0, 8) : [],
    debts: profile.debts
      ? {
          totalPayableRemaining: profile.debts.totalPayableRemaining ?? 0,
          totalReceivableRemaining: profile.debts.totalReceivableRemaining ?? 0,
          monthlyInstallmentCommitment: profile.debts.monthlyInstallmentCommitment ?? 0,
          activeDebtsCount: profile.debts.activeDebtsCount ?? 0,
          items: Array.isArray(profile.debts.items) ? profile.debts.items.slice(0, 6) : [],
        }
      : undefined,
  };
}

function normalizeRecommendationReport(raw: any) {
  const executiveSummary =
    typeof raw?.executiveSummary === 'string' && raw.executiveSummary.trim()
      ? raw.executiveSummary.trim()
      : '';

  const rawPlan = raw?.allocationPlan || {};
  let needs = Number(rawPlan.needsPercent);
  let wants = Number(rawPlan.wantsPercent);
  let savings = Number(rawPlan.savingsInvestPercent);

  if (!Number.isFinite(needs) || !Number.isFinite(wants) || !Number.isFinite(savings) || needs + wants + savings <= 0) {
    needs = 50;
    wants = 25;
    savings = 25;
  } else {
    const total = needs + wants + savings;
    needs = Math.round((needs / total) * 100);
    wants = Math.round((wants / total) * 100);
    savings = Math.max(0, 100 - needs - wants);
  }

  const validPriorities = new Set(['tinggi', 'sedang', 'rendah']);
  const recommendations = Array.isArray(raw?.recommendations)
    ? raw.recommendations
        .filter((r: any) => r && typeof r.title === 'string' && r.title.trim())
        .map((r: any, idx: number) => {
          const prio = String(r.priority || 'sedang').toLowerCase();
          return {
            id: typeof r.id === 'string' && r.id.trim() ? r.id : `rec-${idx + 1}`,
            title: r.title.trim(),
            category: typeof r.category === 'string' && r.category.trim() ? r.category.trim() : 'Arus Kas',
            priority: (validPriorities.has(prio) ? prio : 'sedang') as 'tinggi' | 'sedang' | 'rendah',
            impactEstimate: typeof r.impactEstimate === 'string' ? r.impactEstimate.trim() : '',
            diagnosis: typeof r.diagnosis === 'string' ? r.diagnosis.trim() : '',
            actionSteps: Array.isArray(r.actionSteps)
              ? r.actionSteps.map((s: any) => String(s || '').trim()).filter(Boolean)
              : [],
          };
        })
    : [];

  const warnings = Array.isArray(raw?.warnings)
    ? raw.warnings.map((w: any) => String(w || '').trim()).filter(Boolean)
    : [];

  return {
    executiveSummary,
    allocationPlan: {
      needsPercent: needs,
      wantsPercent: wants,
      savingsInvestPercent: savings,
      rationale:
        typeof rawPlan.rationale === 'string' && rawPlan.rationale.trim()
          ? rawPlan.rationale.trim()
          : 'Rasio disesuaikan berdasarkan arus kas, kewajiban cicilan, dan kesiapan dana darurat Anda.',
    },
    recommendations,
    warnings,
    generatedAt: new Date().toISOString(),
  };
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

    const interaction = await createInteractionWithRetry(ai, {
      model: FAST_AI_MODEL,
      store: false,
      generation_config: { thinking_level: 'minimal', max_output_tokens: 1800 },
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Kamu adalah asisten OCR & Analisis Struk Keuangan Indonesia yang teliti.
Analisis gambar struk/nota/bukti pembayaran ini dan ekstrak data seakurat mungkin dalam format JSON terstruktur.

Kategori yang disarankan:
"Makanan & Minuman", "Belanja & Groceries", "Transportasi", "Tagihan & Utilitas", "Kesehatan & Farmasi", "Hiburan & Rekreasi", "Kebutuhan Rumah", "Pendidikan & Kerja", "Lainnya".

Ekstrak setiap item (name, quantity, price, total dalam Rupiah integer). Jika tanggal tidak tertera jelas, gunakan ${todayIso}.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            merchant: { type: 'string', description: 'Nama toko/merchant/restoran' },
            date: { type: 'string', description: 'Tanggal transaksi format YYYY-MM-DD' },
            time: { type: 'string', description: 'Waktu transaksi format HH:mm' },
            receiptNumber: { type: 'string', description: 'Nomor nota/referensi jika ada' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  quantity: { type: 'number' },
                  price: { type: 'number' },
                  total: { type: 'number' },
                  category: { type: 'string' },
                },
                required: ['name', 'quantity', 'price', 'total'],
              },
            },
            subtotal: { type: 'number' },
            tax: { type: 'number' },
            serviceCharge: { type: 'number' },
            discount: { type: 'number' },
            total: { type: 'number' },
            paymentMethod: { type: 'string' },
            suggestedCategory: { type: 'string' },
            confidence: { type: 'number' },
            notes: { type: 'string' },
          },
          required: ['merchant', 'date', 'items', 'total', 'suggestedCategory'],
        },
      },
    });

    const parsed = parseJsonStrict<Record<string, unknown>>(interaction.output_text);
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/parse-receipt:', error);
    const formatted = formatGeminiError(error, 'Gagal memproses struk dengan AI. Silakan coba lagi.');
    return res.status(formatted.status).json({ error: formatted.message });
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
            .slice(0, 15)
            .map(
              (a) =>
                `- ID: ${a.id} | Nama: "${a.name}" | Tipe: ${a.type} | Provider: ${a.provider} | Saldo: Rp ${a.balance || 0}`
            )
            .join('\n')
        : '- (Belum ada akun kustom, gunakan akun standar seperti BCA, Mandiri, GoPay, DANA, OVO, Cash)';

    const systemPrompt = `Kamu adalah ArthaAI, asisten pencatat transaksi keuangan pribadi Indonesia yang ramah, ringkas, dan akurat.

DAFTAR REKENING & DOMPET PENGGUNA:
${accountsContextStr}

ATURAN WAJIB:
1. Cocokkan nama akun PERSIS dengan rekening pengguna di atas (bca, mandiri, bri, bni, bsi, cimb, jago, seabank, gopay, ovo, dana, shopeepay, cash). Jika tidak disebut: pengeluaran kecil harian -> akun cash; gaji/pemasukan -> rekening bank utama.
2. Jika TRANSFER / TOP UP: 'accountName' adalah pengirim dan 'destinationAccountName' adalah penerima.
3. Jika pengguna hanya bertanya tanpa transaksi, set action = "FINANCIAL_ADVICE" dan transactions = [].
4. Konversi nominal: '25rb'/'25k' = 25000, '1.5jt' = 1500000, '500rb' = 500000.
5. Kategori: ["Makanan & Minuman", "Belanja & Groceries", "Transportasi", "Tagihan & Utilitas", "Hiburan & Rekreasi", "Kesehatan & Farmasi", "Pendidikan & Kerja", "Investasi & Tabungan", "Gaji & Pendapatan", "Bisnis & Sampingan", "Hadiah & Bonus", "Transfer Antar Rekening", "Lain-lain"].
6. Tanggal Hari Ini: ${currentDate}.`;

    const interaction = await createInteractionWithRetry(ai, {
      model: FAST_AI_MODEL,
      store: false,
      system_instruction: systemPrompt,
      input: message,
      generation_config: { thinking_level: 'minimal', max_output_tokens: 1400 },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            action: { type: 'string' },
            aiReply: { type: 'string' },
            transactions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  amount: { type: 'number' },
                  title: { type: 'string' },
                  category: { type: 'string' },
                  accountName: { type: 'string' },
                  destinationAccountName: { type: 'string' },
                  date: { type: 'string' },
                  notes: { type: 'string' },
                  tags: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: ['type', 'amount', 'title', 'category', 'accountName', 'date'],
              },
            },
            financialInsight: { type: 'string' },
          },
          required: ['action', 'aiReply', 'transactions'],
        },
      },
    });

    const parsed = parseJsonStrict<Record<string, unknown>>(interaction.output_text);
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/parse-chat:', error);
    const formatted = formatGeminiError(error, 'Gagal memproses pesan AI chat. Silakan coba lagi.');
    return res.status(formatted.status).json({ error: formatted.message });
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

    const compactProfile = compactFinancialProfile(financialProfile);

    const systemInstruction = `Kamu adalah perencana keuangan pribadi profesional (CFP) di Indonesia.
Audit data keuangan riil nasabah dan hasilkan laporan rekomendasi strategis yang konkret, terukur dalam Rupiah, dan ringkas.

Aturan ketat:
- Semua angka wajib merujuk pada data riil nasabah (jangan mengarang angka).
- Gunakan Bahasa Indonesia profesional yang jelas dan langsung ke inti.
- Berikan 4 rekomendasi prioritas dengan 2-3 langkah eksekusi konkret dan singkat per rekomendasi.
- Total needsPercent + wantsPercent + savingsInvestPercent harus sama dengan 100.
- Jika ada risiko mendesak (defisit arus kas, dana darurat < 3 bulan, anggaran jebol, atau beban cicilan tinggi), masukkan ke array "warnings".`;

    const interaction = await createInteractionWithRetry(ai, {
      model: FAST_AI_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: `Analisis data keuangan riil berikut dalam format JSON:\n${JSON.stringify(compactProfile)}`,
      generation_config: { thinking_level: 'minimal', max_output_tokens: 2400 },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: {
              type: 'string',
              description: 'Evaluasi kondisi keuangan dalam 2-3 kalimat padat berbasis angka riil',
            },
            allocationPlan: {
              type: 'object',
              properties: {
                needsPercent: { type: 'number' },
                wantsPercent: { type: 'number' },
                savingsInvestPercent: { type: 'number' },
                rationale: { type: 'string' },
              },
              required: ['needsPercent', 'wantsPercent', 'savingsInvestPercent', 'rationale'],
            },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: ['Penghematan', 'Dana Darurat', 'Hutang & Cicilan', 'Investasi', 'Anggaran', 'Arus Kas'],
                  },
                  priority: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
                  impactEstimate: { type: 'string' },
                  diagnosis: { type: 'string' },
                  actionSteps: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: ['id', 'title', 'category', 'priority', 'impactEstimate', 'diagnosis', 'actionSteps'],
              },
            },
            warnings: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['executiveSummary', 'allocationPlan', 'recommendations', 'warnings'],
        },
      },
    });

    const parsed = parseJsonStrict<Record<string, unknown>>(interaction.output_text);
    const normalized = normalizeRecommendationReport(parsed);

    if (!normalized.executiveSummary && normalized.recommendations.length === 0) {
      return res.status(502).json({
        error: 'Respon rekomendasi AI tidak lengkap. Silakan klik Coba Lagi.',
      });
    }

    return res.json(normalized);
  } catch (error: any) {
    console.error('Error in /api/ai/recommendations:', error);
    const formatted = formatGeminiError(
      error,
      'Gagal menyusun rekomendasi keuangan AI. Silakan coba lagi.'
    );
    return res.status(formatted.status).json({ error: formatted.message });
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

    const compactProfile = compactFinancialProfile(financialProfile);

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map(
            (m: { role?: string; content?: string }) =>
              `${m.role === 'assistant' ? 'Konsultan' : 'Nasabah'}: ${String(m.content || '').slice(0, 800)}`
          )
          .join('\n')
      : '';

    const systemInstruction = `Kamu adalah Artha Advisor, konsultan keuangan pribadi profesional (CFP) di Indonesia.
Data keuangan riil nasabah:
${JSON.stringify(compactProfile)}

Panduan jawaban:
1. Jawab pertanyaan nasabah secara terstruktur, objektif, dan langsung merujuk pada angka riil nasabah dalam Rupiah.
2. Untuk simulasi keputusan (cicilan, pelunasan hutang, alokasi gaji, dana darurat, investasi), berikan hitung-hitungan konkret dan risiko utamanya.
3. Susun jawaban rapi dengan poin bernomor atau paragraf pendek, padat tanpa basa-basi.
4. Sertakan 3 saran pertanyaan lanjutan singkat pada array "followUpSuggestions".`;

    const promptInput = recentHistory
      ? `Riwayat percakapan sebelumnya:\n${recentHistory}\n\nPertanyaan terbaru nasabah:\n${message}`
      : message;

    const interaction = await createInteractionWithRetry(ai, {
      model: FAST_AI_MODEL,
      store: false,
      system_instruction: systemInstruction,
      input: promptInput,
      generation_config: { thinking_level: 'minimal', max_output_tokens: 1600 },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            followUpSuggestions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['reply', 'followUpSuggestions'],
        },
      },
    });

    const parsed = parseJsonStrict<{ reply?: string; followUpSuggestions?: string[] }>(
      interaction.output_text
    );

    if (!parsed.reply || !parsed.reply.trim()) {
      return res.status(502).json({
        error: 'Respon AI tidak lengkap. Silakan kirim ulang pertanyaan Anda.',
      });
    }

    return res.json({
      reply: parsed.reply.trim(),
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 3)
        : [],
    });
  } catch (error: any) {
    console.error('Error in /api/ai/consult:', error);
    const formatted = formatGeminiError(
      error,
      'Gagal terhubung ke Konsultan Keuangan AI. Silakan coba lagi.'
    );
    return res.status(formatted.status).json({ error: formatted.message });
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

    const interaction = await createInteractionWithRetry(ai, {
      model: FAST_AI_MODEL,
      store: false,
      input: `Analisis data ringkasan keuangan berikut dan berikan penilaian kesehatan finansial (0-100), diagnosis, kategori pengeluaran tertinggi, estimasi potensi penghematan, serta 3 rekomendasi taktis dalam Bahasa Indonesia.\nData: ${JSON.stringify(
        summaryData
      )}`,
      generation_config: { thinking_level: 'minimal', max_output_tokens: 1200 },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            healthScore: { type: 'number' },
            status: { type: 'string' },
            summary: { type: 'string' },
            topSpendingCategory: { type: 'string' },
            potentialSavings: { type: 'string' },
            actionableTips: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['healthScore', 'status', 'summary', 'actionableTips'],
        },
      },
    });

    const parsed = parseJsonStrict<Record<string, unknown>>(interaction.output_text);
    return res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/ai/insights:', error);
    const formatted = formatGeminiError(error, 'Gagal membuat analisis finansial AI.');
    return res.status(formatted.status).json({ error: formatted.message });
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
