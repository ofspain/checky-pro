<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T103 · Phase 1 — Specification Extraction

## 1 · Rules

| Source | Rule |
|---|---|
| R31 | the SPA shows each invoice's state and amount |
| `agents.md:94-97` (LOCKED) | keyboard-operable; focus managed across navigation; every string in the catalogue |
| T98 D6 | the list's reader: anything wrong with a field fails the whole read |
| T100 | the detail screen refuses a padded or non-UUID id and sends nothing |
| L6 | reads through the generated client only; T103 adds none |

## 2 · Acceptance criteria

| AC | Criterion |
|---|---|
| AC1 | **Each list row has a link to its own detail view**, `/app/invoices/<its invoiceUuid>`, rendered by `TextLink` (a real `<a>`) |
| AC2 | **Selecting it opens that invoice:** a click, or Enter on the focused link, lands on the detail screen for that row and no other; the detail heading takes focus; the two detail reads go out for that id only |
| AC3 | **No link leaves the invoices area.** A row whose `invoiceUuid` is padded or not a UUID gets **no link** (OQ-T103-2); its fields still show |
| AC4 | The rest of the list is unchanged: T98's suite passes as it stands |
| AC5 | Copy from the catalogue; no key leaks; `tasks.md` |

## 3 · Open questions

| # | Proposal |
|---|---|
| OQ-T103-1 | **The link reads "View invoice" in every row** (`invoices.viewLabel`). WCAG 2.4.4 (AA) lets a link's purpose come from its context, here the list item holding the reference, state and amount. Making the reference the link text fails for a null reference ("None") and for duplicates |
| OQ-T103-2 | **A bad id gets no link, and the read does not fail.** The server sends UUIDs (measured), so this is a guard, not a path. Failing the whole read (T98 D6's rule) would hide every good invoice for one bad id; showing a link the detail screen will refuse helps nobody; a link built from `../admin` goes to `/admin` (00 §2). The check is the detail screen's own: `id === id.trim() && isValidUuid(id)` |
| OQ-T103-3 | **No "back to list" link on the detail screen.** The task asks for one direction; the browser's back works (memory router in tests, history in the app) |
