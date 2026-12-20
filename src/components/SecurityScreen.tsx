import { FormEvent, useEffect, useState } from 'react';
import {
  Accessibility,
  BatteryWarning,
  Bell,
  CheckCircle2,
  HardDrive,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { AppConfig } from '../lib/types';
import { verifySecretMatch } from '../lib/crypto';

type PermissionItem = {
  key: keyof AppConfig['permissions'];
  name: string;
  category: 'SMS' | 'Phone & USSD' | 'Accessibility' | 'System & Background';
  purpose: string;
  somaliNote: string;
};

const ALL_PERMISSION_ITEMS: PermissionItem[] = [
  {
    key: 'receiveSms',
    name: 'RECEIVE_SMS',
    category: 'SMS',
    purpose: 'Detect incoming eDahab Service-Dollar exchange messages immediately.',
    somaliNote: 'Qabashada tooska ah ee SMS-ka eDahab.',
  },
  {
    key: 'readSms',
    name: 'READ_SMS',
    category: 'SMS',
    purpose: 'Recovery scan for missed exchange messages while the device was busy.',
    somaliNote: 'Dib u akhrinta SMS-yada la waayay.',
  },
  {
    key: 'sendSms',
    name: 'SEND_SMS',
    category: 'SMS',
    purpose: 'Optional automated confirmation or alert SMS back to admin number.',
    somaliNote: 'Dirista SMS ogeysiis (ikhtiyaari).',
  },
  {
    key: 'callPhone',
    name: 'CALL_PHONE',
    category: 'Phone & USSD',
    purpose: 'Launch the eDahab 10500# USSD service on the selected SIM slot.',
    somaliNote: 'Garaacista tooska ah ee 10500#.',
  },
  {
    key: 'readPhoneState',
    name: 'READ_PHONE_STATE',
    category: 'Phone & USSD',
    purpose: 'Detect SIM 1 / SIM 2 subscription ID and active cellular state.',
    somaliNote: 'Ogaanshaha SIM 1 / SIM 2.',
  },
  {
    key: 'readPhoneNumbers',
    name: 'READ_PHONE_NUMBERS',
    category: 'Phone & USSD',
    purpose: 'Android 11+ line verification for dual-SIM eDahab selection.',
    somaliNote: 'Hubinta lambarka SIM-ka (Android 11+).',
  },
  {
    key: 'answerPhoneCalls',
    name: 'ANSWER_PHONE_CALLS',
    category: 'Phone & USSD',
    purpose: 'Optional dialer safety fallback when closing stuck USSD sessions.',
    somaliNote: 'Xidhitaanka USSD xanniban (ikhtiyaari).',
  },
  {
    key: 'accessibilityService',
    name: 'BIND_ACCESSIBILITY_SERVICE',
    category: 'Accessibility',
    purpose: 'Reads eDahab 10500# USSD dialogs and fills verified forwarding fields.',
    somaliNote: 'Akhriya oo buuxiya menu-yada USSD 10500#.',
  },
  {
    key: 'systemAlertWindow',
    name: 'SYSTEM_ALERT_WINDOW',
    category: 'Accessibility',
    purpose: 'Displays manual confirmation overlay above dialer screens when enabled.',
    somaliNote: 'Muuqaalka xaqiijinta ee shaashadda sare.',
  },
  {
    key: 'postNotifications',
    name: 'POST_NOTIFICATIONS',
    category: 'System & Background',
    purpose: 'Alerts operator on Successful, Failed, Pending, or Unknown outcomes.',
    somaliNote: 'Ogeysiisyada natiijada xawilaadda.',
  },
  {
    key: 'foregroundService',
    name: 'FOREGROUND_SERVICE',
    category: 'System & Background',
    purpose: 'Keeps SMS listener active reliably while phone screen is locked.',
    somaliNote: 'Shaqaynta joogtada ah ee background-ka.',
  },
  {
    key: 'foregroundServicePhoneCall',
    name: 'FOREGROUND_SERVICE_PHONE_CALL',
    category: 'System & Background',
    purpose: 'Required on Android 14+ for active USSD call-session coordination.',
    somaliNote: 'Android 14+ maamulka wicitaanka USSD.',
  },
  {
    key: 'bootCompleted',
    name: 'RECEIVE_BOOT_COMPLETED',
    category: 'System & Background',
    purpose: 'Restores SMS monitoring state cleanly after device reboot.',
    somaliNote: 'Dib u bilaabidda marka mobile-ka dib loo shido.',
  },
  {
    key: 'wakeLock',
    name: 'WAKE_LOCK',
    category: 'System & Background',
    purpose: 'Prevents CPU sleep mid-way through a 10500# USSD transaction.',
    somaliNote: 'Ka ilaalinta hurdada xilliga USSD socdo.',
  },
  {
    key: 'batteryOptimizationIgnored',
    name: 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    category: 'System & Background',
    purpose: 'Prevents Xiaomi, Tecno, Oppo, and Samsung from killing SMS detection.',
    somaliNote: 'Battery Unrestricted (lagama maarmaan).',
  },
];

const SUPPORTED_DIALER_PACKAGES = [
  'com.android.phone',
  'com.android.server.telecom',
  'com.samsung.android.incallui',
  'com.google.android.dialer',
  'com.android.dialer',
  'com.transsion.dialer',
  'com.miui.phone',
  'com.coloros.phone',
  'com.oppo.phone',
  'com.huawei.phone',
];

export function SecurityScreen({
  config,
  onUpdateConfig,
}: {
  config: AppConfig;
  onUpdateConfig: (patch: Partial<AppConfig>) => void;
}) {
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinResult, setPinResult] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string>('unsupported');
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [clipboardStatus, setClipboardStatus] = useState<string>('prompt');
  const [runtimeNotice, setRuntimeNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifStatus(Notification.permission);
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      navigator.storage
        .persisted()
        .then((val) => setStoragePersisted(val))
        .catch(() => setStoragePersisted(null));
    }
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'clipboard-read' as PermissionName })
        .then((res) => setClipboardStatus(res.state))
        .catch(() => setClipboardStatus('prompt'));
    }
  }, []);

  const handleTestPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!config.hasAdminPin) {
      setPinResult('No Admin PIN saved yet. Configure one in Setup first.');
      return;
    }
    const ok = await verifySecretMatch(config.adminPinEncrypted, pinAttempt);
    setPinResult(
      ok
        ? 'Verified against encrypted AES-GCM Admin PIN (PIN value not logged).'
        : 'Verification failed: candidate does not match stored Admin PIN.',
    );
    setPinAttempt('');
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setRuntimeNotice('Browser-kan ma taageero Web Notifications.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
      onUpdateConfig({
        notificationsEnabled: result === 'granted',
        permissions: {
          ...config.permissions,
          postNotifications: result === 'granted',
        },
      });
      setRuntimeNotice(
        result === 'granted'
          ? 'Ogolaanshaha Notifications waa la bixiyay.'
          : 'Ogolaanshaha Notifications lama oggolaan — ka beddel settings-ka browser-ka.',
      );
    } catch {
      setRuntimeNotice('Waa la kari waayay in la codsado Notification permission.');
    }
  };

  const handleRequestPersistentStorage = async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      setRuntimeNotice('Browser-kan ma taageero Persistent Storage API.');
      return;
    }
    try {
      const granted = await navigator.storage.persist();
      setStoragePersisted(granted);
      setRuntimeNotice(
        granted
          ? 'Offline storage waa la xidhay (Persistent) — browser-ku ma tirtiri doono xogtaada.'
          : 'Browser-ku wuu diiday persistent lock; ku rakib app-ka (Install App) si uu u siiyo mudnaan.',
      );
    } catch {
      setRuntimeNotice('Khalad ayaa dhacay markii la codsanayay Persistent Storage.');
    }
  };

  const handleTestClipboardPermission = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setRuntimeNotice('Browser-kan ma oggola clipboard read API.');
      return;
    }
    try {
      await navigator.clipboard.readText();
      setClipboardStatus('granted');
      setRuntimeNotice('Clipboard permission waa shaqaynaysaa — Read Real SMS waa diyaar.');
    } catch {
      setClipboardStatus('denied');
      setRuntimeNotice('Clipboard permission waa la diiday ama browser-ku wuxuu u baahan yahay Paste gacanta ah.');
    }
  };

  const togglePerm = (key: keyof AppConfig['permissions']) => {
    const nextValue = !config.permissions[key];
    onUpdateConfig({
      accessibilityEnabled:
        key === 'accessibilityService' ? nextValue : config.accessibilityEnabled,
      permissions: {
        ...config.permissions,
        [key]: nextValue,
      },
    });
  };

  const setAllPermissions = (value: boolean) => {
    const next = { ...config.permissions };
    for (const item of ALL_PERMISSION_ITEMS) {
      next[item.key] = value;
    }
    onUpdateConfig({
      accessibilityEnabled: value,
      permissions: next,
    });
  };

  const grantedCount = ALL_PERMISSION_ITEMS.filter((item) => config.permissions[item.key]).length;
  const accessibilityActive =
    config.accessibilityEnabled && config.permissions.accessibilityService;

  return (
    <div className="space-y-6">
      {/* Dedicated Accessibility Service Panel */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-emerald-500/30 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800/70">
          <div className="flex items-start gap-3">
            <Accessibility className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">
                Accessibility Service (EdahabUssdAccessibilityService)
              </h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                U sahlaa app-ka Android-ka inuu akhriyo menu-yada USSD <span className="font-mono text-slate-200">10500#</span>, xaqiijiyo lambarka Forwarding iyo lacagta USD, oo uu joojiyo isku day kasta oo khaldan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !accessibilityActive;
              onUpdateConfig({
                accessibilityEnabled: next,
                permissions: {
                  ...config.permissions,
                  accessibilityService: next,
                },
              });
            }}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              accessibilityActive
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {accessibilityActive ? 'Accessibility Enabled' : 'Enable Accessibility'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-2">
            <p className="font-semibold text-white">Sida looga furo mobile-ka Android:</p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-400 leading-relaxed">
              <li>Fur <strong className="text-slate-200">Settings</strong> → <strong className="text-slate-200">Accessibility</strong>.</li>
              <li>Dooro <strong className="text-slate-200">Installed apps</strong> / <strong className="text-slate-200">Downloaded services</strong>.</li>
              <li>Taabo <strong className="text-emerald-300">SARIF SAME USSD Reader</strong> kadibna shid (ON).</li>
              <li>Haddii Android 13/14 ku yidhaahdo <em>Restricted setting</em>: App Info → menu (⋮) → <strong className="text-slate-200">Allow restricted settings</strong>.</li>
            </ol>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-2.5">
            <p className="font-semibold text-white">
              Dialer Package Lock ({SUPPORTED_DIALER_PACKAGES.length} Android OEMs)
            </p>
            <p className="text-slate-400 leading-relaxed">
              Service-ku wuxuu ku kooban yahay oo keliya apps-ka wicitaanka/USSD ee hoos ku qoran — ma akhrin karo apps kale sida WhatsApp ama banking apps.
            </p>
            <p className="font-mono text-[11px] text-emerald-300/90 leading-relaxed break-words">
              {SUPPORTED_DIALER_PACKAGES.join(' · ')}
            </p>
          </div>
        </div>
      </div>

      {/* Live Web/PWA Browser Permissions */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
          <Smartphone className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Live Browser / PWA Permissions</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-3">
            <div>
              <p className="font-semibold text-white">Notifications</p>
              <p className="text-slate-400 mt-0.5">
                Status:{' '}
                <span
                  className={
                    notifStatus === 'granted'
                      ? 'text-emerald-400 font-medium'
                      : notifStatus === 'denied'
                        ? 'text-rose-400 font-medium'
                        : 'text-amber-300 font-medium'
                  }
                >
                  {notifStatus}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium cursor-pointer"
            >
              Request Permission
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-3">
            <div>
              <p className="font-semibold text-white">Clipboard SMS Read</p>
              <p className="text-slate-400 mt-0.5">
                Status:{' '}
                <span
                  className={
                    clipboardStatus === 'granted'
                      ? 'text-emerald-400 font-medium'
                      : clipboardStatus === 'denied'
                        ? 'text-rose-400 font-medium'
                        : 'text-amber-300 font-medium'
                  }
                >
                  {clipboardStatus}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestClipboardPermission}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium cursor-pointer"
            >
              Check / Request
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-3">
            <div>
              <p className="font-semibold text-white flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
                Offline Persistent Storage
              </p>
              <p className="text-slate-400 mt-0.5">
                Status:{' '}
                <span
                  className={
                    storagePersisted
                      ? 'text-emerald-400 font-medium'
                      : 'text-amber-300 font-medium'
                  }
                >
                  {storagePersisted === null
                    ? 'Unknown'
                    : storagePersisted
                      ? 'Protected'
                      : 'Standard'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleRequestPersistentStorage}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium cursor-pointer"
            >
              Protect Local Data
            </button>
          </div>
        </div>

        {runtimeNotice && <p className="text-xs text-emerald-300">{runtimeNotice}</p>}
      </div>

      {/* Encryption & Battery Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
            <Lock className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Encrypted Credential Verification</h2>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Cipher Standard</dt>
              <dd className="font-mono text-slate-200">AES-256-GCM (Local Keystore)</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Admin PIN Stored</dt>
              <dd className={config.hasAdminPin ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
                {config.hasAdminPin ? 'Encrypted' : 'Missing'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Confirmation PIN Stored</dt>
              <dd className={config.hasConfirmPin ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                {config.hasConfirmPin ? 'Encrypted' : 'Not set'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Network Transmission</dt>
              <dd className="text-emerald-400 font-medium">Disabled (100% Offline)</dd>
            </div>
          </dl>

          <form onSubmit={handleTestPin} className="pt-3 border-t border-slate-800/70 space-y-3">
            <label className="block text-xs text-slate-400">Verify stored Admin PIN (constant-time match)</label>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={pinAttempt}
                onChange={(e) => setPinAttempt(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Enter PIN to test"
                className="flex-1 px-3 py-2 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
              >
                Verify
              </button>
            </div>
            {pinResult && <p className="text-xs text-slate-300">{pinResult}</p>}
          </form>
        </div>

        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
            <Bell className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Runtime Safety & Distribution</h2>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-200 font-medium">Transaction Notifications</p>
              <p className="text-xs text-slate-400 mt-0.5">Notify when transfers succeed, fail, or stall</p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ notificationsEnabled: !config.notificationsEnabled })}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                config.notificationsEnabled
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {config.notificationsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <BatteryWarning className="h-4 w-4" />
              Battery Optimization Guidance
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              On Android devices (Xiaomi, Tecno, Infinix, Oppo, Samsung), set SARIF SAME battery usage to{' '}
              <span className="text-slate-200 font-medium">Unrestricted</span> so SMS broadcasts and Accessibility stay active when the screen is off.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-1.5">
            <p className="text-xs font-semibold text-slate-200">Private Distribution Note</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Because SMS and Accessibility permissions are restricted on Google Play, deploy signed APKs privately via direct sideload or enterprise MDM for authorized staff.
            </p>
          </div>
        </div>
      </div>

      {/* Complete Android Permissions Checklist */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              All Android Permissions ({grantedCount}/{ALL_PERMISSION_ITEMS.length})
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAllPermissions(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-medium text-emerald-300 cursor-pointer"
            >
              Grant All
            </button>
            <button
              type="button"
              onClick={() => setAllPermissions(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
            >
              Revoke All
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-800/50">
          {ALL_PERMISSION_ITEMS.map((item) => {
            const granted = config.permissions[item.key];
            return (
              <div
                key={item.key}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-xs text-white font-semibold">{item.name}</p>
                    <span className="text-[11px] text-slate-500">· {item.category}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{item.purpose}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.somaliNote}</p>
                </div>
                <button
                  type="button"
                  onClick={() => togglePerm(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer self-start sm:self-center whitespace-nowrap ${
                    granted
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {granted && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {granted ? 'Granted' : 'Not granted'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
