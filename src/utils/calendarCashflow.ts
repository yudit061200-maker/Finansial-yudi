import { Account, Transaction, DebtRecord } from '../types/finance';
import {
  formatDateToYMD,
  getTodayDateString,
  isDebtPaid,
  calculateLateFeeAndOverdue,
} from './formatters';

export type CalendarCashBasis = 'cashflow' | 'accounts';

const BASIS_STORAGE_KEY = 'arthasmart_calendar_cash_basis';

export function getCalendarCashBasisPreference(): CalendarCashBasis {
  try {
    const saved = localStorage.getItem(BASIS_STORAGE_KEY);
    if (saved === 'accounts' || saved === 'cashflow') {
      return saved;
    }
  } catch {
    // ignore storage errors in restricted environments
  }
  return 'cashflow';
}

export function setCalendarCashBasisPreference(basis: CalendarCashBasis): void {
  try {
    localStorage.setItem(BASIS_STORAGE_KEY, basis);
    window.dispatchEvent(new CustomEvent('arthasmart-cash-basis-changed', { detail: basis }));
  } catch {
    // ignore
  }
}

/**
 * Safely normalize any date string (YYYY-MM-DD or ISO timestamp) to YYYY-MM-DD.
 */
export function normalizeDateYMD(dateInput?: string | null): string {
  if (!dateInput) return '';
  const trimmed = dateInput.trim();
  const ymdMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (ymdMatch) {
    return ymdMatch[1];
  }
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return '';
  return formatDateToYMD(parsed);
}

/**
 * Return the YYYY-MM-DD date string for (year, month, day) clamped to valid days of month.
 * month is 0-indexed (0 = Jan, 11 = Dec).
 */
export function makeClampedYMD(year: number, month: number, day: number): string {
  const maxDays = new Date(year, month + 1, 0).getDate();
  const validDay = Math.min(Math.max(1, day), maxDays);
  const mStr = (month + 1).toString().padStart(2, '0');
  const dStr = validDay.toString().padStart(2, '0');
  return `${year}-${mStr}-${dStr}`;
}

export interface ScheduledDebtItem {
  debt: DebtRecord;
  dateStr: string; // YYYY-MM-DD
  title: string;
  personName: string;
  providerName?: string;
  amount: number;
  lateFeeAmount?: number;
  daysOverdue?: number;
  isInstallment: boolean;
  monthNumber?: number;
  tenorMonths?: number;
  isPaid: boolean;
  status: 'paid' | 'unpaid' | 'overdue';
  direction: 'payable' | 'receivable';
  paymentDate?: string;
  paymentNotes?: string;
}

export interface DayCashData {
  date: Date;
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;

  // Actual registered transactions on this day
  actualTransactions: Transaction[];
  actualIncome: number;
  actualExpense: number;
  actualNetFlow: number;

  // Scheduled debts / installments due on this day (UNPAID)
  duePayables: ScheduledDebtItem[];
  dueReceivables: ScheduledDebtItem[];
  duePayablesAmount: number;
  dueReceivablesAmount: number;

  // Debts / Installments ALREADY PAID on this day (informational only; never double-counted)
  paidPayables: ScheduledDebtItem[];
  paidReceivables: ScheduledDebtItem[];
  paidPayablesAmount: number;
  paidReceivablesAmount: number;

  // Exact balance deltas & running balances
  /** Net change that actually impacts endOfDayCashBalance on this day */
  effectiveBalanceDelta: number;
  /** Balance at start of this day (equal to endOfDayCashBalance of previous day) */
  openingBalance: number;
  /** Pure daily net including scheduled dues (legacy alias for UI display) */
  dayNetFlow: number;
  /** Exact cash balance at end of this day */
  endOfDayCashBalance: number;
  isLowestBalanceMonthDay?: boolean;
}

export interface CalendarMonthSummary {
  /** Exact balance right before Day 1 of the month (end of previous month's last day) */
  openingBalance: number;
  /** Alias for openingBalance */
  startBalance: number;
  /** Exact balance at end of the last day of the month */
  projectedEndBalance: number;
  /** Total actual income transactions in this month */
  totalIncomeMonth: number;
  /** Total actual expense transactions in this month */
  totalExpenseMonth: number;
  /** Unpaid due payables on days >= todayStr in this month (applied to cash projection) */
  totalDuePayablesMonth: number;
  /** Unpaid due receivables on days >= todayStr in this month (applied to cash projection) */
  totalDueReceivablesMonth: number;
  /** Unpaid overdue payables on past days (< todayStr) in this month (informational warning) */
  totalOverduePayablesMonth: number;
  /** Unpaid overdue receivables on past days (< todayStr) in this month */
  totalOverdueReceivablesMonth: number;
  /** Paid debt/installment amounts in this month (informational; already in actual transactions) */
  totalPaidPayablesMonth: number;
  /** Total inflow affecting balance in this month: actualIncome + upcomingDueReceivables */
  effectiveInflowMonth: number;
  /** Total outflow affecting balance in this month: actualExpense + upcomingDuePayables */
  effectiveOutflowMonth: number;
  /** Guaranteed identity: projectedEndBalance - openingBalance === effectiveInflowMonth - effectiveOutflowMonth */
  netMonthChange: number;
  isDeficit: boolean;
}

export interface CalendarCashflowResult {
  todayStr: string;
  basis: CalendarCashBasis;
  daysList: DayCashData[];
  dayMap: Map<string, DayCashData>;
  currentMonthDays: DayCashData[];
  monthSummary: CalendarMonthSummary;
  /** Total sum of all account balances right now */
  totalAccountsBalance: number;
  /** Current Sisa Kas from all transactions starting from Rp 0 (matches Sidebar/TransactionList/DebtReceivable) */
  currentSisaKasTx: number;
  /** Actual cash right now (through todayStr, before today's unpaid bills) under the active basis */
  currentCashBeforeTodayBills: number;
  /** Projected end-of-day cash for today (after today's unpaid bills) under the active basis */
  todayEndCashBalance: number;
  lowestBalance: number;
  lowestDay: DayCashData | null;
}

/**
 * Determine Month 1 (year, monthIndex 0-11) for an installment debt so that
 * active unpaid installment `paidMonths + 1` aligns accurately with `debt.dueDate`.
 */
export function resolveInstallmentAnchorMonth(debt: DebtRecord): {
  anchorYear: number;
  anchorMonth: number;
  dueDay: number;
  tenor: number;
  paidMonths: number;
} {
  const tenor = Math.max(1, Number(debt.tenorMonths) || 12);
  const paidMonths = Math.max(0, Number(debt.paidMonths) || 0);
  const isFullyPaid = isDebtPaid(debt);

  const dueDateYMD = normalizeDateYMD(debt.dueDate);
  const startDateYMD = normalizeDateYMD(debt.startDate);
  const createdYMD = normalizeDateYMD(debt.createdAt);

  const dueDayFromDue = dueDateYMD ? parseInt(dueDateYMD.split('-')[2], 10) : NaN;
  const dueDayFromStart = startDateYMD ? parseInt(startDateYMD.split('-')[2], 10) : NaN;
  const dueDay =
    (Number(debt.dueDayOfMonth) > 0 ? Number(debt.dueDayOfMonth) : NaN) ||
    (!isNaN(dueDayFromDue) ? dueDayFromDue : NaN) ||
    (!isNaN(dueDayFromStart) ? dueDayFromStart : NaN) ||
    5;

  // For active (unpaid/partial) installments with a valid dueDate, `dueDate` is the due date of installment #(paidMonths + 1).
  if (!isFullyPaid && dueDateYMD) {
    const [yStr, mStr] = dueDateYMD.split('-');
    const dueY = parseInt(yStr, 10);
    const dueM = parseInt(mStr, 10) - 1; // 0-indexed
    if (!isNaN(dueY) && !isNaN(dueM)) {
      const nextUnpaidMonthNum = Math.min(tenor, paidMonths + 1);
      const totalMonthsFromEpoch = dueY * 12 + dueM - (nextUnpaidMonthNum - 1);
      const anchorYear = Math.floor(totalMonthsFromEpoch / 12);
      const anchorMonth = ((totalMonthsFromEpoch % 12) + 12) % 12;
      return { anchorYear, anchorMonth, dueDay, tenor, paidMonths };
    }
  }

  // Fallback for fully paid debts or debts without dueDate: check first recorded payment or startDate
  const firstPayment = debt.payments?.find((p) => p.monthNumber === 1 && p.date);
  const baseYMD =
    (firstPayment ? normalizeDateYMD(firstPayment.date) : '') ||
    startDateYMD ||
    dueDateYMD ||
    createdYMD ||
    getTodayDateString();

  const [yStr, mStr] = baseYMD.split('-');
  const anchorYear = parseInt(yStr, 10) || new Date().getFullYear();
  const anchorMonth = (parseInt(mStr, 10) || 1) - 1;

  return { anchorYear, anchorMonth, dueDay, tenor, paidMonths };
}

/**
 * Expand all debts & installments into dated ScheduledDebtItems,
 * capping unpaid installment amounts so cumulative deductions never exceed `debt.remainingAmount`.
 */
export function buildAllScheduledDebtItems(
  debts: DebtRecord[],
  todayStr: string
): ScheduledDebtItem[] {
  const items: ScheduledDebtItem[] = [];

  debts.forEach((debt) => {
    if (!debt) return;
    const isInst = debt.type === 'installment' || Boolean(debt.isInstallment);
    const isFullyPaid = isDebtPaid(debt);
    const title = isInst
      ? debt.itemName || debt.title || 'Cicilan Kredit'
      : debt.title || debt.personName || 'Tagihan Hutang/Piutang';
    const personName = debt.personName || '';
    const providerName = debt.providerName;
    const lateFeeCalc = !isFullyPaid ? calculateLateFeeAndOverdue(debt) : null;

    if (isInst) {
      const { anchorYear, anchorMonth, dueDay, tenor, paidMonths } =
        resolveInstallmentAnchorMonth(debt);

      const monthlyNominal =
        debt.monthlyInstallment && Number(debt.monthlyInstallment) > 0
          ? Number(debt.monthlyInstallment)
          : debt.totalAmount && tenor > 0
          ? Math.round(Number(debt.totalAmount) / tenor)
          : Number(debt.remainingAmount) > 0
          ? Number(debt.remainingAmount)
          : Number(debt.paidAmount) || 0;

      // Track remaining unpaid balance pool so we never deduct more than actual remainingAmount
      let remainingPool = isFullyPaid ? 0 : Math.max(0, Number(debt.remainingAmount) || 0);

      for (let m = 1; m <= tenor; m++) {
        const totalM = anchorYear * 12 + anchorMonth + (m - 1);
        const targetYear = Math.floor(totalM / 12);
        const targetMonth = ((totalM % 12) + 12) % 12;
        const scheduleDateStr = makeClampedYMD(targetYear, targetMonth, dueDay);
        const yearMonthPrefix = scheduleDateStr.slice(0, 7);

        const matchingPaymentLog = debt.payments?.find(
          (p) =>
            p.monthNumber === m ||
            (p.date && normalizeDateYMD(p.date).startsWith(yearMonthPrefix))
        );

        const isThisInstallmentPaid =
          isFullyPaid || m <= paidMonths || Boolean(matchingPaymentLog) || remainingPool <= 0;

        if (isThisInstallmentPaid) {
          items.push({
            debt,
            dateStr: scheduleDateStr,
            title,
            personName,
            providerName,
            amount: matchingPaymentLog?.amount || monthlyNominal,
            isInstallment: true,
            monthNumber: m,
            tenorMonths: tenor,
            isPaid: true,
            status: 'paid',
            direction: 'payable',
            paymentDate: matchingPaymentLog?.date,
            paymentNotes: matchingPaymentLog?.notes,
          });
        } else {
          const dueAmount = Math.min(monthlyNominal, remainingPool);
          if (dueAmount <= 0) continue;
          remainingPool = Math.max(0, remainingPool - dueAmount);

          const isOverdue = scheduleDateStr < todayStr;
          const isActiveOverdueMonth = isOverdue && m === paidMonths + 1;

          items.push({
            debt,
            dateStr: scheduleDateStr,
            title,
            personName,
            providerName,
            amount: dueAmount,
            lateFeeAmount:
              isActiveOverdueMonth &&
              lateFeeCalc?.totalLateFeePayable &&
              lateFeeCalc.totalLateFeePayable > 0
                ? lateFeeCalc.totalLateFeePayable
                : undefined,
            daysOverdue:
              isActiveOverdueMonth && lateFeeCalc?.isOverdue
                ? lateFeeCalc.daysOverdue
                : undefined,
            isInstallment: true,
            monthNumber: m,
            tenorMonths: tenor,
            isPaid: false,
            status: isOverdue ? 'overdue' : 'unpaid',
            direction: 'payable',
          });
        }
      }
      return;
    }

    // Non-installment debt (payable or receivable)
    const dueExactDate =
      normalizeDateYMD(debt.dueDate) ||
      normalizeDateYMD(debt.startDate) ||
      normalizeDateYMD(debt.createdAt);

    if (!dueExactDate) return;

    const isPaid =
      isFullyPaid || (Number(debt.remainingAmount) || 0) <= 0 || debt.status === 'paid';
    const amount = isPaid
      ? Number(debt.paidAmount) || Number(debt.totalAmount) || 0
      : Number(debt.remainingAmount) || Number(debt.totalAmount) || 0;

    const matchingPaymentLog =
      debt.payments && debt.payments.length > 0
        ? debt.payments[debt.payments.length - 1]
        : undefined;

    const isOverdue = !isPaid && dueExactDate < todayStr;

    items.push({
      debt,
      dateStr: dueExactDate,
      title,
      personName,
      providerName,
      amount,
      lateFeeAmount:
        isOverdue &&
        debt.type !== 'receivable' &&
        lateFeeCalc?.totalLateFeePayable &&
        lateFeeCalc.totalLateFeePayable > 0
          ? lateFeeCalc.totalLateFeePayable
          : undefined,
      daysOverdue:
        isOverdue && lateFeeCalc?.isOverdue ? lateFeeCalc.daysOverdue : undefined,
      isInstallment: false,
      isPaid,
      status: isPaid ? 'paid' : isOverdue ? 'overdue' : 'unpaid',
      direction: debt.type === 'receivable' ? 'receivable' : 'payable',
      paymentDate: matchingPaymentLog?.date,
      paymentNotes: matchingPaymentLog?.notes,
    });
  });

  return items;
}

/**
 * Unified, 100% mathematically consistent calendar cashflow engine.
 *
 * Core closed-form identity for EVERY date D (past, today, or future):
 *   endOfDayCashBalance(D) = baseOffset + txNetThrough(D) + scheduledNetThrough(todayStr .. D)
 *
 * Where:
 *   - `txNetThrough(D)` = sum(income tx <= D) - sum(expense tx <= D)  (transfers net to 0)
 *   - `scheduledNetThrough(todayStr .. D)` = sum(unpaid dueReceivables - unpaid duePayables for todayStr <= date <= D)
 *     (equals 0 for any D < todayStr)
 *   - If basis === 'cashflow': `baseOffset = 0` -> matches Sisa Kas in Sidebar, Dashboard, TransactionList & DebtReceivable!
 *   - If basis === 'accounts': `baseOffset = totalAccountsBalance - txNetThroughToday` -> anchored to today's effective account balances without double-counting future transactions!
 */
export function computeCalendarCashflow(params: {
  accounts: Account[];
  transactions: Transaction[];
  debts: DebtRecord[];
  year: number;
  month: number; // 0-indexed
  basis?: CalendarCashBasis;
  todayStr?: string;
  fixedSixWeeks?: boolean;
}): CalendarCashflowResult {
  const {
    accounts,
    transactions,
    debts,
    year,
    month,
    basis = 'cashflow',
    todayStr = getTodayDateString(),
    fixedSixWeeks = false,
  } = params;

  // 1. Account totals & Transaction totals
  const totalAccountsBalance = accounts.reduce(
    (sum, acc) => sum + (Number(acc.balance) || 0),
    0
  );

  // Group all transactions by YYYY-MM-DD and track total net cashflow
  const txByDateMap = new Map<string, Transaction[]>();
  const txNetByDateMap = new Map<string, { income: number; expense: number }>();
  let allTxIncome = 0;
  let allTxExpense = 0;

  transactions.forEach((tx) => {
    if (!tx) return;
    const amt = Number(tx.amount) || 0;
    const dateKey = normalizeDateYMD(tx.date);

    if (tx.type === 'income') allTxIncome += amt;
    else if (tx.type === 'expense') allTxExpense += amt;

    if (!dateKey) return;

    const list = txByDateMap.get(dateKey);
    if (list) list.push(tx);
    else txByDateMap.set(dateKey, [tx]);

    const agg = txNetByDateMap.get(dateKey) || { income: 0, expense: 0 };
    if (tx.type === 'income') agg.income += amt;
    else if (tx.type === 'expense') agg.expense += amt;
    txNetByDateMap.set(dateKey, agg);
  });

  // Compute net cashflow of transactions through todayStr (matching Sidebar / Dashboard / TransactionList)
  let txNetThroughToday = 0;
  txNetByDateMap.forEach((agg, dStr) => {
    if (dStr <= todayStr) {
      txNetThroughToday += agg.income - agg.expense;
    }
  });

  // `accounts` passed in are already effective as of todayStr (excluding future transactions > todayStr).
  const currentSisaKasTx = txNetThroughToday;
  const baseOffset = basis === 'accounts' ? totalAccountsBalance - txNetThroughToday : 0;

  // 2. Build all scheduled debt/installment items across ALL dates (not limited to viewed month!)
  const allScheduledItems = buildAllScheduledDebtItems(debts, todayStr);

  const scheduledByDateMap = new Map<
    string,
    {
      duePayables: ScheduledDebtItem[];
      dueReceivables: ScheduledDebtItem[];
      paidPayables: ScheduledDebtItem[];
      paidReceivables: ScheduledDebtItem[];
      duePayablesAmount: number;
      dueReceivablesAmount: number;
      paidPayablesAmount: number;
      paidReceivablesAmount: number;
    }
  >();

  allScheduledItems.forEach((item) => {
    let bucket = scheduledByDateMap.get(item.dateStr);
    if (!bucket) {
      bucket = {
        duePayables: [],
        dueReceivables: [],
        paidPayables: [],
        paidReceivables: [],
        duePayablesAmount: 0,
        dueReceivablesAmount: 0,
        paidPayablesAmount: 0,
        paidReceivablesAmount: 0,
      };
      scheduledByDateMap.set(item.dateStr, bucket);
    }

    if (item.isPaid) {
      if (item.direction === 'receivable') {
        bucket.paidReceivables.push(item);
        bucket.paidReceivablesAmount += item.amount;
      } else {
        bucket.paidPayables.push(item);
        bucket.paidPayablesAmount += item.amount;
      }
    } else {
      if (item.direction === 'receivable') {
        bucket.dueReceivables.push(item);
        bucket.dueReceivablesAmount += item.amount;
      } else {
        bucket.duePayables.push(item);
        bucket.duePayablesAmount += item.amount;
      }
    }
  });

  // 3. Helper to evaluate exact balance at end of ANY date D using the closed-form formula
  const computeEndOfDayBalance = (targetDateStr: string): number => {
    let txNet = 0;
    txNetByDateMap.forEach((agg, dStr) => {
      if (dStr <= targetDateStr) {
        txNet += agg.income - agg.expense;
      }
    });

    let scheduledNet = 0;
    if (targetDateStr >= todayStr) {
      scheduledByDateMap.forEach((bucket, dStr) => {
        if (dStr >= todayStr && dStr <= targetDateStr) {
          scheduledNet += bucket.dueReceivablesAmount - bucket.duePayablesAmount;
        }
      });
    }

    return baseOffset + txNet + scheduledNet;
  };

  // Current cash right now (through todayStr, before today's unpaid bills)
  const currentCashBeforeTodayBills = baseOffset + txNetThroughToday;
  const todayScheduled = scheduledByDateMap.get(todayStr);
  const todayEndCashBalance =
    currentCashBeforeTodayBills +
    (todayScheduled ? todayScheduled.dueReceivablesAmount - todayScheduled.duePayablesAmount : 0);

  // 4. Generate calendar grid dates (Monday-start, 35 or 42 cells)
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();

  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
  const startOffset = (startDayOfWeek + 6) % 7; // Mon = 0 .. Sun = 6

  const gridDateObjects: Array<{ date: Date; isCurrentMonth: boolean }> = [];

  // Leading days from previous month
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    gridDateObjects.push({
      date: new Date(year, month - 1, prevMonthLastDay - i),
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    gridDateObjects.push({
      date: new Date(year, month, d),
      isCurrentMonth: true,
    });
  }

  // Trailing days from next month to complete the last week (or fixed 42 cells when requested)
  const remainingCells = fixedSixWeeks
    ? Math.max(0, 42 - gridDateObjects.length)
    : (7 - (gridDateObjects.length % 7)) % 7;
  for (let n = 1; n <= remainingCells; n++) {
    gridDateObjects.push({
      date: new Date(year, month + 1, n),
      isCurrentMonth: false,
    });
  }

  // Compute exact balance immediately BEFORE the first cell of the grid
  const firstGridDate = gridDateObjects[0].date;
  const dayBeforeGrid = new Date(
    firstGridDate.getFullYear(),
    firstGridDate.getMonth(),
    firstGridDate.getDate() - 1
  );
  let runningBalance = computeEndOfDayBalance(formatDateToYMD(dayBeforeGrid));

  // Step forward cleanly day-by-day across the entire grid
  const daysList: DayCashData[] = [];
  const dayMap = new Map<string, DayCashData>();

  for (const { date, isCurrentMonth } of gridDateObjects) {
    const dateStr = formatDateToYMD(date);
    const isToday = dateStr === todayStr;
    const isPast = dateStr < todayStr;
    const isFuture = dateStr > todayStr;

    const dayTxs = txByDateMap.get(dateStr) || [];
    const txAgg = txNetByDateMap.get(dateStr) || { income: 0, expense: 0 };
    const actualIncome = txAgg.income;
    const actualExpense = txAgg.expense;
    const actualNetFlow = actualIncome - actualExpense;

    const sched = scheduledByDateMap.get(dateStr);
    const duePayables = sched?.duePayables || [];
    const dueReceivables = sched?.dueReceivables || [];
    const duePayablesAmount = sched?.duePayablesAmount || 0;
    const dueReceivablesAmount = sched?.dueReceivablesAmount || 0;
    const paidPayables = sched?.paidPayables || [];
    const paidReceivables = sched?.paidReceivables || [];
    const paidPayablesAmount = sched?.paidPayablesAmount || 0;
    const paidReceivablesAmount = sched?.paidReceivablesAmount || 0;

    // Effective delta on this day:
    // - Past days (< todayStr): strictly actual transactions (unpaid past bills didn't leave the wallet on that date)
    // - Today & Future days (>= todayStr): actual transactions + scheduled unpaid receivables - scheduled unpaid payables
    const effectiveBalanceDelta = isPast
      ? actualNetFlow
      : actualNetFlow + dueReceivablesAmount - duePayablesAmount;

    const openingBalance = runningBalance;
    runningBalance = openingBalance + effectiveBalanceDelta;

    const dayData: DayCashData = {
      date,
      dateStr,
      dayNumber: date.getDate(),
      dayOfWeek: date.getDay(),
      isCurrentMonth,
      isToday,
      isPast,
      isFuture,
      actualTransactions: dayTxs,
      actualIncome,
      actualExpense,
      actualNetFlow,
      duePayables,
      dueReceivables,
      duePayablesAmount,
      dueReceivablesAmount,
      paidPayables,
      paidReceivables,
      paidPayablesAmount,
      paidReceivablesAmount,
      effectiveBalanceDelta,
      openingBalance,
      dayNetFlow: effectiveBalanceDelta,
      endOfDayCashBalance: runningBalance,
    };

    daysList.push(dayData);
    dayMap.set(dateStr, dayData);
  }

  const currentMonthDays = daysList.filter((d) => d.isCurrentMonth);

  // 5. Identify lowest balance day in the current month
  let lowestBalance = Infinity;
  let lowestDayIndex = -1;
  currentMonthDays.forEach((d, idx) => {
    if (d.endOfDayCashBalance < lowestBalance) {
      lowestBalance = d.endOfDayCashBalance;
      lowestDayIndex = idx;
    }
  });

  if (lowestDayIndex !== -1 && currentMonthDays[lowestDayIndex]) {
    currentMonthDays[lowestDayIndex].isLowestBalanceMonthDay = true;
  }

  // 6. Compute Month Summary with 100% exact accounting identity:
  //    openingBalance + effectiveInflowMonth - effectiveOutflowMonth === projectedEndBalance
  const openingBalance =
    currentMonthDays.length > 0
      ? currentMonthDays[0].openingBalance
      : currentCashBeforeTodayBills;
  const projectedEndBalance =
    currentMonthDays.length > 0
      ? currentMonthDays[currentMonthDays.length - 1].endOfDayCashBalance
      : currentCashBeforeTodayBills;

  const totalIncomeMonth = currentMonthDays.reduce((s, d) => s + d.actualIncome, 0);
  const totalExpenseMonth = currentMonthDays.reduce((s, d) => s + d.actualExpense, 0);

  // Separate upcoming/today unpaid dues (which impact projectedEndBalance) vs past overdue dues (informational)
  const totalDuePayablesMonth = currentMonthDays.reduce(
    (s, d) => s + (d.isPast ? 0 : d.duePayablesAmount),
    0
  );
  const totalDueReceivablesMonth = currentMonthDays.reduce(
    (s, d) => s + (d.isPast ? 0 : d.dueReceivablesAmount),
    0
  );
  const totalOverduePayablesMonth = currentMonthDays.reduce(
    (s, d) => s + (d.isPast ? d.duePayablesAmount : 0),
    0
  );
  const totalOverdueReceivablesMonth = currentMonthDays.reduce(
    (s, d) => s + (d.isPast ? d.dueReceivablesAmount : 0),
    0
  );
  const totalPaidPayablesMonth = currentMonthDays.reduce((s, d) => s + d.paidPayablesAmount, 0);

  const effectiveInflowMonth = totalIncomeMonth + totalDueReceivablesMonth;
  const effectiveOutflowMonth = totalExpenseMonth + totalDuePayablesMonth;
  const netMonthChange = projectedEndBalance - openingBalance;

  return {
    todayStr,
    basis,
    daysList,
    dayMap,
    currentMonthDays,
    monthSummary: {
      openingBalance,
      startBalance: openingBalance,
      projectedEndBalance,
      totalIncomeMonth,
      totalExpenseMonth,
      totalDuePayablesMonth,
      totalDueReceivablesMonth,
      totalOverduePayablesMonth,
      totalOverdueReceivablesMonth,
      totalPaidPayablesMonth,
      effectiveInflowMonth,
      effectiveOutflowMonth,
      netMonthChange,
      isDeficit: projectedEndBalance < 0 || netMonthChange < 0,
    },
    totalAccountsBalance,
    currentSisaKasTx,
    currentCashBeforeTodayBills,
    todayEndCashBalance,
    lowestBalance: lowestDayIndex !== -1 ? lowestBalance : currentCashBeforeTodayBills,
    lowestDay: lowestDayIndex !== -1 ? currentMonthDays[lowestDayIndex] : null,
  };
}
