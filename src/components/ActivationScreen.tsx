import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { ActivationState } from '../lib/types';
import {
  computeDeviceFingerprint,
  DeviceFingerprintInfo,
  maskKeyHint,
  verifyActiveKeyOnly,
} from '../lib/crypto';

export function ActivationScreen({
  activation,
  isAdminMode = false,
  onSaveActivation,
}: {
  activation: ActivationState;
  isAdminMode?: boolean;
  onSaveActivation: (next: ActivationState) => void;
}) {
  const [activeKey, setActiveKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [deviceInfo, setDeviceInfo] = useState<DeviceFingerprintInfo>({
    deviceId: activation.deviceId,
    deviceLabel: 'Reading device...',
    osName: '',
    browserName: '',
    screenInfo: '',
    timezone: '',
  });

  useEffect(() => {
    let mounted = true;
    computeDeviceFingerprint().then((info) => {
      if (mounted) setDeviceInfo(info);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceInfo.deviceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const live = await computeDeviceFingerprint();
    setDeviceInfo(live);
    const result = await verifyActiveKeyOnly(activeKey, live.deviceId);
    if (!result.valid) {
      setError(result.error ?? 'Activation key verification failed.');
      onSaveActivation({
        ...activation,
        lastError: result.error ?? 'Verification failed.',
      });
      return;
    }

    onSaveActivation({
      isActivated: true,
      deviceId: live.deviceId,
      adminKeyHint: null,
      activeKeyHint: maskKeyHint(activeKey),
      keyFingerprint: result.fingerprint ?? null,
      boundToDevice: result.boundToDevice ?? true,
      activatedAt: new Date().toISOString(),
      expiresAt: result.expiresAt ?? null,
      lastError: null,
      mode: 'OFFLINE_SIGNED',
    });
    setActiveKey('');
  };

  const handleRevoke = () => {
    onSaveActivation({
      isActivated: false,
      deviceId: activation.deviceId,
      adminKeyHint: null,
      activeKeyHint: null,
      keyFingerprint: null,
      boundToDevice: true,
      activatedAt: null,
      expiresAt: null,
      lastError: null,
      mode: 'UNACTIVATED',
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Current Status */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activation.isActivated ? (
              <ShieldCheck className="h-6 w-6 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-6 w-6 text-amber-400" />
            )}
            <div>
              <h2 className="text-base font-semibold text-white">
                {activation.isActivated ? 'Offline License Activated' : 'Activation Required'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Device-bound HMAC-SHA256 verification · Zero hardcoded production keys
              </p>
            </div>
          </div>

          {activation.isActivated && (
            <button
              type="button"
              onClick={handleRevoke}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
            >
              Reset Activation
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-slate-800/70 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-slate-500 inline-flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
              {isAdminMode ? 'Detected Device ID' : 'Device Verification'}
            </p>
            {isAdminMode ? (
              <>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-sm text-white">{deviceInfo.deviceId}</span>
                  <button
                    type="button"
                    onClick={handleCopyDeviceId}
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{deviceInfo.deviceLabel}</p>
              </>
            ) : (
              <p className="mt-1 text-xs text-slate-300">
                Hidden — verified automatically (Admin only)
              </p>
            )}
          </div>
          <div>
            <p className="text-slate-500">License Details</p>
            <p className="mt-1 text-slate-200 font-mono">
              {activation.isActivated
                ? `FP ${activation.keyFingerprint} · ${activation.boundToDevice ? 'Device-bound' : 'Portable'}`
                : 'No valid activation key stored'}
            </p>
          </div>
        </div>
      </div>

      {/* Verification Form */}
      <form onSubmit={handleVerify} className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
        <h3 className="text-sm font-semibold text-white">Verify & Activate License</h3>

        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Active Key</label>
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

        {activation.isActivated && !error && (
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Verified offline. Expires {activation.expiresAt ? new Date(activation.expiresAt).toLocaleDateString() : '—'}.
          </p>
        )}

        <div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            Verify & Activate
          </button>
        </div>
      </form>
    </div>
  );
}
