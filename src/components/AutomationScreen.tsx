import { useState } from 'react';
import { Copy, PhoneCall, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AppConfig, TransactionRecord, UssdSimulationOutcome } from '../lib/types';
import { runUssdWorkflow } from '../lib/ussdEngine';
import { StatusText } from './StatusText';

const SCENARIOS: Array<{ id: UssdSimulationOutcome['scenario']; label: string }> = [
  { id: 'SUCCESS', label: 'Verified Success' },
  { id: 'FAILED_INSUFFICIENT', label: 'Insufficient Balance' },
  { id: 'FAILED_WRONG_PIN', label: 'Invalid PIN' },
  { id: 'PENDING_NETWORK', label: 'Pending / Manual Confirm' },
  { id: 'UNKNOWN_TIMEOUT', label: 'Unknown Timeout' },
  { id: 'TAMPERED_PROMPT', label: 'Tampered Prompt Guard' },
];

export function AutomationScreen({
  config,
  transactions,
  activeTxId,
  onUpdateConfig,
  onSaveSimulationResult,
}: {
  config: AppConfig;
  transactions: TransactionRecord[];
  activeTxId: string | null;
  onUpdateConfig: (patch: Partial<AppConfig>) => void;
  onSaveSimulationResult: (txId: string, outcome: UssdSimulationOutcome) => void;
}) {
  const [selectedTxId, setSelectedTxId] = useState<string>(activeTxId ?? transactions[0]?.id ?? '');
  const [scenario, setScenario] = useState<UssdSimulationOutcome['scenario']>('SUCCESS');
  const [result, setResult] = useState<UssdSimulationOutcome | null>(null);
  const [testCustomerOverride, setTestCustomerOverride] = useState(false);
  const [dialCode, setDialCode] = useState(config.ussdCode);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const selectedTx = transactions.find((t) => t.id === selectedTxId) ?? transactions[0] ?? null;

  const handleCopyValue = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const cleanDialCode = dialCode.trim() || config.ussdCode;
  const realDialHref = `tel:${encodeURIComponent(cleanDialCode)}`;

  const handleRunSimulation = () => {
    if (!selectedTx) return;
    const outcome = runUssdWorkflow({
      ussdCode: config.ussdCode,
      forwardingPhone: config.forwardingPhone,
      exchangedUsd: selectedTx.exchangedUsd,
      customerPhone: selectedTx.customerPhone,
      usdBalance: selectedTx.usdBalance,
      hasAdminPin: config.hasAdminPin,
      requireManualFinalConfirm: config.requireManualFinalConfirm,
      scenario,
      overrideRecipient: testCustomerOverride ? selectedTx.customerPhone : undefined,
    });
    setResult(outcome);
    if (!testCustomerOverride && !outcome.blockedBySafety) {
      onSaveSimulationResult(selectedTx.id, outcome);
    }
  };

  return (
    <div className="space-y-6">
      {/* Automation Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">USSD Automation</p>
            <p className="text-xs text-slate-400 mt-1">Initiate {config.ussdCode} on valid SMS</p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateConfig({ ussdAutomationEnabled: !config.ussdAutomationEnabled })}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              config.ussdAutomationEnabled
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {config.ussdAutomationEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">Manual Final Confirmation</p>
            <p className="text-xs text-slate-400 mt-1">Require approval before sending</p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateConfig({ requireManualFinalConfirm: !config.requireManualFinalConfirm })}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              config.requireManualFinalConfirm
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {config.requireManualFinalConfirm ? 'Required' : 'Auto'}
          </button>
        </div>

        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <label className="block text-xs text-slate-400 mb-1.5">Preferred SIM / Subscription</label>
          <select
            value={config.preferredSimSlot}
            onChange={(e) => onUpdateConfig({ preferredSimSlot: Number(e.target.value) as 0 | 1 })}
            className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/70"
          >
            <option value={0}>{config.simLabels[0]}</option>
            <option value={1}>{config.simLabels[1]}</option>
          </select>
        </div>
      </div>

      {/* Real Phone Dialer Launch Card */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-emerald-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-semibold">
            <PhoneCall className="h-4 w-4" />
            Real Phone Dialer ({cleanDialCode})
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Taabo badhanka <strong>Open Real Dialer</strong> si uu u furo garaacaha dhabta ah ee mobile-kaaga adigoo ku wata koodhka <span className="font-mono text-white">{cleanDialCode}</span>. Nuqul ka qaado lambarka Forwarding iyo lacagta USD oo si degdeg ah u dhammaystir.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <button
              type="button"
              onClick={() => handleCopyValue(config.forwardingPhone, 'fwd')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#060B14] border border-slate-800 hover:border-slate-600 font-mono text-slate-200 cursor-pointer"
            >
              <Copy className="h-3 w-3 text-emerald-400" />
              {copiedField === 'fwd' ? 'Copied Forwarding' : `Fwd: ${config.forwardingPhone}`}
            </button>
            {selectedTx && (
              <button
                type="button"
                onClick={() => handleCopyValue(selectedTx.exchangedUsd.toFixed(2), 'usd')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#060B14] border border-slate-800 hover:border-slate-600 font-mono text-emerald-300 cursor-pointer tabular-nums"
              >
                <Copy className="h-3 w-3 text-emerald-400" />
                {copiedField === 'usd'
                  ? 'Copied Amount'
                  : `Amount: $${selectedTx.exchangedUsd.toFixed(2)} USD`}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <input
            type="text"
            value={dialCode}
            onChange={(e) => setDialCode(e.target.value)}
            aria-label="USSD code to dial"
            className="w-full sm:w-36 px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
          />
          <a
            href={realDialHref}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
          >
            <PhoneCall className="h-4 w-4" />
            Open Real Dialer
          </a>
        </div>
      </div>

      {/* Interactive USSD Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-white">10500# USSD Workflow Testbed</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Mocked simulator for safe QA. Never sends real money. Verifies recipient locking, USD extraction, Admin PIN masking, prompt verification, and unknown-outcome retry blocking.
            </p>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Target Transaction</label>
            <select
              value={selectedTx?.id ?? ''}
              onChange={(e) => setSelectedTxId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-500/70"
            >
              {transactions.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.tix} · ${tx.exchangedUsd.toFixed(2)} USD
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-2">Simulated Network Scenario</label>
            <div className="grid grid-cols-1 gap-1.5">
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScenario(s.id)}
                  className={`text-left px-3.5 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    scenario === s.id
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#060B14] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={testCustomerOverride}
              onChange={(e) => setTestCustomerOverride(e.target.checked)}
              className="mt-0.5 accent-emerald-500"
            />
            <span>Test safety block: attempt sending to customer SMS phone instead of Forwarding Phone</span>
          </label>

          {!config.hasAdminPin && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/5 border border-amber-500/30 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
              <span>Configure your encrypted Admin PIN in Setup before running the workflow.</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleRunSimulation}
            disabled={!selectedTx}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4" />
            Run Mocked 10500# Workflow
          </button>
        </div>

        {/* Live Trace Result */}
        <div className="lg:col-span-3 p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/70">
            <div>
              <h3 className="text-sm font-semibold text-white">7-Step Execution Trace</h3>
              {selectedTx && (
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  Recipient: {config.forwardingPhone} · Amount: ${selectedTx.exchangedUsd.toFixed(2)} USD
                </p>
              )}
            </div>
            {result && <StatusText status={result.status} className="text-xs" />}
          </div>

          {!result ? (
            <div className="flex-1 flex items-center justify-center py-16 text-center">
              <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                Select a transaction and scenario, then click Run Mocked 10500# Workflow to inspect every USSD menu interaction and safety guard.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {result.blockedBySafety && (
                <div className="flex items-start gap-2.5 p-4 rounded-lg bg-rose-500/5 border border-rose-500/30 text-xs text-rose-200">
                  <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-rose-300">Safety guard halted workflow</p>
                    <p className="mt-1">{result.safetyReason}</p>
                  </div>
                </div>
              )}

              {!result.blockedBySafety && result.status === 'SUCCESSFUL' && (
                <div className="flex items-start gap-2.5 p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/30 text-xs text-emerald-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p>{result.finalResponse}</p>
                </div>
              )}

              <ol className="divide-y divide-slate-800/60">
                {result.trace.map((step, idx) => (
                  <li key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-xs text-slate-500">0{step.stepNumber}</span>
                        <span className="font-medium text-white">{step.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{step.prompt}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                      {step.sent && <span className="text-emerald-300">{step.sent}</span>}
                      <span
                        className={
                          step.outcome === 'OK'
                            ? 'text-emerald-400'
                            : step.outcome === 'FAILED'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }
                      >
                        {step.outcome}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
