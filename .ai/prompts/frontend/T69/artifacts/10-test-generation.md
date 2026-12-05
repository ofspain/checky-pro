<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation). -->

# frontend · T69 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `10-mutation-run.txt` |

| | |
|---|---|
| **Named suite** | **25 / 25** (25 logical cases, 13 blocks) |
| **Whole suite** | **2505 / 2505**, 54 files |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | **25 rows** · **24 / 24 killed** · canary killed · **0 survivors** · **0 broken** · **0 disagreements** |
| **Per-case targeted coverage** | **25 / 25** |
| **Sole-witness rows** | **12** |
| **Production code changed** | **none** — AC9 proves it |

---

## 1 · The manifest

| AC | Cases | Claim |
|---|---|---|
| — | 1 | two distinct fixture sets, real-shaped and guarded (**AC11**) |
| AC1 | 4 | no code as a stored **value**, under any key, either store — + the permitted-key control and the `setItem`-mapping control |
| AC2 | 3 | no code to `pushState`/`replaceState`, none left in `history.state`, + control |
| AC3 | 2 | no code in path, query or fragment, + control |
| AC4 | 2 | no code in `document.cookie`, + control |
| AC5 | 3 | no code in `window.name` or `document.title`, + control |
| AC6 | 1 | production names no `indexedDB`/`openDatabase`/`caches`/`cookieStore` — **text** |
| AC7 | 1 | no code from a previous enrollment renders in the same tab |
| AC8 | 1 | no writer added to T22's allowlist, no key to the L16 carve-out |
| AC9 | 2 | both MFA files name no storage **or channel** API, + the comment control |
| **AC10** | 1 | **the flow driver asserts every code rendered before any sweep runs** |
| AC12 | 1 | the written limits are still written |
| AC13 | 1 | T22's deferral names this suite |
| AC14 | 1 | the clipboard snapshot |
| AC15 | 1 | authority is R11 clause 5, not L3 |

**Nine of the twenty-five are controls.** For a suite of negatives that is the right proportion: a sweep
that cannot report DIRTY is indistinguishable from a sweep that found nothing.

## 2 · Five runs, and the headline figure was misleading in three of them

| Run | printed | the audit said |
|---|---|---|
| 1 | `17/22, 2 survivors, 3 BROKEN` | the whole `own`/`inherited` column was invalid |
| 2 | `22/22, 0 survivors` | one disagreement — **the row was wrong, not the suite** |
| 3 | `22/22, 0 survivors, 0 disagreements` | **one case targeted by no row** |
| 4 | `23/23, 0 survivors, 0 disagreements` | 25/25 targeted |
| **5 (final)** | **`24/24, 0 survivors, 0 broken, 0 disagreements`** | **25/25 targeted, 12 sole witnesses** |

Runs 3 and 4 both printed flawless lines. Run 3 had a hole; run 4 was missing the surface Phase 9 found.
**A kill count answers "did every row die?" The audit answers "is every case measured?" — and neither
answers "is every surface rowed?", which is what Phase 7's open questions were for.**

## 3 · Eight instrument faults, six mine, every one found by the harness

Not one was found by reading the code.

| | Fault | Found by |
|---|---|---|
| 1 | `OWN_TESTS` named **T68's** suite, so 23 rows' attribution was invalid | run 1's disagreements |
| 2 | three rows emitted `${{…}}` — unparseable TypeScript | run 1's `BROKEN` |
| 3 | sweep and control held **separate copies** of the mapping | `TR-T69-14` surviving |
| 4 | the vacuity guard was itself unguarded | `TR-T69-18` surviving |
| 5 | `TR-T69-9`'s premise was false — a write nobody reads cannot surface | run 2's disagreement |
| 6 | AC8's pin was file-scoped for a claim about a table | the pin failing on arrival |
| 7 | AC9's control was targeted by no row | run 3's per-case audit |
| 8 | `TR-T69-25` mutated **a comment** — a no-op wearing a strong description | run 4's survivor |

**Fault 5 is the one worth keeping**, because the fix went to the *claim*. AC7 had asserted sole ownership
of module-scope caching; the render is gated on `status === 'confirmed'` which resets per mount, so the
defect is invisible to any render assertion — and
`auth/signOutClearsMemoryAndEndsSasSession.test.tsx:670` already owns the surface package-wide. Citing an
existing instrument beats restating it, and claiming a surface I could not reach would have been the
decoration this task was built to avoid.

## 4 · The twelve sole-witness rows

`TR-T69-7` `window.name` — **no key inventory could ever have caught it** · `TR-T69-8` `document.title` ·
`TR-T69-13` the clipboard snapshot · `TR-T69-14` the shared-mapping control · `TR-T69-17` AC9's scan ·
**`TR-T69-18` AC10, the vacuity pin** · `TR-T69-19` AC8's table-scoped pin · `TR-T69-20` T22's named
deferral · `TR-T69-21` the written limits · `TR-T69-22` the authority · `TR-T69-24` AC9's comment control ·
**`TR-T69-25` the cross-tab channel**.

**Eight of twelve are instrument-integrity rows.** With no production code to break, most of a
verification-only task's risk lives in the measuring equipment — and this task's own fault list is the
evidence.

## 5 · No exemptions

Unlike T68, which carried one argued exemption (a spec-citation case that cannot be mutated because `spec/`
is never modified), **every case here is targeted by a row.** AC15 cites `requirements.md` and `package.md`
but also pins the suite's own header, which is mutable — so `TR-T69-22` reaches it.

## 6 · Deviation from Phase 7's figures

Phase 7 recorded 24 rows and 25/25 coverage; this phase records 25 rows and 25/25. The difference is
`TR-T69-25` and AC9's channel extension, both added in Phase 9 (§3 of that artifact). Phase 7's numbers
were accurate when written and are left as written.

**Phase 10 complete. Stopping at the Phase 11 gate.**
