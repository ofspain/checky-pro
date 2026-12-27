# infra · T05 · Phase 6 — Implementation Notes

Commit 9c844850.

## Measured (aws-cdk-lib 2.279.0, CLI 2.1152.0, 2026-12-27)

- **Aspect order.** A `READONLY` (1000) aspect sees the tags that `Tags.of` (`MUTATING`, 200) applied.
- **Error annotations.** `app.synth()` records them and does **not** raise, so `synth_checked()` raises
  instead. `cdk synth` with an error annotation exits 1 and prints it, through `app.py`'s `__main__`.
- **Feature flags.** A plain `cdk.App()` does not read `cdk.json`'s feature flags; only the CLI does. Until now the
  tests synthesized without them. `build()` now passes them, and a test pins it (Q10).
- **Template validation.** 2.279.0 validates templates itself and warns that an empty stack's Resources "must
  exist and be non-empty" (F0001). `@aws-cdk/core:validateAgainstDefaultRules` turns its warnings into errors.
  The flag is now on, so every later task's templates are validated as errors. A shell stack is acknowledged
  (F0001) only while it holds no resource.
- **Acknowledgements.** `Validations.of(x).acknowledge(...)` takes `cdk.Acknowledgment(id=, reason=)` objects.
  The keyword form `acknowledge(id=..., reason=...)` that T02 wrote in `app.py` and the README raises a
  `TypeError`. It was corrected in both, and the real form was proven on a cdk-nag finding (S1).
- **`cdk diff --template`.**
  - Credentials: it needs none. It ran with AWS config and credentials pointed at `/dev/null`, in about 2 s.
  - Exit code: 0 even with differences.
  - A new resource shows as `[+] … ExtraSg` with no `replace`.
  - A description change shows `[~] … NodeSg replace` plus `(requires replacement)`.
  - The CLI also prints "AI agent detected" in this environment; this is harmless.

## Deviations from the brief

- **Guard driver signature.** `cdk_guard.sh CLOUD_ASSEMBLY MESSAGES_FILE [DEPLOYED_DIR]`: the environment comes
  from the stacks in the assembly, not from an argument.
- **Diff check.** The driver also refuses (exit 2) a diff with no `Stack <name>` line. A CLI error would
  otherwise show no replacement and pass.
- **Order check.** It runs in `synth_checked()` as well as in a test, so `cdk synth` enforces it.
- **CI messages.** `BASE` and `HEAD` come from `pull_request.base.sha`/`head.sha`, or else `event.before`/`sha`.

## Results

- **cdk tests:** 31 passed, including the driver on the real CLI.
- **Tool tests:** 111 passed, 9 skipped.
- **Repo checks:** render `--check` 0; `check_literals` 0; the pin check 0.
- **Linters:** actionlint and shellcheck are clean. One shellcheck warning (SC2337, pipefail and `grep -q`) was
  fixed with a here-string.
- **The CI steps, simulated locally:**
  - CLI synth of both environments: exit 0, no warnings.
  - The guard: 10 stacks, "not deployed".
  - The must-fail fixture: "failed as expected".
- **Mutation:** 19 rows (Q1–Q19), all killed, with clean controls before and after. Each row's killing case was
  read; all are the case aimed at it.
