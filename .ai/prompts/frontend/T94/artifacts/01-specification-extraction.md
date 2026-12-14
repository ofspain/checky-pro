<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T94 · Phase 1 — Specification Extraction

## 1 · Rules

R27 (ADMIN only; its own named test), L6 (the generated client), L11, T77 D1 (a list of entries is an `EntryList`),
T88 D3 (role names shown as given, as text).

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | ADMIN: `GET /admin/roles` once on arrival, from the role catalogue; COMPLIANCE sends nothing and sees nothing |
| AC2 | 200: an `EntryList` "Roles", one entry per role: Name, and Description or "None" (`null` and `''` alike), sorted by name |
| AC3 | While loading, a loading line; 403 / 500 / transport / a body that is not an array of `{name: string}` → a could-not-load line; 401 renders nothing |
| AC4 | After T93's 201, the list is read again; a superseded read (an older answer landing later) never overwrites a newer one |
| AC5 | Names and descriptions are text: markup is not rendered; no server text beyond names and descriptions |
| AC6 | Census (a GET reader); T56 (`/admin/roles` gains a GET); `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| **OQ-T94-1** | **Sorted by name** (code-unit order, as T88's `sort()`): the server's order is creation order, unpromised, and a sorted list lets ADMIN find a role. Built-ins then interleave with custom roles; no "built-in" marker exists in the response, so none is invented |
| **OQ-T94-2** | **Padded names are shown visibly**: the name is rendered inside quotes only when it differs from its trim, e.g. `"  NAME  "`, so two entries never look identical. FU-T93-1 is the real fix |
| OQ-T94-3 | Re-read after a 201 only (not after 409: nothing changed; not after failed: the transport case may have created it, so re-read there too) |
| OQ-T94-4 | No refresh button: arrival and T93's outcomes are the only reads |
