# infra · T05 · Phase 5 — Implementation Plan

From the frozen brief (04).

1. **Stacks.** `stacks/base.py` holds `PlatformStack` (name, region, tags, `TERMINATION_PROTECTION`, `deps`).
   There are five subclasses; the stub is removed.
2. **Guards.**
   - `stacks/guards.py` has two aspects at `READONLY` priority: `R39Tags` and `Stateful`.
   - `app.synth_checked()` turns any error annotation, and any dependency outside `ORDER`, into `SynthFailed`.
3. **App.**
   - `ORDER` and `FILLED_BY`.
   - `build()` passes `cdk.json`'s context.
   - `acknowledge_if_empty()`.
   - The `__main__` path exits 1 on `SynthFailed`.
4. **Guard in CI.**
   - `tools/cdk_guard.sh` and `tools/change_messages.sh`.
   - `cdk/deployed/README.md`.
   - A fixture app and its baseline in `cdk/tests/fixtures/guard/`.
   - Steps in the `infra.yml` `cdk` job: checkout with full history, the guard over both environments, and the
     must-fail fixture.
5. **Exports and classification.** `write_exports.py`, `exports.<env>.json`, and `replacement_guard.UNGUARDED`.
6. **Tests.**
   - `tests/harness.py`.
   - `test_t05_app.py`: each guard gets a compliant fixture that must pass and a broken one that must fail.
   - `test_t05_guard.py`: the driver on the real CLI, and the message script on a temporary repository.
   - `test_app.py` keeps the context and nag tests.
