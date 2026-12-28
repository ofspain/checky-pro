# infra · T12 · Phase 5 — Implementation Plan

1. **Config (D09):**
   - `versions.containerd`, `versions.runc`, `versions.pause_image` and the `hosts` section, in `config/{prod,rehearsal}.yaml` and the schema.
   - render's `ansible` target gains them.
2. **The data stack (D07):** output `SsmTransferBucketName`; T08's outputs test lists it.
3. **Toolchain (D01, D08):**
   - `ansible/requirements.txt` (`ansible-core`, `ansible` 15.1.0, `ansible-lint`, `molecule`, `molecule-plugins[docker]`), included by `tools/requirements-ci.txt`.
   - `ansible/toolbox/Dockerfile` and `bin/toolbox`.
4. **Roles (D02–D06, D10):**
   - `roles/baseline`: updates, time, kernel, swap, journald.
   - `roles/containerd`: runc, the tarball, the unit, the config, the service.
   - `molecule/Dockerfile.j2`, shared by both scenarios.
5. **Scenarios (D11):** per role, `tasks/checks.yml`, `tasks/breach.yml` and a `verify.yml` with one breach per check.
6. **The playbook and inventory (D07):**
   - `playbooks/bootstrap.yml`.
   - `ansible.cfg` with no default inventory.
   - `tools/inventory.py` and its tests.
   - git-ignore `generated/*/hosts.yml` and `cdk/outputs.*.json`.
7. **Docs:** `ansible/README.md`.
8. **Checks:**
   - Both Molecule scenarios from scratch, `ansible-lint --profile production`, the tool and cdk suites.
   - `render --check`, `check_literals`.
   - The mutation rows.
