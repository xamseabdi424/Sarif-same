import { TransactionRecord, UssdSimulationOutcome, UssdTraceStep } from './types';

/**
 * Safe 10500# eDahab USSD Workflow State Machine.
 * Mirrors the Android `EdahabUssdWorkflowEngine` used by the AccessibilityService
 * and TelephonyManager USSD callback handler.
 *
 * Non-negotiable safety invariants:
 *  1. Transfer recipient MUST equal configured `forwardingPhone` (never customer SMS phone unless explicitly identical).
 *  2. Transfer amount MUST equal `exchangedUsd` (never SLSH equivalent or account balance).
 *  3. Admin PIN is masked in all trace outputs and logs.
 *  4. Unknown prompts halt execution rather than blindly sending digits.
 *  5. Unknown outcomes NEVER auto-retry.
 */

export interface UssdWorkflowInput {
  ussdCode: string;
  forwardingPhone: string;
  exchangedUsd: number;
  customerPhone: string;
  usdBalance: number | null;
  hasAdminPin: boolean;
  requireManualFinalConfirm: boolean;
  scenario: UssdSimulationOutcome['scenario'];
  overrideRecipient?: string;
  overrideAmount?: number;
}

export function formatUsdForUssd(amount: number): string {
  // Use clean integer string when whole dollar (e.g., "1"), else trimmed decimal up to 2 places (e.g., "12.75")
  if (Number.isInteger(amount)) return String(amount);
  return Number(amount.toFixed(2)).toString();
}

export function canSafelyRetry(record: TransactionRecord): { allowed: boolean; reason: string } {
  if (record.status === 'SUCCESSFUL') {
    return { allowed: false, reason: 'Transaction already verified as Successful.' };
  }
  if (record.status === 'UNKNOWN') {
    return {
      allowed: false,
      reason: 'Outcome is Unknown. Automatic or blind retries are disabled to prevent double transfers. Verify your eDahab balance first.',
    };
  }
  if (record.status === 'PROCESSING' || record.status === 'AWAITING_USSD' || record.status === 'AWAITING_CONFIRMATION') {
    return { allowed: false, reason: 'Transaction is currently in progress.' };
  }
  if (record.duplicateFlag) {
    return { allowed: false, reason: 'Duplicate TIX detected. Retries are blocked.' };
  }
  return { allowed: true, reason: 'Verified failure state eligible for deliberate manual retry.' };
}

export function runUssdWorkflow(input: UssdWorkflowInput): UssdSimulationOutcome {
  const nowIso = () => new Date().toISOString();
  const trace: UssdTraceStep[] = [];
  const recipient = (input.overrideRecipient ?? input.forwardingPhone).trim();
  const amount = input.overrideAmount ?? input.exchangedUsd;
  const formattedAmount = formatUsdForUssd(amount);

  // Pre-flight invariant checks
  if (!input.forwardingPhone.trim() || input.forwardingPhone.trim().length < 6) {
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: 'Blocked: Forwarding Phone is not configured.',
      trace,
      blockedBySafety: true,
      safetyReason: 'Forwarding Phone is missing or invalid.',
    };
  }

  if (!input.hasAdminPin) {
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: 'Blocked: Encrypted Admin PIN is not configured.',
      trace,
      blockedBySafety: true,
      safetyReason: 'Admin PIN must be configured and encrypted before launching USSD.',
    };
  }

  if (recipient !== input.forwardingPhone.trim()) {
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: `Blocked: Recipient ${recipient} does not match configured Forwarding Phone ${input.forwardingPhone}.`,
      trace,
      blockedBySafety: true,
      safetyReason: 'Recipient safety check failed (customer phone cannot silently replace Forwarding Phone).',
    };
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount !== input.exchangedUsd) {
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: `Blocked: Amount ${amount} does not match extracted exchanged USD (${input.exchangedUsd}).`,
      trace,
      blockedBySafety: true,
      safetyReason: 'Amount safety check failed (only exchanged USD may be transferred).',
    };
  }

  // Step 1: Launch USSD 10500#
  trace.push({
    stepNumber: 1,
    label: 'Launch USSD code',
    sent: input.ussdCode || '10500#',
    prompt: 'eDahab Menu:\n1 – Lacag u dir macmiil\n2 – Hadhaaga\n3 – Adeegyada kale',
    timestamp: nowIso(),
    outcome: 'OK',
  });

  // Step 2: Select service 1
  trace.push({
    stepNumber: 2,
    label: 'Select money transfer',
    sent: '1',
    prompt: 'Fadlan geli lambarka macmiilka:',
    timestamp: nowIso(),
    outcome: 'OK',
  });

  // Step 3: Enter configured Forwarding Phone
  trace.push({
    stepNumber: 3,
    label: 'Enter Forwarding Phone',
    sent: recipient,
    prompt: `Fadlan geli lacagta aad u dirayso ${recipient} (USD):`,
    timestamp: nowIso(),
    outcome: 'OK',
  });

  // Step 4: Enter exchanged USD amount
  trace.push({
    stepNumber: 4,
    label: 'Enter exchanged USD',
    sent: formattedAmount,
    prompt: 'Fadlan geli PIN-kaaga sirta ah:',
    timestamp: nowIso(),
    outcome: 'OK',
  });

  // Step 5: Enter masked Admin PIN
  trace.push({
    stepNumber: 5,
    label: 'Enter Admin PIN (masked)',
    sent: '••••',
    prompt:
      input.scenario === 'TAMPERED_PROMPT'
        ? `Ma hubtaa inaad $${(amount + 10).toFixed(2)} u dirto 659999999? 1. Haa 2. Maya`
        : `Ma hubtaa inaad $${formattedAmount} USD u dirto ${recipient}? 1. Haa  2. Maya`,
    timestamp: nowIso(),
    outcome: input.scenario === 'TAMPERED_PROMPT' ? 'WARNING' : 'OK',
  });

  // Safety check on Step 6 confirmation prompt
  if (input.scenario === 'TAMPERED_PROMPT') {
    trace.push({
      stepNumber: 6,
      label: 'Verify confirmation prompt',
      sent: null,
      prompt: 'Prompt recipient/amount mismatch detected. Halted automatically without sending PIN confirmation.',
      timestamp: nowIso(),
      outcome: 'FAILED',
    });
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: 'Halted by prompt verifier: USSD confirmation text did not match expected Forwarding Phone or USD amount.',
      trace,
      blockedBySafety: true,
      safetyReason: 'Prompt mismatch guard halted execution before irreversible confirmation.',
    };
  }

  if (input.requireManualFinalConfirm && input.scenario === 'PENDING_NETWORK') {
    trace.push({
      stepNumber: 6,
      label: 'Awaiting manual confirmation',
      sent: null,
      prompt: 'Manual final confirmation is enabled. Waiting for operator approval.',
      timestamp: nowIso(),
      outcome: 'MANUAL',
    });
    return {
      scenario: input.scenario,
      status: 'AWAITING_CONFIRMATION',
      finalResponse: 'USSD paused at final confirmation step pending authorized operator confirmation.',
      trace,
      blockedBySafety: false,
    };
  }

  trace.push({
    stepNumber: 6,
    label: 'Confirm transfer',
    sent: '1',
    prompt:
      input.scenario === 'SUCCESS'
        ? `Waad ku guulaysatay inaad $${formattedAmount} USD u dirto ${recipient}.`
        : input.scenario === 'FAILED_INSUFFICIENT'
          ? 'Waan ka xunnahay, hadhaagaaga kuguma filna hawlgalkan.'
          : input.scenario === 'FAILED_WRONG_PIN'
            ? 'PIN-ka aad gelisay waa khalad. Fadlan dib u hubi.'
            : input.scenario === 'PENDING_NETWORK'
              ? 'Codsigaaga waa la socodsiiyaa. Fadlan sug fariinta xaqiijinta.'
              : 'Network timeout: no final USSD response received.',
    timestamp: nowIso(),
    outcome:
      input.scenario === 'SUCCESS'
        ? 'OK'
        : input.scenario === 'UNKNOWN_TIMEOUT' || input.scenario === 'PENDING_NETWORK'
          ? 'WARNING'
          : 'FAILED',
  });

  // Step 7: Verify final network result
  if (input.scenario === 'SUCCESS') {
    trace.push({
      stepNumber: 7,
      label: 'Verify final response',
      sent: null,
      prompt: 'Matched verified eDahab success wording ("Waad ku guulaysatay"). Marked Successful.',
      timestamp: nowIso(),
      outcome: 'OK',
    });
    return {
      scenario: input.scenario,
      status: 'SUCCESSFUL',
      finalResponse: `Waad ku guulaysatay inaad $${formattedAmount} USD u dirto ${recipient}.`,
      trace,
      blockedBySafety: false,
    };
  }

  if (input.scenario === 'FAILED_INSUFFICIENT') {
    trace.push({
      stepNumber: 7,
      label: 'Verify final response',
      sent: null,
      prompt: 'Detected insufficient balance response. Marked Failed.',
      timestamp: nowIso(),
      outcome: 'FAILED',
    });
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: 'Waan ka xunnahay, hadhaagaaga kuguma filna hawlgalkan.',
      trace,
      blockedBySafety: false,
    };
  }

  if (input.scenario === 'FAILED_WRONG_PIN') {
    trace.push({
      stepNumber: 7,
      label: 'Verify final response',
      sent: null,
      prompt: 'Detected invalid PIN response. Marked Failed (PIN value suppressed).',
      timestamp: nowIso(),
      outcome: 'FAILED',
    });
    return {
      scenario: input.scenario,
      status: 'FAILED',
      finalResponse: 'PIN-ka aad gelisay waa khalad. Fadlan dib u hubi.',
      trace,
      blockedBySafety: false,
    };
  }

  if (input.scenario === 'PENDING_NETWORK') {
    trace.push({
      stepNumber: 7,
      label: 'Verify final response',
      sent: null,
      prompt: 'Network reported pending processing. Auto-retry locked until carrier confirmation.',
      timestamp: nowIso(),
      outcome: 'WARNING',
    });
    return {
      scenario: input.scenario,
      status: 'AWAITING_USSD',
      finalResponse: 'Codsigaaga waa la socodsiiyaa. Fadlan sug fariinta xaqiijinta.',
      trace,
      blockedBySafety: false,
    };
  }

  trace.push({
    stepNumber: 7,
    label: 'Verify final response',
    sent: null,
    prompt: 'No verifiable final USSD message received. Marked Unknown; auto-retry blocked.',
    timestamp: nowIso(),
    outcome: 'WARNING',
  });
  return {
    scenario: input.scenario,
    status: 'UNKNOWN',
    finalResponse: 'USSD session timed out before confirmation. Do not auto-retry.',
    trace,
    blockedBySafety: false,
  };
}
