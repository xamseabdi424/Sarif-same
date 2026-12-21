/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  PhoneCall,
  Settings,
  Shield,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import {
  ActivationState,
  AppConfig,
  CallerState,
  IssuedKeyRecord,
  ParseFailureLog,
  ScreenId,
  TransactionRecord,
  UssdSimulationOutcome,
} from './lib/types';
import {
  loadActivation,
  loadCallerState,
  loadConfig,
  loadFailures,
  loadIssuedKeys,
  loadTransactions,
  saveActivation,
  saveCallerState,
  saveConfig,
  saveFailures,
  saveIssuedKeys,
  saveTransactions,
} from './lib/storage';
import { parseEdahabSms } from './lib/smsParser';
import { runUssdWorkflow } from './lib/ussdEngine';
import { SplashScreen } from './components/SplashScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { TransactionDetailsScreen } from './components/TransactionDetailsScreen';
import { SmsMonitorScreen } from './components/SmsMonitorScreen';
import { AutomationScreen } from './components/AutomationScreen';
import { SetupScreen } from './components/SetupScreen';
import { ActivationScreen } from './components/ActivationScreen';
import { SecurityScreen } from './components/SecurityScreen';
import { AboutAndSourceScreen } from './components/AboutAndSourceScreen';
import { OnboardingGate } from './components/OnboardingGate';
import { AdminPanelScreen } from './components/AdminPanelScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { UserSinglePage } from './components/UserSinglePage';
import {
  flushPendingNativeSms,
  isNativeAndroidApk,
  nativeDialUssd,
  subscribeNativeSms,
} from './lib/androidBridge';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'history', label: 'Transactions', icon: History },
  { id: 'sms', label: 'SMS Monitor', icon: MessageSquareText },
  { id: 'automation', label: 'USSD Automation', icon: PhoneCall },
  { id: 'setup', label: 'Setup', icon: Settings },
  { id: 'activation', label: 'Activation', icon: KeyRound },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'about', label: 'Android & Tests', icon: FileCode2 },
];

const SCREEN_TITLES: Record<ScreenId, string> = {
  splash: 'SARIF SAME',
  admin: 'Admin',
  dashboard: 'Dashboard',
  history: 'Transaction History',
  details: 'Transaction Details',
  sms: 'SMS Monitoring',
  automation: 'USSD Automation (10500#)',
  setup: 'Exchanger Setup',
  activation: 'Activation',
  security: 'Security & Permissions',
  about: 'About, Tests & Android Source',
};

export default function App() {
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [activation, setActivation] = useState<ActivationState>(() => loadActivation());
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    loadTransactions(loadConfig().forwardingPhone),
  );
  const [failures, setFailures] = useState<ParseFailureLog[]>(() => loadFailures());
  const [issuedKeys, setIssuedKeys] = useState<IssuedKeyRecord[]>(() => loadIssuedKeys());
  const [callerState, setCallerState] = useState<CallerState>(() => loadCallerState());

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('dashboard');
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const transactionsRef = useRef(transactions);
  transactionsRef.current = transactions;
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    saveActivation(activation);
  }, [activation]);

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveIssuedKeys(issuedKeys);
  }, [issuedKeys]);

  useEffect(() => {
    saveFailures(failures);
  }, [failures]);

  useEffect(() => {
    saveCallerState(callerState);
  }, [callerState]);

  const isTickBusyRef = useRef(false);

  // Automatic Starting Caller loop — strict FIFO + single-flight lock + never retries UNKNOWN
  useEffect(() => {
    if (!callerState.isRunning) return;

    const tick = () => {
      if (isTickBusyRef.current) return;
      isTickBusyRef.current = true;

      try {
        const currentTxs = transactionsRef.current;
        const currentConfig = configRef.current;

        // Sort oldest-first (FIFO) so bursts of SMS are paid fairly in arrival order
        const pendingQueue = currentTxs
          .filter(
            (tx) =>
              tx.status === 'SMS_DETECTED' ||
              tx.status === 'VALIDATED' ||
              tx.status === 'AWAITING_USSD' ||
              (!currentConfig.requireManualFinalConfirm &&
                tx.status === 'AWAITING_CONFIRMATION'),
          )
          .sort(
            (a, b) =>
              new Date(a.processedAt).getTime() - new Date(b.processedAt).getTime(),
          );

        const nextTx = pendingQueue[0];

        if (!nextTx) {
          setCallerState((prev) =>
            prev.isRunning
              ? {
                  ...prev,
                  lastAction:
                    'FIFO Queue waa madhan yahay (0 waiting) — wuxuu sugayaa SMS cusub.',
                }
              : prev,
          );
          return;
        }

        const nowIso = new Date().toISOString();
        const ussdBase = currentConfig.ussdCode.replace('*', '').replace('#', '');
        const expressCode = `*${ussdBase}*1*${currentConfig.forwardingPhone}*${nextTx.exchangedUsd}#`;
        const codeToDial = callerState.expressMode ? expressCode : currentConfig.ussdCode;

        // Inside the real Android APK, dial via native ACTION_CALL and NEVER fake SUCCESSFUL
        if (isNativeAndroidApk()) {
          const dialRes = nativeDialUssd(codeToDial, true);
          const remaining = Math.max(0, pendingQueue.length - 1);
          setTransactions((prev) =>
            prev.map((tx) =>
              tx.id === nextTx.id
                ? {
                    ...tx,
                    status: 'UNKNOWN',
                    ussdCode: codeToDial,
                    ussdResponse: dialRes.message,
                    failureReason: 'Wicitaan toos ah ayaa la diray — hubi jawaabta eDahab (lama auto-retry-garaynayo).',
                    trace: [
                      {
                        stepNumber: 1,
                        label: dialRes.mode === 'CALL' ? 'Android Direct USSD Call' : 'Android Dialer Opened',
                        sent: codeToDial,
                        prompt: dialRes.message,
                        timestamp: nowIso,
                        outcome: dialRes.ok ? ('OK' as const) : ('WARNING' as const),
                      },
                    ],
                  }
                : tx,
            ),
          );
          setCallerState((prev) => ({
            ...prev,
            sessionDialCount: prev.sessionDialCount + 1,
            totalDialCount: prev.totalDialCount + 1,
            lastCalledAt: nowIso,
            lastAction: `Dial #${prev.sessionDialCount + 1}: ${codeToDial} (${remaining} left)`,
          }));
          return;
        }

        const outcome = runUssdWorkflow({
          ussdCode: currentConfig.ussdCode,
          forwardingPhone: currentConfig.forwardingPhone,
          exchangedUsd: nextTx.exchangedUsd,
          customerPhone: nextTx.customerPhone,
          usdBalance: nextTx.usdBalance,
          hasAdminPin: currentConfig.hasAdminPin,
          requireManualFinalConfirm: currentConfig.requireManualFinalConfirm,
          scenario: 'SUCCESS',
        });

        const traceToSave = callerState.expressMode
          ? [
              {
                stepNumber: 1,
                label: 'Express Direct USSD',
                sent: expressCode,
                prompt: `Locked recipient ${currentConfig.forwardingPhone} · Queue left: ${Math.max(0, pendingQueue.length - 1)}`,
                timestamp: nowIso,
                outcome: outcome.status === 'SUCCESSFUL' ? ('OK' as const) : ('WARNING' as const),
              },
              outcome.trace[outcome.trace.length - 1],
            ].filter(Boolean)
          : outcome.trace;

        setTransactions((prev) =>
          prev.map((tx) =>
            tx.id === nextTx.id
              ? {
                  ...tx,
                  status: outcome.status,
                  ussdResponse: outcome.finalResponse,
                  failureReason:
                    outcome.status === 'FAILED' || outcome.status === 'UNKNOWN'
                      ? outcome.finalResponse
                      : null,
                  trace: traceToSave,
                }
              : tx,
          ),
        );

        const isSent = outcome.status === 'SUCCESSFUL';
        const remaining = Math.max(0, pendingQueue.length - 1);
        setCallerState((prev) => ({
          ...prev,
          sessionDialCount: prev.sessionDialCount + 1,
          totalDialCount: prev.totalDialCount + 1,
          sessionSentCount: prev.sessionSentCount + (isSent ? 1 : 0),
          sessionSentUsd: prev.sessionSentUsd + (isSent ? nextTx.exchangedUsd : 0),
          lastCalledAt: nowIso,
          lastAction: isSent
            ? `${prev.expressMode ? 'EXPRESS ' : ''}Dial #${prev.sessionDialCount + 1}: $${nextTx.exchangedUsd.toFixed(2)} → ${currentConfig.forwardingPhone} (SUCCESSFUL · ${remaining} left)`
            : `Dial #${prev.sessionDialCount + 1}: ${nextTx.tix} → ${outcome.status} (${remaining} left)`,
        }));
      } finally {
        isTickBusyRef.current = false;
      }
    };

    tick();
    const timer = window.setInterval(tick, callerState.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [callerState.isRunning, callerState.intervalSeconds, callerState.expressMode]);

  const handleStartCaller = () => {
    setConfig((prev) => ({
      ...prev,
      ussdAutomationEnabled: true,
      updatedAt: new Date().toISOString(),
    }));
    setCallerState((prev) => ({
      ...prev,
      isRunning: true,
      stoppedAt: null,
      lastAction: `Starting Caller (${prev.expressMode ? 'Express FIFO' : 'Full 7-Step'}, ${prev.intervalSeconds}s) waa la bilaabay.`,
    }));
  };

  const handleStopCaller = () => {
    const nowIso = new Date().toISOString();
    setCallerState((prev) => ({
      ...prev,
      isRunning: false,
      stoppedAt: nowIso,
      lastAction: `Starting Caller waa la joojiyay (${new Date(nowIso).toLocaleTimeString()}).`,
    }));
  };

  useEffect(() => {
    if (!callerState.isRunning) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleStopCaller();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [callerState.isRunning]);

  const handleResetCallerStats = () => {
    setCallerState((prev) => ({
      ...prev,
      sessionDialCount: 0,
      sessionSentCount: 0,
      sessionSentUsd: 0,
      lastAction: 'Tiriyaha session-ka waa la eberyeeyay (Reset to 0).',
    }));
  };

  const handleSetCallerInterval = (seconds: 1 | 2 | 3 | 5 | 10) => {
    setCallerState((prev) => ({ ...prev, intervalSeconds: seconds }));
  };

  const handleToggleExpressMode = () => {
    setCallerState((prev) => ({
      ...prev,
      expressMode: !prev.expressMode,
      lastAction: !prev.expressMode
        ? 'Express Direct Mode ON — steps-ka dhaadheer waa la gaabiyay.'
        : 'Full 7-Step Safety Mode ON — dhammaan tallaabooyinka waa la qorayaa.',
    }));
  };

  const handleRecordRealDial = (code: string) => {
    const nowIso = new Date().toISOString();
    setCallerState((prev) => ({
      ...prev,
      sessionDialCount: prev.sessionDialCount + 1,
      totalDialCount: prev.totalDialCount + 1,
      lastCalledAt: nowIso,
      lastAction: `Real Dialer #${prev.sessionDialCount + 1}: waxaa la furay ${code}`,
    }));
  };

  const selectedTx = useMemo(
    () => transactions.find((t) => t.id === selectedTxId) ?? null,
    [transactions, selectedTxId],
  );

  const navigateTo = (next: ScreenId) => {
    setScreen(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTransaction = (id: string) => {
    setSelectedTxId(id);
    navigateTo('details');
  };

  const handleUpdateConfig = (patch: Partial<AppConfig>) => {
    setConfig((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleProcessSms = (sender: string, text: string, launchUssd: boolean) => {
    const existingTixSet = new Set(transactions.map((t) => t.tix));
    const parsed = parseEdahabSms(text, sender, {
      strictSender: config.strictSenderFilter,
      allowedSenders: config.allowedSenders,
      existingTixSet,
    });

    if (!parsed.valid || !parsed.tix || !parsed.exchangedUsd || !parsed.customerName || !parsed.customerPhone) {
      const failureEntry: ParseFailureLog = {
        id: `pf-${Date.now()}`,
        timestamp: new Date().toISOString(),
        sender: sender || 'Unknown',
        snippet: text.slice(0, 90),
        reason: parsed.errorMessage ?? 'Message failed validation rules.',
        code: parsed.errorCode ?? 'MALFORMED_STRUCTURE',
      };
      setFailures((prev) => [failureEntry, ...prev]);

      // Flag duplicate attempts visibly if it matched an existing TIX
      if (parsed.errorCode === 'DUPLICATE_TIX' && parsed.tix) {
        setTransactions((prev) =>
          prev.map((tx) => (tx.tix === parsed.tix ? { ...tx, duplicateFlag: true } : tx)),
        );
      }
      return;
    }

    const id = `tx-${Date.now()}`;
    const newRecord: TransactionRecord = {
      id,
      tix: parsed.tix,
      tixPrefix: parsed.tixPrefix ?? parsed.tix.slice(0, 2),
      smsTimestamp: parsed.smsTimestamp ?? null,
      processedAt: new Date().toISOString(),
      sender,
      customerName: parsed.customerName,
      customerPhone: parsed.customerPhone,
      forwardingPhone: config.forwardingPhone,
      exchangedUsd: parsed.exchangedUsd,
      equivalentShilling: parsed.equivalentShilling ?? null,
      balanceAmount: parsed.balanceAmount ?? null,
      balanceCurrency: parsed.balanceCurrency ?? 'UNAVAILABLE',
      usdBalance: parsed.usdBalance ?? null,
      rawSms: text,
      status: launchUssd && config.ussdAutomationEnabled ? 'AWAITING_USSD' : 'VALIDATED',
      ussdCode: config.ussdCode,
      ussdResponse: null,
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      trace: [
        {
          stepNumber: 1,
          label: 'SMS parsed & validated',
          sent: null,
          prompt: `Extracted $${parsed.exchangedUsd.toFixed(2)} USD. Target recipient locked to ${config.forwardingPhone}.`,
          timestamp: new Date().toISOString(),
          outcome: 'OK',
        },
      ],
      source: 'LIVE_PARSER',
    };

    setTransactions((prev) => [newRecord, ...prev]);
    setSelectedTxId(id);

    if (launchUssd) {
      navigateTo('automation');
    } else {
      navigateTo('details');
    }
  };

  const handleSaveSimulationResult = (txId: string, outcome: UssdSimulationOutcome) => {
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId
          ? {
              ...tx,
              status: outcome.status,
              ussdResponse: outcome.finalResponse,
              failureReason: outcome.status === 'FAILED' || outcome.status === 'UNKNOWN' ? outcome.finalResponse : null,
              trace: outcome.trace,
            }
          : tx,
      ),
    );
  };

  const handleApproveManualConfirm = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        const confirmed = runUssdWorkflow({
          ussdCode: config.ussdCode,
          forwardingPhone: tx.forwardingPhone,
          exchangedUsd: tx.exchangedUsd,
          customerPhone: tx.customerPhone,
          usdBalance: tx.usdBalance,
          hasAdminPin: config.hasAdminPin,
          requireManualFinalConfirm: false,
          scenario: 'SUCCESS',
        });
        return {
          ...tx,
          status: confirmed.status,
          ussdResponse: confirmed.finalResponse,
          failureReason: confirmed.status === 'FAILED' ? confirmed.finalResponse : null,
          trace: confirmed.trace,
        };
      }),
    );
  };

  const handleSafeRetry = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId
          ? {
              ...tx,
              status: 'AWAITING_USSD',
              retryCount: tx.retryCount + 1,
              failureReason: null,
            }
          : tx,
      ),
    );
    setSelectedTxId(txId);
    navigateTo('automation');
  };

  const processBatchSms = (sender: string, chunks: string[]) => {
    const seenTix = new Set(transactions.map((t) => t.tix));
    const added: TransactionRecord[] = [];
    const rejected: ParseFailureLog[] = [];
    const baseMs = Date.now();
    chunks.forEach((chunk, idx) => {
      const parsed = parseEdahabSms(chunk, sender, {
        strictSender: config.strictSenderFilter,
        allowedSenders: config.allowedSenders,
        existingTixSet: seenTix,
      });
      if (
        !parsed.valid ||
        !parsed.tix ||
        !parsed.exchangedUsd ||
        !parsed.customerName ||
        !parsed.customerPhone
      ) {
        rejected.push({
          id: `pf-${baseMs}-${idx}`,
          timestamp: new Date(baseMs + idx).toISOString(),
          sender,
          code: parsed.errorCode ?? 'MALFORMED_STRUCTURE',
          reason: parsed.errorMessage ?? 'Batch SMS rejected.',
          snippet: chunk.slice(0, 140),
        });
        return;
      }
      seenTix.add(parsed.tix);
      const ts = new Date(baseMs + idx).toISOString();
      added.push({
        id: `tx-batch-${baseMs}-${idx}`,
        tix: parsed.tix,
        tixPrefix: parsed.tixPrefix ?? 'TX',
        smsTimestamp: parsed.smsTimestamp ?? null,
        processedAt: ts,
        sender,
        customerName: parsed.customerName,
        customerPhone: parsed.customerPhone,
        forwardingPhone: config.forwardingPhone,
        exchangedUsd: parsed.exchangedUsd,
        equivalentShilling: parsed.equivalentShilling ?? null,
        balanceAmount: parsed.balanceAmount ?? null,
        balanceCurrency: parsed.balanceCurrency ?? 'UNAVAILABLE',
        usdBalance: parsed.usdBalance ?? null,
        rawSms: chunk,
        status: 'AWAITING_USSD',
        ussdCode: config.ussdCode,
        ussdResponse: null,
        failureReason: null,
        retryCount: 0,
        duplicateFlag: false,
        trace: [
          {
            stepNumber: 1,
            label: 'Batch FIFO Queued',
            sent: null,
            prompt: `Queued #${idx + 1} · $${parsed.exchangedUsd.toFixed(2)} USD → ${config.forwardingPhone}`,
            timestamp: ts,
            outcome: 'OK',
          },
        ],
        source: 'LIVE_PARSER',
      });
    });
    if (added.length > 0) {
      setTransactions((prev) => [...added, ...prev]);
    }
    if (rejected.length > 0) {
      setFailures((prev) => [...rejected, ...prev]);
    }
    return { queued: added.length, rejected: rejected.length };
  };

  const processBatchSmsRef = useRef(processBatchSms);
  processBatchSmsRef.current = processBatchSms;

  // Receive real incoming eDahab SMS from native Android EdahabSmsReceiver
  useEffect(() => {
    if (!isNativeAndroidApk()) return;

    const ingestNative = (sender: string, body: string) => {
      const trimmed = body.trim();
      if (!trimmed || /\bACT-\d{8}-[DA]-[A-F0-9]{16}\b/i.test(trimmed)) return;
      processBatchSmsRef.current(sender || 'eDahab', [trimmed]);
    };

    // Flush SMS that arrived while the app was closed/backgrounded
    const buffered = flushPendingNativeSms();
    for (const sms of buffered) {
      ingestNative(sms.sender, sms.body);
    }

    const unsubscribe = subscribeNativeSms((sms) => {
      ingestNative(sms.sender, sms.body);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const needsOnboarding =
    !isAuthenticated ||
    (!isAdminMode &&
      (!config.forwardingConfigured ||
        !config.hasAdminPin ||
        !activation.isActivated));

  if (screen === 'splash') {
    return (
      <SplashScreen
        onEnter={() => navigateTo('dashboard')}
        onOpenSetup={() => {
          setIsAuthenticated(false);
          setIsAdminMode(false);
          navigateTo('dashboard');
        }}
        isActivated={activation.isActivated}
        setupComplete={config.setupComplete}
      />
    );
  }

  if (needsOnboarding) {
    const initialStep = !isAuthenticated
      ? 1
      : !config.forwardingConfigured
        ? 2
        : !config.hasAdminPin
          ? 3
          : 4;
    return (
      <>
        <OnboardingGate
          config={config}
          activation={activation}
          initialStep={initialStep}
          onUpdateConfig={(next) => setConfig(next)}
          onUpdateActivation={(next) => setActivation(next)}
          onComplete={() => {
            setIsAuthenticated(true);
            navigateTo('dashboard');
          }}
          onOpenAdminPanel={() => {
            setIsAuthenticated(true);
            setIsAdminMode(true);
            navigateTo('admin');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Streamlined single-page design for regular Users (Menu ONLY contains Forwarding + Install/Logout)
  if (!isAdminMode) {
    return (
      <>
        <UserSinglePage
          config={config}
          transactions={transactions}
          callerState={callerState}
          onStartCaller={handleStartCaller}
          onStopCaller={handleStopCaller}
          onResetCallerStats={handleResetCallerStats}
          onSetCallerInterval={handleSetCallerInterval}
          onToggleExpressMode={handleToggleExpressMode}
          onRecordRealDial={handleRecordRealDial}
          onUpdateForwardingPhone={(nextPhone) =>
            handleUpdateConfig({
              forwardingPhone: nextPhone,
              forwardingConfigured: true,
            })
          }
          onProcessSmsText={(rawText) => {
            if (/\bACT-\d{8}-[DA]-[A-F0-9]{16}\b/i.test(rawText)) {
              return {
                queued: 0,
                rejected: 1,
                message:
                  'ACT-... waa Active Key (ma aha SMS sarrif Dollar). Dialer lama garaacayo — geli qaybta Activation.',
              };
            }
            const chunks = rawText
              .split(/(?=Tix\s*:)|\n\s*\n+/)
              .map((s) => s.trim())
              .filter((s) => s.length > 10);
            if (chunks.length === 0) {
              return {
                queued: 0,
                rejected: 0,
                message: 'SMS sax ah lama helin.',
              };
            }
            const res = processBatchSms('eDahab', chunks);
            return {
              ...res,
              message:
                res.queued > 0
                  ? `${res.queued} SMS waa la aqriyay (USD + Hadhaaga) oo lagu daray safka FIFO — marka process-ka socda dhammaado ayaa la garaacayaa${res.rejected > 0 ? ` (${res.rejected} la diiday)` : ''}.`
                  : `SMS-ka waa la diiday (duplicate ama format khaldan).`,
            };
          }}
          onLogout={() => {
            handleStopCaller();
            setIsAuthenticated(false);
            setIsAdminMode(false);
          }}
        />
        <OfflineIndicator />
        {callerState.isRunning && (
          <button
            type="button"
            onClick={handleStopCaller}
            aria-label="Stop Caller immediately"
            className="fixed top-3 left-1/2 -translate-x-1/2 z-[100] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 active:bg-rose-700 border border-rose-300/60 text-white font-bold text-xs shadow-2xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Square className="h-3.5 w-3.5 fill-current shrink-0" />
            <span>Stop Caller</span>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-rose-100">
              · {callerState.sessionDialCount} dials
            </span>
          </button>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-800/80 bg-[#080F1C] sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="h-9 w-9 rounded-lg bg-[#0B1220] border border-emerald-500/35 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 36 36"
                className="h-5 w-5 text-emerald-400"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M7 13H27M27 13L22 8M27 13L22 18"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M29 23H9M9 23L14 18M9 23L14 28"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.7"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white whitespace-nowrap">SARIF SAME</p>
              <p className="text-[11px] text-slate-500 whitespace-nowrap">Offline · 10500#</p>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id || (screen === 'details' && item.id === 'history');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/12 text-emerald-300'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-500 space-y-2.5">
          <div>
            <p className="text-slate-300 font-medium truncate">{config.exchangerName}</p>
            <p className="font-mono tabular-nums mt-0.5">Fwd: {config.forwardingPhone}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              handleStopCaller();
              setIsAuthenticated(false);
              setIsAdminMode(false);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock / Logout
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#080F1C] border-r border-slate-800 flex flex-col h-full">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-white">SARIF SAME</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = screen === item.id || (screen === 'details' && item.id === 'history');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/12 text-emerald-300'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="px-4 py-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsAuthenticated(false);
                  setIsAdminMode(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock / Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 border-b border-slate-800/80 bg-[#060B14]/95 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-white truncate">
              {SCREEN_TITLES[screen]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => navigateTo('sms')}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Test SMS
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto">
          {screen === 'dashboard' && (
            <DashboardScreen
              transactions={transactions}
              config={config}
              activation={activation}
              callerState={callerState}
              onStartCaller={handleStartCaller}
              onStopCaller={handleStopCaller}
              onSelectTransaction={handleSelectTransaction}
              onNavigate={navigateTo}
            />
          )}

          {screen === 'history' && (
            <HistoryScreen
              transactions={transactions}
              onSelectTransaction={handleSelectTransaction}
            />
          )}

          {screen === 'details' && (
            <TransactionDetailsScreen
              transaction={selectedTx}
              onBack={() => navigateTo('history')}
              onApproveManualConfirm={handleApproveManualConfirm}
              onSafeRetry={handleSafeRetry}
            />
          )}

          {screen === 'sms' && (
            <SmsMonitorScreen
              config={config}
              transactions={transactions}
              failures={failures}
              onToggleMonitoring={() =>
                handleUpdateConfig({ smsMonitoringEnabled: !config.smsMonitoringEnabled })
              }
              onToggleStrictSender={() =>
                handleUpdateConfig({ strictSenderFilter: !config.strictSenderFilter })
              }
              onProcessSms={handleProcessSms}
              onProcessBatchSms={processBatchSms}
              onClearFailures={() => setFailures([])}
            />
          )}

          {screen === 'automation' && (
            <AutomationScreen
              config={config}
              transactions={transactions}
              activeTxId={selectedTxId}
              callerState={callerState}
              onStartCaller={handleStartCaller}
              onStopCaller={handleStopCaller}
              onResetCallerStats={handleResetCallerStats}
              onSetCallerInterval={handleSetCallerInterval}
              onToggleExpressMode={handleToggleExpressMode}
              onRecordRealDial={handleRecordRealDial}
              onUpdateConfig={handleUpdateConfig}
              onSaveSimulationResult={handleSaveSimulationResult}
            />
          )}

          {screen === 'setup' && (
            <SetupScreen
              config={config}
              onSaveConfig={(next) => setConfig(next)}
              onGoActivation={() => navigateTo('activation')}
            />
          )}

          {screen === 'activation' && (
            <ActivationScreen
              activation={activation}
              isAdminMode={isAdminMode}
              onSaveActivation={(next) => setActivation(next)}
            />
          )}

          {screen === 'security' && (
            <SecurityScreen config={config} onUpdateConfig={handleUpdateConfig} />
          )}

          {screen === 'about' && (
            <AboutAndSourceScreen onOpenSplash={() => navigateTo('splash')} />
          )}

          {screen === 'admin' && (
            <AdminPanelScreen
              config={config}
              activation={activation}
              transactions={transactions}
              issuedKeys={issuedKeys}
              onSaveIssuedKeys={setIssuedKeys}
              onUpdateConfig={(next) => setConfig(next)}
              onUpdateActivation={(next) => setActivation(next)}
              onNavigate={navigateTo}
            />
          )}
        </main>
      </div>
      <OfflineIndicator />
      {callerState.isRunning && (
        <button
          type="button"
          onClick={handleStopCaller}
          aria-label="Stop Caller immediately"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[100] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 active:bg-rose-700 border border-rose-300/60 text-white font-bold text-xs shadow-2xl transition-colors cursor-pointer whitespace-nowrap"
        >
          <Square className="h-3.5 w-3.5 fill-current shrink-0" />
          <span>Stop Caller</span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-rose-100">
            · {callerState.sessionDialCount} dials
          </span>
        </button>
      )}
    </div>
  );
}
