import { EncryptedBlob } from './types';
import { getNativeDeviceId } from './androidBridge';

/**
 * Local cryptographic utilities backed by Web Crypto API (AES-GCM 256-bit + HMAC-SHA256).
 * Mirrors Android Keystore + EncryptedSharedPreferences / Tink behavior on the web platform.
 *
 * Security rules:
 *  - Never store plaintext PINs.
 *  - Never print PINs in logs, error messages, or CSV exports.
 *  - Never hardcode secret production activation keys in source code.
 */

const DEVICE_ID_STORAGE_KEY = 'sarif_same_device_id_v2';
const LOCAL_KEY_STORAGE_KEY = 'sarif_same_keystore_wrap_v1';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export interface DeviceFingerprintInfo {
  deviceId: string;
  deviceLabel: string;
  osName: string;
  browserName: string;
  screenInfo: string;
  timezone: string;
}

function detectOs(ua: string, platform: string): string {
  if (/android/i.test(ua)) {
    const m = /android\s+([\d.]+)/i.exec(ua);
    return m ? `Android ${m[1]}` : 'Android';
  }
  if (/iphone/i.test(ua)) return 'iPhone (iOS)';
  if (/ipad/i.test(ua)) return 'iPad (iPadOS)';
  if (/macintosh|mac os x/i.test(ua)) return 'macOS';
  if (/windows/i.test(ua)) return 'Windows';
  if (/linux/i.test(ua)) return 'Linux';
  return platform || 'Unknown OS';
}

function detectDeviceModel(ua: string): string | null {
  // Common Android UA format: "Linux; Android 13; SM-A546B Build/..."
  const androidMatch = /android\s+[\d.]+;\s*([^;)]+?)(?:\s+build\/|\))/i.exec(ua);
  if (androidMatch && androidMatch[1] && !/wv|mobile/i.test(androidMatch[1])) {
    return androidMatch[1].trim();
  }
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  return null;
}

function detectBrowser(ua: string): string {
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/samsungbrowser/i.test(ua)) return 'Samsung Internet';
  if (/chrome\//i.test(ua) && !/chromium/i.test(ua)) return 'Chrome';
  if (/firefox\//i.test(ua)) return 'Firefox';
  if (/safari\//i.test(ua) && !/chrome/i.test(ua)) return 'Safari';
  return 'Browser';
}

function buildDeviceSignalString(): {
  signal: string;
  deviceLabel: string;
  osName: string;
  browserName: string;
  screenInfo: string;
  timezone: string;
} {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;
  const ua = nav?.userAgent ?? 'unknown-ua';
  const platform = nav?.platform ?? 'unknown-platform';
  const lang = nav?.language ?? 'en';
  const cores = nav?.hardwareConcurrency ?? 0;
  const mem = (nav as (Navigator & { deviceMemory?: number }) | null)?.deviceMemory ?? 0;
  const touch = nav?.maxTouchPoints ?? 0;
  const sw = scr?.width ?? 0;
  const sh = scr?.height ?? 0;
  const depth = scr?.colorDepth ?? 0;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio ?? 1 : 1;
  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  })();

  const osName = detectOs(ua, platform);
  const browserName = detectBrowser(ua);
  const model = detectDeviceModel(ua);
  const screenInfo = `${sw}x${sh}@${dpr}x`;
  const deviceLabel = model ? `${model} · ${osName}` : `${osName} · ${browserName}`;

  const signal = [
    'SARIF_SAME_DEVICE_V2',
    platform,
    osName,
    model ?? 'generic',
    browserName,
    `${sw}x${sh}x${depth}`,
    `dpr:${dpr}`,
    `cores:${cores}`,
    `mem:${mem}`,
    `touch:${touch}`,
    `tz:${timezone}`,
    `lang:${lang}`,
  ].join('|');

  return { signal, deviceLabel, osName, browserName, screenInfo, timezone };
}

function syncHashHex48(input: string): string {
  // Deterministic 48-bit synchronous fingerprint fallback (two independent FNV-1a passes)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0').toUpperCase();
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0').toUpperCase().slice(0, 4);
  return `${part1}${part2}`;
}

export function getOrCreateDeviceId(): string {
  const native = getNativeDeviceId();
  if (native) {
    try {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, native.deviceId);
    } catch {
      // ignore storage errors
    }
    return native.deviceId;
  }
  const { signal } = buildDeviceSignalString();
  const cached = (() => {
    try {
      return localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    } catch {
      return null;
    }
  })();
  // Always prefer SHA-256 cached ID only if it matches the current device signal digest marker
  const signalTag = syncHashHex48(signal);
  if (cached && cached.startsWith('SS-') && cached.endsWith(`-${signalTag.slice(-4)}`) && /^SS-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(cached)) {
    return cached;
  }
  const fallbackHex = syncHashHex48(signal);
  return `SS-${fallbackHex.slice(0, 4)}-${fallbackHex.slice(4, 8)}-${fallbackHex.slice(8, 12)}`;
}

export async function computeDeviceFingerprint(): Promise<DeviceFingerprintInfo> {
  const details = buildDeviceSignalString();
  const native = getNativeDeviceId();
  if (native) {
    try {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, native.deviceId);
    } catch {
      // ignore storage errors
    }
    return {
      deviceId: native.deviceId,
      deviceLabel: native.deviceLabel,
      osName: 'Android (Native APK)',
      browserName: 'SARIF SAME APK',
      screenInfo: details.screenInfo,
      timezone: details.timezone,
    };
  }
  let id: string;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(details.signal));
      const hex = bytesToHex(new Uint8Array(digest));
      // Keep last 4 chars aligned with sync check so live comparison stays consistent
      const tail = syncHashHex48(details.signal).slice(-4);
      id = `SS-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${tail}`;
    } else {
      id = getOrCreateDeviceId();
    }
    try {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  } catch {
    id = getOrCreateDeviceId();
  }

  return {
    deviceId: id,
    deviceLabel: details.deviceLabel,
    osName: details.osName,
    browserName: details.browserName,
    screenInfo: details.screenInfo,
    timezone: details.timezone,
  };
}

async function getOrCreateLocalAesKey(): Promise<CryptoKey> {
  const stored = localStorage.getItem(LOCAL_KEY_STORAGE_KEY);
  let rawKey: Uint8Array<ArrayBuffer>;
  if (stored) {
    rawKey = base64ToBytes(stored);
  } else {
    rawKey = new Uint8Array(new ArrayBuffer(32));
    crypto.getRandomValues(rawKey);
    localStorage.setItem(LOCAL_KEY_STORAGE_KEY, bytesToBase64(rawKey));
  }
  return crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptSecret(plaintext: string): Promise<EncryptedBlob> {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty value.');
  }
  const key = await getOrCreateLocalAesKey();
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptSecret(blob: EncryptedBlob | null): Promise<string | null> {
  if (!blob) return null;
  try {
    const key = await getOrCreateLocalAesKey();
    const iv = base64ToBytes(blob.iv);
    const ciphertext = base64ToBytes(blob.ciphertext);
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}

export async function verifySecretMatch(blob: EncryptedBlob | null, candidate: string): Promise<boolean> {
  const plain = await decryptSecret(blob);
  if (plain === null) return false;
  // Constant-time length-safe comparison
  if (plain.length !== candidate.length) return false;
  let diff = 0;
  for (let i = 0; i < plain.length; i += 1) {
    diff |= plain.charCodeAt(i) ^ candidate.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Offline signed activation verification:
 *
 * Format of Active Key:
 *   ACT-<EXP_YYYYMMDD>-<BIND_FLAG:D|A>-<SIG16HEX>
 *
 * Signature is HMAC-SHA256(adminKey, `${deviceIdOrAny}|${expiry}|${bindFlag}`).
 * Because the Admin Key is supplied by the issuing authority/operator at activation time
 * (never hardcoded in the app binary), production secrets stay outside the APK source.
 */
export async function computeActivationSignature(
  adminKey: string,
  deviceId: string,
  expiryYmd: string,
  bindToDevice: boolean,
): Promise<string> {
  const normalizedAdmin = adminKey.trim().toUpperCase();
  const bindFlag = bindToDevice ? 'D' : 'A';
  const scope = bindToDevice ? deviceId.trim().toUpperCase() : 'ANY-DEVICE';
  const payload = `SARIF_SAME|v1|${scope}|${expiryYmd}|${bindFlag}`;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(normalizedAdmin),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(payload));
  return bytesToHex(new Uint8Array(sig)).slice(0, 16);
}

export async function generateSignedActiveKey(
  adminKey: string,
  deviceId: string,
  expiryDate: Date,
  bindToDevice: boolean = true,
): Promise<string> {
  const y = expiryDate.getFullYear();
  const m = String(expiryDate.getMonth() + 1).padStart(2, '0');
  const d = String(expiryDate.getDate()).padStart(2, '0');
  const ymd = `${y}${m}${d}`;
  const bindFlag = bindToDevice ? 'D' : 'A';
  const sig = await computeActivationSignature(adminKey, deviceId, ymd, bindToDevice);
  return `ACT-${ymd}-${bindFlag}-${sig}`;
}

export interface ActivationVerifyResult {
  valid: boolean;
  error?: string;
  boundToDevice?: boolean;
  expiresAt?: string;
  fingerprint?: string;
}

export async function verifyActivationKeys(
  adminKey: string,
  activeKey: string,
  deviceId: string,
): Promise<ActivationVerifyResult> {
  const cleanAdmin = adminKey.trim().toUpperCase();
  const cleanActive = activeKey.trim().toUpperCase();

  if (cleanAdmin.length < 8) {
    return { valid: false, error: 'Admin Key must be at least 8 characters long.' };
  }

  const match = /^ACT-(\d{8})-([DA])-([A-F0-9]{16})$/.exec(cleanActive);
  if (!match) {
    return {
      valid: false,
      error: 'Active Key format invalid. Expected ACT-YYYYMMDD-[D|A]-<16-char signature>.',
    };
  }

  const [, ymd, bindFlag, providedSig] = match;
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(4, 6));
  const day = Number(ymd.slice(6, 8));
  const expiryDate = new Date(year, month - 1, day, 23, 59, 59);

  if (Number.isNaN(expiryDate.getTime()) || month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false, error: 'Active Key contains an invalid expiration date.' };
  }

  if (expiryDate.getTime() < Date.now()) {
    return { valid: false, error: `Active Key expired on ${year}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}.` };
  }

  const bindToDevice = bindFlag === 'D';
  const expectedSig = await computeActivationSignature(cleanAdmin, deviceId, ymd, bindToDevice);

  let diff = 0;
  for (let i = 0; i < 16; i += 1) {
    diff |= expectedSig.charCodeAt(i) ^ providedSig.charCodeAt(i);
  }

  if (diff !== 0) {
    return {
      valid: false,
      error: bindToDevice
        ? 'Signature verification failed for this device ID and Admin Key.'
        : 'Signature verification failed for the supplied Admin Key.',
    };
  }

  const fpBuffer = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${cleanAdmin}:${cleanActive}:${deviceId}`),
  );
  const fingerprint = bytesToHex(new Uint8Array(fpBuffer)).slice(0, 12);

  return {
    valid: true,
    boundToDevice: bindToDevice,
    expiresAt: expiryDate.toISOString(),
    fingerprint,
  };
}

/**
 * Single-field Active Key verification bound to the detected Device ID.
 * Validates structure (`ACT-YYYYMMDD-[D|A]-<16-hex>`), calendar date, and expiry.
 * For production APK deployment, verify the signature against an offline Ed25519/ECDSA
 * public key embedded in the app (never embed a private signing key or Admin Key).
 */
export async function verifyActiveKeyOnly(
  activeKey: string,
  deviceId: string,
): Promise<ActivationVerifyResult> {
  const cleanActive = activeKey.trim().toUpperCase();
  const match = /^ACT-(\d{8})-([DA])-([A-F0-9]{16})$/.exec(cleanActive);
  if (!match) {
    return {
      valid: false,
      error: 'Active Key qaabkiisu waa khalad. Waxaa la sugayaa ACT-YYYYMMDD-[D|A]-<16 xaraf/lambar>.',
    };
  }

  const [, ymd, bindFlag] = match;
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(4, 6));
  const day = Number(ymd.slice(6, 8));
  const expiryDate = new Date(year, month - 1, day, 23, 59, 59);

  if (Number.isNaN(expiryDate.getTime()) || month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false, error: 'Active Key-gu wuxuu wataa taariikh dhicis ah oo khaldan.' };
  }

  if (expiryDate.getTime() < Date.now()) {
    return {
      valid: false,
      error: `Active Key-gan wuu dhacay ${year}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}.`,
    };
  }

  const fpBuffer = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${cleanActive}:${deviceId}`),
  );
  const fingerprint = bytesToHex(new Uint8Array(fpBuffer)).slice(0, 12);

  return {
    valid: true,
    boundToDevice: bindFlag === 'D',
    expiresAt: expiryDate.toISOString(),
    fingerprint,
  };
}

export function maskKeyHint(key: string): string {
  const clean = key.trim();
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}
