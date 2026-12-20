import { useState } from 'react';
import { CheckCircle2, Copy, Download, FileCode2, Play, XCircle } from 'lucide-react';
import { ANDROID_PROJECT_FILES, downloadAndroidProjectZip } from '../lib/androidProjectBundle';
import { runFullQaSuite } from '../lib/qaTests';
import { QaTestResult } from '../lib/types';

type Tab = 'tests' | 'source' | 'guide' | 'limitations';

export function AboutAndSourceScreen({ onOpenSplash }: { onOpenSplash: () => void }) {
  const [tab, setTab] = useState<Tab>('tests');
  const [qaResults, setQaResults] = useState<QaTestResult[] | null>(null);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState(ANDROID_PROJECT_FILES[4].path);
  const [copiedFile, setCopiedFile] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const selectedFile =
    ANDROID_PROJECT_FILES.find((f) => f.path === selectedFilePath) ?? ANDROID_PROJECT_FILES[0];

  const handleRunTests = async () => {
    setIsRunningTests(true);
    const results = await runFullQaSuite();
    setQaResults(results);
    setIsRunningTests(false);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      await downloadAndroidProjectZip();
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 2000);
    } catch {
      // ignore
    }
  };

  const passedCount = qaResults?.filter((r) => r.passed).length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header Overview */}
      <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">SARIF SAME — Version 1.0</h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed max-w-2xl">
            Offline eDahab Dollar exchange automation system. Primary Currency: USD · USSD Code: 10500#. Includes the full 17-test automated QA suite, exportable native Kotlin / Jetpack Compose / Room / Android Keystore source project, Somali installation guide, and carrier limitation report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSplash}
            className="px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
          >
            Preview Splash
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Packaging...' : 'Download Kotlin Project (.zip)'}
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-slate-800/80">
        {(
          [
            { id: 'tests', label: '17-Test QA Suite' },
            { id: 'source', label: 'Android Kotlin Source' },
            { id: 'guide', label: 'Somali Install Guide' },
            { id: 'limitations', label: 'Carrier Limitations' },
          ] as Array<{ id: Tab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: 17-Test QA Suite */}
      {tab === 'tests' && (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Automated Verification Report (17 Tests)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {qaResults
                  ? `${passedCount} of ${qaResults.length} assertions passed using mocked SMS and USSD data.`
                  : 'Run all unit & integration tests against the live parser, crypto, duplicate guard, and USSD engine.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunTests}
              disabled={isRunningTests}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              {isRunningTests ? 'Running...' : qaResults ? 'Re-run All 17 Tests' : 'Run All 17 Tests'}
            </button>
          </div>

          {!qaResults ? (
            <div className="py-14 text-center text-xs text-slate-500">
              No test run recorded yet. Click Run All 17 Tests to verify every requirement.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/50">
              {qaResults.map((t) => (
                <div key={t.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2.5">
                    {t.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-slate-100 font-medium">
                        {t.id}. {t.name}
                      </p>
                      <p className="text-slate-400 mt-0.5">{t.details}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono text-slate-500 pl-6 sm:pl-0">
                    <span>{t.category}</span>
                    <span className="tabular-nums">{t.durationMs}ms</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Android Studio Kotlin Source Explorer */}
      {tab === 'source' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <div className="rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 text-xs font-semibold text-white">
              Project Files ({ANDROID_PROJECT_FILES.length})
            </div>
            <div className="divide-y divide-slate-800/40 max-h-[520px] overflow-y-auto">
              {ANDROID_PROJECT_FILES.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFilePath(file.path)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    selectedFilePath === file.path
                      ? 'bg-emerald-500/10 text-emerald-300'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-mono truncate">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{file.path.split('/').pop()}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">{file.path}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 rounded-xl bg-[#0B1220] border border-slate-800/80 overflow-hidden flex flex-col">
            <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-xs text-white truncate">{selectedFile.path}</p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">{selectedFile.summary}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedFile ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-300 bg-[#060B14] overflow-auto max-h-[480px] leading-relaxed">
              <code>{selectedFile.content}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Tab 3: Somali Installation Guide */}
      {tab === 'guide' && (
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-5 text-sm text-slate-300 leading-relaxed max-w-3xl">
          <h3 className="text-base font-semibold text-white">Hagaha Rakibaadda iyo Dejinta (Af-Soomaali)</h3>

          <div className="space-y-2">
            <h4 className="font-semibold text-emerald-400">1. Rakibaadda APK-ga</h4>
            <p>1. Soo dejiso mashruuca <strong>SARIF_SAME_Android_Kotlin_v1.0.zip</strong> oo ku fur Android Studio.</p>
            <p>2. Dooro <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong> si aad u dhisto <code>app-debug.apk</code>.</p>
            <p>3. Ku wareeji faylka taleefankaaga Android (8.0 ama ka sareeya), daar <em>Install unknown apps</em>, kadibna rakib.</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-emerald-400">2. Dejinta Ugu Horreysa (Setup)</h4>
            <p>Geli <strong>Exchanger Name</strong> iyo <strong>Forwarding Phone</strong>. Had iyo jeer xusuusnow: lacagta USD waxaa loo diraa oo keliya <strong>Forwarding Phone</strong> — lama diro lambarka macmiilka ee SMS-ka ku qoran.</p>
            <p>Geli <strong>Admin PIN</strong> (PIN-ka eDahab) iyo <strong>Confirmation PIN</strong> (PIN-ka app-ka). Labadaba waxaa lagu qariyaa Android Keystore (AES-256-GCM).</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-emerald-400">3. Activation & Permissions</h4>
            <p>Nuqul ka qaado <strong>Device ID</strong> si laguugu soo saaro <strong>Active Key</strong> ku xidhan taleefankaaga. Kadibna oggolow <code>RECEIVE_SMS</code>, <code>CALL_PHONE</code>, <code>Accessibility Service</code>, iyo <strong>Battery Unrestricted</strong>.</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-emerald-400">4. Badbaadada Lacagta</h4>
            <p>Barnaamijku hal <strong>TIX</strong> laba jeer ma diro. Haddii jawaabta USSD noqoto <strong>Unknown</strong>, si otomaatig ah dib uguma noqdo ilaa aad ka hubiso hadhaagaaga eDahab. Wax xog ah dibadda looma diro (100% Offline).</p>
          </div>
        </div>
      )}

      {/* Tab 4: Carrier & Android Limitations */}
      {tab === 'limitations' && (
        <div className="p-6 rounded-xl bg-[#0B1220] border border-slate-800/80 space-y-4 text-sm text-slate-300 leading-relaxed max-w-3xl">
          <h3 className="text-base font-semibold text-white">Known Android & eDahab Carrier Limitations</h3>

          <div className="space-y-3 divide-y divide-slate-800/60">
            <div className="pt-2">
              <p className="font-semibold text-white">APK Compilation Environment</p>
              <p className="text-xs text-slate-400 mt-1">
                This web workspace cannot invoke Gradle or the Android SDK to emit a compiled binary <code>.apk</code>. All native Kotlin, Jetpack Compose, Room, Keystore, AccessibilityService, and Gradle files are generated and downloadable as a ready-to-build ZIP project.
              </p>
            </div>
            <div className="pt-3">
              <p className="font-semibold text-white">Multi-Step USSD Across OEMs</p>
              <p className="text-xs text-slate-400 mt-1">
                Android&apos;s public <code>TelephonyManager.sendUssdRequest()</code> supports single-shot requests only. Interactive menus (<code>10500#</code> → <code>1</code> → recipient → USD → PIN) require a user-enabled AccessibilityService whose dialog structure can differ across Samsung, Xiaomi, Tecno, and stock Android dialers. Manual fallback is always preserved.
              </p>
            </div>
            <div className="pt-3">
              <p className="font-semibold text-white">Google Play Restricted Permissions</p>
              <p className="text-xs text-slate-400 mt-1">
                <code>RECEIVE_SMS</code>, <code>READ_SMS</code>, <code>CALL_PHONE</code>, and Accessibility automation face strict Google Play policy review. Recommended distribution for authorized exchange operators is direct private signed APK sideloading or MDM.
              </p>
            </div>
            <div className="pt-3">
              <p className="font-semibold text-white">Dual-SIM & Background Restrictions</p>
              <p className="text-xs text-slate-400 mt-1">
                Some dual-SIM chipsets ignore programmatic SIM selection during USSD calls; set the eDahab SIM as the default calling SIM in Android Settings. Disable battery optimization so OEM managers do not terminate SMS receivers.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
