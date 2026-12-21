import createClient from 'openapi-fetch';
import type { paths } from './generated/auth';
import type { paths as oidcPaths } from './generated/oidc';
import type { paths as paymentsPaths } from './generated/payments';
import type { paths as notificationsPaths } from './generated/notifications';

export type { components, operations, paths } from './generated/auth';
export type { components as oidcComponents, operations as oidcOperations, paths as oidcPaths } from './generated/oidc';
export type {
  components as paymentsComponents, operations as paymentsOperations, paths as paymentsPaths,
} from './generated/payments';
export type {
  components as notificationsComponents, operations as notificationsOperations, paths as notificationsPaths,
} from './generated/notifications';

/** The typed auth-service client, generated from contracts/api/auth.yaml (L6). Paths are relative, so every call goes
 * to the page's own origin and the edge routes it (L9). There is no base URL to configure and no env key (L10). */
export function createAuthClient() {
  return createClient<paths>({ baseUrl: '' });
}

/** The typed client for the SAS protocol endpoints the SPA calls, generated from contracts/api/oidc.yaml (L6, T20-D3).
 * Separate from the auth client because the two contracts are separate - SAS governs its own protocol surface, and
 * auth.yaml says so in its own description - not because the transport differs. It does not: same construction, same
 * relative paths, same origin, same absence of a base URL or env key (L9, L10).
 *
 * The token request is form-encoded, which needs no serializer here. openapi-fetch's stock body serializer encodes a
 * body as a form when the request carries `Content-Type: application/x-www-form-urlencoded`, and an explicitly passed
 * header overrides the JSON default it would otherwise apply. The caller sets that header; the comparison upstream is
 * `===`, so the value must be exactly that string. */
export function createOidcClient() {
  return createClient<oidcPaths>({ baseUrl: '' });
}

/** The typed payment-service client, generated from contracts/api/payments.yaml (L6, T98). A third contract, so a third
 * client; the transport is the same as the other two: relative paths, the page's own origin, the edge's `/api/v1` route
 * (L9), no base URL and no env key (L10). */
export function createPaymentsClient() {
  return createClient<paymentsPaths>({ baseUrl: '' });
}

/** The typed notification-service client, generated from contracts/api/notifications.yaml (L6, T123). A fourth contract,
 * so a fourth client, built the same way: relative paths, the page's own origin, the edge's `/notifications` route (L9),
 * no base URL and no env key (L10). It covers `GET /notifications/unread`. The stream is not a client call: it is L6's
 * one named exception (R59, O7), read by `frontend/src/features/notifications/notificationStream.ts`. */
export function createNotificationsClient() {
  return createClient<notificationsPaths>({ baseUrl: '' });
}

/**
 * THE PROBLEM-TYPE REGISTRY (T56). RFC 9457 discriminators, declared as an `enum` on
 * `ProblemDetail.type` in `contracts/api/auth.yaml` and mirrored here as runtime values, because
 * `openapi-typescript` emits types only and a screen has to compare against something at run time.
 *
 * **THEY LIVE HERE RATHER THAN IN `frontend/src` FOR A REASON.** Two scans forbid an absolute URL
 * anywhere in app source - `shellBuildsAndMounts`'s is a blanket `not.toMatch(/https?:\/\//)` with no
 * excusal - and narrowing a blanket security scan is more dangerous than the hole it would close. These
 * are contract vocabulary, not addresses: a problem type is an opaque identifier that is NEVER fetched,
 * the same category as the four W3C namespace URIs that `bundleContainsNoSecretEnvKeys`'s allowlist
 * already carries under the note "Names, not addresses". So they sit beside the generated types whose
 * contract they belong to, and the app-source rule stays absolute.
 *
 * The declared type is the generated literal union, so a value that drifts from the contract is a
 * compile error. The first draft of T56's amendment wrote these as `about:blank#…`; the server emits
 * neither, and a wrong discriminator fails QUIETLY because an unmatched type falls through to a generic
 * arm. `ProblemTypes.java` says never to change a published value.
 */
type ProblemTypeUri = NonNullable<
  import('./generated/auth').components['schemas']['ProblemDetail']['type']
>;

export const PROBLEM_VALIDATION_ERROR: ProblemTypeUri =
  'https://checky.pro/problems/validation-error';
export const PROBLEM_CURRENT_PASSWORD_MISMATCH: ProblemTypeUri =
  'https://checky.pro/problems/current-password-mismatch';
