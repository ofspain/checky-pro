<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation / harness rerun). -->

# frontend · T67 · Phase 10 — Test Manifest and Harness Rerun

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `artifacts/10-mutation-run.txt` |

| | Phase 7 | **Phase 10** |
|---|---|---|
| named suite | 47 / 47 | **48 / 48** |
| whole suite | 2431 / 2431 | **2432 / 2432**, 52 files |
| harness rows | 29 | **41** |
| regressions killed | 27 / 27 | **39 / 39** |
| survivors · broken · disagreements | 0 · 0 · 0 | **0 · 0 · 0** |
| **per-case targeted coverage** | **26 / 43** | **40 / 43**, three argued exemptions |

---

## 1 · The number this phase exists for, and what it found

Phase 7 ended at **29 rows, 27/27 killed, no survivors, no broken rows, no disagreements**. By every
figure the harness prints, it was clean.

A **per-case audit of its own output** — which case does each row actually kill? — showed **17 of 43 cases
targeted by no row at all**. A kill count answers *"did every row die?"*. It does not answer *"is every
case measured?"*, and the gap between those two questions is where this project has repeatedly found
cases that pass for the wrong reason. Writing ten rows to close it found **three**:

### 1.1 AC3's notice case was vacuous in exactly the direction it guarded · **the worst of the three**

It asserted `takeSignInNotice() === null` and nothing else — and it **passed under every mutant that
restores the wrong sign-out**. `takeSignInNotice` is **single-read**, and the sign-in screen that the
broken path navigates to consumes the notice to render its own copy. So the store is empty whether the
visitor was wrongly signed out or not.

This is the **same trap AC4's first draft fell into, arriving in mirror image**: there the notice was
expected and absent, here it was absent and meaningless. The observable that survives both is the one the
visitor has — whether that sentence is on the screen — and that is what the case asserts now.

### 1.2 AC13's literal-sentence scan could not see the shape that actually happens

It matched a sentence only **inside quotes**. `TR-T67-37` was written to kill it and **survived**, because
the mutant puts the sentence in **JSX text** — `<Text>Your authenticator app is set up now.</Text>` — which
needs no quotes at all. That is how copy really drifts out of a catalogue, so the scan was guarding the
less likely half. Both shapes are now matched.

### 1.3 AC16's no-password-field case checked the one render with no fields at all

It used a `200`, and a `200` **unmounts the whole form** (D4). So it was asserting the absence of a password
input in the render that contains no input of any kind, and `TR-T67-40` — a `PasswordField` added to the
form — survived it. The case was true for a reason unrelated to its claim. It now asserts on the render
where the form is up (and counts the inputs: exactly one), and on the success render separately.

**None of the three was found by review.** Kimi's Phase 8 read the suite and returned sixteen Positives;
my own Phase 7 self-review read it too. What found them was asking, row by row, *which case dies here* —
and getting the answer "not the one in the label".
## 2 · Test manifest — 43 `it` blocks, 48 cases

Two blocks are `it.each`: AC2's expands to four (one per status) and AC5's to three (empty, spaces,
tabs-and-newlines). Every row below names the acceptance criterion from the **frozen brief** (Phase 4
§table) and the requirement or decision behind it.

### `enrollmentConfirmRequiresLiveCode` — the named test from `package.md` §8

| # | Case | AC | Verifies |
|---|---|---|---|
| 1 | sends ONE POST to the contract path, with the bearer and the code, and reaches the confirmed state | AC1 | R11, L6 |
| 2 | reaches the success state through the ROUTE TABLE, not a hand-mounted component | AC1 | L14 — the screen is the one at `MFA_PATH`, behind `RequireSession` |
| 3a-d | treats 400 / 401 / 404 / 409 as a failure and never as success | AC2 | R11 — enumerated, because `response.ok` is one branch |
| 4 | treats a transport failure as a failure, which carries no verdict on the code at all | AC2 | R11 |
| 5 | does not clear the access token | AC3 | D1, `agents.md:64` |
| 6 | does not set the session-ended notice, which would state something false | AC3 | D1 |
| 7 | does not navigate away from the enrollment screen | AC3 | D1 |
| 8 | sends the confirm request EXACTLY ONCE, with no silent re-send | AC3 | D1 — pins the post-renewal re-send *now*, while renewal always rejects |
| 9 | keeps the form mounted, and a second attempt succeeds on a 200 | AC3 | R11 — "a wrong code mutates nothing", so the retry is retyping |
| 10 | renews, and runs the session-ended path, when the 401 carries a bearer challenge | **AC4** | **D1 — the case that separates D1 from the mechanism it replaced** |
| 11 | and the two shapes differ in NOTHING but the header, which is why the header is the test | **AC4** | D1 |
| 12 | scopes the rule to the OPERATION, not to the client | **AC4** | D1 — added in Phase 7 after TR-T67-5 died only outside this suite |
| 13 | declares the confirm operation, and ONLY it, as a final-401 operation | AC4 | D1 |
| 14a-c | refuses an empty / whitespace / tabs-and-newlines code locally and sends no request | AC5 | R11, `TotpCodeRequest.@NotBlank` |
| 15 | CONTROL: the same journey with a real code DOES send one | AC5 | non-vacuity of 14 |
| 16 | sends the TRIMMED value, not the one the guard inspected and then passed over | AC5 | added in Phase 7 for TR-T67-15 |
| 17 | shows the catalogue line verbatim and leaks no field of the problem document | AC6 | D5, `agents.md:66` |
| 18 | says nothing about the CODE, because for two of its four statuses the code was never the problem | AC6 | **D5** — a claim about the words, not the render |
| 19 | shows the same line for all four statuses and the transport failure | AC6 | D5 |
| 20 | sends ONE request when submit is pressed twice before the first settles | AC7 | D6, and `confirmIfUnconfirmed` server-side |
| 21 | writes no storage, sets no cookie and touches no clipboard | AC8 | L3, L16, R29 — with a spy control |
| 22 | clears the code once it has been spent, and KEEPS it when the attempt failed | AC8 | **F1**, applied in Phase 9 — see §3 |
| 23 | names no persistence API in the production sources this task added | AC8 | L16 |
| 24 | makes exactly two same-origin requests and adds no fetching element | AC9 | L9 — see the freeze correction in §4 |
| 25 | names no off-origin URL in the sources this task added | AC9 | L9 |
| 26 | labels the field from the catalogue, through a real label-for association | AC10 | L11 |
| 27 | is reachable and operable by keyboard, and its value is what was typed | AC10 | L11, D2 |
| 28 | moves focus to the heading on arrival, to the FIELD on a confirm failure, and back on success | AC10 | **D7** — the asymmetry is the claim |
| 29 | points the field at the failure line while there is one, and at nothing when there is not | AC10 | D7 — both halves, after Phase 7 |
| 30 | caps, patterns and filters nothing: a 20-character non-numeric code reaches the transport | AC11 | **D2** — behaviour, not an absent attribute |
| 31 | declares no maxLength, pattern, minLength or digits-only filter in the field | AC11 | D2 |
| 32 | renders none of them, stores none of them, and still reaches the confirmed state | **AC12** | D11, `agents.md:58` — negative paired with positive |
| 33 | does not read the response body at all, which is stronger than not rendering it | AC12 | D11 + T175's invariant |
| 34 | unmounts the QR and the provisioning URI once confirmed, so a secret stops being displayed | **AC15** | **D4** — the only case for AC15, and it lives in AC12's describe |
| 35 | uses exactly the mfa.* keys the catalogue declares, with no key unused and none invented | AC13 | L11 |
| 36 | renders each of T67's five keys in the state it is named for | AC13 | **F10** — set equality cannot see a key in the wrong state |
| 37 | spells no sentence of its own in either file this task added | AC13 | L11 |
| 38 | is exported from app/ui and renders exactly a label and an input, in that order | AC14 | D2, D10 |
| 39 | is rendered by the screen, which spells no lowercase element of its own | AC14 | D10 |
| 40 | takes no className and no style, so no screen can style around the layer | AC14 | D10 — enforced by the type, so a violation fails `tsc` |
| 41 | names each excluded task by the verification that owns it | AC16 | scope |
| 42 | builds none of what those tasks own | AC16 | scope |
| 43 | renders no password field, which is how T71 would arrive early | AC16 | scope |

**Every one of the sixteen acceptance criteria has at least one case.** AC15's single case sits inside
AC12's `describe` because the two assert the same render — but a reader scanning `describe` names would
conclude AC15 is unmapped, so it is called out here and in the suite.

### Tree-wide instruments this task is also held by

Not written for T67, and they caught things T67's own suite did not:

| Suite | What it holds over T67 |
|---|---|
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead` | **found the `parseAs` defect in Phase 6** — the one real bug in this task |
| `app/screensRenderThroughDesignSystemPrimitivesOnly` | `TotpCodeField` as a primitive: no length cap, required utilities, focusability, ref target, the catalogue key-set pin |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback` | that T67's field is **not** a login credential surface; its DOM scan is what proves the sign-in screens stay clean |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` | that none of T67's copy reaches a failed sign-in |
| `auth/unauthenticatedRoutesRedirectToSignIn` | the cross-file witnesses — two of which were watching the wrong number until Phase 6 |
| six boundary suites (`parallel401s…`, `siblingTabsShareOneRenewal`, `failedRenewal…`, …) | that D1 did not un-scope renewal for the rest of the auth client |
| `features/mfa/enrollmentBeginShowsProvisioningUriAndQr` | T66's claims, two of which T67 had to narrow |

## 3 · The ten rows this phase added

| Row | What it does | Its witness |
|---|---|---|
| **TR-T67-32** | **two edits at once:** inverts the header term **and** makes `renew()` resolve | AC3's exactly-once case — the re-send needs both a renewal that succeeds and a 401 that is not final, and **no single mutation gives both**. Until silent re-auth is built, that case pins behaviour nothing else in the tree can reach. |
| **TR-T67-33** | writes the code to `sessionStorage` | AC8's spies — the thing they exist for |
| **TR-T67-34** | **fetches the QR from an off-origin image service**, handing the provisioning URI, and so the TOTP secret, to a third party | AC9's off-origin scan and AC14's bare-element case. L9 forbids exactly this, and it is the most expensive single line anyone could write on this screen |
| **TR-T67-35** | `readOnly` on the input — renders, labels and focuses correctly, accepts nothing | AC10's keyboard case |
| **TR-T67-36** | declares a sixth catalogue key and never uses it | AC13's set equality — **the half nothing else measured**: copy no visitor can reach, which is how a renamed key leaves its predecessor behind |
| **TR-T67-37** | a literal sentence as JSX text | AC13's literal scan, **after §1.2 fixed it** |
| **TR-T67-38** | wraps the primitive's two elements in a `div` | AC14's element census |
| **TR-T67-39** | gives the primitive a `className` prop | AC14's type assertion |
| **TR-T67-40** | a `PasswordField` on this screen — T71's, two edits for the import and the render | AC16's source scan and its DOM case, **after §1.3 fixed it** |
| **TR-T67-41** | calls T72's regenerate endpoint — which would **invalidate the ten codes the confirm reply had just minted** | AC9's request count and AC16's scope scan |

## 4 · The three cases no row targets, and why that is right

| Case | Why no row |
|---|---|
| *reaches the success state through the ROUTE TABLE* | **a diagnostic, not a criterion.** Its own purpose is "if the route stopped resolving, every other case would pass against nothing" — and a mutant to the route element proves that by failing all 43. A row would measure T40's route table, not T67, and would say nothing the other 42 failures did not. |
| *CONTROL: the same journey with a real code DOES send one* | **it is the non-vacuity control** for AC5's three refusal rows. Its job is to fail when the harness or the transport is broken; a production mutant that silenced it would fail AC1 first. |
| *names each excluded task by the verification that owns it* | the only mutation that reaches it is an edit to **`spec/frontend/tasks.md`**, and `spec/` is never modified in this project. `REVERT_PATHS` is `frontend/src` only, so the harness cannot even revert such an edit safely. |

Each of these is a case whose value is real and whose criterion a production mutant cannot reach — which
is the exemption this project allows for an **artifact**, never for a source comment.

## 5 · Which run each number comes from

Stated because the two fixes in §1.2 and §1.3 landed between runs, and a reader is entitled to know which
figure was measured when:

| Run | Rows | Result |
|---|---|---|
| Phase 7 final | 29 | 27/27, 0 survivors, 0 broken, 0 disagreements |
| Phase 10 first | 41 | **39/39**, 0 survivors, 0 broken, 0 disagreements — but `TR-T67-37` and `TR-T67-40` died by **other** cases, not the ones they were written for |
| `TR-T67-37`, `TR-T67-40` re-run individually after the fixes | 2 | both `KILLED/own`, each now killing the case in its label |
| Phase 10 final (`10-mutation-run.txt`) | 41 | the record of record |

The headline `39/39` is unchanged across those, which is the point of §1: **it was already 39/39 while two
rows were measuring the wrong thing.**

## 6 · One correction to the frozen brief

**AC9 as frozen says "exactly ONE same-origin request".** That is wrong, and it was wrong when it was
frozen: T67's journey begins with T66's `POST /accounts/me/mfa/totp`, so the screen necessarily makes two.
The case asserts the exact ordered pair `['/accounts/me/mfa/totp', '/accounts/me/mfa/totp/confirm']`, which
is **stronger** than the frozen wording — it would catch a third request, a missing one, or the wrong order
— so the deviation is recorded rather than the brief being honoured literally. The freeze's tag list for
AC9 (`img`/`iframe`/`script`/`link`) is likewise widened to nine element names.

## 7 · Carried forward

`FU-T67-1` (`useMemo` the QR encode, rejected in Phase 9 as an optimisation). **F6** — `WWW-Authenticate`
is not CORS-safelisted, so D1 degrades silently on any future cross-origin surface — for Phase 13.
`FU-T43-2`, the transport helper's eighth copy. The four `Q1` spec findings from Phase 1, still logged and
still unfixed.

**Phase 10 complete. Phase 11 is Kimi 2.7's test review.**
