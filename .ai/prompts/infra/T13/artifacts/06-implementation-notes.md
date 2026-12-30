# infra · T13 · Phase 6 — Implementation Notes

Build commits: 6e450135, ce5071f1 (the guard test), e576771c (its lint).

## Measured while building

- **Docker** (29.6) mounts a volume subpath as a single file (`volume-subpath`). That is how `failover.sh` mounts
  the config at `/etc/nginx/nginx.conf`, as the manifest does, from inside the toolbox container, where a host path
  would mean nothing to the daemon.
- **A client that half-closes at once** (`nc < /dev/null`, or `sleep 0.3 | nc`) gets nothing back through the
  stream proxy. nginx closes the connection when the client does, before the upstream's answer, or before the
  retry once the 2 s connect timeout has run. The stand-in API servers therefore speak HTTP, and the client is
  `wget`, which waits for the answer as an API client does. Measured both ways.
- **The proxy fails over as L11 intends** (several runs):
  - the first connection after the stop waits out the 2 s connect timeout, then is retried on a live server
    (2.3–2.5 s);
  - the server is then out for `fail_timeout`, and the next nine take under 0.4 s each;
  - all ten take 2.7–5.1 s.
- **yamllint** refuses the unindented block list `yaml.safe_dump` writes. The rendered Ansible vars now put lists
  inline (`default_flow_style=None`). It is their first list.
- **`ansible.builtin.template`'s lookup and the template module render the same bytes:** the annotation equals the
  file's sha256 (checked in verify).

## Results

**Molecule, from scratch, arm64:**
- converge changed 3, idempotence changed 0;
- every check passes;
- 10 breaches, each caught by its named check;
- 4 bad upstream lists, each refused by the address guard;
- failover passes.

**Other checks:**
- `ansible-lint --profile production`: 0.
- Tool tests: 145 passed, 9 skipped. cdk tests: 131 passed.
- render `--check`, `check_literals` and `check_workflow_pins` are clean.

## Mutation rows

Every row ran in a fresh copy of `HEAD` or with HEAD's `failover.sh`. The controls passed before and after.

**Role rows (Molecule):**

| Row | Mutation | Result |
|---|---|---|
| P1 | listen on every interface | KILLED: the configuration is exactly L11's |
| P2 | `proxy_connect_timeout 60s` | KILLED: same |
| P3 | a fixed annotation | KILLED: the manifest names the configuration's checksum |
| P4 | no `priorityClassName` | KILLED: one static pod… node-critical |
| P5 | `runAsNonRoot: false` | KILLED: it runs as uid 101… |
| P6 | the loopback clause removed | KILLED: the refusal test ("the role accepted ['127.0.0.1', …]") |
| P7 | the count clause removed | **equivalent:** the IPv4 clause also requires exactly `nodes_count` matches, so the short list is still refused |
| P8 | the manifest 0644 | KILLED: the manifest is root's alone |
| P9 | `.*\|` prefixed to the regex | **equivalent on these inputs:** it still needs three `.octet` groups |
| P9b | the regex `.*` | KILLED: the refusal test ("the role accepted […, 'api.example']") |

**Failover rows** (`failover.sh` with a mutated config, judged by verify's assertions):

| Row | Mutation | Result |
|---|---|---|
| F0 | none (control, twice) | passes: max 2.27/2.30 s, all ten 4.2/3.2 s |
| F1 | `proxy_connect_timeout 60s` | KILLED (R50): one connection 5.4 s, all ten 22.3 s |
| F2 | `proxy_next_upstream off` | KILLED (R50): a connection unanswered |
| F3 | the third upstream missing | KILLED: before the stop, not every API server is used |
| F4 | `max_fails=0` on the stopped server | KILLED (R50) **by 225 ms only** (10.2 s). Not a reliable guard; the exact config check is |
