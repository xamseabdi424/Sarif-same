import { STATUS_LABELS, TransactionStatus } from '../lib/types';

/**
 * Unboxed semantic status label following the Zero-Pill design discipline:
 * never wraps static status metadata in colored capsule boxes, and never
 * signals state with hue alone (always renders explicit label text).
 */
export function StatusText({ status, className = '' }: { status: TransactionStatus; className?: string }) {
  const colorMap: Record<TransactionStatus, string> = {
    SUCCESSFUL: 'text-emerald-400',
    FAILED: 'text-rose-400',
    UNKNOWN: 'text-amber-400',
    AWAITING_CONFIRMATION: 'text-amber-300',
    AWAITING_USSD: 'text-sky-400',
    PROCESSING: 'text-sky-300',
    VALIDATED: 'text-emerald-300',
    SMS_DETECTED: 'text-slate-300',
  };

  return (
    <span className={`font-medium whitespace-nowrap ${colorMap[status]} ${className}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
