<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T69 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |

| | |
|---|---|
| **Named suite** | **23 / 23** |
| **Whole suite** | **2503 / 2503**, 54 files (2480 / 53 at T68's close) |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Production code changed** | **none** — and AC9 proves it rather than assuming it |

---

## F1 · The real argument for this task is better than the one the brief made

Phase 0 argued T69 is non-redundant because every existing sweep is **key-level** while T69's is
**value-level**. True, and it is AC1. But implementation turned up something sharper.

**Task 26 already sweeps for a recovery code.** `sessionStorageHoldsOnlyTheL16Items.test.tsx:90` defines
`A_RECOVERY_CODE = 'RECOVERY-T26-4XQ2-8KD9-LM31'` and `:493` includes it in `secretsOf()`, searched across
every storage surface that suite touches.

**And it can never match**, which that suite says out loud at `:48`:

> *"Where a needle is a shape that no flow here produces — a password, a recovery code, an API key — the
> case says so, and the sentinel beside it is what makes the search worth running."*

Measured: `grep -ci "mfa\|totp"` over task 26's suite returns **0**. It never enrolls in TOTP, so no
recovery code exists at runtime for its needle to find. The needle is forward-looking and honest about it.

**T69 is the first suite in the tree where a real recovery code actually exists at runtime** — produced by
the real confirm reply, through the real route table, rendered on the real screen, and then swept for. That
is the non-redundancy argument, and it is stronger than value-versus-key because it does not depend on
anyone choosing a clever key.

## F2 · My own pin committed the mistake T68 found five times in other people's

AC8's first draft asserted `expect(t26).not.toMatch(/recovery/i)` — **the whole file** — for a claim about
whether a recovery-code key had been admitted to the carve-out **table**.

It failed immediately, on task 26's own honest prose (`:48`, `:86`, `:1229`, `:1266`) and on the
`A_RECOVERY_CODE` needle itself. A file-scoped needle for a claim about a structure is exactly what T68
reported in T66's AC10 and in the design-system element table — **committed here in my own instrument, in
the same session that wrote it up.**

Fixed by scoping to `PERMITTED_WRITERS`:

```ts
const writers = t26.slice(t26.indexOf('const PERMITTED_WRITERS'));
const table = writers.slice(0, writers.indexOf('\n];'));
expect(table).not.toMatch(/MfaEnrollmentScreen|RecoveryCodeList|recovery/i);
```

The failure was the useful kind: a pin that fails on arrival is cheap, and the comment at the fix records
what it was.

## F3 · The comment tripwire, measured and then depended on

Freeze §4 predicted it; implementation confirmed it. `MfaEnrollmentScreen.tsx:40` reads *"… `localStorage`,
`sessionStorage`, IndexedDB, a cookie or the clipboard, and the QR is encoded locally"* — **T68's own
documentation of the absence this suite verifies.** Without `stripComments`, AC9 matches that prose and
reports a leak in the file that has none.

**AC9 therefore ships with a control** asserting the comment is *still there* and that `stripComments`
removes it. A scan that strips comments is only trustworthy while something proves there was a comment to
strip; otherwise the stripping is untested and the scan's own guard rots silently.

## F4 · The no-production-change conclusion held, and is now asserted

Kimi's Phase 3 accepted D1 only on the condition that the suite prove it. **AC9 is that proof** — both MFA
production files, comments stripped, name no `localStorage`, `sessionStorage`, `indexedDB`, `openDatabase`,
`caches`, `cookieStore` or `document.cookie`. Its failure message says that a hit means either a regression
elsewhere or that this suite's central premise is wrong and the freeze must change.

## F5 · AC10 has no block of its own, deliberately

The freeze listed fifteen ACs; the suite has thirteen `describe`s. **AC10** ("every sweep reports DIRTY")
is the control beside each sweep inside AC1–AC5 and AC9, not a section — a sweep read without its control
is what lets a dead instrument look finished. **AC11** is the top-level fixture guard, which must run before
anything depends on the fixture shape. Both are recorded in the suite at the point where a reader would
otherwise notice a gap and assume an omission.

## F6 · What went in

| | |
|---|---|
| `features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` | **new**, 23 cases across 13 blocks |
| `auth/tokensAreNeverWrittenToAnyStorage.test.tsx` | its prose deferral now names this suite as the owner **and** records that it is the first to sweep with codes a real flow produced |

The transport helper is the **tenth** copy (`FU-T43-2`, still open), and the first that needs only one
answer shape, because every case here drives the same successful enrollment and differs in what it sweeps
afterwards.

## F7 · Carried

`FU-T68-2` stays open against the **MFA** suites. Phase 0 established it does not apply to T22, whose
deferral was prose; this task replaced that prose with a named owner, which is a pin, not a shared table.

**Phase 6 complete.**
