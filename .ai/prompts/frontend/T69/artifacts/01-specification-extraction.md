<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T69 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

Every clause below is quoted from a file read in this phase.

---

## 1 · The clause, and it is the only one of its kind

`spec/frontend/requirements.md:34-36`, R11's fifth clause:

> *"**The SPA SHALL NOT store them afterwards.**"*

Measured: `grep -n "SHALL NOT store"` over `requirements.md` returns **this line and no other**. R7 and L3
cover tokens, but they are phrased as *"SHALL hold the access token in memory only"* — a positive duty.
**R11's clause 5 is the only explicit non-persistence prohibition in the SPA requirements**, and T69 is the
only task that verifies it.

`tasks.md:135`: *"**Recovery codes not persisted.** Recovery codes are never written to any storage.
Verifies `recoveryCodesNeverPersistedClientSide`. Cites R11, L3."*

Note what the task row widens: R11 says *"store"*, the task row says *"never written to **any** storage"*.
The scope of "any" is the task's to define, and Phase 2 must define it explicitly rather than let each
acceptance criterion assume a different boundary.

## 2 · L3 is cited for a claim it does not make

`spec/frontend/design.md:13`:

> *"L3. **[ALL] Tokens in memory only.** Access tokens are never written to storage, logs, or analytics."*

**L3's subject is tokens.** It names the access token and, in the resolved note that follows, the absence of
any `refresh_token` for `checky-spa`. It does not mention recovery codes. `tasks.md:135` cites it anyway.

Two readings, and the difference is not cosmetic:

| | |
|---|---|
| **letter** | L3 governs tokens; T69 cites it only as the *precedent* for how a "never written" claim is built — `tokensAreNeverWrittenToAnyStorage` is the template |
| **principle** | L3's rule ("secret material lives in memory") extends to recovery codes, so T69 enforces L3 itself |

**Resolution: the letter.** L3 is a token rule and T69 does not get to widen a spec line by reading it
generously — that is how a verification task ends up asserting something no requirement says. T69's
authority is **R11 clause 5**, which is specific, explicit, and about recovery codes. L3 contributes its
*method*: the two-instrument structure (runtime sweep + source scan), the controls, and the honest statement
of what a sweep cannot see.

This is recorded as a decision rather than blurred, because `agents.md` is the only place a rule about codes
and storage could otherwise come from, and it does not have one — `:58` is about showing them once and `:82`
is about logging and analytics.

## 3 · What "store" has to mean, enumerated

R11 says "store" without enumerating. The surfaces that exist in a browser, each with the state of its
coverage as measured in Phase 0:

| Surface | Covered today | By what |
|---|---|---|
| `localStorage` | **key-level, package-wide** | task 26's stranger sweep; T22's allowlist |
| `sessionStorage` | **key-level, package-wide** | task 26 pins the carve-out at exactly four keys |
| **values inside permitted keys** | **NO** | nothing — §2.1 of Phase 0 |
| `document.cookie` | flow-level only | T68 AC8, for the flow it drives |
| `indexedDB` | source text only | T68 AC8 scans the name; **jsdom has no such API** |
| Cache Storage (`caches`) | **NO** | unscanned anywhere; jsdom has no such API; task 116 owns the runtime |
| `cookieStore` | **NO** | unscanned anywhere; jsdom has no such API |
| `history.state` | **NO** | nothing in the tree asserts on it — Phase 0 §2.2 |
| the URL (path, query, fragment) | partially | T68 AC13 forbids off-origin URLs, not codes *in* a URL |
| module-scope JS | behaviourally | T68 AC4's remount case catches the observable half |
| the clipboard | **NO** | deliberately — `FU-T68-1` defers it to T70 |

**Five uncovered surfaces.** That list is the task, and it is the argument that T69 is not decoration.

## 4 · Acceptance criteria derived from the clause

| AC | Claim | Instrument |
|---|---|---|
| **AC1** | no recovery code appears as a **stored value**, in either store, under *any* key — including the four permitted ones | runtime sweep of `setItem` arguments, values not keys, **with a control** |
| **AC2** | no recovery code reaches `history.state` through `pushState` or `replaceState` | runtime spy on both, **with a control** |
| **AC3** | no recovery code appears in the URL — path, query or fragment — at any point in the flow | sweep `location` after each transition |
| **AC4** | no recovery code reaches `document.cookie` | sweep, **with a control**; stated as not proof against `Set-Cookie` |
| **AC5** | the production source names no `indexedDB`, `caches`, `cookieStore` or `openDatabase` | source scan, **structural**, because jsdom has none of these |
| **AC6** | the codes survive in no module-scope binding: a fresh mount after unmount shows nothing | remount, citing T68's AC4 rather than restating it |
| **AC7** | the storage allowlist and the L16 carve-out are **unchanged** by this task — T69 adds no permitted writer and no new key | pin both tables |
| **AC8** | `MfaEnrollmentScreen.tsx` and `RecoveryCodeList.tsx` call no storage method at all | source scan + the fact that neither file is in `STORAGE_ALLOWLIST` |
| **AC9** | every sweep above **reports DIRTY** when a code is planted | a control per instrument — the whole value of a negative sweep |
| **AC10** | the fixture is shaped like a real code (43 chars, base64url) so no sweep matches a short placeholder by accident | fixture guard, as T68 |
| **AC11** | what T69 **cannot** see is written down: no bundle, no dependency runtime, three absent APIs, no `Set-Cookie` | prose asserted against the file's own header |
| **AC12** | T22's prose deferral of *"recovery codes (69)"* is updated to name this suite as the owner | source pin on `tokensAreNeverWrittenToAnyStorage.test.tsx` |
| **AC13** | the clipboard is named as **out of scope and T70's**, not silently unasserted | header prose, pinned |
| **AC14** | the suite cites R11 clause 5 as its authority and **not** L3 as a codes rule (§2) | source pin |

## 5 · Where this task's boundary sits

**T69 is a package sweep, not a screen test.** That is the single most important structural conclusion, and
it is what keeps T69 from duplicating T68's AC8. T68 asserted storage *for the flow its screen drives*; T69's
subject is **all of `frontend/src`** and the surfaces nobody has swept. `tokensAreNeverWrittenToAnyStorage`
is its template, and T22's own header says so by naming task 69 in its deferral list.

**Not T69's:** the full L16 inventory and R29's TTL (task 26), Cache Storage at runtime and receipts (task
116), the authorization `code` in the callback URL (task 24), the acknowledgement gate and whatever
clipboard affordance it brings (T70), and the bundle (`bundleContainsNoSecretEnvKeys`).

## 6 · Open for Phase 2

1. `history.state` — T69's, or task 24's?
2. Does the value-level sweep belong here or in task 26's carve-out suite?
3. Does T69 add the first `caches` / `cookieStore` scan, or wait for task 116?
4. Is "no production change" the expected outcome, and is that stated up front?

**Phase 1 complete.**
