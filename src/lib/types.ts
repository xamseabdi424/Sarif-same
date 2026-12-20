export type TransactionStatus =
  | 'SMS_DETECTED'
  | 'VALIDATED'
  | 'PROCESSING'
  | 'AWAITING_USSD'
  | 'AWAITING_CONFIRMATION'
  | 'SUCCESSFUL'
  | 'FAILED'
  | 'UNKNOWN';

export type BalanceCurrency = 'USD' | 'SLSH' | 'UNAVAILABLE';

export type ScreenId =
  | 'splash'
  | 'dashboard'
  | 'history'
  | 'details'
  | 'sms'
  | 'automation'
  | 'setup'
  | 'activation'
  | 'security'
  | 'about'
  | 'admin';

export interface EncryptedBlob {
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface AppConfig {
  setupComplete: boolean;
  hasLoginAccount: boolean;
  loginUsername: string;
  loginPasswordEncrypted: EncryptedBlob | null;
  boundDeviceId: string | null;
  boundDeviceLabel: string | null;
  forwardingConfigured: boolean;
  exchangerName: string;
  forwardingPhone: string;
  adminPinEncrypted: EncryptedBlob | null;
  confirmPinEncrypted: EncryptedBlob | null;
  hasAdminPin: boolean;
  hasConfirmPin: boolean;
  preferredSimSlot: 0 | 1;
  simLabels: [string, string];
  smsMonitoringEnabled: boolean;
  ussdAutomationEnabled: boolean;
  requireManualFinalConfirm: boolean;
  strictSenderFilter: boolean;
  allowedSenders: string[];
  notificationsEnabled: boolean;
  ussdCode: string;
  accessibilityEnabled: boolean;
  permissions: {
    receiveSms: boolean;
    readSms: boolean;
    sendSms: boolean;
    callPhone: boolean;
    readPhoneState: boolean;
    readPhoneNumbers: boolean;
    answerPhoneCalls: boolean;
    accessibilityService: boolean;
    postNotifications: boolean;
    foregroundService: boolean;
    foregroundServicePhoneCall: boolean;
    bootCompleted: boolean;
    wakeLock: boolean;
    systemAlertWindow: boolean;
    batteryOptimizationIgnored: boolean;
  };
  updatedAt: string;
}

export interface ActivationState {
  isActivated: boolean;
  deviceId: string;
  adminKeyHint: string | null;
  activeKeyHint: string | null;
  keyFingerprint: string | null;
  boundToDevice: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
  lastError: string | null;
  mode: 'OFFLINE_SIGNED' | 'UNACTIVATED';
}

export interface IssuedKeyRecord {
  id: string;
  deviceId: string;
  label: string;
  activeKey: string;
  createdAt: string;
  expiresAt: string;
}

export interface CallerState {
  isRunning: boolean;
  sessionDialCount: number;
  totalDialCount: number;
  sessionSentCount: number;
  sessionSentUsd: number;
  intervalSeconds: 1 | 2 | 3 | 5 | 10;
  expressMode: boolean;
  lastAction: string;
  lastCalledAt: string | null;
  stoppedAt: string | null;
}

export interface UssdTraceStep {
  stepNumber: number;
  label: string;
  sent: string | null;
  prompt: string;
  timestamp: string;
  outcome: 'OK' | 'WARNING' | 'FAILED' | 'SKIPPED' | 'MANUAL';
}

export interface TransactionRecord {
  id: string;
  tix: string;
  tixPrefix: string;
  smsTimestamp: string | null;
  processedAt: string;
  sender: string;
  customerName: string;
  customerPhone: string;
  forwardingPhone: string;
  exchangedUsd: number;
  equivalentShilling: number | null;
  balanceAmount: number | null;
  balanceCurrency: BalanceCurrency;
  usdBalance: number | null;
  rawSms: string;
  status: TransactionStatus;
  ussdCode: string;
  ussdResponse: string | null;
  failureReason: string | null;
  retryCount: number;
  duplicateFlag: boolean;
  trace: UssdTraceStep[];
  source: 'SEEDED_SAMPLE' | 'LIVE_PARSER' | 'TEST_SUITE';
}

export interface ParseFailureLog {
  id: string;
  timestamp: string;
  sender: string;
  snippet: string;
  reason: string;
  code:
    | 'SENDER_REJECTED'
    | 'MISSING_TIX'
    | 'INVALID_TIX'
    | 'MISSING_USD_AMOUNT'
    | 'MISSING_CUSTOMER'
    | 'AMBIGUOUS_AMOUNT'
    | 'DUPLICATE_TIX'
    | 'MALFORMED_STRUCTURE';
}

export interface ParsedSmsResult {
  valid: boolean;
  errorCode?: ParseFailureLog['code'];
  errorMessage?: string;
  sender: string;
  tix?: string;
  tixPrefix?: string;
  smsTimestamp?: string | null;
  exchangedUsd?: number;
  equivalentShilling?: number | null;
  customerName?: string;
  customerPhone?: string;
  balanceAmount?: number | null;
  balanceCurrency?: BalanceCurrency;
  usdBalance?: number | null;
  warnings: string[];
  rawSms: string;
}

export interface UssdSimulationOutcome {
  scenario: 'SUCCESS' | 'FAILED_INSUFFICIENT' | 'FAILED_WRONG_PIN' | 'PENDING_NETWORK' | 'UNKNOWN_TIMEOUT' | 'TAMPERED_PROMPT';
  status: TransactionStatus;
  finalResponse: string;
  trace: UssdTraceStep[];
  blockedBySafety: boolean;
  safetyReason?: string;
}

export interface QaTestResult {
  id: number;
  name: string;
  category: 'SMS Parser' | 'Currency Safety' | 'Duplicate Guard' | 'Crypto' | 'USSD Engine' | 'Storage';
  passed: boolean;
  durationMs: number;
  details: string;
}

export const STATUS_LABELS: Record<TransactionStatus, string> = {
  SMS_DETECTED: 'SMS Detected',
  VALIDATED: 'Validated',
  PROCESSING: 'Processing',
  AWAITING_USSD: 'Awaiting USSD',
  AWAITING_CONFIRMATION: 'Awaiting Confirmation',
  SUCCESSFUL: 'Successful',
  FAILED: 'Failed',
  UNKNOWN: 'Unknown',
};

export const DEFAULT_ALLOWED_SENDERS = [
  'eDahab',
  'EDAHAB',
  'Service-Dollar',
  'ServiceDollar',
  'eDahab-USD',
  '10500',
  'Somtel',
  'SOMTEL',
];

export const DEFAULT_CONFIG: AppConfig = {
  setupComplete: false,
  hasLoginAccount: false,
  loginUsername: '',
  loginPasswordEncrypted: null,
  boundDeviceId: null,
  boundDeviceLabel: null,
  forwardingConfigured: false,
  exchangerName: 'Xamse Cabdi Sarrif',
  forwardingPhone: '659884400',
  adminPinEncrypted: null,
  confirmPinEncrypted: null,
  hasAdminPin: false,
  hasConfirmPin: false,
  preferredSimSlot: 0,
  simLabels: ['SIM 1 · Somtel / eDahab', 'SIM 2 · Secondary'],
  smsMonitoringEnabled: true,
  ussdAutomationEnabled: true,
  requireManualFinalConfirm: true,
  strictSenderFilter: true,
  allowedSenders: DEFAULT_ALLOWED_SENDERS,
  notificationsEnabled: true,
  ussdCode: '*10500#'.replace('*', ''), // Prompt specifies 10500#
  accessibilityEnabled: true,
  permissions: {
    receiveSms: true,
    readSms: true,
    sendSms: false,
    callPhone: true,
    readPhoneState: true,
    readPhoneNumbers: true,
    answerPhoneCalls: false,
    accessibilityService: true,
    postNotifications: true,
    foregroundService: true,
    foregroundServicePhoneCall: true,
    bootCompleted: true,
    wakeLock: true,
    systemAlertWindow: false,
    batteryOptimizationIgnored: false,
  },
  updatedAt: new Date().toISOString(),
};
