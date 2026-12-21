<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T127 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T127): pin the stream's reopen after a renewal another call started (R59, L18)
```

## Commit message

```
Test only. A stream 401 that joins a renewal already in flight reopens
once, with that renewal's token. An open stream is left alone by a renewal
elsewhere, and its next open carries the new token. A renewal landing after
the screen is left reopens nothing.
```

## Files

- **New suite:** `features/notifications/streamReopensAfterRenewal.test.tsx`, 4 cases.
- **Production and pins:** none changed.

## Verification

| Check | Result |
|---|---|
| Whole suite, `tsc`, `oxlint` (Kimi, Phase 11) | **3896/3896**, 0, 0 |
| Harness (Kimi, Phase 8) | 5/5 killed |
| Per-case (named suite) | **4/4** |
