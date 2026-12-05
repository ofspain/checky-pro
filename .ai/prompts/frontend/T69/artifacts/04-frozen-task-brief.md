<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze Task). -->

# frontend · T69 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted (R11 clause 5) |
| **Verifies** | `recoveryCodesNeverPersistedClientSide` |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Status** | **FROZEN** |

Kimi's Phase 3 agrees with the brief on all five open questions and **adds three surfaces I had missed**.
One of its decisions is overridden on measured evidence. Everything below was verified in this phase.

---

## 1 · Phase 3, verified

| Claim | Verdict |
|---|---|
| value-level sweep belongs to T69; T26 owns the key inventory | ✅ accepted |
| `history.state` belongs to T69, not T24 | ✅ accepted — and jsdom supports it (§3) |
| T69 adds the first `caches` / `cookieStore` source scan | ✅ accepted |
| no-production-change is acceptable **contingent on the scan confirming it** | ✅ accepted, and the contingency is right |
| clipboard is a pinned snapshot, not a ban | ✅ accepted |
| **`window.name`, `document.title`, router location state** | ✅ **accepted — three surfaces the brief missed** |
| **D2 — the suite lives in `auth/`** | ❌ **overridden, §2** |

## 2 · D2 is overridden: the suite goes in `features/mfa/`

Kimi's rationale is that the task is a package sweep and `auth/` is where the existing package sweep lives.
**The convention is requirement-based, not instrument-shape-based, and that is measurable.**

| | |
|---|---|
| `package.md:194` | `recoveryCodesNeverPersistedClientSide` → **R11** |
| `package.md:157` | `tokensAreNeverWrittenToAnyStorage` → **R7** |
| `design.md:204` | `features/mfa/` ← **R11**–R13 |
| `design.md:201` | `auth/` ← L1–L3, L16, L18 |

T22 is in `auth/` because **R7 is an auth requirement**, not because it sweeps the package. T69's
requirement is R11, which the spec's own tree assigns to `features/mfa/`.

**The decisive counterexample, measured:** `features/account/noClientSideBreachLookup.test.tsx`
(`package.md:184` → **R17**) is a *negative, package-wide source sweep* that lives under `features/` because
its requirement is an account requirement. `features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx`
is the second. **A package-wide sweep under `features/` is already the established pattern** — so instrument
shape does not move a suite out of its requirement's directory.

**Frozen: `frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx`.**

## 3 · `package.md` independently confirms L3 is not this task's authority

`package.md:194` maps the verification name to **R11 and nothing else**. `tasks.md:135` adds *"Cites R11,
L3"*, but the verification registry — the file that says what each suite proves — names only R11.

This is independent confirmation of Phase 1 §2's resolution, reached there by reading L3's own text. **The
suite enforces R11 clause 5 and borrows L3's method.** Frozen.

## 4 · A measured tripwire: the comment at `MfaEnrollmentScreen.tsx:40`

Kimi's §10 AC4 asks for a scan proving the MFA production files name no `localStorage`, `sessionStorage`,
`indexedDB`, `caches`, `cookieStore`, `document.cookie` or `navigator.clipboard`.

**Measured, that scan fails today.** `MfaEnrollmentScreen.tsx:40` reads:

> *"… `localStorage`, `sessionStorage`, IndexedDB, a cookie or the clipboard, and the QR is encoded locally"*

It is **T68's own documentation of this very claim** — a comment saying the codes go to none of those places.
A comment-blind scan would match the honest prose written to explain the absence.

Kimi's §11 risk table does say *"strip comments before scanning"*, so its own mitigation covers what its AC4
phrasing does not. **Frozen: every source scan in this suite strips comments first**, and the case that
scans these API names carries this line as the reason, because it is a real tripwire and not a hypothetical.

This is the project's recorded lesson holding again: a scan asserting what code *does* must strip comments.

## 5 · Surfaces, and which instrument may claim each

**Verified in a fresh jsdom window this phase:**

| Surface | jsdom | Instrument |
|---|---|---|
| `localStorage` / `sessionStorage` — **values**, not keys | yes | runtime sweep + control |
| `document.cookie` | yes | runtime sweep + control |
| `history.state` | **yes** — `pushState({a:1})` then `history.state` → `{"a":1}` | runtime spy + control |
| `window.name` | **yes** — `""`, and settable | runtime sweep + control |
| `document.title` | **yes** | runtime sweep + control |
| router location state | yes | swept with `history.state` |
| the URL (path, query, fragment) | yes | swept after each transition |
| `console.*` | yes | cited to T68's AC7, not restated |
| `indexedDB` | **`undefined`** | **source scan only** |
| `caches` | **`undefined`** | **source scan only** |
| `cookieStore` | **`undefined`** | **source scan only** |
| clipboard | n/a | **pinned snapshot** (D8), not a ban |

## 6 · Frozen decisions

| # | |
|---|---|
| **D1** | **No production change.** Contingent on the source scan confirming it; if the scan finds a call, this freeze is wrong and Phase 6 says so |
| **D2** | Suite at `features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` — **§2** |
| **D3** | The **value-level** sweep is the primary novel instrument; T26 owns keys, T69 owns whether any value is a code |
| **D4** | `history.state`, `window.name` and `document.title` are T69's: secret persistence that happens to use another API |
| **D5** | Authority is **R11 clause 5**. L3 contributes method only — **§3** |
| **D6** | `indexedDB`, `caches`, `cookieStore` are **source-scanned, labelled as text** |
| **D7** | Every runtime sweep carries a control that proves it reports DIRTY |
| **D8** | Clipboard: assert today's absence as a **snapshot for T70 to narrow**, worded as a boundary |
| **D9** | **Every source scan strips comments** — §4 |
| **D10** | Fixtures reuse T68's shape; **two distinct fixtures**, so a sweep hard-coding one constant cannot pass |
| **D11** | T22's prose deferral of *"recovery codes (69)"* is updated to name this suite, and **pinned** |

## 7 · Frozen acceptance criteria

Phase 1 §4's fourteen, amended by Phase 3 and this phase:

| AC | |
|---|---|
| **AC1** | no code appears as a stored **value** under any key, either store, during the flow or in the final contents |
| **AC2** | no code reaches `history.state` via `pushState`/`replaceState` |
| **AC3** | no code appears in the URL — path, query or fragment |
| **AC4** | no code reaches `document.cookie` |
| **AC5** | **no code reaches `window.name` or `document.title`** (new, Phase 3) |
| **AC6** | production source names no `indexedDB`, `caches`, `cookieStore`, `openDatabase` — **comments stripped** |
| **AC7** | no module-scope survival: a fresh mount after unmount shows nothing |
| **AC8** | the `STORAGE_ALLOWLIST` and the L16 carve-out are **unchanged** by this task |
| **AC9** | neither MFA production file calls a storage API — **comments stripped, §4** |
| **AC10** | every sweep **reports DIRTY** when a code is planted |
| **AC11** | fixtures are real-shaped and **two of them**, guarded |
| **AC12** | what this suite cannot see is written down: bundle, dependency runtime, three absent APIs, `Set-Cookie`, `httpOnly` |
| **AC13** | T22's deferral names this suite — pinned |
| **AC14** | clipboard boundary stated as a snapshot for T70 — pinned |
| **AC15** | the suite cites R11 clause 5 and not L3 as a codes rule — pinned |

## 8 · Not this task's

The full L16 inventory and R29's TTL (task 26) · Cache Storage at runtime and receipts (task 116) · the
authorization `code` in the callback URL (task 24) · the acknowledgement gate and any clipboard affordance
(T70) · the bundle (`bundleContainsNoSecretEnvKeys`) · `console.*`, which is T68's AC7.

**Phase 4 complete — FROZEN.**
