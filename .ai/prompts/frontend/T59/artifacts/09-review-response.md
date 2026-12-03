<!-- MODEL: Claude Opus 5 — Phase 9 (Review Response). -->

# frontend · T59 · Phase 9 — Review Response

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Result** | **21 cases** · 2335 / 2335 · `tsc` 0 · `oxlint` 0 · production unchanged |

---

## 1 · Kimi's findings: 16, all Positive, no recommendations — verified before accepting

All eight cited line ranges resolve to what they credit (`65-80` the `Surface` type with both fields,
`245-269` AC1, `271-283` the leak check, `286-300` AC4's scan, `302-323` the asymmetry, `366-387` AC5,
`421-438` AC7, `440-450` AC8). Nothing to reject this time — unlike T58's finding 8, which cited a `T173`
reference that did not exist.

**A clean sheet is not a reason to stop looking.** T56 and T58 both had real gaps surface at Phase 8, so I
ran my own adversarial pass.

## 2 · The gap I found: the premise chain had no link inside this suite

`installTransport` collected every posted path — built at line 119, returned at 122 — and **no assertion
read it.** Every use of `SURFACES[].endpoint` was a test name, an error string, a contract lookup, or an
exclusion-list membership check.

So the suite's two strongest claims were joined by nothing: **AC3a pins what `/accounts/verify-email`
declares, AC4 scans `VerifyScreen.tsx`,** and nothing said that screen calls that endpoint. The transport
answers every URL identically, so a screen posting to the other's endpoint would have passed all twenty
cases while both claims described an endpoint it never touches.

**Same defect class as the `canReadError`/`trigger` conflation Phase 6 caught** — a fixture field believed
to describe runtime behaviour while only ever checked against something else. Twice in one task, which
makes the reflex worth naming: *what reads this field, and does any assertion depend on what actually
happened?*

## 3 · My first fix was duplication, and the codebase said so

I added a per-surface case driving each screen and asserting the posted path. Then I checked whether
anything already covered it. **Four existing assertions do:**

| File | Assertion |
|---|---|
| `verifyFailureShowsOneUniformMessage.test.tsx:470` | `expect(sent[0]!.path).toBe('/accounts/verify-email')` |
| `verifyFromLinkShowsSuccessState.test.tsx:153, :676` | the same, twice |
| `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:184` | `.toBe('/accounts/password-reset')` |

The link was never unguarded in the **codebase** — only inside **T59**. Re-driving both screens to re-prove
it is exactly the duplication T173's pattern, and this suite's own AC7, exist to prevent. So the behavioural
case became a **citation** of those three files, which breaks if they are deleted and makes T59's dependency
on them visible.

> **The correction is the finding.** "Nothing asserts this" and "nothing asserts this *here*" call for
> opposite fixes, and only the second is true. Checking cost one grep and turned a duplicate into a
> citation.

## 4 · What was kept, because it is T59's alone

`sent` stays inside `Outcome`, so AC1's equivalence now also asserts **the posted path does not vary by
token state** — a claim no other suite makes. The existing four pin *which* endpoint each screen calls, once,
for their own scenario. Varying by token state is this task's dimension.

A lower bound came with it: each state must have posted something, so a screen that posts nothing fails
rather than passing on three identical empty lists — AC5's lesson, applied to a different field.

## 5 · Net change

| | |
|---|---|
| Cases | 20 → **21** |
| Whole suite | **2335 / 2335** |
| Production code | **unchanged** |
| Kimi findings actioned | none required; one self-found gap closed, then corrected |

Phase 10 adds rows for the citation case and re-runs the harness.

**Phase 9 complete.**
