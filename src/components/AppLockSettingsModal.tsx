import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  Fingerprint,
  ShieldCheck,
  KeyRound,
  Check,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  AppLockConfig,
  AutoLockOption,
  hashPin,
  verifyPin,
  isValidPinFormat,
  saveAppLockConfig,
  clearAppLockConfig,
  toCloudPinLockPayload,
  checkBiometricSupport,
  registerBiometricCredential,
} from '../utils/appLock';
import { saveCloudAppLock, disableCloudAppLock } from '../services/firebaseDb';

interface AppLockSettingsModalProps {
  isOpen: boolean;
  config: AppLockConfig | null;
  onClose: () => void;
  onConfigUpdate: (next: AppLockConfig | null) => void;
  onLockNow: () => void;
  onShowToast?: (msg: string) => void;
}

type ModalMode = 'overview' | 'setup_pin' | 'change_pin' | 'disable_pin';

export const AppLockSettingsModal: React.FC<AppLockSettingsModalProps> = ({
  isOpen,
  config,
  onClose,
  onConfigUpdate,
  onLockNow,
  onShowToast,
}) => {
  const [mode, setMode] = useState<ModalMode>('overview');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isBioLoading, setIsBioLoading] = useState(false);
  const [bioSupport, setBioSupport] = useState<{
    checked: boolean;
    supported: boolean;
    inIframe: boolean;
    reason?: string;
  }>({ checked: false, supported: false, inIframe: false });

  useEffect(() => {
    if (!isOpen) return;
    setMode(config?.enabled ? 'overview' : 'setup_pin');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setErrorMsg(null);

    checkBiometricSupport().then((res) => {
      setBioSupport({ checked: true, ...res });
    });
  }, [isOpen, config?.enabled]);

  if (!isOpen) return null;

  const sanitizePinInput = (val: string) => val.replace(/\D/g, '').slice(0, 6);

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidPinFormat(newPin)) {
      setErrorMsg('PIN harus terdiri dari tepat 6 angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setErrorMsg('Konfirmasi PIN tidak cocok.');
      return;
    }

    setIsSaving(true);
    try {
      const { hash, salt } = await hashPin(newPin);
      const nextConfig: AppLockConfig = {
        enabled: true,
        pinHash: hash,
        pinSalt: salt,
        biometricEnabled: false,
        autoLock: '1m',
        failedAttempts: 0,
        lockoutUntil: null,
        updatedAt: new Date().toISOString(),
      };
      await saveCloudAppLock(toCloudPinLockPayload(nextConfig));
      saveAppLockConfig(nextConfig);
      onConfigUpdate(nextConfig);
      setNewPin('');
      setConfirmPin('');
      setMode('overview');
      onShowToast?.('PIN 6 digit aktif & tersinkron ke semua perangkat.');
    } catch {
      setErrorMsg('Gagal menyimpan PIN ke cloud. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setErrorMsg(null);

    if (!isValidPinFormat(currentPin)) {
      setErrorMsg('Masukkan PIN lama 6 digit terlebih dahulu.');
      return;
    }
    if (!isValidPinFormat(newPin)) {
      setErrorMsg('PIN baru harus terdiri dari 6 angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setErrorMsg('Konfirmasi PIN baru tidak cocok.');
      return;
    }

    setIsSaving(true);
    try {
      const matched = await verifyPin(currentPin, config);
      if (!matched) {
        setErrorMsg('PIN lama tidak sesuai.');
        return;
      }
      const { hash, salt } = await hashPin(newPin);
      const nextConfig: AppLockConfig = {
        ...config,
        pinHash: hash,
        pinSalt: salt,
        failedAttempts: 0,
        lockoutUntil: null,
        updatedAt: new Date().toISOString(),
      };
      await saveCloudAppLock(toCloudPinLockPayload(nextConfig));
      saveAppLockConfig(nextConfig);
      onConfigUpdate(nextConfig);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setMode('overview');
      onShowToast?.('PIN 6 digit berhasil diperbarui di semua perangkat.');
    } catch {
      setErrorMsg('Gagal memperbarui PIN ke cloud. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisableLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setErrorMsg(null);

    if (!isValidPinFormat(currentPin)) {
      setErrorMsg('Masukkan PIN 6 digit Anda untuk menonaktifkan kunci.');
      return;
    }

    setIsSaving(true);
    try {
      const matched = await verifyPin(currentPin, config);
      if (!matched) {
        setErrorMsg('PIN yang dimasukkan salah.');
        return;
      }
      await disableCloudAppLock();
      clearAppLockConfig();
      onConfigUpdate(null);
      setCurrentPin('');
      onShowToast?.('Kunci PIN dinonaktifkan di semua perangkat.');
      onClose();
    } catch {
      setErrorMsg('Gagal menonaktifkan kunci di cloud. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleBiometric = async () => {
    if (!config) return;
    setErrorMsg(null);

    if (config.biometricEnabled) {
      const nextConfig: AppLockConfig = {
        ...config,
        biometricEnabled: false,
        biometricCredentialId: undefined,
        updatedAt: new Date().toISOString(),
      };
      saveAppLockConfig(nextConfig);
      onConfigUpdate(nextConfig);
      onShowToast?.('Kunci biometrik dinonaktifkan. PIN tetap aktif.');
      return;
    }

    setIsBioLoading(true);
    try {
      const res = await registerBiometricCredential();
      if (res.ok && res.credentialId) {
        const nextConfig: AppLockConfig = {
          ...config,
          biometricEnabled: true,
          biometricCredentialId: res.credentialId,
          updatedAt: new Date().toISOString(),
        };
        saveAppLockConfig(nextConfig);
        onConfigUpdate(nextConfig);
        onShowToast?.('Biometrik (Sidik Jari / Face ID) berhasil diaktifkan.');
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setIsBioLoading(false);
    }
  };

  const handleAutoLockChange = (autoLock: AutoLockOption) => {
    if (!config) return;
    const nextConfig: AppLockConfig = {
      ...config,
      autoLock,
      updatedAt: new Date().toISOString(),
    };
    saveAppLockConfig(nextConfig);
    onConfigUpdate(nextConfig);
    saveCloudAppLock(toCloudPinLockPayload(nextConfig)).catch(() => {
      // Keep local update if offline
    });
  };

  const autoLockOptions: Array<{ id: AutoLockOption; label: string }> = [
    { id: 'immediate', label: 'Saat pindah tab' },
    { id: '1m', label: '1 menit idle' },
    { id: '5m', label: '5 menit idle' },
    { id: 'never', label: 'Manual saja' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain p-3 sm:p-4 md:p-6 bg-slate-950/60 backdrop-blur-xs flex min-h-full items-center justify-center animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 w-full max-w-3xl my-auto rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Keamanan & Kunci Aplikasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lindungi akses aplikasi dengan PIN 6 digit dan biometrik perangkat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Landscape 2-Column Body */}
        <div className="p-5 overflow-y-auto overscroll-contain flex-1 modal-scroll">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left Column (5 cols): Status & Protection Info */}
            <div className="md:col-span-5 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Status Kunci
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      config?.enabled
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {config?.enabled ? 'Aktif' : 'Belum Aktif'}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">PIN 6 Digit (Cloud)</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {config?.enabled ? 'Tersinkron' : 'Belum diatur'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Biometrik (Perangkat ini)</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {config?.biometricEnabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </div>

                {config?.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLockNow();
                    }}
                    className="w-full mt-2 py-2 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Kunci Aplikasi Sekarang</span>
                  </button>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5 leading-relaxed">
                <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Sinkronisasi & Keamanan</span>
                </div>
                <p>
                  PIN 6 digit dienkripsi secara acak sebelum disinkronkan ke cloud sehingga berlaku di semua perangkat Anda. Sensor biometrik (sidik jari / Face ID) tetap disimpan khusus di masing-masing perangkat.
                </p>
              </div>
            </div>

            {/* Right Column (7 cols): Interactive Configuration */}
            <div className="md:col-span-7 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Setup PIN Form */}
              {mode === 'setup_pin' && (
                <form onSubmit={handleSetupPin} className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Buat PIN 6 Digit
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      PIN diperlukan terlebih dahulu sebelum mengaktifkan sidik jari atau Face ID sebagai cadangan akses.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        PIN Baru (6 angka)
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(sanitizePinInput(e.target.value))}
                        placeholder="••••••"
                        autoFocus
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Konfirmasi PIN Baru
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(sanitizePinInput(e.target.value))}
                        placeholder="••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving || newPin.length < 6 || confirmPin.length < 6}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>Aktifkan Kunci PIN</span>
                  </button>
                </form>
              )}

              {/* Active Overview Mode */}
              {mode === 'overview' && config?.enabled && (
                <div className="space-y-4">
                  {/* Biometric Toggle Card */}
                  <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                        <Fingerprint className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Buka dengan Biometrik
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {bioSupport.checked && !bioSupport.supported
                            ? bioSupport.reason
                            : 'Gunakan sidik jari, Face ID, atau Windows Hello perangkat ini.'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBioLoading || (bioSupport.checked && !bioSupport.supported && !config.biometricEnabled)}
                      onClick={handleToggleBiometric}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        config.biometricEnabled
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isBioLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : config.biometricEnabled ? (
                        'Nonaktifkan'
                      ) : (
                        'Aktifkan'
                      )}
                    </button>
                  </div>

                  {/* Auto-lock selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Kunci Otomatis
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {autoLockOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAutoLockChange(opt.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-colors cursor-pointer ${
                            config.autoLock === opt.id
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 font-semibold'
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Manage PIN actions */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setCurrentPin('');
                        setNewPin('');
                        setConfirmPin('');
                        setMode('change_pin');
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Ubah PIN</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setCurrentPin('');
                        setMode('disable_pin');
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Nonaktifkan Kunci</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Change PIN Form */}
              {mode === 'change_pin' && config?.enabled && (
                <form onSubmit={handleChangePin} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Ubah PIN 6 Digit
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode('overview');
                      }}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      PIN Saat Ini
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(sanitizePinInput(e.target.value))}
                      placeholder="••••••"
                      autoFocus
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        PIN Baru
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(sanitizePinInput(e.target.value))}
                        placeholder="••••••"
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Konfirmasi PIN Baru
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(sanitizePinInput(e.target.value))}
                        placeholder="••••••"
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving || currentPin.length < 6 || newPin.length < 6 || confirmPin.length < 6}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>Simpan PIN Baru</span>
                  </button>
                </form>
              )}

              {/* Disable Lock Form */}
              {mode === 'disable_pin' && config?.enabled && (
                <form onSubmit={handleDisableLock} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Nonaktifkan Kunci Aplikasi
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode('overview');
                      }}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Konfirmasi dengan PIN 6 digit Anda untuk menonaktifkan kunci PIN dan biometrik.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      PIN Saat Ini
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(sanitizePinInput(e.target.value))}
                      placeholder="••••••"
                      autoFocus
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSaving || currentPin.length < 6}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    <span>Nonaktifkan Kunci</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
