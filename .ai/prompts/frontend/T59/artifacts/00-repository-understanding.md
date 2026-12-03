<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T59 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Verifies** | `identityErrorsIdenticalAcrossTokenStates` |
| **Cites** | R30, L4 |

---

## 1 · The name is free this time

`identityErrorsIdenticalAcrossTokenStates` **does not exist** anywhere in `frontend/src`. T58 opened with
the opposite discovery — its verification name was already T29's file — so this was the first thing checked.
No collision, no spec-mapping ambiguity, and the suite can carry the spec's own name.

## 2 · The two surfaces, and a mechanism neither T58 surface used

`VerifyScreen` (`POST /accounts/verify-email`) and `PasswordResetScreen` (`POST /accounts/password-reset`).

**Both consult exactly one thing: `response.ok`.**

- `PasswordResetScreen.tsx:81` — `.then(({ response }) => setStatus(response.ok ? 'success' : 'failure'))`
- `VerifyScreen.tsx:62` — its own header states `response.ok` is *"the only thing consulted — not `status`,
  not `error`, not a problem document's `type`"*

That is a **third** mechanism, and the strongest of the three the platform now has:

| mechanism | surfaces | how uniformity holds |
|---|---|---|
| never looks at the response | `reset/request`, `resend-verification` (T58) | zero-argument settle handler |
| reads `error` and renders `detail` | `register` (T56) | **it does not** — T58's AC9 records the leak |
| reads **only `response.ok`** | `verify`, `reset` (**T59**) | three token states collapse into one boolean |

**So T59 should have no AC9 analogue.** T58 had to assert that a leak exists on register because R17 makes
it render server copy; here nothing of the body can reach a screen. That is a claim to *verify*, not to
assume — but if it holds, T59 is a cleaner task than T58 was.

## 3 · What the existing suites already prove

| Suite | Size | Dimension |
|---|---|---|
| `verifyFailureShowsOneUniformMessage` | 642 lines, 30 cases | **status** — parametrised over `[400, 401, 403, 404, 409, …]` |
| `passwordResetFailureUsesSameUniformMessage` | 439 lines, 13 cases | **status** — the same list |

Both already cover: a rejected token, a **tokenless** link (and that it sends nothing), an **empty** token,
a dropped connection, and — on reset — *"shows none of the server problem document, however much of it there
is."* Verify has the sibling *"renders the same thing whether or not the server sent a problem document."*

**T59's dimension is neither status nor presence — it is the three token states**, which can only travel in
the **body**, which is the one thing neither screen reads. Each suite shows 10–11 token-vocabulary hits, but
in prose; neither parametrises over bad / expired / used.

So T59 looks like T58's shape again: **cite the existing suites for the dimensions they own, and measure the
one they do not.**

## 4 · A contract asymmetry worth carrying into Phase 1

- `POST /accounts/verify-email` declares **only `204`.** No error response exists in the contract at all, so
  *every* failure is undeclared and the screen's `response.ok` branch is the entire defence.
- `POST /accounts/password-reset` declares `204` and `400`, the `400` carrying `ProblemDetail` whose `type`
  enum holds exactly two non-state values.

**I do not know** yet whether that asymmetry matters to T59's claim. It may mean verify's uniformity cannot
be pinned against the contract the way T58's AC3 pinned three endpoints — there is nothing declared to pin.
Phase 1 must decide what the contract-side claim is for an endpoint that declares no failures.

## 5 · Patterns to follow

Established in T58 and worth repeating exactly: **assert the outcome marker, never merely non-trivial text**
(the same vacuity was found twice inside T58); **read which cases the canary kills**, not whether it killed;
**strip comments** in any scan about what code does; **lower-bound every text scan**; **derive harness
anchors from the file** and assert a single match before running; **a record case in a source file is
measurable** and gets a row.

## 6 · Known gaps and unknowns

- **I do not know** whether the three token states are distinguishable by anything the SPA can observe. §2
  suggests not, by construction, but that is the claim to measure.
- **I do not know** what the contract-side claim is for `verify-email`, which declares no failure response.
- T58's **spec finding B** is adjacent: T29's AC4 `describe` title contradicts its body. If T59 cites T29 or
  the T58 suite, it must not inherit that staleness.
- L4's ADMIN carve-out is irrelevant here (token states, not account states), but L4's *"no lockout timers"*
  and timing clause apply to both surfaces.

**Phase 0 complete.** Nothing designed, no files changed.
