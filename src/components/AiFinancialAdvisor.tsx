import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  FileBarChart2,
  RotateCcw,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  Account,
  Transaction,
  Budget,
  FinancialGoal,
  DebtRecord,
  AiFinancialReport,
  AdvisorChatMessage,
} from '../types/finance';
import { aiService, FinancialProfilePayload } from '../services/aiService';
import { formatRupiah } from '../utils/formatters';

interface AiFinancialAdvisorProps {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  debts: DebtRecord[];
  totalNetWorth: number;
  currentSisaKas: number;
}

const STARTER_PROMPTS = [
  'Evaluasi kondisi keuangan saya bulan ini dan tunjukkan pos pengeluaran terbesar yang bisa dihemat.',
  'Berdasarkan saldo dan arus kas saya sekarang, berapa dana darurat ideal yang harus saya siapkan?',
  'Susunkan strategi pelunasan hutang dan cicilan tercepat tanpa mengganggu arus kas bulanan saya.',
  'Bagaimana pembagian alokasi gaji dan tabungan/investasi yang paling realistis untuk profil saya?',
];

const PRIORITY_STYLES: Record<'tinggi' | 'sedang' | 'rendah', { label: string; textClass: string; dotClass: string }> = {
  tinggi: {
    label: 'Prioritas Tinggi',
    textClass: 'text-rose-600 dark:text-rose-400',
    dotClass: 'bg-rose-500',
  },
  sedang: {
    label: 'Prioritas Menengah',
    textClass: 'text-amber-600 dark:text-amber-400',
    dotClass: 'bg-amber-500',
  },
  rendah: {
    label: 'Optimalisasi',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-500',
  },
};

function renderFormattedText(content: string): React.ReactNode {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-xs sm:text-[13px] leading-relaxed">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={lineIdx} className="h-1" />;

        const isBullet = /^[-*•]\s+/.test(trimmed);
        const isNumbered = /^\d+\.\s+/.test(trimmed);
        const cleanLine = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : trimmed;

        const segments = cleanLine.split(/(\*\*[^*]+\*\*)/g).map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        });

        if (isBullet) {
          return (
            <div key={lineIdx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0" />
              <span>{segments}</span>
            </div>
          );
        }

        if (isNumbered) {
          return (
            <div key={lineIdx} className="pl-1 font-normal">
              {segments}
            </div>
          );
        }

        return <p key={lineIdx}>{segments}</p>;
      })}
    </div>
  );
}

export const AiFinancialAdvisor: React.FC<AiFinancialAdvisorProps> = ({
  accounts,
  transactions,
  budgets,
  goals,
  debts,
  totalNetWorth,
  currentSisaKas,
}) => {
  const [activeMode, setActiveMode] = useState<'audit' | 'consult'>('audit');

  // Recommendations state
  const [report, setReport] = useState<AiFinancialReport | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Consultation chat state
  const [messages, setMessages] = useState<AdvisorChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSendingChat]);

  // Compute live financial profile strictly up to today
  const financialProfile: FinancialProfilePayload = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const currentMonthPrefix = todayStr.slice(0, 7);

    const monthTxs = transactions.filter(
      (t) => t.date.startsWith(currentMonthPrefix) && t.date <= todayStr
    );

    const monthlyIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const monthlyExpense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    const netCashflow = monthlyIncome - monthlyExpense;
    const savingsRatePercent =
      monthlyIncome > 0 ? Math.round((netCashflow / monthlyIncome) * 100) : 0;

    const liquidAssets = accounts
      .filter((a) => a.type === 'bank' || a.type === 'ewallet' || a.type === 'cash')
      .reduce((sum, a) => sum + Math.max(0, a.balance), 0);

    const baselineMonthlyExpense = monthlyExpense > 0 ? monthlyExpense : 1;
    const emergencyFundMonths =
      monthlyExpense > 0 ? Number((liquidAssets / baselineMonthlyExpense).toFixed(1)) : 0;

    // Expense breakdown
    const catMap = new Map<string, number>();
    monthTxs
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
      });

    const topExpenseCategories = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: monthlyExpense > 0 ? Math.round((amount / monthlyExpense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    // Budget adherence
    const budgetStats = budgets.map((b) => {
      const spent = catMap.get(b.category) || 0;
      const percentUsed = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
      return {
        category: b.category,
        limit: b.monthlyLimit,
        spent,
        percentUsed,
      };
    });

    // Goals
    const goalStats = goals.map((g) => ({
      title: g.title,
      category: g.category,
      currentAmount: g.currentAmount,
      targetAmount: g.targetAmount,
      percentComplete:
        g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0,
      targetDate: g.targetDate,
    }));

    // Debts
    const activeDebts = debts.filter((d) => d.status !== 'paid');
    const totalPayableRemaining = activeDebts
      .filter((d) => d.type === 'payable' || d.type === 'installment')
      .reduce((sum, d) => sum + d.remainingAmount, 0);
    const totalReceivableRemaining = activeDebts
      .filter((d) => d.type === 'receivable')
      .reduce((sum, d) => sum + d.remainingAmount, 0);
    const monthlyInstallmentCommitment = activeDebts
      .filter((d) => d.type === 'installment' && d.monthlyInstallment)
      .reduce((sum, d) => sum + (d.monthlyInstallment || 0), 0);

    return {
      asOfDate: todayStr,
      totalNetWorth,
      currentSisaKas,
      monthlyIncome,
      monthlyExpense,
      netCashflow,
      savingsRatePercent,
      emergencyFundMonths,
      accounts: accounts.map((a) => ({
        name: a.name,
        type: a.type,
        provider: a.provider,
        balance: a.balance,
      })),
      topExpenseCategories,
      budgets: budgetStats,
      goals: goalStats,
      debts: {
        totalPayableRemaining,
        totalReceivableRemaining,
        monthlyInstallmentCommitment,
        activeDebtsCount: activeDebts.length,
        items: activeDebts.slice(0, 8).map((d) => ({
          title: d.title,
          type: d.type,
          remainingAmount: d.remainingAmount,
          monthlyInstallment: d.monthlyInstallment,
          dueDate: d.dueDate,
        })),
      },
    };
  }, [accounts, transactions, budgets, goals, debts, totalNetWorth, currentSisaKas]);

  const handleGenerateReport = async () => {
    setIsLoadingReport(true);
    setReportError(null);
    try {
      const result = await aiService.generateRecommendations(financialProfile);
      setReport(result);
    } catch (err: any) {
      setReportError(err?.message || 'Gagal menyusun analisis rekomendasi keuangan AI.');
    } finally {
      setIsLoadingReport(false);
    }
  };

  const handleSendConsultation = async (textOverride?: string) => {
    const query = (textOverride ?? chatInput).trim();
    if (!query || isSendingChat) return;

    setChatError(null);
    const userMessage: AdvisorChatMessage = {
      id: `adv-u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setChatInput('');
    setIsSendingChat(true);

    try {
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await aiService.consultFinancialAdvisor(
        query,
        historyPayload,
        financialProfile
      );
      const aiMessage: AdvisorChatMessage = {
        id: `adv-a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        followUpSuggestions: res.followUpSuggestions || [],
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      setChatError(err?.message || 'Gagal menghubungi Konsultan Keuangan AI.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleDiscussRecommendation = (title: string, diagnosis: string) => {
    setActiveMode('consult');
    const prompt = `Saya ingin mendiskusikan rekomendasi "${title}". Berdasarkan diagnosis "${diagnosis}", langkah praktis mingguan apa yang sebaiknya saya mulai terlebih dahulu?`;
    void handleSendConsultation(prompt);
  };

  const allocationBase = financialProfile.monthlyIncome > 0 ? financialProfile.monthlyIncome : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Konsultan & Rekomendasi Keuangan AI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Analisis berbasis data langsung: {accounts.length} rekening · Arus kas s.d.{' '}
            {financialProfile.asOfDate} · {financialProfile.debts.activeDebtsCount} kewajiban aktif
          </p>
        </div>

        {/* Mode Switch */}
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveMode('audit')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'audit'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            <span>Rekomendasi & Audit</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('consult')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'consult'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Konsultasi AI</span>
          </button>
        </div>
      </div>

      {/* Live Financial Snapshot Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fintech-card p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Rasio Tabungan Bulan Ini
          </div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              financialProfile.savingsRatePercent >= 20
                ? 'text-emerald-600 dark:text-emerald-400'
                : financialProfile.savingsRatePercent > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {financialProfile.savingsRatePercent}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Target ideal ≥ 20%
          </div>
        </div>

        <div className="fintech-card p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cakupan Dana Darurat
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {financialProfile.emergencyFundMonths} Bulan
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Likuiditas terhadap pengeluaran
          </div>
        </div>

        <div className="fintech-card p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Arus Kas Bersih
          </div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              financialProfile.netCashflow >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {financialProfile.netCashflow >= 0 ? '+' : ''}
            {formatRupiah(financialProfile.netCashflow)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Masuk {formatRupiah(financialProfile.monthlyIncome)}
          </div>
        </div>

        <div className="fintech-card p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sisa Kewajiban Hutang
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatRupiah(financialProfile.debts.totalPayableRemaining)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Cicilan/bln {formatRupiah(financialProfile.debts.monthlyInstallmentCommitment)}
          </div>
        </div>
      </div>

      {/* MODE 1: RECOMMENDATIONS & AUDIT */}
      {activeMode === 'audit' && (
        <div className="space-y-5">
          {/* Action Banner */}
          <div className="fintech-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Audit & Rekomendasi Strategis Personal
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                AI akan meninjau seluruh rekening, pengeluaran bulan berjalan, anggaran, target tabungan, dan kewajiban cicilan Anda untuk menyusun rencana alokasi serta langkah penghematan yang konkret.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isLoadingReport}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {isLoadingReport ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyusun Analisis...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{report ? 'Perbarui Rekomendasi AI' : 'Buat Rekomendasi AI'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {reportError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Analisis AI tidak dapat diselesaikan</div>
                  <div className="mt-0.5 text-rose-600 dark:text-rose-400">{reportError}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGenerateReport}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100/60 transition-colors cursor-pointer self-start sm:self-auto"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {isLoadingReport && (
            <div className="space-y-4">
              <div className="fintech-card p-5 space-y-3 animate-pulse">
                <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-3 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="fintech-card p-5 h-44 space-y-3">
                    <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                    <div className="h-3 w-4/5 bg-slate-100 dark:bg-slate-800/70 rounded" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty State before first run */}
          {!report && !isLoadingReport && !reportError && (
            <div className="fintech-card p-8 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                <FileBarChart2 className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Siap Menganalisis Kesehatan Keuangan Anda
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Klik tombol <strong>Buat Rekomendasi AI</strong> di atas untuk mendapatkan ringkasan eksekutif, alokasi gaji ideal, peringatan risiko, dan langkah aksi spesifik dalam Rupiah.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mulai Audit Keuangan AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode('consult')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Langsung Tanya Konsultan AI</span>
                </button>
              </div>
            </div>
          )}

          {/* Rendered AI Financial Report */}
          {report && !isLoadingReport && (
            <div className="space-y-5">
              {/* Executive Summary + Allocation Plan */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 fintech-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ringkasan Eksekutif
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                      Diperbarui{' '}
                      {new Date(report.generatedAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {report.executiveSummary}
                  </p>

                  {report.warnings && report.warnings.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Perhatian & Mitigasi Risiko</span>
                      </div>
                      <ul className="space-y-1.5">
                        {report.warnings.map((w, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                            <span>{w}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Allocation Plan */}
                <div className="lg:col-span-5 fintech-card p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Rekomendasi Alokasi Pemasukan
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {report.allocationPlan?.rationale}
                    </p>
                  </div>

                  {/* Stacked bar */}
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                    <div
                      style={{ width: `${report.allocationPlan?.needsPercent ?? 50}%` }}
                      className="bg-blue-600 h-full"
                    />
                    <div
                      style={{ width: `${report.allocationPlan?.wantsPercent ?? 25}%` }}
                      className="bg-amber-500 h-full"
                    />
                    <div
                      style={{ width: `${report.allocationPlan?.savingsInvestPercent ?? 25}%` }}
                      className="bg-emerald-500 h-full"
                    />
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        label: 'Kebutuhan Pokok & Kewajiban',
                        pct: report.allocationPlan?.needsPercent ?? 50,
                        dot: 'bg-blue-600',
                      },
                      {
                        label: 'Gaya Hidup & Keinginan',
                        pct: report.allocationPlan?.wantsPercent ?? 25,
                        dot: 'bg-amber-500',
                      },
                      {
                        label: 'Tabungan, Dana Darurat & Investasi',
                        pct: report.allocationPlan?.savingsInvestPercent ?? 25,
                        dot: 'bg-emerald-500',
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${row.dot}`} />
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            {row.label}
                          </span>
                        </div>
                        <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
                          {row.pct}%
                          {allocationBase > 0 && (
                            <span className="text-slate-400 dark:text-slate-500 font-normal ml-1.5">
                              ({formatRupiah(Math.round((allocationBase * row.pct) / 100))})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Prioritized Recommendations Grid */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Rekomendasi Aksi Prioritas ({(report.recommendations || []).length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(report.recommendations || []).map((rec) => {
                    const pStyle = PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.sedang;
                    return (
                      <div
                        key={rec.id}
                        className="fintech-card p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                              {rec.category}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 font-semibold ${pStyle.textClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${pStyle.dotClass}`} />
                              {pStyle.label}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              {rec.title}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                              {rec.diagnosis}
                            </p>
                          </div>

                          {rec.impactEstimate && (
                            <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 rounded-lg px-3 py-2">
                              Estimasi Dampak: {rec.impactEstimate}
                            </div>
                          )}

                          <div className="space-y-1.5 pt-1">
                            {(rec.actionSteps || []).map((step, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                                <span>{step}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDiscussRecommendation(rec.title, rec.diagnosis)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer"
                          >
                            <span>Diskusikan dengan Konsultan AI</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: INTERACTIVE CONSULTATION CHAT */}
      {activeMode === 'consult' && (
        <div className="fintech-card flex flex-col h-[calc(100vh-300px)] min-h-[460px] max-h-[720px] overflow-hidden">
          {/* Chat Topbar */}
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sesi Konsultasi Perencana Keuangan AI
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Terhubung dengan saldo {formatRupiah(totalNetWorth)} · Sisa Kas{' '}
                {formatRupiah(currentSisaKas)}
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setChatError(null);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sesi Baru</span>
              </button>
            )}
          </div>

          {/* Message Stream */}
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-4 space-y-5">
                <div className="text-center space-y-1.5">
                  <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Tanyakan Apa Saja Tentang Keuangan Anda
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Konsultan AI menganalisis rekening, pemasukan, pengeluaran, target tabungan, dan cicilan Anda secara langsung untuk memberi saran yang terukur.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void handleSendConsultation(prompt)}
                      className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 bg-slate-50/70 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
                    >
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white text-xs sm:text-[13px] leading-relaxed'
                        : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      renderFormattedText(msg.content)
                    ) : (
                      <p>{msg.content}</p>
                    )}
                  </div>

                  {/* Follow-up suggestions */}
                  {msg.role === 'assistant' &&
                    msg.followUpSuggestions &&
                    msg.followUpSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2 max-w-[90%] sm:max-w-[78%]">
                        {msg.followUpSuggestions.map((sug, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            disabled={isSendingChat}
                            onClick={() => void handleSendConsultation(sug)}
                            className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))
            )}

            {isSendingChat && (
              <div className="flex items-start">
                <div className="rounded-2xl px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                  <span>Konsultan AI sedang menganalisis data keuangan Anda...</span>
                </div>
              </div>
            )}

            {chatError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{chatError}</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendConsultation();
            }}
            className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Tulis pertanyaan keuangan Anda (misal: Apakah aman beli motor cicilan 1,5 jt/bulan?)"
              disabled={isSendingChat}
              className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isSendingChat || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
