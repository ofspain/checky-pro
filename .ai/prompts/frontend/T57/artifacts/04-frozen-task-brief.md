<!-- MODEL: Claude Opus 5 — Phase 4 (Frozen Task Brief). -->

# frontend · T57 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/03-design-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |

**Task statement — the REAL one (`spec/frontend/tasks.md:106`, verified character by character):**
> **No client breach lookup.** The client never calls a breach-range service. Verifies
> `noClientSideBreachLookup`. Cites R17.

---

## 0 · Correction to Phase 3's premise

Kimi's Phase 3 header quotes the task as *"The SPA does not consult a breach service; it submits the
password only to the server"* and labels it **verbatim**. **That wording appears nowhere in `spec/`**
(`grep -rn` over the whole directory: 0 hits). The real text is the one above.

The difference is not cosmetic and cuts both ways:

- It **drops "range"**. The real text names a *breach-**range*** service, and the range API is exactly
  what makes SHA-1, a 5-character prefix and a suffix match the right instruments. A generic "breach
  service" would not justify AC2 or AC3.
- It **adds "submits the password only to the server"**, which is AC7's claim and not in the task at all.
  Useful, but it must enter the brief as *my* inference from R17, not as the task's own words.

Phase 3's ten findings were checked against source regardless, and its two other citations are **accurate**
(`pkce.ts:95-102` does validate before hashing; all three paths are in the generated client).

## 1 · Ratified decision

**`OQ-T57-1` — extend the oxlint ban: YES**, with `EventSource`, `WebSocket` and `sendBeacon`.
`Image` stays with the source scan, because an image element is ordinary UI and a blanket ban would be
false. Owner-ratified 2026-12-01; Kimi's finding 1 was right that this could not default.

Consequences, accepted in advance:
- `lintRejectsHandWrittenBackendFetch.test.ts:215-233` pins the ban list exactly and **will fail by
  design**. It is the one file outside this task's own suite that must change.
- The three new bans carry a `message` naming **R59** as the task that may lift the `EventSource` ban
  deliberately (L6's single permitted exception), or the ban will read as an oversight later.

## 2 · Acceptance criteria (FROZEN)

| | Criterion | Change from Phase 2 |
|---|---|---|
| **AC1** | `subtle.digest` has exactly one production caller, `auth/pkce.ts` — **both bounds** | — |
| **AC2** | That call uses `SHA-256`; **no production file names `SHA-1`/`sha1`/`SHA1`** in any case | — |
| **AC3** | **The one digest call is guarded**: `deriveCodeChallenge` throws `TypeError` unless its input passes `isValidCodeVerifier`. Asserted **behaviourally** — call it with a password-shaped string and with a real verifier | **REWRITTEN** (see §3) |
| **AC4** | No breach host anywhere: `pwnedpasswords`, `haveibeenpwned`, `/range/` | — |
| **AC5** | No alternative transport: `sendBeacon`, `EventSource`, `WebSocket`, **`new Image(`** (the constructor, **not** `<img`), dynamic `import(` with a non-literal, injected `<script`, absolute-URL `<form action>` | **narrowed** per finding 2 |
| **AC6** | Driving registration, reset confirmation and change password, **every** recorded request is same-origin **and** its path is one the generated client declares — **including renewal traffic** | **widened** per finding 10 |
| **AC7** | In those flows the password reaches **no** destination but its own endpoint, checked **decoded** | — |
| **AC8** | The `fetch`/`XHR` ban is **cited, not duplicated** — one case names `lintRejectsHandWrittenBackendFetch`'s owning assertion | — |
| **AC9** | Every scan carries a **positive control** and a **lower bound** on the file set it read | — |

## 3 · AC3 is rewritten, and this is the freeze's one real design change

Phase 2 planned a source scan asserting the digest's argument is named `verifier`. Kimi's finding 5 noted
TR103 would be artificial. Following that to its root found something better: **the defence already
exists and is behavioural.**

`pkce.ts:95-101` validates before hashing and **throws**:

```ts
export async function deriveCodeChallenge(verifier: string): Promise<string> {
  if (!isValidCodeVerifier(verifier)) throw new TypeError(`Not an RFC 7636 code verifier: …`);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
```

So the SPA's only hashing primitive **refuses** anything that is not verifier-shaped: 43–128 characters,
unreserved set only. A source scan of an argument name is a far weaker statement than that.

**The honest limit, stated rather than overclaimed:** the guard is shape-based, not provenance-based. A
43–128-character password drawn only from the unreserved set **would pass it**. So AC3 bounds the hazard
without eliminating it, and the suite must say which it is. This is recorded as **`OQ-T57-3`** — whether
a provenance guard is wanted — and is *not* this task's to build.

`isValidCodeVerifier` is already exported (`pkce.ts:53`) and `deriveCodeChallenge` already has coverage in
`pkceVerifierMeetsRfc7636.test.ts:167-178`, so AC3 cites that suite's ownership rather than re-proving it,
and adds only the password-shaped arm no existing case has.

## 4 · Resolved without owner input

- **Finding 3 — allowlist extraction.** Chosen: **read `libs/ts/api-client/src/generated/auth.ts` as text
  and extract quoted path literals**, with a lower bound asserting the three password paths are among them.
  A type query is more type-safe but cannot be asserted at runtime; a text scan can carry its own control.
- **Finding 4 — `resend-verification` is excluded** because it carries no password. Stated in the suite.
- **Finding 6 — phrasing.** The brief now reads: **no production code changes are committed**; temporary
  harness mutants may touch screens. Only the oxlint config and the ban-list pin change on disk.
- **Finding 10 — renewal traffic.** The recorder captures the whole flow, so the allowlist accepts **any**
  path the generated client declares, not only the three password endpoints. A renewal is legitimate
  traffic and must not fail the suite.
- **Findings 7, 8, 9** — positive, no action.

## 5 · Harness rows (FROZEN)

| Row | Target |
|---|---|
| **TR100** | a second `subtle.digest` caller — AC1 upper bound |
| **TR101** | `pkce.ts` stops calling it — AC1 **lower** bound |
| **TR102** | the algorithm becomes `SHA-1` — AC2 |
| **TR103** | **the `isValidCodeVerifier` guard is deleted** — AC3, and now a real regression rather than a planted literal |
| **TR104** | a range lookup via `sendBeacon` in `ChangePasswordScreen` — AC5 **and** AC6 |
| **TR105** | the same via `new Image().src` — the channel the lint ban does **not** cover |
| **TR106** | a third-party request with the password **percent-encoded** in the query — AC7 |
| **TR107** | `lintRejectsHandWrittenBackendFetch`'s owning assertion renamed — AC8 |
| **TR108** | the path-literal extraction returns **empty** — AC6's lower bound, and the row Phase 2 lacked |
| **canary** | the recorder is disabled — **must kill every behavioural case** |

**TR103 is now a genuine regression** (delete the guard) rather than the artificial mutant Kimi flagged.
**TR108 is new**: finding 3's extraction mechanism is itself an instrument, and an extraction that
silently returns nothing would make AC6 pass over an empty allowlist — the T42 failure mode exactly.

**Phase 4 complete. Brief FROZEN.** No code changed.
