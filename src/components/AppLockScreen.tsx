import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lock,
  Fingerprint,
  Delete,
  AlertCircle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  AppLockConfig,
  MAX_PIN_ATTEMPTS,
  LOCKOUT_DURATION_MS,
  verifyPin,
  verifyBiometricCredential,
  saveAppLockConfig,
  clearAppLockConfig,
} from '../utils/appLock';
import { disableCloudAppLock } from '../services/firebaseDb';

interface AppLockScreenProps {
  config: AppLockConfig;
  onUnlock: () => void;
  onConfigUpdate: (next: AppLockConfig | null) => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  config,
  onUnlock,
  onConfigUpdate,
}) => {
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState<boolean>(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const [showForgotConfirm, setShowForgotConfirm] = useState<boolean>(false);
  const [isResettingLock, setIsResettingLock] = useState<boolean>(false);
  const autoPromptedRef = useRef<boolean>(false);

  // Sync cooldown countdown if locked out
  useEffect(() => {
    const updateCountdown = () => {
      if (config.lockoutUntil && config.lockoutUntil > Date.now()) {
        setCooldownSeconds(Math.ceil((config.lockoutUntil - Date.now()) / 1000));
      } else {
        setCooldownSeconds(0);
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 500);
    return () => window.clearInterval(timer);
  }, [config.lockoutUntil]);

  const isLockedOut = cooldownSeconds > 0;

  // Trigger biometric prompt
  const handleBiometricUnlock = useCallback(async () => {
    if (!config.biometricEnabled || !config.biometricCredentialId || isBiometricLoading) {
      return;
    }
    setErrorMsg(null);
    setIsBiometricLoading(true);
    try {
      const res = await verifyBiometricCredential(config.biometricCredentialId);
      if (res.ok) {
        // Reset failed attempts on successful biometric unlock
        if (config.failedAttempts > 0 || config.lockoutUntil) {
          const resetConfig: AppLockConfig = {
            ...config,
            failedAttempts: 0,
            lockoutUntil: null,
          };
          saveAppLockConfig(resetConfig);
          onConfigUpdate(resetConfig);
        }
        onUnlock();
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setIsBiometricLoading(false);
    }
  }, [config, isBiometricLoading, onConfigUpdate, onUnlock]);

  // Attempt auto-prompt biometric once on mount when enabled (non-intrusive)
  useEffect(() => {
    if (
      config.biometricEnabled &&
      config.biometricCredentialId &&
      !autoPromptedRef.current
    ) {
      autoPromptedRef.current = true;
      const t = window.setTimeout(() => {
        handleBiometricUnlock();
      }, 250);
      return () => window.clearTimeout(t);
    }
  }, [config.biometricEnabled, config.biometricCredentialId, handleBiometricUnlock]);

  // Verify 6-digit PIN when completed
  const verifyEnteredPin = useCallback(
    async (enteredPin: string) => {
      if (isLockedOut || isVerifying) return;
      setIsVerifying(true);
      setErrorMsg(null);

      try {
        const matched = await verifyPin(enteredPin, config);
        if (matched) {
          setPin('');
          if (config.failedAttempts > 0 || config.lockoutUntil) {
            const resetConfig: AppLockConfig = {
              ...config,
              failedAttempts: 0,
              lockoutUntil: null,
            };
            saveAppLockConfig(resetConfig);
            onConfigUpdate(resetConfig);
          }
          onUnlock();
        } else {
          const nextAttempts = (config.failedAttempts || 0) + 1;
          const reachedMax = nextAttempts >= MAX_PIN_ATTEMPTS;
          const nextConfig: AppLockConfig = {
            ...config,
            failedAttempts: reachedMax ? 0 : nextAttempts,
            lockoutUntil: reachedMax ? Date.now() + LOCKOUT_DURATION_MS : null,
          };
          saveAppLockConfig(nextConfig);
          onConfigUpdate(nextConfig);
          setPin('');
          if (reachedMax) {
            setErrorMsg('Terlalu banyak percobaan salah. Tunggu 30 detik lalu coba lagi.');
          } else {
            const remaining = MAX_PIN_ATTEMPTS - nextAttempts;
            setErrorMsg(`PIN salah. Sisa ${remaining} percobaan sebelum jeda keamanan.`);
          }
        }
      } finally {
        setIsVerifying(false);
      }
    },
    [config, isLockedOut, isVerifying, onConfigUpdate, onUnlock]
  );

  const lastSubmittedPinRef = useRef<string | null>(null);

  useEffect(() => {
    if (pin.length === 6 && !isLockedOut && !isVerifying && lastSubmittedPinRef.current !== pin) {
      lastSubmittedPinRef.current = pin;
      void verifyEnteredPin(pin).finally(() => {
        lastSubmittedPinRef.current = null;
      });
    }
  }, [pin, isLockedOut, isVerifying, verifyEnteredPin]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isLockedOut || isVerifying || showForgotConfirm) return;
      setErrorMsg(null);
      setPin((prev) => (prev.length >= 6 ? prev : prev + digit));
    },
    [isLockedOut, isVerifying, showForgotConfirm]
  );

  const handleBackspace = useCallback(() => {
    if (isVerifying) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [isVerifying]);

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showForgotConfirm) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        setPin('');
        setErrorMsg(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, showForgotConfirm]);

  const handleResetLock = async () => {
    if (isResettingLock) return;
    setIsResettingLock(true);
    try {
      await disableCloudAppLock().catch(() => {
        // Proceed with local clear if offline
      });
      clearAppLockConfig();
      onConfigUpdate(null);
      onUnlock();
    } finally {
      setIsResettingLock(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6 select-none">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-xs">
        {/* Brand & Lock Header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
            ArthaSmart Terkunci
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {config.biometricEnabled
              ? 'Masukkan PIN 6 digit atau gunakan biometrik untuk membuka.'
              : 'Masukkan PIN 6 digit untuk membuka aplikasi.'}
          </p>
        </div>

        {/* Forgot PIN Confirmation View */}
        {showForgotConfirm ? (
          <div className="mt-6 space-y-4">
            <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Reset Kunci Aplikasi?</span>
              </div>
              <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                Kunci PIN 6 digit di cloud dan biometrik pada perangkat ini akan dinonaktifkan agar Anda bisa masuk kembali. Data transaksi keuangan Anda tidak terhapus.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isResettingLock}
                onClick={() => setShowForgotConfirm(false)}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={isResettingLock}
                onClick={handleResetLock}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {isResettingLock && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Nonaktifkan Kunci</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 6 PIN Dots */}
            <div className="mt-6 flex items-center justify-center gap-3" aria-label="Indikator PIN">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const filled = idx < pin.length;
                return (
                  <div
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                      filled
                        ? 'bg-indigo-600 dark:bg-indigo-400 scale-110'
                        : 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700'
                    }`}
                  />
                );
              })}
            </div>

            {/* Feedback / Cooldown Message */}
            <div className="min-h-[36px] mt-4 flex items-center justify-center text-center">
              {isLockedOut ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Coba lagi dalam {cooldownSeconds} detik</span>
                </div>
              ) : isVerifying || isBiometricLoading ? (
                <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                  <span>{isBiometricLoading ? 'Memverifikasi biometrik...' : 'Memverifikasi PIN...'}</span>
                </div>
              ) : errorMsg ? (
                <div className="inline-flex items-start gap-1.5 text-xs text-rose-600 dark:text-rose-400 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}
            </div>

            {/* Numeric Keypad */}
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isLockedOut || isVerifying}
                  onClick={() => handleDigit(digit)}
                  className="h-13 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 border border-slate-200/80 dark:border-slate-700/80 text-lg font-semibold font-mono text-slate-900 dark:text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {digit}
                </button>
              ))}

              {/* Bottom-left: Biometric button (if enabled) or spacer */}
              {config.biometricEnabled ? (
                <button
                  type="button"
                  disabled={isBiometricLoading}
                  onClick={handleBiometricUnlock}
                  title="Buka dengan Biometrik"
                  aria-label="Buka dengan Biometrik"
                  className="h-13 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-950/80 active:scale-95 border border-indigo-200/80 dark:border-indigo-800/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all cursor-pointer disabled:opacity-50"
                >
                  <Fingerprint className="w-5 h-5" />
                </button>
              ) : (
                <div className="h-13" />
              )}

              {/* Digit 0 */}
              <button
                type="button"
                disabled={isLockedOut || isVerifying}
                onClick={() => handleDigit('0')}
                className="h-13 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 border border-slate-200/80 dark:border-slate-700/80 text-lg font-semibold font-mono text-slate-900 dark:text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                0
              </button>

              {/* Backspace */}
              <button
                type="button"
                disabled={pin.length === 0 || isVerifying}
                onClick={handleBackspace}
                title="Hapus digit"
                aria-label="Hapus digit"
                className="h-13 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 border border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Dedicated Biometric CTA when enabled */}
            {config.biometricEnabled && (
              <button
                type="button"
                disabled={isBiometricLoading}
                onClick={handleBiometricUnlock}
                className="mt-4 w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Fingerprint className="w-4 h-4" />
                <span>Buka dengan Sidik Jari / Face ID</span>
              </button>
            )}

            {/* Forgot PIN Link */}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
              <button
                type="button"
                onClick={() => setShowForgotConfirm(true)}
                className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                Lupa PIN?
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
