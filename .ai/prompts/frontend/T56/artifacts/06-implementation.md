<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T56 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T56 — Breach rejection shows server copy |
| **Result** | 22-case named suite · **2291 / 2291** (48 files) · `tsc` 0 · `oxlint` 0 |

---

## 1 · Where the URIs live, and why it is not where I first put them

`problemDetail.ts` originally spelled the two discriminators. **Three separate blanket scans forbid an
absolute URL in TypeScript source** — `shellBuildsAndMounts`, `generatedClientCompiles` and the bundle
scan — and two of them are bare `not.toMatch(/https?:\/\//)` with **no excusal mechanism at all**.

Narrowing a blanket security scan is more dangerous than the hole it closes, so the fix was placement, not
exemption. The URIs now live in **`@themistra/api-client`**, beside the generated types whose contract
they belong to: a problem type is an opaque identifier that is never fetched — the same category as the
four W3C namespaces the bundle allowlist already carries under *"Names, not addresses."*

Result: **zero absolute URLs in `frontend/src`**, and the two app-source scans are untouched.

| Instrument | What changed |
|---|---|
| bundle allowlist | **appended**, sorted, with a dated justification as that list's own convention requires |
| `generatedClientCompiles` | blanket ban → **set equality** |
| `shellBuildsAndMounts` | **unchanged** |

**The set-equality conversion is stronger, not weaker.** A blanket ban with a carve-out tells you nothing
about what is inside the carve-out; set equality fails the moment a *third* URL appears — including the
hardcoded backend base the rule exists to stop. And what actually guarantees L9 is neither: a behavioural
case asserts the request URL is `${window.location.origin}/accounts`, so a base URL would be caught by a
measurement rather than a spelling.

## 2 · Two instruments T56 had to narrow, and both narrowings are claims

**`registrationAccepts…`'s AC11** forbade the submit handler from reaching `.status`, `data`, `error`,
`setTimeout`, `setInterval` — a structural guarantee that 202, 409 and 500 behave identically. T56 must
read the problem document, so `error` is now permitted, **but `response.ok` is newly banned** and the
positive half is asserted: the handler must reach `classifyRejection(error)` and must not branch on any
other rejection kind. A hand-rolled body check would have passed the old bans and still broken uniformity.

**T55's reason-vocabulary control** asserted none of `mismatch|incorrect|wrong|invalid|expired` appeared
in *any* of `en.account`. `mismatchMessage` legitimately contains "incorrect" now, so the blanket form
became false. Narrowed to the claim that still matters and is still falsifiable: the vocabulary must not
appear in the **generic** line, or the unrecognised-type case could pass while naming a cause.

## 3 · T55's case is rewritten, not deleted — and it predicted this

`changePasswordRequiresCurrentPassword.test.tsx`'s *"names NO reason for the failure"* handed the screen a
`detail` and forbade ten reason words. T56 reverses it, and T55 said so in advance:

> *"Tasks 56 and 57 own that copy once the contract declares it."*

T54's precedent in its own words — **REWRITTEN, NOT DELETED**. It is now T56's attribution pin: it fails
if the screen goes *back* to hiding the reason. Deleting it would erase the only executable record that
the reversal was intended. Its old fixture was also **stale**: `type` was the bare string
`"CURRENT_PASSWORD_MISMATCH"`, which the server has never sent. The suite grew 24 → 25.

## 4 · My own comments broke two of my own cases

Both failures had one cause: **the prose quoted the strings the assertions forbid.**

- the `dangerouslySetInnerHTML` scan failed on `RegisterScreen`'s comment *naming* it as forbidden →
  **strip comments**, as every scan in this project must;
- the AC10 case forbade the old instruction, which the new header **quotes on purpose** → the needle moved
  to the sentence that framed it as *current* (`"It is generic for an unrelated reason"`), which a revert
  would restore.

T52's lesson inverted: there, a leak detector's needle was the screen's own copy; here it was the scan's
own explanation.

## 5 · Files changed

`api/problemDetail.ts` (**new**), both screens, `i18n/catalogue.ts`,
`libs/ts/api-client/src/index.ts`, the new suite, and four existing suites:
`bundleContainsNoSecretEnvKeys`, `generatedClientCompiles`, `screensRenderThroughDesignSystemPrimitivesOnly`
(key count 58 → 59), `changePasswordRequiresCurrentPassword`, `registrationAcceptsTwelveAndOneTwentyEight
CodePoints`.

Phase 5 predicted the first four and **not** the three scan suites — the absolute-URL collision was
invisible to a file list built from catalogue keys and navigation targets, because it is a property of the
*value* being introduced rather than of any file that existed.

**Phase 6 complete.**
