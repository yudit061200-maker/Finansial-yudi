import React from 'react';
import {
  Plus,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Menu,
  Search,
  Lock,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export type NavTab =
  | 'dashboard'
  | 'accounts'
  | 'forecast'
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'debts'
  | 'salary'
  | 'advisor'
  | 'aichat'
  | 'receipt';

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenNewTransaction: () => void;
  onOpenQuickScan: () => void;
  onOpenAndroidModal?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenMobileSidebar?: () => void;
  isPrivacyMode?: boolean;
  onTogglePrivacy?: () => void;
  isDbConnected?: boolean;
  isAppLockEnabled?: boolean;
  onOpenAppLockSettings?: () => void;
  onLockAppNow?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onOpenNewTransaction,
  onOpenCommandPalette,
  onOpenMobileSidebar,
  isPrivacyMode = false,
  onTogglePrivacy,
  isAppLockEnabled = false,
  onOpenAppLockSettings,
  onLockAppNow,
}) => {
  const { theme, toggleTheme } = useTheme();

  const tabMeta: Record<NavTab, { section: string; title: string }> = {
    dashboard: { section: 'Ikhtisar', title: 'Ringkasan Keuangan' },
    accounts: { section: 'Ikhtisar', title: 'Rekening & Dompet' },
    forecast: { section: 'Ikhtisar', title: 'Kalender Kas' },
    transactions: { section: 'Keuangan', title: 'Mutasi & Transaksi' },
    budgets: { section: 'Keuangan', title: 'Anggaran Bulanan' },
    goals: { section: 'Keuangan', title: 'Target Tabungan' },
    debts: { section: 'Keuangan', title: 'Hutang & Piutang' },
    salary: { section: 'Keuangan', title: 'Kalkulator Gaji' },
    advisor: { section: 'AI & Otomasi', title: 'Konsultan Keuangan AI' },
    aichat: { section: 'AI & Otomasi', title: 'Catat via AI' },
    receipt: { section: 'AI & Otomasi', title: 'Scan Struk' },
  };

  const currentMeta = tabMeta[activeTab] || tabMeta.dashboard;

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 select-none">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4">
          {/* Left: Mobile drawer trigger + Breadcrumb Page Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={onOpenMobileSidebar}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {currentMeta.section}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="text-sm sm:text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          {/* Center: Compact Search Trigger */}
          {onOpenCommandPalette && (
            <div className="hidden md:block flex-1 max-w-sm">
              <button
                onClick={onOpenCommandPalette}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer text-xs"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Cari transaksi, rekening, hutang...</span>
                </span>
                <kbd className="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0 ml-2">
                  Ctrl+K
                </kbd>
              </button>
            </div>
          )}

          {/* Right: Essential Controls + Single Primary Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenCommandPalette && (
              <button
                onClick={onOpenCommandPalette}
                className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Cari (Ctrl+K)"
                aria-label="Cari Data"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {onTogglePrivacy && (
              <button
                onClick={onTogglePrivacy}
                aria-label={isPrivacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                title={isPrivacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  isPrivacyMode
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            )}

            {(onLockAppNow || onOpenAppLockSettings) && (
              <button
                onClick={() => {
                  if (isAppLockEnabled && onLockAppNow) {
                    onLockAppNow();
                  } else {
                    onOpenAppLockSettings?.();
                  }
                }}
                aria-label={isAppLockEnabled ? 'Kunci Aplikasi Sekarang' : 'Atur Kunci PIN & Biometrik'}
                title={isAppLockEnabled ? 'Kunci Aplikasi Sekarang' : 'Atur Kunci PIN & Biometrik'}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  isAppLockEnabled
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-950/80'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Lock className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={onOpenNewTransaction}
              className="ml-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>Catat</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
