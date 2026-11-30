import React, { useState, useMemo, useEffect } from 'react';
import {
  Account,
  Transaction,
  DebtRecord,
  Budget,
} from '../types/finance';
import {
  formatRupiah,
  formatRupiahShort,
  formatDateIndo,
  formatDateFull,
  getTodayDateString,
} from '../utils/formatters';
import {
  computeCalendarCashflow,
  CalendarCashBasis,
  ScheduledDebtItem,
  getCalendarCashBasisPreference,
  setCalendarCashBasisPreference,
} from '../utils/calendarCashflow';
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  CheckCircle2,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  Receipt,
  Plus,
  X,
  Check,
} from 'lucide-react';

export type { ScheduledDebtItem };

interface CashForecastCalendarProps {
  accounts: Account[];
  transactions: Transaction[];
  debts?: DebtRecord[];
  budgets?: Budget[];
  isPrivacyMode?: boolean;
  onOpenNewTransaction?: (defaultDate?: string) => void;
  onSelectTransaction?: (tx: Transaction) => void;
  onNavigateToDebts?: () => void;
}

export const CashForecastCalendar: React.FC<CashForecastCalendarProps> = ({
  accounts,
  transactions,
  debts = [],
  budgets = [],
  isPrivacyMode = false,
  onOpenNewTransaction,
  onSelectTransaction,
  onNavigateToDebts,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => getTodayDateString(), []);

  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(todayStr);
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [cashBasis, setCashBasis] = useState<CalendarCashBasis>(() =>
    getCalendarCashBasisPreference()
  );

  useEffect(() => {
    const onBasisChanged = (e: Event) => {
      const custom = e as CustomEvent<CalendarCashBasis>;
      if (custom.detail === 'cashflow' || custom.detail === 'accounts') {
        setCashBasis(custom.detail);
      }
    };
    window.addEventListener('arthasmart-cash-basis-changed', onBasisChanged);
    return () => window.removeEventListener('arthasmart-cash-basis-changed', onBasisChanged);
  }, []);

  const handleChangeBasis = (next: CalendarCashBasis) => {
    setCashBasis(next);
    setCalendarCashBasisPreference(next);
  };

  // Helper for masking amounts if privacy mode is on
  const formatMoney = (amount: number, isShort = false) => {
    if (isPrivacyMode) {
      return 'Rp ••••••••';
    }
    return isShort ? formatRupiahShort(amount) : formatRupiah(amount);
  };

  // Unified cashflow engine shared with PaymentCalendar (zero mismatch)
  const calendarData = useMemo(() => {
    return computeCalendarCashflow({
      accounts,
      transactions,
      debts,
      year: currentYear,
      month: currentMonth,
      basis: cashBasis,
      todayStr,
    });
  }, [accounts, transactions, debts, currentYear, currentMonth, cashBasis, todayStr]);

  const monthSummary = calendarData.monthSummary;

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDateStr(todayStr);
  };

  // Month and Year Label
  const monthName = useMemo(() => {
    const d = new Date(currentYear, currentMonth, 1);
    return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [currentYear, currentMonth]);

  // Selected Day Details
  const selectedDayData = useMemo(() => {
    if (!selectedDateStr) return null;
    return calendarData.dayMap.get(selectedDateStr) || null;
  }, [selectedDateStr, calendarData.dayMap]);

  const weekDayLabels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  return (
    <div id="cash-forecast-calendar-section" className="fintech-card rounded-2xl p-5 sm:p-6 space-y-5">
      {/* 1. Header & Navigation Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
            Kalender Sisa Kas & Jadwal Cicilan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl mt-0.5">
            {cashBasis === 'cashflow'
              ? 'Acuan Sisa Kas Mutasi (Pemasukan - Pengeluaran) beserta jadwal tagihan belum dibayar.'
              : 'Acuan total Saldo Akun saat ini beserta mutasi dan jadwal tagihan belum dibayar.'}
          </p>
        </div>

        {/* Month Navigator & Mode Switchers */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Basis Saldo Switcher (Synced across calendars) */}
          <div
            className="flex items-center bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
            title="Pilih acuan perhitungan sisa kas di kalender"
          >
            <button
              type="button"
              onClick={() => handleChangeBasis('cashflow')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                cashBasis === 'cashflow'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sisa Kas
            </button>
            <button
              type="button"
              onClick={() => handleChangeBasis('accounts')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                cashBasis === 'accounts'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Saldo Akun
            </button>
          </div>

          {/* Month Controller */}
          <div className="flex items-center bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <button
              id="calendar-prev-month-btn"
              onClick={handlePrevMonth}
              className="p-1 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-slate-900 dark:text-white min-w-[120px] text-center capitalize">
              {monthName}
            </span>
            <button
              id="calendar-next-month-btn"
              onClick={handleNextMonth}
              className="p-1 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Bulan Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Jump to Today button */}
          <button
            id="calendar-today-btn"
            onClick={handleJumpToToday}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer"
          >
            Hari Ini
          </button>
        </div>
      </div>

      {/* 2. Unified Hairline Month Summary Strip */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
        {/* Metric 1: Sisa Kas Akhir Bulan */}
        <div className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Sisa Kas Akhir Bulan
          </span>
          <div className="mt-1.5">
            <div
              className={`text-base sm:text-lg font-bold font-mono tracking-tight tabular-nums ${
                monthSummary.projectedEndBalance >= 0
                  ? 'text-slate-900 dark:text-white'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatMoney(monthSummary.projectedEndBalance)}
            </div>
            <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              <span>Awal {formatMoney(monthSummary.openingBalance, true)}</span>
              <span>·</span>
              <span
                className={
                  monthSummary.netMonthChange >= 0
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium font-mono tabular-nums'
                    : 'text-rose-600 dark:text-rose-400 font-medium font-mono tabular-nums'
                }
              >
                {monthSummary.netMonthChange >= 0 ? '+' : ''}
                {formatMoney(monthSummary.netMonthChange, true)}
              </span>
            </div>
          </div>
        </div>

        {/* Metric 2: Total Inflow Kas Bulan Ini */}
        <div className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Inflow
          </span>
          <div className="mt-1.5">
            <div className="text-base sm:text-lg font-bold font-mono tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{formatMoney(monthSummary.effectiveInflowMonth)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Aktual {formatMoney(monthSummary.totalIncomeMonth, true)}
              {monthSummary.totalDueReceivablesMonth > 0 && ` + Piutang ${formatMoney(monthSummary.totalDueReceivablesMonth, true)}`}
            </div>
          </div>
        </div>

        {/* Metric 3: Total Outflow & Tagihan Belum Dibayar */}
        <div className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Outflow & Tagihan Sisa
          </span>
          <div className="mt-1.5">
            <div className="text-base sm:text-lg font-bold font-mono tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
              -{formatMoney(monthSummary.effectiveOutflowMonth)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Aktual {formatMoney(monthSummary.totalExpenseMonth, true)}
              {monthSummary.totalDuePayablesMonth > 0 ? ` + Tagihan ${formatMoney(monthSummary.totalDuePayablesMonth, true)}` : ''}
            </div>
            {monthSummary.totalOverduePayablesMonth > 0 && (
              <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                Telat belum bayar: {formatMoney(monthSummary.totalOverduePayablesMonth, true)}
              </div>
            )}
          </div>
        </div>

        {/* Metric 4: Titik Kas Terendah */}
        <div className="p-4 flex flex-col justify-between">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Titik Kas Terendah
          </span>
          <div className="mt-1.5">
            <div className="text-base sm:text-lg font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {calendarData.lowestDay
                ? formatMoney(calendarData.lowestDay.endOfDayCashBalance)
                : formatMoney(calendarData.currentCashBeforeTodayBills)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
              <span>{calendarData.lowestDay ? formatDateIndo(calendarData.lowestDay.dateStr) : '-'}</span>
              {monthSummary.totalPaidPayablesMonth > 0 && (
                <>
                  <span>·</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    {formatMoney(monthSummary.totalPaidPayablesMonth, true)} lunas
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Calendar Grid Representation */}
      <div className="space-y-1.5">
        {/* Day-of-week header */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1">
          {weekDayLabels.map((day, idx) => (
            <div key={day} className={idx >= 5 ? 'text-rose-500/80 dark:text-rose-400/80' : ''}>
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Day Cells */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarData.daysList.map((day, cellIdx) => {
            const isSelected = selectedDateStr === day.dateStr;
            const isPositiveEnd = day.endOfDayCashBalance >= 0;
            const isCriticalLow = day.endOfDayCashBalance < 500000;

            return (
              <div
                key={`cash-cell-${day.dateStr}-${cellIdx}`}
                id={`calendar-cell-${day.dateStr}`}
                onClick={() => {
                  setSelectedDateStr(day.dateStr);
                  setDetailModalOpen(true);
                }}
                className={`min-h-[84px] sm:min-h-[98px] p-2 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between relative select-none ${
                  !day.isCurrentMonth
                    ? 'opacity-35 bg-slate-50/40 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800/40 text-slate-400'
                    : day.isToday
                    ? 'bg-indigo-50/60 dark:bg-indigo-950/35 border-indigo-400 dark:border-indigo-600'
                    : isSelected
                    ? 'bg-white dark:bg-slate-800/80 border-indigo-400 dark:border-indigo-500'
                    : 'bg-white dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                }`}
              >
                {/* Cell Header: Day Number + Status Dots */}
                <div className="flex items-start justify-between">
                  <span
                    className={`text-xs font-semibold font-mono leading-none ${
                      day.isToday
                        ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                        : day.isCurrentMonth
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {day.dayNumber}
                  </span>

                  {/* Subtle Status Indicators */}
                  <div className="flex items-center gap-1">
                    {day.paidPayables.length > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                        title={`${day.paidPayables.length} Cicilan / Tagihan Sudah Terbayar (Lunas)`}
                      />
                    )}
                    {day.duePayables.length > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-rose-500"
                        title={`${day.duePayables.length} Tagihan Belum Dibayar`}
                      />
                    )}
                    {day.dueReceivables.length > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-blue-500"
                        title={`${day.dueReceivables.length} Piutang Masuk`}
                      />
                    )}
                    {day.isLowestBalanceMonthDay && day.isCurrentMonth && (
                      <span
                        className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 leading-none"
                        title="Titik Sisa Kas Terendah Bulan Ini"
                      >
                        Min
                      </span>
                    )}
                  </div>
                </div>

                {/* Daily Inflow / Outflow */}
                <div className="my-1 space-y-0.5 min-h-[20px]">
                  {day.actualIncome > 0 && (
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 truncate leading-tight font-mono tabular-nums">
                      +{formatMoney(day.actualIncome, true)}
                    </div>
                  )}
                  {day.actualExpense > 0 && (
                    <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 truncate leading-tight font-mono tabular-nums">
                      -{formatMoney(day.actualExpense, true)}
                    </div>
                  )}
                  {day.duePayablesAmount > 0 && (
                    <div className="text-[9px] sm:text-[10px] font-medium text-rose-600 dark:text-rose-400 truncate leading-tight font-mono tabular-nums">
                      {day.isPast ? 'Telat' : 'Tagihan'} -{formatMoney(day.duePayablesAmount, true)}
                    </div>
                  )}
                  {day.dueReceivablesAmount > 0 && !day.isPast && (
                    <div className="text-[9px] sm:text-[10px] font-medium text-blue-600 dark:text-blue-400 truncate leading-tight font-mono tabular-nums">
                      Piutang +{formatMoney(day.dueReceivablesAmount, true)}
                    </div>
                  )}
                  {day.actualTransactions.length === 0 && day.duePayablesAmount === 0 && day.paidPayables.length > 0 && (
                    <div className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400 truncate leading-tight font-mono tabular-nums flex items-center gap-0.5">
                      <Check className="w-2.5 h-2.5 shrink-0" />
                      <span>{formatMoney(day.paidPayablesAmount, true)}</span>
                    </div>
                  )}
                </div>

                {/* End-of-day Cash Balance */}
                <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80 mt-auto">
                  <div
                    className={`text-[10px] sm:text-[11px] font-semibold font-mono truncate tracking-tight tabular-nums ${
                      !isPositiveEnd
                        ? 'text-rose-600 dark:text-rose-400'
                        : isCriticalLow
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {formatMoney(day.endOfDayCashBalance, true)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Legend & Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Masuk / Lunas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Tagihan Belum Bayar</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            <span>Hari Ini</span>
          </div>
        </div>

        {onOpenNewTransaction && (
          <button
            id="calendar-add-tx-btn"
            onClick={() => onOpenNewTransaction(selectedDateStr || todayStr)}
            className="px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat di Tanggal Terpilih</span>
          </button>
        )}
      </div>

      {/* 5. Interactive Day Detail Modal */}
      {detailModalOpen && selectedDayData && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain p-3 sm:p-4 md:p-6 bg-slate-950/60 backdrop-blur-xs flex min-h-full items-center justify-center animate-in fade-in duration-150"
          onClick={() => setDetailModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-4xl my-auto rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header (Pinned shrink-0) */}
            <div className="flex items-start justify-between p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
                    {selectedDayData.isPast ? 'Tanggal Lampau' : selectedDayData.isToday ? 'Hari Ini' : 'Terjadwal'}
                  </span>
                  <span>·</span>
                  <span className="font-mono">{selectedDayData.dateStr}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  Rincian Sisa Kas — {formatDateFull(selectedDayData.dateStr)}
                </h3>
              </div>
              <button
                id="close-calendar-detail-modal-btn"
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body (modal-scroll) */}
            <div className="p-5 overflow-y-auto overscroll-contain flex-1 modal-scroll">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Left Column (5 cols): Cash KPI Card & Summary */}
                <div className="md:col-span-5 space-y-4">
                  {/* End of Day Cash KPI */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Sisa Kas Akhir Hari ({cashBasis === 'cashflow' ? 'Sisa Kas' : 'Saldo Akun'})
                      </span>
                      <div
                        className={`text-2xl font-bold font-mono tracking-tight mt-1 tabular-nums ${
                          selectedDayData.endOfDayCashBalance >= 0
                            ? 'text-slate-900 dark:text-white'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(selectedDayData.endOfDayCashBalance)}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                        {selectedDayData.isPast
                          ? 'Berdasarkan mutasi tercatat'
                          : 'Mutasi tercatat + proyeksi tagihan jatuh tempo'}
                      </span>
                    </div>
                    <Wallet className="w-5 h-5 text-slate-400 shrink-0" />
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Saldo Awal Hari:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatMoney(selectedDayData.openingBalance)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Mutasi Transaksi Aktual:</span>
                      <span className={`font-mono font-bold ${selectedDayData.actualNetFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {selectedDayData.actualNetFlow >= 0 ? '+' : ''}{formatMoney(selectedDayData.actualNetFlow)}
                      </span>
                    </div>
                    {!selectedDayData.isPast && (selectedDayData.duePayablesAmount > 0 || selectedDayData.dueReceivablesAmount > 0) && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Jadwal Tagihan/Piutang:</span>
                        <span className={`font-mono font-bold ${(selectedDayData.dueReceivablesAmount - selectedDayData.duePayablesAmount) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {(selectedDayData.dueReceivablesAmount - selectedDayData.duePayablesAmount) >= 0 ? '+' : ''}
                          {formatMoney(selectedDayData.dueReceivablesAmount - selectedDayData.duePayablesAmount)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>Perubahan Bersih Hari Ini:</span>
                      <span className={`font-mono font-bold ${selectedDayData.effectiveBalanceDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {selectedDayData.effectiveBalanceDelta >= 0 ? '+' : ''}{formatMoney(selectedDayData.effectiveBalanceDelta)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 pt-1">
                      {selectedDayData.actualTransactions.length} transaksi riil tercatat, {selectedDayData.duePayables.length} tagihan belum dibayar.
                      {selectedDayData.isPast && selectedDayData.duePayablesAmount > 0 && ' (Tagihan lewat tempo belum dibayar tidak mengurangi saldo hari lampau.)'}
                    </p>
                  </div>
                </div>

                {/* Right Column (7 cols): Transactions & Debts */}
                <div className="md:col-span-7 space-y-4">
                  {/* Actual Transactions on this day */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-indigo-500" />
                        Transaksi Aktual Terdaftar ({selectedDayData.actualTransactions.length})
                      </span>
                      {selectedDayData.actualTransactions.length > 0 && (
                        <span className="text-[11px] font-mono font-bold text-slate-500">
                          Net: {selectedDayData.actualNetFlow >= 0 ? '+' : ''}{formatMoney(selectedDayData.actualNetFlow)}
                        </span>
                      )}
                    </div>

                    {selectedDayData.actualTransactions.length === 0 ? (
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50 text-center text-xs text-slate-400">
                        Tidak ada transaksi tercatat di tanggal ini
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[220px] overflow-y-auto overscroll-contain modal-scroll pr-1">
                        {selectedDayData.actualTransactions.map((tx) => {
                          const isExpense = tx.type === 'expense';
                          const isIncome = tx.type === 'income';
                          return (
                            <div
                              key={tx.id}
                              onClick={() => {
                                onSelectTransaction?.(tx);
                                setDetailModalOpen(false);
                              }}
                              className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                    isExpense
                                      ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                                      : isIncome
                                      ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400'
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
                                <div className="truncate">
                                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {tx.title}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {tx.category} • {tx.paymentMethod || 'Kas'}
                                  </div>
                                </div>
                              </div>
                              <div
                                className={`text-xs font-black font-mono tabular-nums shrink-0 ml-2 ${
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
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Cicilan / Tagihan yang SUDAH DIBAYAR (Lunas) */}
                  {selectedDayData.paidPayables.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Cicilan & Tagihan Sudah Terbayar / Lunas ({selectedDayData.paidPayables.length})
                      </span>

                      <div className="space-y-2 max-h-[160px] overflow-y-auto overscroll-contain modal-scroll pr-1">
                        {selectedDayData.paidPayables.map((item, idx) => (
                          <div
                            key={`paid-item-${item.debt.id}-${idx}`}
                            className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate flex items-center gap-1.5">
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span>{item.title}</span>
                                {item.personName && <span className="text-slate-400">({item.personName})</span>}
                              </div>
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                                {item.isInstallment && item.monthNumber
                                  ? `Cicilan Bulan Ke-${item.monthNumber}/${item.tenorMonths} • Sudah Terbayar`
                                  : 'Sudah Lunas • Tidak Mengurangi Kas Lagi'}
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-2">
                              <div className="text-xs font-black font-mono text-emerald-700 dark:text-emerald-400">
                                {formatMoney(item.amount)}
                              </div>
                              <span className="text-[9px] font-bold bg-emerald-200/60 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded">
                                LUNAS
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Debts & Installments BELUM DIBAYAR (Unpaid Due) */}
                  {(selectedDayData.duePayables.length > 0 || selectedDayData.dueReceivables.length > 0) && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-rose-500" />
                        Jatuh Tempo Belum Dibayar ({selectedDayData.duePayables.length + selectedDayData.dueReceivables.length})
                      </span>

                      <div className="space-y-2 max-h-[160px] overflow-y-auto overscroll-contain modal-scroll pr-1">
                        {selectedDayData.duePayables.map((item, idx) => (
                          <div
                            key={`due-payable-${item.debt.id}-${idx}`}
                            className="p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60 flex items-center justify-between"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-rose-950 dark:text-rose-200 truncate">
                                {item.title} {item.personName && `(${item.personName})`}
                              </div>
                              <div className="text-[10px] text-rose-700 dark:text-rose-400 font-semibold">
                                {item.isInstallment && item.monthNumber
                                  ? `Cicilan Bulan Ke-${item.monthNumber}/${item.tenorMonths} • Belum Dibayar`
                                  : 'Hutang Pinjaman • Jatuh Tempo'}
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-2">
                              <div className="text-xs font-black font-mono text-rose-600 dark:text-rose-400">
                                -{formatMoney(item.amount)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Sisa: {formatMoney(item.debt.remainingAmount, true)}
                              </div>
                            </div>
                          </div>
                        ))}

                        {selectedDayData.dueReceivables.map((item, idx) => (
                          <div
                            key={`due-receivable-${item.debt.id}-${idx}`}
                            className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-between"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-blue-950 dark:text-blue-200 truncate">
                                {item.title} {item.personName && `(${item.personName})`}
                              </div>
                              <div className="text-[10px] text-blue-700 dark:text-blue-400 font-semibold">
                                Piutang Akan Diterima
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-2">
                              <div className="text-xs font-black font-mono text-emerald-600 dark:text-emerald-400">
                                +{formatMoney(item.amount)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons in Modal (Pinned shrink-0) */}
            <div className="flex items-center justify-between gap-2 p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 shrink-0">
              <div className="flex items-center gap-2 flex-wrap">
                {onOpenNewTransaction && (
                  <button
                    onClick={() => {
                      setDetailModalOpen(false);
                      onOpenNewTransaction(selectedDayData.dateStr);
                    }}
                    className="py-2 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Catat Transaksi</span>
                  </button>
                )}
                {onNavigateToDebts && (selectedDayData.duePayables.length > 0 || selectedDayData.paidPayables.length > 0) && (
                  <button
                    onClick={() => {
                      setDetailModalOpen(false);
                      onNavigateToDebts();
                    }}
                    className="py-2 px-3.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Buku Hutang</span>
                  </button>
                )}
              </div>

              <button
                onClick={() => setDetailModalOpen(false)}
                className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
