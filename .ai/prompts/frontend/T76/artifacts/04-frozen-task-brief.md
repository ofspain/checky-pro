<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T76 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12). Downstream phases may not renegotiate it.

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Measured before freezing (React 19.3.1, jsdom; a throwaway probe, deleted, never committed)

| Probe after a dismiss | Clean code | TR-T75-33 mutant (dismiss keeps `createdKey`) |
|---|---|---|
| Hook state of the **committed** tree (`FiberRoot.current`, 54 fibers) | **no key** | **key found** |
| Hook state of the **alternate** (React's double buffer) | **key found** | key found |
| Before dismiss, committed tree | key found (sentinel) | key found |

Three facts follow:

1. **The fiber walk is a working instrument**, and it kills the mutant no render case could see.
2. **It must read `FiberRoot.current`** (`container.__reactContainer$….stateNode.current`), not the fiber stored on
   the container. They were the same object here, which is a coincidence of commit parity: React swaps the
   buffers on every commit. And **the alternate still holds the key after a correct dismiss.** That is React's
   own memory until the next render reuses it. No application code can clear it, and JS cannot zero a string.
   T76's claim is about the **application's state**, so it reads the committed tree. Recorded as `OQ-T76-3`, not a defect.
3. **`setCreatedKey` has three call sites, not two** (`ApiKeysScreen.tsx:88`, `:106`, `:135`).

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | **Reject the fiber walk; use a source pin as AC1's instrument** | **REJECTED** | (a) **Its premise is false.** *"`setCreatedKey` is called in exactly two places"*: there are three (§0.3), so the pin as specified fails on today's correct code, or forces deleting the create-time reset. (b) A source pin cannot see **a second holder**: a `useRef` that keeps the last key, or a state object that embeds it, passes any `setCreatedKey` count. The fiber walk reads every hook's state. (c) The stability concern is real but **fails loudly**: the walk must find the key before dismiss, so a React change that breaks it turns the case red. That is the property we want, and Kimi's table concedes it |
| 1b | A source pin as well | **ACCEPTED as secondary** | One line: `dismiss()` contains `setCreatedKey('')`. Cheap, readable, and it names the mechanism. It is not the instrument |
| 2 | Driver probe before every negative | ACCEPTED | — |
| 3 | AC2: a later create of every outcome shows no first key | ACCEPTED | — |
| 4 | AC3: navigate away and back, back/forward, fresh mount | ACCEPTED | — |
| 5 | AC4: location unchanged; *"history length"* | **ACCEPTED, narrowed** | A memory router exposes no history length. The whole `router.state.location` (pathname, search, hash, `state`, `key`) is compared; an unchanged `key` means no navigation happened |
| 6 | AC5: search `caches` **if present, else skip** | **REJECTED in part** | jsdom has no `caches`, so the search would run over **nothing** and pass ([[assertion-over-an-empty-set]]). The worker's NetworkOnly policy is pinned by `serviceWorkerNeverCachesApiResponses`, which is **cited**. Storage and console are searched |
| 7 | Harness rows 2-12 | ACCEPTED in spirit | Rows are written from the code, with TR-T75-33's mutant a **required kill** |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | **The instrument**: collect every string reachable (depth ≤ 6, no DOM nodes) from each hook's `memoizedState` in the **committed** fiber tree, starting at `FiberRoot.current.child`. **Sentinel**: the same walk must find the key before dismiss. If the container key, `stateNode` or `current` is missing, the case fails by name |
| **D2** | Secondary source pin: `dismiss()`'s body contains `setCreatedKey('')` (comments stripped) |
| **D3** | **No production change** unless a case measures a path that redisplays the key |
| **D4** | The clipboard (`OQ-T76-1`) and React's alternate buffer (`OQ-T76-3`) are out of the SPA's reach and are recorded, not tested |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | After dismiss: the key is in no rendered text or attribute, **and in no hook state of the committed tree** (D1, sentinel-probed). `dismiss()` clears it by name (D2) |
| **AC2** | After dismiss, a second create answered **403, 500, transport failure, invalid name (local), or unreadable 201** shows that outcome, and the first key occurs **0** times in the text and in committed state |
| **AC3** | After dismiss: to `/app/home` and back; `navigate(-1)` then `navigate(1)`; and a fresh mount of `/app/api-keys`. Each shows the empty form and no key |
| **AC4** | From before create to after dismiss (with copy and acknowledge in between), `router.state.location` is deep-equal, including `key` and `state` |
| **AC5** | Across the whole flow, the key is in no `localStorage`, `sessionStorage` or console output. The worker policy is cited |
| **AC6** | The harness kills TR-T75-33's mutant (required), plus a second-holder mutant a source pin could not see |

## 4 · Files

**Create:** `features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx`. **Modify:** none planned; census witnesses only from
their own failure. **Not:** `spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, T74's and T75's suites.

## 5 · Open questions

| # | Status |
|---|---|
| OQ-T76-1 | Clipboard: out of SPA scope, recorded |
| OQ-T76-2 | **Resolved**: D1, the fiber walk, measured |
| OQ-T76-3 | React's alternate buffer keeps the key until the next render: outside application control, recorded |
| `OQ-T74-4`, `OQ-T74-5`, `OQ-T75-3` | Carried, owner |
