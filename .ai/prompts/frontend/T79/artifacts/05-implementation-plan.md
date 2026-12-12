<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T79 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | `confirming` state; `revokeButtons` map ref; `cancelRef`; `inFlight` set ref | D1 |
| 2 | Effect: focus Cancel when `confirming` becomes a key | D3 |
| 3 | `cancelRevoke(keyUuid)`, `confirmRevoke(keyUuid)` (the one `DELETE`, `parseAs: 'stream'`, unmark on settle) | D4, D5, D6 |
| 4 | Each entry becomes a keyed `Fragment`: the `FieldList`, then Revoke (active keys only), then the confirmation (message `Text`, Cancel described by it, Confirm) | D2, D3 |
| 5 | Four catalogue keys | AC7 |
| 6 | Client census `DELETE` / `non-reader` / `streams: true`; primitives census key set +4; T74's catalogue scan widened to see interpolated keys | AC7 |
| 7 | The named suite | all |

`EntryList` wraps each child in an `<li>` with `Children.map`, which treats a `Fragment` as one child, so each
key's fields, button and confirmation share one `<li>`.
