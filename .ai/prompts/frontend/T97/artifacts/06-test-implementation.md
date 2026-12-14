<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T97 · Phase 6 — Test Implementation

`adminOperation_listAuditEvents_matchesRoleMatrix.test.tsx`: **46 cases**. Every `GET /admin/audit` reaches
`mockFetch` and is counted, with its query string; ADMIN's two catalogue reads are answered apart.

| AC | Cases | What |
|---|---|---|
| AC1 | 5 | ADMIN, COMPLIANCE, both: one read with no query, the list, the page line announced and NOT focused; COMPLIANCE's arrival makes only that read; MERCHANT never reads |
| AC2 | 4 | every field and its order; `ip`/hash/trace absent; an unknown event type as sent, a missing account/actor "None"; Name only for a non-empty string; markup as text |
| AC3 | 5 | Older → `?page=1` and the new page line focused; Newer from the last page; buttons follow the flags; no events at all; an empty page past the end |
| AC4 | 9 | a padded valid ID, trimmed, from page 0, stated, focused; paging keeps the filter; four refusals; blank clears; Enter applies; never `size` or `sort` |
| AC5 | 20 | loading then list; fifteen failures (403, 500, transport, a 202 with a valid page, nine body shapes); a failed page after a good one; 401 (the boundary's outcome); a stale read; the page stays during a read |
| AC6 | 3 | the 20 audit words name no account state (L4); no key leaks across six states; `tasks.md` |

Named **46 / 46**; whole **3268 / 3268**.
