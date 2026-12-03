<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T58 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |

**This phase plans by INSTRUMENT, not by topic.** T55's freeze predicted files by topic and was wrong three
times; T56's was wrong about three scan suites it never listed, because the collision was a property of the
*value* being introduced rather than of any file that existed. So every row below names the thing that would
fail, and the surprises are called out as risks rather than discovered in Phase 6.

---

## Files to create

| File | Why |
|---|---|
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | the one new file the freeze authorises |

## Files to modify

**None planned.** The freeze locks T58 as a measurement task (finding 12), and §1's owner decision removed
the only candidate for a production edit.

## Files NOT to modify

`spec/**` · `contracts/api/auth.yaml` · `src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx`
(cited, never edited) · the three screens.

---

## The three surfaces, measured

| Route | Endpoint | Reads the response? |
|---|---|---|
| `register` | `POST /accounts` | **yes** — `classifyRejection(error)`, T56 |
| `reset/request` | `POST /accounts/password-reset-request` | **no** — `.then(() => setStatus('acknowledged'), …)` |
| `resend-verification` | `POST /accounts/resend-verification` | **no** — same shape |

All three pass `parseAs: 'stream'`. **The asymmetry is the plan's spine:** two surfaces are uniform because
they never look, and one is uniform because of what it does with what it sees. One suite, two kinds of
evidence, and AC1b exists so the first kind is not mistaken for the second.

## Module-scope values (pinned, per FU-T39-1)

```
ACCOUNT_STATES      five fixtures: { state, status, type, detail }  - response bodies, NOT OAuth params
T29_STATE_WORDS     the five state words, for the cross-suite control
SURFACES            three rows: { route, path, endpoint, readsResponse }
```

Each is pinned by a case that fails if a row is removed **or renamed**, and the lesson from T57's TR118
applies: a mutant on a list feeding `it.each` must **rename, not delete** — deleting removes a test row and
scores `BROKEN`. Anchor the mutant on a trailing comma, not a bare identifier, or the harness refuses it as
matching more than once.

## Private helpers (signatures)

```ts
installTransport(reply: (url: string) => Response): { sent: string[] }
drive(path: string, reply): Promise<{ container: HTMLElement; router; unmount(): void }>
outcomeOf(arrival): { text: string; pathname: string; shape: string[]; styles: string[] }
styleAttributesOf(root: HTMLElement): string[]        // T29's shape, re-derived locally
withoutComments(code: string): string                  // /* */ and // , `(?<!:)` keeps https:// intact
```

`outcomeOf` is the whole of AC1: it returns the **four observables** R30 names — rendered text, redirect
target, DOM shape, style attributes — as one comparable struct, so "identical outcome" is a single equality
rather than four assertions that could each be narrowed later.

## Case plan, by AC

| AC | Cases | Instrument |
|---|---|---|
| **AC2** | the five fixtures are genuinely five (distinct `detail`, distinct `type`/`status` pairing); **plus** a control that T58's five states equal T29's five, in order | **first in the file**, because every equivalence below is vacuous if the fixtures collapse |
| **AC1** | per surface × five states → `outcomeOf` identical; `it.each` over `SURFACES` | behavioural, through the real route table |
| **AC1b** | `reset/request` and `resend-verification`: the settle handler's arrow **takes no parameter**, and the handler names neither `response.ok`, `.status`, `data` nor `error` | source scan, comments stripped |
| **AC3** | `auth.yaml`: the three endpoints declare only the documented success codes (+ `400` for `/accounts`); `ProblemDetail.type`'s enum has exactly two values, neither a state word | contract read as text, with a lower bound so an empty parse cannot pass |
| **AC4** | the style attributes are **identical across five states AND non-empty** | the §2 correction — absence would be the vacuity T29 sat on for 27 units |
| **AC5** | every outcome is reached with the clock at zero, under fake timers; a `Delayed`-style control proves the assertion can fail | T29's pattern, re-derived |
| **AC6** | no SPA module routes to or fetches an admin account-status path; the `pwa/navigationDenylist.ts` and test references are the *only* `/admin` mentions, pinned as an upper **and lower** bound | tree scan |
| **AC7** | T29's suite contains its exact assertions — `'produces an identical struct for all five'` and `'finds no globally-forbidden state word in the comment-stripped tree'` | citation, T173 pattern |
| **AC8** | the suite names `verify` and `reset` as T59's, and asserts it drives **neither** | boundary pin |
| **AC9** | `RegisterScreen` renders a policy `detail` verbatim **by design**: a hostile `validation-error` carrying state vocabulary **is** rendered, and the case says so with the owner decision cited | the executable record of §1 |

**AC9 is the uncomfortable one and it is deliberate.** It asserts the leak exists, because the owner decided
the contract is the trust boundary. A case that quietly omitted this would leave the decision as prose in an
artifact; a case that asserted the opposite would be a client-side filter nobody approved. Writing it down
as a passing test is the only honest option, and it is what makes a future reversal *visible* — reversing
the decision breaks AC9, which is exactly the signal a later task needs.

## Planned harness rows

| Row | Mutant | Must |
|---|---|---|
| **TR-T58-1** | `PasswordResetRequestScreen`'s settle handler reads the response and branches on a state word | **kill AC1 and AC1b** — the row the freeze names |
| TR-T58-2 | `RegisterScreen` suppresses the policy `detail` | **kill AC9** — proves the owner decision is measured, not assumed |
| TR-T58-3 | `ACCOUNT_STATES` row **renamed** (not deleted) | kill AC2's distinctness pin |
| TR-T58-4 | the fifth fixture's `detail` made equal to the fourth's | kill AC2 — the fixtures-collapse case |
| TR-T58-5 | a `setTimeout` added to one surface's submit path | kill AC5 |
| TR-T58-6 | a class keyed on the injected state | kill AC4's sameness half |
| TR-T58-7 | **every** style attribute stripped from one surface | kill AC4's **non-emptiness** half — the two halves need separate rows or §2's correction is unmeasured |
| TR-T58-8 | `ProblemDetail.type`'s enum gains a third, state-shaped value | kill AC3 |
| TR-T58-9 | T29's cited assertion renamed | kill AC7 |
| TR-T58-10 | an admin account-status fetch added to a module | kill AC6 |
| **canary** | each surface answers with a response that **would** distinguish states if read | kill every AC1/AC4/AC5 case |

`REVERT_PATHS` must include `frontend/src` **and** `contracts/api/auth.yaml`, because TR-T58-8 mutates the
contract — a mutant outside the revert set is never undone and contaminates every later row (19 cases lost
in T14, 5 in T15).

## Risks, named now rather than found in Phase 6

1. **AC6's lower bound is the fragile one.** Pinning *"these are the only `/admin` mentions"* means the case
   fails when an unrelated test mentions `/admin`. Mitigation: bound it to non-test production source, and
   assert the denylist entry **positively** rather than counting mentions tree-wide.
2. **`drive()` must fill each form's own fields.** The three forms differ (register has a password,
   the other two are email-only), so a single generic filler is the T56 shape to reuse — set every `input`
   by type — rather than three bespoke drivers.
3. **AC3 reads YAML as text.** A structural parse would be better but adds a dependency; a text read needs a
   lower bound, because a regex that matches nothing makes every assertion pass. This is exactly TR108's
   lesson from T57, where single-vs-double quotes returned zero paths and an empty allowlist passed.
4. **The canary must not be the same shape as TR-T58-1.** If both simply make a screen read the response,
   the canary stops distinguishing instrument-inert from mutant-killed. The canary changes the **transport**,
   never the screens.

## Order of work

1. fixtures + AC2 **first** (the vacuity gate), 2. AC1 behavioural across three surfaces, 3. AC1b,
4. AC3, 5. AC4 (both halves), 6. AC5, 7. AC6, 8. AC7/AC8 citations, 9. AC9's record.
Gate after each: `tsc`, `oxlint`, full suite. **Commit before the harness runs.**

**Phase 5 complete.** No code written.
