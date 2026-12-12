<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T77 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T77 — API-key list shows contract fields (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **19 / 19 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2752 / 2752 passed**, 62 files |
| `python3 -I .ai/prompts/frontend/T77/artifacts/07-mutation-harness.py` | **32 / 33 killed**, 1 canary killed, **1 EQUIV survivor** (TR-T77-34), **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and recorded two limits.

### 2.1 Items recorded

| Item | Why |
|---|---|
| `Timestamp`'s `locale` prop | The SPA currently ships with one language (`en`). A mutant hard-coding `'en'` is indistinguishable from `i18n.language` through the screen, so the prop cannot be falsified until a second language exists. |
| TR-T77-34 (cast read escapes `key.` scan) | A `(key as X).secretHash` read that renders nothing cannot leak. It is a source-scan limit, not a falsifiable survivor. |

### 2.2 Why no suite change was needed

Neither recording is a regression the current suite can kill. Adding a second language or a cast-aware parser would be a project-wide change, not a T77 test fix. The suite honestly documents the boundaries instead of pretending they are covered.

## 3 · The test manifest

The named suite contains **19 vitest tests** across **8 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture shape pin | 1 | Pins the measured contract shape, 32-char prefix, nulls, fractions, padding |
| AC1 | 3 | Labelled list, seven fields in R25 order, byte-for-byte `name`/`prefix` |
| AC2 | 3 | Exact `<time dateTime>`; formatted text; three distinct null words; unparseable timestamp survival |
| AC3 | 1 | Scopes in order, joined; empty scopes render `noScopes` |
| AC4 | 2 | No `keyUuid`/secret in text or attributes; source scan bans spread/iteration |
| AC5 | 3 | Loading announced; empty list; 500/unparseable/non-array/transport failure; form survives |
| AC6 | 1 | Revoked key stays listed with revocation time |
| AC7 | 3 | No GET while key shown; one GET on dismiss; new key appears; latest-wins on success and failure |
| AC8 | 2 | Catalogue keys rendered through `t()`; T78 citation in `tasks.md` |

## 4 · Harness review

### 4.1 32 of 33 regressions killed

Phase 10's run is clean. Row families:

- **Only the seven fields (TR-T77-2 to -5, -8):** extra field, keyUuid attribute, field order swap, trimming, wrong label.
- **Values byte-for-byte (TR-T77-6, -7):** name trimmed, prefix shortened.
- **Scopes and nulls (TR-T77-9 to -14):** partial scopes, wrong join, blank empty scopes, null words confused, timestamps hidden.
- **Timestamps (TR-T77-15 to -18):** `dateTime` normalised, unparseable guard removed, raw times, language ignored.
- **Load states (TR-T77-19 to -24):** no mount load, loading not announced, no empty line, no failure line, non-array accepted, failure hides form.
- **Refresh and races (TR-T77-25 to -28):** dismiss does not refresh, fetch while key shown, no latest-wins on success/failure.
- **Primitives (TR-T77-29, -30):** `EntryList` loses `<li>`, `FieldListItem` labels with `<div>`.
- **Source scan (TR-T77-31 to -33):** spread, `Object.entries`, direct field read beyond contract.

### 4.2 The predicted survivor is a scan limit, not a hole

TR-T77-34 survives because the regex `key\.(\w+)` does not match `(key as X).secretHash`. A cast read that renders is caught by AC4's text/attribute scan; a cast read that renders nothing cannot leak by itself. The harness declares it `expected survivor`, and the outcome matches.

### 4.3 The canary is live

TR-T77-1 makes the list never render. Twelve named-suite cases fail, proving the instrument is not inert.

### 4.4 No broken rows and no disagreements

The harness reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

## 5 · Notable test-design strengths

### 5.1 Negatives are anchored by positives

AC4 first asserts the list is on screen (`USED.prefix` present), then asserts `keyUuid`, `plaintextKey` and `secretHash` are absent from both text and attributes. AC5 asserts the failure/empty line is present before asserting server text is absent.

### 5.2 The source scan is a second line of defence

The behavioural cases alone catch every visible leak. The scan catches invisible ones: spreading onto `FieldList`, iterating a metadata object, or reading a disallowed field. The scan's limit (TR-T77-34) is recorded honestly.

### 5.3 Race cases cover both directions

AC7 has one case for a stale *success* overwriting a newer list, and one case for a stale *failure* marking a loaded list as failed. Both are needed because the handlers are written separately.

### 5.4 The failure case exercises four distinct bad outcomes

500, unparseable body, non-array JSON and transport failure are all checked for `listFailure`, absence of server text, absence of `listEmpty`, and survival of the create form.

## 6 · Limitations honestly recorded

- **Single-language SPA.** `Timestamp`'s `locale` prop is not independently exercised because only English is configured. The mutant that hard-codes `'en'` is EQUIV-by-design today.
- **Cast-read scan limit.** As above, TR-T77-34 is unfalsifiable with the current regex-based scan.
- **Uncaptured pre-Phase-6 whole-suite failure.** Recorded in `06-implementation.md` and `07-self-review.md`; not seen in any run since.

## 7 · Conclusion

T77's suite is rigorous and audited. Every meaningful regression is killed by the named suite, the predicted survivor is a documented scan limit, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **Whole suite** | 2752 / 2752 |
| **Harness (independent run)** | 32 / 33 killed (all own), canary killed, 1 EQUIV survivor (TR-T77-34), 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
