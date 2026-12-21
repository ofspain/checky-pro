<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T125 · Phase 6 — Test Implementation

`features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` has **17 cases**.

The fixtures are **the measured pair** (00 §3): `f7116b0a-…` as the reopened stream sent it (`…540363583Z`) and as
unread returned it (`…540364Z`). With them come two live unread items, plus two built items (an older missed one and a
fresh arrival). Fake timers are used as in T124.

| AC | Cases | What |
|---|---|---|
| AC1 (D1) | 4 | a resume re-reads once, through the client, with the bearer; the first open does not; a failed reopen reads nothing and the answering one reads once; each resume reads once more |
| AC2 (D2, D3) | 3 | the measured pair both ways (streamed first, kept as streamed; read first, kept as read), each listed **once** despite different `createdAt`; a pre-drop item still unread is not repeated |
| AC3 (D2) | 3 | missed items go on top in server order; an arrival on the reopened stream before the re-read stays above them; an arrival after the re-read goes on top |
| AC4 | 1 | an item read elsewhere stays listed |
| AC5 (D1) | 5 | a 500, a non-list and a rejection each show the failed line with the list kept; a later good resume clears the line and adds what was missed; a list that failed at mount is filled by a resume |
| AC6 | — | unmeasurable (05 §2) |
| AC7 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 17/17 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3881/3881** over 107 files (3864 + 17) |
