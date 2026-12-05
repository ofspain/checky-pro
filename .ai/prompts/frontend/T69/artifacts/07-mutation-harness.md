<!-- MODEL: Claude Opus 5 — Phase 7 (Self Review / Mutation Harness). -->

# frontend · T69 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-mutation-harness.md`, `07-mutation-harness.py`, `07-mutation-run.txt` |
| **Next** | **Phase 8 — independent review (Kimi 2.7)** |

| | |
|---|---|
| **Named suite** | **25 / 25** |
| **Whole suite** | **2505 / 2505**, 54 files |
| `tsc --noEmit` / `oxlint src` | exit 0 / exit 0 |
| **Harness** | **24 rows** · **23 / 23 regressions killed** · canary killed · **0 survivors** · **0 broken** · **0 disagreements** |
| **Own / inherited** | **23 own**, 1 inherited (`TR-T69-9`, with the reason measured) |
| **Per-case targeted coverage** | **25 / 25** |
| **Sole-witness rows** | **11** |

---

## 1 · The mutants run in the opposite direction, because nothing was built

Every other task in this pipeline mutates the production code it wrote. **T69 wrote none** (D1), so each
row *introduces a leak on one surface* and asks whether this suite notices. That makes the harness the
primary evidence that the task is not decoration: a suite that passes while the codes are being written to
`window.name` has protected nothing.

`TR-T69-3` is the row the task exists for — the codes packed into the **value** of a key the carve-out
already permits:

| | |
|---|---|
| task 26 | passes — the key is in its inventory |
| T22 | passes — `auth/returnTarget.ts` is a sanctioned writer and this is its key |
| T68 | passes — no new key, and its sweep is its own flow |
| **AC1** | **kills it** |

## 2 · Three runs, and the headline was wrong in two of them

| Run | printed | what the audit said |
|---|---|---|
| 1 | `17/22 killed, 2 survivors, 3 BROKEN` | **the entire `own`/`inherited` column was invalid** |
| 2 | `22/22 killed, 0 survivors` | one disagreement, and **the row was wrong, not the suite** |
| 3 | `22/22 killed, 0 survivors, 0 disagreements` | **one case targeted by no row** |
| **4 (final)** | **`23/23 killed, 0 survivors, 0 broken, 0 disagreements`** | **25 / 25 targeted** |

**Run 3 printed a flawless line and still had a hole.** That is the whole argument for auditing per case:
a kill count answers "did every row die?"; the audit answers "is every case measured?".

## 3 · Seven instrument faults, five of them mine

### 3.1 · The `own`/`inherited` column was measuring a different task

`OWN_TESTS` still named **T68's** suite, copied along with the harness script. So the rows that kill cases
in *this* suite were credited elsewhere, and the four rows scored `own` earned it because **T68's AC8**
caught them. The table looked plausible for 23 rows.

This is the fourth or fifth recited-or-copied table to be wrong in this pipeline. The lesson keeps holding:
**derive the constants, do not inherit them.**

### 3.2 · Three `BROKEN` rows were bad codegen, and the heuristic reported it correctly

Brace-doubling does not apply inside an f-string's replacement field, so `${{…}}` survived into the
TypeScript and the file did not parse. T68 registered `BROKEN` as unable to distinguish a load failure from
a worker death (its F4); here it **was** a load failure and the message said exactly that — *"a file did not
LOAD, so nothing measured it"*. The heuristic worked; the operator did not.

### 3.3 · A control that did not share the code it vouched for

`TR-T69-14` reverts the value sweep to reading **keys only** — what every pre-existing sweep in the tree
does — and it **survived**. The sweep and its control held separate copies of the mapping, so mutating one
left the other proving the instrument still worked.

**A control that does not share the code it vouches for is not a control.** Both now call one
`writtenThrough()` helper, and the row targets that helper.

### 3.4 · The vacuity guard was itself unguarded, and this was the important one

`TR-T69-18` stops the flow driver asserting the codes **rendered**, and it **survived**. Thirteen blocks of
negative claims then pass against a screen that may have shown nothing.

It cannot be killed behaviourally: the guard's only effect is to fail when the flow is broken, and the flow
is not broken. So it takes the `TR-T68-6`/`TR-T68-7` answer — a source pin, with the reason written at the
pin. It is now **AC10**, and it is the most important case in the file, because **a negative claim about a
screen that rendered nothing is free.**

### 3.5 · `TR-T69-9` was wrong twice, and the second time the *claim* was wrong

Version 1 only **wrote** the codes to a module-scope global. A write nobody reads cannot surface in a
remount, so it died only to a hit-count table and an unrelated scan — accounting kills that measure nothing
about persistence — while the row's own text claimed AC7 was the only instrument that could see it.

Remodelled in three coherent edits as a real defect: cache in module scope **and read it back on the next
mount**, so a second visitor in the same tab is shown the first visitor's codes. Run alone: **still
inherited**, and the reason is measured.

- **The codes render is gated on `status === 'confirmed'`** (`MfaEnrollmentScreen.tsx:267`), and `status` is
  component state that resets on every mount. A cache read back into `useState` renders nothing on arrival
  and is overwritten by the time the second confirm settles. **The defect is invisible to any render
  assertion.**
- **`auth/signOutClearsMemoryAndEndsSasSession.test.tsx:670` already owns the surface** — *"finds mutable
  state only where sign-out clears it or this list excuses it"*, a package-wide scan — and it is what kills
  the row.

**So the fix went to the claim, not the instrument.** The row is `inherited` with that reason recorded; AC7
keeps the one thing it can honestly assert and cites the existing scan for the surface itself. Claiming
sole ownership of a surface I could not reach would have been the decoration this task was built to avoid.

### 3.6 · AC8's pin was file-scoped — the mistake T68 reported in others

Covered in Phase 6 F2: `expect(t26).not.toMatch(/recovery/i)` over the whole file, for a claim about a
**table**. It failed on arrival, on that suite's honest prose and on its own `A_RECOVERY_CODE` needle.
`TR-T69-19` is the row that keeps the scoping load-bearing rather than tidy.

### 3.7 · AC9's control was the one case nothing targeted

Found by run 3's audit. **`TR-T69-24`** tidies away the comment at `MfaEnrollmentScreen.tsx:40`; AC9 then
passes **trivially**, because there is no prose left for `stripComments` to remove — so the only thing
proving that scan looks past documentation goes silently inert, and the next person to write such a comment
gets a false leak report. `KILLED/own`, sole witness.

## 4 · The eleven sole-witness rows

| Row | Its only witness |
|---|---|
| `TR-T69-7` | `window.name` — a surface with no key and no inventory, so **no pre-existing instrument could ever have caught it** |
| `TR-T69-8` | `document.title` |
| `TR-T69-13` | the clipboard snapshot (AC14) |
| `TR-T69-14` | the shared-mapping control |
| `TR-T69-17` | AC9's scan |
| `TR-T69-18` | **AC10, the vacuity pin** |
| `TR-T69-19` | AC8's table-scoped pin |
| `TR-T69-20` | AC13, T22's named deferral |
| `TR-T69-21` | AC12, the written limits |
| `TR-T69-22` | AC15, the authority |
| `TR-T69-24` | AC9's control |

**Seven of the eleven are instrument-integrity rows**, which is what a verification-only task's harness
should look like: with no production code to break, most of the risk lives in the measuring equipment.

## 5 · What this harness does not cover, stated rather than implied

- **The bundle.** Rows mutate `frontend/src`; a leak from a dependency's runtime is
  `bundleContainsNoSecretEnvKeys`' concern.
- **`Set-Cookie` and `httpOnly`.** No row can express them, because a jsdom document cannot see them.
- **A row proves a case fails when a defect exists.** It cannot prove the case would catch a defect nobody
  thought to write a row for. `TR-T69-7` is the standing example in the other direction: `window.name` was
  missed by my own Phase 0 and Phase 1, and only Kimi's Phase 3 put it on the list.

## 6 · Open, and invited for Phase 8

1. **AC7 is now the thinnest block in the file** (§3.5). Its one claim is real but narrow. Is citing
   `signOutClearsMemoryAndEndsSasSession:670` the right disposition, or should AC7 be deleted and the
   citation moved to the header?
2. **AC14's clipboard snapshot** will fail the moment T70 builds a copy affordance. The failure message
   says to narrow rather than delete. Is a case that is *designed* to fail on a planned change the right
   instrument, or does it belong as a header note?
3. **D4's `window.name` and `document.title`** came from Phase 3. Are there further keyless surfaces that
   no inventory could catch — `BroadcastChannel`, a `SharedWorker`, `postMessage` to an opener?
4. `FU-T43-2`: this is the **tenth** copy of the transport helper.

**Phase 7 complete. Stopping at the Phase 8 Kimi gate.**
