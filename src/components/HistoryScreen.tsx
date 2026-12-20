import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { STATUS_LABELS, TransactionRecord, TransactionStatus } from '../lib/types';
import { exportTransactionsToCsv, triggerDownload } from '../lib/storage';
import { StatusText } from './StatusText';

const STATUS_OPTIONS: Array<'ALL' | TransactionStatus> = [
  'ALL',
  'SMS_DETECTED',
  'VALIDATED',
  'PROCESSING',
  'AWAITING_USSD',
  'AWAITING_CONFIRMATION',
  'SUCCESSFUL',
  'FAILED',
  'UNKNOWN',
];

export function HistoryScreen({
  transactions,
  onSelectTransaction,
}: {
  transactions: TransactionRecord[];
  onSelectTransaction: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TransactionStatus>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== 'ALL' && tx.status !== statusFilter) return false;
      if (dateFilter && tx.processedAt.slice(0, 10) !== dateFilter) return false;
      if (!q) return true;
      return (
        tx.tix.toLowerCase().includes(q) ||
        tx.customerName.toLowerCase().includes(q) ||
        tx.customerPhone.includes(q) ||
        tx.forwardingPhone.includes(q)
      );
    });
  }, [transactions, query, statusFilter, dateFilter]);

  const totalUsdFiltered = filtered.reduce((sum, tx) => sum + tx.exchangedUsd, 0);

  const handleExport = () => {
    const csv = exportTransactionsToCsv(filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`SARIF_SAME_transactions_${stamp}.csv`, csv, 'text/csv;charset=utf-8');
    setExportNotice(`Exported ${filtered.length} records to CSV (PINs and activation keys excluded).`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search TIX, customer name, or phone..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/70"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TransactionStatus)}
              aria-label="Filter by status"
              className="px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/70"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'ALL' ? 'All statuses' : STATUS_LABELS[opt]}
                </option>
              ))}
            </select>

            {(query || dateFilter || statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setDateFilter('');
                  setStatusFilter('ALL');
                }}
                className="px-3 py-2.5 rounded-lg text-xs text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear filters
              </button>
            )}

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-2 border-t border-slate-800/60">
          <div className="tabular-nums">
            Showing {filtered.length} of {transactions.length} records · Total USD:{' '}
            <span className="font-mono text-emerald-400 font-semibold">
              ${totalUsdFiltered.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          {exportNotice && <span className="text-emerald-400">{exportNotice}</span>}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/70 text-xs text-slate-400 font-medium">
                <th className="py-3 px-5">TIX Reference</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Customer (SMS)</th>
                <th className="py-3 px-4">Forwarding Phone</th>
                <th className="py-3 px-4 text-right">Exchanged USD</th>
                <th className="py-3 px-4 text-right">SLSH Equiv.</th>
                <th className="py-3 px-4 text-right">USD Balance</th>
                <th className="py-3 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onSelectTransaction(tx.id)}
                    className="hover:bg-slate-800/35 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="font-mono text-xs text-white">{tx.tix}</div>
                      {tx.duplicateFlag && (
                        <div className="text-[11px] text-rose-400 mt-0.5">Duplicate blocked</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(tx.processedAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-200 font-medium truncate max-w-[200px]">{tx.customerName}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">{tx.customerPhone}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-emerald-300 tabular-nums whitespace-nowrap">
                      {tx.forwardingPhone}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                      ${tx.exchangedUsd.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {tx.equivalentShilling !== null
                        ? tx.equivalentShilling.toLocaleString('en-US')
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                      {tx.balanceCurrency === 'USD' && tx.usdBalance !== null
                        ? `$${tx.usdBalance.toFixed(2)}`
                        : 'Unavailable'}
                    </td>
                    <td className="py-3.5 px-5 text-xs">
                      <StatusText status={tx.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
