<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T135 · Phase 7 — Self Review

## 1 · The harness: 16 rows (the canary and 15 regular), all KILLED

| Row | The break | Killed by this suite alone? |
|---|---|---|
| 1 CANARY | `main` given `role="none"` | no |
| 2-4 | a text, email or password label names no input | no |
| 5 | the QR code has no name | no (`enrollmentBeginShowsProvisioningUriAndQr`) |
| 6 | a list holds no list items | no |
| 7 | a field list is no description list | no |
| 8 | a password hint points at a missing id | no; here it is caught **only because an undecided rule fails** (AC4): axe reports it as incomplete, not as a violation |
| 9 | an invalid field uses an ARIA value that does not exist | no |
| 10 | a submit button has no name | no |
| 11 | the heading is not a heading | no |
| 12 | a live region has a role that does not exist | no |
| 13 | every text field on a screen shares one id | no |
| 14 | the heading joins the tab order ahead of everything | no |
| 15 | muted text is faint on the surface | **yes, the only one** |
| 16 | link text is faint on the surface | no (T173 AC9, through the accent pair) |

**Read honestly:** every markup break is also caught elsewhere, because earlier tasks pinned each primitive's semantics.
What this gate adds is one check over every screen in every state, and contrast.

**Per case:** 36 of 44 cases are reached by a regular row, including **all 33 screen states**. Not reached:
- the 2 pinned gaps (only a route change can move them);
- the coverage case;
- the 4 controls and measured cases, which check the instrument (the landmark control is reached only by the canary);
- the record (the audit's record edit fails it).

## 2 · Three corrections made while measuring

- **Row 7 measured nothing at first.** `<dl role="presentation">` passed the named suite; axe raises nothing for it. It
  was replaced by the element itself (`dl` to `div`), which 5 data states fail.
- **The first full run tested nothing.** The harness's row selection, copied with the config, still built `TR-T133-`
  names, so each worktree chose no row and reported "disagreements: none" over the baseline alone. The prefix is now
  derived from the harness's own rows, and an empty choice stops the run (checked with `HARNESS_ROWS=99`). No earlier
  task's harness had a mismatched prefix (checked over every `07-mutation-harness.py`).
- **In the combined browser run, a TOTP code was refused as a replay.** T134's suite had signed the same MERCHANT in
  within the same 30-second window. Sign-in now waits for a window that starts after the call.

## 3 · The browser half, checked by hand

| Planted | Result |
|---|---|
| `--color-muted` made faint (`#b0b3b8`) | **3 of 5 cases fail**, at the status regions, the field labels and the admin lists; restored, 5/5 |
| The same, under `pnpm test` before the Phase 7 addition | **all green**: T173 AC9 computes three frozen pairs and muted on surface is not one. Hence the derived contrast cases and rows 15-16 |
| Faint text planted on a screen | the contrast CONTROL |
| A path with no screen | the pinned gap, in both halves |

## 4 · For the reviewer

- **OQ-T135-3, frozen (a) on the default:** the two declared paths with no screen are pinned, not fixed (06 §3).
  **FU-T135-1** carries them.
- **FU-T135-2:** T173 AC9 omits muted on surface. It is now covered here; T173's frozen list is left as it is.
- **Not covered:** Tab order (OQ-T174-5); a receipt in the browser (the chain is down); auth's MFA page states other than the
  first.

| | |
|---|---|
| Named suite | **44/44** |
| `pnpm e2e` | **10/10** |
| Whole unit suite | **4085/4085**; `tsc` 0; `oxlint` 0 |
