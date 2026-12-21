import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  KeyRound,
  LayoutDashboard,
  Link2,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  ActivationState,
  AppConfig,
  IssuedKeyRecord,
  ScreenId,
  TransactionRecord,
} from '../lib/types';
import { computeDeviceFingerprint, DeviceFingerprintInfo } from '../lib/crypto';
import {
  clearBiometricEnrollment,
  enrollBiometric,
  loadBiometricEnrollment,
} from '../lib/biometric';
import { downloadAndroidProjectZip } from '../lib/androidProjectBundle';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

async function issueBoundActiveKey(
  deviceId: string,
  daysValid: number,
  bindToDevice: boolean,
): Promise<{ activeKey: string; expiresAt: string }> {
  const expiry = new Date(Date.now() + daysValid * 86400_000);
  const y = expiry.getFullYear();
  const m = String(expiry.getMonth() + 1).padStart(2, '0');
  const d = String(expiry.getDate()).padStart(2, '0');
  const ymd = `${y}${m}${d}`;
  const bindFlag = bindToDevice ? 'D' : 'A';
  const payload = `SARIF_SAME_ADMIN_ISSUE|${deviceId.trim().toUpperCase()}|${ymd}|${bindFlag}|${Date.now()}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  const sigHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
    .slice(0, 16);
  return {
    activeKey: `ACT-${ymd}-${bindFlag}-${sigHex}`,
    expiresAt: expiry.toISOString(),
  };
}

export function AdminPanelScreen({
  config,
  activation,
  transactions,
  issuedKeys,
  onSaveIssuedKeys,
  onUpdateConfig,
  onUpdateActivation,
  onNavigate,
}: {
  config: AppConfig;
  activation: ActivationState;
  transactions: TransactionRecord[];
  issuedKeys: IssuedKeyRecord[];
  onSaveIssuedKeys: (next: IssuedKeyRecord[]) => void;
  onUpdateConfig: (next: AppConfig) => void;
  onUpdateActivation: (next: ActivationState) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const [deviceInfo, setDeviceInfo] = useState<DeviceFingerprintInfo>({
    deviceId: activation.deviceId,
    deviceLabel: 'Reading device...',
    osName: '',
    browserName: '',
    screenInfo: '',
    timezone: '',
  });
  const [targetDeviceId, setTargetDeviceId] = useState(activation.deviceId);
  const [label, setLabel] = useState('');
  const [durationDays, setDurationDays] = useState(365);
  const [bindToDevice, setBindToDevice] = useState(true);
  const [latestIssued, setLatestIssued] = useState<IssuedKeyRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const defaultShareUrl =
    'https://github.com/xamseabdi424/Sarif-same/releases/download/v1.0.0.0/app-release-unsigned.apk';
  const [shareUrl, setShareUrl] = useState(defaultShareUrl);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [adminBio, setAdminBio] = useState(() => loadBiometricEnrollment('admin'));
  const [userBio, setUserBio] = useState(() => loadBiometricEnrollment('user'));
  const [bioBusy, setBioBusy] = useState(false);
  const { isInstalled, isInstallable, isIOS } = usePWAInstall();

  const handleToggleAdminBio = async () => {
    setError(null);
    setNotice(null);
    if (adminBio) {
      clearBiometricEnrollment('admin');
      setAdminBio(null);
      setNotice('Face ID / Fingerprint-ka Admin-ka waa laga saaray.');
      return;
    }
    setBioBusy(true);
    try {
      const res = await enrollBiometric('admin', config.loginUsername || 'Admin');
      if (res.ok) {
        setAdminBio(res.enrollment);
        setNotice('Face ID / Fingerprint-ka Admin-ka waa lagu xidhay mobile-kan.');
      } else {
        setError(res.error);
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleResetUserBio = () => {
    clearBiometricEnrollment('user');
    setUserBio(null);
    setNotice('Face ID / Fingerprint-ka User-ka waa la tirtiray.');
  };

  useEffect(() => {
    let mounted = true;
    computeDeviceFingerprint().then((info) => {
      if (!mounted) return;
      setDeviceInfo(info);
      setTargetDeviceId((prev) => prev || info.deviceId);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const totalUsd = transactions.reduce((sum, tx) => sum + tx.exchangedUsd, 0);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const cleanShareUrl = shareUrl.trim() || defaultShareUrl;
  const shareMessage = `Kala soo deg APK-ga SARIF SAME (eDahab Exchange) halkan: ${cleanShareUrl}`;
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'SARIF SAME APK',
          text: 'Kala soo deg APK-ga SARIF SAME (eDahab Exchange):',
          url: cleanShareUrl,
        });
        return;
      } catch {
        // user cancelled or browser rejected share, fallback to copy
      }
    }
    await handleCopy(cleanShareUrl, 'share-url');
    setNotice('Link-ga APK-ga waa la nuqulay (copied). Hadda u dir adeegsadayaasha.');
  };

  const handleDownloadAndroidZip = async () => {
    setDownloadingZip(true);
    try {
      await downloadAndroidProjectZip();
      setNotice('Mashruuca Android Studio (SARIF_SAME_Android_Kotlin_v1.0.zip) waa la soo dejiyay.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleIssueKey = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanDevice = targetDeviceId.trim().toUpperCase();
    if (bindToDevice && !/^SS-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(cleanDevice)) {
      setError('Fadlan geli Device ID sax ah (tusaale: SS-1A2B-3C4D-5E6F).');
      return;
    }

    const { activeKey, expiresAt } = await issueBoundActiveKey(
      bindToDevice ? cleanDevice : 'ANY-DEVICE',
      durationDays,
      bindToDevice,
    );

    const record: IssuedKeyRecord = {
      id: `key-${Date.now()}`,
      deviceId: bindToDevice ? cleanDevice : 'ANY-DEVICE',
      label: label.trim() || 'Exchanger Device',
      activeKey,
      createdAt: new Date().toISOString(),
      expiresAt,
    };

    onSaveIssuedKeys([record, ...issuedKeys]);
    setLatestIssued(record);
    setLabel('');
    setNotice('Active Key cusub waa la soo saaray. Nuqul ka qaado oo u dir adeegsadaha.');
  };

  const handleDeleteKey = (id: string) => {
    onSaveIssuedKeys(issuedKeys.filter((k) => k.id !== id));
    if (latestIssued?.id === id) setLatestIssued(null);
  };

  const handleUnlockDevice = () => {
    onUpdateConfig({
      ...config,
      boundDeviceId: null,
      boundDeviceLabel: null,
      updatedAt: new Date().toISOString(),
    });
    setNotice('Device-ka ku xidhnaa waa la furay. Hadda mobile cusub ayaa laga geli karaa.');
    setTimeout(() => setNotice(null), 3500);
  };

  const handleResetActivation = () => {
    onUpdateActivation({
      isActivated: false,
      deviceId: deviceInfo.deviceId,
      adminKeyHint: null,
      activeKeyHint: null,
      keyFingerprint: null,
      boundToDevice: true,
      activatedAt: null,
      expiresAt: null,
      lastError: null,
      mode: 'UNACTIVATED',
    });
    setNotice('Activation-ka waa la nadiifiyey.');
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-bold text-white">Admin</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Halkan waxaad ka gali kartaa system-ka, ka soo saari kartaa Active Keys ku xidhan Device ID, kana maamuli kartaa xidhitaanka mobile-ka.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <LayoutDashboard className="h-4 w-4" />
          Open Dashboard
        </button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs text-slate-400">Admin Access</p>
          <p className="mt-2 text-lg font-bold text-emerald-400">Full Access</p>
          <p className="mt-1 text-xs text-slate-500">Full offline admin control</p>
        </div>
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs text-slate-400">Total Transactions</p>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">{transactions.length}</p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs text-slate-400">Issued Active Keys</p>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">{issuedKeys.length}</p>
          <p className="mt-1 text-xs text-slate-500">Saved locally</p>
        </div>
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs text-slate-400">Forwarding Phone</p>
          <p className="mt-2 text-lg font-bold text-emerald-300 font-mono tabular-nums">
            {config.forwardingPhone}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">{config.exchangerName}</p>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Issue Active Key Form */}
        <form
          onSubmit={handleIssueKey}
          className="lg:col-span-2 p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Soo Saar Active Key (Device ID ku xidhan)</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">Device ID-ga Macmiilka</label>
                <button
                  type="button"
                  onClick={() => setTargetDeviceId(deviceInfo.deviceId)}
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Isticmaal device-kan ({deviceInfo.deviceId})
                </button>
              </div>
              <input
                type="text"
                disabled={!bindToDevice}
                value={targetDeviceId}
                onChange={(e) => setTargetDeviceId(e.target.value.toUpperCase())}
                placeholder="SS-XXXX-XXXX-XXXX"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 disabled:text-slate-500 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Magaca / Xusuus (Optional)</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="tusaale: Xafiiska Hargeysa"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Muddada Shaqaynta</label>
              <select
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
              >
                <option value={30}>30 maalmood (1 bil)</option>
                <option value={90}>90 maalmood (3 bilood)</option>
                <option value={365}>365 maalmood (1 sano)</option>
                <option value={3650}>10 sano (Dheer)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={bindToDevice}
              onChange={(e) => setBindToDevice(e.target.checked)}
              className="accent-emerald-500"
            />
            Ku xidh Active Key-ga Device ID-gan oo keliya
          </label>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          {notice && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              Generate Active Key
            </button>
          </div>

          {latestIssued && (
            <div className="p-4 rounded-lg bg-[#060B14] border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">
                  Active Key cusub · {latestIssued.label} · {latestIssued.deviceId}
                </p>
                <p className="font-mono text-sm text-emerald-300 break-all mt-1">{latestIssued.activeKey}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(latestIssued.activeKey, 'latest')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedId === 'latest' ? 'Copied' : 'Copy Key'}
              </button>
            </div>
          )}
        </form>

        {/* Device Lock Controls */}
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Device Lock Control</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="text-slate-500">Device-ka hadda furan</p>
                <p className="font-mono text-slate-200 mt-0.5">{deviceInfo.deviceId}</p>
                <p className="text-slate-400 mt-0.5">{deviceInfo.deviceLabel}</p>
              </div>
              <div className="pt-3 border-t border-slate-800/60">
                <p className="text-slate-500">Device-ka ku xidhan Login-ka</p>
                <p className="font-mono text-emerald-300 mt-0.5">
                  {config.boundDeviceId ?? 'Aan ku xidhnayn (Open)'}
                </p>
                {config.boundDeviceLabel && (
                  <p className="text-slate-400 mt-0.5">{config.boundDeviceLabel}</p>
                )}
              </div>
              <div className="pt-3 border-t border-slate-800/60">
                <p className="text-slate-500">Activation Status</p>
                <p className={`mt-0.5 font-medium ${activation.isActivated ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {activation.isActivated ? 'Active Key la galiyay' : 'Admin'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-800/60">
            <button
              type="button"
              onClick={handleUnlockDevice}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" />
              Fur Device Lock-ga
            </button>
            <button
              type="button"
              onClick={handleResetActivation}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#060B14] hover:bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Activation
            </button>
          </div>
        </div>
      </div>

      {/* App Share Link & Installation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Share App Link */}
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
            <Link2 className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Link Share-ka App-ka (Users)</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            U dir link-gan dadka isticmaalaya app-ka. Device ID-ga kama muuqanayo dhinaca user-ka; keliya Admin-ka ayaa arki kara.
          </p>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-medium text-slate-300">Link-ga la wadaagayo</label>
              <button
                type="button"
                onClick={() => setShareUrl(defaultShareUrl)}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Ku celi link-ga APK
              </button>
            </div>
            <input
              type="url"
              value={shareUrl}
              onChange={(e) => setShareUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-500/70"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleCopy(cleanShareUrl, 'share-url')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedId === 'share-url' ? 'Link Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share App
            </button>
            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#060B14] hover:bg-slate-900 border border-emerald-500/40 text-emerald-300 text-xs font-medium"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          </div>
        </div>

        {/* App Installation */}
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
            <Download className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Installation-ka App-ka</h3>
          </div>

          <div className="p-3.5 rounded-lg bg-[#060B14] border border-slate-800/80 space-y-2 text-xs">
            <p className="text-slate-200 font-medium">
              {isInstalled
                ? 'App-ku wuxuu ku rakiban yahay mobile-kan (Standalone PWA).'
                : 'Ku rakib SARIF SAME mobile-kaaga ama kombiyuutarkaaga:'}
            </p>
            {!isInstalled && (
              <p className="text-slate-400 leading-relaxed">
                {isIOS
                  ? 'iPhone Safari: Taabo Share → Add to Home Screen → Add.'
                  : isInstallable
                    ? 'Taabo badhanka Install App ee hoose si uu u rakibmo isla markiiba.'
                    : 'Chrome / Edge: Taabo menu-ga (⋮) → Install app ama Add to Home Screen.'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={cleanShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              <Download className="h-4 w-4" />
              Download APK
            </a>
            <PWAInstallButton variant="default" />
            <button
              type="button"
              onClick={handleDownloadAndroidZip}
              disabled={downloadingZip}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4 text-emerald-400" />
              {downloadingZip ? 'Packaging...' : 'Android Kotlin (.zip)'}
            </button>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Faylka Kotlin (.zip) ku dhis Android Studio si aad u hesho APK toos ah oo leh akhrinta SMS-ka background-ka iyo garaacista USSD 10500# oo toos ah.
          </p>
        </div>
      </div>

      {/* Face ID / Fingerprint Security */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/70">
          <Fingerprint className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Face ID / Fingerprint Security</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 flex flex-col justify-between gap-3">
            <div>
              <p className="font-semibold text-white">Admin Face ID / Fingerprint</p>
              <p className="text-slate-400 mt-1">
                {adminBio
                  ? `Ku xidhan device-kan (${adminBio.deviceLabel})`
                  : 'Weli lama xidhin — ku xidh Face ID ama Fingerprint-ka mobile-kan.'}
              </p>
            </div>
            <button
              type="button"
              disabled={bioBusy}
              onClick={handleToggleAdminBio}
              className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              {bioBusy
                ? 'Fadlan sug...'
                : adminBio
                  ? 'Ka saar Admin Face ID / Fingerprint'
                  : 'Enable Admin Face ID / Fingerprint'}
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 flex flex-col justify-between gap-3">
            <div>
              <p className="font-semibold text-white">User Face ID / Fingerprint</p>
              <p className="text-slate-400 mt-1">
                {userBio
                  ? `Active · ku xidhan ${userBio.deviceLabel}`
                  : 'User-ku weli ma daarin Face ID / Fingerprint (Menu-giisa ayuu ka daarayaa).'}
              </p>
            </div>
            <button
              type="button"
              disabled={!userBio}
              onClick={handleResetUserBio}
              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-medium text-xs cursor-pointer"
            >
              Reset User Biometric
            </button>
          </div>
        </div>
      </div>

      {/* Issued Keys History */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80">
          <h3 className="text-sm font-semibold text-white">Active Keys La Soo Saaray ({issuedKeys.length})</h3>
        </div>
        {issuedKeys.length === 0 ? (
          <p className="px-6 py-10 text-xs text-slate-500 text-center">
            Weli wax Active Key ah lama soo saarin.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/50">
            {issuedKeys.map((item) => (
              <div
                key={item.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-slate-200">
                    <span className="font-medium">{item.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-400">{item.deviceId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 tabular-nums">
                      Expires {new Date(item.expiresAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="font-mono text-emerald-300 mt-1 break-all">{item.activeKey}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.activeKey, item.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedId === item.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteKey(item.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                    aria-label="Delete key record"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
