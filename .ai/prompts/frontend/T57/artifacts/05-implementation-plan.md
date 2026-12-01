<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T57 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

---

## 1 · The gap, located precisely: five scoped copies and no tree-wide owner

The vocabulary T57 needs **already exists, is well developed, and has been proven five times** — each
time scoped to the files of the task that wrote it:

| Suite | Scope |
|---|---|
| `signOutClearsMemoryAndEndsSasSession.test.tsx:1715` | **two files**: `auth/idToken.ts`, `auth/endSession.ts` |
| `signOutClearsMemoryAndEndsSasSession.test.tsx:1818` | its own `FORBIDDEN` list, with controls |
| `tokensAreNeverWrittenToAnyStorage.test.tsx:493` | label/pattern/violation triples |
| `signOutPropagatesToAllTabs.test.ts:331` | that module |
| `publicRouteSetIsExactlyTheDeclaredSet.test.tsx:138,385` | pattern/violation pairs, with controls |

**No suite makes the claim unscoped.** T36 even wrote the reasoning out at `:1710-1713`:

> *"AC11 already forbids `fetch` and `XMLHttpRequest`, which is what makes the gap specific:
> `new Image().src = '/log?' + hint` and `navigator.sendBeacon('/log', hint)` are both requests that
> neither of those bans covers, and `sendBeacon` is designed to survive exactly the page-unload this
> module causes."*

So T57's contribution is **not the vocabulary — it is the scope.** This is T37's lesson by name: *a scoped
query cannot measure an unscoped claim* (there, a mutant outside `<main>` survived 1688 tests).

Per `FU-T39-1` ("widen per-task, not shared"), **the five existing scans are left alone.** T57 adds the
tree-wide one and cites them.

## 2 · D-T57-1 — AC5's vocabulary grows, from a precedent rather than invention

The frozen AC5 listed 7 needles. T36's measured list has four this task had missed:

**`new Audio`** (the same trick as `Image`, and no one thinks of it) · **`performance.mark`** ·
**`innerHTML`** · **`document.write`**

Frozen AC5's vocabulary is therefore **superseded** by the union: `sendBeacon`, `EventSource`,
`WebSocket`, `new Image(`, `new Audio(`, `performance.mark`, `innerHTML`, `document.write`, dynamic
`import(` with a non-literal, injected `<script`, absolute-URL `<form action>`.

Recorded as a deviation because the freeze is frozen: **the change is strictly a widening**, and it is
sourced from a list another task measured rather than one I thought of.

## 3 · Comment stripping is mandatory, and measured to be so

All four added needles have **zero** hits in production code. But `innerHTML` **does** appear in
`src/app/AppShell.tsx:10` — **in a comment**, describing what a test asserts.

So a scan that does not strip comments **fails on the first run against prose**, and would be "fixed" by
excusing a file that contains no violation. T52 had two cases matching its own header comments; the
`withoutComments` helper exists for this. **The scan strips first, and a harness row proves it does**
(§5, TR109).

## 4 · File list, measured by instrument — not by topic

T55's freeze predicted by topic and was wrong three times. This list was built by grepping for the
instruments that *read what this task changes*.

**WILL change (3):**

| File | Why |
|---|---|
| `frontend/.oxlintrc.json` | the three new banned globals |
| `src/api/lintRejectsHandWrittenBackendFetch.test.ts` | pins the ban list **exactly** (`toEqual(['XMLHttpRequest', 'fetch'])` and the seven window pairs) — **fails by design** |
| `src/features/account/noClientSideBreachLookup.test.tsx` | new |

**MEASURED not to change — and this is the one worth recording:**

`src/profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx` **also reads `.oxlintrc.json`** and
names both rules, so topic-based reasoning would have listed it. It does **not** break:

- its ban assertions use `globals.some(entry => …includes('"fetch"'))` — **additive-safe**;
- its decisive half asserts no *route* string appears in the rule config, and the three new bans add
  **no routes**.

> Both T55 errors are available here and both are avoided: predicting no-change for a file that moves
> (`lintRejects…`), and predicting change for a file that does not (`profileIsRead…`). **The second was
> only settled by reading the assertion, not the import.**

**Six suites name `XMLHttpRequest`** (`publicRouteSet`, `pkceVerifierMeetsRfc7636`, `signOutClears…`,
`callbackValidatesNonce…`, `unauthenticatedRoutes…`, `registrationAccepts…`). None pins the oxlint ban
list; each is its own scoped scan. **None is edited.**

## 5 · Harness rows

Frozen rows TR100–TR108 stand. Two additions:

| Row | |
|---|---|
| **TR109** | a forbidden needle is planted **in a comment** — **DECLARED A SURVIVOR**. If it kills, the scan reads prose, and its clean pass on `AppShell.tsx` was luck rather than design. |
| **TR110** | the same needle planted **in code** in the same file — **must kill**. TR109 and TR110 are one measurement in two halves: alone, each is satisfiable by a scan that is wrong in the other direction. |

**On declaring a survivor again.** T55's TR86 was declared a survivor and killed, and the prediction was
wrong because it confused two claims. TR109 is a different kind: it asserts a *property of the instrument*
(it reads code, not prose) rather than a property of the suite's reach. The harness now **raises** on
unknown expectation labels and reports survivor-expectation disagreements honestly, so if TR109 kills, the
run will say so instead of printing "as expected".

## 6 · Order of work

1. `.oxlintrc.json` — three globals, each with a `message` naming **R59** as the task that may lift the
   `EventSource` ban (L6's single permitted exception).
2. `lintRejectsHandWrittenBackendFetch.test.ts` — grow both pins, with the reason in a comment.
3. The named suite: scans first (AC1–AC5, AC9), then the behavioural recorder (AC6, AC7), then the
   citation case (AC8).
4. Commit before the harness runs — it reverts over `frontend/src` only, and uncommitted test edits are
   destroyed silently.

**Phase 5 complete.** No code changed.
