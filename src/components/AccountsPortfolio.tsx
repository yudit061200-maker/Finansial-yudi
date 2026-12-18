import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Building2,
  Eye,
  EyeOff,
  ChevronRight,
} from 'lucide-react';
import { Account, AccountType, Transaction } from '../types/finance';
import { formatRupiah, formatDateIndo } from '../utils/formatters';
import { BankLogo, resolveBankBrand } from './BankLogo';

interface AccountsPortfolioProps {
  accounts: Account[];
  transactions: Transaction[];
  totalNetWorth: number;
  onAddAccount: () => void;
  onEditAccount: (account: Account) => void;
  onResetAccountBalance: (accountId: string) => void;
  onViewTransaction?: (tx: Transaction) => void;
  onNavigateTransactions?: () => void;
  onAddTransaction?: () => void;
}

type FilterType = 'all' | AccountType;

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  investment: 'Investasi',
  cash: 'Tunai',
  credit_card: 'Kartu Kredit',
};

const ASSET_COLORS: Record<AccountType, string> = {
  bank: '#2563EB',
  ewallet: '#0EA5E9',
  investment: '#10B981',
  cash: '#F59E0B',
  credit_card: '#E11D48',
};

export const AccountsPortfolio: React.FC<AccountsPortfolioProps> = ({
  accounts,
  transactions,
  totalNetWorth,
  onAddAccount,
  onEditAccount,
  onResetAccountBalance,
  onViewTransaction,
  onNavigateTransactions,
  onAddTransaction,
}) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [hideBalances, setHideBalances] = useState(false);

  const maskVal = (val: number) => (hideBalances ? 'Rp ••••••••' : formatRupiah(val));

  const assetBreakdown = useMemo(() => {
    const groups: Record<AccountType, { total: number; count: number }> = {
      bank: { total: 0, count: 0 },
      ewallet: { total: 0, count: 0 },
      investment: { total: 0, count: 0 },
      cash: { total: 0, count: 0 },
      credit_card: { total: 0, count: 0 },
    };

    accounts.forEach((acc) => {
      if (groups[acc.type]) {
        groups[acc.type].total += acc.balance;
        groups[acc.type].count += 1;
      }
    });

    const totalPositive = Object.values(groups).reduce(
      (sum, g) => sum + Math.max(0, g.total),
      0
    );

    return (Object.keys(groups) as AccountType[])
      .map((type) => ({
        type,
        label: ACCOUNT_TYPE_LABELS[type],
        total: groups[type].total,
        count: groups[type].count,
        percent:
          totalPositive > 0 && groups[type].total > 0
            ? (groups[type].total / totalPositive) * 100
            : 0,
        color: ASSET_COLORS[type],
      }))
      .filter((item) => item.count > 0);
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    if (filter === 'all') return accounts;
    return accounts.filter((a) => a.type === filter);
  }, [accounts, filter]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId]
  );

  const accountTransactions = useMemo(() => {
    const list = selectedAccount
      ? transactions.filter(
          (tx) =>
            tx.accountId === selectedAccount.id ||
            tx.destinationAccountId === selectedAccount.id
        )
      : transactions;
    return list.slice(0, 10);
  }, [transactions, selectedAccount]);

  const totalPositiveAssets = useMemo(
    () => accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0),
    [accounts]
  );

  const getAccountName = (id: string) => accounts.find((a) => a.id === id)?.name || 'Rekening';

  return (
    <div className="space-y-6 pb-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Rekening & Portofolio Dompet
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {accounts.length} rekening terdaftar · Saldo mencerminkan transaksi s.d. hari ini
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setHideBalances((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {hideBalances ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hideBalances ? 'Tampilkan Saldo' : 'Sembunyikan'}</span>
          </button>
          <button
            type="button"
            onClick={onAddAccount}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Rekening</span>
          </button>
        </div>
      </div>

      {/* Institutional Summary & Allocation Strip */}
      <div className="fintech-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Kekayaan Bersih Tersedia
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight mt-1">
              {maskVal(totalNetWorth)}
            </div>
          </div>

          {/* Asset Class Breakdown */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {assetBreakdown.map((item) => (
              <div key={item.type} className="min-w-[100px]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                  <span className="text-slate-400 dark:text-slate-500">({item.count})</span>
                </div>
                <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {maskVal(item.total)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stacked Allocation Bar */}
        {assetBreakdown.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {assetBreakdown.map(
                (item) =>
                  item.percent > 0 && (
                    <div
                      key={item.type}
                      style={{
                        width: `${Math.max(item.percent, 2)}%`,
                        backgroundColor: item.color,
                      }}
                      className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                      title={`${item.label}: ${item.percent.toFixed(1)}%`}
                    />
                  )
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {assetBreakdown.map((item) => (
                <span key={item.type}>
                  {item.label} {item.percent.toFixed(1)}%
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'all', label: `Semua (${accounts.length})` },
              { id: 'bank', label: 'Bank' },
              { id: 'ewallet', label: 'E-Wallet' },
              { id: 'investment', label: 'Investasi' },
              { id: 'cash', label: 'Tunai' },
              { id: 'credit_card', label: 'Kartu Kredit' },
            ] as Array<{ id: FilterType; label: string }>
          ).map((tab) => {
            const count =
              tab.id === 'all'
                ? accounts.length
                : accounts.filter((a) => a.type === tab.id).length;
            if (tab.id !== 'all' && count === 0) return null;
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-slate-900 dark:border-indigo-400 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.id === 'all' ? tab.label : `${tab.label} (${count})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Account Cards Grid */}
      {filteredAccounts.length === 0 ? (
        <div className="fintech-card p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Belum ada rekening di kategori ini
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tambahkan rekening bank, e-wallet, atau portofolio investasi untuk memantau seluruh aset Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddAccount}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Rekening Pertama</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAccounts.map((acc) => {
            const brand = resolveBankBrand(acc.provider, acc.name);
            const sharePercent =
              totalPositiveAssets > 0 && acc.balance > 0
                ? (acc.balance / totalPositiveAssets) * 100
                : 0;
            const isSelected = selectedAccountId === acc.id;

            return (
              <div
                key={acc.id}
                onClick={() => setSelectedAccountId(isSelected ? null : acc.id)}
                className={`fintech-card p-5 transition-colors cursor-pointer group ${
                  isSelected
                    ? 'ring-2 ring-slate-900 dark:ring-indigo-500 border-slate-900 dark:border-indigo-500'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Top row: Bank Logo + Name + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BankLogo provider={acc.provider} name={acc.name} size="lg" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {acc.name}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {brand.shortName} · {ACCOUNT_TYPE_LABELS[acc.type]}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEditAccount(acc)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Edit rekening"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onResetAccountBalance(acc.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                      title="Reset saldo ke Rp 0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Balance */}
                <div className="mt-5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Saldo Tersedia
                  </div>
                  <div
                    className={`text-xl font-bold font-mono tabular-nums tracking-tight mt-0.5 ${
                      acc.balance < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {maskVal(acc.balance)}
                  </div>
                </div>

                {/* Footer Metadata (Zero-pill clean line) */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono truncate">
                    {acc.accountNumberMasked || 'Aktif'}
                    {acc.accountHolder ? ` · ${acc.accountHolder}` : ''}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 font-medium shrink-0">
                    {sharePercent.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Account / Recent Ledger */}
      <div className="fintech-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {selectedAccount && (
              <BankLogo
                provider={selectedAccount.provider}
                name={selectedAccount.name}
                size="sm"
              />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedAccount
                  ? `Mutasi Rekening: ${selectedAccount.name}`
                  : 'Mutasi Terbaru Semua Rekening'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedAccount
                  ? 'Klik kartu rekening lagi untuk menampilkan semua rekening'
                  : 'Pilih salah satu kartu rekening di atas untuk menyaring mutasi'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedAccount && (
              <button
                type="button"
                onClick={() => setSelectedAccountId(null)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
            {onNavigateTransactions && (
              <button
                type="button"
                onClick={onNavigateTransactions}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <span>Semua Mutasi</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {accountTransactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p>Belum ada mutasi transaksi tercatat.</p>
            {onAddTransaction && (
              <button
                type="button"
                onClick={onAddTransaction}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                + Catat Transaksi Baru
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 px-5">Transaksi</th>
                  <th className="py-2.5 px-4">Rekening</th>
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-5 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {accountTransactions.map((tx) => {
                  const acc = accounts.find((a) => a.id === tx.accountId);
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onViewTransaction && onViewTransaction(tx)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isIncome
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                                : isTransfer
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            ) : isTransfer ? (
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {tx.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {tx.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <BankLogo provider={acc?.provider} name={acc?.name} size="xs" />
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {getAccountName(tx.accountId)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatDateIndo(tx.date)}
                      </td>
                      <td
                        className={`py-3 px-5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isTransfer
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isIncome ? '+' : isTransfer ? '' : '-'}
                        {maskVal(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
