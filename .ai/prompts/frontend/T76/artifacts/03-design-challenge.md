<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T76 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T76 — Key not redisplayed after dismiss (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving a negative after dismissal

T75 shows the API key once and clears it on dismiss. T76 must prove that "once" holds **after** dismiss on every path the SPA controls. T75's render-level cases cannot see a key retained in React state because the idle form hides it (`TR-T75-33` survived as equivalent in T75). T76's job is to add an instrument that can see the retained state — or an equally strong code-level guarantee that the state is gone.

## 2 · Challenging the proposed fiber instrument

The brief proposes walking the mounted React fiber tree and reading `memoizedState` of every hook. This works, but it has serious drawbacks:

| Concern | Fiber walk | Source pin on `dismiss()` |
|---|---|---|
| Stability | Depends on `__reactContainer$…`, `memoizedState`, `next` — all React internals that can change between releases | Reads the source file with `readFile`; stable across React versions |
| Honesty | "Fails loudly if shape changes" only if the probe finds the key **before** dismiss; if React changes enough, the before-dismiss probe also fails | Fails loudly if `setCreatedKey('')` disappears from `dismiss()` or if `setCreatedKey` is called elsewhere |
| Scope | Sees runtime state, but only the state React exposes through internals | Sees the code contract: the only way `createdKey` can persist is if the source keeps it |
| Maintenance | Complex helper, test-only, needs its own regression rows | Re-uses the source-scan pattern already used by T70 and T75 |

**Decision:** reject the fiber walk. Use a **source pin** as the primary AC1 instrument, plus behavioural coverage of every post-dismiss path. This is simpler, more stable, and strong enough because `createdKey` is a single `useState` value that is never written to storage, the URL, the console, or any other component.

### 2.1 The source invariant

In `ApiKeysScreen.tsx`:

1. `setCreatedKey` is called in exactly two places:
   - the create success handler: `setCreatedKey(keyFrom(body));`
   - the dismiss handler: `setCreatedKey('');`
2. No other identifier assigns to or mutates `createdKey`.
3. `dismiss()` also resets `copyOutcome`, `acknowledged`, `name`, and bumps `generation`.

The source scan asserts (1) and (2). A mutant that removes `setCreatedKey('')` from `dismiss()` — exactly `TR-T75-33` — fails the scan.

### 2.2 Sentinel probe

Every negative assertion is preceded by a driver probe that the key **was** shown:

```ts
const { container } = await showKey();
expect(text(container)).toContain(KEY_ONE);   // was shown
await dismiss(container);
expect(occurrences(container, KEY_ONE)).toBe(0); // never shown again
```

This prevents vacuous "not found" passes on a screen that never rendered the key.

## 3 · State model

No new production state. The existing state in `ApiKeysScreen` is sufficient:

- `createdKey` — the only value that can carry the secret forward.
- `copyOutcome`, `acknowledged`, `name`, `status` — reset on dismiss; none hold the key.
- `generation` — a number, not the key.

## 4 · Acceptance criteria design

### AC1 — after dismiss, the key is gone from the screen and from the source contract

- Driver: show key, assert key present, dismiss, assert key absent from `textContent` and every attribute value.
- Source scan: assert `setCreatedKey` is called exactly twice — once in the create handler and once in `dismiss()` with `''`.
- **TR-T75-33 mutant** (dismiss does not clear `createdKey`) is killed by the source scan.

### AC2 — after dismiss, later create outcomes never show the first key

For each later outcome:
- 403 (`rejected`)
- 500 (`failed`)
- transport failure (`failed`)
- invalid name locally (`invalid`)
- unreadable 201 (`created` with empty `createdKey`)

Show the outcome, and assert `occurrences(container, KEY_ONE) === 0`. This catches a retained key leaking through a later render.

### AC3 — navigation and remount do not bring the key back

After dismiss:
1. `router.navigate('/home')` then `router.navigate('/api-keys')` — assert empty form, no key.
2. `router.navigate(-1)` then `router.navigate(1)` — assert empty form, no key.
3. Fresh mount of `/app/api-keys` in a new container/root — assert empty form, no key.

The history stack itself must not carry the key (see AC4).

### AC4 — the create/copy/acknowledge/dismiss flow does not alter router history

Snapshot `router.state.location.pathname`, `router.state.location.key`, and history length before create. After dismiss, assert they are unchanged. The screen does not call `navigate` during this flow.

### AC5 — after dismiss, the key is not persisted anywhere client-side

Across the whole flow:
- `localStorage` and `sessionStorage` dump contains no key.
- `console.log` / `warn` / `error` spy contains no key.
- If `caches` is available, every cache name and entry body contains no key.
- `everyAttribute` contains no key (already in AC1, repeated for persistence framing).

### AC6 — the required mutant is killed

The T76 harness includes `TR-T75-33` as a regression row. The AC1 source scan kills it.

## 5 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | T76 named suite |

### Modify

| Path | Change |
|---|---|
| None planned | `ApiKeysScreen.tsx` only if AC1-AC5 find a path that redisplays the key |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `features/mfa/**`
- T74 and T75 suites

## 6 · Harness plan (40th copy)

A T76 harness should extend the T75 machinery with a canary, the required `TR-T75-33` kill, and regressions for each AC:

| Row | What it tests |
|---|---|
| `TR-T76-1 CANARY` | the dismiss path never runs, so every driver probe fails first |
| `TR-T75-33` (required) | dismiss does not clear `createdKey`; killed by AC1 source scan |
| `TR-T76-2` | second create returns 403; first key not shown |
| `TR-T76-3` | second create returns 500; first key not shown |
| `TR-T76-4` | second create transport failure; first key not shown |
| `TR-T76-5` | second submit with invalid name; first key not shown |
| `TR-T76-6` | second create returns unreadable 201; first key not shown |
| `TR-T76-7` | navigate away and back; first key not shown |
| `TR-T76-8` | history back/forward; first key not shown |
| `TR-T76-9` | fresh mount; first key not shown |
| `TR-T76-10` | dismiss leaves router location unchanged |
| `TR-T76-11` | dismiss leaves no key in storage or console |
| `TR-T76-12` | source scan fails if `setCreatedKey` appears outside the two allowed sites |

## 7 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Source scan is too brittle | Anchor on `setCreatedKey` calls, not whitespace; use regex with exactly-two-count |
| A retained key appears through a new code path | AC2-AC4 cover every SPA-controlled path; any new setter will break the source scan |
| jsdom has no `caches` | Skip cache search if `typeof caches === 'undefined'`; service-worker caching is already pinned by `serviceWorkerNeverCachesApiResponses` |
| `router.state.location.key` changes on navigation | AC4 asserts no navigation happened; if it did, the assertion fails |

## 8 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T76-1 | OS clipboard | Out of scope, as in the brief |
| OQ-T76-2 | Fiber instrument vs source pin | Reject fiber walk; use source pin + behavioural coverage |

## 9 · Deviation from the brief

The brief lists the fiber walk as the proposed instrument. This challenge rejects it in favour of a source pin because the source pin is more stable, equally honest, and re-uses established project patterns. All behavioural ACs (AC2-AC5) are unchanged.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
