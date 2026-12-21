import { useLocation } from 'react-router';
import { accessToken } from './accessToken';

/**
 * The signed-in visitor's roles, for deciding what to OFFER (R27, task 81). Never for deciding what is ALLOWED.
 *
 * **THE ONLY CLIENT-VISIBLE SOURCE.** Measured 2026-12-12 against the running stack: the access token's `roles`
 * claim is `["ADMIN"]`, `["COMPLIANCE"]`, `["MERCHANT"]`, or `[]` for a plain user (USER is implicit and never
 * listed). `/userinfo` returns `{sub}` only, the ID token carries no roles, and `AccountResponse` has no such
 * field. The claim is a contract claim (`contracts/api/token-claims.md:25`), which `design.md:182` lets the SPA
 * depend on, and it is neither PII nor verification state, which is all R20 keeps off the token.
 *
 * **DISPLAY-ONLY, SO NO SIGNATURE CHECK.** The SPA holds no key to check one with, and does not need to: every
 * admin operation is authorised by the server again (measured: ADMIN 200, COMPLIANCE and MERCHANT 403 on
 * `GET /admin/roles`). A forged token buys a link to screens whose every call fails.
 *
 * **READ PER CALL, NEVER HELD.** `accessToken.ts` asks that the token be copied nowhere, and roles derived from
 * it are a copy in all but name: a renewal re-resolves them (`token-claims.md:48`), and a cached set would keep
 * offering the area to someone who has lost it. Nothing here is stored, logged or kept at module scope.
 *
 * The second module in the tree that decodes a token. The first is `idTokenNonce.ts` (the nonce); the bound on
 * that set lives in `emailVerifiedClaimIsNotAccountState.test.ts`, which names both and what each reads.
 */
export function currentRoles(): readonly string[] {
  const roles = currentClaims()?.roles;
  if (!Array.isArray(roles)) return [];
  return roles.filter((entry): entry is string => typeof entry === 'string');
}

/**
 * T128 - R36: the signed-in account's UUID (the access token's `sub`), or null when there is none to read. For
 * checking that what the server sent is this account's, never for asking for it: the server scopes every read by the
 * same claim. The one permitted read of `sub` off a token (T30 forbids it everywhere else): compared, never shown or
 * stored. Read per call and never held, as the roles are.
 */
export function currentSubject(): string | null {
  const sub = currentClaims()?.sub;
  return typeof sub === 'string' && sub.trim() !== '' ? sub : null;
}

/** The one decoder of the access token. Null for no token, or one that cannot be read. */
function currentClaims(): Record<string, unknown> | null {
  const token = accessToken.current();
  if (!token) return null;
  const segments = token.split('.');
  if (segments.length !== 3) return null;
  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const binary = globalThis.atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
    // Through TextDecoder, as `idTokenNonce.ts` does: atob yields one char per byte, so a payload holding any
    // non-ASCII claim would otherwise reach JSON.parse as mojibake.
    const payload: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    return typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** Exact-case role membership. The token claim spells roles in uppercase; `admin` is not a role this service issues. */
export function hasRole(roles: readonly string[], roleName: string): boolean {
  return roles.includes(roleName);
}

/** R27's two roles, exactly as the claim spells them. Case matters: `admin` is not a role this service issues. */
export function canSeeAdminArea(roles: readonly string[]): boolean {
  return roles.includes('ADMIN') || roles.includes('COMPLIANCE');
}

/**
 * Whether to offer the admin area, re-read on EVERY navigation.
 *
 * **`useLocation()` IS THE POINT, NOT AN UNUSED READ.** The token changes without a render (a sibling tab's
 * renewal is a plain assignment), and the authenticated layout is pathless, so a router change alone does not
 * re-render it either: measured, zero renders across a navigation (T81 phase 4 §0). Subscribing to the location
 * makes the caller re-render, and so re-read, whenever the visitor moves. Between navigations the answer can be
 * one renewal old; T81 D6 records that, and the server refuses what a stale link would offer.
 */
export function useCanSeeAdminArea(): boolean {
  useLocation();
  return canSeeAdminArea(currentRoles());
}

/** T98 D1. Invoices are MERCHANT's alone (`payments.yaml`); exact case, as the claim spells it. */
export function canSeeInvoices(roles: readonly string[]): boolean {
  return roles.includes('MERCHANT');
}

/** Whether to offer the invoices, re-read on every navigation for the reason `useCanSeeAdminArea` gives. */
export function useCanSeeInvoices(): boolean {
  useLocation();
  return canSeeInvoices(currentRoles());
}
