<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T76 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T76): prove a dismissed API key cannot be displayed again (R24)
```

## Commit message

```
Add apiKeyNotRedisplayedAfterDismiss. No production change.

After Done, the key is in no text, attribute, or hook state of React's
committed fiber tree; the state walk is sentinel-probed (it must find
the key while shown) and throws by name if React's shape changes. A
later create of every outcome, leaving and returning, back/forward and a
fresh mount show an empty form; the flow adds no history entry; nothing
reaches storage or the console. This kills T75's equivalent survivor
(dismiss leaving the key in state), which no render case could see.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | **new**: 14 cases |

## Testing performed

| | |
|---|---|
| Named / whole suite | **14 / 14**; **2729 / 2729**, 61 files |
| `tsc` / `oxlint` | **0 / 0** |
| Harness | **13 / 13 killed** (12 own, 1 inherited), canary killed, 0 survivors, 0 broken |
| Per-case | **14 / 14** |
| Kimi gates | Phase 3: source pin rejected (premise: 2 call sites; measured 3). Phase 8: no defects; 4.2 rejected, 4.3 corrected by TR-T76-14. Phase 11: accept |

### What the scoreboards read past

| Where | What was wrong |
|---|---|
| Phase 3 | A replacement instrument built on a miscount, which could not see a second holder |
| Phase 4 | The fiber stored on the container is the committed one only by commit parity; the alternate still holds the key after a correct dismiss |
| Phase 7 pass 1 | The instrument proved only depth-0 strings (TR-T76-12 survived); one case killed by nothing |
| Phase 7 | Deleting an `it.each` source shrank the run and scored **BROKEN**, not killed |

## Carried out of T76

| Item | Note |
|---|---|
| `OQ-T76-1` | The OS clipboard keeps a copied key; outside the SPA |
| `OQ-T76-3` | React's alternate buffer holds the key until the next render; outside application code |
| `OQ-T74-4` (owner), `OQ-T74-5`, `OQ-T75-3`, `design.md:131` | Carried |

## Next

**T77: List shows contract fields** (`apiKeyListShowsOnlyContractFieldsAndNeverSecrets`, R25).

**T76: CLOSED, PASS.**
