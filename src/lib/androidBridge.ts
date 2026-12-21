export interface NativePermissionStatus {
  receiveSms: boolean;
  readSms: boolean;
  callPhone: boolean;
  readPhoneState: boolean;
  notifications: boolean;
  accessibilityEnabled: boolean;
  batteryUnrestricted: boolean;
  biometricAvailable: boolean;
  sdkInt: number;
  deviceModel: string;
}

export interface NativeIncomingSms {
  sender: string;
  body: string;
  receivedAt: number;
}

interface SarifSameAndroidInterface {
  isNativeApp(): boolean;
  getDeviceId(): string;
  getDeviceLabel(): string;
  getPermissionStatus(): string;
  requestAllPermissions(): void;
  openAccessibilitySettings(): void;
  requestIgnoreBatteryOptimization(): void;
  dialUssd(code: string, useDirectCall: boolean): string;
  authenticateBiometric(title: string, subtitle: string): void;
  flushPendingSms(): string;
}

declare global {
  interface Window {
    SarifSameAndroid?: SarifSameAndroidInterface;
    __sarifNativeSmsListener?: (sender: string, body: string, receivedAt?: number) => void;
    __sarifNativeBiometricResult?: (ok: boolean, message: string) => void;
    __sarifNativePermissionsUpdated?: () => void;
  }
}

export function isNativeAndroidApk(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.SarifSameAndroid && window.SarifSameAndroid.isNativeApp());
  } catch {
    return false;
  }
}

export function getNativeDeviceId(): { deviceId: string; deviceLabel: string } | null {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return null;
  try {
    const deviceId = window.SarifSameAndroid.getDeviceId();
    const deviceLabel = window.SarifSameAndroid.getDeviceLabel();
    if (!deviceId) return null;
    return { deviceId, deviceLabel: deviceLabel || 'Android Phone' };
  } catch {
    return null;
  }
}

export function getNativePermissionStatus(): NativePermissionStatus | null {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return null;
  try {
    const raw = window.SarifSameAndroid.getPermissionStatus();
    return JSON.parse(raw) as NativePermissionStatus;
  } catch {
    return null;
  }
}

export function requestAllNativePermissions(): boolean {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return false;
  try {
    window.SarifSameAndroid.requestAllPermissions();
    return true;
  } catch {
    return false;
  }
}

export function openNativeAccessibilitySettings(): boolean {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return false;
  try {
    window.SarifSameAndroid.openAccessibilitySettings();
    return true;
  } catch {
    return false;
  }
}

export function requestNativeBatteryUnrestricted(): boolean {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return false;
  try {
    window.SarifSameAndroid.requestIgnoreBatteryOptimization();
    return true;
  } catch {
    return false;
  }
}

export function nativeDialUssd(
  code: string,
  useDirectCall = true,
): { ok: boolean; mode: 'CALL' | 'DIAL' | 'ERROR'; message: string } {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) {
    return { ok: false, mode: 'ERROR', message: 'Not running inside Android APK.' };
  }
  try {
    const raw = window.SarifSameAndroid.dialUssd(code, useDirectCall);
    return JSON.parse(raw) as { ok: boolean; mode: 'CALL' | 'DIAL' | 'ERROR'; message: string };
  } catch {
    return { ok: false, mode: 'ERROR', message: 'Wicitaanka USSD wuu fashilmay.' };
  }
}

export function nativeAuthenticateBiometric(
  title = 'SARIF SAME',
  subtitle = 'Xaqiiji Face ID ama Farahaaga (Fingerprint)',
): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    if (!isNativeAndroidApk() || !window.SarifSameAndroid) {
      resolve({ ok: false, error: 'Not running inside Android APK.' });
      return;
    }

    let settled = false;
    const finish = (ok: boolean, message: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.__sarifNativeBiometricResult = undefined;
      if (ok) {
        resolve({ ok: true });
      } else {
        resolve({ ok: false, error: message || 'Xaqiijinta Face ID / Fingerprint way fashilantay.' });
      }
    };

    const timer = window.setTimeout(() => {
      finish(false, 'Wakhtigii xaqiijinta wuu dhacay.');
    }, 60000);

    window.__sarifNativeBiometricResult = finish;
    try {
      window.SarifSameAndroid.authenticateBiometric(title, subtitle);
    } catch {
      finish(false, 'Biometric prompt lama furi karin.');
    }
  });
}

export function flushPendingNativeSms(): NativeIncomingSms[] {
  if (!isNativeAndroidApk() || !window.SarifSameAndroid) return [];
  try {
    const raw = window.SarifSameAndroid.flushPendingSms();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NativeIncomingSms[]) : [];
  } catch {
    return [];
  }
}

export function subscribeNativeSms(
  handler: (sms: NativeIncomingSms) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.__sarifNativeSmsListener = (sender: string, body: string, receivedAt?: number) => {
    handler({
      sender: sender || 'eDahab',
      body: body || '',
      receivedAt: receivedAt || Date.now(),
    });
  };
  return () => {
    if (window.__sarifNativeSmsListener) {
      window.__sarifNativeSmsListener = undefined;
    }
  };
}
