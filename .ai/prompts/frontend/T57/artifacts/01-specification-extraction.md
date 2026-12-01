<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T57 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

## The claim, decomposed

R17 clause 2 is one sentence with four independent failure modes, because the server's lookup has four
steps. A suite that holds only the network step would pass a client that hashed the password and shipped
the prefix out through an `<img>`.

| | Claim | Instrument |
|---|---|---|
| **C1** | No breach-service **host** is named anywhere in the client | source scan, tree-wide |
| **C2** | No **SHA-1** anywhere; `subtle.digest`'s one caller uses SHA-256 | source scan + single-caller pin |
| **C3** | The one digest call hashes the **verifier**, never a password | source scan, argument-shaped |
| **C4** | No **alternative transport** exists (`sendBeacon`, `EventSource`, `WebSocket`, `Image`, dynamic `import`, injected `<script>`, third-party `<form action>`) | source scan + a lint ban where oxlint can carry it |
| **C5** | **Behaviourally**, driving all three password flows, every outbound destination is same-origin and in the declared path set, and the password reaches nothing else | runtime destination enumeration |

**C5 is the task.** C1–C4 are scans and share the weakness every scan has; C5 is the only claim that holds
against a dependency the source never names.

## What this task must NOT do

- **It must not re-prove the `fetch`/`XHR` ban.** `lintRejectsHandWrittenBackendFetch` owns that, with
  controls, and duplicating it would create two instruments for one claim — the thing T173 declined and
  named the owning case for instead. T57 **cites** it and tests the shapes it does *not* cover.
- **It must not touch T56's half.** The failure copy for a breach rejection is parked behind a contract
  amendment. T57 is purely negative.

## Open questions

### `OQ-T57-1` — Does C4 get a lint ban, or only a scan?

oxlint already carries `fetch`/`XMLHttpRequest` through `no-restricted-globals` /
`no-restricted-properties`. The same mechanism could carry `sendBeacon`, `EventSource`, `WebSocket` and
`Image`.

**Recommendation: extend the lint ban** for the three globals that have no legitimate use anywhere in this
SPA (`EventSource`, `WebSocket`, `sendBeacon`), and leave `Image` to the scan because an image element is
ordinary UI and a blanket ban would be false. **This changes a shared lint config**, so it is the one part
of T57 with blast radius beyond its own files — hence a question rather than a default.

A complication worth stating: **L6's permitted exception is the notification stream (R59)**, which is the
natural `EventSource` consumer. Banning `EventSource` now means R59's task must lift the ban deliberately
and explain itself — which is a feature, not a problem, but it must be written into the ban's own comment
or it will read as an oversight later.

### `OQ-T57-2` — Does C5's allowlist enumerate paths, or only the origin?

Same-origin alone is weaker (a breach proxy could be mounted on our own origin), path-exact is stronger but
couples the suite to the contract's path set, which four earlier tasks have already had to re-pin.

**Recommendation: assert same-origin AND that each path is one the generated client declares**, derived
from the client rather than written down — so a new endpoint does not break it and a *hand-built* URL does.

## Files expected to move

**New:** `frontend/src/features/account/noClientSideBreachLookup.test.ts(x)` — the named suite.

**Possibly modified:** the oxlint config, if `OQ-T57-1` resolves as recommended, plus
`lintRejectsHandWrittenBackendFetch.test.ts`, which pins the ban list **exactly**
(`toEqual(['XMLHttpRequest', 'fetch'])` and the seven window objects) and **will fail** the moment the ban
grows. That is a known, wanted failure, not a surprise — and it is the only file outside this task's own
that a correct implementation must change.

**Expected not to move:** the three password screens. T57 adds no production code; if a screen changes,
something has gone wrong.

> Measured, not assumed, per T55's lesson that the freeze predicted by topic rather than by instrument: the
> file list above was built by grepping for the **instruments** that read what this task changes, and the
> ban-list pin was found that way rather than by reasoning about which suites are "about" networking.

**Phase 1 complete.** No code changed.
