<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation / Audit). -->

# frontend · T71 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `artifacts/07-mutation-run.txt` |
| **Verification** | `disableMfaRequiresPasswordAndCode` |

## 1 · What this phase is for

**Phase 10 adds no cases. It makes existing ones able to fail.** T70 ended 42/42 killed with 38/38
per-case coverage and this phase still found an assertion that could not fail — so the question it asks is
not "did every row die?" but "could this particular assertion ever have failed, for the reason it states?"

T71 made it three findings, and **the third is about a test written one phase earlier to prevent exactly
this.**

## 2 · Finding 1 — AC8 compared against a value that is never present

```ts
expect(control.getAttribute('tabindex'), 'a control was taken out of the tab order').not.toBe('-1');
```

**Measured:** a fresh `<input>` returns **`null`** for `getAttribute('tabindex')`, and the design system
sets the attribute on none of these three controls. So the assertion compared against a value that never
appears. It read like a check on the tab order; it was satisfied by the attribute's absence whatever the
implementation did.

Rewritten as the fact: **the attribute is absent**, which is what puts these controls in the document order
the design system gives them. An explicit `tabIndex` now fails here, deliberately — one on a form control
is a thing somebody should have to justify. `TR-T71-52` is what makes the claim falsifiable.

## 3 · Finding 2 — nine negatives with no probe that the files were read

AC11's first case ran nine `.not.toContain` assertions across three predecessor suites. **Nine negatives
over an empty string all pass**, and those three needles are the only thing standing between this task and
a sibling suite that contradicts it. The read is probed first now.

## 4 · Finding 3 — the pin written to stop a stale reason could not fail either

Phase 9 added a case asserting the L2 header no longer says the SPA *"collects a password exactly once, to
create an account, and never to authenticate one"*. It read the file through `stripComments`.

**The sentence it guards is a comment.** Stripping removed the very text under examination, leaving three
assertions over a string the header was gone from. `TR-T71-53` restores the false sentence and **SURVIVED**
against that version.

`stripComments` exists because a scan asserting what code **does** must not be satisfied by the comment
explaining it. A scan asserting what the **documentation says** needs the opposite. Both kinds now live in
this suite and read the source differently on purpose.

Two further wrong reasons in the same case: `R12` and `R16` also appear in the rows' `why` **strings**,
which survive stripping — so those two `toContain` lines said nothing about the header at all. Both are now
scoped to the header, with a probe that the slice really found it.

**And this is the general lesson, stated plainly:** a pin added to protect a claim is itself a claim, and
it needs a row. Phase 9's pin was added *because* a reason had no behaviour behind it, and arrived with no
behaviour behind it.

## 5 · What was checked and found sound

Not every suspicion was a defect, and the ones that were not are recorded so the next reader does not
re-litigate them.

| Checked | Verdict |
|---|---|
| The eight `region(container)?.textContent` negatives | **Sound, and measured rather than assumed.** A null region makes `expect(undefined).not.toContain(x)` **throw** — *"the given combination of arguments (undefined and string) is invalid for this assertion"* — so a missing live region fails the case instead of passing it quietly. |
| AC1's `querySelector('svg')` being null | **Sound.** `QrSymbol` really does spell `<svg>` and the screen really does render it on the 201 path, so the selector can match. Not the T70 shape, where the selector could never match whatever the code did. |
| AC9's `for (const key of keys)` loop | **Sound, because its second half guards it.** An empty `keys` would make the loop assert nothing, but the ten-key `toContain` check below fails in that case. |
| AC6's storage-API source scan | **Sound.** `TR-T71-46` kills it. |

## 6 · One self-inflicted break, recorded because it will recur

Writing finding 3's explanation broke the file: **quoting a JSDoc opener inside a block comment ends that
comment at its closing delimiter.** `tsc` caught it immediately (seven errors, including an unterminated
template literal 50 lines later). The comment now says so rather than demonstrating it.

## 7 · Rows added

| Row | Why it exists |
|---|---|
| `TR-T71-51` | Adds a `disable` route to the real route table. AC10's `routes.tsx` scan was a real claim that **no row reached**, so it had never once been made to fail. |
| `TR-T71-52` | Puts an explicit `tabIndex` on the primitive's input — what makes the corrected AC8 claim falsifiable. |
| `TR-T71-53` | Restores the false sentence in the L2 header. The row that found finding 3. |

## 8 · Evidence

| | |
|---|---|
| Named suite | **53 / 53** |
| Whole suite | **2599 / 2599**, 56 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| 52-row table (complete run) | **51 / 51 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| `TR-T71-53` | Verified by hand before the table run: pin **fails** with the row applied, **passes** reverted |
| **53-row table (complete run)** | **52 / 52 regressions killed**, canary killed, **0 survivors**, **0 broken**, **0 disagreements** |
| **Per-case coverage** | **53 / 53 cases targeted**, every row killed by this task's own suite (53 own, 0 inherited) |

### 8.1 · A run the system interrupted, recorded because the leftover mattered

The first 53-row run was **stopped by the host for low memory**, 16 rows in, between applying `TR-T71-17`
and reverting it. The harness's SIGTERM handler printed *"reverting the live mutant before exit"* and did
not finish, so `MfaEnrollmentScreen.tsx` was left carrying that mutant.

It was inspected, confirmed to be exactly that row's edit and nothing else, and restored. **This is the
hazard `dirty()` exists for**: had the next `git add -A` run first, the mutant would have been committed
and every later `revert()` would have restored it. The `BROKEN 2406 of 2599` line printed for `TR-T71-16`
in that transcript is an artifact of the teardown, not a result.

## 9 · Per-case coverage

Row numbers are `TR-T71-` suffixes, in file order. **Every case is targeted and every row is killed by
this suite rather than by a sibling** — the `inherited` column is empty, which it was not on the first
run: `TR-T71-38` was killed only from outside until AC11's threshold was replaced.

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
| is operable from the keyboard alone: both fields and the submit are reachable | 6, 7, 52 |
| renders no sentence the catalogue does not declare | 28, 29, 30, 31, 32, 36 |
| spells no user-facing sentence in the screen itself | 47 |
| adds no route: the disable surface is the MFA route it was already on | 6, 7, 51 |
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
| states why this form is permitted, and no longer states it falsely | 53 |
| renders no element of its own: every control comes from the design system | 36 |

A thin column is not a defect: `TR-T71-50` has one row because there is exactly one way to raise a budget.
What the audit looks for is the **empty** column, and after three findings there are none.

**Ready for Phase 11 (Kimi 2.7 — test review).**
