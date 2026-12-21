<!-- MODEL: Claude Opus 5.5 — Phase 4 (Brief Freeze). -->

# frontend · T125 · Phase 4 — Brief Freeze

**The owner replied only "kimi done", so OQ-T125-1 and OQ-T125-2 are frozen as proposed (a).** Both stay open to override.

## 1 · Kimi's findings, checked against the source

| # | Verdict | Note |
|---|---|---|
| 2.1 (a) order | **accepted** | |
| 2.2 (a) failure | **accepted** | |
| 2.3 not on the first open | **accepted** | a `dropped` flag, set by a `dropped` end and cleared by the `onOpen` that re-reads |
| 2.4 a pre-drop snapshot | **accepted in effect, simpler mechanism** | A snapshot taken at the drop goes stale if the initial read lands during the backoff. **Frozen instead:** each read, at mount or on resume, starts a fresh set of the ids that **arrive after it is issued**. When it lands, its new items go **below the leading run of those ids**. At mount that run is the whole list, which reproduces T123's "below the arrivals" exactly. On resume it is what came on the reopened stream. **One merge serves both** |
| 2.5 id only | **accepted** | the measured pair (`f7116b0a-…`, `createdAt` ns vs µs) is a fixture both ways |
| 2.6 after leaving | **accepted** | the existing `current` flag |
| 2.7 no sort | **accepted** | |
| 2.8 a failure sets failed | **accepted, completed** | Kimi covers only failure. **A successful re-read sets `loaded`**, so a list that failed at mount and is complete on resume stops saying it could not be loaded. A 401 re-read sets `signedOut`, as at mount |
| 2.9 call census | **checked: no change** | the census counts **call sites** (`generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:391`, one `GET` row). Both reads go through one `readUnread()` function, so it stays one site |
| 2.10 REACHED | **accepted** | |

## 2 · Frozen decisions

- **D1:** one `readList()` in the effect. It issues `GET /notifications/unread`, starts a fresh `arrivedSince` set, and
  on landing:
  - 200 and valid → merge (D2) and `loaded`;
  - 401 → `signedOut`;
  - otherwise → `failed`, with the items unchanged.

  It is called at mount, and by `onOpen` when `dropped` is set.
- **D2 (merge):** with `k` = the length of the leading run of `shown` whose ids are in that read's `arrivedSince`,
  the result is `[...shown.slice(0, k), ...unread.filter((item) => !listed(shown, item)), ...shown.slice(k)]`.
  Membership is by `notificationUuid` only.
- **D3:** an arrival is still prepended unless it is listed (T123), and is added to every in-flight read's
  `arrivedSince`.
- **D4:** nothing lands after leaving.
- **AC1-AC7** as in 01.
