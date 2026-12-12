<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T81 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminAreaHiddenFromOtherRoles.test.tsx` | **15 / 15 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2801 / 2801 passed**, 65 files |
| `python3 -I .ai/prompts/frontend/T81/artifacts/07-mutation-harness.py` | **22 / 22 regressions killed**, 1 canary killed, **2 predicted survivors** (TR-T81-10, TR-T81-16), **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 self-review exactly.

## 2 · What was reviewed

- `frontend/src/auth/roles.ts` (role decoding helpers)
- `frontend/src/features/admin/AdminScreen.tsx` (admin screen shell)
- `frontend/src/features/admin/AdminRoute.tsx` (route guard)
- `frontend/src/features/admin/adminAreaHiddenFromOtherRoles.test.tsx` (named suite)
- `frontend/src/app/AuthenticatedLayout.tsx` (banner entry)
- `frontend/src/app/routes.tsx` (admin route constant and attachment)
- `frontend/src/i18n/catalogue.ts` (new catalogue keys)

No production or test code was changed during this review.

## 3 · Mutation harness result

The independent harness run reproduced the Phase 7 result exactly:

| | |
|---|---|
| Regressions | **22 / 22 killed** |
| Canary | TR-T81-1 killed — instrument is live |
| Predicted survivors | **TR-T81-10** (padding before `atob`), **TR-T81-16** (relative link convention) |
| Broken | none |
| Disagreements | none |

TR-T81-9, predicted inherited, was killed by source pins in the decoder-allowlist suites (T19/T30). The expectation-vs-outcome table is fully aligned.

## 4 · Source review

### 4.1 `roles.ts` is defensive and display-only

`currentRoles()`:
- Reads `accessToken.current()` fresh on every call.
- Decodes only the payload; does not verify the signature.
- Handles base64url, missing padding, and UTF-8 via `TextDecoder`.
- Returns `[]` for malformed tokens, missing `roles`, non-array `roles`, or non-string entries.
- Holds no module-scope mutable state, touches no storage, logs nothing.

`canSeeAdminArea()` does an exact, case-sensitive match on `ADMIN` and `COMPLIANCE`.

### 4.2 `useCanSeeAdminArea` subscribes to navigation

Because `AuthenticatedLayout` is pathless, it does not re-render on navigation by itself. The hook calls `useLocation()` so the layout re-renders and re-reads the token after a route change. This is the correct way to reflect renewal without subscribing to the token.

### 4.3 `AdminRoute` guards before mount

`AdminRoute` renders either `<AdminScreen />` or `<Navigate to="/home" replace />`. Because the guard runs before `AdminScreen` mounts, a non-admin visitor never sees the admin screen flash.

The redirect uses an absolute path `/${HOME_PATH}`. The freeze measured that a relative `'home'` would resolve to `/app/admin/home`; the absolute path is the convention used elsewhere in the tree.

### 4.4 The banner entry is conditional and case-sensitive

`AuthenticatedLayout` computes `showAdmin = useCanSeeAdminArea()` and renders the Admin `TextLink` only when true. The link text comes from the catalogue; no literal "Admin" is spelled in the layout source.

### 4.5 `AdminScreen` is a minimal shell

It renders `Screen`, `Heading`, and `Text`, focuses the heading on mount, and fetches nothing. It is the placeholder for T82+ operations.

### 4.6 Catalogue and census

- New keys: `shell.admin`, `admin.heading`, `admin.explanation`.
- `ADMIN_PATH` is promoted from a literal to a public constant in `routes.tsx`.
- Census suites were updated from their own failures.

## 5 · Per-case audit

| AC | Coverage |
|---|---|
| AC1 | ADMIN/COMPLIANCE see one banner link to `/app/admin`; following it renders `AdminScreen` with focused heading |
| AC2 | Other roles (including lowercase `admin` and `Compliance`) see no link and no "admin" text/href; `/app/admin` redirects to home with `REPLACE` and the admin screen never mounts |
| AC3 | Malformed tokens decode to `[]` without throwing; AC2 outcome holds |
| AC4 | Token change is reflected at the next navigation: ADMIN → USER loses the link; USER → COMPLIANCE gains it |
| AC5 | `roles.ts` has no module-scope mutable state, no storage, no console, no cookie/postMessage; token is read inside the function |
| AC6 | Catalogue keys rendered through `t()`; task recorded in `tasks.md` |

## 6 · Notable strengths

1. **The route guard prevents flash.** `AdminRoute` decides before `AdminScreen` mounts, unlike a redirect rendered inside the screen.
2. **Malformed tokens are swallowed.** Every decode error returns `[]`, so a corrupted token cannot crash the layout.
3. **The link is hidden by absence, not CSS.** Non-admins do not receive an invisible or disabled link; the element is not rendered.
4. **The banner hook is justified.** `useLocation()` is the minimal subscription needed to re-read the token after navigation.
5. **MutationObserver proves "never mounts."** AC2 records every `<h1>` that enters the document, so a screen rendered and then replaced would be caught.

## 7 · Limits and concerns

### 7.1 Predicted survivors

The Phase 7 self-review predicts two survivors:

- **TR-T81-10 (padding before `atob`):** The padding line is defensive. `atob` tolerates unpadded well-formed input in jsdom/Node, so the row survives. It is kept because it matches `idTokenNonce.ts` and costs nothing.
- **TR-T81-16 (relative `to={ADMIN_PATH}`):** The freeze chose the absolute `` `/${ADMIN_PATH}` `` as the tree's convention. The row survives because the relative link resolves correctly only due to the pathless layout; the absolute form is the deliberate convention, not a fix.

Independent review agrees these are EQUIV-by-design/documented convention, not unfalsified holes.

### 7.2 Token changes between navigations

`useCanSeeAdminArea` re-reads the token on navigation. A token renewal that happens without navigation could leave the banner stale until the next route change. The frozen brief records this as a limit; the server refuses any admin operation made via a stale link.

### 7.3 No other concerns

No broken rows, no tsc errors, no lint errors, and no deviation from the frozen brief.

## 8 · Conclusion

T81's implementation matches the frozen brief. The role-based gate is clean, the malformed-token handling is robust, and the admin area is hidden from non-admins by absence rather than obfuscation. The suite covers every acceptance criterion. No production or test code changes are required.

**Recommended verdict: accept T81 as implemented.**

---

| | |
|---|---|
| **Named suite** | 15 / 15 |
| **Whole suite** | 2801 / 2801 |
| **Harness (independent run)** | 22 / 22 regressions killed, 2 predicted survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
