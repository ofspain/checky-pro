# infra · T12 · Phase 10 — Test Manifest

**Molecule** (`roles/<role>/molecule/default/`, CI runs every scenario):

| Scenario | Sequence | Verifies |
|---|---|---|
| baseline | destroy, syntax, create, prepare, converge, **idempotence**, verify, destroy | AC1–AC4, AC6, AC7, R34 |
| containerd | the same, without prepare | AC5, AC7 |

**The baseline checks** (`tasks/checks.yml`):
- updates run daily, never reboot, never touch the Kubernetes stack (the seven names typed in the check);
- chrony has exactly the Amazon Time Sync Service: its directives, its live sources, and timesyncd absent;
- the units run and start at boot;
- the offset is written for the node exporter;
- IPv4 forwarding is on, persisted and now (prepare starts it at 0);
- overlay loads at boot and is loaded;
- no swap in fstab (prepare adds an entry);
- the journal is capped by config.

The baseline verify has 11 breaches, each requiring its named check to fail.

**The containerd checks:**
- runc is the pinned release;
- the daemon answers, at the pinned release;
- the systemd cgroup driver, the pinned sandbox, and runc v2 still the runtime (`containerd config dump`);
- the CRI plugin loaded;
- containerd runs and starts at boot.

The containerd verify has 6 breaches.

**Python** (`tools/tests/test_t12_inventory.py`, 8 test methods):

| Test | Verifies |
|---|---|
| `test_the_fixture_addresses_are_rehearsal_s` | the typed fixture against config (it caught a wrong VPC) |
| `test_three_nodes_over_ssm_with_the_transfer_bucket` | AC8: the exact inventory |
| `test_each_disagreement_is_refused` (12 subtests) | D07: no stack, prod's stacks, node count ±1, a bad id, zones, address, bucket missing, prod's, a short account id (Kimi T12-T04), another |
| `test_the_stack_names_match_the_cdk_app` | the naming in `base.py` |
| `ConfigDisagreementTest` | a moved offset refuses the deployed addresses |
| `CliTest` (3) | a refusal exits 1 and writes nothing; it writes into a missing directory (IR01); git-ignored |
| T02 `LiteralsTest` (+2) | v-prefixed versions are found; a word ending in v is not |
| T08 outputs test | `SsmTransferBucketName` |

**Lint:** `ansible-lint --profile production`, 0 findings.

**Mutation rows: 27.**
- I1–I10: all killed (I10: the account id's `{12}` removed, killed by the short-account-id case).
- Roles, B1–B11, B4b and C1–C6:
  - all killed except B4 (equivalent: the module reloads) and B8 (offline by nature, [L]);
  - B4b is killed because prepare resets `ip_forward`.

**Task 11/14 [L]:** listed in `ansible/README.md` ("Not shown by Molecule"), plus SR1's offset-equals-`chronyc
tracking` check.
