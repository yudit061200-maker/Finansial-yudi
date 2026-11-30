import { Account, Transaction } from '../types/finance';
import { formatDateToYMD, getTodayDateString } from './formatters';

export interface RunningBalanceItem {
  transactionId: string;
  runningBalance: number;
  cumulativeIncome: number;
  cumulativeExpense: number;
}

export interface CashSummary {
  initialBalance: number; // Saldo kas awal (bawaan: 0)
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  currentSisaKas: number; // Sisa kas terkini (s/d hari ini)
  lastTransactionSisaKas: number; // Sisa kas transaksi efektif terakhir
  lastTransactionDate?: string;
  totalTransactionsCount: number;
  effectiveTransactionsCount: number;
  futureTransactionsCount: number;
  futureIncome: number;
  futureExpense: number;
  isEmpty: boolean;
}

/**
 * Normalisasi tanggal transaksi apa pun (YYYY-MM-DD atau ISO timestamp) ke format lokal YYYY-MM-DD.
 */
export function normalizeTxDateYMD(dateInput?: string | null): string {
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
 * Mengecek apakah transaksi sudah berlaku (tanggal transaksi <= referenceDateStr, default hari ini).
 * Transaksi bertanggal masa depan (misal 30 Des saat hari ini 5 Des) mengembalikan false.
 */
export function isTransactionEffectiveOnOrBefore(
  tx: Pick<Transaction, 'date'>,
  referenceDateStr: string = getTodayDateString()
): boolean {
  const txYMD = normalizeTxDateYMD(tx.date);
  if (!txYMD) return true;
  return txYMD <= referenceDateStr;
}

/**
 * Memfilter hanya transaksi yang tanggalnya <= referenceDateStr (default hari ini).
 */
export function filterEffectiveTransactions(
  transactions: Transaction[],
  referenceDateStr: string = getTodayDateString()
): Transaction[] {
  return transactions.filter((tx) => isTransactionEffectiveOnOrBefore(tx, referenceDateStr));
}

/**
 * Menghitung total mutasi transaksi masa depan (date > referenceDateStr) per akun.
 * Karena penyimpanan Firestore mencatat saldo akun termasuk seluruh transaksi yang disimpan,
 * saldo efektif hari ini = storedBalance - futureDelta.
 */
export function getFutureAccountDeltas(
  transactions: Transaction[],
  referenceDateStr: string = getTodayDateString()
): Map<string, number> {
  const deltas = new Map<string, number>();

  const addDelta = (accountId: string | undefined, amount: number) => {
    if (!accountId || amount === 0) return;
    deltas.set(accountId, (deltas.get(accountId) || 0) + amount);
  };

  for (const tx of transactions) {
    if (!tx) continue;
    const txYMD = normalizeTxDateYMD(tx.date);
    if (!txYMD || txYMD <= referenceDateStr) continue;

    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      addDelta(tx.accountId, amt);
    } else if (tx.type === 'expense') {
      addDelta(tx.accountId, -amt);
    } else if (tx.type === 'transfer') {
      addDelta(tx.accountId, -amt);
      addDelta(tx.destinationAccountId, amt);
    }
  }

  return deltas;
}

/**
 * Mengembalikan daftar akun dengan saldo efektif per tanggal referensi (default hari ini),
 * sehingga transaksi bertanggal masa depan belum memengaruhi saldo akun & kekayaan bersih hari ini.
 */
export function getEffectiveAccounts(
  accounts: Account[],
  transactions: Transaction[],
  referenceDateStr: string = getTodayDateString()
): Account[] {
  const futureDeltas = getFutureAccountDeltas(transactions, referenceDateStr);
  return accounts.map((acc) => {
    const futureDelta = futureDeltas.get(acc.id) || 0;
    if (futureDelta === 0) return acc;
    return {
      ...acc,
      balance: acc.balance - futureDelta,
    };
  });
}

/**
 * Menghitung saldo kas berjalan (running balance) secara kronologis dari awal (Rp 0).
 * Setiap pemasukan (+) menambah kas, dan setiap pengeluaran / cicilan (-) mengurangi kas.
 * Mengembalikan Map ID transaksi -> running balance untuk lookup cepat O(1).
 */
export function computeRunningBalances(
  transactions: Transaction[],
  initialBalance: number = 0
): {
  balanceMap: Map<string, number>;
  latestBalance: number;
  cumulativeIncomeMap: Map<string, number>;
  cumulativeExpenseMap: Map<string, number>;
} {
  const balanceMap = new Map<string, number>();
  const cumulativeIncomeMap = new Map<string, number>();
  const cumulativeExpenseMap = new Map<string, number>();

  if (!transactions || transactions.length === 0) {
    return {
      balanceMap,
      latestBalance: initialBalance,
      cumulativeIncomeMap,
      cumulativeExpenseMap,
    };
  }

  // Urutkan secara kronologis (dari terlama ke terbaru) menggunakan YMD agar bebas bias timezone
  const sorted = [...transactions].sort((a, b) => {
    const ymdA = normalizeTxDateYMD(a.date);
    const ymdB = normalizeTxDateYMD(b.date);
    if (ymdA !== ymdB) return ymdA.localeCompare(ymdB);
    return a.id.localeCompare(b.id);
  });

  let currentBalance = initialBalance;
  let cumIncome = 0;
  let cumExpense = 0;

  for (const tx of sorted) {
    if (tx.type === 'income') {
      currentBalance += tx.amount;
      cumIncome += tx.amount;
    } else if (tx.type === 'expense') {
      currentBalance -= tx.amount;
      cumExpense += tx.amount;
    }
    // Catatan: type 'transfer' antar akun pribadi tidak mengubah total sisa kas gabungan

    balanceMap.set(tx.id, currentBalance);
    cumulativeIncomeMap.set(tx.id, cumIncome);
    cumulativeExpenseMap.set(tx.id, cumExpense);
  }

  return {
    balanceMap,
    latestBalance: currentBalance,
    cumulativeIncomeMap,
    cumulativeExpenseMap,
  };
}

/**
 * Menghitung ringkasan sisa kas efektif hingga tanggal referensi (default hari ini).
 * Transaksi bertanggal di masa depan (> referenceDateStr) tidak dimasukkan ke pemasukan,
 * pengeluaran, arus kas bersih, maupun sisa kas saat ini.
 */
export function getCashSummary(
  allTransactions: Transaction[],
  initialBalance: number = 0,
  referenceDateStr: string = getTodayDateString()
): CashSummary {
  if (!allTransactions || allTransactions.length === 0) {
    return {
      initialBalance,
      totalIncome: 0,
      totalExpense: 0,
      netCashFlow: 0,
      currentSisaKas: initialBalance,
      lastTransactionSisaKas: initialBalance,
      totalTransactionsCount: 0,
      effectiveTransactionsCount: 0,
      futureTransactionsCount: 0,
      futureIncome: 0,
      futureExpense: 0,
      isEmpty: true,
    };
  }

  const effectiveTransactions: Transaction[] = [];
  let futureTransactionsCount = 0;
  let futureIncome = 0;
  let futureExpense = 0;

  for (const tx of allTransactions) {
    if (isTransactionEffectiveOnOrBefore(tx, referenceDateStr)) {
      effectiveTransactions.push(tx);
    } else {
      futureTransactionsCount += 1;
      if (tx.type === 'income') futureIncome += tx.amount;
      else if (tx.type === 'expense') futureExpense += tx.amount;
    }
  }

  const { latestBalance } = computeRunningBalances(effectiveTransactions, initialBalance);

  let totalIncome = 0;
  let totalExpense = 0;

  let latestTx: Transaction | null = null;
  let latestYMD = '';

  for (const tx of effectiveTransactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else if (tx.type === 'expense') {
      totalExpense += tx.amount;
    }

    const ymd = normalizeTxDateYMD(tx.date);
    if (ymd >= latestYMD) {
      latestYMD = ymd;
      latestTx = tx;
    }
  }

  const currentSisaKas = initialBalance + totalIncome - totalExpense;

  return {
    initialBalance,
    totalIncome,
    totalExpense,
    netCashFlow: totalIncome - totalExpense,
    currentSisaKas,
    lastTransactionSisaKas: latestBalance,
    lastTransactionDate: latestTx ? latestTx.date : undefined,
    totalTransactionsCount: allTransactions.length,
    effectiveTransactionsCount: effectiveTransactions.length,
    futureTransactionsCount,
    futureIncome,
    futureExpense,
    isEmpty: effectiveTransactions.length === 0,
  };
}
