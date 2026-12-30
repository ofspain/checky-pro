# infra · T13 · Phase 10 — Test Manifest

**Molecule** (`roles/api_proxy/molecule/default/`): destroy, syntax, create, converge, **idempotence**, verify,
destroy.

**`tasks/checks.yml`**: the expected values are typed in the check, or come from the rendered versions and resources.

| Check | Verifies |
|---|---|
| the configuration is exactly L11's | AC2, L11, D06, D07 (rehearsal's addresses typed) |
| one static pod, the pinned image, on the host network, node-critical | AC1, D02, D04 |
| it runs as uid 101 with nothing it does not need | D02 |
| its liveness probe is the loopback listener (and its timings) | D04, IR03 |
| its resources come from config | D04, R35 |
| it mounts the configuration read-only and a memory /tmp | D02 |
| the manifest names the configuration's checksum | AC3, D03 |
| the manifest is root's alone | 0600, root |

**Breaches (12):**
- listening on every interface;
- the default connect timeout;
- a backend without `fail_timeout`;
- an unpinned image;
- root;
- the probe on the node address;
- a restart on one missed probe;
- a writable root;
- no memory limit;
- a writable configuration;
- the configuration changed behind the manifest;
- a readable manifest.

**`tasks/refuse.yml`:** the address guard refuses four lists:
- two addresses;
- a loopback address;
- a hostname;
- an octet of 256.

**`files/failover.sh` with `tasks/failover_checks.yml`** (AC5, R50 offline), run three times, once with each server
stopped:
- `nginx -t` as the pod runs it;
- before the stop, every server is used;
- after it, ten new connections are all answered by the other two, none taking 4 s or more, and all ten in under
  10 s.

**CI:** the `nginx` job runs the negative fixture with the config's image (AC6).

**Lint:** `ansible-lint --profile production` is clean.

**Mutation rows:**
- **Role rows:** P1–P6, P8 and P9b killed; P7 equivalent; P9 weak, replaced by P9b.
- **Failover rows:** F1–F4 killed, F4 by 225 ms only (IR01's reason).
- The two new breaches stand as their own proof: each is caught by its named check.
