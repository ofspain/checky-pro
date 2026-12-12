<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T74 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

## 1 · Kimi's three observations, checked against source

| # | Kimi | Checked | Resolution |
|---|---|---|---|
| 4.1 | AC1 does not name `TextField` specifically; a raw `<input>` would still be caught by the lowercase-tag scan | True: TR-T74-22 shows that scan firing on a bare element in the screen | **Accepted, no change.** The scan is the established instrument, and a name pin would duplicate it |
| 4.2 | Label association is scattered: T74 checks `TextField`, *"the MFA suites check it for their fields"* | True: `enrollmentConfirmRequiresLiveCode.test.tsx:787` (`TotpCodeField`) and `recoveryCodesRequireAcknowledgement.test.tsx:357` (`Checkbox`) query `label[for=…]`. TR-T74-28 failed only T74's suite, so the primitives census does not own it | **Accepted.** `FU-T74-2` stands, for the primitives suite |
| 4.3 | AC7's key reader needs the literal `t('apiKeys.x')` shape, and the conditional-`t()` ban covers the gap | True, and one more shape was checked: a template-literal key, such as ``t(`apiKeys.${k}`)``, has no `?` and so passes the ban. But it also drops the key from the literal reader, so "uses every key" fails. `tsc` rejects it too, because `t` is key-typed | **Accepted, no change** |

**Kimi's verdict (no defects) stands.** Its §1 diff (`git diff --stat HEAD`) cannot show anything once
the work is committed, so it measured nothing. The same file list is in Phase 6 §1, from the commit.

**No suite change in Phase 9.**
