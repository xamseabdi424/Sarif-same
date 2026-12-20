import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  variant = 'compact',
}: {
  variant?: 'compact' | 'default';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass =
    variant === 'default'
      ? 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0B1220] border border-emerald-500/40 text-emerald-300 font-medium text-sm hover:bg-emerald-500/10 transition-colors cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 hover:border-emerald-500/50 text-slate-200 hover:text-emerald-300 font-medium text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Download className="h-3.5 w-3.5" />
          Install App
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0B1220] border border-slate-800 p-6 text-left">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-white">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close install guide"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-300 leading-relaxed">
                1. Taabo badhanka <strong className="text-white inline-flex items-center gap-1"><Share className="h-3 w-3" /> Share</strong> ee Safari.<br />
                2. Hoos u soco oo dooro <strong className="text-white">Add to Home Screen</strong>.<br />
                3. Taabo <strong className="text-white">Add</strong> si SARIF SAME uu ugu furo sida app caadi ah.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
