import React from 'react';
import {
  LayoutDashboard,
  Landmark,
  ReceiptText,
  Sparkles,
  Plus,
} from 'lucide-react';
import { NavTab } from './Header';

interface AndroidBottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenNewTransaction: () => void;
  onOpenQuickScan: () => void;
}

export const AndroidBottomNav: React.FC<AndroidBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenNewTransaction,
}) => {
  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(10);
    }
  };

  const handleTabClick = (tab: NavTab) => {
    triggerHaptic();
    onTabChange(tab);
  };

  const navItemClass = (tab: NavTab) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
      activeTab === tab
        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
    }`;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 px-2 select-none">
      <div className="flex items-center justify-around max-w-md mx-auto">
        <button onClick={() => handleTabClick('dashboard')} className={navItemClass('dashboard')}>
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px]">Beranda</span>
        </button>

        <button onClick={() => handleTabClick('accounts')} className={navItemClass('accounts')}>
          <Landmark className="w-5 h-5" />
          <span className="text-[10px]">Rekening</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic();
            onOpenNewTransaction();
          }}
          aria-label="Catat Transaksi"
          title="Catat Transaksi"
          className="w-10 h-10 rounded-full bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-5 h-5 stroke-[2.25]" />
        </button>

        <button onClick={() => handleTabClick('transactions')} className={navItemClass('transactions')}>
          <ReceiptText className="w-5 h-5" />
          <span className="text-[10px]">Mutasi</span>
        </button>

        <button onClick={() => handleTabClick('advisor')} className={navItemClass('advisor')}>
          <Sparkles className="w-5 h-5" />
          <span className="text-[10px]">Konsultan</span>
        </button>
      </div>
    </nav>
  );
};
