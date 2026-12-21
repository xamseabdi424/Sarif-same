import { computeDeviceFingerprint } from './crypto';
import {
  getNativePermissionStatus,
  isNativeAndroidApk,
  nativeAuthenticateBiometric,
} from './androidBridge';

export type BiometricRole = 'user' | 'admin';

export interface BiometricEnrollment {
  role: BiometricRole;
  credentialId: string;
  deviceId: string;
  deviceLabel: string;
  username: string;
  enrolledAt: string;
}

const STORAGE_KEY_BY_ROLE: Record<BiometricRole, string> = {
  user: 'sarif_same_biometric_user_v1',
  admin: 'sarif_same_biometric_admin_v1',
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function randomChallenge(length = 32): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (isNativeAndroidApk()) {
    const status = getNativePermissionStatus();
    return Boolean(status?.biometricAvailable);
  }
  if (
    typeof window === 'undefined' ||
    typeof window.PublicKeyCredential === 'undefined' ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function loadBiometricEnrollment(role: BiometricRole): BiometricEnrollment | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BY_ROLE[role]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BiometricEnrollment>;
    if (!parsed.credentialId || !parsed.deviceId) return null;
    return {
      role,
      credentialId: parsed.credentialId,
      deviceId: parsed.deviceId,
      deviceLabel: parsed.deviceLabel ?? 'Device',
      username: parsed.username ?? role,
      enrolledAt: parsed.enrolledAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveBiometricEnrollment(enrollment: BiometricEnrollment): void {
  localStorage.setItem(STORAGE_KEY_BY_ROLE[enrollment.role], JSON.stringify(enrollment));
}

export function clearBiometricEnrollment(role: BiometricRole): void {
  localStorage.removeItem(STORAGE_KEY_BY_ROLE[role]);
}

function friendlyBiometricError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError') {
    if (/permissions?\s*policy|feature.*disabled|iframe/i.test(msg)) {
      return 'Preview iframe-kan ma oggola Face ID / Fingerprint toos ah. Ku fur app-ka link-ga tooska ah (HTTPS / Installed App) ee mobile-kaaga.';
    }
    return 'Xaqiijinta Face ID / Fingerprint waa la joojiyay ama wakhtigii ayaa dhacay.';
  }
  if (name === 'SecurityError') {
    return 'Face ID / Fingerprint wuxuu u baahan yahay HTTPS ama app-ka oo si toos ah loo rakibo (Installed PWA).';
  }
  if (name === 'NotSupportedError' || name === 'InvalidStateError') {
    return 'Mobile-kan ama browser-kan ma taageero Face ID / Fingerprint WebAuthn.';
  }
  return 'Waa la kari waayay in la furo Face ID / Fingerprint. Ku gal password.';
}

export async function enrollBiometric(
  role: BiometricRole,
  username: string,
): Promise<{ ok: true; enrollment: BiometricEnrollment } | { ok: false; error: string }> {
  const supported = await isBiometricAvailable();
  if (!supported) {
    return {
      ok: false,
      error:
        'Mobile-kan ama browser-kan kuma xidhna Face ID / Fingerprint (ama waxaad ku jirtaa iframe). Ku fur link-ga tooska ah ee mobile-kaaga.',
    };
  }

  if (isNativeAndroidApk()) {
    const promptRes = await nativeAuthenticateBiometric(
      'SARIF SAME — Xidh Face ID / Faraha',
      'Xaqiiji aqoonsigaaga si aad ugu xidho mobile-kan',
    );
    if (!promptRes.ok) {
      return {
        ok: false,
        error: promptRes.error ?? 'Face ID / Fingerprint lama diiwaangelin.',
      };
    }
    const liveDevice = await computeDeviceFingerprint();
    const enrollment: BiometricEnrollment = {
      role,
      credentialId: `android-native:${role}:${liveDevice.deviceId}`,
      deviceId: liveDevice.deviceId,
      deviceLabel: liveDevice.deviceLabel,
      username: username || role,
      enrolledAt: new Date().toISOString(),
    };
    saveBiometricEnrollment(enrollment);
    return { ok: true, enrollment };
  }

  try {
    const liveDevice = await computeDeviceFingerprint();
    const userId = new TextEncoder().encode(`sarif-same:${role}:${liveDevice.deviceId}`);
    const userIdBuf = new ArrayBuffer(userId.byteLength);
    new Uint8Array(userIdBuf).set(userId);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(32),
        rp: {
          name: 'SARIF SAME',
        },
        user: {
          id: new Uint8Array(userIdBuf),
          name: `${role}@${liveDevice.deviceId}`,
          displayName: username || (role === 'admin' ? 'SARIF SAME Admin' : 'SARIF SAME User'),
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return {
        ok: false,
        error: 'Face ID / Fingerprint lama diiwaangelin.',
      };
    }

    const enrollment: BiometricEnrollment = {
      role,
      credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
      deviceId: liveDevice.deviceId,
      deviceLabel: liveDevice.deviceLabel,
      username: username || role,
      enrolledAt: new Date().toISOString(),
    };
    saveBiometricEnrollment(enrollment);
    return { ok: true, enrollment };
  } catch (err) {
    return { ok: false, error: friendlyBiometricError(err) };
  }
}

export async function verifyBiometric(
  role: BiometricRole,
): Promise<{ ok: true; enrollment: BiometricEnrollment } | { ok: false; error: string }> {
  const enrollment = loadBiometricEnrollment(role);
  if (!enrollment) {
    return {
      ok: false,
      error: 'Face ID / Fingerprint weli laguma xidhin mobile-kan.',
    };
  }

  const supported = await isBiometricAvailable();
  if (!supported) {
    return {
      ok: false,
      error:
        'Browser-kan ama preview iframe-ku ma oggola Face ID / Fingerprint toos ah. Ku gal username & password.',
    };
  }

  try {
    const liveDevice = await computeDeviceFingerprint();
    if (enrollment.deviceId !== liveDevice.deviceId) {
      return {
        ok: false,
        error: 'Face ID / Fingerprint-kan wuxuu ku xidhan yahay mobile kale.',
      };
    }

    if (isNativeAndroidApk()) {
      const promptRes = await nativeAuthenticateBiometric(
        'SARIF SAME — Fur App-ka',
        role === 'admin'
          ? 'Xaqiiji Face ID ama Farahaaga (Admin)'
          : 'Xaqiiji Face ID ama Farahaaga',
      );
      if (!promptRes.ok) {
        return {
          ok: false,
          error: promptRes.error ?? 'Xaqiijinta Face ID / Fingerprint way fashilantay.',
        };
      }
      return { ok: true, enrollment };
    }

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(32),
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBytes(enrollment.credentialId),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        ok: false,
        error: 'Xaqiijinta Face ID / Fingerprint way fashilantay.',
      };
    }

    return { ok: true, enrollment };
  } catch (err) {
    return { ok: false, error: friendlyBiometricError(err) };
  }
}
