# infra · T12 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T12 — Baseline role |
| **Date** | 2026-12-28 |
| **Runbook** | `.ai/prompts/infra/T12/artifacts/07-self-review.md` |

## Checks performed

- Read the self-review, design freeze, implementation plan/notes, and every T12 file under `infra/platform/ansible`, `infra/platform/tools`, `infra/platform/config`, and `infra/platform/cdk/stacks/data.py`.
- Ran `pytest infra/platform/cdk/tests infra/platform/tools/tests` → **274 passed, 10 skipped, 443 subtests passed**.
- Ran `ansible-lint --profile production` in `infra/platform/ansible` → **0 failures, 0 warnings**.
- Ran `render.py --check` and `check_literals.py` → **OK**.
- Attempted Molecule: the local Docker daemon is not running, so the scenarios could not be exercised here. The committed implementation notes already record successful Molecule runs.
- No production or test code was changed during the review.

## Findings

### T12-IR01 — `inventory.py` should create its output directory (Low)

- **Evidence**: `tools/inventory.py:87` opens `ansible/generated/<env>/hosts.yml` directly without ensuring the directory exists.
- **Issue**: If the inventory generator is run before `render.py` has created the environment directory, or in a fresh clone where `ansible/generated/<env>` is absent, the write fails with `FileNotFoundError`.
- **Recommendation**: Add `os.makedirs(os.path.dirname(path), exist_ok=True)` before opening the file.
- **Confidence**: High.

### T12-IR02 — The generated inventory should set `ansible_python_interpreter` (Low)

- **Evidence**: The `amazon.aws.aws_ssm` plugin notes say the remote session defaults to the `ssm-agent` user and respects `ansible_python_interpreter`; `tools/inventory.py:63-71` sets `ansible_connection`, `ansible_aws_ssm_region`, and `ansible_aws_ssm_bucket_name`, but no interpreter.
- **Issue**: Ubuntu 24.04 does not provide `/usr/bin/python`; if the plugin falls back to that path, the first module execution will fail before the playbook can even gather facts.
- **Recommendation**: Add `ansible_python_interpreter: /usr/bin/python3` to `all.vars`.
- **Confidence**: Medium.

### T12-IR03 — `bin/toolbox` hardcodes the Linux Docker socket path (Low)

- **Evidence**: `ansible/bin/toolbox:12` mounts `/var/run/docker.sock`.
- **Issue**: On macOS with Docker Desktop the socket is typically `~/.docker/run/docker.sock`, so a local developer running the toolbox will not reach Docker.
- **Recommendation**: Allow an override such as `-e DOCKER_HOST` or detect `DOCKER_HOST`/`docker context inspect`.
- **Confidence**: Low.

### T12-IR04 — `bootstrap.yml` relies on the implicit `gather_facts: true` default (Info)

- **Evidence**: `playbooks/bootstrap.yml:5-10` uses `roles` but does not declare `gather_facts`. Both roles depend on facts (`ansible_facts['distribution']`, `ansible_facts['architecture']`, `ansible_facts['swaptotal_mb']`).
- **Issue**: A future edit that adds `gather_facts: false` would silently break both roles.
- **Recommendation**: Add `gather_facts: true` explicitly to the playbook.
- **Confidence**: Low.

### T12-IR05 — `swapoff -a` reports changed whenever it runs (Info)

- **Evidence**: `roles/baseline/tasks/swap.yml:10-14` uses `changed_when: true`.
- **Issue**: On a host that genuinely has active swap, the task will report changed on every run. The `when` condition means it only runs when swap is active, so second runs after a successful first run are usually skipped, but the reporting is still imprecise.
- **Recommendation**: Use `changed_when: ansible_facts['swaptotal_mb'] | int > 0` (or inspect `/proc/swaps`) so a no-op `swapoff` is not counted as a change.
- **Confidence**: Low.

## Self-review coverage

| Self-review | How it is addressed |
|---|---|
| SR1 — chrony offset accuracy | `chrony-metrics.sh` writes `node_chrony_system_time_offset_seconds`; live accuracy is task 11 |
| SR2 — modprobe/swapoff in container | Molecule skips live `swapoff`; kernel-module checks are file-based; live checks in task 11/14 |
| SR3 — OS packages not pinned | Intentional: AMI pins OS; Kubernetes stack is pinned |
| SR4 — `containerd.service` copied from v2.4.4 | Documented in README "Bumping containerd" |
| SR5 — sandbox pinned by tag+digest | kubeadm warning deferred to task 14 |
| SR6 — CI runner is amd64 | Per-arch checksums in config; CI will exercise amd64 path |
| SR7 — `chronyd -x` in Molecule | `prepare.yml` keeps chrony off the Docker VM clock |
| SR8 — `check_literals` widened for `v`-prefixed versions | Tests added; real tree clean |
| SR9 — modprobe failure path | `containerd.service` ignores `modprobe overlay` failure; baseline loads `overlay` first |

## Disposition summary

| ID | Severity | Disposition | Owner |
|---|---|---|---|
| IR01 | Low | Fix directory creation | Tools |
| IR02 | Low | Add `ansible_python_interpreter` | Tools |
| IR03 | Low | Accept or allow socket override | Local dev tooling |
| IR04 | Info | Add explicit `gather_facts: true` | Playbooks |
| IR05 | Info | Tighten `changed_when` or document | Roles |

## Sources

- `.ai/prompts/infra/T12/artifacts/04-design-freeze.md`
- `.ai/prompts/infra/T12/artifacts/05-implementation-plan.md`
- `.ai/prompts/infra/T12/artifacts/06-implementation-notes.md`
- `.ai/prompts/infra/T12/artifacts/07-self-review.md`
- `infra/platform/ansible/roles/baseline/**`
- `infra/platform/ansible/roles/containerd/**`
- `infra/platform/ansible/playbooks/bootstrap.yml`
- `infra/platform/ansible/molecule/**`
- `infra/platform/ansible/bin/toolbox`
- `infra/platform/tools/inventory.py`
- `infra/platform/tools/tests/test_t12_inventory.py`
- `infra/platform/tools/render.py`
- `infra/platform/config/schema.json`
- `infra/platform/config/{prod,rehearsal}.yaml`
- `infra/platform/cdk/stacks/data.py`
- `infra/platform/cdk/tests/test_t08_data.py`
