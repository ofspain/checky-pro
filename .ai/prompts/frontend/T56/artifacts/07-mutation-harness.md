<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T56 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T56 — Breach rejection shows server copy |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2291, exit 0
regressions:   10/10 killed
canaries:      ['TR129'] - none survived
survivors:     none
broken:        none
disagreements: none
```

**Coverage, against the denominator `vitest` reports — 22 cases:** **20 targeted**, 0 canary-only, 2 with
no mutant. Both of those two assert on **records** — the rewritten header and the discharged `D-T55-2`
note — so no production mutant can reach them; they are the T57 category, named rather than counted.

---

## 1 · This task's rows are a different kind from T57's

T57's criteria were all vacuously true, so every row was an invention. **Here one criterion was false in
production until this task**, so `TR122` restores a defect that actually shipped: registration navigating
to "Check your email" on a 400.

`TR123` is the row that matters most. The obvious repair for that bug is `response.ok`, and it is wrong —
two existing suites send **409 and 500** and require registration to navigate anyway, because R2's
acknowledgement must be identical and a conflict is exactly where a difference would leak that the email
exists. **TR123 applies that repair and dies on this task's own cases**, so AC5 holds the line against a
future task re-introducing it.

## 2 · TR126 found a vacuous case of mine, and only the attribution showed it

On the first full run TR126 scored **`KILLED/inherited`**: it deleted `parseAs: 'stream'` from the
change-password call, killed T175's pin, and **left AC8's own scan standing.**

`ChangePasswordScreen.tsx:96` is a **comment** naming `parseAs: 'stream'` to explain why it stays. The
prose satisfied the regex after the code was gone.

**That is the third time in this task that a needle matched an explanation instead of an instruction** —
the `dangerouslySetInnerHTML` scan and the AC10 header case were the other two — and this case was written
*after* both were fixed. A plain kill count would have called the row covered. Only `inherited` showed it.

## 3 · A case the canary could not kill, and a fixture that cannot exist

The coverage audit found *"a 204 with no body still succeeds"* measuring nothing: `openapi-fetch` skips
parsing a body with `content-length: 0` whatever `parseAs` says, so dropping the flag left it passing —
and the canary, which answers **every** request with a 204, passed it too.

Strengthening it to a non-JSON body on the same endpoint then **failed outright**, for a reason T175 had
already recorded: **a 204 cannot carry a body.** No conforming fixture can reproduce the bug on an
endpoint that answers 204 — which is precisely why T175's defect was on the **registration** call, whose
success is a `202`.

So the case moved to registration, and **TR130** was added, because nothing had been measuring that
call's flag at all. TR126 mutates one call; the bug was on the other.

## 4 · Rows

| Row | | Outcome |
|---|---|---|
| TR120 | the breach sentence hardcoded **instead of** `detail` | killed — AC6, crude half |
| TR121 | a hardcoded sentence **beside** the correct read | killed — T52's TR50 shape |
| TR122 | registration navigates on any resolved response | killed — **the shipped bug** |
| TR123 | registration branches on `response.ok` | killed — **the wrong repair** |
| TR124 | the mismatch arm renders `detail`, showing nothing | killed — AC2 |
| TR125 | `detail` taken without checking the string shape | killed — AC7 |
| TR126 | `parseAs` dropped from change-password | killed (own, after the fix) |
| TR127 | the screen **matches** `detail` for "breach" | killed — OQ-T56-8 |
| TR128 | T57's cited case renamed | killed — AC9 |
| TR130 | `parseAs` dropped from **registration** | killed — AC8, both cases |
| TR129 | canary: every reply is 204 | killed |

## 5 · And the harness itself wasted half an hour

The first attempt **died one second in** and reported nothing for 28 minutes. The config was rewritten for
T56 but the edit to the machinery's name-list self-check **silently no-opped** — the targeted line had
grown two names in the T57 copy — so the check still demanded `PKCE`.

Two process faults, and the second is what cost the time:

1. **that one `.replace()` carried no assertion**, unlike every other edit in this task, so a no-op looked
   like a success;
2. **the waiter watched only for the success marker** (`until grep -q '^disagreements:'`), so a dead
   process and a slow one were indistinguishable — and `nohup … &` detached the harness, so the completion
   notice was the wrapper exiting, not the work.

A watcher must be able to see failure, not merely the absence of success.

**Phase 7 complete.** No production code changed; the tree is clean and every mutant reverted.
