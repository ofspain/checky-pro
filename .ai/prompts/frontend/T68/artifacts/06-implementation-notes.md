<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T68 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |
| **Commits** | `8865efa6` (implementation), `51a072f5` (the named suite) |

| | |
|---|---|
| **Named suite** | 44 / 44 |
| **Whole suite** | **2476 / 2476**, 53 files (2432 before) |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |

---

## 1 · The one decision this phase reversed

**D1 and D2 as frozen were wrong, and the named suite is what proved it.**

Phase 4 froze, and Phase 5 planned, that the confirm call would drop `parseAs: 'stream'` and let
`openapi-fetch` parse the body — on the stated premise that an unparseable `200` would surface as
`data === undefined` with `response.ok === true`, landing in D6's branch. Kimi's §3.2 had argued the same
shape from the same premise.

**Measured, by AC6's third case: `openapi-fetch` awaits `response.json()`, which throws, and the whole
call rejects.** A `200` carrying `not json at all` rendered the *confirm failure* line.

For this operation that answer is not acceptable, and the reason is the same one that made T67 stream:

- `confirmIfUnconfirmed` is an **atomic one-shot transition**, so by the time any body is on the wire the
  enrollment is confirmed, server-side, irreversibly.
- A visitor told it failed will retry, get `MfaAlreadyEnrolledException` (409), see the begin failure, and
  **never see a recovery code** — the server kept only `Hashing.sha256(rawCode)`.
- The realistic way in is not a malicious server: it is a truncated response, or a proxy returning a `200`
  with an HTML error page.

**What shipped instead:** `parseAs: 'stream'` stays, and the screen reads
`response.clone().json().catch(() => undefined)`. The clone is because the stream is handed back as `data`
and must stay unread; the catch is because a parse failure *is* the case being handled.

The census row is `{ kind: 'reader', streams: true }` — **the first such row in the tree**. That satisfies
the invariant rather than evading it: the invariant forbids a *non-reader* that fails to stream, which is a
call ignoring a body while letting the client parse it. A reader that streams and parses defensively is the
opposite failure mode.

## 2 · Five instruments were green while measuring something else

None of these was found by reading. Each was found by running something.

### 2.1 · T67's own lowercase-tag scan reported correct code as broken

AC14 scanned with a bare `/<([a-z][a-zA-Z0-9-]*)/g`, so `useState<readonly string[]>` was reported as the
screen rendering a `<readonly>` element. The canonical scanner at
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:235` already had both guards and **records that it
found them by measurement too** (`Promise<string>` and `Set<string>` had put two JSX-free files into its
derived set). T67 wrote a weaker copy of an instrument that already existed.

### 2.2 · A pin was satisfied by a comment

`registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx:616` asserted *"the primitive count no
longer says thirteen"* with `toMatch(/toHaveLength\(13\)/)` over the whole design-system file. What
satisfied it was **line 13 of that file** — `AC2. expect(derived).toHaveLength(13) fails`, prose about a
hypothetical. Its sibling claimed to witness the render-site count and matched the derived-bearers count.
The union pin was the loose regex T67 fixed in **one** of three copies.

All three are now anchored to the assertion they name, by that assertion's own message string.

### 2.3 · The census's reader heuristic was blind in the dangerous direction

It knew two shapes: binding the awaited result, and naming `data` in a settle handler. A call that streams
and then reads `response.clone().json()` is as much a reader — the body is read either way — but the scan
saw only `{ response }` and would have forced the row to claim `non-reader`, **which is false**, so a later
task reading that row would conclude this screen ignores a body it depends on. It now knows the third shape.

### 2.4 · T66's AC10 forbade `.json(` anywhere in the screen

The **second** needle in that one case to be file-scoped while its claim was about a call; T67 had to do
the same surgery to `/parseAs/`. A file-level needle here would have forced the confirm call back into the
shape that misreports a `200`. Now positional: exactly one `.json(`, and not in the begin call's handler.

### 2.5 · The element-count table's prose was two rows stale

*"Three rows is the whole set"* while the pin said five. The number now lives only in the assertion, and
the case title that said *"exactly twelve files"* while asserting fourteen no longer carries a number.

## 3 · The freeze predicted five sites that do not exist, and one number wrong

| Predicted | Measured |
|---|---|
| `RENDER_SITES` grows | **No** — the screen has been a render site since T66 |
| `FOCUSABLE` grows | **No**, and there is no completeness pin forcing it |
| the union pin → 34 | **31.** "The union of the two pinned lists" is render sites ∪ primitives, not the two catalogue lists. One new primitive, one more file |
| `ELEMENT_COUNT_EXCEPTIONS` needs a variable-count exception (Kimi §5.4) | an ordinary sixth row, value `2` |

Two were caught in Phase 5 by grep, two in Phase 6 by running the suite. The cost of each was one command.

## 4 · And the exclusion list caught me reciting

Three of the four verification names for T69–T72 were written from memory and **three were wrong**:

| | written | actual (`spec/frontend/tasks.md:135-138`) |
|---|---|---|
| T70 | `recoveryCodeAcknowledgementGatesCompletion` | `recoveryCodesRequireAcknowledgement` |
| T71 | `mfaDisableRequiresPasswordAndCode` | `disableMfaRequiresPasswordAndCode` |
| T72 | `recoveryCodeRegenerationInvalidatesOldCodes` | `regenerateRecoveryCodesShowsOnce` |

Only T69's was right. AC14's first case asserts them against the spec file, which is the only reason they
are right now — and is precisely why an exclusion list must be *asserted* rather than written down.

## 5 · Every count was measured, never adjusted

The permitted-hit rows were produced by a replica of each scan's own regex over stripped source:

| file | hit | before | after |
|---|---|---|---|
| `MfaEnrollmentScreen.tsx` | `mfa` | 22 | **28** |
| `MfaEnrollmentScreen.tsx` | `recovery` | — | **15** |
| `app/ui/RecoveryCodeList.tsx` | `recovery` | — | **2** |
| `app/ui/index.ts` | `recovery` | — | **2** |
| `i18n/catalogue.ts` | `authenticator` | 6 | **7** |
| `i18n/catalogue.ts` | `recovery` | — | **7** |

The `recovery` count on the screen was **re-measured, not incremented**, after the parse fix: it went from
14 to 15 because `body?.recoveryCodes` spells the word once more.

## 6 · Deviations from the frozen brief

| # | Deviation | Why |
|---|---|---|
| **1** | D1/D2's mechanism: the stream stays and the screen parses the clone | §1 — the freeze's factual premise about `openapi-fetch` was wrong. **D6's requirement is unchanged**; only the mechanism that reaches it is |
| **2** | the census row is `reader`/`streams: true`, not `reader`/`streams: false` | follows from deviation 1; permitted by the invariant, and the heuristic had to learn the shape |
| **3** | T66's `parseAs` needle stays at **one**, not zero | follows from deviation 1. Phase 5 planned zero |
| **4** | three instruments outside the plan were corrected (§2.2, §2.3, §2.4) | each blocked or falsified this task's work; two are pre-existing defects T67 half-fixed |
| **5** | AC2's source scan forbids `/\b10\b/` and `/\bten\b/i` in both new files | stronger than the freeze's wording, and it is what makes D5 measurable rather than asserted |

## 7 · Carried forward

`FU-T68-1` (copy-to-clipboard → T70), `FU-T67-1` (`useMemo` the QR encode), T67's **F6** (the CORS
assumption behind D1's second term), `FU-T43-2` — **now nine copies** of the typed-transport helper, and
the ninth is the first to answer the begin call differently per case.

**One new observation for Phase 13:** three consecutive tasks have now narrowed the same scope-exclusion
scan in a file they share. That is a standing liability, not three accidents — `TR-T68-27` asks whether a
fourth could empty it unnoticed.

**Phase 6 complete.**
