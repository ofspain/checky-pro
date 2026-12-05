<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T71 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this file |
| **Verification** | `disableMfaRequiresPasswordAndCode` |

## 1 · Result

| | |
|---|---|
| Regressions | **49 / 49 killed** |
| Canary | `TR-T71-41` — **killed** (a survivor would mean every negative claim in the file is free) |
| Survivors | **none** |
| Broken | **none** |
| Disagreements | **none** |
| Per-case coverage | **52 / 52 cases targeted by at least one row** |
| Whole suite | 2598 / 2598, 56 files · `tsc` 0 · `oxlint` 0 |

**That is the third run. The first two are the content of this phase.**

## 2 · What the first run found, and why a clean score would have hidden it

Run 1: **39/41 killed, 1 survivor, 1 broken, 3 disagreements.** All three were findings.

### 2.1 `TR-T71-19` SURVIVED — and the honest answer is that nothing can see it

Deleting the two setters that clear the password and the code after a 204 is detected by **nothing**. The
reason is not a gap in the suite; it is the screen's own shape. After a 204 the form unmounts and `status`
is terminal, so a credential still held in state reaches no DOM, no URL and no store, and the form never
comes back to submit it.

So AC6's two behavioural claims — *nothing in the rendered tree*, *nothing in the URL* — **hold whether or
not the state was cleared**. They were not vacuous (the tree is non-empty), but they were being read as
evidence for something they could not show.

The fix is a source pin that says what it is, plus three guards on the pin itself:

- it is sliced to the **success arm**, because the same setters appear in the `onChange` handlers and a pin
  over the whole file would pass with the arm empty;
- it asserts the slice is **non-empty**, so the two claims are not about an empty string;
- it asserts the slice **did not run past** the arm into the rejection path, where those setters would mean
  the opposite thing — `TR-T71-20` is exactly that mutation.

And the older case now probes that the form is really gone, so it stops reading as though it measured the
clearing.

### 2.2 `TR-T71-38` was killed only from OUTSIDE this suite

AC11's both-directions case counted how many predecessors still forbid T72's words and asserted
`toBeGreaterThan(0)`. The row empties **two of three**, which leaves the count at 1 and the case green; the
kill came from T70's union pin instead. **One suite out of three is not a rule**, and a threshold of
zero-or-more is the `per-case-audit-beats-kill-count` mistake written in one line. All three are now named
individually — each really does carry the needle, measured twice per file.

### 2.3 `TR-T71-35` was BROKEN, and broken is not a survivor

The one-edit version left `</>` closing a `<Form>`. The screen stopped compiling, **1986 tests never ran**,
and the row printed `BROKEN 611 of 2597`. Had the harness scored that as "not a survivor", the table would
have read 40/41 with the criterion simply **unmeasured**. It is now the two edits a coherent second form
needs, and on run 3 it is killed by this task's own files as well as the budget's.

## 3 · What the per-case audit found after 41/41

Run 2 was **41/41 killed, canary killed, no survivors, no broken**. The audit then showed **44 of 52 cases
targeted and eight not** — six of them record or source claims.

That is the family the `record-cases-are-measurable` lesson came from: the exemption reading *"no
production mutant can reach it"* hid a stale header for a whole task. So each of the eight got a row, and
two are worth naming:

- **`TR-T71-43`** drifts *this suite's own* 409 fixture back to `urn:themistra:mfa-already-enrolled`, leaving
  the status alone. Every behavioural case still passes, because they branch on the status — so only the
  fixture guard can see it. Without that guard, the screen could be built against a fiction, which is
  precisely how the wrong shape survived two earlier tasks unnoticed.
- **`TR-T71-50`** raises the L2 credential budget from one form to two. **Nothing about the screen changes**,
  and that is the point: the budget is the thing being measured, not the screen.

## 4 · The table

Fifty rows. Every anchor was read out of its target with `grep` and `preflight()` asserts a single match
for each before any verdict prints.

| Family | Rows | What it is aimed at |
|---|---|---|
| The call goes without both credentials | 1–5 | R12's whole content is the word **before**. The server would refuse an incomplete body too, so a suite watching the server's answer stays green against a client that sends whatever it has. |
| The 409 is the only enrollment signal | 6–8, 44 | Read as 410, the `return` dropped, every non-ok treated as enrolled, the test dropped altogether. |
| One request per action | 9–11 | **9 and 10 are bugs this task actually had.** |
| The body | 12, 13 | Credentials swapped; a third field riding along. |
| The outcome is misreported | 14, 18 | **14 is the most damaging row in the table**: anything under 500 counts as success, so a wrong password reports "two-factor authentication is off". |
| The two rejections are conflated | 15–17 | The evidence that the 400/401 split is real and not a preference. |
| The credentials linger, or vanish too soon | 19, 20, 46 | Not cleared on success; cleared on *failure*; written to a store. |
| Focus and the accessible form | 21–27 | Including both fields marked invalid, and an `aria-describedby` left dangling. |
| Announcement | 28, 29 | The success line moved out of the live region; the in-flight line dropped. |
| The words | 30–32, 45, 47 | **32 is behaviourally identical** and blinds every catalogue scan in the package. |
| The 401 must not end the session — and must still be able to | 33, 34 | **34 keeps 33's claim from being too strong**: an expired token must still renew. |
| One form, one set of primitives | 35, 36, 50 | Including the budget row itself. |
| The predecessor scans | 37–40, 49 | **40 restores the problem type the server never sent.** |
| The instrument itself | 41 (canary), 42, 43, 48 | The driver's guards, the header's limits, the fixture, the generated client. |

## 5 · Per-case coverage

Row numbers are `TR-T71-` suffixes. Read in file order.

| Case | Killed by |
|---|---|
| FIXTURE: the 409 carries the shape the server was measured sending | 43 |
| offers the disable form, with both credentials and the words that explain them | 6, 7, 30, 31, 36 |
| shows no setup material, because a 409 carries no provisioning URI | 6, 7 |
| still shows the enrollment flow on a 201, which is the other half of the branch | 44 |
| shows the begin failure on any other answer, which T66 still owns | 8, 44 |
| sends nothing with neither, and says what is missing | 1, 6, 7 |
| sends nothing with only a password, and says what is missing | 1, 2, 6, 7 |
| sends nothing with only a code, and says what is missing | 1, 2, 6, 7 |
| sends nothing with a password and a whitespace-only code, and says what is missing | 1, 2, 3, 6, 7 |
| sends nothing with a password and a tab-and-newline code, and says what is missing | 1, 2, 3, 6, 7 |
| keeps the form usable after refusing, because the visitor has to finish it | 1, 2, 6, 7, 10 |
| sends a whitespace-only password, because only the server can judge a password | 4, 6, 7, 12 |
| sends the code trimmed, as the confirm step does | 5, 6, 7, 12 |
| sends one DELETE to the enrollment path with both fields and nothing else | 6, 7, 12, 13 |
| refuses a second submit while the first is in flight | 6, 7, 9, 28 |
| reports success in the live region and stops offering to disable | 6, 7, 28 |
| says what changes next time, not merely that something happened | 45 |
| reports the request in flight before it settles | 6, 7, 29 |
| reports a wrong password on a 400, and says MFA is still on | 6, 7, 14, 15 |
| reports a wrong code on a 401, and does not say the session ended | 6, 7, 14, 16, 33 |
| reports the unknown arm on an undeclared status, claiming only that nothing changed | 6, 7, 17 |
| reports the unknown arm on a 404, which no measurement produced, claiming only that nothing changed | 6, 7, 14, 17 |
| reports the unknown arm on a transport failure, where no server judged anything | 6, 7, 18 |
| keeps the fields for a retry, and lets the retry succeed | 6, 7, 11, 14, 20, 33 |
| writes nothing to storage, and leaves nothing in either store | 6, 7, 46 |
| leaves neither value in the DOM once the action has succeeded | 6, 7 |
| clears both values in the success arm, which no behavioural claim above can see | 14, 19 |
| puts neither value in the URL | 6, 7 |
| names no storage API on the path at all, which the DOM scan cannot see | 46 |
| declares the disable operation final-401, which is the half that lives outside this screen | 33 |
| does not renew on a 401 that carries no challenge, which is the measured shape | 33 |
| DOES renew when the same 401 carries a challenge, which is the other half of isFinal401 | 34 |
| moves focus to the heading when the screen becomes a disable screen | 6, 7, 24 |
| focuses the field that was refused on a wrong password, not the heading | 6, 7, 14, 15, 22 |
| focuses the field that was refused on a wrong code, not the heading | 6, 7, 14, 16, 21, 22, 33 |
| focuses the password field when the form was incomplete, where the visitor starts | 1, 6, 7, 22, 23 |
| marks the refused field invalid, and only that one | 6, 7, 14, 16, 25, 26, 27, 33 |
| is operable from the keyboard alone: both fields and the submit are reachable | 6, 7 |
| renders no sentence the catalogue does not declare | 28, 29, 30, 31, 32, 36 |
| spells no user-facing sentence in the screen itself | 47 |
| adds no route: the disable surface is the MFA route it was already on | 6, 7 |
| calls the operation through the generated client, never a hand-written fetch | 48 |
| no predecessor still forbids the three words R12 requires | 37 |
| T70's union no longer names T71, and still names T72 | 39 |
| the predecessors still forbid T72, which is what the union is for | 38 |
| the screen really does not reach into T72 | 49 |
| quotes R12 and records what the client cannot know | 42 |
| pins the corrected problem shape in the two suites that had it wrong | 40 |
| pins the driver's own guards, which no mutant can kill behaviourally | 41 |
| spells `<Form>` exactly once in the screen | 35 |
| is still permitted exactly one form in the budget that counts them | 50 |
| renders no element of its own: every control comes from the design system | 36 |

**Every case is targeted, and a thin column is not a defect.** A case with one row is a case with one
specific thing to be wrong about — `TR-T71-50` has exactly one, because there is exactly one way to raise
a budget. What the audit looks for is the empty column, and there are none.

## 6 · Carried, and one new note

| | |
|---|---|
| **`confirm`'s identical ref hole** | T67's. The same `status`-reads-a-render-value shape; recorded beside T71's ref, not fixed. |
| **The harness shells out per row** | `npx -y pnpm@12.14.0 exec vitest run`, ~100 invocations per table. It resolves from the npm cache after the first fetch, but it is inherited waste from 34 earlier copies: the local `node_modules/.bin/vitest` would drop it. Not this task's to change mid-pipeline. |
| **`FU-T43-2`, `FU-T70-1`, T67's `F6`, `R26`, the five stale `spec/` markers, `recoveryCodes`' unconstrained array, T70's AC12 parse gap** | Carried. |

**Ready for Phase 8 (Kimi 2.7 — design review).**
