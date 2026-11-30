// Local App Lock utility: PBKDF2-SHA256 salted PIN hashing + WebAuthn Platform Biometrics

export type AutoLockOption = 'never' | 'immediate' | '1m' | '5m';

export interface AppLockConfig {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
  autoLock: AutoLockOption;
  failedAttempts: number;
  lockoutUntil: number | null; // epoch ms
  updatedAt: string;
}

const APP_LOCK_STORAGE_KEY = 'arthasmart_app_lock_v1';
const PBKDF2_ITERATIONS = 100_000;
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30_000; // 30 seconds cooldown after 5 wrong attempts

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64Url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

/**
 * Derive a salted PBKDF2-SHA256 hash of a 6-digit PIN using Web Crypto API.
 */
export async function hashPin(pin: string, existingSaltHex?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    hash: bytesToHex(new Uint8Array(derivedBits)),
    salt: bytesToHex(saltBytes),
  };
}

export async function verifyPin(pin: string, config: AppLockConfig): Promise<boolean> {
  if (!isValidPinFormat(pin) || !config.pinHash || !config.pinSalt) return false;
  const { hash } = await hashPin(pin, config.pinSalt);
  return timingSafeEqualHex(hash, config.pinHash);
}

export function loadAppLockConfig(): AppLockConfig | null {
  try {
    const raw = localStorage.getItem(APP_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppLockConfig>;
    if (
      typeof parsed.enabled !== 'boolean' ||
      typeof parsed.pinHash !== 'string' ||
      typeof parsed.pinSalt !== 'string' ||
      !parsed.pinHash ||
      !parsed.pinSalt
    ) {
      return null;
    }
    return {
      enabled: parsed.enabled,
      pinHash: parsed.pinHash,
      pinSalt: parsed.pinSalt,
      biometricEnabled: Boolean(parsed.biometricEnabled && parsed.biometricCredentialId),
      biometricCredentialId: typeof parsed.biometricCredentialId === 'string' ? parsed.biometricCredentialId : undefined,
      autoLock:
        parsed.autoLock === 'immediate' ||
        parsed.autoLock === '1m' ||
        parsed.autoLock === '5m' ||
        parsed.autoLock === 'never'
          ? parsed.autoLock
          : '1m',
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockoutUntil: typeof parsed.lockoutUntil === 'number' ? parsed.lockoutUntil : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveAppLockConfig(config: AppLockConfig): void {
  try {
    localStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAppLockConfig(): void {
  try {
    localStorage.removeItem(APP_LOCK_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export interface CloudPinLockPayload {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  autoLock: AutoLockOption;
  updatedAt: string;
}

/**
 * Extract only the cloud-safe fields (never includes device-local biometric credential IDs).
 */
export function toCloudPinLockPayload(config: AppLockConfig): CloudPinLockPayload {
  return {
    enabled: config.enabled,
    pinHash: config.pinHash,
    pinSalt: config.pinSalt,
    autoLock: config.autoLock,
    updatedAt: config.updatedAt,
  };
}

/**
 * Merge cloud-synced PIN settings with this device's local biometric registration & cooldown counters.
 */
export function mergeCloudAndLocalLockConfig(
  cloud: CloudPinLockPayload,
  local: AppLockConfig | null
): AppLockConfig {
  return {
    enabled: cloud.enabled,
    pinHash: cloud.pinHash,
    pinSalt: cloud.pinSalt,
    autoLock: cloud.autoLock,
    updatedAt: cloud.updatedAt,
    biometricEnabled: Boolean(local?.biometricEnabled && local?.biometricCredentialId),
    biometricCredentialId: local?.biometricCredentialId,
    failedAttempts: local?.failedAttempts ?? 0,
    lockoutUntil: local?.lockoutUntil ?? null,
  };
}

/**
 * Check whether WebAuthn Platform Biometric Authenticator (Face ID, Touch ID, Windows Hello, Android Biometrics)
 * is available in this browser/device context.
 */
export async function checkBiometricSupport(): Promise<{
  supported: boolean;
  inIframe: boolean;
  reason?: string;
}> {
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  if (typeof window === 'undefined' || !window.isSecureContext) {
    return {
      supported: false,
      inIframe,
      reason: 'Biometrik membutuhkan koneksi HTTPS yang aman.',
    };
  }

  if (!window.PublicKeyCredential || typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
    return {
      supported: false,
      inIframe,
      reason: 'Browser atau perangkat ini belum mendukung sensor biometrik WebAuthn.',
    };
  }

  try {
    const available = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!available) {
      return {
        supported: false,
        inIframe,
        reason: 'Sensor biometrik perangkat (Sidik Jari / Face ID / Windows Hello) tidak terdeteksi atau belum diaktifkan di sistem.',
      };
    }
    return { supported: true, inIframe };
  } catch {
    return {
      supported: false,
      inIframe,
      reason: 'Tidak dapat memeriksa ketersediaan sensor biometrik di browser ini.',
    };
  }
}

/**
 * Register a local WebAuthn platform credential for biometric unlock.
 */
export async function registerBiometricCredential(): Promise<{
  ok: boolean;
  credentialId?: string;
  error?: string;
}> {
  const check = await checkBiometricSupport();
  if (!check.supported) {
    return { ok: false, error: check.reason || 'Biometrik tidak tersedia di perangkat ini.' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challenge.buffer as ArrayBuffer,
        rp: {
          name: 'ArthaSmart Keuangan',
        },
        user: {
          id: userId.buffer as ArrayBuffer,
          name: 'arthasmart-device-lock',
          displayName: 'Pemilik ArthaSmart',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' }, // ES256
          { alg: -257, type: 'public-key' }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return { ok: false, error: 'Pendaftaran biometrik dibatalkan.' };
    }

    return {
      ok: true,
      credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
    };
  } catch (err: any) {
    const name = err?.name || '';
    const msg = String(err?.message || '');
    if (name === 'NotAllowedError') {
      if (msg.toLowerCase().includes('publickey-credentials-create') || check.inIframe) {
        return {
          ok: false,
          error: 'Sensor biometrik dibatasi di mode preview iframe. Buka aplikasi di tab browser penuh atau instal ke layar utama untuk memakai sidik jari/Face ID. PIN 6 digit tetap aktif di sini.',
        };
      }
      return { ok: false, error: 'Verifikasi biometrik dibatalkan atau waktu habis.' };
    }
    if (name === 'SecurityError') {
      return {
        ok: false,
        error: 'Akses biometrik dibatasi oleh kebijakan domain/iframe. Buka di tab browser penuh untuk mengaktifkannya.',
      };
    }
    return {
      ok: false,
      error: 'Gagal mendaftarkan biometrik perangkat. Pastikan kunci layar perangkat sudah aktif.',
    };
  }
}

/**
 * Prompt the user's device biometric sensor to unlock the app.
 */
export async function verifyBiometricCredential(credentialId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!credentialId) {
    return { ok: false, error: 'Kredensial biometrik belum terdaftar.' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const rawIdBytes = base64UrlToBytes(credentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: challenge.buffer as ArrayBuffer,
        allowCredentials: [
          {
            id: rawIdBytes.buffer as ArrayBuffer,
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, error: 'Verifikasi biometrik dibatalkan.' };
    }

    return { ok: true };
  } catch (err: any) {
    const name = err?.name || '';
    if (name === 'NotAllowedError') {
      return {
        ok: false,
        error: 'Verifikasi biometrik dibatalkan atau tidak diizinkan. Gunakan PIN 6 digit untuk membuka.',
      };
    }
    return {
      ok: false,
      error: 'Biometrik gagal diverifikasi. Silakan masukkan PIN 6 digit Anda.',
    };
  }
}
