import {
  ActivationState,
  AppConfig,
  CallerState,
  DEFAULT_CONFIG,
  IssuedKeyRecord,
  ParseFailureLog,
  TransactionRecord,
  STATUS_LABELS,
} from './types';
import { getOrCreateDeviceId } from './crypto';

const STORAGE_KEYS = {
  config: 'sarif_same_config_v1',
  activation: 'sarif_same_activation_v1',
  transactions: 'sarif_same_transactions_v1',
  failures: 'sarif_same_parse_failures_v1',
  issuedKeys: 'sarif_same_issued_keys_v1',
  callerStats: 'sarif_same_caller_stats_v1',
};

export function createSeedTransactions(forwardingPhone: string): TransactionRecord[] {
  const today = new Date();
  const isoAt = (hoursAgo: number) => new Date(today.getTime() - hoursAgo * 3600_000).toISOString();

  return [
    {
      id: 'tx-seed-1',
      tix: 'EF261219.1103.77157647',
      tixPrefix: 'EF',
      smsTimestamp: '2026-12-19T11:03:00',
      processedAt: isoAt(0.6),
      sender: 'eDahab',
      customerName: 'MAXAMUUD C/RAXMAAN X.NUUR MAXAMED',
      customerPhone: '659172337',
      forwardingPhone,
      exchangedUsd: 1,
      equivalentShilling: 10950,
      balanceAmount: 1.39,
      balanceCurrency: 'USD',
      usdBalance: 1.39,
      rawSms:
        'Tix: EF261219.1103.77157647. Waxaad lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling u sarriftay MAXAMUUD C/RAXMAAN X.NUUR MAXAMED (659172337). Hadhaagaaga waa: 1.39 Dollar.',
      status: 'SUCCESSFUL',
      ussdCode: '10500#',
      ussdResponse: `Waad ku guulaysatay inaad $1 USD u dirto ${forwardingPhone}.`,
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      source: 'SEEDED_SAMPLE',
      trace: [
        {
          stepNumber: 1,
          label: 'Launch USSD code',
          sent: '10500#',
          prompt: '1 – Lacag u dir macmiil',
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
        {
          stepNumber: 2,
          label: 'Select money transfer',
          sent: '1',
          prompt: 'Fadlan geli lambarka macmiilka:',
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
        {
          stepNumber: 3,
          label: 'Enter Forwarding Phone',
          sent: forwardingPhone,
          prompt: `Fadlan geli lacagta (USD):`,
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
        {
          stepNumber: 4,
          label: 'Enter exchanged USD',
          sent: '1',
          prompt: 'Fadlan geli PIN-kaaga:',
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
        {
          stepNumber: 5,
          label: 'Enter Admin PIN (masked)',
          sent: '••••',
          prompt: `Ma hubtaa $1 USD -> ${forwardingPhone}? 1. Haa`,
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
        {
          stepNumber: 6,
          label: 'Confirm transfer',
          sent: '1',
          prompt: `Waad ku guulaysatay inaad $1 USD u dirto ${forwardingPhone}.`,
          timestamp: isoAt(0.6),
          outcome: 'OK',
        },
      ],
    },
    {
      id: 'tx-seed-2',
      tix: 'EE261216.1347.99970098',
      tixPrefix: 'EE',
      smsTimestamp: '2026-12-16T13:47:00',
      processedAt: isoAt(2.1),
      sender: 'eDahab',
      customerName: 'CABDIRISAAQ CALI SICIID',
      customerPhone: '657731126',
      forwardingPhone,
      exchangedUsd: 1,
      equivalentShilling: 11050,
      balanceAmount: 2393445.8,
      balanceCurrency: 'SLSH',
      usdBalance: null,
      rawSms:
        'Tix: EE261216.1347.99970098. Waxaad lacag dhan 11,050 Shilling oo u dhiganta 1 Dollar u sarriftay CABDIRISAAQ CALI SICIID (657731126). Hadhaagaaga waa: 2,393,445.8 Shilling.',
      status: 'SUCCESSFUL',
      ussdCode: '10500#',
      ussdResponse: `Waad ku guulaysatay inaad $1 USD u dirto ${forwardingPhone}.`,
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      source: 'SEEDED_SAMPLE',
      trace: [
        {
          stepNumber: 1,
          label: 'Launch USSD code',
          sent: '10500#',
          prompt: '1 – Lacag u dir macmiil',
          timestamp: isoAt(2.1),
          outcome: 'OK',
        },
        {
          stepNumber: 3,
          label: 'Enter Forwarding Phone',
          sent: forwardingPhone,
          prompt: 'Fadlan geli lacagta (USD):',
          timestamp: isoAt(2.1),
          outcome: 'OK',
        },
        {
          stepNumber: 4,
          label: 'Enter exchanged USD',
          sent: '1',
          prompt: 'Fadlan geli PIN-kaaga:',
          timestamp: isoAt(2.1),
          outcome: 'OK',
        },
        {
          stepNumber: 7,
          label: 'Verify final response',
          sent: null,
          prompt: 'Marked Successful (SLSH balance kept separate from USD).',
          timestamp: isoAt(2.1),
          outcome: 'OK',
        },
      ],
    },
    {
      id: 'tx-seed-3',
      tix: 'EX261219.0920.54182011',
      tixPrefix: 'EX',
      smsTimestamp: '2026-12-19T09:20:00',
      processedAt: isoAt(3.4),
      sender: 'Service-Dollar',
      customerName: 'FAYSAL AXMED WARSAME',
      customerPhone: '659334411',
      forwardingPhone,
      exchangedUsd: 12.75,
      equivalentShilling: 139612.5,
      balanceAmount: 248.6,
      balanceCurrency: 'USD',
      usdBalance: 248.6,
      rawSms:
        'Tix: EX261219.0920.54182011. Waxaad lacag dhan 12.75 Dollar oo u dhiganta 139,612.5 Shilling u sarriftay FAYSAL AXMED WARSAME (659334411). Hadhaagaaga waa: 248.60 Dollar.',
      status: 'AWAITING_CONFIRMATION',
      ussdCode: '10500#',
      ussdResponse: null,
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      source: 'SEEDED_SAMPLE',
      trace: [
        {
          stepNumber: 1,
          label: 'Launch USSD code',
          sent: '10500#',
          prompt: '1 – Lacag u dir macmiil',
          timestamp: isoAt(3.4),
          outcome: 'OK',
        },
        {
          stepNumber: 6,
          label: 'Awaiting manual confirmation',
          sent: null,
          prompt: `Manual final confirmation required for $12.75 USD to ${forwardingPhone}.`,
          timestamp: isoAt(3.4),
          outcome: 'MANUAL',
        },
      ],
    },
    {
      id: 'tx-seed-4',
      tix: 'EF261218.2115.66201944',
      tixPrefix: 'EF',
      smsTimestamp: '2026-12-18T21:15:00',
      processedAt: isoAt(20),
      sender: 'eDahab',
      customerName: 'HODAN MAXAMED JAAMAC',
      customerPhone: '657112299',
      forwardingPhone,
      exchangedUsd: 25.5,
      equivalentShilling: 279225,
      balanceAmount: 311.4,
      balanceCurrency: 'USD',
      usdBalance: 311.4,
      rawSms:
        'Tix: EF261218.2115.66201944. Waxaad lacag dhan 25.5 Dollar oo u dhiganta 279,225 Shilling u sarriftay HODAN MAXAMED JAAMAC (657112299). Hadhaagaaga waa: 311.40 Dollar.',
      status: 'UNKNOWN',
      ussdCode: '10500#',
      ussdResponse: 'USSD session timed out before confirmation. Auto-retry locked.',
      failureReason: 'Network timeout during final confirmation step.',
      retryCount: 0,
      duplicateFlag: false,
      source: 'SEEDED_SAMPLE',
      trace: [
        {
          stepNumber: 5,
          label: 'Enter Admin PIN (masked)',
          sent: '••••',
          prompt: 'Timeout waiting for carrier response.',
          timestamp: isoAt(20),
          outcome: 'WARNING',
        },
        {
          stepNumber: 7,
          label: 'Verify final response',
          sent: null,
          prompt: 'Outcome Unknown. Auto-retry disabled to prevent duplicate transfer.',
          timestamp: isoAt(20),
          outcome: 'WARNING',
        },
      ],
    },
    {
      id: 'tx-seed-5',
      tix: 'EE261217.1632.44812035',
      tixPrefix: 'EE',
      smsTimestamp: '2026-12-17T16:32:00',
      processedAt: isoAt(48),
      sender: 'eDahab',
      customerName: 'YUUSUF CABDILLAAHI XASAN',
      customerPhone: '659771188',
      forwardingPhone,
      exchangedUsd: 5,
      equivalentShilling: 54750,
      balanceAmount: 0.45,
      balanceCurrency: 'USD',
      usdBalance: 0.45,
      rawSms:
        'Tix: EE261217.1632.44812035. Waxaad lacag dhan 5 Dollar oo u dhiganta 54,750 Shilling u sarriftay YUUSUF CABDILLAAHI XASAN (659771188). Hadhaagaaga waa: 0.45 Dollar.',
      status: 'FAILED',
      ussdCode: '10500#',
      ussdResponse: 'Waan ka xunnahay, hadhaagaaga kuguma filna hawlgalkan.',
      failureReason: 'Insufficient USD balance reported by eDahab.',
      retryCount: 0,
      duplicateFlag: false,
      source: 'SEEDED_SAMPLE',
      trace: [
        {
          stepNumber: 6,
          label: 'Confirm transfer',
          sent: '1',
          prompt: 'Waan ka xunnahay, hadhaagaaga kuguma filna hawlgalkan.',
          timestamp: isoAt(48),
          outcome: 'FAILED',
        },
      ],
    },
  ];
}

export function createSeedFailures(): ParseFailureLog[] {
  return [
    {
      id: 'pf-1',
      timestamp: new Date(Date.now() - 45 * 60_000).toISOString(),
      sender: '+252659123456',
      snippet: 'Asc walal, goorma ayad imaanaysaa xafiiska maanta?...',
      reason: 'Sender not in allowed eDahab sender list.',
      code: 'SENDER_REJECTED',
    },
    {
      id: 'pf-2',
      timestamp: new Date(Date.now() - 3 * 3600_000).toISOString(),
      sender: 'eDahab',
      snippet: 'Tix: EF261219. Waxaad lacag u sarriftay qof aan la aqoon...',
      reason: 'No structurally valid transaction reference (TIX) found.',
      code: 'MISSING_TIX',
    },
  ];
}

export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      permissions: {
        ...DEFAULT_CONFIG.permissions,
        ...(parsed.permissions ?? {}),
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AppConfig): void {
  const safe: AppConfig = { ...config, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(safe));
}

export function loadActivation(): ActivationState {
  const deviceId = getOrCreateDeviceId();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.activation);
    if (!raw) {
      return {
        isActivated: false,
        deviceId,
        adminKeyHint: null,
        activeKeyHint: null,
        keyFingerprint: null,
        boundToDevice: true,
        activatedAt: null,
        expiresAt: null,
        lastError: null,
        mode: 'UNACTIVATED',
      };
    }
    const parsed = JSON.parse(raw) as Partial<ActivationState>;
    return {
      isActivated: Boolean(parsed.isActivated),
      deviceId,
      adminKeyHint: parsed.adminKeyHint ?? null,
      activeKeyHint: parsed.activeKeyHint ?? null,
      keyFingerprint: parsed.keyFingerprint ?? null,
      boundToDevice: parsed.boundToDevice ?? true,
      activatedAt: parsed.activatedAt ?? null,
      expiresAt: parsed.expiresAt ?? null,
      lastError: parsed.lastError ?? null,
      mode: parsed.isActivated ? 'OFFLINE_SIGNED' : 'UNACTIVATED',
    };
  } catch {
    return {
      isActivated: false,
      deviceId,
      adminKeyHint: null,
      activeKeyHint: null,
      keyFingerprint: null,
      boundToDevice: true,
      activatedAt: null,
      expiresAt: null,
      lastError: null,
      mode: 'UNACTIVATED',
    };
  }
}

export function saveActivation(state: ActivationState): void {
  localStorage.setItem(STORAGE_KEYS.activation, JSON.stringify(state));
}

export function loadTransactions(defaultForwardingPhone: string): TransactionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.transactions);
    if (!raw) {
      const seeds = createSeedTransactions(defaultForwardingPhone);
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(seeds));
      return seeds;
    }
    return JSON.parse(raw) as TransactionRecord[];
  } catch {
    return createSeedTransactions(defaultForwardingPhone);
  }
}

export function saveTransactions(records: TransactionRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(records));
}

export function loadFailures(): ParseFailureLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.failures);
    if (!raw) {
      const seeds = createSeedFailures();
      localStorage.setItem(STORAGE_KEYS.failures, JSON.stringify(seeds));
      return seeds;
    }
    return JSON.parse(raw) as ParseFailureLog[];
  } catch {
    return createSeedFailures();
  }
}

export function saveFailures(logs: ParseFailureLog[]): void {
  localStorage.setItem(STORAGE_KEYS.failures, JSON.stringify(logs));
}

export function loadIssuedKeys(): IssuedKeyRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.issuedKeys);
    if (!raw) return [];
    return JSON.parse(raw) as IssuedKeyRecord[];
  } catch {
    return [];
  }
}

export function saveIssuedKeys(records: IssuedKeyRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.issuedKeys, JSON.stringify(records));
}

/**
 * Exports transactions as CSV with strict credential exclusion:
 * Admin PIN, Confirmation PIN, Admin Key, and Active Key are never exported.
 */
export function exportTransactionsToCsv(records: TransactionRecord[]): string {
  const headers = [
    'TIX Reference',
    'Processed At',
    'SMS Timestamp',
    'Sender',
    'Customer Name',
    'Customer Phone',
    'Forwarding Phone',
    'Exchanged USD',
    'Equivalent Shilling',
    'Balance Currency',
    'USD Balance',
    'Status',
    'Duplicate',
    'USSD Code',
    'Failure Reason',
  ];

  const escapeCsv = (val: string | number | boolean | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((tx) =>
    [
      tx.tix,
      tx.processedAt,
      tx.smsTimestamp ?? '',
      tx.sender,
      tx.customerName,
      tx.customerPhone,
      tx.forwardingPhone,
      tx.exchangedUsd.toFixed(2),
      tx.equivalentShilling ?? '',
      tx.balanceCurrency,
      tx.usdBalance !== null ? tx.usdBalance.toFixed(2) : '',
      STATUS_LABELS[tx.status],
      tx.duplicateFlag ? 'Yes' : 'No',
      tx.ussdCode,
      tx.failureReason ?? '',
    ]
      .map(escapeCsv)
      .join(','),
  );

  return [headers.join(','), ...rows].join('\r\n');
}

export function triggerDownload(filename: string, content: Blob | string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const DEFAULT_CALLER_STATE: CallerState = {
  isRunning: false,
  sessionDialCount: 0,
  totalDialCount: 0,
  sessionSentCount: 0,
  sessionSentUsd: 0,
  intervalSeconds: 2,
  expressMode: true,
  lastAction: 'Starting Caller waa joogsaday (FIFO Express Ready).',
  lastCalledAt: null,
  stoppedAt: null,
};

export function loadCallerState(): CallerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.callerStats);
    if (!raw) return DEFAULT_CALLER_STATE;
    const parsed = JSON.parse(raw) as Partial<CallerState>;
    return {
      ...DEFAULT_CALLER_STATE,
      ...parsed,
      // Always boot stopped for safety after reload
      isRunning: false,
    };
  } catch {
    return DEFAULT_CALLER_STATE;
  }
}

export function saveCallerState(state: CallerState): void {
  localStorage.setItem(STORAGE_KEYS.callerStats, JSON.stringify(state));
}

