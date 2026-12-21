import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Fingerprint,
  LogOut,
  Menu,
  MessageSquare,
  PhoneCall,
  PhoneForwarded,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { AppConfig, CallerState, TransactionRecord } from '../lib/types';
import {
  clearBiometricEnrollment,
  enrollBiometric,
  loadBiometricEnrollment,
} from '../lib/biometric';
import { StatusText } from './StatusText';
import { PWAInstallButton } from './PWAInstallButton';
import {
  getNativePermissionStatus,
  isNativeAndroidApk,
  nativeDialUssd,
  openNativeAccessibilitySettings,
  requestAllNativePermissions,
  requestNativeBatteryUnrestricted,
  type NativePermissionStatus,
} from '../lib/androidBridge';

function formatUsd(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function UserSinglePage({
  config,
  transactions,
  callerState,
  onStartCaller,
  onStopCaller,
  onResetCallerStats,
  onSetCallerInterval,
  onToggleExpressMode,
  onRecordRealDial,
  onUpdateForwardingPhone,
  onProcessSmsText,
  onLogout,
}: {
  config: AppConfig;
  transactions: TransactionRecord[];
  callerState: CallerState;
  onStartCaller: () => void;
  onStopCaller: () => void;
  onResetCallerStats: () => void;
  onSetCallerInterval: (seconds: 1 | 2 | 3 | 5 | 10) => void;
  onToggleExpressMode: () => void;
  onRecordRealDial: (code: string) => void;
  onUpdateForwardingPhone: (nextPhone: string) => void;
  onProcessSmsText: (text: string) => { queued: number; rejected: number; message: string };
  onLogout: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [forwardingDraft, setForwardingDraft] = useState(config.forwardingPhone);
  const [forwardingNotice, setForwardingNotice] = useState<string | null>(null);
  const [smsInput, setSmsInput] = useState('');
  const [smsFeedback, setSmsFeedback] = useState<string | null>(null);
  const [copiedUssd, setCopiedUssd] = useState(false);
  const [bioEnrolled, setBioEnrolled] = useState(() => !!loadBiometricEnrollment('user'));
  const [bioNotice, setBioNotice] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [isAndroidApk] = useState(() => isNativeAndroidApk());
  const [nativePerms, setNativePerms] = useState<NativePermissionStatus | null>(() =>
    getNativePermissionStatus(),
  );

  const refreshNativePerms = () => {
    setNativePerms(getNativePermissionStatus());
  };

  const handleToggleBiometric = async () => {
    setBioNotice(null);
    if (bioEnrolled) {
      clearBiometricEnrollment('user');
      setBioEnrolled(false);
      setBioNotice('Face ID / Fingerprint waa laga saaray.');
      return;
    }
    setBioBusy(true);
    try {
      const res = await enrollBiometric('user', config.loginUsername || 'User');
      if (res.ok) {
        setBioEnrolled(true);
        setBioNotice('Face ID / Fingerprint waa lagu xidhay mobile-kan.');
      } else {
        setBioNotice(res.error);
      }
    } finally {
      setBioBusy(false);
    }
  };

  const sentCount = transactions.filter((t) => t.status === 'SUCCESSFUL').length;
  const fifoQueue = transactions
    .filter(
      (t) =>
        t.status === 'SMS_DETECTED' ||
        t.status === 'VALIDATED' ||
        t.status === 'AWAITING_USSD' ||
        (!config.requireManualFinalConfirm && t.status === 'AWAITING_CONFIRMATION'),
    )
    .sort((a, b) => new Date(a.processedAt).getTime() - new Date(b.processedAt).getTime());

  const nextQueued = fifoQueue[0] ?? null;
  const ussdBase = config.ussdCode.replace('*', '').replace('#', '');
  const expressUssd = nextQueued
    ? `*${ussdBase}*1*${config.forwardingPhone}*${nextQueued.exchangedUsd}#`
    : config.ussdCode;

  const recentTxs = transactions.slice(0, 6);

  const handleOpenMenu = () => {
    setForwardingDraft(config.forwardingPhone);
    setForwardingNotice(null);
    if (isAndroidApk) {
      refreshNativePerms();
    }
    setMenuOpen(true);
  };

  const handleSaveForwarding = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = forwardingDraft.replace(/\D/g, '');
    if (cleaned.length < 7 || cleaned.length > 15) {
      setForwardingNotice('Fadlan geli lambar sax ah (7 ilaa 15 god).');
      return;
    }
    onUpdateForwardingPhone(cleaned);
    setForwardingNotice('Forwarding Phone waa la keydiyay.');
    setTimeout(() => {
      setForwardingNotice(null);
      setMenuOpen(false);
    }, 900);
  };

  const handlePasteClipboard = async () => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        setSmsFeedback('Si toos ah ugu dheji (Paste) SMS-ka sanduuqa hoose.');
        return;
      }
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setSmsFeedback('Clipboard-ku waa madhan yahay. Marka hore copy ku samee SMS-ka eDahab.');
        return;
      }
      setSmsInput(clip);
      const res = onProcessSmsText(clip);
      setSmsFeedback(res.message);
      if (res.queued > 0) setSmsInput('');
    } catch {
      setSmsFeedback('Ogolaanshaha clipboard-ka waa la diiday — fadlan si toos ah ugu dheji (Paste).');
    }
  };

  const handleSubmitSms = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = smsInput.trim();
    if (!trimmed) {
      setSmsFeedback('Fadlan geli SMS-ka eDahab.');
      return;
    }
    const res = onProcessSmsText(trimmed);
    setSmsFeedback(res.message);
    if (res.queued > 0) {
      setSmsInput('');
    }
  };

  const handleCopyUssd = async () => {
    try {
      await navigator.clipboard.writeText(expressUssd);
      setCopiedUssd(true);
      setTimeout(() => setCopiedUssd(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#02050A] text-slate-100 flex justify-center overflow-x-hidden">
      <div className="w-full max-w-md min-h-screen bg-[#050911] sm:border-x sm:border-slate-800/80 flex flex-col relative">
        {/* Minimal Mobile Top Bar — ONLY Brand + Menu Button */}
        <header className="sticky top-0 z-30 h-16 px-4 bg-[#050911]/95 backdrop-blur border-b border-slate-800/70 flex items-center">
          <div className="w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/12 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 36 36"
                className="h-5 w-5 text-emerald-400"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M7 13H27M27 13L22 8M27 13L22 18"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M29 23H9M9 23L14 18M9 23L14 28"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.7"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">SARIF SAME</p>
              <p className="text-[11px] font-mono text-emerald-400 tabular-nums truncate">
                {config.ussdCode} · {callerState.isRunning ? 'Running' : 'Ready'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenMenu}
            aria-label="Open menu"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B1220] hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
          >
            <Menu className="h-4 w-4 text-emerald-400" />
            <span>Menu</span>
          </button>
        </div>
      </header>

      {/* Slide-Over Menu — ONLY Forwarding Setting (+ Install & Logout) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-80 max-w-[88vw] bg-[#080F1C] border-l border-slate-800 h-full flex flex-col justify-between p-5">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
                <span className="text-sm font-bold text-white">Forwarding</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveForwarding} className="space-y-4">
                <div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
                    <PhoneForwarded className="h-4 w-4 text-emerald-400" />
                    Forwarding Phone
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={forwardingDraft}
                    onChange={(e) => setForwardingDraft(e.target.value)}
                    placeholder="e.g. 659884400"
                    className="w-full px-4 py-3 rounded-xl bg-[#050911] border border-slate-700 text-base text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                  <p className="mt-2 text-[11px] text-slate-400 leading-relaxed">
                    Dhammaan lacagaha USD ee ka yimaada SMS-ka eDahab waxaa si toos ah loogu diraa lambarkan.
                  </p>
                </div>

                {forwardingNotice && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {forwardingNotice}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
                >
                  Save Forwarding
                </button>
              </form>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800/80">
              <div className="p-3.5 rounded-xl bg-[#050911] border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                    <Fingerprint className="h-4 w-4 text-emerald-400" />
                    Face ID / Fingerprint
                  </span>
                  <span className={bioEnrolled ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                    {bioEnrolled ? 'Active' : 'Off'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={bioBusy}
                  onClick={handleToggleBiometric}
                  className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-xs font-medium text-white cursor-pointer"
                >
                  {bioBusy
                    ? 'Fadlan sug...'
                    : bioEnrolled
                      ? 'Ka saar Face ID / Fingerprint'
                      : 'Xidh Face ID / Fingerprint'}
                </button>
                {bioNotice && (
                  <p className="text-[11px] text-emerald-300 leading-relaxed">{bioNotice}</p>
                )}
              </div>
              {isAndroidApk && (
                <div className="p-3.5 rounded-xl bg-[#050911] border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Android Permissions</span>
                    <span className="text-[11px] font-mono text-emerald-400">
                      {nativePerms?.receiveSms && nativePerms?.callPhone ? 'Ready' : 'Action Needed'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-1 font-mono">
                    <p>SMS: {nativePerms?.receiveSms ? 'Allowed' : 'Off'} · Call: {nativePerms?.callPhone ? 'Allowed' : 'Off'}</p>
                    <p>Accessibility: {nativePerms?.accessibilityEnabled ? 'On' : 'Off'} · Battery: {nativePerms?.batteryUnrestricted ? 'Unrestricted' : 'Limited'}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        requestAllNativePermissions();
                        setTimeout(refreshNativePerms, 1200);
                      }}
                      className="w-full py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-medium text-emerald-300 cursor-pointer"
                    >
                      Oggolow SMS & Call
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openNativeAccessibilitySettings()}
                        className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-white cursor-pointer"
                      >
                        Accessibility
                      </button>
                      <button
                        type="button"
                        onClick={() => requestNativeBatteryUnrestricted()}
                        className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-white cursor-pointer"
                      >
                        Battery
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {!isAndroidApk && (
                <div className="flex justify-center">
                  <PWAInstallButton variant="default" />
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock / Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Single-Page Mobile Phone Operator Cockpit */}
      <main className="flex-1 w-full px-4 py-5 pb-12 space-y-4">
        {/* Primary Hero Card: Caller Control & Live Status */}
        <section
          className={`p-6 rounded-2xl bg-[#0B1220] border space-y-5 transition-colors ${
            callerState.isRunning ? 'border-emerald-500/50' : 'border-slate-800/80'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Starting Caller
              </p>
              <h1 className="mt-1 text-2xl font-bold text-white">
                {callerState.isRunning ? 'Active & Calling' : 'Ready to Start'}
              </h1>
            </div>
            <button
              type="button"
              onClick={handleOpenMenu}
              className="text-right px-3 py-1.5 rounded-lg bg-[#050911] border border-slate-800 hover:border-slate-700 cursor-pointer shrink-0"
            >
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Forwarding</p>
              <p className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                {config.forwardingPhone}
              </p>
            </button>
          </div>

          {/* Primary Start / Stop Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onStartCaller}
              disabled={callerState.isRunning}
              className="inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/25 disabled:text-emerald-200 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {callerState.isRunning ? 'Running' : 'Start Caller'}
            </button>
            <button
              type="button"
              onClick={onStopCaller}
              disabled={!callerState.isRunning}
              className="inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              <Square className="h-4 w-4 fill-current" />
              Stop Caller
            </button>
          </div>

          {/* Clean 3-Stat Strip */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/70">
            <div>
              <p className="text-[11px] text-slate-400">Sent</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400 font-mono tabular-nums">
                {sentCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Dials</p>
              <p className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
                {callerState.sessionDialCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Session USD</p>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-white font-mono tabular-nums">
                {formatUsd(callerState.sessionSentUsd)}
              </p>
            </div>
          </div>

          {/* Compact Speed & Mode Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/70 text-xs">
            <div className="flex items-center gap-1.5">
              {([1, 2, 3, 5] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onSetCallerInterval(sec)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-medium cursor-pointer ${
                    callerState.intervalSeconds === sec
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#050911] text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleExpressMode}
                className="px-2.5 py-1.5 rounded-lg bg-[#050911] border border-slate-800 text-[11px] text-slate-300 hover:text-white cursor-pointer"
              >
                {callerState.expressMode ? 'Express' : '7-Step'}
              </button>
            </div>

            <button
              type="button"
              onClick={onResetCallerStats}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
            {callerState.lastAction}
            {fifoQueue.length > 0 ? ` · Queue: ${fifoQueue.length}` : ''}
          </p>
        </section>

        {/* Direct 1-Tap Dialer Bar */}
        <section className="p-4 rounded-2xl bg-[#0B1220] border border-slate-800/80 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">1-Tap Real Dialer</p>
            <button
              type="button"
              onClick={handleCopyUssd}
              className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-white hover:text-emerald-300 cursor-pointer truncate max-w-full"
            >
              <span className="truncate">{expressUssd}</span>
              <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
            {copiedUssd && <p className="text-[10px] text-emerald-400 mt-0.5">Copied</p>}
          </div>

          {isAndroidApk ? (
            <button
              type="button"
              onClick={() => {
                const res = nativeDialUssd(expressUssd, true);
                onRecordRealDial(expressUssd);
                setSmsFeedback(res.message);
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneCall className="h-4 w-4" />
              Dial Now
            </button>
          ) : (
            <a
              href={`tel:${encodeURIComponent(expressUssd)}`}
              onClick={() => onRecordRealDial(expressUssd)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4 w-4" />
              Dial Now
            </a>
          )}
        </section>

        {/* Quick SMS Reader & Batch Paste */}
        <section className="p-5 rounded-2xl bg-[#0B1220] border border-slate-800/80 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">eDahab SMS</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-medium text-emerald-300 cursor-pointer"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Read SMS
              </button>
              <a
                href="sms:"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#050911] border border-slate-800 text-[11px] font-medium text-slate-200 hover:border-slate-600"
              >
                <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                SMS App
              </a>
            </div>
          </div>

          <form onSubmit={handleSubmitSms} className="space-y-3">
            <textarea
              rows={3}
              value={smsInput}
              onChange={(e) => setSmsInput(e.target.value)}
              placeholder="Ku dheji hal SMS ama SMS-yo badan oo eDahab ah..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050911] border border-slate-800 text-xs text-slate-100 font-mono leading-relaxed focus:outline-none focus:border-emerald-500/70"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Add to Queue
            </button>
          </form>

          {smsFeedback && <p className="text-xs text-emerald-300">{smsFeedback}</p>}
        </section>

        {/* Compact Recent Activity List */}
        <section className="rounded-2xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/70 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Transfers</h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {fifoQueue.length} waiting
            </span>
          </div>

          {recentTxs.length === 0 ? (
            <p className="px-5 py-8 text-xs text-slate-500 text-center">
              Weli wax xawilaad ah ma jiraan.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/60">
              {recentTxs.map((tx) => (
                <li key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{tx.customerName}</p>
                    <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                      {tx.tix}
                      {tx.balanceCurrency === 'USD' && tx.usdBalance != null
                        ? ` · Bal: $${tx.usdBalance.toFixed(2)}`
                        : tx.balanceCurrency === 'SLSH' && tx.balanceAmount != null
                          ? ` · Bal: ${tx.balanceAmount.toLocaleString('en-US')} SLSH`
                          : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-white tabular-nums">
                      {formatUsd(tx.exchangedUsd)}
                    </p>
                    <StatusText status={tx.status} className="text-[11px]" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      </div>
    </div>
  );
}
