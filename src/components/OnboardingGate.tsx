import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  LogIn,
  PhoneForwarded,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ActivationState, AppConfig } from '../lib/types';
import {
  computeDeviceFingerprint,
  DeviceFingerprintInfo,
  encryptSecret,
  getOrCreateDeviceId,
  maskKeyHint,
  verifyActiveKeyOnly,
  verifySecretMatch,
} from '../lib/crypto';
import { loadBiometricEnrollment, verifyBiometric } from '../lib/biometric';

export type GateStep = 1 | 2 | 3 | 4;

const STEP_META: Array<{ step: GateStep; title: string; subtitle: string }> = [
  { step: 1, title: 'Login', subtitle: 'Galitaanka' },
  { step: 2, title: 'Forwarding', subtitle: 'Lambarka Dirista' },
  { step: 3, title: 'PIN', subtitle: 'Admin & App PIN' },
  { step: 4, title: 'Active Key', subtitle: 'Activation' },
];

export function OnboardingGate({
  config,
  activation,
  initialStep = 1,
  onUpdateConfig,
  onUpdateActivation,
  onComplete,
  onOpenAdminPanel,
}: {
  config: AppConfig;
  activation: ActivationState;
  initialStep?: GateStep;
  onUpdateConfig: (next: AppConfig) => void;
  onUpdateActivation: (next: ActivationState) => void;
  onComplete: () => void;
  onOpenAdminPanel: () => void;
}) {
  const [step, setStep] = useState<GateStep>(initialStep);
  const [signedIn, setSignedIn] = useState(initialStep > 1);
  const [adminModePrompt, setAdminModePrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<DeviceFingerprintInfo>({
    deviceId: activation.deviceId || getOrCreateDeviceId(),
    deviceLabel: 'Reading device...',
    osName: '',
    browserName: '',
    screenInfo: '',
    timezone: '',
  });
  const activeBiometricRole = adminModePrompt ? 'admin' : 'user';
  const enrolledBiometric = loadBiometricEnrollment(activeBiometricRole);
  const biometricMatchesDevice =
    !!enrolledBiometric && enrolledBiometric.deviceId === deviceInfo.deviceId;

  useEffect(() => {
    let active = true;
    computeDeviceFingerprint().then((info) => {
      if (!active) return;
      setDeviceInfo(info);
      if (!activation.isActivated && activation.deviceId !== info.deviceId) {
        onUpdateActivation({ ...activation, deviceId: info.deviceId });
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step 1: Login / First-time local account creation
  const [username, setUsername] = useState(config.loginUsername || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Forwarding Phone & Admin PIN
  const [exchangerName, setExchangerName] = useState(config.exchangerName);
  const [forwardingPhone, setForwardingPhone] = useState(config.forwardingPhone);
  const [step2Pin, setStep2Pin] = useState('');

  // Step 3: Admin PIN & Confirmation PIN
  const [adminPin, setAdminPin] = useState('');
  const [adminPinConfirm, setAdminPinConfirm] = useState('');
  const [appPin, setAppPin] = useState('');
  const [showPins, setShowPins] = useState(false);

  // Step 4: Activation Key
  const [activeKey, setActiveKey] = useState('');

  const isReturningComplete =
    config.hasLoginAccount &&
    config.forwardingConfigured &&
    config.hasAdminPin &&
    activation.isActivated;

  const advanceAfterLogin = (nextConfig: AppConfig) => {
    setSignedIn(true);
    setError(null);
    if (!nextConfig.forwardingConfigured) {
      setStep(2);
      return;
    }
    if (!nextConfig.hasAdminPin) {
      setStep(3);
      return;
    }
    if (!activation.isActivated) {
      setStep(4);
      return;
    }
    onComplete();
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim();
    if (!cleanUser || cleanUser.length < 3) {
      setError('Fadlan geli username ama lambarkaaga (ugu yaraan 3 xaraf).');
      return;
    }
    if (password.length < 4) {
      setError('Password-ku waa inuu ka koobnaadaa ugu yaraan 4 xaraf ama lambar.');
      return;
    }

    setBusy(true);
    try {
      const liveDevice = await computeDeviceFingerprint();
      setDeviceInfo(liveDevice);

      if (!config.hasLoginAccount || !config.loginPasswordEncrypted) {
        if (password !== confirmPassword) {
          setError('Labada password isma laha. Fadlan dib u hubi.');
          return;
        }
        const encrypted = await encryptSecret(password);
        const next: AppConfig = {
          ...config,
          hasLoginAccount: true,
          loginUsername: cleanUser,
          loginPasswordEncrypted: encrypted,
          boundDeviceId: liveDevice.deviceId,
          boundDeviceLabel: liveDevice.deviceLabel,
          updatedAt: new Date().toISOString(),
        };
        onUpdateConfig(next);
        onUpdateActivation({ ...activation, deviceId: liveDevice.deviceId });
        setPassword('');
        setConfirmPassword('');
        if (adminModePrompt) {
          onOpenAdminPanel();
          return;
        }
        advanceAfterLogin(next);
      } else {
        // Strict device binding check: block regular login from any other phone/device
        if (!adminModePrompt && config.boundDeviceId && config.boundDeviceId !== liveDevice.deviceId) {
          setError('Akoonkan wuxuu ku xidhan yahay mobile kale. Mobile-kan lagama geli karo.');
          return;
        }
        if (cleanUser.toLowerCase() !== config.loginUsername.toLowerCase()) {
          setError('Username-ka ama lambarka aad gelisay waa khalad.');
          return;
        }
        const valid = await verifySecretMatch(config.loginPasswordEncrypted, password);
        if (!valid) {
          setError('Password-ka aad gelisay waa khalad.');
          return;
        }
        // Backfill device binding for accounts created before device locking existed
        if (!config.boundDeviceId && !adminModePrompt) {
          onUpdateConfig({
            ...config,
            boundDeviceId: liveDevice.deviceId,
            boundDeviceLabel: liveDevice.deviceLabel,
            updatedAt: new Date().toISOString(),
          });
        }
        setPassword('');
        if (adminModePrompt) {
          onOpenAdminPanel();
          return;
        }
        advanceAfterLogin(config);
      }
    } catch {
      setError('Khalad ayaa dhacay intii la qarinayay password-ka. Mar kale isku day.');
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await verifyBiometric(activeBiometricRole);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (adminModePrompt) {
        onOpenAdminPanel();
        return;
      }
      if (config.boundDeviceId && config.boundDeviceId !== result.enrollment.deviceId) {
        setError('Akoonkan wuxuu ku xidhan yahay mobile kale. Mobile-kan lagama geli karo.');
        return;
      }
      advanceAfterLogin(config);
    } finally {
      setBusy(false);
    }
  };

  const handleForwardingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = exchangerName.trim();
    const cleanFwd = forwardingPhone.trim().replace(/^\+/, '');
    const cleanPin = step2Pin.trim();

    if (!cleanName) {
      setError('Fadlan geli magaca goobta / sariflaha.');
      return;
    }
    if (!/^\d{6,15}$/.test(cleanFwd)) {
      setError('Geli Forwarding Phone sax ah (6–15 lambar).');
      return;
    }
    if (!config.hasAdminPin && !cleanPin) {
      setError('Fadlan geli Admin PIN-ka (4–8 lambar).');
      return;
    }
    if (cleanPin && !/^\d{4,8}$/.test(cleanPin)) {
      setError('PIN-ku waa inuu noqdaa 4 ilaa 8 lambar oo keliya.');
      return;
    }

    setBusy(true);
    try {
      const adminPinEncrypted = cleanPin
        ? await encryptSecret(cleanPin)
        : config.adminPinEncrypted;

      const next: AppConfig = {
        ...config,
        exchangerName: cleanName,
        forwardingPhone: cleanFwd,
        forwardingConfigured: true,
        adminPinEncrypted,
        hasAdminPin: Boolean(adminPinEncrypted),
        updatedAt: new Date().toISOString(),
      };
      onUpdateConfig(next);
      setStep2Pin('');
      setStep(4);
    } catch {
      setError('PIN-ka lama qarin karin. Fadlan mar kale isku day.');
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const enteringNewAdmin = adminPin.trim().length > 0;
    if (!config.hasAdminPin && !enteringNewAdmin) {
      setError('Fadlan geli Admin PIN-ka eDahab (4–8 lambar).');
      return;
    }

    if (enteringNewAdmin) {
      if (!/^\d{4,8}$/.test(adminPin.trim())) {
        setError('Admin PIN-ku waa inuu noqdaa 4 ilaa 8 lambar oo keliya.');
        return;
      }
      if (adminPin.trim() !== adminPinConfirm.trim()) {
        setError('Labada Admin PIN isma laha.');
        return;
      }
    }

    if (appPin.trim() && !/^\d{4,8}$/.test(appPin.trim())) {
      setError('Confirmation PIN-ku waa inuu noqdaa 4 ilaa 8 lambar.');
      return;
    }

    setBusy(true);
    try {
      const adminPinEncrypted = enteringNewAdmin
        ? await encryptSecret(adminPin.trim())
        : config.adminPinEncrypted;
      const confirmPinEncrypted = appPin.trim()
        ? await encryptSecret(appPin.trim())
        : config.confirmPinEncrypted;

      const next: AppConfig = {
        ...config,
        adminPinEncrypted,
        confirmPinEncrypted,
        hasAdminPin: Boolean(adminPinEncrypted),
        hasConfirmPin: Boolean(confirmPinEncrypted),
        updatedAt: new Date().toISOString(),
      };
      onUpdateConfig(next);
      setAdminPin('');
      setAdminPinConfirm('');
      setAppPin('');
      setStep(4);
    } catch {
      setError('PIN-ka lama qarin karin. Fadlan mar kale isku day.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activation.isActivated && !activeKey.trim()) {
      onUpdateConfig({ ...config, setupComplete: true, updatedAt: new Date().toISOString() });
      onComplete();
      return;
    }

    setBusy(true);
    try {
      const liveDevice = await computeDeviceFingerprint();
      setDeviceInfo(liveDevice);
      const result = await verifyActiveKeyOnly(activeKey, liveDevice.deviceId);
      if (!result.valid) {
        setError(result.error ?? 'Active Key-ga waa khalad ama wuu dhacay.');
        onUpdateActivation({ ...activation, lastError: result.error ?? 'Verification failed.' });
        return;
      }

      onUpdateActivation({
        isActivated: true,
        deviceId: liveDevice.deviceId,
        adminKeyHint: null,
        activeKeyHint: maskKeyHint(activeKey),
        keyFingerprint: result.fingerprint ?? null,
        boundToDevice: result.boundToDevice ?? true,
        activatedAt: new Date().toISOString(),
        expiresAt: result.expiresAt ?? null,
        lastError: null,
        mode: 'OFFLINE_SIGNED',
      });
      onUpdateConfig({
        ...config,
        setupComplete: true,
        updatedAt: new Date().toISOString(),
      });
      setActiveKey('');
      onComplete();
    } finally {
      setBusy(false);
    }
  };

  const canJumpTo = (target: GateStep): boolean => {
    if (target === 1) return true;
    if (!signedIn) return false;
    if (target === 2) return true;
    if (target === 3) return config.forwardingConfigured;
    if (target === 4) return config.forwardingConfigured && config.hasAdminPin;
    return false;
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl">
        {/* Brand mark */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="h-11 w-11 rounded-xl bg-[#0B1220] border border-emerald-500/35 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 36 36"
              className="h-6 w-6 text-emerald-400"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M7 13H27M27 13L22 8M27 13L22 18"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M29 23H9M9 23L14 18M9 23L14 28"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.7"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">SARIF SAME</h1>
            <p className="text-xs text-slate-400">Offline eDahab Automation · 10500#</p>
          </div>
        </div>

        {/* Direct toggle between standard onboarding and Admin Panel (no Active Key required) */}
        <div className="mb-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAdminModePrompt(false);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              !adminModePrompt
                ? 'bg-[#0B1220] border border-slate-700 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Standard Login
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAdminModePrompt(true);
              setStep(1);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              adminModePrompt
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                : 'text-emerald-400/90 hover:text-emerald-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </button>
        </div>

        {/* Ordered 4-step indicator */}
        <ol className="grid grid-cols-4 gap-2 mb-6" aria-label="Setup steps">
          {STEP_META.map((item) => {
            const active = step === item.step;
            const done =
              (item.step === 1 && signedIn) ||
              (item.step === 2 && config.forwardingConfigured && step > 2) ||
              (item.step === 3 && config.hasAdminPin && step > 3) ||
              (item.step === 4 && activation.isActivated);
            const clickable = canJumpTo(item.step);
            return (
              <li key={item.step}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    setError(null);
                    setStep(item.step);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-emerald-500/12 border-emerald-500/50 text-white'
                      : done
                        ? 'bg-[#0B1220] border-emerald-500/25 text-emerald-300'
                        : 'bg-[#0B1220] border-slate-800/80 text-slate-500'
                  } ${clickable ? 'cursor-pointer hover:border-slate-600' : 'cursor-not-allowed'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[11px] font-semibold">{item.step}. {item.title}</span>
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.subtitle}</p>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Main Card */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#0B1220] border border-slate-800/80">
          {/* STEP 1: LOGIN */}
          {step === 1 && (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-medium mb-1">
                  <LogIn className="h-4 w-4" />
                  Step 1 of 4
                </div>
                <h2 className="text-xl font-bold text-white">
                  {adminModePrompt
                    ? 'Admin'
                    : config.hasLoginAccount
                      ? 'Login to SARIF SAME'
                      : 'Create Admin Login'}
                </h2>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  {adminModePrompt
                    ? 'Geli username-kaaga iyo password-kaaga si aad u gasho Admin.'
                    : config.hasLoginAccount
                      ? 'Geli username-kaaga iyo password-ka si aad u furto system-ka.'
                      : 'Marka hore sameyso username iyo password u gaar ah. Kadib waxaa xigi doona Forwarding Phone, PIN, iyo Active Key.'}
                </p>
              </div>

              {adminModePrompt && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800/80 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                      Device-ka laga galayo · {deviceInfo.deviceLabel}
                    </p>
                    <p className="font-mono text-xs text-emerald-300 truncate mt-0.5">{deviceInfo.deviceId}</p>
                  </div>
                  {config.boundDeviceId && (
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      {config.boundDeviceId === deviceInfo.deviceId ? 'Device sax ah' : 'Device kale'}
                    </span>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Username ama Lambarkaaga
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. xamse ama 659001122"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showPassword ? 'Qari' : 'Muuji'}
                  </button>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={config.hasLoginAccount ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Geli password-kaaga"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              {!config.hasLoginAccount && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Password (Ku celi)
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ku celi password-ka"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
                  />
                </div>
              )}

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {busy
                  ? 'Fadlan sug...'
                  : config.hasLoginAccount
                    ? isReturningComplete
                      ? 'Login & Open Dashboard'
                      : 'Login & Continue Setup'
                    : 'Create Login & Next: Forwarding'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {biometricMatchesDevice && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBiometricLogin}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#060B14] hover:bg-slate-900 border border-emerald-500/40 text-emerald-300 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Fingerprint className="h-4 w-4" />
                  Unlock with Face ID / Fingerprint
                </button>
              )}

              <p className="text-[11px] text-slate-500 text-center">
                {biometricMatchesDevice
                  ? 'Face ID / Fingerprint wuxuu ku xidhan yahay mobile-kan · Offline 100%'
                  : 'Password-ku wuxuu ku qarsoon yahay AES-256-GCM · Face ID / Fingerprint ka daar Menu ama Admin.'}
              </p>
            </form>
          )}

          {/* STEP 2: FORWARDING PHONE */}
          {step === 2 && (
            <form onSubmit={handleForwardingSubmit} className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-medium mb-1">
                  <PhoneForwarded className="h-4 w-4" />
                  Step 2 of 4
                </div>
                <h2 className="text-xl font-bold text-white">Forwarding Phone & PIN</h2>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Lambarkan waa kan USSD-ga <span className="font-mono text-slate-200">10500#</span> lacagta USD u diri doono. Marna lama isticmaalo lambarka macmiilka ee SMS-ka ku jira.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Exchanger Name</label>
                <input
                  type="text"
                  value={exchangerName}
                  onChange={(e) => setExchangerName(e.target.value)}
                  placeholder="Magaca goobta / sariflaha"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                    Forwarding Phone
                  </label>
                  <input
                    type="tel"
                    value={forwardingPhone}
                    onChange={(e) => setForwardingPhone(e.target.value)}
                    placeholder="659884400"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-emerald-500/40 text-sm text-emerald-200 font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      PIN (Admin PIN)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPins((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showPins ? 'Qari' : 'Muuji'}
                    </button>
                  </div>
                  <input
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    value={step2Pin}
                    onChange={(e) => setStep2Pin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder={config.hasAdminPin ? '•••• (Saved)' : '4–8 lambar'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  {busy ? 'Encrypting...' : 'Save & Next: Active Key'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: ADMIN PIN & CONFIRMATION PIN */}
          {step === 3 && (
            <form onSubmit={handlePinSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-medium mb-1">
                    <Lock className="h-4 w-4" />
                    Step 3 of 4
                  </div>
                  <h2 className="text-xl font-bold text-white">PIN Setup (Qarsoon)</h2>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    Geli Admin PIN-ka eDahab ee lagu xidho USSD-ga. PIN-ka waxaa lagu qariyaa AES-256-GCM; waligiis laguma daabaco logs ama CSV.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPins((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer shrink-0 mt-1"
                >
                  {showPins ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showPins ? 'Qari' : 'Muuji'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Admin PIN (eDahab USSD)
                  </label>
                  <input
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder={config.hasAdminPin ? '•••• (Stored — optional to change)' : '4–8 lambar'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Admin PIN (Ku celi)
                  </label>
                  <input
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    value={adminPinConfirm}
                    onChange={(e) => setAdminPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Ku celi Admin PIN"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirmation PIN (Optional · App Security PIN)
                </label>
                <input
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="off"
                  value={appPin}
                  onChange={(e) => setAppPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder={config.hasConfirmPin ? '•••• (Stored encrypted)' : '4–8 lambar (ikhtiyaari)'}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  {busy ? 'Encrypting...' : 'Save PIN & Next: Active Key'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: ACTIVE KEY */}
          {step === 4 && (
            <form onSubmit={handleActivationSubmit} className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-medium mb-1">
                  <KeyRound className="h-4 w-4" />
                  Step 4 of 4
                </div>
                <h2 className="text-xl font-bold text-white">Active Key Verification</h2>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Geli Active Key-ga ku xidhan device-kaaga si aad u furto dashboard-ka SARIF SAME.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[#060B14] border border-slate-800/80">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Device-kan si qarsoon ayaa loo xaqiijiyaa. Geli Active Key-ga uu Admin-ku ku siiyay si aad u furto app-ka.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Active Key</label>
                <input
                  type="text"
                  value={activeKey}
                  onChange={(e) => setActiveKey(e.target.value)}
                  placeholder="ACT-YYYYMMDD-D-XXXXXXXXXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(3);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  {busy
                    ? 'Verifying...'
                    : activation.isActivated && !activeKey.trim()
                      ? 'Open Dashboard'
                      : 'Verify & Enter System'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
