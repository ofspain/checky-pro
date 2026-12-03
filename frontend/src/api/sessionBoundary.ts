import type { createAuthClient } from '@themistra/api-client';

/** The generated client's middleware shape, taken from the client so frontend needs no direct openapi-fetch dependency. */
export type Middleware = Parameters<ReturnType<typeof createAuthClient>['use']>[0];

/**
 * The client boundary's view of the session, supplied by the auth module.
 * `renew()` is silent re-authentication on the SAS session cookie (L3): it needs no current token, resolves with the
 * fresh access token (and makes `current()` return it), or rejects when the session can't be resumed.
 */
export interface SessionTokens {
  current(): string | null;
  renew(): Promise<string>;
}

/** Upper bound on one renewal, so a renewal that never settles can't hold every waiting call forever. */
export const RENEWAL_TIMEOUT_MS = 30_000;

/**
 * One per tab: every client's middleware shares this boundary's single in-flight renewal (R21, L18). Production wiring
 * creates exactly one and passes it to every client; a second boundary would run its own renewals.
 */
export interface SessionBoundary {
  /** Joins the renewal in flight, or starts exactly one. */
  renew(): Promise<string>;
  /**
   * Middleware for one generated client. `publicOperations` holds the contract's `security: []` operations as
   * `"<METHOD> <schemaPath>"`: they are sent without a bearer and their 401 never renews.
   *
   * `final401Operations` is the OTHER half of that pair, and T67 is why it exists. A public operation has two
   * properties bolted together - no bearer, and no renewal on 401 - and `POST /accounts/me/mfa/totp/confirm`
   * needs the second WITHOUT the first: it carries the tab's token, and its 401 means "the TOTP code in the
   * body was rejected", not "the session is over". Listed operations are still sent with a bearer; only the
   * meaning of their 401 changes, and only when the response looks like the application speaking rather than
   * the resource server (see `isFinal401`). Optional, so a caller with no such operation passes nothing.
   */
  middleware(publicOperations: ReadonlySet<string>, final401Operations?: ReadonlySet<string>): Middleware;
}

class RenewalTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Session renewal did not settle within ${timeoutMs} ms`);
    this.name = 'RenewalTimeoutError';
  }
}

/**
 * Creates the tab's session boundary.
 *
 * A protected request carries the current token. When it gets a 401, the request waits on the single shared renewal
 * and is then re-sent once with the new token. The re-send goes straight to the client's transport, bypassing every
 * middleware, so it can't loop, and a 401 on it is final. When renewal fails or times out, each waiting call gets its
 * original 401, and `onRenewalFailed` runs once for that renewal.
 */
export function createSessionBoundary(
  tokens: SessionTokens,
  onRenewalFailed: (reason: unknown) => void,
  options: { timeoutMs?: number } = {},
): SessionBoundary {
  const timeoutMs = options.timeoutMs ?? RENEWAL_TIMEOUT_MS;
  let inFlight: Promise<string> | null = null;

  function withTimeout(attempt: Promise<string>): Promise<string> {
    // A result that arrives after the timeout is ignored here (SessionTokens offers no cancellation), and must not
    // surface as an unhandled rejection. If it still updates current(), later requests simply use the newer token.
    attempt.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new RenewalTimeoutError(timeoutMs)), timeoutMs);
    });
    return Promise.race([attempt, timeout]).finally(() => clearTimeout(timer));
  }

  function renew(): Promise<string> {
    if (inFlight) return inFlight;
    const attempt = withTimeout(Promise.resolve().then(() => tokens.renew()))
      .catch((reason: unknown) => {
        // Scheduled, so a throwing hook can't affect the waiters; its error still surfaces as uncaught.
        queueMicrotask(() => onRenewalFailed(reason));
        throw reason;
      })
      .finally(() => {
        inFlight = null;
      });
    inFlight = attempt;
    return attempt;
  }

  function middleware(publicOperations: ReadonlySet<string>, final401Operations?: ReadonlySet<string>): Middleware {
    const pending = new Map<
      string,
      { clone: Request | null; tokenUsed: string | null; waitedOnFailedRenewal: boolean }
    >();
    const isPublic = (request: Request, schemaPath: string) => publicOperations.has(`${request.method} ${schemaPath}`);

    /**
     * Is THIS 401 the application rejecting a credential the caller put in the body, rather than the resource
     * server rejecting the tab's token? Two terms, and both are load-bearing.
     *
     * **THE OPERATION ALONE CANNOT ANSWER IT**, which is the whole reason this function exists rather than a
     * one-line `has()`. Two unrelated causes produce a 401 on `POST /accounts/me/mfa/totp/confirm`: a wrong
     * TOTP code, from a `@RestControllerAdvice` returning a problem document; and an expired access token,
     * from the resource-server filter, before the dispatcher is ever reached. An operation-keyed rule treats
     * them alike, so the moment a token expires mid-enrollment the visitor is told their code was not
     * accepted, types a freshly generated and perfectly live one, and is told the same thing again -
     * permanently. That is a worse failure than the wrong sign-out this parameter was added to prevent.
     *
     * **THE SECOND TERM IS A HEADER, AND THAT IS NOT AN OPTIMISATION.** T31 measured both shapes against the
     * running auth service on 2026-10-31 and recorded the result in
     * `profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:1917-1920`: a malformed bearer answers
     * `401` with an **empty body** and its detail in `WWW-Authenticate: Bearer error="invalid_token", ...`.
     * `token/SecurityChainsConfig.java:88` registers `oauth2ResourceServer` with no custom
     * `authenticationEntryPoint`, so that is Spring's default entry point answering, and it answers that way
     * for every bearer-backed path. Reading the BODY to tell the two apart would consume a stream the caller
     * then needs - `openapi-fetch` hands this middleware the live `Response`, and every screen parses its own
     * - so a header test keeps this function incapable of breaking an unrelated screen.
     *
     * **IT FAILS TOWARD THE OLD BEHAVIOUR.** An unlisted operation, or a 401 carrying a challenge, falls
     * through to renew, which is what every 401 did before this parameter existed. The new branch can only be
     * reached deliberately.
     */
    const isFinal401 = (request: Request, schemaPath: string, response: Response) =>
      final401Operations?.has(`${request.method} ${schemaPath}`) === true
      && !response.headers.has('www-authenticate');
    const setBearer = (request: Request, token: string | null) => {
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      else request.headers.delete('Authorization');
    };

    return {
      async onRequest({ request, schemaPath, id }) {
        if (isPublic(request, schemaPath)) return undefined;
        // Don't knowingly send a token that is being replaced. If that renewal fails, this request's 401 must not
        // start another one straight away: the failure has already been reported for this burst.
        let waitedOnFailedRenewal = false;
        if (inFlight) waitedOnFailedRenewal = await inFlight.then(() => false, () => true);
        const tokenUsed = tokens.current();
        setBearer(request, tokenUsed);
        let clone: Request | null = null;
        try {
          clone = request.clone();
        } catch {
          // An uncloneable body can't be re-sent; its 401 still drives the renewal.
        }
        pending.set(id, { clone, tokenUsed, waitedOnFailedRenewal });
        return request;
      },

      async onResponse({ request, response, schemaPath, id, options: clientOptions }) {
        const entry = pending.get(id);
        pending.delete(id);
        if (!entry || response.status !== 401 || isPublic(request, schemaPath)) return response;
        // T67. Before any renewal: a 401 that is the application rejecting a body credential is FINAL, and is
        // handed back to the caller untouched. Placed after the public check rather than before it so the two
        // sets cannot overlap in effect - a public operation's 401 was already final, and listing one here
        // would be a contradiction a reader should not have to resolve.
        if (isFinal401(request, schemaPath, response)) return response;

        // A different current token means a renewal already completed after this request was sent.
        if (entry.tokenUsed === tokens.current()) {
          if (entry.waitedOnFailedRenewal) return response;
          try {
            await renew();
          } catch {
            return response;
          }
        }
        if (!entry.clone) return response;
        setBearer(entry.clone, tokens.current());
        // Straight to the transport: no middleware sees the re-send, and a transport rejection here reaches the caller
        // directly, not onError. createAuthClient() sets no init extensions, so the single argument is complete.
        return clientOptions.fetch(entry.clone);
      },

      onError({ id }) {
        pending.delete(id);
        return undefined;
      },
    };
  }

  return { renew, middleware };
}
