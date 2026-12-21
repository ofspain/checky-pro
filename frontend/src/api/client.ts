import { createAuthClient, createNotificationsClient, createOidcClient, createPaymentsClient } from '@themistra/api-client';
import type { RateLimitNoticeState } from './rateLimitNotice';
import type { SessionBoundary } from './sessionBoundary';

/** The `security: []` operations of contracts/api/auth.yaml: sent without a bearer, and never renewed on 401. */
export const AUTH_PUBLIC_OPERATIONS: ReadonlySet<string> = new Set([
  'POST /accounts',
  'POST /accounts/verify-email',
  'POST /accounts/resend-verification',
  'POST /accounts/password-reset-request',
  'POST /accounts/password-reset',
]);

/**
 * Bearer-backed operations whose 401 means **"the credential in the body was rejected"**, not "the session is
 * over" (T67).
 *
 * **IT IS NOT A SECOND `AUTH_PUBLIC_OPERATIONS`, AND THAT DISTINCTION IS THE POINT.** A public operation has
 * two properties fused: it is sent with no bearer, AND its 401 never renews. `POST /accounts/me/mfa/totp/confirm`
 * needs the second without the first. It carries the tab's token like any authenticated call; what differs is
 * that the caller also presented a SECOND, independent credential - a TOTP code, in the body - and the server's
 * 401 is its verdict on that code. `auth/MfaExceptionHandler.java:51-58` says so in the backend's own words:
 * "401 here means 'the second credential was rejected,' not 'not logged in'".
 *
 * **WHY THE SCREEN CANNOT OWN THIS.** `spec/frontend/agents.md:64` is LOCKED: "The client boundary owns
 * single-flight 401 renewal ... Screens do not reimplement them." A screen catching this 401 and suppressing
 * the sign-out would be exactly that reimplementation. So the declaration lives here and the mechanism lives
 * in the boundary; the screen sees `response.ok` and nothing else.
 *
 * **MEMBERSHIP HERE IS NECESSARY AND NOT SUFFICIENT.** The boundary also requires that the 401 carry no
 * `WWW-Authenticate` challenge, because an expired token produces a 401 on this very path too. See
 * `sessionBoundary.ts`'s `isFinal401` for the measurement that settles it. A reader adding an entry here
 * should read that function first: this list declares which operations MAY have a final 401, never which
 * responses are one.
 */
export const AUTH_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set([
  'POST /accounts/me/mfa/totp/confirm',
  /*
   * TASK 71, AND THE FIRST NON-POST IN THIS SET. `DELETE /accounts/me/mfa/totp` carries the account
   * holder's password AND a live TOTP code in its body (R12), so a 401 from it is a verdict on THAT
   * credential and not on the tab's session.
   *
   * **MEASURED, NOT INFERRED** (T71 Phase 4, against the running local stack on 2026-12-05). A wrong
   * password answers `400` with `problem+json` `current-password-mismatch`; a WRONG CODE ANSWERS `401`
   * with `problem+json` `mfa-invalid-code` AND NO `WWW-Authenticate`; a malformed bearer on the same path
   * answers `401` WITH `WWW-Authenticate: Bearer error="invalid_token"` and an empty body. Those are the
   * two shapes `isFinal401` separates, and they are exactly what T67's D1 said they were.
   *
   * Without this entry the boundary would renew on a mistyped digit, re-send, take the second 401 as
   * final, and end the tab's session - telling the visitor their session expired when what actually
   * happened is that they fat-fingered six numbers. The session is fine; the code was not.
   */
  'DELETE /accounts/me/mfa/totp',
  /*
   * TASK 72 (R13). `POST /accounts/me/mfa/recovery-codes` carries the same `PasswordAndTotpRequest` body
   * as the disable operation above, so its 401 is a verdict on the TOTP code in that body and not on the
   * tab's session.
   *
   * MEASURED against the running stack on 2026-12-07, with a freshly enrolled account:
   *   - wrong code      -> 401 `…/problems/mfa-invalid-code`, NO `www-authenticate`
   *   - wrong password  -> 400 `…/problems/current-password-mismatch`
   *   - blank/missing code -> 400 `…/problems/validation-error`  (so a 400 here is AMBIGUOUS, which is
   *     why the screen reads the problem `type` on that branch rather than mapping the status alone)
   *   - not enrolled, right password -> 404 `…/problems/mfa-not-enrolled`
   *
   * The absent challenge header is what makes this entry take effect: `isFinal401` is membership AND no
   * `www-authenticate`, so a 401 carrying `Bearer error="invalid_token"` still renews, as it must.
   *
   * Without this entry a mistyped digit would renew, re-send, take the second 401 as final and end the
   * tab's session - and here the cost is worse than on the disable path, because the visitor is mid-way
   * through replacing the only copy of ten single-use secrets.
   */
  'POST /accounts/me/mfa/recovery-codes',
]);

export type AuthApi = ReturnType<typeof createAuthClient>;

/**
 * The `security: []` operations of contracts/api/oidc.yaml.
 *
 * One entry, and the asymmetry with the auth client is the point. `POST /oauth2/token` carries no bearer
 * because `checky-spa` is a public client whose PKCE verifier is its only proof, so a 401 on it is final and
 * renewing would be circular - renewal is itself an authorize-and-exchange. `GET /userinfo` is the opposite:
 * it is the first authenticated operation in that contract, it carries the tab's token, and its 401 is
 * exactly the signal the boundary exists to act on.
 */
export const OIDC_PUBLIC_OPERATIONS: ReadonlySet<string> = new Set(['POST /oauth2/token']);

export type OidcApi = ReturnType<typeof createOidcClient>;

/** The auth-service client behind the tab's session boundary; screens call the backend through this, never directly.
 * Production wiring passes the tab's rate-limit notice; it is optional only so callers without one keep working.
 * Any further generated client (payments, notifications) takes the same notice and registers it first, as here, or it
 * loses R23's copy. */
export function createAuthApi(boundary: SessionBoundary, rateLimit?: RateLimitNoticeState): AuthApi {
  const client = createAuthClient();
  // Registered first on purpose: openapi-fetch runs onResponse in reverse registration order, so the notice runs
  // last and sees the final response, including a 429 on the session boundary's re-send after a renewal.
  if (rateLimit) client.use(rateLimit.middleware);
  client.use(boundary.middleware(AUTH_PUBLIC_OPERATIONS, AUTH_FINAL_401_OPERATIONS));
  return client;
}

/**
 * The auth-service client for a PUBLIC surface: no session boundary, because there is no session.
 *
 * **WHY THIS EXISTS AT ALL** (task 43, D4). `createAuthApi` needs a `SessionBoundary`, and a boundary is the
 * tab's single in-flight renewal (R21, L18) - "one per tab", built from the tab's tokens and its re-auth
 * hook. A registration screen has neither: `POST /accounts` is in `AUTH_PUBLIC_OPERATIONS`, so it is sent
 * with no bearer and its 401 never renews, which means the boundary's entire contribution to such a call is
 * to do nothing. Nothing in production constructs a boundary yet either (`auth/cleanReauth.ts` says so in
 * its own words, OQ-T33-2), so the alternative was a screen hand-writing an inert implementation of a
 * security interface and a reader having to compare it with the real one to see that it was inert.
 *
 * The rate-limit notice is still installed, because a public operation is exactly the kind that gets a 429
 * (R23) and that copy is the visitor's only explanation.
 *
 * It is NOT for protected operations. A caller that reaches a `security`-bearing path through this client
 * sends it without a token and gets a 401 that nothing renews - which is why the one line of middleware here
 * is the rate-limit notice and the public-operations set is not passed to anything: there is no boundary to
 * pass it to, and every operation on this client is treated as public by construction.
 */
export function createPublicAuthApi(rateLimit?: RateLimitNoticeState): AuthApi {
  const client = createAuthClient();
  if (rateLimit) client.use(rateLimit.middleware);
  return client;
}

/** The SAS protocol client behind the same session boundary, for the one protocol operation that needs a bearer.
 *
 * A deliberate mirror of `createAuthApi`, down to the middleware order, and mirrored rather than generalised on
 * purpose: two factories that differ only in their contract and their public-operations set can be compared at a
 * glance, and two that differ in registration order cannot. The comment above applies here unchanged - the notice
 * is registered first so it runs last and sees the final response.
 *
 * Until `/userinfo` was documented this had no reason to exist: `POST /oauth2/token` is public, so the OIDC client
 * needed no boundary at all. */
export function createOidcApi(boundary: SessionBoundary, rateLimit?: RateLimitNoticeState): OidcApi {
  const client = createOidcClient();
  if (rateLimit) client.use(rateLimit.middleware);
  // NO final-401 set here, and the asymmetry is deliberate rather than an omission (T67). The paragraph above
  // explains why these two factories are mirrored rather than generalised, so a silent divergence would read
  // as an oversight. `oidc.yaml` declares two operations: `POST /oauth2/token`, which is public and whose 401
  // is already final for the reason given above, and `GET /userinfo`, whose 401 is the resource server
  // rejecting the tab's token - the one signal the boundary exists to act on. Neither presents a second
  // credential in a body, so there is nothing here for the set to name.
  client.use(boundary.middleware(OIDC_PUBLIC_OPERATIONS));
  return client;
}

/** Every payments operation is `[MERCHANT]` (`contracts/api/payments.yaml`), so none is sent without a bearer. */
export const PAYMENTS_PUBLIC_OPERATIONS: ReadonlySet<string> = new Set();

/** None carries a second credential in its body, so every payments 401 is the session's and renews (T98 D2). */
export const PAYMENTS_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set();

export type PaymentsApi = ReturnType<typeof createPaymentsClient>;

/** The payment-service client behind the tab's session boundary (T98 D2). A mirror of `createAuthApi`, down to the
 * middleware order: the rate-limit notice is registered first so it runs last and sees the final response. */
export function createPaymentsApi(boundary: SessionBoundary, rateLimit?: RateLimitNoticeState): PaymentsApi {
  const client = createPaymentsClient();
  if (rateLimit) client.use(rateLimit.middleware);
  client.use(boundary.middleware(PAYMENTS_PUBLIC_OPERATIONS, PAYMENTS_FINAL_401_OPERATIONS));
  return client;
}

/** notifications.yaml has no `security: []` operation: both are bearer-backed (T123 D1). */
export const NOTIFICATIONS_PUBLIC_OPERATIONS: ReadonlySet<string> = new Set();
/** No notification-service 401 is a credential verdict: every one renews, as every 401 did before T67. */
export const NOTIFICATIONS_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set();

export type NotificationsApi = ReturnType<typeof createNotificationsClient>;

/** The notification-service client behind the tab's session boundary (T123 D1), a mirror of `createPaymentsApi`. */
export function createNotificationsApi(boundary: SessionBoundary, rateLimit?: RateLimitNoticeState): NotificationsApi {
  const client = createNotificationsClient();
  if (rateLimit) client.use(rateLimit.middleware);
  client.use(boundary.middleware(NOTIFICATIONS_PUBLIC_OPERATIONS, NOTIFICATIONS_FINAL_401_OPERATIONS));
  return client;
}
