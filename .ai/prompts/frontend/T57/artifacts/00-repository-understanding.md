<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T57 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Produces** | `artifacts/00-repository-understanding.md` |

**Task text (verbatim, `spec/frontend/tasks.md:106`):**
> **No client breach lookup.** The client never calls a breach-range service. Verifies
> `noClientSideBreachLookup`. Cites R17.

**R17, clause 2:** *"The SPA SHALL NOT perform a client-side breach lookup."* (clause 1 is T56's, parked)

---

## 1 · The exact shape to forbid, read from the server that performs it

`BreachCheckClient` (`services/auth/.../authn/BreachCheckClient.java:44-59`) does the Have I Been Pwned
**k-anonymity range lookup**:

1. `sha1UppercaseHex(rawPassword)` — **SHA-1**, uppercase hex
2. `prefix = sha1.substring(0, 5)`
3. `GET {urlPrefix}/{prefix}` — the range API
4. `responseContainsSuffix(responseBody, suffix)` — the remaining 35 chars

So "a breach-range service" means that four-step shape. Any one of the four appearing client-side is the
violation; the network call is only the third step.

## 2 · Measured: every forbidden shape is ABSENT today

Across `frontend/src`, production files only (`.test.` excluded):

| Needle | Hits |
|---|---|
| `sendBeacon`, `EventSource`, `WebSocket`, `new Image`, `import(` | **0** each |
| `SHA-1`, `sha1` | **0** |
| `pwned`, `haveibeenpwned` | **0** |
| `script` | 10 — **all in prose** (`description`, `subscription`, `javascript:`), none a `<script>` |

**So T57's criterion is VACUOUSLY TRUE, and that is the task** — T40's lesson in its own words. The work
is not to make the claim true; it is to make it **falsifiable**, so that adding any of these fails.

## 3 · What already forbids part of it, and what does not

**Already covered.** `lintRejectsHandWrittenBackendFetch` bans **exactly `fetch` and `XMLHttpRequest`**, as
globals and on seven window objects, **with no overrides** — oxlint-enforced, with positive controls for
the directive forms that would silence it. A breach lookup written with `fetch` is already impossible.

**Not covered — the real gap.** None of these is banned anywhere:

`navigator.sendBeacon` · `EventSource` · `WebSocket` · `new Image().src` · dynamic `import(url)` ·
injected `<script src>` / JSONP · a `<form action>` to a third party · `<link rel=prefetch>`

Each is a GET or POST to an arbitrary origin, and `sendBeacon` and `Image` are the two that need no
response at all — which is sufficient for exfiltration even though a range lookup needs the body back.

## 4 · The precise discriminator nobody has used yet

`crypto.subtle.digest` has **exactly one production caller**:

```
src/auth/pkce.ts:101   crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
```

**SHA-256, on the PKCE verifier** — required by RFC 7636 §4.2. HIBP requires **SHA-1**. So three claims
are available that are both true and narrow:

1. `subtle.digest` has one caller, and it is `pkce.ts`.
2. That call's algorithm is `SHA-256`; **`SHA-1` appears nowhere** in the client.
3. It hashes the **verifier**, never a password.

This is the single-caller pin pattern this project already uses (T23's `consumeAuthorizeState`, T35's
widening to three), aimed at the one primitive a breach lookup cannot do without.

## 5 · The strongest instrument available is behavioural, not a scan

A source scan cannot see what the source never names — T175's lesson, where `openapi-fetch` parsed a body
no scanned file mentioned. The stronger claim is **destination enumeration at runtime**: drive the three
flows that handle a password (registration, reset confirmation, change password), record every outbound
request, and assert that

- every destination is **same-origin** and in the declared auth path set, and
- the password reaches **nothing** but those.

The transport is already stubbed in every one of those suites, so the recording seam exists. This is the
claim a scan cannot make and the one R17 actually cares about.

## 6 · Surfaces worth naming

- **`src/pwa/serviceWorker.ts` is a 49-line stub** — a `declare const self` and no `fetch` handler. The
  caching policy in `apiRequestPolicy.ts` is pure path classification and originates nothing. It is a
  **future** surface, not a current channel; a tree-wide scan over `src/` reaches it, and the lint ban's
  seven window objects include `self`, which is a service worker's global.
- **L6's one exception** (`design.md:38-39`) is the notification stream (R59, O7), not built yet. Any
  destination allowlist must name it as the single permitted non-client call rather than pretend it will
  never exist.

## 7 · Conclusion

T57 is **unblocked and buildable**: no contract change, no requirement conflict, no owner decision needed
to start. Its difficulty is the opposite of T56's — the claim is already true, so every case must be
written so that it would **fail** if someone added a lookup, and the mutation harness is the only thing
that can show that.

**Phase 0 complete.** No code changed.
