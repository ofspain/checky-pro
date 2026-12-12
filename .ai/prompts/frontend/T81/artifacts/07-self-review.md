<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T81 · Phase 7 — Self Review

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Harness** | `07-mutation-harness.py`, 45th copy, machinery byte-identical to T80's (checked by diff) |
| **Runs** | `07-mutation-run-pass1.txt` (all 25 rows); `-row9.txt`, `-row20.txt`, `-row23.txt` (alone, after the flake fix) |

## 1 · Result

| | |
|---|---|
| Rows | 25: 1 canary, 22 regressions, 2 predicted survivors |
| Regressions | **22 / 22 killed** (21 own; TR-T81-9 inherited, §3) |
| Canary | TR-T81-1 (nobody may see the area) killed, 11 failures |
| Predicted survivors | TR-T81-10, TR-T81-16: **survived, as predicted** (§2) |
| Broken | none |
| Per-case | **14 / 15** by a non-canary row; the 15th is the `tasks.md` record case |

## 2 · The two survivors measure prose claims

| Row | Claim it tests | Verdict |
|---|---|---|
| TR-T81-10 no padding before `atob` | `atob` is forgiving-base64: unpadded input decodes when well-formed | **Held.** The padding line is defensive, not load-bearing, in jsdom/Node; kept, since it costs nothing and matches `idTokenNonce.ts` |
| TR-T81-16 Kimi's relative link `to={ADMIN_PATH}` | Resolves to `/app/admin` only because the layout route is pathless | **Held.** The freeze's change to `` `/${ADMIN_PATH}` `` is the tree's convention, not a fix; recorded as such, not claimed as a defect |

Kimi's other relative path, the **redirect** (TR-T81-14), is a defect and is killed: it lands on `/app/admin/home`.

## 3 · A prediction that was wrong, and a flake that was found

**TR-T81-9 (no UTF-8 step)** was predicted to survive and was killed. **By source pins, not behaviour:** T19's and
T30's decoder allowlists require every allowlisted decoder to use `TextDecoder` and `Uint8Array.from`. Behaviourally
the prediction held, since roles are ASCII. Re-labelled `inherited`.

**Its pass-1 kill also named two cases in `loginChallengeRunsInsideSasFlowAndResumesAtCallback`**, and rows 20 and 23
listed that file too. None of the three mutants can reach sign-in. **This was OQ-T78-2, named at last:**

| | |
|---|---|
| Cases | `adds no second hand-over and no fifth stored key when the button is clicked twice`; `CONTROL: a counter installed after the click sees nothing at all` |
| Cause | Both asserted one hand-over after **two fixed `setTimeout(0)` turns**; the hand-over waits on real `crypto.subtle.digest` (`pkce.ts:101`), which Node runs off-thread and which, under the load of a parallel whole-suite run, can outlast two turns |
| Proof | Slowing `digest` by 30 ms fails **exactly these two**, `expected [] to have a length of 1`: the "2 failures" every sighting reported (T78, Kimi T80 Ph8, here) |
| Fix (`aebcbf46`) | `untilHandover()`: turns until a hand-over lands (bounded at 500), then as many again so a racing second one has equal time |
| Fix verified | slowed: 54 / 54; **slowed with `SignInScreen`'s guard removed: the double-click case fails**; normal: 54 / 54 |
| Rows re-run alone | 9: 4 → 2 failures, 20: 3 → 2, 23: 3 → 2. Exactly the flake's share gone, the file absent from all three |

## 4 · Per-case audit (canary excluded)

All AC1-AC6 behavioural cases are killed by at least one regression; the thinnest are the malformed-token CONTROL
(TR-T81-6) and the two catalogue/console cases (two rows each). The MutationObserver "never mounts" assertion is
what kills TR-T81-17 (screen rendered, then redirected); without it that row would pass AC2's location check.

## 5 · Gates

Named **15 / 15**; whole **2801 / 2801**, 65 files; `tsc` 0; `oxlint` 0.
