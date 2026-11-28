<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T52 · Phase 10 — Test Generation

| | |
|---|---|
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-harness.py`, `10-mutation-run.txt` |

```
suite 2169 / 2169   lint 0   typecheck 0
regressions 10/10 killed · canary killed · survivors none · broken none · disagreements none
```

**No production file changed.** Two cases added; TR47, written at Phase 7 as an expected survivor, now dies.

---

## 1 · TR47 is closed at **both** ends, because closing one leaves the other open

Kimi's I6 recommended *"a source scan for `t('passwordResetRequest.` calls"*. That is **end one**, and alone it
would have waved through the likelier mistake. The new case holds both:

| | |
|---|---|
| **End one** | every one of the seven keys is reached through `t('passwordResetRequest.<key>')` |
| **End two** | **no catalogue sentence appears as a literal** in the screen's source |

### The pair of mutants that proves it, and TR50 is the one that matters

| Row | Kills | What it shows |
|---|---|---|
| **TR49** — a key stops being looked up | 4 | end one fires; end two is silent, since no literal appears |
| **TR50** — a hardcoded fallback **beside** the correct lookup | **1** | **only the literal scan can see it** |

**TR50 kills exactly one case in the whole suite.** All seven lookups remain, `t()` returns a truthy string so
the rendering is **byte-identical**, and every behavioural case — including the fifteen-arm comparison —
passes. A hardcoded English fallback next to a correct lookup is precisely the edit a careful author makes,
and **end one alone would have let it ship.**

That is *provenance has two ends and the DOM sees neither* (T45), measured rather than quoted.

## 2 · I11 — the URL case's window half is **not** redundant, and now it is proven

The control writes a query and a fragment through `history.replaceState` and asserts `window.location` sees
them, then restores. But the control alone only proves the column *can* move. **TR51 proves it carries
information**, and the failure message is the evidence:

```
✗ puts the email in no URL the browser or the router can see (AC6)
  AssertionError: the email reached the real query string: expected '?email=visitor@example.test' to be ''
```

**The window assertion fired; the router assertions stayed silent.** A memory router is blind to
`history.replaceState` (T51), so the two halves are each the **only** witness to one channel:

| Leak | Seen by | Blind |
|---|---|---|
| `navigate()` with the email in a query | `router.state.location` | `window.location` |
| `history.replaceState` | **`window.location`** | the router |

**One honest qualification.** TR51 also failed the new control and two cases in
`profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx`. Those are **contamination**, not measurement: the
mutant leaves `?email=…` in the URL and the control's own restore-check reads it. The kill that counts is the
AC6 assertion above.

## 3 · The whole table

| Row | Kills | |
|---|---|---|
| TR41 `parseAs` removed | 3, two files | behavioural arms **and** T175's census |
| TR42 `response.ok` consulted | 2 | AC4's load-bearing row — behavioural **and** source |
| TR43 reject arm acknowledges | 2 | both failure-arm cases |
| TR44 `submitting` not set | 2 | in-flight **and** stale-line |
| TR45 email in the heading | 4 | including the exact-equality assertion |
| TR46 outcome-dependent delay | 6, two files | including the **timer scan** — AC8 |
| **TR47** hardcoded English | 2 | **was a survivor at Phase 7** |
| **TR49 / TR50 / TR51** | 4 / **1** / 3 | §1 and §2 |
| TR48 **canary** | 4 | the instrument is not inert |

## 4 · What was deliberately **not** done

| | |
|---|---|
| **A second-locale case** (Kimi's alternative for I6) | the catalogue ships one locale; a case driving a fabricated second one would test the fixture, not the screen. The source scan holds the same claim against the code that exists |
| **FU-T52-1, the flake** | it lives in `loginChallenge…`, which is not this task's file. Phase 9 corrected Kimi's I13 — the flakiness **was** measured — and it stays recorded, not patched here |
| **A link to the screen** (I12, OQ-T52-3) | out of scope at the freeze; `tasks.md` names no task that adds it |

## 5 · Open items carried

**OQ-T52-3** (nothing links to the screen), **FU-T52-1** (the two-`turn()` control), **FU-T43-2** (the fourth
helper copy), **OQ-T43-9**.

---

**Phase 10 complete. Next is Phase 11 — Test Review (Kimi 2.7). STOP HERE.**
