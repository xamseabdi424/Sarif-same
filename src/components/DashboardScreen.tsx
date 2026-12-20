import { ArrowUpRight, MessageSquareText, PhoneCall, Play, ShieldAlert, ShieldCheck, Square } from 'lucide-react';
import { ActivationState, AppConfig, CallerState, ScreenId, TransactionRecord } from '../lib/types';
import { StatusText } from './StatusText';

function formatUsd(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardScreen({
  transactions,
  config,
  activation,
  callerState,
  onStartCaller,
  onStopCaller,
  onSelectTransaction,
  onNavigate,
}: {
  transactions: TransactionRecord[];
  config: AppConfig;
  activation: ActivationState;
  callerState: CallerState;
  onStartCaller: () => void;
  onStopCaller: () => void;
  onSelectTransaction: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTxs = transactions.filter((t) => t.processedAt.slice(0, 10) === todayStr);

  const totalExchangedUsd = transactions.reduce((sum, t) => sum + t.exchangedUsd, 0);
  const successfulCount = transactions.filter((t) => t.status === 'SUCCESSFUL').length;
  const failedCount = transactions.filter((t) => t.status === 'FAILED').length;
  const pendingCount = transactions.filter(
    (t) =>
      t.status === 'SMS_DETECTED' ||
      t.status === 'VALIDATED' ||
      t.status === 'PROCESSING' ||
      t.status === 'AWAITING_USSD' ||
      t.status === 'AWAITING_CONFIRMATION',
  ).length;
  const unknownCount = transactions.filter((t) => t.status === 'UNKNOWN').length;

  const latestUsdBalanceTx = transactions.find((t) => t.balanceCurrency === 'USD' && t.usdBalance !== null);
  const latestTx = transactions[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Attention banner only when configuration or activation requires action */}
      {(!activation.isActivated || !config.hasAdminPin) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-xl bg-[#0B1220] border border-amber-500/30">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">Action required before live USSD transfers</p>
              <p className="text-xs text-slate-400 mt-1">
                {!config.hasAdminPin && 'Encrypted Admin PIN is not set yet. '}
                {!activation.isActivated && 'License activation key has not been verified for this device.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!config.hasAdminPin && (
              <button
                type="button"
                onClick={() => onNavigate('setup')}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Set Admin PIN
              </button>
            )}
            {!activation.isActivated && (
              <button
                type="button"
                onClick={() => onNavigate('activation')}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                Activate App
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Starting Caller Bar */}
      <div
        className={`p-5 rounded-xl bg-[#0B1220] border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          callerState.isRunning ? 'border-emerald-500/45' : 'border-slate-800/80'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
            <span className="font-semibold text-white">Starting Caller</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span
              className={`text-xs font-medium ${
                callerState.isRunning ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {callerState.isRunning ? `Running (${callerState.intervalSeconds}s)` : 'Stopped'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
            Dials: {callerState.sessionDialCount} (all-time {callerState.totalDialCount}) · Sent: {successfulCount} · Session USD: ${callerState.sessionSentUsd.toFixed(2)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartCaller}
            disabled={callerState.isRunning}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/25 disabled:text-emerald-200 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            Start Caller
          </button>
          <button
            type="button"
            onClick={onStopCaller}
            disabled={!callerState.isRunning}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-xs cursor-pointer whitespace-nowrap"
          >
            <Square className="h-3.5 w-3.5" />
            Stop Caller
          </button>
        </div>
      </div>

      {/* Primary KPI Grid — single flat elevation, hairline borders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs font-medium text-slate-400">Total Exchanged USD</p>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">{formatUsd(totalExchangedUsd)}</p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {todayTxs.length} today · {transactions.length} total records
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs font-medium text-slate-400">Successful Transfers</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400 font-mono tabular-nums">{successfulCount}</p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {failedCount} failed · {unknownCount} unknown
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs font-medium text-slate-400">Pending Transfers</p>
          <p className="mt-2 text-2xl font-bold text-amber-300 font-mono tabular-nums">{pendingCount}</p>
          <p className="mt-2 text-xs text-slate-500">
            {config.requireManualFinalConfirm ? 'Manual confirm enabled' : 'Auto confirm enabled'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80">
          <p className="text-xs font-medium text-slate-400">Latest USD Balance</p>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">
            {latestUsdBalanceTx?.usdBalance !== null && latestUsdBalanceTx?.usdBalance !== undefined
              ? formatUsd(latestUsdBalanceTx.usdBalance)
              : 'Unavailable'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {latestUsdBalanceTx ? `From ${latestUsdBalanceTx.tixPrefix} SMS` : 'SLSH balances excluded'}
          </p>
        </div>
      </div>

      {/* Main Split: Latest Transaction & Operational Configuration Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
              <h2 className="text-base font-semibold text-white">Latest Transaction</h2>
              {latestTx && <StatusText status={latestTx.status} className="text-xs" />}
            </div>

            {latestTx ? (
              <div className="mt-5 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-400">TIX Reference</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">{latestTx.tix}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(latestTx.processedAt)} · {latestTx.sender}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-400">Exchanged USD</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      {formatUsd(latestTx.exchangedUsd)}
                    </p>
                    {latestTx.equivalentShilling !== null && (
                      <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                        {latestTx.equivalentShilling.toLocaleString('en-US')} SLSH equivalent
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/60 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Customer (SMS)</p>
                    <p className="mt-1 text-slate-200 font-medium truncate">{latestTx.customerName}</p>
                    <p className="text-xs text-slate-400 font-mono tabular-nums">{latestTx.customerPhone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Transfer Recipient (USSD)</p>
                    <p className="mt-1 text-emerald-300 font-mono font-medium tabular-nums">
                      {latestTx.forwardingPhone}
                    </p>
                    <p className="text-xs text-slate-400">Configured Forwarding Phone</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Account Balance</p>
                    <p className="mt-1 text-slate-200 font-mono tabular-nums">
                      {latestTx.balanceCurrency === 'USD' && latestTx.usdBalance !== null
                        ? `${formatUsd(latestTx.usdBalance)} USD`
                        : latestTx.balanceCurrency === 'SLSH' && latestTx.balanceAmount !== null
                          ? `${latestTx.balanceAmount.toLocaleString('en-US')} SLSH`
                          : 'Unavailable'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {latestTx.balanceCurrency === 'SLSH'
                        ? 'Not treated as USD'
                        : latestTx.balanceCurrency === 'USD'
                          ? 'Verified USD balance'
                          : 'No USD balance in SMS'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center">
                <p className="text-sm text-slate-400">No exchange transactions recorded yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('sms')}
                  className="mt-4 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  Parse Test SMS
                </button>
              </div>
            )}
          </div>

          {latestTx && (
            <div className="mt-6 pt-4 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onSelectTransaction(latestTx.id)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
              >
                Inspect full audit record
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                View all transactions
              </button>
            </div>
          )}
        </div>

        {/* Operational Controls Summary */}
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white pb-4 border-b border-slate-800/80">
              Automation Profile
            </h2>

            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Activation</dt>
                <dd className={`font-medium inline-flex items-center gap-1.5 ${activation.isActivated ? 'text-emerald-400' : 'text-amber-400'}`}>
                  <ShieldCheck className="h-4 w-4" />
                  {activation.isActivated ? 'Activated' : 'Unactivated'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Exchanger</dt>
                <dd className="text-slate-200 font-medium truncate max-w-[160px]">{config.exchangerName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Forwarding Phone</dt>
                <dd className="text-emerald-300 font-mono tabular-nums">{config.forwardingPhone}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">USSD Code</dt>
                <dd className="text-slate-200 font-mono">{config.ussdCode}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">SMS Monitoring</dt>
                <dd className={config.smsMonitoringEnabled ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                  {config.smsMonitoringEnabled ? 'Enabled' : 'Paused'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">USSD Automation</dt>
                <dd className={config.ussdAutomationEnabled ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                  {config.ussdAutomationEnabled ? 'Enabled' : 'Manual only'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-400">Preferred SIM</dt>
                <dd className="text-slate-300 text-xs">{config.preferredSimSlot === 0 ? 'SIM 1' : 'SIM 2'}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/60 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('sms')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Test SMS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('automation')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              USSD Flow
            </button>
          </div>
        </div>
      </div>

      {/* Recent Ledger Table */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/80">
          <h2 className="text-base font-semibold text-white">Recent Exchange Activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            Open full history
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/70 text-xs text-slate-400 font-medium">
                <th className="py-3 px-6">TIX Reference</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Exchanged USD</th>
                <th className="py-3 px-4 text-right">Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Processed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
              {transactions.slice(0, 5).map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => onSelectTransaction(tx.id)}
                  className="hover:bg-slate-800/35 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-6 font-mono text-xs text-white whitespace-nowrap">{tx.tix}</td>
                  <td className="py-3.5 px-4">
                    <div className="text-slate-200 font-medium truncate max-w-[220px]">{tx.customerName}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">{tx.customerPhone}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                    {formatUsd(tx.exchangedUsd)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                    {tx.balanceCurrency === 'USD' && tx.usdBalance !== null
                      ? `${formatUsd(tx.usdBalance)} USD`
                      : tx.balanceCurrency === 'SLSH' && tx.balanceAmount !== null
                        ? `${tx.balanceAmount.toLocaleString('en-US')} SLSH`
                        : 'Unavailable'}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <StatusText status={tx.status} />
                  </td>
                  <td className="py-3.5 px-6 text-right text-xs text-slate-400 whitespace-nowrap tabular-nums">
                    {formatDateTime(tx.processedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
