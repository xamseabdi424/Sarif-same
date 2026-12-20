import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  MessageSquare,
  PhoneCall,
  Play,
  Trash2,
} from 'lucide-react';
import { parseEdahabSms, SAMPLE_SMS_PRESETS } from '../lib/smsParser';
import { AppConfig, ParseFailureLog, TransactionRecord } from '../lib/types';

export function SmsMonitorScreen({
  config,
  transactions,
  failures,
  onToggleMonitoring,
  onToggleStrictSender,
  onProcessSms,
  onProcessBatchSms,
  onClearFailures,
}: {
  config: AppConfig;
  transactions: TransactionRecord[];
  failures: ParseFailureLog[];
  onToggleMonitoring: () => void;
  onToggleStrictSender: () => void;
  onProcessSms: (sender: string, text: string, launchUssd: boolean) => void;
  onProcessBatchSms?: (
    sender: string,
    messages: string[],
  ) => { queued: number; rejected: number };
  onClearFailures: () => void;
}) {
  const [sender, setSender] = useState('eDahab');
  const [rawSms, setRawSms] = useState(SAMPLE_SMS_PRESETS[0].text);
  const [lastActionMsg, setLastActionMsg] = useState<string | null>(null);

  const existingTixSet = useMemo(() => new Set(transactions.map((t) => t.tix)), [transactions]);

  const livePreview = useMemo(
    () =>
      parseEdahabSms(rawSms, sender, {
        strictSender: config.strictSenderFilter,
        allowedSenders: config.allowedSenders,
        existingTixSet,
      }),
    [rawSms, sender, config.strictSenderFilter, config.allowedSenders, existingTixSet],
  );

  const handleIngest = (launchUssd: boolean) => {
    onProcessSms(sender, rawSms, launchUssd);
    if (livePreview.valid && livePreview.tix) {
      setLastActionMsg(
        launchUssd
          ? `Saved ${livePreview.tix} and prepared 10500# USSD workflow.`
          : `Saved ${livePreview.tix} to offline transaction ledger.`,
      );
    } else {
      setLastActionMsg(`Rejected and logged parse failure (${livePreview.errorCode}).`);
    }
    setTimeout(() => setLastActionMsg(null), 4500);
  };

  const handleReadClipboard = async () => {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        setLastActionMsg('Browser-ku ma oggola clipboard auto-read — fadlan SMS-ka si toos ah ugu dheji (Paste) sanduuqa hoose.');
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setLastActionMsg('Clipboard-ku waa madhan yahay. Marka hore copy ku samee SMS-ka eDahab.');
        return;
      }
      setSender('eDahab');
      setRawSms(text);
      setLastActionMsg('SMS-kii dhabta ahaa waa laga soo akhriyay clipboard-ka oo waa la baadhay.');
      setTimeout(() => setLastActionMsg(null), 4500);
    } catch {
      setLastActionMsg('Ogolaanshaha clipboard-ka waa la diiday — fadlan si toos ah ugu dheji (Ctrl+V / Paste) SMS Message Body.');
    }
  };

  const handleBatchQueue = () => {
    if (!onProcessBatchSms) return;
    const chunks = rawSms
      .split(/(?=Tix\s*:)|\n\s*\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10);
    if (chunks.length === 0) {
      setLastActionMsg('Geli ugu yaraan hal SMS si loogu daro FIFO Queue-ga.');
      return;
    }
    const { queued, rejected } = onProcessBatchSms(sender, chunks);
    setLastActionMsg(
      `Batch FIFO: ${queued} SMS sax ah waa la safay (queued), ${rejected} waa la diiday (duplicate ama khalad).`,
    );
    setTimeout(() => setLastActionMsg(null), 5500);
  };

  const dialHref = `tel:${encodeURIComponent(config.ussdCode)}`;

  return (
    <div className="space-y-6">
      {/* Monitoring Controls Bar */}
      <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Real-Time SMS Recognition Engine</h2>
          <p className="text-xs text-slate-400 mt-1">
            Allowed senders: {config.allowedSenders.join(', ')} · Duplicate TIX guard active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleStrictSender}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              config.strictSenderFilter
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                : 'bg-[#060B14] border-slate-800 text-slate-400'
            }`}
          >
            Sender filter: {config.strictSenderFilter ? 'Strict' : 'Relaxed'}
          </button>

          <button
            type="button"
            onClick={onToggleMonitoring}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              config.smsMonitoringEnabled
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {config.smsMonitoringEnabled ? 'SMS Monitoring Active' : 'SMS Monitoring Paused'}
          </button>
        </div>
      </div>

      {/* Live Parser Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-semibold text-white">Test Incoming SMS</h3>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleReadClipboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/12 border border-emerald-500/40 hover:bg-emerald-500/20 text-[11px] font-medium text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Read Real SMS (Clipboard)
            </button>
            <a
              href="sms:"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#060B14] border border-slate-700 hover:border-slate-500 text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
              Open SMS App
            </a>
            {SAMPLE_SMS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setSender(preset.sender);
                  setRawSms(preset.text);
                }}
                className="px-2.5 py-1.5 rounded-md bg-[#060B14] border border-slate-800 hover:border-slate-600 text-[11px] text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">SMS Sender ID</label>
            <input
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/70"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">SMS Message Body</label>
            <textarea
              rows={5}
              value={rawSms}
              onChange={(e) => setRawSms(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-slate-100 font-mono leading-relaxed focus:outline-none focus:border-emerald-500/70"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleIngest(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              Save & Launch USSD Flow
            </button>
            <button
              type="button"
              onClick={() => handleIngest(false)}
              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Process & Save Only
            </button>
            {onProcessBatchSms && (
              <button
                type="button"
                onClick={handleBatchQueue}
                className="px-4 py-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Batch Queue (Multiple SMS)
              </button>
            )}
            <a
              href={dialHref}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#060B14] hover:bg-slate-900 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Dial {config.ussdCode}
            </a>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Xusuus: Browser-ka (Web/PWA) ma akhrin karo SMS-ka cusub ee background-ka si toos ah sababo amni dartood. Ku copy-garee SMS-ka dhabta ah eDahab kadibna taabo <strong>Read Real SMS (Clipboard)</strong>, ama soo deg faylka Android Kotlin (.zip) ee qaybta Admin si aad u hesho akhrinta SMS-ka oo toos ah.
          </p>

          {lastActionMsg && <p className="text-xs text-emerald-400 pt-1">{lastActionMsg}</p>}
        </div>

        {/* Live Extracted Preview */}
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
            <h3 className="text-sm font-semibold text-white">Live Parse Output</h3>
            {livePreview.valid ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Valid Exchange SMS
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                <AlertTriangle className="h-4 w-4" />
                Rejected · {livePreview.errorCode}
              </span>
            )}
          </div>

          {livePreview.valid ? (
            <dl className="divide-y divide-slate-800/60 text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">TIX Reference</dt>
                <dd className="font-mono text-white font-semibold">{livePreview.tix}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">TIX Prefix</dt>
                <dd className="font-mono text-slate-300">{livePreview.tixPrefix}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Exchanged USD (USSD Amount)</dt>
                <dd className="font-mono text-emerald-400 font-bold tabular-nums">
                  ${livePreview.exchangedUsd?.toFixed(2)} USD
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Equivalent Shilling</dt>
                <dd className="font-mono text-slate-300 tabular-nums">
                  {livePreview.equivalentShilling !== null && livePreview.equivalentShilling !== undefined
                    ? `${livePreview.equivalentShilling.toLocaleString('en-US')} SLSH`
                    : 'Not present'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Customer Name</dt>
                <dd className="text-slate-200 text-right">{livePreview.customerName}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Customer Phone (NOT sent to)</dt>
                <dd className="font-mono text-slate-300 tabular-nums">{livePreview.customerPhone}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Target Forwarding Phone</dt>
                <dd className="font-mono text-emerald-300 tabular-nums">{config.forwardingPhone}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-400">Remaining Balance</dt>
                <dd className="font-mono text-slate-200 tabular-nums">
                  {livePreview.balanceCurrency === 'USD' && livePreview.usdBalance != null
                    ? `$${livePreview.usdBalance.toFixed(2)} USD`
                    : livePreview.balanceCurrency === 'SLSH' && livePreview.balanceAmount != null
                      ? `${livePreview.balanceAmount.toLocaleString('en-US')} SLSH (excluded from USD)`
                      : 'Unavailable'}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="py-6 space-y-2">
              <p className="text-sm text-rose-300">{livePreview.errorMessage}</p>
              <p className="text-xs text-slate-500">
                USSD transfers are strictly blocked for invalid, personal, or duplicate SMS messages.
              </p>
            </div>
          )}

          {livePreview.warnings.length > 0 && (
            <div className="pt-3 border-t border-slate-800/60 space-y-1.5">
              {livePreview.warnings.map((w, i) => (
                <p key={i} className="text-xs text-amber-300">
                  Note: {w}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Parse Failure Audit Log */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/80">
          <h3 className="text-sm font-semibold text-white">Rejected SMS / Parse Failure Log ({failures.length})</h3>
          {failures.length > 0 && (
            <button
              type="button"
              onClick={onClearFailures}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear log
            </button>
          )}
        </div>
        {failures.length === 0 ? (
          <p className="px-6 py-8 text-xs text-slate-500 text-center">No rejected SMS messages logged.</p>
        ) : (
          <div className="divide-y divide-slate-800/50">
            {failures.map((log) => (
              <div key={log.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-slate-300">
                    <span className="font-mono text-rose-400">{log.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{log.sender}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500 tabular-nums">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-slate-400 truncate">{log.snippet}</p>
                </div>
                <span className="text-slate-400 sm:text-right shrink-0">{log.reason}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
