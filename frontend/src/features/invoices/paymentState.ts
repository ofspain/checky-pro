/**
 * T105 D1 - a payment's verification state, which is NOT an invoice's (`payments.yaml:374` against `:257`). The
 * invoice guard in `InvoicesScreen` would misread every one of these.
 */
export const PAYMENT_STATES = ['CREATED', 'WATCHING', 'SEEN', 'CONFIRMING', 'FINALIZED', 'ATTESTED', 'HELD'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];

/** The forward path, in `agents.md:73`'s order. HELD is not on it: it may be entered from any state (L8). */
export const FORWARD_PATH = ['CREATED', 'WATCHING', 'SEEN', 'CONFIRMING', 'FINALIZED', 'ATTESTED'] as const;
export type ForwardState = (typeof FORWARD_PATH)[number];

export function isPaymentState(value: unknown): value is PaymentState {
  return typeof value === 'string' && (PAYMENT_STATES as readonly string[]).includes(value);
}

/** The step names on the path. */
export const STEP_KEYS = {
  CREATED: 'paymentState.created',
  WATCHING: 'paymentState.watching',
  SEEN: 'paymentState.seen',
  CONFIRMING: 'paymentState.confirming',
  FINALIZED: 'paymentState.finalized',
  ATTESTED: 'paymentState.attested',
} as const;

/** The status line. FINALIZED says the receipt is still to come (`agents.md:75`); HELD is never "pending". */
/** T110 D1 (OQ-T110-1 a): how often an open, visible invoice re-reads itself and its payments. The notification stream
 * cannot drive this: it carries only `payment.seen` and `payment.finalized`, never ATTESTED, HELD or a reorg. */
export const REFRESH_INTERVAL_MS = 5000;

export const STATUS_KEYS = {
  ...STEP_KEYS,
  FINALIZED: 'paymentState.finalizedStatus',
  HELD: 'paymentState.held',
} as const;

/** T111 D3 (R56): HELD with no receipt - held before attestation, the contract's "null until attested" - reads the
 * neutral "On hold, no receipt issued", naming no reason. Every other state, receipt or not, keeps its words. */
export function statusKey(
  state: PaymentState,
  receiptUuid: string | null,
): (typeof STATUS_KEYS)[PaymentState] | 'paymentState.heldNoReceipt' {
  return state === 'HELD' && receiptUuid === null ? 'paymentState.heldNoReceipt' : STATUS_KEYS[state];
}
