<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T66 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Produces** | `artifacts/13-pr-preparation.md` |

Phase 12's verdict is **PASS**, so this phase proceeds. Branch `spec/service-specs-and-ai-framework`
off `main`; `main` stays deployable.

---

## Commit title

```
frontend(T66): show the provisioning URI and a QR code that provably carries it
```

## Commit message

```
frontend(T66): show the provisioning URI and a QR code that provably carries it

Beginning MFA enrollment now shows the `otpauth://` URI and a QR code of it, and `account/mfa` -
listed in AUTHENTICATED_ROUTE_PATHS since task 40 and inert ever since - finally has an element
behind the session gate. R11 clause 1.

Encode the QR locally rather than depend on a library or an image service. L9 is single origin, and
the provisioning URI IS the TOTP secret: BeginEnrollResponse deliberately returns no separate secret
field because it is already inside the URI. Handing that to a third-party image endpoint would
publish the thing MFA exists to protect. The house pattern for a local security-adjacent primitive
is src/auth/pkce.ts - hand-written, standard cited, every constant justified - and this follows it.

DERIVE THE CAPACITY TABLE INSTEAD OF RECITING IT. Total codewords come from the module grid, then
`data = total - ecM` and `capacity = floor((8*data - 4 - lengthBits)/8)`. All twenty derived
capacities match the published byte-mode figures at level M, so two independent paths agree, and the
only hand-entered columns check each other. Version 8 comes out at exactly 152 - and the production
URI is exactly `134 + 2 * len(issuer)` bytes, which with the default issuer is exactly 152. The
default deployment sits ON a version boundary, so `>=` in smallestVersionFor is load-bearing: `>`
would quietly push every default install to a larger version 9 symbol that still scans perfectly.

PROVE THE QR THREE WAYS, NONE OF THEM "THE ENCODER AGREES WITH ITSELF". A wrong Reed-Solomon
remainder, a wrong mask or a transposed matrix all look exactly like a working symbol, so:

- published figures, for what the standard publishes - capacity for all twenty versions, alignment
  centres including the irregular v14-v20 run, the worked 1-M example's ten error-correction
  codewords fed straight into `errorCorrectionFor`, and the level-M format information;
- a DECODER in the test suite, which inverts the pipeline along a different path and reimplements
  the function-pattern geometry on purpose. Two encoders by one author share one misunderstanding
  and agree; a decoder has to disagree. It also needs no Reed-Solomon, because reading data
  codewords back never requires correcting them;
- hand-computed arithmetic, for the mask penalty and the bitstream, because round trips are blind to
  both: changing the mask changes every module and leaves the payload identical, and the pad bytes
  are never read at all.

THE ORACLE IS PROVEN BEFORE IT IS TRUSTED, and that order paid. The first format-information reader
took the five data bits from positions 4-0 instead of 14-10 and recovered EC indicator 3 for a
level-M symbol. The encoder was right and the oracle was wrong - exactly the risk the freeze named -
so a round trip run first could have reported a clean pass over a broken instrument.

Put the <svg> in app/ui/QrSymbol.tsx, not features/mfa/. That layer is the only place in this bundle
that renders an HTML element, and the design-system suite failed the first draft by name, correctly.
index.ts had already predicted MFA enrollment would be the first task to need a new primitive. Its
colours are `bg-white text-black` and deliberately not theme tokens: the first draft used
fill="currentColor", which inherits the surrounding text colour, so under the dark theme the modules
would have rendered LIGHT on white and the code would not have scanned at all. A QR's contrast is
part of whether it works.

Draw one <path> whose `d` holds every dark module, so the suite parses the geometry back into a
matrix and decodes THAT. A convenience attribute carrying the rows would have been easier to read
and worth nothing - it could be right while the drawing was wrong.

Read `response.ok` and nothing else, as T59 pinned on two other surfaces. `data` IS read here, and
that is the contract being kept rather than broken: this operation declares a 201 whose body
requires provisioningUri, where T59's two endpoints declare only a 204. `parseAs` is absent for the
same reason.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## Files changed

**Created (4)**

| File | Lines | What |
|---|---|---|
| `frontend/src/features/mfa/qr/encodeQr.ts` | 447 | byte-mode QR encoder, EC level M, versions 1–20 — pure, no React |
| `frontend/src/app/ui/QrSymbol.tsx` | 67 | the primitive: matrix → inline SVG, 4-module quiet zone, fixed contrast |
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | 81 | POST on mount, then URI + QR, focus to heading |
| `frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | 1211 | 44 cases, AC1–AC11, decoder oracle inlined |

**Modified — this task's own surface (3)**

`frontend/src/app/routes.tsx` (`MFA_PATH` extracted; the element attached inside `RequireSession`),
`frontend/src/app/ui/index.ts` (the primitive exported), `frontend/src/i18n/catalogue.ts` (the `mfa` group,
six keys).

**Modified — tree-wide enumeration instruments that had to be answered (12)**

`screensRenderThroughDesignSystemPrimitivesOnly` (primitive and render-site counts, the element-count
exception table, required-utility pins, the ref test), `generatedClientCallsDoNotParseBodiesTheyNeverRead`
(census row), `publicRouteSetIsExactlyTheDeclaredSet`, `routesResolveUnderAppPrefixOnly`,
`unauthenticatedRoutesRedirectToSignIn`, `homeRouteRendersLandingScreenAndManagesFocus`,
`failedRenewalTriggersCleanReauthWithoutHalfSession`, `signOutClearsMemoryAndEndsSasSession`,
`profileIsReadFromUserinfoAndAccountStatusFromMe`,
`sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy`,
`loginChallengeRunsInsideSasFlowAndResumesAtCallback`,
`registrationAcceptsTwelveAndOneTwentyEightCodePoints`.

**19 files, +2113 / −24.** No file under `spec/` and no contract was modified.

## Summary

T66 is the **first production task in five**, and the first element to be added to the design-system layer.
Most of its surprises came from that rather than from the requirement.

**Two of the twelve instrument collisions were real defects, not bookkeeping:** the `<svg>` rendered from
`features/mfa/` (caught by name), and `fill="currentColor"` on a QR code (caught by a required-utility pin,
and it would have shipped an unscannable symbol to every dark-theme user). Both were found by scans that
exist for other reasons, which is the argument for having them.

**Three recited tables turned out to be wrong, and one was mine.** Kimi's Phase 3 quoted version 10 at
EC-M as "approximately 271 bytes" (271 is EC-L; at EC-M it is 213) and fabricated the task statement's
line, verification name and citations. My own frozen brief then put `Themistra Payments Ltd` at 178 bytes
and version 9; measured, it is **186 and version 10**, because the brief used the issuer's raw characters
where the URI carries the percent-encoded form and two spaces become `%20` twice over — the hazard its own
prose warns about one paragraph above the table that ignores it. The corrected fixture became the most
useful of the three, since 186 crosses the v9/v10 boundary where the character-count indicator widens from
8 bits to 16.

**The harness's first pass scored 19/19 with nine cases unmeasured.** A kill count and per-case coverage
are not the same statement, and the first reads as the second unless the audit is actually run. One row,
TR-T66-30, was scored `KILLED/own` while its own criterion stayed unmeasured: it added a public route while
leaving the path in the authenticated list, so the gated route shadowed it and six unrelated cases failed
instead. That is a new failure mode — distinct from a non-compiling mutant — and it is now written down.

**Both gaps Kimi's reviews did not find were in the instrument, not the encoder.** Nothing asserted the
mask was *chosen* well (an encoder always picking mask 0 passed every case, producing a valid symbol that
scans less reliably), and the error-correction codewords of a *rendered* symbol were read by nothing above
version 1, because the decoder deliberately needs no Reed-Solomon. The encoder was already correct on both
counts. A gap in a measurement is not a defect in what it measures.

## Testing performed

| | |
|---|---|
| Named suite | **44 / 44** |
| Whole frontend suite | **2382 / 2382**, 51 files (2338 before this task) |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| Mutation harness | 31 rows — **30 / 30 regressions killed**, canary killed reaching 5 cases, **0 survivors, 0 broken, 0 disagreements** |
| Per-case targeted coverage | **44 / 44**, canary kills excluded |
| Independent review | Kimi 2.7 Phases 8 and 11 — 18 + 10 findings, **all Positive, no changes required** |

Every number above was re-derived in this phase rather than copied forward.

**Not proven, and stated as such:** physical scannability. jsdom has no camera. What is proven is that the
rendered modules decode to the exact URI, that the error correction satisfies its defining property at
every version, that the mask is the lowest-penalty one of eight, and that the quiet zone and contrast are
right. One real scanner on one real screen remains a manual check.

**One correction to Phase 11:** Kimi attributes the mask-selection and syndrome cases to "Phase 10
additions". They were added in **Phase 9**; Phase 10 re-ran the harness over them. The substance of the
finding is right, and it is recorded here only because the artifact chain is the record.

## Specification references

- **Task:** `spec/frontend/tasks.md:132` — task 66.
- **Requirement:** **R11** (`requirements.md:34-36`), clause 1 only. Clauses 2–4 are T67, T68/T70 and T69.
- **LOCKED decisions:** **L5** (voluntary enrollment is the privileged bootstrap path), **L6** (generated
  client only), **L9** (single origin), **L11** (accessibility, i18n, managed focus) and **O2/O3** (design
  system, catalogue).
- **Named test:** `enrollmentBeginShowsProvisioningUriAndQr` (`package.md:192`).
- **Contract:** `POST /accounts/me/mfa/totp` (`contracts/api/auth.yaml:195`), read and unmodified.
- **Standing rules:** `spec/frontend/agents.md`, obeyed; no spec file modified.
- **Spec findings logged, not fixed:** three stale `Q1` markers — `requirements.md:36`,
  `design.md:127-129`, `design.md:207`. See Phase 12 §6; the middle one would tell a reader this task
  cannot be built.

**Phase 13 complete. T66 is ready to merge.**
