import {
  BalanceCurrency,
  DEFAULT_ALLOWED_SENDERS,
  ParsedSmsResult,
} from './types';

/**
 * Smart dynamic SMS parser for eDahab Service-Dollar exchange messages.
 * Mirrors the Kotlin `EdahabSmsParser` shipped in the Android project bundle.
 *
 * Strictly separates:
 *  - A. Exchanged amount in USD (`exchangedUsd`) -> ALWAYS used for USSD transfer
 *  - B. Equivalent amount in Somaliland Shilling (`equivalentShilling`)
 *  - C. Remaining account balance in USD (`usdBalance`, only if balanceCurrency === 'USD')
 *  - D. Remaining account balance in Shilling (never treated as USD)
 */

const USD_UNIT = '(?:USD|US\\$|Dollar|Doolar|Doollar|\\$)';
const SLSH_UNIT = '(?:Shilling|Shilin|Shilings|SLSH|Somaliland\\s+Shilling|Sh\\.?)';

export function parseLocalizedNumber(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function isSenderAllowed(sender: string, allowedList: string[] = DEFAULT_ALLOWED_SENDERS): boolean {
  const normalized = sender.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) return false;
  return allowedList.some((allowed) => {
    const target = allowed.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    return normalized === target || normalized.includes(target) || target.includes(normalized);
  });
}

function extractTixTimestamp(tix: string): string | null {
  // Expected format: EF261219.1103.77157647 -> YYMMDD.HHMM
  const match = /^[A-Z]{2,4}(\d{2})(\d{2})(\d{2})\.(\d{2})(\d{2})\./i.exec(tix);
  if (!match) return null;
  const [, yy, mm, dd, hh, min] = match;
  const month = Number(mm);
  const day = Number(dd);
  const hour = Number(hh);
  const minute = Number(min);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }
  const isoCandidate = `20${yy}-${mm}-${dd}T${hh}:${min}:00`;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : isoCandidate;
}

function detectBalance(text: string): {
  balanceAmount: number | null;
  balanceCurrency: BalanceCurrency;
  usdBalance: number | null;
} {
  // Matches: "Hadhaagaaga waa: 1.39 Dollar." or "Haraagaagu waa 2,393,445.8 Shilling."
  const balancePattern = new RegExp(
    `(?:hadhaag(?:aaga|aagu|aga)|haraag(?:aaga|aagu|aga)|balance)\\s*(?:waa|:|is)?\\s*:?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(${USD_UNIT}|${SLSH_UNIT})?`,
    'i',
  );
  const match = balancePattern.exec(text);
  if (!match) {
    return { balanceAmount: null, balanceCurrency: 'UNAVAILABLE', usdBalance: null };
  }

  const amount = parseLocalizedNumber(match[1]);
  const rawUnit = (match[2] ?? '').trim();

  if (amount === null || !rawUnit) {
    return { balanceAmount: amount, balanceCurrency: 'UNAVAILABLE', usdBalance: null };
  }

  const isUsd = new RegExp(`^${USD_UNIT}$`, 'i').test(rawUnit);
  const isSlsh = new RegExp(`^${SLSH_UNIT}$`, 'i').test(rawUnit);

  if (isUsd) {
    return { balanceAmount: amount, balanceCurrency: 'USD', usdBalance: amount };
  }
  if (isSlsh) {
    // CRITICAL SAFETY RULE: Never treat a Shilling balance as USD balance.
    return { balanceAmount: amount, balanceCurrency: 'SLSH', usdBalance: null };
  }

  return { balanceAmount: amount, balanceCurrency: 'UNAVAILABLE', usdBalance: null };
}

export interface ParseSmsOptions {
  strictSender?: boolean;
  allowedSenders?: string[];
  existingTixSet?: Set<string>;
}

export function parseEdahabSms(
  rawSms: string,
  sender: string = 'eDahab',
  options: ParseSmsOptions = {},
): ParsedSmsResult {
  const warnings: string[] = [];
  const normalizedSms = rawSms.replace(/\r?\n/g, ' ').replace(/\s{2,}/g, ' ').trim();

  // 0. Explicitly block Active Key messages (e.g. ACT-20271220-D-749F4905ACABCA8F)
  // so license codes can never be confused with an eDahab exchange transfer.
  if (/\bACT-\d{8}-[DA]-[A-F0-9]{16}\b/i.test(normalizedSms)) {
    return {
      valid: false,
      errorCode: 'MALFORMED_STRUCTURE',
      errorMessage:
        'SMS-kan waa Active Key (ACT-...) ee ma aha SMS sarrif Dollar. Dialer lama garaacayo — geli qaybta Activation.',
      sender,
      warnings,
      rawSms,
    };
  }

  if (!normalizedSms || normalizedSms.length < 20) {
    return {
      valid: false,
      errorCode: 'MALFORMED_STRUCTURE',
      errorMessage: 'Message is empty or too short to be an eDahab exchange confirmation.',
      sender,
      warnings,
      rawSms,
    };
  }

  // 1. Optional sender filter
  if (options.strictSender && !isSenderAllowed(sender, options.allowedSenders)) {
    return {
      valid: false,
      errorCode: 'SENDER_REJECTED',
      errorMessage: `Sender "${sender || 'Unknown'}" is not in the allowed eDahab sender list.`,
      sender,
      warnings,
      rawSms,
    };
  }

  // 2. Verify exchange phrasing exists (reject personal SMS)
  const hasExchangeKeywords = /(?:sarrif|sarif|exchange)/i.test(normalizedSms) && /(?:tix|ref)/i.test(normalizedSms);
  if (!hasExchangeKeywords) {
    return {
      valid: false,
      errorCode: 'MALFORMED_STRUCTURE',
      errorMessage: 'Message does not contain valid eDahab exchange wording (Tix + sarrif/sarif).',
      sender,
      warnings,
      rawSms,
    };
  }

  // 3. Extract dynamic TIX reference (supports EF, EE, and other valid uppercase prefixes)
  const tixRegex = /\b(?:Tix|Ref)\s*:?\s*([A-Z]{2,4}\d{6}\.\d{4}\.\d{5,12}|[A-Z]{2,4}[A-Z0-9.-]{8,24})\b/i;
  const tixMatch = tixRegex.exec(normalizedSms);
  if (!tixMatch) {
    return {
      valid: false,
      errorCode: 'MISSING_TIX',
      errorMessage: 'No structurally valid transaction reference (TIX) found.',
      sender,
      warnings,
      rawSms,
    };
  }

  const tix = tixMatch[1].replace(/[.,;:]+$/, '').toUpperCase();
  const prefixMatch = /^([A-Z]{2,4})/.exec(tix);
  if (!prefixMatch || tix.length < 10) {
    return {
      valid: false,
      errorCode: 'INVALID_TIX',
      errorMessage: `Extracted TIX "${tix}" failed structural validation.`,
      sender,
      warnings,
      rawSms,
    };
  }
  const tixPrefix = prefixMatch[1];

  // 4. Duplicate check if caller supplied processed TIX set
  if (options.existingTixSet && options.existingTixSet.has(tix)) {
    return {
      valid: false,
      errorCode: 'DUPLICATE_TIX',
      errorMessage: `Transaction ${tix} has already been processed. Duplicate transfers are blocked.`,
      sender,
      tix,
      tixPrefix,
      warnings,
      rawSms,
    };
  }

  // 5. Extract ONLY the exchanged amount section (before "Hadhaagaaga" / balance sentence)
  const bodyWithoutBalance = normalizedSms.split(/(?:hadhaag|haraag|balance)/i)[0] ?? normalizedSms;

  // Pattern A: "lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling"
  const usdFirstRegex = new RegExp(
    `(?:lacag\\s+dhan|amount)?\\s*([\\d,]+(?:\\.\\d+)?)\\s*${USD_UNIT}\\s*(?:oo\\s+u\\s+dhiganta|equivalent\\s+to|=)\\s*([\\d,]+(?:\\.\\d+)?)\\s*${SLSH_UNIT}`,
    'i',
  );
  // Pattern B: "lacag dhan 11,050 Shilling oo u dhiganta 1 Dollar"
  const slshFirstRegex = new RegExp(
    `(?:lacag\\s+dhan|amount)?\\s*([\\d,]+(?:\\.\\d+)?)\\s*${SLSH_UNIT}\\s*(?:oo\\s+u\\s+dhiganta|equivalent\\s+to|=)\\s*([\\d,]+(?:\\.\\d+)?)\\s*${USD_UNIT}`,
    'i',
  );

  let exchangedUsd: number | null = null;
  let equivalentShilling: number | null = null;

  const usdFirstMatch = usdFirstRegex.exec(bodyWithoutBalance);
  const slshFirstMatch = slshFirstRegex.exec(bodyWithoutBalance);

  if (usdFirstMatch) {
    exchangedUsd = parseLocalizedNumber(usdFirstMatch[1]);
    equivalentShilling = parseLocalizedNumber(usdFirstMatch[2]);
  } else if (slshFirstMatch) {
    equivalentShilling = parseLocalizedNumber(slshFirstMatch[1]);
    exchangedUsd = parseLocalizedNumber(slshFirstMatch[2]);
  } else {
    // Fallback: single USD amount strictly in the exchange clause (never balance clause)
    const fallbackUsd = new RegExp(`([\\d,]+(?:\\.\\d+)?)\\s*${USD_UNIT}`, 'gi');
    const matches = Array.from(bodyWithoutBalance.matchAll(fallbackUsd));
    if (matches.length === 1) {
      exchangedUsd = parseLocalizedNumber(matches[0][1]);
      warnings.push('Equivalent Shilling amount was not present; parsed USD exchange value only.');
    } else if (matches.length > 1) {
      return {
        valid: false,
        errorCode: 'AMBIGUOUS_AMOUNT',
        errorMessage: 'Multiple USD figures detected in exchange clause. Refusing to guess transfer amount.',
        sender,
        tix,
        tixPrefix,
        warnings,
        rawSms,
      };
    }
  }

  if (exchangedUsd === null || exchangedUsd <= 0) {
    return {
      valid: false,
      errorCode: 'MISSING_USD_AMOUNT',
      errorMessage: 'Could not extract a positive exchanged USD amount (balance values are excluded).',
      sender,
      tix,
      tixPrefix,
      warnings,
      rawSms,
    };
  }

  // 6. Extract customer full name & phone number
  // Example: "u sarriftay MAXAMUUD C/RAXMAAN X.NUUR MAXAMED (659172337)."
  const customerRegex = /(?:u\s+sar+iftay|for|to|macmiilka)\s+([A-Za-z][A-Za-z0-9/'.\-\s]{2,70}?)\s*\(\s*(\+?\d{6,15})\s*\)/i;
  const customerMatch = customerRegex.exec(bodyWithoutBalance);
  if (!customerMatch) {
    return {
      valid: false,
      errorCode: 'MISSING_CUSTOMER',
      errorMessage: 'Customer full name and phone number in parentheses could not be extracted.',
      sender,
      tix,
      tixPrefix,
      exchangedUsd,
      equivalentShilling,
      warnings,
      rawSms,
    };
  }

  const customerName = customerMatch[1].replace(/\s+/g, ' ').trim();
  const customerPhone = customerMatch[2].replace(/^\+/, '').trim();

  // 7. Extract account balance separately (strict USD vs SLSH separation)
  const { balanceAmount, balanceCurrency, usdBalance } = detectBalance(normalizedSms);
  if (balanceCurrency === 'SLSH') {
    warnings.push('Account balance is in Somaliland Shilling. Stored as SLSH; USD balance set to unavailable.');
  } else if (balanceCurrency === 'UNAVAILABLE') {
    warnings.push('No recognizable account balance found in SMS. Stored as unavailable.');
  }

  // Sanity guard: if USD exchanged > 10000 warn operator to review
  if (exchangedUsd >= 5000) {
    warnings.push(`High USD exchange value ($${exchangedUsd.toFixed(2)}). Verify before final confirmation.`);
  }

  return {
    valid: true,
    sender,
    tix,
    tixPrefix,
    smsTimestamp: extractTixTimestamp(tix),
    exchangedUsd,
    equivalentShilling,
    customerName,
    customerPhone,
    balanceAmount,
    balanceCurrency,
    usdBalance,
    warnings,
    rawSms,
  };
}

export const SAMPLE_SMS_PRESETS = [
  {
    id: 'example-a',
    label: 'Example A (EF · USD balance)',
    sender: 'eDahab',
    text: 'Tix: EF261219.1103.77157647. Waxaad lacag dhan 1 Dollar oo u dhiganta 10,950 Shilling u sarriftay MAXAMUUD C/RAXMAAN X.NUUR MAXAMED (659172337). Hadhaagaaga waa: 1.39 Dollar.',
  },
  {
    id: 'example-b',
    label: 'Example B (EE · SLSH balance)',
    sender: 'eDahab',
    text: 'Tix: EE261216.1347.99970098. Waxaad lacag dhan 11,050 Shilling oo u dhiganta 1 Dollar u sarriftay CABDIRISAAQ CALI SICIID (657731126). Hadhaagaaga waa: 2,393,445.8 Shilling.',
  },
  {
    id: 'decimal-usd',
    label: 'Decimal USD (EX · $12.75)',
    sender: 'Service-Dollar',
    text: 'Tix: EX261219.1422.88412093. Waxaad lacag dhan 12.75 Dollar oo u dhiganta 139,612.5 Shilling u sarriftay FAYSAL AXMED WARSAME (659334411). Hadhaagaaga waa: 248.60 Dollar.',
  },
  {
    id: 'slsh-first-large',
    label: 'SLSH-first ($45.50)',
    sender: 'eDahab',
    text: 'Tix: ED261219.1610.33109482. Waxaad lacag dhan 502,775 Shilling oo u dhiganta 45.5 Dollar u sarriftay HODAN MAXAMED JAAMAC (657112299). Hadhaagaaga waa: 1,142,800 Shilling.',
  },
  {
    id: 'malformed',
    label: 'Malformed / incomplete SMS',
    sender: 'eDahab',
    text: 'Tix: EF261219. Waxaad lacag u sarriftay qof aan la aqoon. Mahadsanid.',
  },
  {
    id: 'personal',
    label: 'Personal unrelated SMS',
    sender: '+252659123456',
    text: 'Asc walal, goorma ayad imaanaysaa xafiiska maanta? Fadlan ii soo wac.',
  },
];
