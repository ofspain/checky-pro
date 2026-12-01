<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T57 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |

**Named suite:** `frontend/src/features/account/noClientSideBreachLookup.test.tsx`

**No production code.** If a screen changes, something has gone wrong.

---

## Acceptance criteria

| | Criterion |
|---|---|
| **AC1** | **`subtle.digest` has exactly one caller**, `auth/pkce.ts`, tree-wide over production — both bounds, so the scan fails if `pkce.ts` stops appearing as well as if a second file appears |
| **AC2** | That call's algorithm is **`SHA-256`**, and **no production file names `SHA-1`, `sha1`, or `SHA1`** in any case |
| **AC3** | The digest's argument is the **PKCE verifier**, never a password — the scan reads the call shape, not just the file |
| **AC4** | **No breach-service host** anywhere: `pwnedpasswords`, `haveibeenpwned`, `/range/`, and the server's configured `urlPrefix` property name |
| **AC5** | **No alternative transport** in production: `sendBeacon`, `EventSource`, `WebSocket`, `new Image`, dynamic `import(` with a non-literal, injected `<script`, a `<form action>` to an absolute URL |
| **AC6** | **BEHAVIOURAL** — registration, reset confirmation and change password each drive a real submit, and **every** recorded request is same-origin **and** its path is one the generated client declares |
| **AC7** | **BEHAVIOURAL** — in those three flows the password appears in **no** request to anything but its own endpoint, checked **decoded** (T53's percent-encoding miss) |
| **AC8** | The `fetch`/`XHR` ban is **cited, not duplicated**: one case names `lintRejectsHandWrittenBackendFetch`'s owning assertion so a rename breaks this suite (T173's pattern) |
| **AC9** | Each scan has a **positive control** proving its needle matches a real violation, and a **lower bound** proving the scan read a non-empty file set |

## The decision this brief defaults, for the freeze to ratify

**`OQ-T57-1` — extend the oxlint ban?** Measured current state:

```
no-restricted-globals    → fetch, XMLHttpRequest
no-restricted-properties → {window, globalThis, self, top, …} × fetch/XMLHttpRequest
```

**Default taken: extend it with `EventSource`, `WebSocket` and `sendBeacon`**, and leave `Image` to the
scan because an image element is ordinary UI and a blanket ban would be false.

Two consequences stated up front rather than discovered:

1. **`lintRejectsHandWrittenBackendFetch` will fail.** It pins the ban list exactly —
   `toEqual(['XMLHttpRequest', 'fetch'])` plus the seven window objects — so growing the ban breaks it by
   design. That is the **one file outside this task's own** that a correct implementation must change, and
   it was found by grepping for the instrument rather than by reasoning about which suites are "about"
   networking (T55's lesson: the freeze there predicted by topic and was wrong three times).
2. **R59's notification stream is the natural `EventSource` consumer** and L6 names it as the single
   permitted exception. Banning it now means R59's task must lift the ban deliberately. The ban's own
   `message` must say so, or it will read as an oversight to whoever hits it.

If the freeze declines the extension, AC5 survives as a scan alone and nothing else in the brief changes.

## Instruments, and the one that carries the task

**AC6/AC7 are the task.** A source scan cannot see a dependency the source never names — T175 proved that
when `openapi-fetch` parsed a body no scanned file mentioned. Destination enumeration is the only claim
that holds against a transitive dependency doing the lookup.

The seam exists: all three flows already stub the transport. The suite installs one recorder, drives each
flow, and asserts over everything recorded. The path allowlist is **derived from the generated client**
rather than written down (`OQ-T57-2`'s recommendation), so a new endpoint does not break the suite and a
hand-built URL does.

## Planned harness rows

A vacuously-true criterion is held by its mutants or by nothing (T40, T55's D-T55-2 reasoning).

| Row | |
|---|---|
| **TR100** | a second `subtle.digest` caller is added — AC1's upper bound |
| **TR101** | `pkce.ts` stops calling it — AC1's **lower** bound, the half a one-sided scan misses |
| **TR102** | the algorithm becomes `SHA-1` — AC2 |
| **TR103** | the digest is handed a **password** instead of the verifier — AC3, and the row that proves the scan reads the call shape rather than the filename |
| **TR104** | a real range lookup is added to `ChangePasswordScreen` via `sendBeacon` — **AC5 and AC6 together**, and the row closest to the actual threat |
| **TR105** | the same lookup via `new Image().src` — the channel the lint ban will *not* cover, so AC5's scan is its only holder |
| **TR106** | a request to a third-party origin with the password in the query string — AC7, **percent-encoded**, so it dies only if the check decodes |
| **TR107** | `lintRejectsHandWrittenBackendFetch`'s owning assertion is renamed — AC8 |
| **canary** | the recorder is disabled, so AC6/AC7 see nothing — **must kill every behavioural case**, or they are vacuous |

**TR101 and the canary are the two that matter.** TR101 because a single-caller scan that only checks
"no more than one" passes when the real caller disappears — the lower bound T31 had to add elsewhere.
The canary because AC6/AC7 are negative assertions over a recorded list, and **a negative assertion over
an empty list is the most reliable way to pass without measuring anything** — exactly how T42's "writes no
storage" was vacuous from birth.

**Phase 2 complete.** No code changed. **Next: Phase 3, Kimi's design challenge.**
