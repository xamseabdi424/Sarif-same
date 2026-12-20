import { FormEvent, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lock, Save } from 'lucide-react';
import { AppConfig } from '../lib/types';
import { encryptSecret } from '../lib/crypto';

export function SetupScreen({
  config,
  onSaveConfig,
  onGoActivation,
}: {
  config: AppConfig;
  onSaveConfig: (next: AppConfig) => void;
  onGoActivation: () => void;
}) {
  const [exchangerName, setExchangerName] = useState(config.exchangerName);
  const [forwardingPhone, setForwardingPhone] = useState(config.forwardingPhone);
  const [adminPin, setAdminPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!exchangerName.trim()) {
      setError('Exchanger Name is required.');
      return;
    }
    if (!/^\+?\d{6,15}$/.test(forwardingPhone.trim())) {
      setError('Enter a valid Forwarding Phone (6–15 digits).');
      return;
    }

    if (adminPin && !/^\d{4,8}$/.test(adminPin.trim())) {
      setError('Admin PIN must be 4–8 numeric digits.');
      return;
    }
    if (confirmPin && !/^\d{4,8}$/.test(confirmPin.trim())) {
      setError('Confirmation PIN must be 4–8 numeric digits.');
      return;
    }

    setIsSaving(true);
    try {
      let adminPinEncrypted = config.adminPinEncrypted;
      let confirmPinEncrypted = config.confirmPinEncrypted;

      if (adminPin.trim()) {
        adminPinEncrypted = await encryptSecret(adminPin.trim());
      }
      if (confirmPin.trim()) {
        confirmPinEncrypted = await encryptSecret(confirmPin.trim());
      }

      const next: AppConfig = {
        ...config,
        setupComplete: true,
        exchangerName: exchangerName.trim(),
        forwardingPhone: forwardingPhone.trim().replace(/^\+/, ''),
        adminPinEncrypted,
        confirmPinEncrypted,
        hasAdminPin: Boolean(adminPinEncrypted),
        hasConfirmPin: Boolean(confirmPinEncrypted),
        updatedAt: new Date().toISOString(),
      };

      onSaveConfig(next);
      setAdminPin('');
      setConfirmPin('');
      setSavedNotice('Configuration saved and PINs encrypted with AES-GCM 256-bit local storage.');
    } catch {
      setError('Failed to encrypt credentials securely. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      {/* Exchanger Information */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5">
        <div className="pb-4 border-b border-slate-800/70">
          <h2 className="text-base font-semibold text-white">Exchanger Information</h2>
          <p className="text-xs text-slate-400 mt-1">
            USSD transfers always target your configured Forwarding Phone—never the customer phone inside the SMS.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Exchanger Name</label>
            <input
              type="text"
              value={exchangerName}
              onChange={(e) => setExchangerName(e.target.value)}
              placeholder="e.g. Xamse Cabdi Sarrif"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500/70"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-emerald-300 mb-1.5">Forwarding Phone (USSD Recipient)</label>
            <input
              type="tel"
              value={forwardingPhone}
              onChange={(e) => setForwardingPhone(e.target.value)}
              placeholder="659884400"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-emerald-500/35 text-sm text-emerald-200 font-mono focus:outline-none focus:border-emerald-400"
            />
            <p className="text-[11px] text-slate-500 mt-1">Number entered during 10500# Step 3</p>
          </div>
        </div>
      </div>

      {/* Security Information */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/70">
          <div>
            <h2 className="text-base font-semibold text-white">Security Credentials</h2>
            <p className="text-xs text-slate-400 mt-1">
              PINs are encrypted before saving, never printed in logs, and excluded from CSV exports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {showPins ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showPins ? 'Hide' : 'Show'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Admin PIN (eDahab USSD PIN)
            </label>
            <input
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="off"
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder={config.hasAdminPin ? '•••• (Stored encrypted — leave blank to keep)' : 'Enter 4–8 digits'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
            />
            <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
              <Lock className="h-3 w-3" />
              {config.hasAdminPin ? 'Encrypted AES-GCM blob saved' : 'Not configured yet'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Confirmation PIN (App Lock PIN)
            </label>
            <input
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="off"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder={config.hasConfirmPin ? '•••• (Stored encrypted — leave blank to keep)' : 'Enter 4–8 digits'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
            />
            <p className="text-[11px] text-slate-500 mt-1">Separate from eDahab account PIN</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {isSaving ? 'Encrypting & Saving...' : 'Save Configuration'}
        </button>

        <button
          type="button"
          onClick={onGoActivation}
          className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium transition-colors cursor-pointer"
        >
          Continue to Activation
        </button>
      </div>
    </form>
  );
}
