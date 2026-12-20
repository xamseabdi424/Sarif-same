import { ArrowLeft, CheckCircle2, RotateCcw, ShieldAlert } from 'lucide-react';
import { TransactionRecord } from '../lib/types';
import { canSafelyRetry } from '../lib/ussdEngine';
import { StatusText } from './StatusText';

export function TransactionDetailsScreen({
  transaction,
  onBack,
  onApproveManualConfirm,
  onSafeRetry,
}: {
  transaction: TransactionRecord | null;
  onBack: () => void;
  onApproveManualConfirm: (id: string) => void;
  onSafeRetry: (id: string) => void;
}) {
  if (!transaction) {
    return (
      <div className="p-8 rounded-xl bg-[#0B1220] border border-slate-800/80 text-center">
        <p className="text-sm text-slate-400">Select a transaction from the ledger to inspect its audit trail.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to History
        </button>
      </div>
    );
  }

  const retryGuard = canSafelyRetry(transaction);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Transaction History
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {transaction.status === 'AWAITING_CONFIRMATION' && (
            <button
              type="button"
              onClick={() => onApproveManualConfirm(transaction.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              Authorize Final Confirmation
            </button>
          )}
          <button
            type="button"
            disabled={!retryGuard.allowed}
            onClick={() => onSafeRetry(transaction.id)}
            title={retryGuard.reason}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              retryGuard.allowed
                ? 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer'
                : 'bg-slate-900 text-slate-500 border border-slate-800 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Manual Retry
          </button>
        </div>
      </div>

      {/* Header Summary Card */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800/70">
          <div>
            <p className="text-xs text-slate-400">Transaction Reference (Prefix {transaction.tixPrefix})</p>
            <h2 className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">{transaction.tix}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
              <span>Sender: {transaction.sender}</span>
              <span aria-hidden="true">·</span>
              <span>Processed {new Date(transaction.processedAt).toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>Retries: {transaction.retryCount}</span>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-slate-400">Current Status</p>
            <StatusText status={transaction.status} className="text-base mt-1 inline-block" />
          </div>
        </div>

        {/* Strict 4-Value Currency Separation Grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-[#060B14] border border-emerald-500/25">
            <p className="text-xs text-slate-400">A. Exchanged USD (Sent)</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              ${transaction.exchangedUsd.toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Used for USSD transfer</p>
          </div>
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80">
            <p className="text-xs text-slate-400">B. Equivalent Shilling</p>
            <p className="mt-1.5 font-mono text-xl font-semibold text-slate-200 tabular-nums">
              {transaction.equivalentShilling !== null
                ? transaction.equivalentShilling.toLocaleString('en-US')
                : 'Unavailable'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Never sent via USSD</p>
          </div>
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80">
            <p className="text-xs text-slate-400">C. Balance in USD</p>
            <p className="mt-1.5 font-mono text-xl font-semibold text-slate-200 tabular-nums">
              {transaction.balanceCurrency === 'USD' && transaction.usdBalance !== null
                ? `$${transaction.usdBalance.toFixed(2)}`
                : 'Unavailable'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {transaction.balanceCurrency === 'USD' ? 'Verified USD balance' : 'Not present in USD'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80">
            <p className="text-xs text-slate-400">D. Balance in Shilling</p>
            <p className="mt-1.5 font-mono text-xl font-semibold text-slate-200 tabular-nums">
              {transaction.balanceCurrency === 'SLSH' && transaction.balanceAmount !== null
                ? transaction.balanceAmount.toLocaleString('en-US')
                : '—'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Kept isolated from USD</p>
          </div>
        </div>

        {/* Unknown/Retry Guard Notice */}
        {transaction.status === 'UNKNOWN' && (
          <div className="mt-5 flex items-start gap-3 p-4 rounded-lg bg-amber-500/5 border border-amber-500/30">
            <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-200 leading-relaxed">{retryGuard.reason}</p>
          </div>
        )}
      </div>

      {/* Recipient & Raw SMS Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-semibold text-white">Parties & Routing</h3>
          <dl className="divide-y divide-slate-800/60 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-400">Customer Name (SMS)</dt>
              <dd className="text-slate-100 font-medium text-right">{transaction.customerName}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-400">Customer Phone (SMS)</dt>
              <dd className="font-mono text-slate-300 tabular-nums">{transaction.customerPhone}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-400">Forwarding Phone (USSD)</dt>
              <dd className="font-mono text-emerald-400 font-semibold tabular-nums">{transaction.forwardingPhone}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-400">USSD Code</dt>
              <dd className="font-mono text-slate-200">{transaction.ussdCode}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-400">Admin PIN</dt>
              <dd className="font-mono text-slate-500">•••• (Encrypted, never logged)</dd>
            </div>
          </dl>
        </div>

        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
          <h3 className="text-sm font-semibold text-white">Original SMS Audit Record</h3>
          <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800/80 font-mono text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
            {transaction.rawSms}
          </div>
          {transaction.ussdResponse && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1.5">Final USSD Network Response</p>
              <p className="text-sm text-slate-200">{transaction.ussdResponse}</p>
            </div>
          )}
          {transaction.failureReason && (
            <div>
              <p className="text-xs font-medium text-rose-400 mb-1">Failure Reason</p>
              <p className="text-xs text-rose-300">{transaction.failureReason}</p>
            </div>
          )}
        </div>
      </div>

      {/* USSD Step Trace */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80">
        <h3 className="text-sm font-semibold text-white mb-4">USSD Execution Trace</h3>
        {transaction.trace.length === 0 ? (
          <p className="text-xs text-slate-500">No USSD trace entries recorded for this transaction.</p>
        ) : (
          <ol className="divide-y divide-slate-800/60">
            {transaction.trace.map((step, i) => (
              <li key={`${step.stepNumber}-${i}`} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 text-sm">
                    <span className="font-mono text-xs text-slate-500">Step {step.stepNumber}</span>
                    <span className="font-medium text-slate-200">{step.label}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">{step.prompt}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs font-mono">
                  {step.sent && <span className="text-emerald-400">Sent: {step.sent}</span>}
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
        )}
      </div>
    </div>
  );
}
