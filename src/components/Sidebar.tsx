import React from 'react';
import {
  LayoutDashboard,
  Landmark,
  CalendarRange,
  ReceiptText,
  PieChart,
  Target,
  HandCoins,
  Calculator,
  Sparkles,
  BotMessageSquare,
  Camera,
  Plus,
  Smartphone,
  Sun,
  Moon,
  Eye,
  EyeOff,
  RotateCcw,
  X,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { NavTab } from './Header';
import { useTheme } from '../context/ThemeContext';
import { formatRupiah } from '../utils/formatters';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenNewTransaction: () => void;
  onOpenQuickScan: () => void;
  onOpenAndroidModal?: () => void;
  onOpenCommandPalette: () => void;
  onResetData: () => void;
  isPrivacyMode?: boolean;
  onTogglePrivacy?: () => void;
  isDbConnected?: boolean;
  totalNetWorth: number;
  currentSisaKas: number;
  activeDebtsCount: number;
  accountsCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  isAppLockEnabled?: boolean;
  onOpenAppLockSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  onOpenNewTransaction,
  onOpenQuickScan,
  onOpenAndroidModal,
  onResetData,
  isPrivacyMode = false,
  onTogglePrivacy,
  totalNetWorth,
  currentSisaKas,
  activeDebtsCount,
  accountsCount = 0,
  isOpenMobile = false,
  onCloseMobile,
  isAppLockEnabled = false,
  onOpenAppLockSettings,
}) => {
  const { theme, toggleTheme, paletteConfig, setIsThemeModalOpen } = useTheme();

  const formatMoney = (amount: number) => {
    if (isPrivacyMode) return 'Rp ••••••••';
    return formatRupiah(amount);
  };

  const navSections = [
    {
      group: 'Ikhtisar',
      items: [
        { id: 'dashboard' as NavTab, label: 'Ringkasan', icon: LayoutDashboard, count: null },
        {
          id: 'accounts' as NavTab,
          label: 'Rekening & Dompet',
          icon: Landmark,
          count: accountsCount > 0 ? accountsCount : null,
        },
        { id: 'forecast' as NavTab, label: 'Kalender Kas', icon: CalendarRange, count: null },
      ],
    },
    {
      group: 'Keuangan',
      items: [
        { id: 'transactions' as NavTab, label: 'Mutasi & Transaksi', icon: ReceiptText, count: null },
        { id: 'budgets' as NavTab, label: 'Anggaran', icon: PieChart, count: null },
        { id: 'goals' as NavTab, label: 'Target Tabungan', icon: Target, count: null },
        {
          id: 'debts' as NavTab,
          label: 'Hutang & Piutang',
          icon: HandCoins,
          count: activeDebtsCount > 0 ? activeDebtsCount : null,
        },
        { id: 'salary' as NavTab, label: 'Kalkulator Gaji', icon: Calculator, count: null },
      ],
    },
    {
      group: 'AI & Otomasi',
      items: [
        { id: 'advisor' as NavTab, label: 'Konsultan AI', icon: Sparkles, count: null },
        { id: 'aichat' as NavTab, label: 'Catat via AI', icon: BotMessageSquare, count: null },
        { id: 'receipt' as NavTab, label: 'Scan Struk', icon: Camera, count: null },
      ],
    },
  ];

  const handleItemClick = (tabId: NavTab) => {
    onTabChange(tabId);
    if (isOpenMobile && onCloseMobile) {
      onCloseMobile();
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#090D16] text-slate-900 dark:text-slate-100 border-r border-slate-200/80 dark:border-slate-800/80 select-none">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          onClick={() => handleItemClick('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer text-left"
        >
          <span className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-indigo-600 flex items-center justify-center text-white font-bold text-xs tracking-tight shrink-0">
            AS
          </span>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
              ArthaSmart
            </div>
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5 leading-none">
              Wealth & Cashflow
            </div>
          </div>
        </button>

        {isOpenMobile && onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup Menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Compact Balance Summary */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800/60">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium">
          <span>Kekayaan Bersih</span>
          {onTogglePrivacy && (
            <button
              onClick={onTogglePrivacy}
              className="p-1 -mr-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              title={isPrivacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
            >
              {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
        <div className="text-base font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-0.5 truncate">
          {formatMoney(totalNetWorth)}
        </div>
        <div className="flex items-center justify-between text-[11px] mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
          <span className="text-slate-500 dark:text-slate-400">Sisa Kas</span>
          <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
            {formatMoney(currentSisaKas)}
          </span>
        </div>

        {/* Primary Action */}
        <div className="mt-3 flex items-center gap-1.5">
          <button
            onClick={() => {
              if (isOpenMobile && onCloseMobile) onCloseMobile();
              onOpenNewTransaction();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>Catat Transaksi</span>
          </button>
          <button
            onClick={() => {
              if (isOpenMobile && onCloseMobile) onCloseMobile();
              onOpenQuickScan();
            }}
            title="Scan Struk"
            aria-label="Scan Struk"
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-none">
        {navSections.map((section) => (
          <div key={section.group} className="space-y-0.5">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {section.group}
            </div>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.count !== null && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 ml-2">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {onOpenAppLockSettings && (
          <div className="space-y-0.5 pt-2 border-t border-slate-100 dark:border-slate-800/70">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Keamanan
            </div>
            <button
              onClick={() => {
                if (isOpenMobile && onCloseMobile) onCloseMobile();
                onOpenAppLockSettings();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${
                    isAppLockEnabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">PIN & Biometrik</span>
              </span>
              {isAppLockEnabled && (
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 ml-2">
                  Aktif
                </span>
              )}
            </button>
          </div>
        )}
      </nav>

      {/* Quiet Utility Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-1.5">
        {onOpenAndroidModal && (
          <button
            onClick={() => {
              if (isOpenMobile && onCloseMobile) onCloseMobile();
              onOpenAndroidModal();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer transition-colors"
            title="Instal di Android"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>
        )}

        <button
          onClick={() => {
            if (isOpenMobile && onCloseMobile) onCloseMobile();
            setIsThemeModalOpen(true);
          }}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={`Tema Warna (${paletteConfig.name})`}
        >
          <Palette className="w-4 h-4" />
        </button>

        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={() => {
            if (isOpenMobile && onCloseMobile) onCloseMobile();
            onResetData();
          }}
          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          title="Reset Data ke Bawaan"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex flex-col w-60 xl:w-64 shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex animate-in fade-in duration-150">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[82vw] h-full shadow-xl z-10 animate-in slide-in-from-left duration-150">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
