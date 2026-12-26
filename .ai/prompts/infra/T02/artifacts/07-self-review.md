# infra · T02 · Phase 7 — Self-Review

| # | Issue | Severity | Evidence | Recommendation |
|---|---|---|---|---|
| SR1 | The workflow has not run on GitHub; local runs used the same pinned tools, but `ubuntu-24.04` differences (docker, apt python) are untested | Medium | `.github/workflows/infra.yml` | read the first Actions run on push; treat any red job as a T02 defect |
| SR2 | `check_literals` strips comments line by line; a `#` inside a multi-line string, or a version split across lines, is not handled | Low | `tools/check_literals.py` `strip_comments` | errs towards matching (false positive, not a miss) except for split literals; acceptable for versions/digests |
| SR3 | The gitleaks allowlist drops any match of `sha256:<64 hex>`; a secret in exactly that shape would pass | Low | `tools/gitleaks.toml` | acceptable: that shape is an image digest by convention |
| SR4 | The Flux ConfigMap encodes non-strings as JSON (`'60'`, `'[80, 100]'`); a consumer must know which keys are lists | Low | `render.py` flux target | T17 consumes them; document per key when used |
| SR5 | `render --check` skips `spikes/` and `drills/` when hunting stray `generated/` files | Info | `render.py` `existing_generated` | intended: those are records, not rendered targets |
| SR6 | The renderer's spec quantities overlap T01's cost inputs (nodes 3, gp3 sizes, retention) | Low | `drills/2026-12-26-t01-cost-inputs.json` | follow-up for the next cost re-measure: read them from config (T01 record says so) |
| SR7 | `nodes.count` is `const 3` in the schema: L2 fixes it, so a change is a spec change, not config | Info | `config/schema.json` | intended |
| SR8 | Molecule's discovery `find` runs from `ansible/`; fixtures under `tools/` are excluded by location, not by rule | Low | workflow ansible job | acceptable; a comment in the step names it |

Secrets and personal data: gitleaks clean on `infra/platform/`; no account email, AWS account ID, key or token in
the diff. No AWS resource touched; no credentials used. The throwaway kind clusters (`infra-ci-t02`, `infra-ci`)
were deleted; the local stack was not touched.
