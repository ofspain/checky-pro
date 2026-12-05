<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T70 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md`, `artifacts/10-mutation-run.txt` |

Kimi returns **17 findings: 14 Positive, 3 Observations, no defects, no required changes.** Its numbers
match Phase 7's exactly.

**Two of its factual claims are wrong**, and **a gap its fourteen Positives read past is real** — a case
and a mutation row were added for it. That is the fourth consecutive task where the review found nothing
and a self-pass found something.

---

## 1 · Kimi's findings, resolved

| | finding | verdict |
|---|---|---|
| I1 | the clipboard was built here, and correctly | ✅ accepted |
| I2 | the primitive follows the layer's rules | ✅ accepted |
| I3 | the gate is a state, not an action | ✅ accepted |
| I4 | acknowledging and copying do not remove the codes | ✅ accepted |
| I5 | nothing sent, nothing stored | ✅ accepted |
| I6 | no `beforeunload` barrier | ✅ accepted |
| I7 | the relative `to="account"` bug was caught and fixed | ✅ accepted |
| I8 | the outcome is reported only after the promise settles | ✅ accepted — **and §3 is the half it missed** |
| I9 | the scope table lives in the suite, not a shared module | ✅ accepted as an Observation; §2.3 |
| I10 | the census is updated comprehensively | ⚠️ **accepted, one claim wrong — §2.1** |
| I11 | the harness had **six** instrument defects | ⚠️ **seven — §2.2** |
| I12 | the vacuity guard is source-pinned | ✅ accepted |
| I13 | the label and the link are tested as claims about words | ✅ accepted |
| I14 | T68's case is narrowed, not deleted | ✅ accepted |
| I15 | the transport helper is on its eleventh copy | ✅ `FU-T43-2`, not this task's |
| I16 | T67's `F6` remains unexamined | ✅ **now carried by a fourth review — §2.4** |
| I17 | the citation check uses verification names | ✅ accepted |

## 2 · What the review got wrong, and what it left

### 2.1 · I10 says the exemption table covers `Heading` **and `FocusHolder`**. It covers one.

Measured at `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx:826-828`:

```ts
const RING_EXEMPT: Readonly<Record<string, string>> = {
  Heading: 'focused on every route change, so a ring would box the heading of every screen, mouse or not',
};
```

**`FocusHolder` is in `FOCUSABLE` and owes a ring** — the opposite of exempt, and the asymmetry is the
point. Both primitives carry `tabIndex={-1}`; `Heading` is focused programmatically on every route change,
so a visible ring would box the heading of every screen the visitor reaches, mouse or not, while
`FocusHolder` exists so a keyboard user can be **put** somewhere deliberately and must then be able to see
where they are.

**The error matters in the direction that hides work:** a reader who believed `FocusHolder` were exempt
would believe its focus ring is unpinned, and the case at `:843` is the only thing asserting it has one.

### 2.2 · I11 says Phase 7 lists six instrument defects. It lists seven (§2.1–§2.7).

A count error, and the sixth or seventh recited number to be wrong in this pipeline — T68's Phase 11 table
summed to 37 against a stated 38, T69's Phase 11 credited a header note that did not exist. The verdicts
have been sound every time; **the arithmetic has not.**

### 2.3 · I9's recommendation is sound and is not acted on

> *"Consider extracting the table to a shared `.ts` outside `src` if the project later adds a lint/type
> include for such files."*

That is the right condition, and it is not met today: `tsconfig.json`'s `include` is
`["src", "vite.config.ts"]` and the gate is `oxlint src`. **The condition is the finding** — recorded as
`FU-T70-1` so the next task that widens either include knows a table is waiting to move.

Its risk note — *"if T70 is deleted, the cross-suite rule vanishes"* — is true and bounded the same way
every suite is: `package.md` maps `recoveryCodesRequireAcknowledgement` to this file and Phase 12 checks it.

### 2.4 · I16: T67's `F6` is now carried by a **fourth** review

`WWW-Authenticate` is not CORS-safelisted, so T67's D1 — a 401 is final only when the response carries no
challenge — **degrades silently back into the operation-keyed rule D1 was chosen over** on any future
cross-origin surface. T67's Phase 13 carried it, T68's and T69's reviews carried it, and this is the fourth.
It is not T70's to fix and it is not getting smaller. Restated here so the next auth-boundary task inherits
it in the code's own vicinity rather than in an artifact nobody opens.

## 3 · The gap: an outcome reported to nobody

**Every clipboard-outcome case asserted through `text(container)`** — which is satisfied by the sentence
rendering **anywhere on the screen.** Including somewhere no assistive technology will ever announce it.

And announcing it is **the entire reason the outcome exists.** The codes stay on screen whether the write
succeeded or not, so a visitor who cannot see the screen has **no other signal at all** that their recovery
codes did or did not reach the clipboard. A line they are never told about is the same as no line — and
Phase 5 §2.4 argued for these two sentences on exactly that ground, then shipped six cases none of which
checked it.

**Added:** a claim about **where** — inside `StatusRegion`, which sets `role="status"` and
`aria-live="polite"` itself (rule 2) — and about the confirmation **surviving beside it**. A region that
swapped one for the other would announce that the copy failed while silently withdrawing the only sentence
saying the authenticator app is set up.

**`TR-T70-43`** moves the outcome out of the region and renders it beside the copy control. **Nothing a
sighted visitor sees changes:** same words, same screen, almost the same place.

**It is the same defect family as the other four in this task** — an assertion that reads something real
and says something else about it — and the fifth instance.

## 4 · Result

| | |
|---|---|
| **Named suite** | **38 / 38** |
| **Whole suite** | **2546 / 2546**, 55 files |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| **Harness** | **42 / 42 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |
| **per-case coverage** | **38 / 38 cases targeted by at least one row** |
| **Production code changed by this phase** | none |

## 5 · Carried forward

`FU-T70-1` (the scope table's shared home, on I9's condition) · `FU-T69-1` (the cross-tab channel payload)
· `FU-T68-1` **closed by this task** · `FU-T68-2` **closed by AC12** · `FU-T43-2` (eleven transport-helper
copies) · T67's `F6` · the four stale `design.md` markers.

**Phase 9 complete.**
