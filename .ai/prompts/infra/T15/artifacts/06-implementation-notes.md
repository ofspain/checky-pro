# infra · T15 · Phase 6 — Implementation Notes

Build commit: a6c879da.

## Measured while building

- **The rehearsal passes end to end** on Docker 29.6, arm64:
  - three etcd 3.7.0 members with TLS and kubeadm's flags;
  - the CronJob's own three containers, run twice against moto 5.2.7;
  - the restore with the playbook's own `fetch.yml`, `member.yml`, `guard.yml` and `args.yml`.
  - **Result:** three healthy members, the second write back (`second`), the third lost, revision past 10⁹, and
    the old data kept as `etcd.pre-restore-<stamp>`.
- **The job's commands work under the pod's settings:** uid 0, read-only root, every capability dropped,
  no-new-privileges, a 256 Mi memory limit, and the PKI read-only. They also work on the member's network namespace,
  the stand-in for `hostNetwork`.
- **boto3 was missing** from the Ansible toolchain. Both `amazon.aws.s3_object` and the `aws_ssm` connection need
  it on the controller, so live runs would have failed. It is pinned at 1.45.10.
- **`ansible.builtin.copy`'s `checksum` is SHA-1 only** (its docs). The playbook therefore checks the node's copy
  with a sha256 `stat` and an assert.

## Bugs the rehearsal found (fixed before the build commit)

- **`guard.yml`:** the backreference `'\1'` inside a Jinja string is the character U+0001, not a backreference.
  The guard refused correct members. It is now `'\\1'`.
- **The rehearsal's own code:** after reading three manifests, the per-member restore ran with the last member's
  name, because a `set_fact` outranks include `vars`. It sets the fact itself now. Every rehearsal step also has a
  timeout, after one hung.
- **One assertion was wrong:** Docker seeds a new volume with the image's own `/var/lib`, so the listing is
  checked as a superset.

## Results

- **Molecule from scratch:**
  - idempotent;
  - 9 checks, with 15 breaches, each caught by its named check;
  - 5 malformed buckets refused by the guard;
  - the rehearsal passes.
- **Other checks:**
  - `ansible-lint --profile production`: 0;
  - tool tests: 149 passed, 9 skipped; cdk tests: 134 passed;
  - render `--check`, `check_literals` and `check_workflow_pins` are clean.

## Mutation rows

Each row ran in a fresh copy of `HEAD`, one at a time (the rehearsal's names are fixed). The control passed before
the rows. **The run was stopped by the owner after R6, so there is no control after.**

**Role and template rows:**

| Row | Mutation | Result |
|---|---|---|
| E1 | a daily schedule | KILLED: the CronJob check |
| E2 | the pod network | KILLED: the host-network check |
| E3 | the peer key in place of the tool key | KILLED: the snapshot check |
| E4 | no snapshot status | KILLED: the snapshot check |
| E5 | a key without the time | KILLED: the upload check |
| E6 | the bucket pattern removed | KILLED: the bucket refusals |

**Restore rows, which only the rehearsal can catch:**

| Row | Mutation | Result |
|---|---|---|
| R1 | no `--bump-revision` or `--mark-compacted` | KILLED: the restored-cluster check (the revision) |
| R2 | the oldest snapshot chosen | KILLED: the rehearsal |
| R3 | every member advertises member 0's peer URL | KILLED: the rehearsal |
| R4 | the old data deleted instead of kept | KILLED: the restored-cluster check |
| R5 | the guard compares only the number of addresses | **SURVIVED: no case gives the guard wrong members** |
| R6 | `member.yml` also selects `--advertise-client-urls` | **equivalent:** the later selects take only the name and the peer URL |
