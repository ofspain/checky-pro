<!-- MODEL: Claude Opus 5 — Phase 10 (Test Generation / Per-Case Audit). -->

# frontend · T70 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Consumes** | `artifacts/09-review-resolution.md` |
| **Produces** | `artifacts/10-test-generation.md`, `artifacts/10-mutation-run.txt` |

Phase 9 ended at **42/42 killed, 0 survivors, 0 broken, 0 disagreements, 38/38 cases targeted.** Every
headline number was already clean, so this phase asked the only question those numbers cannot answer:
**which cases pass for a reason other than the one they state?**

**One did, and it could not have failed.** A second was one spy-ordering mistake away from the same.

---

## 1 · A negative assertion over an empty set — `AC2`'s inertness case

It read:

```ts
expect(container.querySelectorAll('a[aria-disabled], a[disabled]'),
  'the way onward is rendered inert rather than withheld').toHaveLength(0);
```

**Measured, by making the assertion print its own set: the confirmed screen carries ZERO anchors before the
tick.** So the selector matched nothing whatever the implementation did. The case read as a claim about
*how* the affordance is withheld — the claim that stops the gate being built as a styling change, which
looks identical in a screenshot — while asserting **nothing at all**.

**Rewritten as a claim about the anchor set on both sides of the tick:** none before, exactly one after, and
that one carrying neither `aria-disabled` nor `disabled`.

### 1.1 · And the fix closed a second hole nobody had named

`onward()` is a **text lookup** (`[...querySelectorAll('a')].find(a => a.textContent === label)`), so it
returns `undefined` for a link that exists **under a different label** exactly as readily as for one that
does not exist. Every `expect(onward(container)).toBeUndefined()` in that block therefore proved less than
it appeared to.

The "no anchor at all" half now backs them, and the untick case carries it explicitly: *unticking left an
anchor on the screen, so the affordance was relabelled rather than withdrawn.*

## 2 · A filtered negative that could not see its own spy — `AC9`

```ts
const events = addEventListener.mock.calls.map(([event]) => String(event));
expect(events.filter((event) => /beforeunload/.test(event))).toEqual([]);
```

**A filter over an empty list of calls is empty whatever the screen did.** A spy installed after the render,
or restored by a sibling case, would make this pass forever — *"the shape every spy mistake in this package
has taken"*, as T31's console watcher records it.

It is non-empty today **because react-router registers its own `pagehide` during the mount** — the same
measurement that forced this filter to narrow from `/unload|pagehide|visibilitychange/` in Phase 6. That
fact is now load-bearing rather than incidental: `expect(events.length).toBeGreaterThan(0)` is the guard,
with the reason in the comment.

## 3 · What the audit cleared

Checked for vacuity-by-construction and found sound, each already carrying its own guard:

| case | the guard that makes it mean something |
|---|---|
| the no-codes gate absences | `toContain(recoveryCodesMissingMessage)` proves the branch rendered |
| `leaving is leaving` | `expect(text(container)).toBe('')` proves the unmount happened |
| the document-order case | `expect(order.indexOf(list)).toBeGreaterThanOrEqual(0)` |
| `AC12`'s union | `expect(UNION.length).toBeGreaterThan(4)`, and `listed.trim()` not empty |
| every clipboard row | the stub is asserted to have been called, and its argument read |
| the driver itself | source-pinned by `AC16`, and `TR-T70-32` is the canary |

## 4 · Result

| | |
|---|---|
| **Named suite** | **38 / 38** |
| **Whole suite** | **2546 / 2546**, 55 files |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| **Harness** | **42 / 42 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** — unchanged |
| **per-case coverage** | **38 / 38** |
| **Production code changed by this phase** | **none** |

**No test was added.** Two were made able to fail. That distinction is the whole of this phase: T67's
Phase 10 found three cases passing for the wrong reason behind a clean 27/27, and the lesson generalised
is **a kill count cannot see an assertion over an empty set** — the mutant dies on a *different* assertion
in the same case, and the row is scored killed.

**Phase 10 complete. Phase 11 is Kimi's.**
