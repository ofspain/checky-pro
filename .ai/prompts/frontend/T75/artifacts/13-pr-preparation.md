<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T75 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T75): show the new API key once, with copy and an acknowledgement (R24)
```

## Commit message

```
Read the 201's plaintextKey (only the 201) and show it once, after a
warning that it will not be shown again, in a new KeyText primitive:
monospace and break-all, because the measured base62 secret contains
l/I/1/0/O and has no break opportunity. A copy action writes exactly the
key from state and announces copied / not copied; a generation ref stops
a late clipboard result reporting on a newer key. An unticked checkbox
gates Done, which clears the key and returns to an empty form. A 201 with
no usable key says it was created but could not be shown, with an
ungated way back. Nothing reaches storage, the URL, the console or an
attribute.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/app/ui/KeyText.tsx`, `index.ts` | **new primitive** (nineteenth) |
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | the created and unreadable views, copy, acknowledgement, dismiss |
| `frontend/src/i18n/catalogue.ts` | seven `apiKeys` keys |
| `frontend/src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | **new**: 17 cases |
| 7 cross-cutting suites | T74's AC6 lift (with a new driver probe), client census `reader`, primitives census, T69/T70's clipboard callers (argued), census witnesses |

## Testing performed

| | |
|---|---|
| Named suite | **17 / 17** |
| Whole suite | **2715 / 2715**, 60 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Mutation harness | **35 / 35 killed**, canary killed, **4 / 4 EQUIV survived as predicted**, 0 broken |
| Per-case | **17 / 17** |
| Kimi gates | Phase 3: `role="img"` and the dead-end unreadable view rejected; generation ref added. Phase 8: no defects; 4.1 rejected (the class selector is the monospace assertion). Phase 11: accept; canary and row families mis-described (Phase 12 §0) |

### What the scoreboards read past

| Where | What was wrong |
|---|---|
| Phase 3 | A primitive that would have hidden the key from every screen reader, passed as an accessibility improvement |
| Phase 6 | "18 cases" from the whole-suite delta; the file has 17 |
| Phase 7 pass 1 | **Every focus claim was vacuous**: a bare `.click()` moves no focus. And one row was equivalent, not a survivor |
| Phases 7/10 | Dismiss focus, the unparseable body and the empty key had no row of their own until TR-T75-38/-39/-40 |

## Carried out of T75

| Item | Note |
|---|---|
| **TR-T75-33 → T76** | A dismiss that keeps the key in state is invisible to render-level cases; T76 needs an instrument that sees state |
| `OQ-T75-3`, `design.md:131` | Spec defects, tenth review |
| **`OQ-T74-4` (owner)** | A MERCHANT can turn off two-factor and is then locked out of sign-in |
| `OQ-T74-5` (environment) | anvil `state.json` truncated |
| `FU-T74-1/2`, `FU-T43-2` (now 19 copies), earlier OQs | Carried unchanged |

## Next

**T76: Key not redisplayed** (`apiKeyNotRedisplayedAfterDismiss`, R24).

**T75: CLOSED, PASS.**
