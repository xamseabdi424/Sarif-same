import { QaTestResult, TransactionRecord } from './types';
import { parseEdahabSms } from './smsParser';
import {
  decryptSecret,
  encryptSecret,
  generateSignedActiveKey,
  getOrCreateDeviceId,
  verifyActivationKeys,
  verifySecretMatch,
} from './crypto';
import { canSafelyRetry, runUssdWorkflow } from './ussdEngine';
import { exportTransactionsToCsv } from './storage';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

/**
 * Executes all 17 QA tests defined in the SARIF SAME specification
 * directly against the live parser, crypto, duplicate guard, and USSD engine.
 */
export async function runFullQaSuite(): Promise<QaTestResult[]> {
  const results: QaTestResult[] = [];

  const runTest = async (
    id: number,
    name: string,
    category: QaTestResult['category'],
    fn: () => Promise<string> | string,
  ) => {
    const start = performance.now();
    try {
      const details = await fn();
      results.push({
        id,
        name,
        category,
        passed: true,
        durationMs: Number((performance.now() - start).toFixed(2)),
        details,
      });
    } catch (err) {
      results.push({
        id,
        name,
        category,
        passed: false,
        durationMs: Number((performance.now() - start).toFixed(2)),
        details: err instanceof Error ? err.message : String(err),
      });
    }
  };

  await runTest(1, 'EF TIX recognition', 'SMS Parser', () => {
    const r = parseEdahabSms(
      'Tix: EF261219.1103.77157647. Waxaad lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling u sarriftay MAXAMUUD C/RAXMAAN X.NUUR MAXAMED (659172337). Hadhaagaaga waa: 1.39 Dollar.',
      'eDahab',
      { strictSender: true },
    );
    assert(r.valid && r.tix === 'EF261219.1103.77157647' && r.tixPrefix === 'EF', 'Failed EF TIX extraction');
    return `Parsed ${r.tix} (prefix ${r.tixPrefix})`;
  });

  await runTest(2, 'EE TIX recognition', 'SMS Parser', () => {
    const r = parseEdahabSms(
      'Tix: EE261216.1347.99970098. Waxaad lacag dhan 11,050 Shilling oo u dhiganta 1 Dollar u sarriftay CABDIRISAAQ CALI SICIID (657731126). Hadhaagaaga waa: 2,393,445.8 Shilling.',
      'eDahab',
      { strictSender: true },
    );
    assert(r.valid && r.tix === 'EE261216.1347.99970098' && r.tixPrefix === 'EE', 'Failed EE TIX extraction');
    return `Parsed ${r.tix} (prefix ${r.tixPrefix})`;
  });

  await runTest(3, 'Other valid TIX prefixes (EX / ED)', 'SMS Parser', () => {
    const r = parseEdahabSms(
      'Tix: EX261219.1422.88412093. Waxaad lacag dhan 12.75 Dollar oo u dhiganta 139,612.5 Shilling u sarriftay FAYSAL AXMED WARSAME (659334411). Hadhaagaaga waa: 248.60 Dollar.',
      'Service-Dollar',
    );
    assert(r.valid && r.tixPrefix === 'EX', 'Failed EX prefix recognition');
    return `Accepted dynamic prefix ${r.tixPrefix} (${r.tix})`;
  });

  await runTest(4, 'Different USD amounts (integer & thousands)', 'Currency Safety', () => {
    const r = parseEdahabSms(
      'Tix: ED261219.1200.12345678. Waxaad lacag dhan 1,250 Dollar oo u dhiganta 13,687,500 Shilling u sarriftay AXMED NUUR (659100200). Hadhaagaaga waa: 90.00 Dollar.',
      'eDahab',
    );
    assert(r.valid && r.exchangedUsd === 1250 && r.equivalentShilling === 13687500, 'Amount separation failed');
    return `USD=${r.exchangedUsd}, SLSH=${r.equivalentShilling}`;
  });

  await runTest(5, 'Decimal USD values', 'Currency Safety', () => {
    const r = parseEdahabSms(
      'Tix: EF261219.1510.11223344. Waxaad lacag dhan 45.75 USD oo u dhiganta 500,962.5 Shilling u sarriftay SAAMIYA CALI (657445566). Hadhaagaaga waa: 18.25 USD.',
      'eDahab',
    );
    assert(r.valid && r.exchangedUsd === 45.75 && r.usdBalance === 18.25, 'Decimal USD parsing failed');
    return `Exchanged $${r.exchangedUsd}, Balance $${r.usdBalance}`;
  });

  await runTest(6, 'Different customer names (slashes, dots, spaces)', 'SMS Parser', () => {
    const r = parseEdahabSms(
      "Tix: EF261219.1103.77157647. Waxaad lacag dhan 2 Dollar oo u dhiganta 21,900 Shilling u sarriftay C/LLAAHI X.MAXAMED JAAMAC (659172337). Hadhaagaaga waa: 5.00 Dollar.",
      'eDahab',
    );
    assert(r.valid && r.customerName === 'C/LLAAHI X.MAXAMED JAAMAC', `Unexpected name: ${r.customerName}`);
    return `Extracted "${r.customerName}"`;
  });

  await runTest(7, 'Different customer phone numbers (+252 & local)', 'SMS Parser', () => {
    const r = parseEdahabSms(
      'Tix: EE261219.1105.55443322. Waxaad lacag dhan 3 Dollar oo u dhiganta 32,850 Shilling u sarriftay HODAN SICIID (+252659887766). Hadhaagaaga waa: 10 Dollar.',
      'eDahab',
    );
    assert(r.valid && r.customerPhone === '252659887766', `Unexpected phone: ${r.customerPhone}`);
    return `Normalized phone ${r.customerPhone}`;
  });

  await runTest(8, 'USD balance recognition', 'Currency Safety', () => {
    const r = parseEdahabSms(
      'Tix: EF261219.1103.77157647. Waxaad lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling u sarriftay MAXAMUUD C/RAXMAAN (659172337). Hadhaagaaga waa: 1.39 Dollar.',
      'eDahab',
    );
    assert(r.valid && r.balanceCurrency === 'USD' && r.usdBalance === 1.39, 'USD balance misclassified');
    return `Balance stored as USD $${r.usdBalance}`;
  });

  await runTest(9, 'Shilling balance rejected as USD balance', 'Currency Safety', () => {
    const r = parseEdahabSms(
      'Tix: EE261216.1347.99970098. Waxaad lacag dhan 11,050 Shilling oo u dhiganta 1 Dollar u sarriftay CABDIRISAAQ CALI SICIID (657731126). Hadhaagaaga waa: 2,393,445.8 Shilling.',
      'eDahab',
    );
    assert(r.valid && r.balanceCurrency === 'SLSH' && r.usdBalance === null && r.exchangedUsd === 1, 'SLSH leaked into USD balance');
    return `balanceCurrency=SLSH, usdBalance=null, transferUsd=$${r.exchangedUsd}`;
  });

  await runTest(10, 'Duplicate TIX prevention', 'Duplicate Guard', () => {
    const existing = new Set(['EF261219.1103.77157647']);
    const r = parseEdahabSms(
      'Tix: EF261219.1103.77157647. Waxaad lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling u sarriftay MAXAMUUD C/RAXMAAN (659172337). Hadhaagaaga waa: 1.39 Dollar.',
      'eDahab',
      { existingTixSet: existing },
    );
    assert(!r.valid && r.errorCode === 'DUPLICATE_TIX', 'Duplicate TIX was not rejected');
    return 'Blocked repeat processing of EF261219.1103.77157647';
  });

  await runTest(11, 'Invalid / personal SMS rejection', 'SMS Parser', () => {
    const r = parseEdahabSms('Asc walal, goorma ayad imaanaysaa xafiiska maanta?', '+252659123456', {
      strictSender: true,
    });
    assert(!r.valid, 'Personal SMS was mistakenly accepted');
    return `Rejected with code ${r.errorCode}`;
  });

  await runTest(12, 'Offline CSV export omits sensitive credentials', 'Storage', () => {
    const mockTx: TransactionRecord = {
      id: 't-1',
      tix: 'EF261219.1103.77157647',
      tixPrefix: 'EF',
      smsTimestamp: '2026-12-19T11:03:00',
      processedAt: '2026-12-19T11:03:05.000Z',
      sender: 'eDahab',
      customerName: 'TEST CUSTOMER',
      customerPhone: '659172337',
      forwardingPhone: '659884400',
      exchangedUsd: 1,
      equivalentShilling: 10950,
      balanceAmount: 1.39,
      balanceCurrency: 'USD',
      usdBalance: 1.39,
      rawSms: 'Tix: EF261219.1103.77157647',
      status: 'SUCCESSFUL',
      ussdCode: '10500#',
      ussdResponse: 'OK',
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      trace: [],
      source: 'TEST_SUITE',
    };
    const csv = exportTransactionsToCsv([mockTx]);
    assert(!/pin|active key|admin key|secret/i.test(csv), 'Credential columns leaked into CSV export');
    return 'Verified CSV contains ledger fields only (no PIN/keys)';
  });

  await runTest(13, 'AES-GCM PIN encryption & verification', 'Crypto', async () => {
    const blob = await encryptSecret('4829');
    assert(blob.ciphertext !== '4829' && !blob.ciphertext.includes('4829'), 'PIN stored in plaintext');
    const decrypted = await decryptSecret(blob);
    const match = await verifySecretMatch(blob, '4829');
    const mismatch = await verifySecretMatch(blob, '0000');
    assert(decrypted === '4829' && match && !mismatch, 'Encryption roundtrip failed');
    return 'AES-GCM 256-bit roundtrip verified; ciphertext opaque';
  });

  await runTest(14, 'USSD 10500# workflow & recipient guard', 'USSD Engine', () => {
    const ok = runUssdWorkflow({
      ussdCode: '10500#',
      forwardingPhone: '659884400',
      exchangedUsd: 12.5,
      customerPhone: '659172337',
      usdBalance: 99,
      hasAdminPin: true,
      requireManualFinalConfirm: false,
      scenario: 'SUCCESS',
    });
    const blocked = runUssdWorkflow({
      ussdCode: '10500#',
      forwardingPhone: '659884400',
      exchangedUsd: 12.5,
      customerPhone: '659172337',
      usdBalance: 99,
      hasAdminPin: true,
      requireManualFinalConfirm: false,
      scenario: 'SUCCESS',
      overrideRecipient: '659172337', // Customer phone should be blocked
    });
    assert(ok.status === 'SUCCESSFUL' && blocked.blockedBySafety, 'Recipient guard failed');
    return 'Allowed Forwarding Phone; blocked customer SMS phone override';
  });

  await runTest(15, 'Failed USSD network response handling', 'USSD Engine', () => {
    const r = runUssdWorkflow({
      ussdCode: '10500#',
      forwardingPhone: '659884400',
      exchangedUsd: 5,
      customerPhone: '659172337',
      usdBalance: 0.45,
      hasAdminPin: true,
      requireManualFinalConfirm: false,
      scenario: 'FAILED_INSUFFICIENT',
    });
    assert(r.status === 'FAILED' && !r.trace.some((t) => t.sent === '4829'), 'Failed response or PIN masking broken');
    return 'Classified FAILED cleanly; Admin PIN masked in trace';
  });

  await runTest(16, 'Unknown outcome locks automatic retry', 'USSD Engine', () => {
    const r = runUssdWorkflow({
      ussdCode: '10500#',
      forwardingPhone: '659884400',
      exchangedUsd: 25,
      customerPhone: '657112299',
      usdBalance: 200,
      hasAdminPin: true,
      requireManualFinalConfirm: false,
      scenario: 'UNKNOWN_TIMEOUT',
    });
    const guard = canSafelyRetry({
      id: 'u-1',
      tix: 'EF261219.0001.11111111',
      tixPrefix: 'EF',
      smsTimestamp: null,
      processedAt: new Date().toISOString(),
      sender: 'eDahab',
      customerName: 'TEST',
      customerPhone: '657112299',
      forwardingPhone: '659884400',
      exchangedUsd: 25,
      equivalentShilling: 273750,
      balanceAmount: 200,
      balanceCurrency: 'USD',
      usdBalance: 200,
      rawSms: 'Tix',
      status: r.status,
      ussdCode: '10500#',
      ussdResponse: r.finalResponse,
      failureReason: null,
      retryCount: 0,
      duplicateFlag: false,
      trace: r.trace,
      source: 'TEST_SUITE',
    });
    assert(r.status === 'UNKNOWN' && !guard.allowed, 'Unknown outcome allowed retry');
    return 'Marked UNKNOWN and blocked retry to prevent double send';
  });

  await runTest(17, 'Offline signed activation key verification', 'Crypto', async () => {
    const deviceId = getOrCreateDeviceId();
    const adminKey = 'QA-TEST-ADMIN-9911';
    const nextYear = new Date(Date.now() + 365 * 86400_000);
    const activeKey = await generateSignedActiveKey(adminKey, deviceId, nextYear, true);
    const ok = await verifyActivationKeys(adminKey, activeKey, deviceId);
    const wrongDevice = await verifyActivationKeys(adminKey, activeKey, 'SS-FFFF-FFFF-FFFF');
    assert(ok.valid && !wrongDevice.valid, 'Device-bound activation verification failed');
    return `Verified HMAC-SHA256 bound key (${deviceId}); rejected foreign device`;
  });

  return results;
}
