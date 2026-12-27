# infra · T05 · Phase 9 — Review Resolution

Frozen on the defaults. Every finding was checked against the source first, and both High findings were
reproduced. Code: b0e8ef54, then 92115110.

| ID | Verdict | Reason / change |
|---|---|---|
| IR01 colour breaks the guard | **Accepted, and wider than reported** | `--no-color` added. Measured: `FORCE_COLOR=1` in the environment beats `--no-color`, so the driver also strips ANSI codes before judging. Test with `FORCE_COLOR=1` (R2 killed) |
| IR02 implicit references bypass the order | **Accepted (reproduced)** | an output in network referencing an SSM parameter in ops synthesized. `synth_checked` now checks again after synthesis. Tests: illegal fails, allowed passes (R1 killed) |
| IR03 `grep -x` regex | **Accepted** | `grep -qFx` |
| IR04 "replace" in a value | **Accepted** | the parser matches only the CLI's markers, read from the aws-cdk 2.1152.0 source: a resource line ends `replace` or `may be replaced`; a property line carries `(requires replacement)` or `(may cause replacement)`. This also found that T02's synthetic test used `(may be replaced)` as a property marker, which the CLI never prints there; it is corrected to both real markers. Tests R3–R5 killed |
| IR05 baseline drift passes | **Accepted** | the unchanged-fixture test requires "There were no differences". The driver now prints every diff, in a collapsible group in the log |
| IR06 JSON summary artifact | **Rejected, partly covered** | every diff is now printed per stack in the log (IR05). A summary file would be a second format of the same facts |
| IR07 deleted baseline is skipped | **Accepted as a handoff** | `deployed/README.md`: task 11 adds the list of stacks that must have a copy, with the first copies. Before then nothing is deployed |
| IR08 silent new-branch fallback | **Accepted** | stderr notice (test; R8 killed) |
| IR09 entry point untested | **Accepted, and it found a gap** | `main()` is now testable. Tests: both environments synthesize as a subprocess; an unknown environment fails; a guard failure returns 1; a cdk-nag `ValidationFailed` returns 1. The first version of the test passed through the wrong branch (mutation row R7 survived), so a test for each branch was added |
| IR10 classification vacuous | **Accepted** | fixture with real types: `AWS::EC2::Volume` is guarded; `AWS::SSM::Parameter` is named as unclassified |
| IR11 84 flags unconfigured | **Accepted, as a change** | nothing is deployed yet, so this is the cheapest moment to adopt the recommended flags: setting one later can change a deployed template. `cdk flags --set --recommended --unconfigured` brought cdk.json to 107 flags. Two stay at their defaults on purpose (README): `defaultCrossStackReferences` (strong exports, which `exports.<env>.json` records) and `target-partitions` |
| IR12 no opt-out | **Already done** | `cdk/README.md` states it: "There is no opt-out: an exception is a spec change." |

## Measured while resolving

- **Stack tags.** With `explicitStackTags`, `Tags.of(stack)` no longer tags the stack itself; the stack-tag tests
  failed on it. `PlatformStack` now passes `Stack(tags=)` as well (R6 and R11 killed).
- **Error annotations.** With `validateAgainstDefaultRules` and `annotationsInValidationReport`, an error
  annotation makes `app.synth()` itself raise `ValidationFailed`. Without those flags, it only records the
  annotation (phase 6's measurement). Both flags are pinned by a test, and `synth_checked`'s scan stays as the
  fallback for a flagless app, with its own test (R10 killed).

## Follow-up raised

- **FU-T05-1 (for the owner).** The guard blocks *replacements*, as §8 specifies, but not *removals*. Deleting an
  instance or a security group from the code destroys it on deploy with no guard. Stateful types are `RETAIN`,
  so they would be orphaned rather than deleted. Extending the guard to `[-]` on guarded types would be a spec
  change to §8, so it is left as written for now.

## Checks

- cdk tests: 41 passed. Tool tests: 113 passed, 9 skipped.
- Repo checks: render 0; literals 0; pins 0.
- Linters: actionlint and shellcheck are clean.
- CLI synth of both environments: exit 0.
- Mutation: rows R1–R11, all killed after the fix, with clean controls. R2 and R7 needed anchors derived from the
  file.
