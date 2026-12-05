<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T68 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once (R11 clause 3) |
| **Branch** | `spec/service-specs-and-ai-framework` |
| **Verifies** | `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce` |

| | |
|---|---|
| **Named suite** | 48 / 48 (38 logical cases) |
| **Whole suite** | **2480 / 2480**, 53 files (2432 at the Phase 3 gate) |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | 32 rows · **31/31 killed** · canary killed · **0 survivors** · **0 broken** · 1 disagreement (stronger than claimed) |
| **Per-case coverage** | **37 / 38**, one argued exemption |
| **Diff** | **14 files, +1395 / −98** |

---

## 1 · What shipped

Three production files and a catalogue group:

| File | |
|---|---|
| `app/ui/RecoveryCodeList.tsx` | **new, 64 lines.** The sixteenth primitive and the first that renders a *list*. `{ codes: readonly string[]; label: string; 'aria-describedby'?: string }` → `<ul aria-label>` with one `<li>` per code |
| `features/mfa/MfaEnrollmentScreen.tsx` | +118. The codes state, the derived empty case, the parsed confirm reply, and the confirmed branch |
| `app/ui/index.ts` | the barrel export |
| `i18n/catalogue.ts` | four `mfa.recoveryCodes*` keys |

Eleven instrument files carry the rest.

## 2 · The two decisions a reviewer should look at first

### 2.1 · The confirm call streams **and** parses its own body

Phase 4 froze, Phase 5 planned, and Kimi's Phase 3 §3.2 independently argued that the call should drop
`parseAs: 'stream'` and let `openapi-fetch` parse — all on the premise that an unparseable body surfaces as
`data === undefined` with `response.ok === true`.

**It does not. `openapi-fetch` awaits `response.json()`, which throws, and the whole call rejects.** The
named suite caught it: a `200` carrying `not json at all` rendered the confirm *failure* line.

For this operation that is unacceptable. `confirmIfUnconfirmed` is atomic and one-shot, so by the time a
body exists the enrollment is confirmed irreversibly; a visitor told it failed retries into a `409`, sees a
begin failure, and **never sees a recovery code** — the server kept only SHA-256 hashes. A truncated
response or a proxy's `200`-with-an-error-page is the realistic way in.

So the stream stays and the screen reads `response.clone().json().catch(() => undefined)`. The census row
is `reader` / `streams: true`, **the first of its kind** — and it satisfies the invariant rather than
evading it, because that invariant forbids a *non-reader* that fails to stream.

### 2.2 · The client asserts no count, although R11 says ten

`requirements.md:36` says *"the 10 recovery codes"*. `auth.yaml:244` declares an array of string with **no
`minItems` and no `maxItems`**; ten is `MfaService:38`'s constant and the `200`'s prose.

**T68 renders what it was sent.** A client enforcing ten would turn a server sending eight into a visitor
who gets **none**, on a one-shot irreversible operation. Enforcing the number cannot make the server
correct; it can only convert a server fault into total loss for the visitor. AC2 proves it with 1, 10 and
17 codes.

## 3 · R11 is not finished, and this PR does not claim it is

| clause | task | state |
|---|---|---|
| show the URI and QR | T66 | done |
| require a live code | T67 | done |
| **show the codes exactly once** | **T68** | **done** |
| *with an explicit acknowledgement* | T70 | **not built** |
| SHALL NOT store them afterwards | T69 | not built (AC8 asserts it narrowly) |

## 4 · Five instruments were green while measuring something else

Each was found by **running** something, never by reading it.

1. **T67's own lowercase-tag scan** reported `useState<readonly string[]>` as the screen rendering a
   `<readonly>` element. The canonical scanner already had both guards and records finding them the same
   way; T67 had written a weaker copy of an instrument that existed.
2. **A pin was satisfied by a comment.** `registrationAccepts:616` asserted *"the primitive count no longer
   says thirteen"* against the whole design-system file — and what satisfied it was **line 13 of that
   file**, prose about a hypothetical. Its sibling claimed the render-site count and matched the
   derived-bearers count. T67 found this class and fixed one of three copies; the other two are fixed here.
3. **The census's reader heuristic** knew two shapes and would have forced this call's row to claim
   `non-reader` — false — so a later task would have concluded the screen ignores a body it depends on.
4. **T66's AC10 forbade `.json(` anywhere in the screen** — the *second* needle in that one case to be
   file-scoped while its claim was about a call. It would have forced the confirm call back into the shape
   that misreports a `200`.
5. **The element-count table's prose was two rows stale** (*"Three rows is the whole set"* while the pin
   said five), and a case title said *"exactly twelve files"* while asserting fourteen.

## 5 · The process failure worth reading

**A `git add -A` during a background harness run committed a live mutant** (`TR-T68-5`) and pushed it — the
row making an empty-codes `200` report a *failed* enrollment, the exact defect this task prevents.

The damage compounds: `revert()` is `git checkout --`, which restores the **committed** state, so every
later revert **restored** the mutant. The baseline had been captured clean, so all 27 rows reported the same
three cases and the table printed a perfect score.

**And I misdiagnosed it twice before reading the output.** Seven predecessor cases went red; I read it as a
timing regression, wrote a helper, it didn't fix them, wrote a better helper, it didn't either. Dumping
`container.textContent` showed the mutated line immediately.

Written to project memory as a standing rule. `dirty()` guards a *leftover* mutant at startup; nothing can
defend against the operator committing one mid-run.

## 6 · The score printed `27/27, 0 survivors` twice while measuring nothing

| Run | printed | the audit said |
|---|---|---|
| 1 | `27/27` | **meaningless** — the committed mutant was the baseline |
| 5 | `27/27` | **5 of 37 cases targeted by no row** |

Four rows closed four of those gaps — the confirm re-sent on success, a code put in the catalogue, the
primitive wrapped in a layout `<div>`, the codes POSTed off-origin — each the sole witness for its case.

**The most valuable single finding was a survivor.** `TR-T68-23` rewrites the one-time warning to *"You can
always view them again later"* and **all 44 cases passed**, because every one compares rendered text to
`en.mfa.recoveryCodesWarning` and the mutation moves both sides together. D8 — the one decision nobody
challenged in Phase 3 — was asserted nowhere.

Two rows carry written-down limits instead of scores: `TR-T68-6` and `TR-T68-7` are both unkillable
behaviourally while D7 unmounts the form on success, so each is held by a source pin with the argument at
the pin. `TR-T68-7`'s pin exists **because Phase 8 credited one that did not** — a false reassurance about
coverage, which is indistinguishable from coverage until something breaks.

## 7 · Three recitations that measurement corrected

| recited | measured |
|---|---|
| the element census cannot pin a variable `<li>` count (Kimi §5.4) | it counts **distinct source tags**; an ordinary `: 2` row |
| `RENDER_SITES` and `FOCUSABLE` grow; the union pin → 34 | neither grows; the union is render-sites ∪ primitives, so **31** |
| T69–T72's verification names | **three of four wrong**; AC14 asserts them against `tasks.md`, which is the only reason they are right |

## 8 · Spec findings, logged and not fixed

`requirements.md:36` and `design.md:127-129, 207` still mark R11 and the confirm endpoint *"Blocked on Q1"*
and *"Not present in `auth.yaml` (do NOT invent)"* — while `auth.yaml:225` declares it and two tasks have
shipped against it. `design.md:29-30` contradicts `:127-129` directly. T67 logged the same; `spec/` is
never modified.

## 9 · Commits

`2841a426` (Phase 2) → `f1b0a7a5`, with Kimi's `cc0bc7e9`, `08-independent-review` and `11-test-review`
pulled in between. Phase 4's freeze, Phase 5's plan, Phase 6's implementation and notes, Phase 7's harness,
Phase 9's resolution, Phase 10's audit, and this phase.

**Phase 13 complete. T68 closed.**
