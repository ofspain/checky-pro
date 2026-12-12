<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T74 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T74): API-key create screen; a refusal states what keys require, never why (R24)
```

## Commit message

```
Add ApiKeysScreen at /app/api-keys, the TextField primitive, and
apiKeyCreationRejectedWithoutMfaShowsFixedCopy.

The server answers one 403 (api-key-not-authorized) for a USER with or
without MFA and for a MERCHANT without it, so the screen cannot know why.
It shows fixed copy stating what an API key requires, with a link to the
MFA wizard. Every other failure shows one generic line and no server
string. Names are judged as the server judges them: blank on trim, sent
untrimmed, 100 UTF-16 units. A ref guard stops a second key. The 201 is
streamed and never read: showing the key is T75's.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | **new** |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | **new**: 19 cases, AC1-AC7 |
| `frontend/src/app/ui/TextField.tsx`, `index.ts` | **new primitive** (eighteenth) |
| `frontend/src/app/routes.tsx` | `API_KEYS_PATH`, element attached |
| `frontend/src/i18n/catalogue.ts` | `apiKeys`, nine keys |
| 11 cross-cutting suites | route sets, primitives census, L2/T28 vocabulary tables, census witnesses, T70's sentence |

## Testing performed

| | |
|---|---|
| Named suite | **19 / 19** |
| Whole suite | **2697 / 2697**, 59 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Mutation harness | **30 / 30 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **19 / 19**, canary kills excluded |
| Kimi gates | Phase 3: four items overruled (copy without "merchant", merged state, "try again later", a route already present). Phase 8: no defects. Phase 11: accept; its row-family table is mis-numbered (Phase 12 §0) |

### What the scoreboards read past

| Where | What was wrong |
|---|---|
| Phase 4 | The first "MERCHANT without MFA → 201" was mislabelled: the disable had failed. Re-measured: 403 |
| Phase 6 | T28's table count was typed (9) and called measured; it is a budget, minimal 8 (`FU-T74-1`) |
| Phase 7 | AC1's render case and AC3's "neither title" half had met no targeted mutant until TR-T74-28/-29 |
| Phase 10 | Console and URL searches unexercised until TR-T74-30/-31; text and attribute searches still are; I first called them "covered" |

## Carried out of T74

| Item | Note |
|---|---|
| **`OQ-T74-4` (owner)** | A MERCHANT can turn off two-factor and is then locked out of sign-in (measured) |
| `OQ-T74-1` (owner) | Split the 403 so the copy can name the cause; a contract change |
| `OQ-T74-2` | T74 and T75 ship together: the 201 currently shows nothing |
| `OQ-T74-5` (environment) | anvil `state.json` truncated; crypto and payment do not start locally |
| `FU-T74-1`, `FU-T74-2` | T28 tables are budgets; no shared suite pins label association |
| Spec defects, ninth review | `design.md:131` (problem type, `prefix`) stale against measurement and R25 |
| `FU-T43-2`, `FU-T71-1`, `OQ-T72-1/2`, `OQ-T73-1/2` | Carried unchanged |

## Next

**T75: Plaintext shown once** (`apiKeyIsShownExactlyOnceWithAcknowledgement`, R24).

**T74: CLOSED, PASS.**
