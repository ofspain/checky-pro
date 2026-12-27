# Tools

| Tool | What it does |
|---|---|
| `render.py` | config → CDK context, Ansible vars, Flux ConfigMap, literal registry; `--check` for drift; `--get` one value |
| `check_literals.py` | fails if a version or digest from config is typed again in a source file (comments excluded) |
| `check_workflow_pins.py` | fails unless actions are pinned to commit SHAs and images to digests |
| `replacement_guard.py` | fails if `cdk diff` would replace a stateful or network resource without `Allow-Replace:` |
| `cdk_guard.sh` | runs the replacement guard on every stack of a cloud assembly against `cdk/deployed/` (CI, T5) |
| `change_messages.sh` | the commit messages of a pull request or push, for `Allow-Replace:` lines (T5) |
| `expect_fail.sh` | runs a command that must fail, and must fail for a stated reason (CI's negative fixtures) |
| `make_secret_canary.py` | writes throwaway secret-shaped files so CI proves the secret scan still catches them |
| `prices.py`, `cost_model.py` | T01's rate card and cost/growth model (R38, R51) |
| `ci-versions.env`, `requirements-ci.txt`, `gitleaks.toml` | CI's pinned tools and the secret-scan rules |

Tests: `python3 -m pytest tools/tests`.
