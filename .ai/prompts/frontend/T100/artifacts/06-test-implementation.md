<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T100 · Phase 6 — Test Implementation

**`features/invoices/underpaymentDiscrepancyShown.test.tsx`**, 89 cases. Fixture: the local stack's own invoice and
payment bodies, verbatim.

| AC | Cases | What |
|---|---|---|
| AC1 | 8 | MERCHANT: exactly the two GETs, both bearer, heading focused; USER, ADMIN, COMPLIANCE, no roles sent home with nothing read; an upper-case UUID read as given; the path |
| AC2 | 10 | every field in order with Paid and Short by after Amount; reference null, empty, blank, missing → None; markup as text; OPEN, PAID, OVERPAID, EXPIRED, HELD by name **with no shortfall beside an underpaid payment** |
| AC3 | 19 | the live case (1.499999); seven exact cases (0 decimals, 2^53 neighbours, `2^256 − 1`, 30 digits, leading zeros); nine no-shortfall cases (none, two, unmarked, OVERPAID, null amount, other decimals, equal, more); payments still out; `baseUnitDifference` |
| AC4 | 49 | seven malformed `:id`s with nothing sent (spaces included); 404 twice; 23 invalid invoice reads → could-not-load; 15 invalid payments reads → the invoice stands with the payments line; both failing; loading; 401 |
| AC5 | 3 | no key leaks in five states; both literal paths with `params.path`; `tasks.md` |

**First run: 89 / 89.** A first-run pass proves nothing by itself, so two claims were checked by hand (05 §3): the big
expected values, and that a `%20` in the URL reaches the space check. Phase 7's harness measures the rest.
