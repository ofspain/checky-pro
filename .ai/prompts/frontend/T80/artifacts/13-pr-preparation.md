<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T80 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T80): a confirmed revoke tells the visitor what happened, and the list tells the truth (R26)
```

## Commit message

```
The confirmed DELETE /api-keys/{keyUuid} now branches on its status:
204 "was revoked", 404 "could not be found" (never "already revoked":
a repeat DELETE is 204), and anything else or a lost connection "may not
have been revoked" - the server may have done it. Each line names the key
and is announced; each refreshes the list, which is the truth. A 401 is
left to the session boundary and refreshes nothing. While in flight the
key's Revoke is aria-busy and opens nothing; focus moves to the line, so
it survives the Revoke disappearing.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | outcome, busy, focus, refresh |
| `frontend/src/i18n/catalogue.ts` | three `apiKeys` keys |
| `frontend/src/features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx` | **new**, 11 cases |
| `frontend/src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` | two drivers (double Confirm in one batch; held `DELETE`) |
| primitives census | key set |

## Testing performed

| | |
|---|---|
| Named suite | **11 / 11** |
| Whole suite | **2783 / 2783**, 64 files |
| `tsc` / `oxlint` | 0 / 0 |
| Harness | 16 regressions, **16 / 16 killed, all own**, canary live |

## Open, carried

OQ-T79-2 (404 undocumented), OQ-T79-3 (500 on malformed UUID), OQ-T78-2 (flake, suspect file named),
`design.md:131`, OQ-T74-4, OQ-T74-5, OQ-T75-3, OQ-T76-1, OQ-T76-3.

## Next

**T81 — Admin area hidden from other roles** (`tasks.md:153`, R27): the first task of the admin role matrix.
