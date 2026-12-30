# infra · T20 · Phase 7 — Self-Review

**Results:**
- **kind, the run before the last:**
  - PASS: every T17 check on four nodes, both data layers Ready, three instances on three zones, two quorum
    standbys;
  - then FAIL at the probe: `auth_app` has no `CONNECT` (task 22's grant).
- **The final run** (probe as `auth_owner`) was still running at this commit. Its result, including the WAL and
  base-backup checks, comes in the next commit.
- tools 164 passed; cdk 138.
- render `--check`, `check_literals`, `check_workflow_pins`: clean.
- kubeconform, kube-linter, conftest: clean.
- shellcheck: clean.

**Found by the multi-node run:**
- T17's webhook allows dropped the API server's calls from other nodes (`remote-node`). Fixed.
- `_app` roles have no `CONNECT` by default here. That is task 22's to grant.

**Risks for Kimi:**
- **SR1:** the webhook allows now admit `remote-node` and `host` on the webhook port. Any node's host processes can
  reach those ports.
- **SR2:** the S3 FQDNs (`s3.<region>…`, `*.s3.<region>…`) assume the virtual-hosted style the plugin uses. The
  gateway endpoint answers on the same names. [L]
- **SR3:** the IRSA path for Barman (`inheritFromIAMRole`, the webhook's environment in the sidecar) is untested
  offline. [L]
- **SR4:** `postgres-passwords.py` uses the platform key's alias. L13 says SSM under the customer-managed key; ESO's
  role must be able to decrypt (T09). [L]
- **SR5:** ESO's `refreshInterval` of 1h. Changing a password in SSM takes up to an hour to reach CNPG and the
  services.
