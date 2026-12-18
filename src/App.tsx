import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Account,
  Transaction,
  Budget,
  FinancialGoal,
  ChatMessage,
  FinancialHealthScore,
  DebtRecord,
} from './types/finance';
import {
  seedFirestoreIfEmpty,
  subscribeAccounts,
  subscribeTransactions,
  subscribeBudgets,
  subscribeGoals,
  subscribeDebts,
  subscribeChatHistory,
  saveAccountToFirestore,
  deleteAccountFromFirestore,
  saveTransactionToFirestore,
  deleteTransactionFromFirestore,
  saveAllBudgetsToFirestore,
  deleteBudgetFromFirestore,
  saveAllGoalsToFirestore,
  deleteGoalFromFirestore,
  saveDebtToFirestore,
  deleteDebtFromFirestore,
  addChatMessageToFirestore,
  resetAllFirestoreData,
  updateAccountBalanceInFirestore,
  deleteTransactionsByAccountId,
  subscribeCloudAppLock,
  saveCloudAppLock,
} from './services/firebaseDb';
import { Header, NavTab } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { Dashboard } from './components/Dashboard';
import { AccountsPortfolio } from './components/AccountsPortfolio';
import { CashForecastCalendar } from './components/CashForecastCalendar';
import { AiFinancialAdvisor } from './components/AiFinancialAdvisor';
import { DebtReceivable } from './components/DebtReceivable';
import { AiChatInput } from './components/AiChatInput';
import { ReceiptScanner } from './components/ReceiptScanner';
import { TransactionList } from './components/TransactionList';
import { BudgetsAndGoals } from './components/BudgetsAndGoals';
import { SalaryCalculator } from './components/SalaryCalculator';
import { TransactionModal } from './components/TransactionModal';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { AccountModal } from './components/AccountModal';
import { AndroidBottomNav } from './components/AndroidBottomNav';
import { AndroidInstallModal } from './components/AndroidInstallModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ThemeSelectorModal } from './components/ThemeSelectorModal';
import { AppLockScreen } from './components/AppLockScreen';
import { AppLockSettingsModal } from './components/AppLockSettingsModal';
import {
  AppLockConfig,
  loadAppLockConfig,
  saveAppLockConfig,
  clearAppLockConfig,
  mergeCloudAndLocalLockConfig,
  toCloudPinLockPayload,
} from './utils/appLock';
import { useTheme } from './context/ThemeContext';
import {
  getCashSummary,
  getEffectiveAccounts,
  getFutureAccountDeltas,
  filterEffectiveTransactions,
} from './utils/cashflow';
import { isDebtPaid, formatRupiah, getTodayDateString } from './utils/formatters';
import { RotateCcw, Check, CloudCheck, Loader2, Smartphone } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const { isThemeModalOpen, setIsThemeModalOpen } = useTheme();

  // App Lock (Cloud-synced 6-digit PIN + Device-local Biometrics) — unlock flag is strictly in-memory
  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig | null>(() => loadAppLockConfig());
  const [isAppUnlocked, setIsAppUnlocked] = useState<boolean>(() => !loadAppLockConfig()?.enabled);
  const [isLockCloudReady, setIsLockCloudReady] = useState<boolean>(false);
  const [isAppLockModalOpen, setIsAppLockModalOpen] = useState<boolean>(false);
  const hasUnlockedSessionRef = useRef<boolean>(false);

  const handleUnlockApp = () => {
    hasUnlockedSessionRef.current = true;
    setIsAppUnlocked(true);
  };

  const handleLockAppNow = () => {
    hasUnlockedSessionRef.current = false;
    setIsCommandPaletteOpen(false);
    setIsAppLockModalOpen(false);
    setIsAppUnlocked(false);
  };

  // Privacy Mode (hide/show sensitive amounts)
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('arthasmart_privacy') === 'true';
    } catch {
      return false;
    }
  });

  const handleTogglePrivacy = () => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('arthasmart_privacy', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Core Financial State loaded directly from Cloud Firestore
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isDbLoaded, setIsDbLoaded] = useState(false);

  // Modals & Active Selections
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [newTxDefaultType, setNewTxDefaultType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [newTxDefaultDate, setNewTxDefaultDate] = useState<string | undefined>(undefined);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState<Transaction | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [isAndroidModalOpen, setIsAndroidModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Effective accounts & overview figures as of today (excludes future-dated transactions)
  const todayStr = getTodayDateString();

  const futureAccountDeltas = useMemo(() => {
    return getFutureAccountDeltas(transactions, todayStr);
  }, [transactions, todayStr]);

  const effectiveAccounts = useMemo(() => {
    return getEffectiveAccounts(accounts, transactions, todayStr);
  }, [accounts, transactions, todayStr]);

  const totalNetWorth = useMemo(() => {
    return effectiveAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  }, [effectiveAccounts]);

  const cashSummary = useMemo(() => {
    return getCashSummary(transactions, 0, todayStr);
  }, [transactions, todayStr]);

  const activeDebtsCount = useMemo(() => {
    return debts.filter((d) => !isDebtPaid(d)).length;
  }, [debts]);

  // Global keyboard shortcut for Command Palette (Ctrl+K or ⌘K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isLockCloudReady || (appLockConfig?.enabled && !isAppUnlocked)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLockCloudReady, appLockConfig?.enabled, isAppUnlocked]);

  // Auto-lock timer & tab visibility protection
  useEffect(() => {
    if (!appLockConfig?.enabled || !isAppUnlocked) return;
    const mode = appLockConfig.autoLock;
    if (mode === 'never') return;

    const lockNow = () => {
      hasUnlockedSessionRef.current = false;
      setIsCommandPaletteOpen(false);
      setIsAppLockModalOpen(false);
      setIsAppUnlocked(false);
    };

    if (mode === 'immediate') {
      const handleVisibility = () => {
        if (document.hidden) {
          lockNow();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);
      return () => document.removeEventListener('visibilitychange', handleVisibility);
    }

    const thresholdMs = mode === '5m' ? 5 * 60 * 1000 : 60 * 1000;
    let idleTimer: number | null = null;
    let hiddenAt: number | null = null;

    const resetIdleTimer = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(lockNow, thresholdMs);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        if (Date.now() - hiddenAt >= thresholdMs) {
          lockNow();
          return;
        }
        hiddenAt = null;
        resetIdleTimer();
      }
    };

    resetIdleTimer();
    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [appLockConfig?.enabled, appLockConfig?.autoLock, isAppUnlocked]);

  // Handle Android App Shortcuts & URL Query parameters
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const action = urlParams.get('action');
      if (action === 'new-transaction') {
        setIsNewTxModalOpen(true);
      } else if (action === 'scan-receipt') {
        setActiveTab('receipt');
      } else if (action === 'ai-chat') {
        setActiveTab('aichat');
      } else if (action === 'debts') {
        setActiveTab('debts');
      }
    } catch {
      // ignore in iframe environments
    }
  }, []);

  // Synchronize 6-digit PIN lock settings across all devices via Cloud Firestore
  useEffect(() => {
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setIsLockCloudReady(true);
      }
    }, 4000);

    const unsubLock = subscribeCloudAppLock(
      (cloudData, exists) => {
        settled = true;
        window.clearTimeout(fallbackTimer);

        const local = loadAppLockConfig();

        if (exists && cloudData) {
          if (cloudData.enabled) {
            const merged = mergeCloudAndLocalLockConfig(cloudData, local);
            saveAppLockConfig(merged);
            setAppLockConfig(merged);
            if (!hasUnlockedSessionRef.current) {
              setIsAppUnlocked(false);
            }
          } else {
            // Explicitly disabled from cloud on any device
            clearAppLockConfig();
            setAppLockConfig(null);
            setIsAppUnlocked(true);
          }
        } else if (local?.enabled && local.pinHash && local.pinSalt) {
          // One-time auto-migration for devices that created a local PIN before cloud sync
          setAppLockConfig(local);
          if (!hasUnlockedSessionRef.current) {
            setIsAppUnlocked(false);
          }
          saveCloudAppLock(toCloudPinLockPayload(local)).catch((err) => {
            console.warn('Auto-migrate PIN to cloud notice:', err);
          });
        } else {
          setAppLockConfig(null);
          setIsAppUnlocked(true);
        }

        setIsLockCloudReady(true);
      },
      () => {
        // Offline fallback: use local cache
        settled = true;
        window.clearTimeout(fallbackTimer);
        setIsLockCloudReady(true);
      }
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubLock();
    };
  }, []);

  // Real-time Firestore synchronization (gated while checking cloud lock or while locked)
  useEffect(() => {
    if (!isLockCloudReady || (appLockConfig?.enabled && !isAppUnlocked)) return;
    // Check and seed initial data once if this Firestore project is brand new
    seedFirestoreIfEmpty()
      .then(() => {
        setIsDbLoaded(true);
      })
      .catch((err) => {
        console.warn('Firestore seed notice:', err);
        setIsDbLoaded(true);
      });

    const unsubAccounts = subscribeAccounts((items) => {
      setAccounts(items);
      setIsDbLoaded(true);
    });

    const unsubTransactions = subscribeTransactions((items) => {
      setTransactions(items);
    });

    const unsubBudgets = subscribeBudgets((items) => {
      setBudgets(items);
    });

    const unsubGoals = subscribeGoals((items) => {
      setGoals(items);
    });

    const unsubDebts = subscribeDebts((items) => {
      setDebts(items);
    });

    const unsubChat = subscribeChatHistory((items) => {
      if (items.length > 0) {
        setChatHistory(items);
      } else {
        setChatHistory([
          {
            id: 'msg-welcome',
            sender: 'ai',
            text: 'Halo! 👋 Data keuangan Anda tersimpan aman di cloud Firebase Firestore secara real-time.\n\nAnda bisa mengetik pengeluaran atau hutang secara alami seperti:\n• *"Makan siang Padang 28rb bayar QRIS BCA"*\n• *"Pinjamkan 500rb ke Budi jatuh tempo akhir bulan"*\n• *"Transfer 500rb ke Bibit untuk tabungan"*\n\nData akan langsung tersinkronisasi ke database cloud.',
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    });

    return () => {
      unsubAccounts();
      unsubTransactions();
      unsubBudgets();
      unsubGoals();
      unsubDebts();
      unsubChat();
    };
  }, [isLockCloudReady, appLockConfig?.enabled, isAppUnlocked]);

  // Dynamically calculate financial health score based on effective data through today
  const healthScore: FinancialHealthScore = useMemo(() => {
    const effectiveTxs = filterEffectiveTransactions(transactions, todayStr);

    const totalIncome = effectiveTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = effectiveTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    const currentNetWorth = effectiveAccounts.reduce((sum, a) => sum + a.balance, 0);
    const monthlyExpense = totalExpense > 0 ? totalExpense : 1;
    const emergencyMonths = Number((currentNetWorth / monthlyExpense).toFixed(1));

    const netSavings = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

    let score = 75;
    if (savingsRate >= 30) score += 15;
    else if (savingsRate >= 15) score += 8;
    else if (savingsRate < 0) score -= 15;

    if (emergencyMonths >= 6) score += 10;
    else if (emergencyMonths >= 3) score += 5;

    const clampedScore = Math.min(100, Math.max(20, score));
    const status =
      clampedScore >= 85
        ? 'Sangat Sehat & Stabil'
        : clampedScore >= 70
        ? 'Sehat & Terkendali'
        : 'Perlu Perhatian & Penghematan';

    const insights: string[] = [];
    if (effectiveAccounts.length === 0) {
      insights.push('Belum ada akun rekening atau dompet digital yang terdaftar.');
    } else {
      insights.push(`Tersedia ${effectiveAccounts.length} akun aktif dengan total saldo terdata.`);
    }

    if (effectiveTxs.length > 0) {
      insights.push(`Total ${effectiveTxs.length} transaksi efektif tercatat hingga hari ini.`);
    } else {
      insights.push('Mulai catat transaksi pengeluaran pertama Anda via AI Chat atau Scan Struk.');
    }

    if (emergencyMonths >= 3) {
      insights.push(`Dana likuiditas mencakup estimasi pengeluaran ~${emergencyMonths} bulan.`);
    }

    return {
      score: clampedScore,
      status,
      savingsRate,
      emergencyFundMonths: emergencyMonths,
      budgetAdherence: 92,
      insights,
    };
  }, [effectiveAccounts, transactions, todayStr]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Add a new transaction and update the corresponding account balance in Firestore
  const handleAddTransaction = async (newTxData: Omit<Transaction, 'id'>) => {
    let effectiveAccountId = newTxData.accountId;
    let targetAccount = accounts.find((a) => a.id === effectiveAccountId);

    if (!targetAccount) {
      if (accounts.length > 0) {
        targetAccount = accounts[0];
        effectiveAccountId = targetAccount.id;
      } else {
        // Fallback default cash account if no accounts exist
        const defaultCashAcc: Account = {
          id: 'acc-cash',
          name: 'Dompet Tunai (Cash)',
          type: 'cash',
          provider: 'cash',
          accountNumberMasked: 'Tunai Fisik',
          balance: 0,
          currency: 'IDR',
          color: '#F59E0B',
          icon: 'Banknote',
        };
        targetAccount = defaultCashAcc;
        effectiveAccountId = defaultCashAcc.id;
        try {
          await saveAccountToFirestore(defaultCashAcc);
        } catch (e) {
          console.warn('Could not auto-save default cash account:', e);
        }
      }
    }

    const newTx: Transaction = {
      ...newTxData,
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      accountId: effectiveAccountId,
    };

    // Calculate updated account balances
    let updatedTargetAccount: Account | undefined;
    let updatedDestAccount: Account | undefined;

    if (targetAccount) {
      if (newTx.type === 'expense') {
        updatedTargetAccount = { ...targetAccount, balance: targetAccount.balance - newTx.amount };
      } else if (newTx.type === 'income') {
        updatedTargetAccount = { ...targetAccount, balance: targetAccount.balance + newTx.amount };
      } else if (newTx.type === 'transfer') {
        updatedTargetAccount = { ...targetAccount, balance: targetAccount.balance - newTx.amount };
      }
    }

    if (newTx.type === 'transfer' && newTx.destinationAccountId) {
      const destAcc = accounts.find((a) => a.id === newTx.destinationAccountId);
      if (destAcc) {
        updatedDestAccount = { ...destAcc, balance: destAcc.balance + newTx.amount };
      }
    }

    try {
      await saveTransactionToFirestore(newTx);
      if (updatedTargetAccount) await saveAccountToFirestore(updatedTargetAccount);
      if (updatedDestAccount) await saveAccountToFirestore(updatedDestAccount);

      showToast(`Transaksi "${newTx.title}" berhasil disimpan ke Firebase!`);
    } catch (err: any) {
      console.error('Error saving transaction to Firestore:', err);
      showToast(`Gagal menyimpan transaksi ke cloud: ${err?.message || 'Periksa koneksi'}`);
    }
  };

  // Update existing transaction in Firestore
  const handleUpdateTransaction = async (updatedTx: Transaction | Omit<Transaction, 'id'>) => {
    if (!('id' in updatedTx)) return;
    const oldTx = transactions.find((t) => t.id === updatedTx.id);

    try {
      await saveTransactionToFirestore(updatedTx as Transaction);

      // Revert old transaction effect and apply new transaction effect across all affected accounts
      if (oldTx) {
        const balanceDeltas = new Map<string, number>();
        const addDelta = (accountId: string | undefined, delta: number) => {
          if (!accountId || delta === 0) return;
          balanceDeltas.set(accountId, (balanceDeltas.get(accountId) || 0) + delta);
        };

        // 1. Rollback old transaction
        if (oldTx.type === 'expense') addDelta(oldTx.accountId, oldTx.amount);
        else if (oldTx.type === 'income') addDelta(oldTx.accountId, -oldTx.amount);
        else if (oldTx.type === 'transfer') {
          addDelta(oldTx.accountId, oldTx.amount);
          addDelta(oldTx.destinationAccountId, -oldTx.amount);
        }

        // 2. Apply updated transaction
        if (updatedTx.type === 'expense') addDelta(updatedTx.accountId, -updatedTx.amount);
        else if (updatedTx.type === 'income') addDelta(updatedTx.accountId, updatedTx.amount);
        else if (updatedTx.type === 'transfer') {
          addDelta(updatedTx.accountId, -updatedTx.amount);
          addDelta(updatedTx.destinationAccountId, updatedTx.amount);
        }

        for (const [accId, delta] of balanceDeltas.entries()) {
          if (delta === 0) continue;
          const acc = accounts.find((a) => a.id === accId);
          if (acc) {
            await saveAccountToFirestore({ ...acc, balance: acc.balance + delta });
          }
        }
      }

      showToast('Transaksi diperbarui di Firebase Firestore!');
      setEditingTransaction(null);
    } catch (err) {
      console.error('Error updating transaction in Firestore:', err);
      showToast('Gagal memperbarui transaksi.');
    }
  };

  // Delete transaction from Firestore
  const handleDeleteTransaction = async (transactionId: string) => {
    const tx = transactions.find((t) => t.id === transactionId);
    if (!tx) return;

    // Optimistic UI updates
    setTransactions((prev) => prev.filter((t) => t.id !== transactionId));

    const acc = accounts.find((a) => a.id === tx.accountId);
    let updatedAcc: Account | undefined;
    if (acc) {
      let rolledBalance = acc.balance;
      if (tx.type === 'expense') rolledBalance += tx.amount;
      if (tx.type === 'income') rolledBalance -= tx.amount;
      if (tx.type === 'transfer') rolledBalance += tx.amount;
      updatedAcc = { ...acc, balance: rolledBalance };
      setAccounts((prev) => prev.map((a) => (a.id === updatedAcc!.id ? updatedAcc! : a)));
    }

    let updatedDest: Account | undefined;
    if (tx.type === 'transfer' && tx.destinationAccountId) {
      const destAcc = accounts.find((a) => a.id === tx.destinationAccountId);
      if (destAcc) {
        updatedDest = { ...destAcc, balance: destAcc.balance - tx.amount };
        setAccounts((prev) => prev.map((a) => (a.id === updatedDest!.id ? updatedDest! : a)));
      }
    }

    try {
      await deleteTransactionFromFirestore(transactionId);

      if (updatedAcc) {
        await saveAccountToFirestore(updatedAcc);
      }
      if (updatedDest) {
        await saveAccountToFirestore(updatedDest);
      }

      showToast('Transaksi telah dihapus permanen dari Firebase Firestore.');
    } catch (err) {
      console.error('Error deleting transaction in Firestore:', err);
      showToast('Gagal menghapus transaksi.');
    }
  };

  // Debt & Receivable Handlers (Firestore)
  const handleSaveDebt = async (debt: DebtRecord) => {
    try {
      await saveDebtToFirestore(debt);
      showToast(
        debt.type === 'payable'
          ? `Catatan hutang "${debt.title}" berhasil disimpan di cloud!`
          : `Catatan piutang "${debt.title}" berhasil disimpan di cloud!`
      );
    } catch (err) {
      console.error('Error saving debt to Firestore:', err);
      showToast('Gagal menyimpan catatan hutang/piutang ke cloud.');
    }
  };

  const handleDeleteDebt = async (debtId: string) => {
    try {
      await deleteDebtFromFirestore(debtId);
      showToast('Catatan hutang/piutang dihapus dari Firebase Firestore.');
    } catch (err) {
      console.error('Error deleting debt from Firestore:', err);
      showToast('Gagal menghapus catatan.');
    }
  };

  // Account Management Handlers (Firestore)
  // Note: AccountModal displays today's effective balance, so add back any future-dated delta when saving to Firestore
  const handleSaveAccount = async (account: Account) => {
    try {
      const futureDelta = futureAccountDeltas.get(account.id) || 0;
      const accountToStore: Account =
        futureDelta !== 0
          ? { ...account, balance: account.balance + futureDelta }
          : account;
      await saveAccountToFirestore(accountToStore);
      showToast(
        editingAccount
          ? `Akun "${account.name}" diperbarui di Firebase!`
          : `Akun "${account.name}" tersimpan di Firebase Firestore!`
      );
    } catch (err) {
      console.error('Error saving account to Firestore:', err);
      showToast('Gagal menyimpan akun ke Firestore.');
    }
  };

  const handleResetAccountBalance = async (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    try {
      const futureDelta = futureAccountDeltas.get(accountId) || 0;
      await updateAccountBalanceInFirestore(accountId, futureDelta);
      showToast(`Saldo akun "${acc?.name || ''}" saat ini telah di-reset menjadi Rp 0.`);
    } catch (err) {
      console.error('Error resetting account balance in Firestore:', err);
      showToast('Gagal me-reset saldo akun.');
    }
  };

  const handleClearAccountTransactions = async (accountId: string) => {
    const acc = accounts.find((a) => a.id === accountId);
    try {
      const count = await deleteTransactionsByAccountId(accountId);
      await updateAccountBalanceInFirestore(accountId, 0);
      showToast(`${count} transaksi pada akun "${acc?.name || ''}" dibersihkan dan saldo di-reset ke Rp 0.`);
    } catch (err) {
      console.error('Error clearing account transactions in Firestore:', err);
      showToast('Gagal membersihkan transaksi akun.');
    }
  };

  const handleDeleteAccount = async (accountId: string, deleteLinkedTransactions = false) => {
    const accToDelete = accounts.find((a) => a.id === accountId);
    try {
      await deleteAccountFromFirestore(accountId, deleteLinkedTransactions);
      showToast(
        deleteLinkedTransactions
          ? `Akun "${accToDelete?.name || ''}" beserta transaksi terkait berhasil dihapus.`
          : `Akun "${accToDelete?.name || ''}" berhasil dihapus dari Firebase Firestore.`
      );
    } catch (err) {
      console.error('Error deleting account from Firestore:', err);
      showToast('Gagal menghapus akun.');
    }
  };

  // Budget updates to Firestore
  const handleUpdateBudgets = async (updatedBudgets: Budget[]) => {
    try {
      await saveAllBudgetsToFirestore(updatedBudgets);
      showToast('Anggaran diperbarui di Firebase Firestore!');
    } catch (err) {
      console.error('Error saving budgets to Firestore:', err);
    }
  };

  const handleDeleteBudget = async (budgetId: string) => {
    try {
      await deleteBudgetFromFirestore(budgetId);
      showToast('Anggaran kategori dihapus dari Firebase Firestore.');
    } catch (err) {
      console.error('Error deleting budget from Firestore:', err);
    }
  };

  // Goal updates to Firestore
  const handleUpdateGoals = async (updatedGoals: FinancialGoal[]) => {
    try {
      await saveAllGoalsToFirestore(updatedGoals);
      showToast('Target tabungan diperbarui di Firebase Firestore!');
    } catch (err) {
      console.error('Error saving goals to Firestore:', err);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await deleteGoalFromFirestore(goalId);
      showToast('Target tabungan dihapus dari Firebase Firestore.');
    } catch (err) {
      console.error('Error deleting goal from Firestore:', err);
    }
  };

  // Reset to initial demo data in Firestore
  const handleResetData = () => {
    setIsResetConfirmOpen(true);
  };

  const handleExecuteReset = async () => {
    try {
      await resetAllFirestoreData();
      showToast('Data di Firebase Firestore berhasil di-reset ke data bawaan.');
    } catch (err) {
      console.error('Error resetting Firestore data:', err);
      showToast('Gagal me-reset data di Firestore.');
    } finally {
      setIsResetConfirmOpen(false);
    }
  };

  // Wait for initial cloud lock check on fresh devices before showing workspace (prevents data flash)
  if (!isLockCloudReady && !appLockConfig?.enabled) {
    return (
      <div className="min-h-screen w-full bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6 select-none">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Memeriksa keamanan aplikasi...
          </p>
        </div>
      </div>
    );
  }

  // Render full-screen PIN / Biometric lock gate before mounting sensitive financial workspace
  if (appLockConfig?.enabled && !isAppUnlocked) {
    return (
      <AppLockScreen
        config={appLockConfig}
        onUnlock={handleUnlockApp}
        onConfigUpdate={(next) => {
          setAppLockConfig(next);
          if (!next || !next.enabled) {
            handleUnlockApp();
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8FA] dark:bg-[#090D16] bg-mesh-light dark:bg-mesh-dark text-slate-900 dark:text-slate-100 font-sans antialiased selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      {/* Executive Desktop & Mobile Drawer Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenNewTransaction={() => setIsNewTxModalOpen(true)}
        onOpenQuickScan={() => setActiveTab('receipt')}
        onOpenAndroidModal={() => setIsAndroidModalOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onResetData={handleResetData}
        isPrivacyMode={isPrivacyMode}
        onTogglePrivacy={handleTogglePrivacy}
        isDbConnected={isDbLoaded}
        totalNetWorth={totalNetWorth}
        currentSisaKas={cashSummary.currentSisaKas}
        activeDebtsCount={activeDebtsCount}
        accountsCount={effectiveAccounts.length}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isAppLockEnabled={Boolean(appLockConfig?.enabled)}
        onOpenAppLockSettings={() => setIsAppLockModalOpen(true)}
      />

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Cockpit Topbar */}
        <Header
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenNewTransaction={() => setIsNewTxModalOpen(true)}
          onOpenQuickScan={() => setActiveTab('receipt')}
          onOpenAndroidModal={() => setIsAndroidModalOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isPrivacyMode={isPrivacyMode}
          onTogglePrivacy={handleTogglePrivacy}
          isDbConnected={isDbLoaded}
          isAppLockEnabled={Boolean(appLockConfig?.enabled)}
          onOpenAppLockSettings={() => setIsAppLockModalOpen(true)}
          onLockAppNow={handleLockAppNow}
        />

        {/* Dynamic Main Content Workspace */}
        <main className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex-1 max-w-7xl mx-auto">
          {activeTab === 'dashboard' && (
            <Dashboard
              accounts={effectiveAccounts}
              transactions={transactions}
              budgets={budgets}
              goals={goals}
              debts={debts}
              healthScore={healthScore}
              isPrivacyMode={isPrivacyMode}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenNewTransaction={(date) => {
                setEditingTransaction(null);
                setNewTxDefaultDate(date);
                setNewTxDefaultType('expense');
                setIsNewTxModalOpen(true);
              }}
              onSelectTransaction={(tx) => setSelectedTransactionDetail(tx)}
              onAddNewAccount={() => {
                setEditingAccount(null);
                setIsAccountModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setEditingAccount(acc);
                setIsAccountModalOpen(true);
              }}
              onDeleteAccount={handleDeleteAccount}
              onResetAccountBalance={handleResetAccountBalance}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsPortfolio
              accounts={effectiveAccounts}
              transactions={transactions}
              totalNetWorth={totalNetWorth}
              onAddAccount={() => {
                setEditingAccount(null);
                setIsAccountModalOpen(true);
              }}
              onEditAccount={(acc) => {
                setEditingAccount(acc);
                setIsAccountModalOpen(true);
              }}
              onResetAccountBalance={handleResetAccountBalance}
              onViewTransaction={(tx) => setSelectedTransactionDetail(tx)}
              onNavigateTransactions={() => setActiveTab('transactions')}
              onAddTransaction={() => {
                setEditingTransaction(null);
                setNewTxDefaultType('expense');
                setIsNewTxModalOpen(true);
              }}
            />
          )}

          {activeTab === 'forecast' && (
            <div className="space-y-5 pb-8">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Kalender Kas & Proyeksi Harian
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pantau arus kas harian, jadwal pemasukan/pengeluaran, dan estimasi sisa kas berjalan
                </p>
              </div>
              <CashForecastCalendar
                accounts={effectiveAccounts}
                transactions={transactions}
                debts={debts}
                budgets={budgets}
                isPrivacyMode={isPrivacyMode}
                onOpenNewTransaction={(date) => {
                  setEditingTransaction(null);
                  setNewTxDefaultDate(date);
                  setNewTxDefaultType('expense');
                  setIsNewTxModalOpen(true);
                }}
                onSelectTransaction={(tx) => setSelectedTransactionDetail(tx)}
                onNavigateToDebts={() => setActiveTab('debts')}
              />
            </div>
          )}

          {activeTab === 'advisor' && (
            <AiFinancialAdvisor
              accounts={effectiveAccounts}
              transactions={transactions}
              budgets={budgets}
              goals={goals}
              debts={debts}
              totalNetWorth={totalNetWorth}
              currentSisaKas={cashSummary.currentSisaKas}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionList
              transactions={transactions}
              accounts={effectiveAccounts}
              debts={debts}
              isPrivacyMode={isPrivacyMode}
              onOpenNewTransaction={(type) => {
                setEditingTransaction(null);
                setNewTxDefaultType(type || 'expense');
                setIsNewTxModalOpen(true);
              }}
              onNavigateToDebts={() => setActiveTab('debts')}
              onEditTransaction={(tx) => {
                setEditingTransaction(tx);
                setIsNewTxModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onSelectTransaction={(tx) => setSelectedTransactionDetail(tx)}
            />
          )}

          {activeTab === 'debts' && (
            <DebtReceivable
              debts={debts}
              accounts={effectiveAccounts}
              transactions={transactions}
              onSaveDebt={handleSaveDebt}
              onDeleteDebt={handleDeleteDebt}
              onAddTransaction={handleAddTransaction}
            />
          )}

          {activeTab === 'aichat' && (
            <AiChatInput
              accounts={effectiveAccounts}
              chatHistory={chatHistory}
              onSaveChatMessage={async (msg) => {
                try {
                  await addChatMessageToFirestore(msg);
                } catch (err) {
                  console.error('Error saving chat message to Firestore:', err);
                }
              }}
              onAddTransaction={handleAddTransaction}
              financialContextSummary={{
                totalBalance: totalNetWorth,
                accountsCount: effectiveAccounts.length,
                debtsCount: debts.length,
                availableAccounts: effectiveAccounts.map((a) => ({
                  id: a.id,
                  name: a.name,
                  type: a.type,
                  provider: a.provider,
                  balance: a.balance,
                })),
              }}
            />
          )}

          {activeTab === 'receipt' && (
            <ReceiptScanner
              accounts={effectiveAccounts}
              onAddTransaction={handleAddTransaction}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsAndGoals
              budgets={budgets}
              goals={goals}
              transactions={transactions}
              accounts={effectiveAccounts}
              viewMode="budgets"
              onUpdateBudgets={handleUpdateBudgets}
              onUpdateGoals={handleUpdateGoals}
              onDeleteBudget={handleDeleteBudget}
              onDeleteGoal={handleDeleteGoal}
              onAddTransaction={handleAddTransaction}
            />
          )}

          {activeTab === 'goals' && (
            <BudgetsAndGoals
              budgets={budgets}
              goals={goals}
              transactions={transactions}
              accounts={effectiveAccounts}
              viewMode="goals"
              onUpdateBudgets={handleUpdateBudgets}
              onUpdateGoals={handleUpdateGoals}
              onDeleteBudget={handleDeleteBudget}
              onDeleteGoal={handleDeleteGoal}
              onAddTransaction={handleAddTransaction}
            />
          )}

          {activeTab === 'salary' && (
            <SalaryCalculator
              accounts={effectiveAccounts}
              isPrivacyMode={isPrivacyMode}
              onSaveSalaryToIncome={(salaryRes, targetAccId) => {
                const monthNames = [
                  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
                ];
                const periodText = `${monthNames[salaryRes.input.periodMonth - 1]} ${salaryRes.input.periodYear}`;
                handleAddTransaction({
                  date: new Date().toISOString().split('T')[0],
                  title: `Gaji Karyawan (${salaryRes.input.employeeName || 'Saya'}) - ${periodText}`,
                  amount: salaryRes.netSalary,
                  type: 'income',
                  category: 'Gaji & Payroll',
                  subCategory: 'Gaji Bersih (THP)',
                  accountId: targetAccId,
                  paymentMethod: 'Transfer Payroll',
                  notes: `Gaji Bruto: ${formatRupiah(salaryRes.grossSalary)}, Potongan BPJS: ${formatRupiah(salaryRes.bpjs.totalEmployeeBpjs)}, PPh 21 TER: ${formatRupiah(salaryRes.pph21.monthlyPph21)}, Potongan Lain: ${formatRupiah(salaryRes.otherDeductionsTotal)}`,
                  tags: ['Gaji', 'Payroll', 'THP', periodText],
                  source: 'manual',
                  isVerified: true,
                });
                showToast(`Gaji sebesar ${formatRupiah(salaryRes.netSalary)} berhasil dicatat ke Kas Masuk!`);
              }}
            />
          )}
        </main>

        {/* Quiet Minimal Footer */}
        <footer className="hidden lg:block border-t border-slate-200/70 dark:border-slate-800/70 py-3 text-xs text-slate-400 dark:text-slate-500 mt-auto">
          <div className="w-full px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex items-center justify-between">
            <span>ArthaSmart</span>
            <span>Tekan Ctrl+K untuk pencarian cepat</span>
          </div>
        </footer>
      </div>

      {/* Global Command Palette Spotlight Search Modal */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={setActiveTab}
        onOpenNewTransaction={() => setIsNewTxModalOpen(true)}
        onOpenQuickScan={() => setActiveTab('receipt')}
        onSelectTransaction={(tx) => setSelectedTransactionDetail(tx)}
        accounts={effectiveAccounts}
        transactions={transactions}
        debts={debts}
        goals={goals}
        budgets={budgets}
        isPrivacyMode={isPrivacyMode}
        onTogglePrivacy={handleTogglePrivacy}
      />

      {/* Android Mobile Native Bottom Navigation Bar */}
      <AndroidBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenNewTransaction={() => setIsNewTxModalOpen(true)}
        onOpenQuickScan={() => setActiveTab('receipt')}
      />

      {/* Android PWA / APK Install Modal Guide */}
      <AndroidInstallModal
        isOpen={isAndroidModalOpen}
        onClose={() => setIsAndroidModalOpen(false)}
      />

      {/* Transaction Add / Edit Modal */}
      <TransactionModal
        isOpen={isNewTxModalOpen}
        onClose={() => {
          setIsNewTxModalOpen(false);
          setEditingTransaction(null);
          setNewTxDefaultDate(undefined);
        }}
        onSave={(tx) => {
          if (editingTransaction) {
            handleUpdateTransaction(tx);
          } else {
            handleAddTransaction(tx);
          }
        }}
        editTransaction={editingTransaction}
        accounts={effectiveAccounts}
        defaultType={newTxDefaultType}
        defaultDate={newTxDefaultDate}
      />

      {/* Transaction Details Modal */}
      <TransactionDetailModal
        transaction={selectedTransactionDetail}
        accounts={effectiveAccounts}
        onClose={() => setSelectedTransactionDetail(null)}
        onEdit={(tx) => {
          setSelectedTransactionDetail(null);
          setEditingTransaction(tx);
          setIsNewTxModalOpen(true);
        }}
        onDelete={handleDeleteTransaction}
      />

      {/* Account Add / Edit Modal */}
      <AccountModal
        isOpen={isAccountModalOpen}
        onClose={() => {
          setIsAccountModalOpen(false);
          setEditingAccount(null);
        }}
        onSave={handleSaveAccount}
        onDelete={handleDeleteAccount}
        onResetBalance={handleResetAccountBalance}
        onClearTransactions={handleClearAccountTransactions}
        editAccount={editingAccount}
        accountsCount={effectiveAccounts.length}
      />

      {/* Global Reset Data Confirmation Modal */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Reset Seluruh Data Keuangan?"
        message="Apakah Anda yakin ingin mengatur ulang seluruh data keuangan di cloud Firestore ke data contoh bawaan? Seluruh transaksi, rekening, dan catatan akan di-reset."
        confirmText="Ya, Reset Data Bawaan"
        cancelText="Batal"
        variant="danger"
        icon="alert"
        onConfirm={handleExecuteReset}
        onClose={() => setIsResetConfirmOpen(false)}
      />

      {/* Theme and Color Palette Selector Modal */}
      <ThemeSelectorModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
      />

      {/* App Lock (PIN & Biometrics) Settings Modal */}
      <AppLockSettingsModal
        isOpen={isAppLockModalOpen}
        config={appLockConfig}
        onClose={() => setIsAppLockModalOpen(false)}
        onConfigUpdate={(next) => {
          hasUnlockedSessionRef.current = true;
          setAppLockConfig(next);
          if (!next || !next.enabled) {
            setIsAppUnlocked(true);
          }
        }}
        onLockNow={handleLockAppNow}
        onShowToast={showToast}
      />

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 p-3.5 sm:p-4 bg-slate-900 text-white rounded-2xl text-xs font-semibold shadow-xl border border-slate-800 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2">
          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Check className="w-3.5 h-3.5" />
          </div>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
