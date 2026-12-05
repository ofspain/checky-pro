<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T69 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Verifies** | `recoveryCodesNeverPersistedClientSide` |
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |
| **Next** | **Phase 3 — design challenge (Kimi 2.7)** |

---

## 1 · The honest shape of this task

**T69 almost certainly ships no production code**, and that is stated here, at the top, before any phase can
drift into inventing work to justify itself.

Measured in Phase 0: neither `MfaEnrollmentScreen.tsx` nor `RecoveryCodeList.tsx` calls any storage method;
the codes live in one `useState` and are rendered; `MfaService.confirm` keeps only SHA-256 hashes, so the raw
codes exist nowhere after the response. Three existing instruments already fail on the obvious violation.

So T69's deliverable is **a suite and a boundary**, and the risk is not that the code is wrong — it is that
**the suite is decoration**. A file called `recoveryCodesNeverPersistedClientSide` that re-asserts what task
26 and T22 already assert would pass forever, look like protection, and protect nothing.

Phase 0 therefore spent its effort finding what is *not* covered. **Five surfaces**, and they are the task:
stored **values** under permitted keys, `history.state`, the URL, `caches`/`cookieStore`, and `document.cookie`
beyond a single flow.

## 2 · Decisions

### D1 · "Store" means any surface that outlives the React tree

R11 says *"store"* and `tasks.md:135` widens it to *"any storage"*. Enumerated, rather than left to each case
to assume: `localStorage`, `sessionStorage`, IndexedDB, Cache Storage, cookies (both `document.cookie` and
`cookieStore`), `history.state`, the URL, and module-scope JavaScript. **The clipboard is excluded** — D8.

### D2 · T69 is a package sweep, not a screen test

Its subject is **all of `frontend/src`**. This is what distinguishes it from T68's AC8, which swept the flow
its own screen drives. `tokensAreNeverWrittenToAnyStorage` is the template and its header already names task
69 as the owner of this claim.

### D3 · The primary novel instrument is **value-level**, not key-level

Every existing sweep filters **keys**. `expectNoKeyOutsideInventory` filters `writtenKeys()` and
`removedKeys()`; T22's allowlist governs which *file* may call which *method*. **Nothing asserts that a
permitted key's value carries no secret.** A code packed into the return-target value passes task 26 (the key
is in the inventory), passes T22 (the writer is sanctioned), and passes T68 (the write is outside its flow).

T69 sweeps the **arguments** of every `setItem` call, and the full contents of both stores, for the fixture.

### D4 · `history.state` is T69's, and the argument is about subject matter

Task 24 owns the post-login *destination* — where the visitor goes. T69 owns *what secret material may
travel*. A code in `history.state` is not a routing decision that happens to be wrong; it is a persistence
leak that happens to use a routing API. **Nothing in the tree asserts on `history.state`** (measured: only
setup calls and two mutation rows), so deferring it leaves it uncovered by both tasks.

Scope kept narrow: a spy on `pushState`/`replaceState` during the enrollment flow, plus a source scan. Not a
claim about router internals.

### D5 · L3 is cited for its **method**, not as a codes rule

Phase 1 §2. L3's subject is tokens. T69's authority is R11 clause 5. Widening a spec line by reading it
generously is how a verification task ends up asserting something no requirement says, so the suite's header
says which line it enforces and which it borrows from.

### D6 · Three surfaces are claimed **structurally**, and the suite says so

Verified with a fresh jsdom window: `indexedDB`, `caches` and `cookieStore` are all `undefined`. An assertion
that no database was opened, against an API that does not exist, **passes for the wrong reason** — the exact
vacuity class this project has been burned by. So these three get a **source scan only**, labelled as text
rather than runtime, in the same voice T22 used.

### D7 · Every sweep carries a control

T22-D14's rule, and the reason it exists: *"a leak is invisible by nature — a token in `localStorage` changes
no behaviour until something reads it — so the whole value of a sweep is its ability to report DIRTY."* Each
of T69's sweeps plants a code and asserts the sweep fails. Cases that look redundant are the ones doing that
work.

### D8 · The clipboard is out of scope, named, not silently skipped

`FU-T68-1` defers copy-to-clipboard to T70, which owns the acknowledgement gate. The clipboard **is** a
persistence surface outside the page, so T69 forbidding it would annex T70's decision space — the mirror of
the mistake T68 avoided by not building it.

So T69 writes the deferral the way T22 wrote its own: a named sentence in the header, **pinned by a case**, so
T70 inherits a stated boundary rather than an absence. T22's version was prose only and therefore erodes
silently (D9).

### D9 · T69 updates T22's prose deferral, and `FU-T68-2` does **not** apply here

`FU-T68-2` was registered expecting T69 to inherit a shared asserted exclusion table. Measured: T22's
deferral of *"recovery codes (69)"* is **prose only** — `grep -nE "EXCLUDED|\[69,|69,"` over that file returns
nothing. There is no row to narrow.

T69 updates the sentence and pins it. `FU-T68-2` stays open against the **MFA** suites, where the asserted
needle lists actually live.

### D10 · Fixtures reuse T68's real-code shape

43 characters, base64url, confusables, unique, guarded. A sweep for `"code1"` would match unrelated text and
a sweep for a short placeholder can pass vacuously; T68's fixture guard exists for the same reason.

## 3 · Acceptance criteria

Phase 1 §4's fourteen, unchanged. AC1–AC4 are the novel claims; AC5–AC6 are structural; AC7–AC9 keep the
instruments honest; AC10–AC14 fix the boundary.

## 4 · What this task cannot do, written here so the suite inherits it

- **It does not build the bundle.** A leak introduced at runtime by a dependency — an import side effect,
  telemetry inside minified code — is covered by neither instrument and remains `bundleContainsNoSecretEnvKeys`'
  concern.
- **Three APIs do not exist in jsdom**, so those claims are text (D6).
- **The cookie claim cannot see `Set-Cookie` or an `httpOnly` cookie.** The SAS session cookie is `httpOnly`
  and outside SPA control by design.
- **A control proves the sweep reads a surface. It cannot prove a leak that does not exist would have reached
  that surface.** That is the honest maximum and each case says which of the two it is doing.

## 5 · Open questions for Phase 3

1. **Is the value-level sweep in the right file?** It could live in task 26's carve-out suite, beside the
   key-level sweep it complements. The argument for T69 is that the *secret* is T69's subject; the argument
   against is that the *store* is task 26's. This is the brief's weakest decision.
2. **`history.state` (D4)** — is the subject-matter argument strong enough to take a surface task 24 might
   claim?
3. **Does T69 add the first `caches` / `cookieStore` source scan**, or does that belong to task 116 with the
   Cache Storage runtime?
4. **Is a no-production-change task allowed to conclude that in Phase 2?** Saying so up front risks the later
   phases rubber-stamping it; not saying it risks inventing work.
5. **D8** — is a pinned header sentence enough of a boundary for T70, or should T69 assert that no clipboard
   API is called *today*, leaving T70 to narrow it the way T68 narrowed T66 and T67?

**Phase 2 complete. Stopping at the Phase 3 Kimi gate.**
