<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T69 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted |
| **Verifies** | `recoveryCodesNeverPersistedClientSide` |
| **Cites** | R11, L3 (`tasks.md:135`) |
| **Produces** | `artifacts/00-repository-understanding.md` |

---

## 1 · The central problem is that this claim may already be true, twice over

T69 is a **negative, verification-only task**: "recovery codes are never written to any storage." Before
writing a line of it, the question that decides whether it is worth anything is **what already asserts
this** — the project's standing lesson is to grep before adding a behavioural case and, where it is covered
elsewhere, cite it rather than restate it.

Measured, there are **four** instruments already standing between a recovery code and a storage surface:

| Instrument | What it actually asserts | Would it catch a stored recovery code? |
|---|---|---|
| `auth/sessionStorageHoldsOnlyTheL16Items.test.tsx` (task 26) | the carve-out is **exactly four keys** (`:746-747`), pinned at four (`:760`); any **key** written or removed outside it is a violation (`expectNoKeyOutsideInventory`, `:285-296`) | **Yes — if written under a new key.** No, if written under a permitted key |
| `auth/tokensAreNeverWrittenToAnyStorage.test.tsx` (task 22) | `STORAGE_ALLOWLIST` (`:403`) — which production file may call which storage method, asserted at `:905` | **Yes — `MfaEnrollmentScreen.tsx` is not in the allowlist**, so any storage call from it fails |
| `features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` AC8 (T68) | `Storage.prototype.setItem` spy, `document.cookie`, both stores swept for the fixture, **with a control**; plus a source scan for the four API names | **Yes, for the flow it drives** — and T68's own comment says this is "the one claim T69 will own in full" |
| `features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` AC4 (T68) | seeds **both** stores with the codes and remounts, asserting they are not read back | catches a *read*, which is the half a write-spy cannot see |

**So a naive T69 — "assert the codes are not in sessionStorage" — would be pure decoration.** Three
instruments already fail on it and one of them is in the same file T69 would be sitting beside.

## 2 · Two gaps that are real, and nothing in the tree covers either

### 2.1 · Every existing sweep is **key-name** based

`expectNoKeyOutsideInventory` filters `writtenKeys(watch)` and `removedKeys(watch)` — **keys**. Task 26's
carve-out governs *which keys may exist*, not what may sit inside them. T22's allowlist governs *which file
may call a method*.

**Nothing asserts that a permitted key's VALUE carries no secret.** A recovery code appended to the
return-target value, or packed into one of the three authorize keys, passes:

- task 26 — the key is in the inventory;
- T22 — the writer is `auth/`, which the allowlist permits;
- T68's AC8 — the spy sees `setItem`, but AC8 sweeps for the fixture in `JSON.stringify(setItem.mock.calls)`,
  so it *would* catch this **only for a write made during the flow it drives**, from the screen it mounts.

The uncovered shape is a write made **anywhere else in the package** with a code in a permitted key's value.
That is T69's strongest novel claim.

### 2.2 · `history.state` is a persistence surface nobody asserts on

Measured: `grep -rn "pushState|replaceState|history.state" frontend/src --include "*.test.*"` returns only
**setup calls** (a `pushState` to set a URL before mounting) and **mutation-row text** in
`publicRouteSetIsExactlyTheDeclaredSet` (`void history.state;` at `:159` and `:442`, used as a mutant).

**No suite asserts that secret material never reaches `history.state`.** It is a genuine persistence
surface: the state object is serialised into the session history entry, survives navigation, and is readable
by any later script in the same origin. `react-router` puts data there by design, which is exactly why a
"show the codes" navigation is a plausible way to leak them.

Whether this belongs to T69 or to task 24 (which owns the post-login destination) is **an open question for
Phase 2**, not something to assume.

## 3 · What `T22` left to this task is a sentence, not a scan

This matters because `FU-T68-2` predicted the opposite. T68 registered that follow-up expecting T69 to
inherit a *shared asserted exclusion table*. Measured, `tokensAreNeverWrittenToAnyStorage.test.tsx:40-44`
defers recovery codes in **prose only**:

> *"NOT this task's, and asserted here only where T22's own claims met it: … recovery codes (69), receipts
> and the Cache Storage runtime (116) …"*

`grep -nE "EXCLUDED|\[69,|69," ` over that file returns **nothing**. There is no machine-checked row to
narrow and no needle list to shorten — so **`FU-T68-2`'s pattern does not apply here.** T69 updates a header
sentence, and the follow-up remains about the *MFA* suites (T66/T67/T68), which is where the asserted
needle lists actually live.

Recording this now, because acting on `FU-T68-2` as written would have had T69 looking for a table that
does not exist.

## 4 · Three surfaces jsdom cannot test, measured rather than taken on trust

T22's header states all three are absent. **Verified independently** with a fresh jsdom window:

```
indexedDB:   undefined
caches:      undefined
cookieStore: undefined
```

So for these three, *any* runtime assertion would pass for the wrong reason — an assertion that no database
was opened, against an API that does not exist, measures nothing. **They can only be claimed structurally**
(the source names none of them), and T69 must say which of its claims are runtime and which are text.

T68's AC8 already scans the source for `indexedDB`; `caches` and `cookieStore` are unscanned anywhere.

## 5 · The production surface

| | |
|---|---|
| where the codes live | `features/mfa/MfaEnrollmentScreen.tsx:109` — `useState<readonly string[]>([])`, set only from the confirm reply (D3) |
| where they render | `app/ui/RecoveryCodeList.tsx` |
| what the server keeps | only `Hashing.sha256(rawCode)` (`MfaService.confirm`); **the raw codes exist nowhere after the response** |
| storage calls in either file | **none** — measured; T68's AC8 second case scans for all four API names |

**T69 most likely requires no production change at all.** That should be stated as a conclusion in the
brief rather than discovered in Phase 6 — a verification task whose honest output is "nothing to build, here
is what is now measured" is a legitimate outcome, and pretending otherwise invites inventing work.

## 6 · The rules this task answers

| | Text as read |
|---|---|
| `requirements.md:36` (R11) | *"The SPA SHALL NOT store them afterwards."* — the fifth of R11's clauses; T68 closed the third |
| `design.md:13` (L3) | *"**[ALL] Tokens in memory only.** Access tokens are never written to storage, logs, or analytics."* — about **tokens**; `tasks.md:135` cites it for recovery codes by analogy, which Phase 1 must resolve |
| `design.md:58-60` (L16) | the carve-out is `state`/`nonce`/`code_verifier`/return target and non-sensitive R29 input — *"This list is the entire carve-out"* |
| `agents.md:58` | *"Recovery codes are shown exactly once."* |
| `agents.md:82` | *"Never log or send to analytics: tokens, PINs, recovery codes, API keys, passwords, or PII."* — T68's AC7 |

**L3 names tokens, not recovery codes.** `tasks.md:135` cites it anyway. Phase 1 must decide whether T69
asserts L3's *letter* (tokens) or its *principle* applied to codes — and say which, rather than blurring
them.

## 7 · Open at the end of Phase 0

1. Does `history.state` belong to T69 or to task 24?
2. Is the **value-level** sweep T69's primary instrument, or does it belong in task 26's carve-out suite,
   where the key-level sweep already lives?
3. `FU-T68-1` defers copy-to-clipboard to **T70**. The clipboard is a persistence surface outside the page.
   If T69 asserts "no clipboard write", it forbids what T70 may legitimately build. Who owns that line?
4. Does T69 add the first `caches` / `cookieStore` source scan in the package, or is that task 116's?

**Phase 0 complete.**
