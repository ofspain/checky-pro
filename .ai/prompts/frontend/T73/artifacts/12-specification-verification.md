<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T73 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |
| **Produces** | `artifacts/12-specification-verification.md` |

## 1 · The task and its citations, clause by clause

> **73. Privileged bootstrap path.** The chosen path for unenrolled MERCHANT and ADMIN accounts works and shows
> no enrollment hint. Verifies `privilegedBootstrapPathEnrollsWithoutEnrollmentHint`. Cites R10, L5.
> — `tasks.md:139`

| Clause | Source | Where it is met | Verdict |
|---|---|---|---|
| "the chosen path" | L5, `design.md:27-37`: enroll while holding only `USER`, in the SPA's own wizard, then promotion; "no separate 'privileged bootstrap' UI". `package.md:68-69` puts first-login enrollment out of scope | The wizard at `MFA_PATH` (`routes.tsx:119`), attached under the session gate only (`:214`). No production change | **MET** |
| "works" | L5: "reachable because T19 only needs an authenticated bearer token, not a privileged role" | AC1: from `/app/home`, an opaque-token session completes begin → live code → ten codes → acknowledge with exactly the two contract requests. AC2: nothing on the path's import graph reads a role or factor or decodes a token, so the path cannot behave differently for a future MERCHANT | **MET** |
| "shows no enrollment hint" | R10, `requirements.md:29-31`: "The SPA SHALL NOT tell the user that enrollment is required" | AC3: no requirement or role word in any of the four rendered views or any `en.mfa` value. The refusal path is T28's, cited; its suite is green and unmodified (48/48) | **MET** |
| "no separate UI" | L5 | AC4: no bootstrap-named route, exactly one MFA route, session-gated and not public. AC5: the screen still names exactly three MFA endpoints | **MET** |

## 2 · Traceability matrix

| Requirement | Implemented? | Evidence | Test? | Deviation? |
|---|---|---|---|---|
| L5: USER-level wizard is the path | Yes (pre-existing, T66-T70) | `routes.tsx:119`, `:214` | AC1 ×3 | — |
| L5: no role reaches the path | Yes | 40-module graph; `routes.tsx` scanned, not expanded | AC2 ×5 | D1 overruled Phase 3 |
| R10: no "required" hint | Yes | `catalogue.ts` `mfa.*`, `home.*`; rendered views | AC3 ×3 | — |
| L5: no bootstrap UI | Yes | `PUBLIC_ROUTE_PATHS` `:99`, `AUTHENTICATED_ROUTE_PATHS` `:122` | AC4 ×3 | D3 narrowed, §3 |
| Bookkeeping (T70's judgement of T73) | Yes | `recoveryCodesRequireAcknowledgement.test.tsx:1155-1158` | AC5 ×2 | — |

## 3 · Deviations from the frozen brief, all recorded before this phase

1. **D3 narrowed** (Phase 5 §0). The eleven-path pin is `routesResolveUnderAppPrefixOnly.test.tsx:271-272`'s
   and is cited. The frozen text also mis-cited the eleven as "§4c's"; §4c lists nine, and the other two are
   the detail routes at `design.md:146-148`.
2. **AC2 gained a fifth case** (Phase 9): the cut is checked by declaration, not by name case. This adds to
   D1 and changes nothing in it.

**No LOCKED decision is violated.** L2 (no SPA first-login step: none added), L5 (no separate UI: AC4), L14
(route set unchanged: no production diff since `918b72db`), Rule 3 (no copy added).

## 4 · The four questions

1. **Complete?** Yes. The named test exists, with 17 cases.
2. **Every AC?** Yes, AC1-AC5, with the two recorded readings in §3.
3. **LOCKED violated?** No.
4. **Remaining risks:**
   - **`OQ-T73-1`:** nothing links to the wizard. A future MERCHANT has to be told the URL. The spec asks for
     no link, so this is the owner's design call.
   - **`OQ-T73-2`:** `auth.yaml` declares only `204` for `assignRole`, but the server answers 409 under D-031.
     This belongs to the R27 admin tasks.
   - **The scope of AC2 is this path.** R27 will legitimately read roles elsewhere. If an admin screen is
     ever imported by the wizard, the gate or the layout, AC2 fails, and it should.

## 5 · The spec defects, re-measured (eighth review)

- `requirements.md:36/38/40`: R11, R12 and R13 still say *"Blocked on Q1"*. Q1 closed 2026-10-08, and all
  three requirements are built.
- **`design.md:127-129` now contradicts T73's own L5.** It lists `accounts/me/mfa/totp` and
  `…/totp/confirm`, which are **this task's path**, under *"Not present in `auth.yaml` (do NOT invent)"*,
  with *"T19 is not built"*. Twenty-eight lines earlier, in the same file, L5 (`:29-30`) says those
  endpoints *"are now built … all in `auth.yaml`"*. A reader starting from §4c would conclude the
  bootstrap path cannot exist.

`spec/**` is the owner's to edit.

## 6 · Kimi's Phase 11

**Verdict accepted** (no test changes). Its manifest is right: 17 cases, and AC2 has 5. That is the
first correct recited count in seven reviews. **Its row table is not right:**

| Kimi | Actual |
|---|---|
| `TR-T73-24` "reverts the plain-string check" | -24 adds a **dynamic import** to `HomeScreen`. The re-export row is **-23** |
| `TR-T73-PH10` "targets the new case directly" | No such row exists. `PH10` is a tag, and its only row is -25 |
| "Phase 10 added one case and three rows" | The case and -23/-24 are **Phase 9's**. Phase 10 added -25 |
| Rows 3 and 4 under "AC1 driver" | Both are AC2 rows (a decode in the token holder; a role in the route table) |

The verdict is unaffected: the harness reading (24/24) matches the run.

## 7 · Gates, re-run in this phase

| | |
|---|---|
| Named suite | **17 / 17** |
| T28's suite, unmodified | **48 / 48** |
| Whole suite | **2676 / 2676**, 58 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Production diff since the freeze | **empty** |
| Harness (Phase 10) | **24 / 24 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **17 / 17** |

**PASS.** L5's bootstrap path holds in the SPA: it works under an ordinary session, nothing on it can tell
roles apart, and nothing on it says enrollment is required.
