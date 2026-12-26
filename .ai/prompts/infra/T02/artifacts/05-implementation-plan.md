# infra · T02 · Phase 5 — Implementation Plan

Traces to the frozen brief (04): AC1–AC9, Kimi D01–D15 as amended.

## Files to create

| Path (under `infra/platform/` unless noted) | AC / finding |
|---|---|
| `config/schema.json`, `prod.yaml`, `rehearsal.yaml`, `README.md` | AC1, AC5, AC6 (D01, D05, D08, D10, D15) |
| `tools/render.py` → `cdk/generated/`, `ansible/generated/<env>/group_vars/`, `gitops/clusters/<env>/generated/`, `tools/generated/` | AC2 (D01, D06, D07) |
| `tools/check_literals.py` | AC3 (D02) |
| `tools/check_workflow_pins.py`, `tools/ci-versions.env`, `tools/requirements-ci.txt` | AC8 (D04) |
| `tools/replacement_guard.py` + real `cdk diff` fixture | §8 replacement guard |
| `tools/gitleaks.toml`, `tools/make_secret_canary.py` | AC8 (D10) |
| `tools/expect_fail.sh` | AC7: negatives must fail for the stated reason |
| `cdk/app.py`, `cdk/stacks/platform_stub.py`, `cdk/cdk.json`, `cdk/requirements.txt`, `cdk/tests/test_app.py` | AC9 (D11, D03) |
| `ansible/ansible.cfg`, `playbooks/ping.yml`, `molecule/default/` | D03, D14 |
| `policy/kubernetes.rego`, `kubernetes_test.rego`, fixtures | D13 |
| fixtures for kubeconform, nginx, ansible-lint, Molecule, workflow pins | AC7 |
| READMEs for every §6 directory, naming the task that fills it | layout |
| `.github/workflows/infra.yml` (repo root) | AC4, AC7, AC8 (D12) |
| `tools/tests/test_t02_tools.py` | tests |

## Files to modify

None outside `infra/platform/` and the new workflow. `ci.yml` untouched.

## Execution order

1. Measure the pins: Kubernetes tags, kind node image index digest, CI tool images, kind checksum, action SHAs.
2. Config + schema; validate both files. 3. Renderer; render; `--check`. 4. Checkers. 5. CDK stub + tests.
6. Ansible stub + Molecule + negatives. 7. Policy + fixtures. 8. NGINX fixtures. 9. Secret scan + canary.
10. Workflow; actionlint. 11. Each job's steps run locally (the kind job on a throwaway cluster). 12. Mutation rows.
