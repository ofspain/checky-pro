<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T52 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` |

```
T52 — Reset request is uniform (R14)        CLOSED PASS
43 files · 2169 / 2169 · lint 0 · typecheck 0
harness 10/10 regressions + canary · 0 survivors · 0 broken · 0 disagreements
```

---

## What shipped

A visitor can ask for a password reset at `/app/reset/request`, and **the screen says the same thing however
the server, a proxy or an edge answers** — so the page cannot be used to ask whether an address has an
account.

**Production, three files:**

| | |
|---|---|
| `features/account/PasswordResetRequestScreen.tsx` | the screen — one `POST`, `parseAs: 'stream'`, response never read |
| `i18n/catalogue.ts` | `passwordResetRequest`, seven flat keys |
| `app/routes.tsx` | `PASSWORD_RESET_REQUEST_PATH`, and its element |

**Tests, seven more files** — the new suite, T175's census, and five inherited pins.

## The uniformity claim, and what makes it evidence

Fifteen arms — declared JSON, a different `message`, no body, empty string, HTML, plain text, truncated JSON,
`204`, `302` with a body, `304`, `400`, `404`, `429`, `500`, `503` — compared on **markup, pathname, focus
target and region text**, over a **guarded baseline** (non-empty, carries the text, no `<form`), because *a
uniformly broken screen also renders identically*.

**TR42 is what makes it mean something:** making the screen consult `response.ok` — the one edit that would
give the acknowledgement a second shape, and how this screen's sibling is *correctly* written — kills both the
behavioural table and the source scan.

## Three things this task learned

### A case title is a claim with no instrument

TR45's kill list named *"replaces the form with a non-empty acknowledgement **from the catalogue**"*. That
case asserts `toContain(ACK_TEXT)` — *equal to the catalogue's current English*, which a hardcoded literal
satisfies identically. **I read those words and concluded provenance was covered, one row before measuring
that it wasn't.** The freeze had required provenance; the plan had carried it and named a mutant for it;
Phase 6 shipped without it; the expectation table said **"as expected"** because it checks *whether* a row
dies, not *which* case — the prediction was about identity and the check was about quantity.

### Provenance has two ends, and the second is the one that catches people

**TR50 — a hardcoded English fallback beside the correct lookup — kills exactly one case in the whole
suite.** Every lookup remains, `t()` returns a truthy string, the rendering is byte-identical, and all fifteen
arms pass. Kimi recommended end one; end one alone would have shipped it.

### A control proves a column can move; only a mutant proves it carries information

The URL case's `window.location` half reads `''` on every passing run. **TR51 leaks the email through
`history.replaceState` — the window assertion fires, the router assertions stay silent**, because a memory
router is blind to it. Each half is the only witness to one channel.

## Honest record

| | |
|---|---|
| **The freeze said six files; it was ten** | the render-site count lives in three files beyond the list, the union count in four. Enumerating each file's pins cannot find a number *copied* into a file that names no list. **Grep the number, not the list** |
| **`routesResolveUnderAppPrefixOnly` was in my own "do not modify"** | with a reason that was right about `:242` and blind to `SCREENS_ATTACHED_SO_FAR` in the same file |
| **Two frozen clauses were under-delivered by Phase 6** | both named an *instrument* that did not yet exist; clauses naming a number or a file were checked properly |
| **Three of my own cases were wrong** | two scans read my own comments as code; **two arms carried a needle that was the screen's own copy**, so a leak detector reported the catalogue doing its job — a **false positive**, the worse direction, now blocked by a guard |

## Open items

| | |
|---|---|
| **OQ-T52-3** | **nothing links to this screen.** It is reachable only by typing the URL — a demo-path hole, frozen out of scope, and no task in `tasks.md` yet owns the link |
| **FU-T52-1** | a pre-existing flake in `loginChallenge…`: a control asserting after exactly two `turn()`s. One failure in five whole-suite runs, green at HEAD. It matters because the harness asserts a zero baseline |
| **FU-T43-2** · **OQ-T43-9** · **OQ-T175-5** · **OQ-T175-6** | carried unchanged |

## Commits

Fourteen on `spec/service-specs-and-ai-framework`, one per phase plus the implementation and the Phase 10
cases. **No PR is opened** — this branch accumulates the frontend pipeline and the owner merges it.

---

**T52 CLOSED PASS. Next is task 53 — the reset confirmation screen**, which owns the `'reset'` literal this
task deliberately left untouched.
