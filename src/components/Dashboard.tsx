import React, { useState, useMemo } from 'react';
import {
  Account,
  Transaction,
  Budget,
  FinancialGoal,
  FinancialHealthScore,
  DebtRecord,
} from '../types/finance';
import {
  formatRupiah,
  formatRupiahShort,
  formatDateIndo,
  formatDateToYMD,
  getTodayDateString,
  isDebtPaid,
} from '../utils/formatters';
import {
  getCashSummary,
  normalizeTxDateYMD,
  isTransactionEffectiveOnOrBefore,
} from '../utils/cashflow';
import {
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Plus,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Edit2,
  HandCoins,
  RotateCcw,
  CalendarRange,
  Sparkles,
} from 'lucide-react';
import { NavTab } from './Header';
import { ConfirmModal } from './ConfirmModal';
import { BankLogo } from './BankLogo';

interface DashboardProps {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  debts?: DebtRecord[];
  healthScore: FinancialHealthScore;
  isPrivacyMode?: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenNewTransaction: (defaultDate?: string) => void;
  onSelectTransaction?: (tx: Transaction) => void;
  onAddNewAccount?: () => void;
  onEditAccount?: (account: Account) => void;
  onDeleteAccount?: (accountId: string, deleteLinkedTransactions?: boolean) => void;
  onResetAccountBalance?: (accountId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  accounts,
  transactions,
  budgets,
  goals,
  debts = [],
  healthScore,
  isPrivacyMode = false,
  onNavigate,
  onOpenNewTransaction,
  onSelectTransaction,
  onAddNewAccount,
  onEditAccount,
  onDeleteAccount,
  onResetAccountBalance,
}) => {
  const [timeRange, setTimeRange] = useState<'all' | 'this_week' | 'this_month' | 'last_30_days' | 'this_year'>('this_month');
  const [chartView, setChartView] = useState<'area' | 'bar'>('area');
  const [chartTimeRange, setChartTimeRange] = useState<'week' | 'month' | 'year'>('month');
  const [chartOffset, setChartOffset] = useState<number>(0);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(null);
  const [accountToReset, setAccountToReset] = useState<Account | null>(null);
  const [hoveredChartDay, setHoveredChartDay] = useState<{
    key: string;
    dateStr: string;
    label: string;
    fullLabel: string;
    income: number;
    expense: number;
    net: number;
    txCount: number;
  } | null>(null);

  // Helper for masking amounts if privacy mode is on
  const formatMoney = (amount: number, isShort = false) => {
    if (isPrivacyMode) {
      return 'Rp ••••••••';
    }
    return isShort ? formatRupiahShort(amount) : formatRupiah(amount);
  };

  // Dynamic greeting based on current time
  const dynamicGreeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }, []);

  // Today Date formatted in Indonesian
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const todayStr = getTodayDateString();

  // Total Net Worth (Assets across all accounts effective through today)
  const totalNetWorth = useMemo(() => {
    return accounts.reduce((sum, acc) => sum + acc.balance, 0);
  }, [accounts]);

  // Running Balance / Sisa Kas Berjalan (effective through today)
  const cashSummary = useMemo(() => {
    return getCashSummary(transactions, 0, todayStr);
  }, [transactions, todayStr]);

  // Debt & Receivable Stats
  const debtStats = useMemo(() => {
    const totalPayable = debts
      .filter((d) => (d.type === 'payable' || d.type === 'installment' || d.isInstallment) && !isDebtPaid(d))
      .reduce((sum, d) => sum + d.remainingAmount, 0);

    const totalReceivable = debts
      .filter((d) => d.type === 'receivable' && !isDebtPaid(d))
      .reduce((sum, d) => sum + d.remainingAmount, 0);

    const activeCount = debts.filter((d) => !isDebtPaid(d)).length;

    const urgentList = debts.filter((d) => {
      if (isDebtPaid(d) || !d.dueDate) return false;
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const due = new Date(d.dueDate);
      const diff = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return diff <= 7;
    });

    return { totalPayable, totalReceivable, activeCount, urgentCount: urgentList.length, urgentList };
  }, [debts]);

  // Filter transactions by timeRange AND enforce date <= todayStr so future transactions
  // (e.g., Dec 30 when today is Dec 5) are excluded from Pemasukan, Pengeluaran & Arus Kas Bersih
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoStr = formatDateToYMD(weekAgo);

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 29);
    const thirtyDaysAgoStr = formatDateToYMD(thirtyDaysAgo);

    const currentYearPrefix = todayStr.slice(0, 4);
    const currentMonthPrefix = todayStr.slice(0, 7);

    return transactions.filter((tx) => {
      const txYMD = normalizeTxDateYMD(tx.date);
      if (!txYMD) return true;
      // Always exclude future-dated transactions (> today)
      if (txYMD > todayStr) return false;

      if (timeRange === 'all') return true;
      if (timeRange === 'this_week') return txYMD >= weekAgoStr;
      if (timeRange === 'this_month') return txYMD.startsWith(currentMonthPrefix);
      if (timeRange === 'last_30_days') return txYMD >= thirtyDaysAgoStr;
      if (timeRange === 'this_year') return txYMD.startsWith(currentYearPrefix);
      return true;
    });
  }, [transactions, timeRange, todayStr]);

  // Total Income & Expense in period
  const totalIncome = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [filteredTransactions]);

  const totalExpense = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [filteredTransactions]);

  const incomeCount = useMemo(() => filteredTransactions.filter((t) => t.type === 'income').length, [filteredTransactions]);
  const expenseCount = useMemo(() => filteredTransactions.filter((t) => t.type === 'expense').length, [filteredTransactions]);

  const netCashflow = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netCashflow / totalIncome) * 100)) : 0;

  // Group expenses by category
  const categoryExpenses = useMemo(() => {
    const map = new Map<string, number>();
    filteredTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
      });

    const list = Array.from(map.entries()).map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
    }));

    return list.sort((a, b) => b.amount - a.amount);
  }, [filteredTransactions, totalExpense]);

  // Indonesian Day and Month Reference Tables for Dynamic Cashflow Chart
  const INDO_DAYS_SHORT = useMemo(() => ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], []);
  const INDO_DAYS_FULL = useMemo(() => ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], []);
  const INDO_MONTHS_SHORT = useMemo(() => ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], []);
  const INDO_MONTHS_FULL = useMemo(() => [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ], []);

  // Multi-Timeframe Cash Flow Calculation (Minggu / Bulan / Tahun)
  const { chartSlots, chartPeriodLabel, periodTotalIncome, periodTotalExpense, periodNetCashflow } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const slots: Array<{
      key: string;
      label: string;
      fullLabel: string;
      dateStr: string;
      income: number;
      expense: number;
      net: number;
      txCount: number;
      isHighlighted?: boolean;
    }> = [];

    let periodLabel = '';

    if (chartTimeRange === 'week') {
      // 7 Days View
      const endAnchor = new Date(today);
      endAnchor.setDate(today.getDate() - chartOffset * 7);

      const startAnchor = new Date(endAnchor);
      startAnchor.setDate(endAnchor.getDate() - 6);

      for (let i = 6; i >= 0; i--) {
        const d = new Date(endAnchor);
        d.setDate(endAnchor.getDate() - i);
        const dateStr = formatDateToYMD(d);
        const dayOfWeek = INDO_DAYS_SHORT[d.getDay()];
        const dayFull = INDO_DAYS_FULL[d.getDay()];
        const dayNum = d.getDate();
        const monthShort = INDO_MONTHS_SHORT[d.getMonth()];
        const monthFull = INDO_MONTHS_FULL[d.getMonth()];
        const year = d.getFullYear();

        slots.push({
          key: dateStr,
          label: `${dayOfWeek} ${dayNum}`,
          fullLabel: `${dayFull}, ${dayNum} ${monthFull} ${year}`,
          dateStr,
          income: 0,
          expense: 0,
          net: 0,
          txCount: 0,
          isHighlighted: dateStr === formatDateToYMD(today),
        });
      }

      const sDay = startAnchor.getDate();
      const sMonth = INDO_MONTHS_SHORT[startAnchor.getMonth()];
      const eDay = endAnchor.getDate();
      const eMonth = INDO_MONTHS_SHORT[endAnchor.getMonth()];
      const eYear = endAnchor.getFullYear();
      periodLabel = `${sDay} ${sMonth} – ${eDay} ${eMonth} ${eYear} (7 Hari)`;

      const slotsMap = new Map(slots.map((s) => [s.dateStr, s]));
      transactions.forEach((tx) => {
        const dKey = tx.date ? tx.date.split('T')[0] : '';
        const item = slotsMap.get(dKey);
        if (item) {
          if (tx.type === 'income') item.income += tx.amount;
          if (tx.type === 'expense') item.expense += tx.amount;
          item.txCount += 1;
          item.net = item.income - item.expense;
        }
      });
    } else if (chartTimeRange === 'month') {
      // 30 Days View
      const endAnchor = new Date(today);
      endAnchor.setDate(today.getDate() - chartOffset * 30);

      const startAnchor = new Date(endAnchor);
      startAnchor.setDate(endAnchor.getDate() - 29);

      for (let i = 29; i >= 0; i--) {
        const d = new Date(endAnchor);
        d.setDate(endAnchor.getDate() - i);
        const dateStr = formatDateToYMD(d);
        const dayOfWeek = INDO_DAYS_SHORT[d.getDay()];
        const dayFull = INDO_DAYS_FULL[d.getDay()];
        const dayNum = d.getDate();
        const monthShort = INDO_MONTHS_SHORT[d.getMonth()];
        const monthFull = INDO_MONTHS_FULL[d.getMonth()];
        const year = d.getFullYear();

        slots.push({
          key: dateStr,
          label: `${dayNum} ${monthShort}`,
          fullLabel: `${dayFull}, ${dayNum} ${monthFull} ${year}`,
          dateStr,
          income: 0,
          expense: 0,
          net: 0,
          txCount: 0,
          isHighlighted: dateStr === formatDateToYMD(today),
        });
      }

      const sDay = startAnchor.getDate();
      const sMonth = INDO_MONTHS_SHORT[startAnchor.getMonth()];
      const eDay = endAnchor.getDate();
      const eMonth = INDO_MONTHS_SHORT[endAnchor.getMonth()];
      const eYear = endAnchor.getFullYear();
      periodLabel = `${sDay} ${sMonth} – ${eDay} ${eMonth} ${eYear} (30 Hari)`;

      const slotsMap = new Map(slots.map((s) => [s.dateStr, s]));
      transactions.forEach((tx) => {
        const dKey = tx.date ? tx.date.split('T')[0] : '';
        const item = slotsMap.get(dKey);
        if (item) {
          if (tx.type === 'income') item.income += tx.amount;
          if (tx.type === 'expense') item.expense += tx.amount;
          item.txCount += 1;
          item.net = item.income - item.expense;
        }
      });
    } else {
      // 12 Months of Year View
      const targetYear = today.getFullYear() - chartOffset;
      periodLabel = `Tahun ${targetYear} (12 Bulan)`;

      for (let m = 0; m < 12; m++) {
        const monthShort = INDO_MONTHS_SHORT[m];
        const monthFull = INDO_MONTHS_FULL[m];
        slots.push({
          key: `${targetYear}-${String(m + 1).padStart(2, '0')}`,
          label: monthShort,
          fullLabel: `${monthFull} ${targetYear}`,
          dateStr: `${targetYear}-${String(m + 1).padStart(2, '0')}`,
          income: 0,
          expense: 0,
          net: 0,
          txCount: 0,
          isHighlighted: targetYear === today.getFullYear() && m === today.getMonth(),
        });
      }

      transactions.forEach((tx) => {
        const txYMD = normalizeTxDateYMD(tx.date);
        if (!txYMD || txYMD > todayStr) return;
        const [yStr, mStr] = txYMD.split('-');
        const txYear = parseInt(yStr, 10);
        const txMonth = parseInt(mStr, 10) - 1;
        if (txYear === targetYear && slots[txMonth]) {
          if (tx.type === 'income') slots[txMonth].income += tx.amount;
          if (tx.type === 'expense') slots[txMonth].expense += tx.amount;
          slots[txMonth].txCount += 1;
          slots[txMonth].net = slots[txMonth].income - slots[txMonth].expense;
        }
      });
    }

    const totalInc = slots.reduce((sum, s) => sum + s.income, 0);
    const totalExp = slots.reduce((sum, s) => sum + s.expense, 0);
    const netCash = totalInc - totalExp;

    return {
      chartSlots: slots,
      chartPeriodLabel: periodLabel,
      periodTotalIncome: totalInc,
      periodTotalExpense: totalExp,
      periodNetCashflow: netCash,
    };
  }, [chartTimeRange, chartOffset, transactions, todayStr, INDO_DAYS_SHORT, INDO_DAYS_FULL, INDO_MONTHS_SHORT, INDO_MONTHS_FULL]);

  // Max value for chart scaling
  const maxChartValue = useMemo(() => {
    const max = Math.max(...chartSlots.map((d) => Math.max(d.income, d.expense)), 500000);
    return max * 1.18;
  }, [chartSlots]);

  // Burn Rate calculations
  const daysInMonth = 31;
  const currentDay = new Date().getDate();
  const remainingDays = Math.max(1, daysInMonth - currentDay);
  const avgDailyExpense = currentDay > 0 ? Math.round(totalExpense / currentDay) : 0;

  // Category Colors
  const CATEGORY_COLORS: Record<string, string> = {
    'Makanan & Minuman': '#F97316',
    'Belanja & Groceries': '#3B82F6',
    'Transportasi': '#6366F1',
    'Tagihan & Utilitas': '#EF4444',
    'Hiburan & Rekreasi': '#8B5CF6',
    'Kesehatan & Farmasi': '#EC4899',
    'Kebutuhan Rumah': '#10B981',
    'Pendidikan & Kerja': '#06B6D4',
    'Investasi & Tabungan': '#14B8A6',
    'Lain-lain': '#64748B',
  };

  const getCategoryColor = (cat: string) => CATEGORY_COLORS[cat] || '#94A3B8';

  return (
    <div className="space-y-6 pb-12">
      {/* Clean Page Header & Period Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {dynamicGreeting}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span>{todayFormatted}</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>{accounts.length} akun aktif</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={
                netCashflow >= 0
                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                  : 'text-rose-600 dark:text-rose-400 font-medium'
              }
            >
              {netCashflow >= 0 ? 'Surplus' : 'Defisit'}{' '}
              <span className="font-mono tabular-nums">
                {netCashflow >= 0 ? '+' : ''}
                {formatMoney(netCashflow, true)}
              </span>
            </span>
          </div>
        </div>

        {/* Segmented Period Filter */}
        <div className="inline-flex items-center gap-0.5 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80 self-start lg:self-auto overflow-x-auto max-w-full">
          {(
            [
              { id: 'this_week', label: 'Minggu Ini' },
              { id: 'this_month', label: 'Bulan Ini' },
              { id: 'last_30_days', label: '30 Hari' },
              { id: 'this_year', label: 'Tahun Ini' },
              { id: 'all', label: 'Semua' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTimeRange(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                timeRange === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified 4-Column Metric Strip */}
      <div className="fintech-card rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        {/* Metric 1: Total Net Worth */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Kekayaan Bersih
          </span>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-mono tabular-nums truncate">
              {formatMoney(totalNetWorth)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>{accounts.length} akun</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Sisa kas{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {formatMoney(cashSummary.currentSisaKas, true)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Metric 2: Total Income */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pemasukan
          </span>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight font-mono tabular-nums truncate">
              +{formatMoney(totalIncome)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {incomeCount} transaksi masuk
            </div>
          </div>
        </div>

        {/* Metric 3: Total Expense */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pengeluaran
          </span>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 tracking-tight font-mono tabular-nums truncate">
              -{formatMoney(totalExpense)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>{expenseCount} transaksi</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-mono tabular-nums">~{formatMoney(avgDailyExpense, true)}/hari</span>
            </div>
          </div>
        </div>

        {/* Metric 4: Net Cashflow */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Arus Kas Bersih
          </span>
          <div className="mt-2.5">
            <div
              className={`text-2xl font-bold tracking-tight font-mono tabular-nums truncate ${
                netCashflow >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {netCashflow >= 0 ? '+' : ''}
              {formatMoney(netCashflow)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>Rasio simpan {savingsRate}%</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span
                className={
                  netCashflow >= 0
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-rose-600 dark:text-rose-400 font-medium'
                }
              >
                {netCashflow >= 0 ? 'Surplus' : 'Defisit'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Debt & Receivable Inline Notice */}
      {(debtStats.totalPayable > 0 || debtStats.totalReceivable > 0) && (
        <div className="fintech-card rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
              <HandCoins className="w-4 h-4 text-slate-400" />
              Hutang & Piutang
            </span>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              Hutang{' '}
              <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {formatMoney(debtStats.totalPayable)}
              </strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              Piutang{' '}
              <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatMoney(debtStats.totalReceivable)}
              </strong>
            </span>
            {debtStats.urgentCount > 0 && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  {debtStats.urgentCount} jatuh tempo dekat
                </span>
              </>
            )}
          </div>

          <button
            onClick={() => onNavigate('debts')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1 self-start sm:self-auto shrink-0 cursor-pointer"
          >
            <span>Lihat rincian</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick Navigation Strip to Dedicated Forecast & AI Consultant Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('forecast')}
          className="fintech-card px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <CalendarRange className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Kalender Kas & Proyeksi Harian
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Pantau estimasi sisa kas harian, tagihan & jadwal cicilan
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('advisor')}
          className="fintech-card px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Konsultan & Rekomendasi Keuangan AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Audit alokasi gaji, dana darurat & konsultasi strategi personal
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 shrink-0" />
        </button>
      </div>

      {/* Main Dynamic Charts & Category Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Cashflow Dynamic Chart */}
        <div className="lg:col-span-2 fintech-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-col gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  {chartTimeRange === 'week' && 'Arus Kas Mingguan'}
                  {chartTimeRange === 'month' && 'Arus Kas Bulanan'}
                  {chartTimeRange === 'year' && 'Arus Kas Tahunan'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {chartPeriodLabel}
                </p>
              </div>

              {/* Action Controls: Navigation & Time Selector */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Period Navigator */}
                <div className="flex items-center gap-0.5 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                  <button
                    onClick={() => setChartOffset((prev) => prev + 1)}
                    className="p-1 rounded-md text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    title="Periode sebelumnya"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {chartOffset !== 0 && (
                    <button
                      onClick={() => setChartOffset(0)}
                      className="px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                      title="Kembali ke periode saat ini"
                    >
                      Saat Ini
                    </button>
                  )}
                  <button
                    onClick={() => setChartOffset((prev) => Math.max(0, prev - 1))}
                    disabled={chartOffset === 0}
                    className={`p-1 rounded-md transition-colors ${
                      chartOffset === 0
                        ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 cursor-pointer'
                    }`}
                    title="Periode selanjutnya"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Time Range Selector: Minggu, Bulan, Tahun */}
                <div className="flex items-center bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                  {(
                    [
                      { id: 'week', label: 'Minggu' },
                      { id: 'month', label: 'Bulan' },
                      { id: 'year', label: 'Tahun' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setChartTimeRange(item.id);
                        setChartOffset(0);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                        chartTimeRange === item.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Chart Mode Toggle */}
                <div className="flex items-center bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
                  <button
                    onClick={() => setChartView('area')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      chartView === 'area'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Kurva
                  </button>
                  <button
                    onClick={() => setChartView('bar')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                      chartView === 'bar'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Batang
                  </button>
                </div>
              </div>
            </div>

            {/* Clean Inline Period Summary Row (No Nested Box) */}
            <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800 pt-1">
              <div className="pr-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>Masuk</span>
                </div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5 truncate">
                  +{formatMoney(periodTotalIncome, true)}
                </div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  <span>Keluar</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-0.5 truncate">
                  -{formatMoney(periodTotalExpense, true)}
                </div>
              </div>
              <div className="pl-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Bersih
                </div>
                <div
                  className={`text-sm font-bold font-mono tabular-nums mt-0.5 truncate ${
                    periodNetCashflow >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {periodNetCashflow >= 0 ? `+${formatMoney(periodNetCashflow, true)}` : formatMoney(periodNetCashflow, true)}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Chart Container */}
          <div className="mt-4 w-full h-64 relative">
            {hoveredChartDay && (
              <div className="absolute top-1 right-2 z-20 bg-slate-900/95 backdrop-blur-md text-white text-xs p-2.5 rounded-xl shadow-xl border border-slate-700 animate-in fade-in flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pointer-events-none">
                <div className="flex items-center gap-1.5 font-bold text-slate-200">
                  <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{hoveredChartDay.fullLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold font-mono">+{formatMoney(hoveredChartDay.income)}</span>
                  <span className="text-indigo-400 font-bold font-mono">-{formatMoney(hoveredChartDay.expense)}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] ${
                      hoveredChartDay.net >= 0
                        ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                        : 'bg-rose-950/80 text-rose-300 border border-rose-800/80'
                    }`}
                  >
                    {hoveredChartDay.net >= 0 ? `+${formatMoney(hoveredChartDay.net, true)}` : formatMoney(hoveredChartDay.net, true)}
                  </span>
                </div>
              </div>
            )}

            <svg className="w-full h-full" viewBox="0 0 700 240" preserveAspectRatio="none">
              <defs>
                <linearGradient id="incomeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="expenseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[15, 70, 125, 180].map((y, idx) => (
                <g key={idx}>
                  <line
                    x1="45"
                    y1={y}
                    x2="690"
                    y2={y}
                    stroke="#F1F5F9"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                    className="dark:stroke-slate-800"
                  />
                  <text x="40" y={y + 3.5} fill="#94A3B8" fontSize="10" fontWeight="600" textAnchor="end">
                    {formatMoney(maxChartValue * ((180 - y) / 165), true)}
                  </text>
                </g>
              ))}

              {/* Area Curve View */}
              {chartView === 'area' && (
                <>
                  {/* Income Area & Line */}
                  {(() => {
                    const totalSlots = chartSlots.length;
                    const slotWidth = 635 / (totalSlots - 1 || 1);
                    const points = chartSlots.map((d, i) => {
                      const x = 50 + i * slotWidth;
                      const y = 180 - (maxChartValue > 0 ? (d.income / maxChartValue) * 165 : 0);
                      return `${x},${y}`;
                    });
                    const dLine = `M ${points.join(' L ')}`;
                    const dArea = `M 50,180 L ${points.join(' L ')} L ${50 + (totalSlots - 1) * slotWidth},180 Z`;

                    return (
                      <g>
                        <path d={dArea} fill="url(#incomeAreaGrad)" />
                        <path d={dLine} fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
                      </g>
                    );
                  })()}

                  {/* Expense Area & Line */}
                  {(() => {
                    const totalSlots = chartSlots.length;
                    const slotWidth = 635 / (totalSlots - 1 || 1);
                    const points = chartSlots.map((d, i) => {
                      const x = 50 + i * slotWidth;
                      const y = 180 - (maxChartValue > 0 ? (d.expense / maxChartValue) * 165 : 0);
                      return `${x},${y}`;
                    });
                    const dLine = `M ${points.join(' L ')}`;
                    const dArea = `M 50,180 L ${points.join(' L ')} L ${50 + (totalSlots - 1) * slotWidth},180 Z`;

                    return (
                      <g>
                        <path d={dArea} fill="url(#expenseAreaGrad)" />
                        <path d={dLine} fill="none" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
                      </g>
                    );
                  })()}
                </>
              )}

              {/* Bar or Points Rendering & Hover Zones */}
              {chartSlots.map((day, idx) => {
                const totalSlots = chartSlots.length;
                const slotWidth = 635 / totalSlots;
                const xBase = 50 + idx * slotWidth;

                // Adjust bar sizes by timeframe
                let barW = 14;
                let barGap = 3;
                if (chartTimeRange === 'week') {
                  barW = 18;
                  barGap = 4;
                } else if (chartTimeRange === 'month') {
                  barW = 6.5;
                  barGap = 2;
                } else {
                  barW = 14;
                  barGap = 3;
                }

                const barGroupWidth = barW * 2 + barGap;
                const barStartX = xBase + Math.max(0, (slotWidth - barGroupWidth) / 2);

                const incomeH = maxChartValue > 0 ? (day.income / maxChartValue) * 165 : 0;
                const expenseH = maxChartValue > 0 ? (day.expense / maxChartValue) * 165 : 0;

                const incomeY = 180 - incomeH;
                const expenseY = 180 - expenseH;

                const isHovered = hoveredChartDay?.key === day.key;

                // Determine whether to show x-axis label to prevent overlap
                let shouldShowLabel = true;
                if (chartTimeRange === 'month') {
                  // In 30 days view, show every 5 days + the first and last day
                  shouldShowLabel = idx % 5 === 0 || idx === totalSlots - 1;
                }

                return (
                  <g
                    key={`chart-slot-${day.key}-${idx}`}
                    onMouseEnter={() => setHoveredChartDay(day)}
                    onMouseLeave={() => setHoveredChartDay(null)}
                    className="cursor-pointer"
                  >
                    {/* Hover Highlight Column Background */}
                    {isHovered && (
                      <rect
                        x={xBase}
                        y={15}
                        width={slotWidth}
                        height={165}
                        fill="currentColor"
                        className="text-slate-200/50 dark:text-slate-800/40"
                        rx="4"
                      />
                    )}

                    {chartView === 'bar' ? (
                      <>
                        {incomeH > 0 && (
                          <rect
                            x={barStartX}
                            y={incomeY}
                            width={barW}
                            height={incomeH}
                            fill="#10B981"
                            rx={chartTimeRange === 'month' ? 2 : 4}
                            className={`transition-all ${isHovered ? 'opacity-100' : 'hover:opacity-90'}`}
                          />
                        )}
                        {expenseH > 0 && (
                          <rect
                            x={barStartX + barW + barGap}
                            y={expenseY}
                            width={barW}
                            height={expenseH}
                            fill="#6366F1"
                            rx={chartTimeRange === 'month' ? 2 : 4}
                            className={`transition-all ${isHovered ? 'opacity-100' : 'hover:opacity-90'}`}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        {/* Interactive Dot for Area Curve */}
                        <circle
                          cx={50 + idx * (635 / (totalSlots - 1 || 1))}
                          cy={incomeY}
                          r={isHovered ? 5.5 : day.income > 0 ? (chartTimeRange === 'month' ? 2.5 : 3.5) : 0}
                          fill="#10B981"
                          stroke={isHovered ? '#ffffff' : 'none'}
                          strokeWidth={isHovered ? 2 : 0}
                          className="transition-all"
                        />
                        <circle
                          cx={50 + idx * (635 / (totalSlots - 1 || 1))}
                          cy={expenseY}
                          r={isHovered ? 5.5 : day.expense > 0 ? (chartTimeRange === 'month' ? 2.5 : 3.5) : 0}
                          fill="#6366F1"
                          stroke={isHovered ? '#ffffff' : 'none'}
                          strokeWidth={isHovered ? 2 : 0}
                          className="transition-all"
                        />
                      </>
                    )}

                    {/* Transparent Full-Height Overlay for smooth hover targeting */}
                    <rect
                      x={xBase}
                      y={0}
                      width={slotWidth}
                      height={185}
                      fill="transparent"
                    />

                    {/* X-Axis Period Label */}
                    {shouldShowLabel && (
                      <text
                        x={xBase + slotWidth / 2}
                        y="205"
                        fill={isHovered ? '#4F46E5' : '#64748B'}
                        fontSize="10"
                        fontWeight={isHovered || day.isHighlighted ? 'bold' : '600'}
                        textAnchor="middle"
                      >
                        {day.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Base Axis Line */}
              <line x1="45" y1="180" x2="690" y2="180" stroke="#E2E8F0" strokeWidth="1.5" className="dark:stroke-slate-700" />
            </svg>
          </div>

          {/* Footer Metrics */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3 text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <span>
                {chartTimeRange === 'year' ? 'Rata-rata pengeluaran:' : 'Rata-rata harian:'}
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold font-mono tabular-nums">
                {formatMoney(
                  chartTimeRange === 'year'
                    ? Math.round(periodTotalExpense / 12)
                    : Math.round(periodTotalExpense / (chartSlots.length || 1))
                )}{' '}
                / {chartTimeRange === 'year' ? 'bln' : 'hari'}
              </span>
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {chartPeriodLabel}
            </div>
          </div>
        </div>

        {/* Right 1 Col: Category Breakdown */}
        <div className="fintech-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Alokasi Pengeluaran
              </h2>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {categoryExpenses.length} kategori
              </span>
            </div>

            {/* Category Donut Representation */}
            <div className="mt-5 flex items-center justify-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  {categoryExpenses.map((cat, idx) => {
                    const prevSum = categoryExpenses
                      .slice(0, idx)
                      .reduce((acc, c) => acc + c.percentage, 0);
                    const strokeDasharray = `${cat.percentage} ${100 - cat.percentage}`;
                    const strokeDashoffset = -prevSum;

                    return (
                      <circle
                        key={cat.category}
                        cx="50"
                        cy="50"
                        r="38"
                        fill="transparent"
                        stroke={getCategoryColor(cat.category)}
                        strokeWidth="13"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-opacity hover:opacity-80 cursor-pointer"
                        pathLength="100"
                        onClick={() =>
                          setActiveCategoryFilter(
                            activeCategoryFilter === cat.category ? null : cat.category
                          )
                        }
                      />
                    );
                  })}
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                    Total Keluar
                  </span>
                  <span className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {formatMoney(totalExpense, true)}
                  </span>
                </div>
              </div>
            </div>

            {/* Category List */}
            <div className="mt-5 space-y-1 max-h-52 overflow-y-auto pr-1">
              {categoryExpenses.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Belum ada pengeluaran tercatat
                </div>
              ) : (
                categoryExpenses.map((cat) => (
                  <div
                    key={cat.category}
                    onClick={() =>
                      setActiveCategoryFilter(
                        activeCategoryFilter === cat.category ? null : cat.category
                      )
                    }
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors text-xs ${
                      activeCategoryFilter === cat.category
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getCategoryColor(cat.category) }}
                      />
                      <span className="text-slate-700 dark:text-slate-300 truncate font-medium">
                        {cat.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatMoney(cat.amount, true)}
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 w-7 text-right">
                        {cat.percentage}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigate('budgets')}
            className="mt-4 w-full py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl transition-colors text-center cursor-pointer flex items-center justify-center gap-1"
          >
            <span>Kelola Anggaran</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 3: Accounts & Financial Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Accounts & Wallets Preview */}
        <div className="lg:col-span-2 fintech-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Rekening & Dompet Utama
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {accounts.length} rekening aktif · Saldo efektif hingga hari ini
              </p>
            </div>
            <div className="flex items-center gap-3">
              {onAddNewAccount && (
                <button
                  onClick={onAddNewAccount}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              )}
              <button
                onClick={() => onNavigate('accounts')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>Semua Rekening</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {accounts.length === 0 ? (
            <div className="mt-5 p-8 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center flex flex-col items-center justify-center">
              <Wallet className="w-6 h-6 text-slate-400 mb-2" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Belum Ada Rekening Terdaftar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                Tambahkan rekening bank, dompet digital, atau kas tunai untuk mulai mencatat.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {accounts.slice(0, 6).map((acc) => {
                const percentOfTotal =
                  totalNetWorth > 0 ? Math.round((acc.balance / totalNetWorth) * 100) : 0;

                return (
                  <div
                    key={acc.id}
                    className="group p-4 rounded-xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BankLogo provider={acc.provider} name={acc.name} size="md" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {acc.name}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono truncate">
                            {acc.accountNumberMasked}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {onResetAccountBalance && acc.balance !== 0 && (
                          <button
                            onClick={() => setAccountToReset(acc)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                            title="Reset Saldo ke Rp 0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onEditAccount && (
                          <button
                            onClick={() => onEditAccount(acc)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                            title="Edit Akun"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-baseline justify-between gap-2">
                      <div className="text-base font-bold text-slate-900 dark:text-white font-mono tabular-nums truncate">
                        {formatMoney(acc.balance)}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums shrink-0">
                        {percentOfTotal}%
                      </div>
                    </div>

                    <div className="w-full bg-slate-200/70 dark:bg-slate-800 h-1 rounded-full mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, percentOfTotal))}%`, backgroundColor: acc.color || '#4F46E5' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Financial Health Score (Unified Calm Surface) */}
        <div className="fintech-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  Kesehatan Finansial
                </h2>
              </div>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {healthScore.status}
              </span>
            </div>

            {/* Score Ring */}
            <div className="mt-5 flex items-center gap-4">
              <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-100 dark:text-slate-800"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-emerald-500 dark:text-emerald-400"
                    strokeDasharray={`${healthScore.score}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {healthScore.score}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <div className="text-slate-500 dark:text-slate-400">
                  Rasio Tabungan:{' '}
                  <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {healthScore.savingsRate}%
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Dana Darurat:{' '}
                  <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {healthScore.emergencyFundMonths} bln
                  </span>
                </div>
              </div>
            </div>

            {/* Recommendations */}
            <div className="mt-5 space-y-2.5">
              <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Rekomendasi
              </div>
              {healthScore.insights.slice(0, 2).map((tip, i) => (
                <div
                  key={i}
                  className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onNavigate('advisor')}
            className="mt-5 w-full py-2.5 px-3 text-xs font-semibold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 rounded-lg transition-colors text-center cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Konsultan & Rekomendasi AI</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 4: Recent Transactions Feed */}
      <div className="fintech-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              Transaksi Terkini
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mutasi kas terbaru
            </p>
          </div>
          <button
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Semua ({transactions.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-1 divide-y divide-slate-100 dark:divide-slate-800/80">
          {transactions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Belum ada aktivitas transaksi. Klik "Catat" untuk menambahkan transaksi pertama.
            </div>
          ) : (
            transactions.slice(0, 6).map((tx) => {
              const acc = accounts.find((a) => a.id === tx.accountId);
              const isExpense = tx.type === 'expense';
              const isIncome = tx.type === 'income';

              return (
                <div
                  key={tx.id}
                  onClick={() => onSelectTransaction?.(tx)}
                  className="py-3 flex items-center justify-between hover:bg-slate-50/70 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-xl transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isExpense
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                          : isIncome
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isExpense ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : isIncome ? (
                        <ArrowDownRight className="w-4 h-4" />
                      ) : (
                        <TrendingUp className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {tx.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{formatDateIndo(tx.date)}</span>
                        {!isTransactionEffectiveOnOrBefore(tx, todayStr) && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-amber-600 dark:text-amber-400 font-medium">Terjadwal</span>
                          </>
                        )}
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span>{tx.category}</span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <BankLogo provider={acc?.provider} name={acc?.name} size="xs" />
                          <span className="truncate">{acc?.name || 'Rekening'}</span>
                        </span>
                        {tx.source === 'ai_chat' && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400">AI Chat</span>
                          </>
                        )}
                        {tx.source === 'receipt_scan' && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-indigo-600 dark:text-indigo-400">Scan OCR</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 ml-3">
                    <div
                      className={`text-xs font-bold font-mono tabular-nums ${
                        isExpense
                          ? 'text-rose-600 dark:text-rose-400'
                          : isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isExpense ? '-' : isIncome ? '+' : ''}
                      {formatMoney(tx.amount)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Reset Account Balance Confirm Modal */}
      <ConfirmModal
        isOpen={!!accountToReset}
        title="Kosongkan Saldo Akun?"
        message={
          accountToReset
            ? `Apakah Anda yakin ingin mereset saldo akun "${accountToReset.name}" (${formatRupiah(
                accountToReset.balance
              )}) menjadi Rp 0?`
            : ''
        }
        confirmText="Ya, Reset Saldo"
        cancelText="Batal"
        variant="warning"
        icon="alert"
        onConfirm={() => {
          if (accountToReset && onResetAccountBalance) {
            onResetAccountBalance(accountToReset.id);
            setAccountToReset(null);
          }
        }}
        onClose={() => setAccountToReset(null)}
      />
    </div>
  );
};
