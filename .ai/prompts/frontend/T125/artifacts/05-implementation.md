<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T125 · Phase 5 — Implementation

## 1 · Production: `NotificationsScreen.tsx` only

- **D1:** `readList()` replaces the mount-only read. Each call registers a fresh `arrivedSince` set in `inFlight`, then
  issues the one `GET /notifications/unread` call site, so the census is unchanged. On landing it removes its set.
  - 200 and valid → merge and `loaded`;
  - 401 → `signedOut`;
  - otherwise, or a rejection → `failed`.

  It is called at mount, and by `onOpen` when `dropped` is set. A `dropped` end sets that flag.
- **D2:** the merge inserts the read's new items below the leading run of ids in its `arrivedSince`. At mount, that
  run is every arrival, which is T123's behaviour, so **T123's 35 cases pass unchanged**.
- **D3:** an arrival that is prepended adds its id to every in-flight set. A duplicate adds nothing, so it cannot
  lengthen the run.

`notificationStream.ts` and the catalogue are untouched, and no pin moved: **the whole suite needed no change**.

## 2 · D4 is unmeasurable

`if (!current) return;` in `readList`'s landing guards a state set on an unmounted screen. React 19 sets nothing
visible and logs nothing, so no case can fail when the guard is removed. That is the same position as T123's guard on
its mount read. **AC6 is recorded, not tested.** That leaves six testable ACs, plus the record.
