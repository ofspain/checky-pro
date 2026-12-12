<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T75 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T75 — Plaintext shown once with acknowledgement (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | **17 / 17 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2715 / 2715 passed**, 60 files |
| `python3 -I .ai/prompts/frontend/T75/artifacts/07-mutation-harness.py` | **32 / 32 killed**, 1 canary killed, **4 survivors** (the EQUIV rows TR-T75-32 to -35), **0 broken** |

**Note on the harness result:** the mechanical harness reports the four EQUIV rows as `SURVIVED` with `disagreements`, because it has no built-in "expected equivalent" marker. Phase 7 classified them as equivalent by design, and that classification is sound: each removes one half of a reset that happens on both `create` and `dismiss`, and the form hides the state while `status === 'idle'`, so the difference is unobservable to T75. |

---

## 2 · Executive verdict

**The implementation and suite are sound.** T75 correctly shows the API key exactly once, with a copy action, an acknowledgement that gates dismiss, and no persistence. The Phase 7 fix for the focus driver vacuity is in place, and the four equivalent survivors are honestly recorded as a design fact that T76 must own. The harness is clean.

I have two minor observations about test coupling and a coverage note, neither of which changes the verdict.

---

## 3 · What the implementation gets right

### 3.1 `KeyText` is the right primitive

The primitive renders a single `<p>` with `font-mono` and `break-all`. The header argues both are measured correctness requirements, not preferences. It has no `role` and no `aria-label`, so screen-reader visitors can still read the key itself on the one render it is ever available.

### 3.2 "Exactly once" is a count

AC1 splits `container.textContent` on the key and asserts the count is 1. This is stronger than a presence check and catches duplication. The fixture uses a distinctive prefix so the split is unambiguous.

### 3.3 The generation ref prevents stale copy outcomes

A clipboard write can resolve after the visitor has dismissed and created a new key. The `generation` ref, incremented on every create and dismiss, ensures an outdated write does not update the new key's outcome. AC2 has a dedicated case for this.

### 3.4 The driver focuses, then clicks

Phase 7 found that a bare `.click()` moves no focus in jsdom, so focus claims about the heading were vacuous. The `click()` helper now focuses the element first, as a real browser activation does.

### 3.5 The 201 body is read safely

The screen parses only the 201 body, using `response.clone().json().catch(() => undefined)`. Other arms still branch on status alone. AC6 handles unparseable bodies and missing/non-string `plaintextKey` with a dedicated unreadable view.

### 3.6 T74's suite is lifted, not weakened

AC7 verifies that T74 kept its storage, URL, console, attribute and stream-parse checks, while lifting only the source pin and the text-absence half that T75's existence makes false.

---

## 4 · Observations the self-review did not surface

### 4.1 `keyElements` is coupled to the primitive's class name

The test finds the key element with:

```ts
[...container.querySelectorAll('p')].filter((p) => p.className.includes('font-mono'));
```

This ties the test to `KeyText`'s styling. A rename of the Tailwind class would break AC1 even if the key still rendered correctly. A more robust selector would look for the element whose `textContent` equals the key, or add a data attribute in the primitive. This is a maintainability note, not a current defect.

### 4.2 AC5 does not assert the key is absent from `text()`

That is intentional — the key is supposed to be in the text. The driver probes that it is on screen first, and AC5 then checks storage, console, URL and attributes. The text leak concern is covered by the "exactly once" count in AC1 and by T74's retained checks.

### 4.3 The four EQUIV survivors are correctly recorded — and the harness is mechanically honest about them

Because every reset happens on both create and dismiss, and the form hides `createdKey` while `status === 'idle'`, a mutant that removes one half of the reset is unobservable in T75. The mechanical harness reports these as `SURVIVED` / `disagreements` because it expects every row to be killed; Phase 7's classification of them as equivalent is a design judgement, not a harness feature. That judgement is sound:

- `TR-T75-32`: dismiss does not bump generation, but create still does.
- `TR-T75-33`: dismiss does not clear the key, but `'idle'` hides it.
- `TR-T75-34`: create does not reset acknowledgement, but dismiss still does.
- `TR-T75-35`: acknowledgement starts ticked, but create's reset hides it.

Phase 7 notes that `TR-T75-33` matters beyond T75: a dismiss that leaves the key in state is T76's claim (*"cannot be displayed again"*). A render-level suite cannot see retained state, so T76 must own that instrument. This is the right boundary.

---

## 5 · Per-acceptance-criteria assessment

| AC | Assessment |
|---|---|
| AC1 — key shown once | Strong. Count over text; one monospace element; warning first; key described by warning; focus on heading; no duplication on re-render. |
| AC2 — copy action | Strong. Writes exactly the key once; resolves/rejects/absent clipboard handled; no focus move; no acknowledgement side effect; generation ref handles stale resolve. |
| AC3 — acknowledgement | Strong. Starts unticked; dismiss rendered only when ticked; copying not required. |
| AC4 — dismiss | Strong. Key gone; form back empty; heading focused; next create starts clean. |
| AC5 — no leak | Strong. Driver probe asserts key on screen; storage, console, URL, attributes searched. |
| AC6 — unreadable 201 | Strong. Handles unparseable body, missing, non-string and empty `plaintextKey`; no copy or acknowledgement; not failure line; dismiss returns to form. |
| AC7 — catalogue and lift | Strong. All new keys rendered; T74 kept the right halves; T76 cited. |

---

## 6 · Conclusion

T75's suite is rigorous and the implementation respects R24, R29 and `agents.md:82`. The key is shown exactly once, copyable, acknowledgeable, and dismissed cleanly. Phase 7's driver fix and the honest recording of equivalent survivors show the audit process working as intended. No production or test code was modified during this review.

**Recommended next step: proceed to Phase 9 review resolution if any, or close the task.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 2715 / 2715 |
| **Harness (independent run)** | 32 / 32 killed, 1 canary killed, 4 EQUIV survivors (TR-T75-32 to -35), 0 broken |
| **Harness mechanical disagreements** | 4 (the EQUIV rows; Phase 7 classified them as equivalent by design) |
| **Test code changed by this review** | None |
