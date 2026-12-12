<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T78 · Phase 2 — Task Implementation Brief

## Task

**T78 — List never shows a secret** (`tasks.md:147`, R25).

## Purpose

T77 proved the list renders an allow-list. T78 proves the stronger claim: **nothing secret appears anywhere in the
list**, including the moment right after a create, when the list gains an entry whose `prefix` is the first half
of a plaintext the screen held moments before.

## Scope

**In:** new cases in the shared suite; at most one guard in `ApiKeysScreen.tsx` (AC4). **Out:** revoke (T79-T80);
the key view itself (T75-T76).

## Business Rules

R25 (never secret material); R24; the contract's `prefix` description; L3, L16.

## Locked Decisions

L3, L6, L11, L16. T77's frozen D6 (allow-list).

## Dependencies

T77's list and suite; T75's create flow.

## Inputs

`GET /api-keys` responses with extras; a `POST /api-keys` 201 with a plaintext of the measured shape
`<prefix>.<secret>`.

## Outputs

No secret half, no extra-field sentinel, no credential in any text, attribute, storage, URL or console line.

## State Changes

None, unless AC4 adds a display guard (no state).

## Files to Create

None.

## Files to Modify

- `apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx`: a T78 `describe`.
- `ApiKeysScreen.tsx`: **only if Phase 3 accepts AC4's guard**.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, the T74-T76 suites, T77's cases.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | After create → dismiss → refresh, the new key is listed; the plaintext's **secret half** (after the `.`) is in no text or attribute; its prefix is (so the probe is not vacuous) |
| **AC2** | While the key is shown, the secret half occurs **exactly once** in the screen's text, inside the key view, and nowhere in the list |
| **AC3** | Extra fields under ≥ 5 names (`plaintextKey`, `secret`, `key`, `token`, `apiKey`), one nested object and one array, each a sentinel: none rendered |
| **AC4** | **Proposed:** `prefix` is displayed only up to its first `.`; a well-formed prefix (no `.`) is unchanged. A test feeds `prefix: '<handle>.<secret>'` and asserts the secret half is absent and the handle present |
| **AC5** | A `GET` 500 whose problem body carries a key-shaped value shows `listFailure` and none of it |
| **AC6** | Extras and secret halves reach no `localStorage`, `sessionStorage`, URL or console call |

## Required Tests

The T78 `describe`; harness (42nd copy), canary, per-case audit.

## Constraints

- **The needle is the secret half**, never the whole plaintext alone (Phase 0 §2): a whole-plaintext search passes
  when the secret half leaks without its prefix.
- Fixtures: the measured `<32-char prefix>.<secret>` shape.
- No new primitive, no catalogue word (AC4 drops text, it does not replace it).

## Open Questions

**OQ-T78-1 (AC4):** a display guard is defence against a backend regression the contract forbids. For: R25 is the
SPA's own SHALL, and a contract violation would otherwise put a live credential on screen in a list that is
re-shown every visit. Against: it hides server data, and a `.` in a legitimate future prefix format would be
truncated. **Recommendation: guard**, because the cost of being wrong is a visible truncation, while the cost of
not guarding is a leaked credential. Phase 3 to challenge.
