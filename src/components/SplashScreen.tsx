import { ArrowRight, ShieldCheck } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export function SplashScreen({
  onEnter,
  onOpenSetup,
  isActivated,
  setupComplete,
}: {
  onEnter: () => void;
  onOpenSetup: () => void;
  isActivated: boolean;
  setupComplete: boolean;
}) {
  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto mb-8 h-16 w-16 rounded-2xl bg-[#0B1220] border border-emerald-500/30 flex items-center justify-center">
          <svg
            viewBox="0 0 36 36"
            className="h-9 w-9 text-emerald-400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M7 13H27M27 13L22 8M27 13L22 18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M29 23H9M9 23L14 18M9 23L14 28"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.7"
            />
          </svg>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
          SARIF SAME
        </h1>

        <p className="mt-4 text-base text-slate-400 leading-relaxed max-w-md mx-auto">
          Offline eDahab Dollar exchange automation for SMS recognition, encrypted PIN management, and verified 10500# USSD processing.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-slate-400">
          <span>Version 1.0</span>
          <span aria-hidden="true">·</span>
          <span>Offline Mode</span>
          <span aria-hidden="true">·</span>
          <span>Primary Currency: USD</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-300">10500#</span>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={setupComplete ? onEnter : onOpenSetup}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            {setupComplete ? 'Open Dashboard' : 'Start Initial Setup'}
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0B1220] border border-slate-800 text-slate-200 font-medium text-sm hover:border-slate-700 hover:bg-[#111A2C] transition-colors cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            {isActivated ? 'Review Configuration' : 'Configure & Activate'}
          </button>
        </div>

        <div className="mt-4 flex justify-center">
          <PWAInstallButton variant="default" />
        </div>

        <p className="mt-10 text-xs text-slate-500">
          No external servers · Local encrypted storage · {isActivated ? 'License activated' : 'Activation pending'}
        </p>
      </div>
    </div>
  );
}
