<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T53 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` |

```
T53 — Reset success is same-device (R15)        CLOSED PASS
44 files · 2193 / 2193 · lint 0 · typecheck 0
harness 13/13 regressions + canary · 0 survivors · 0 broken · 0 disagreements
```

---

## What shipped

A visitor who follows a reset email can set a new password at `/app/reset?token=…`, and **the success
message is true**: it tells them to sign in again *on this device* and claims nothing about any other.

**Production, three files:** the screen, seven flat catalogue keys, and `PASSWORD_RESET_PATH` with its
element. **Tests, nine more:** the named suite and eight inherited pins.

**This task completes the public route set** — all nine of `design.md` §4c's public paths now render.

## Why the negative clause is the task

R15 forbids claiming other devices are signed out. That is **a claim about the world, not about tone**:
backend R14 revokes refresh-token families, and a `checky-spa` login has **no family at all**. Phase 0
checked whether D-032 — the decision to make it true — had landed. It had not: `auth-decisions.md:386` says
*decided, not built*, and Spring Session is absent from `services/auth`.

**That measurement went wrong twice before it went right.** The first grep pointed at `auth-service/`, a
directory that does not exist, and returned empty — which I nearly read as evidence. The second hit
`findByPrincipalName`, which *looks* like Spring Session's idiom but is a method on
`RefreshTokenFamilyRepository`, the very subsystem D-032 says is not the fix.

## Three things this task learned

### A vocabulary, not a sentence

**TR55 — the screen rendering a *second* sentence claiming other devices are signed out — kills exactly one
case in 2193.** A new English sentence is not a catalogue value, so provenance cannot see it; it sits in a
`<Text>`, so the bare-element scan cannot; the success copy still matches the catalogue, so every comparison
passes. **Only the vocabulary sees it.**

### Writing the attack found a hole in the case it attacks

`NEW_PASSWORD` contains spaces, so a leak into a URL arrives percent-encoded — and the assertion searched
for the raw string. **The case would have passed over a real credential leak.** It now decodes first.
Reasoning about the assertion would not have found that.

### A correction only becomes a measurement if it is written down

**TR56 and TR57 each kill exactly one case**, and in both the case exists *only because the deviation was
recorded*. Had D-T53-1 (the contradictory `handled` ref) and D-T53-2 (focus must skip `submitting`) been
waved through as preferences, nothing in 2193 tests would have noticed either.

## Honest record

| | |
|---|---|
| **The file count was right** | ten modified, two created, predicted in advance — the first time, and the method was grepping the **numbers** rather than enumerating pins |
| **Two of my own earlier phases were wrong** | the credential table needed **one** row, not the two the TIB and the design both predicted; the precedent had already answered it |
| **My own bug** | `router.navigate` is basename-relative, and the failure surfaced three functions away as *"'set value' called on an object that is not a valid instance of HTMLInputElement"* |
| **AC3's StrictMode clause is not isolated** | TR65 sends twice unconditionally; a StrictMode-only double-submit is not a one-line edit |
| **The canary was too narrow and was replaced** | 1 kill → 19, and the five survivors are exactly the five cases that never render |
| **Kimi's Phase 11 added one novel claim and it was false** | it reported a TR62 disagreement, then stated the fact that makes the attribution `own` |

## Open items

| | |
|---|---|
| **OQ-T53-5** | **R4 and R17 both govern a non-`204` here and the client cannot tell them apart.** A bad token needs the uniform failure; a breach-rejected password needs the server's message *as returned*. The contract declares only `204`. **T54 and T56 meet here**, and one of them needs a discriminator the contract does not provide |
| **FU-T43-2** | this is now the **fifth** copy of the transport helper |
| Carried | OQ-T52-3 · FU-T52-1 · OQ-T43-9 · FU-T49-1 |

## Commits

15 on `spec/service-specs-and-ai-framework`. **No PR is opened** — this branch accumulates the frontend
pipeline and the owner merges it.

---

**T53 CLOSED PASS. Next is task 54 — reset failure is uniform**, which inherits this screen's failure state
and must resolve OQ-T53-5 with task 56.
