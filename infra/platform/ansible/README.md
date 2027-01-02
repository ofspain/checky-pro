# Ansible

The hosts (spec/infra L4): OS baseline, containerd, kubeadm, etcd snapshots, the API proxy, node lifecycle.
- Reached over SSM, never SSH.
- Roles live under `roles/`, each with its own Molecule scenario (`roles/<role>/molecule/default/`). CI runs
  every scenario it finds, and a second converge must report no change.
- `playbooks/ping.yml` and `molecule/default/` are T02's stubs; they stay as a reachability check and a wiring check.
- Variables come from `generated/<env>/group_vars/all.yml`, rendered from config (`tools/render.py`).

## Running it (after task 11's deploy)

```sh
cdk deploy --all -c env=rehearsal --outputs-file cdk/outputs.rehearsal.json   # from infra/platform; git-ignored
python3 tools/inventory.py rehearsal cdk/outputs.rehearsal.json                # writes ansible/generated/rehearsal/hosts.yml
cd ansible && ansible-playbook -i generated/rehearsal playbooks/bootstrap.yml
```

There is no default inventory: every run names its environment.

`tools/inventory.py` refuses to write an inventory unless the deployed stacks agree with config:
- the node count;
- each node's zone, in `availability_zones` order;
- each node's fixed address (T9 D05);
- the transfer bucket's name.

Hosts are reached with `amazon.aws.aws_ssm`, which needs the Session Manager plugin on the machine running the
playbook (the live runner, task 14).

## Developing it

**The toolbox:** `bin/toolbox <command>` runs a command in `toolbox/Dockerfile`, which has CI's Python (3.13) and
`requirements.txt`. Run it from inside this directory:

```sh
bin/toolbox ansible-lint --profile production
(cd roles/baseline && ../../bin/toolbox molecule test)
```

**Pins:** `requirements.txt` pins ansible-core and the `ansible` community package. The package bundles
`amazon.aws`, `community.aws`, `ansible.posix`, `community.general` and `community.docker`, at versions tested
together. Galaxy was unavailable (503) when T12 was written, and one pip pin is simpler anyway.

**The Molecule platform** (`molecule/Dockerfile.j2`):
- Ubuntu 24.04 by digest, booting systemd, privileged, with the host's cgroup namespace.
- Locally that is arm64, the nodes' architecture. CI is amd64. The containerd role picks its download by
  architecture.

**Each `verify.yml`:**
1. Runs `tasks/checks.yml`: every check must pass.
2. Breaks one property at a time. The check named for it must be the one that fails.
3. Restores the property and runs every check again.

Expected values come from the rendered config or are typed in the check, never read from the role.

## T12: `baseline` and `containerd`

`playbooks/bootstrap.yml` runs `baseline`, then `containerd`. Task 14 adds kubeadm.

| Role | What it does | Where its values come from |
|---|---|---|
| baseline | `unattended-upgrades`: daily, with `Automatic-Reboot "false"`, and the Kubernetes stack (kubeadm, kubelet, kubectl, cri-tools, kubernetes-cni, containerd, runc) blacklisted | role `vars/` |
| baseline | chrony, with exactly one source: the Amazon Time Sync Service, with AWS's options (`systemd-timesyncd` is removed) | `hosts.time_server` |
| baseline | `node_chrony_system_time_offset_seconds` and `node_chrony_synchronized`, written by a timer to `/var/lib/node_exporter/textfile/chrony.prom` for task 23's R34 alert | `hosts.time_metrics_interval_s` |
| baseline | `net.ipv4.ip_forward = 1` and the `overlay` module, persisted and in effect now | role `vars/` (measured requirements) |
| baseline | every swap entry in fstab commented out, and active swap turned off | — |
| baseline | journald `SystemMaxUse` | `hosts.journald_max_use_mb` |
| containerd | runc and the containerd release tarball, each checked against its sha256 for the machine's architecture | `versions.runc`, `versions.containerd` |
| containerd | upstream's unit, and a minimal `config.toml` (`version = 4`): `SystemdCgroup = true` and the sandbox pinned by digest | `versions.pause_image` |

**Measured on 2026-12-28 (T12 phase 4):**
- Kubernetes' runtime page and kubeadm v1.37.4's preflight ask only for `ip_forward`. No `br_netfilter` or
  `bridge-nf-call-*` is needed.
- kubeadm v1.37.4 expects pause 3.10.2, and containerd v2.4.4 supports Kubernetes 1.37.
- With the minimal config, `containerd config dump` still shows `runtime_type = 'io.containerd.runc.v2'`, and the
  CRI plugin loads.
- `chronyc -c tracking`'s fields: 1 is the reference id, 5 the system time offset, 14 the leap status.

**Bumping containerd:** update `versions.containerd` (version and both checksums), then re-read the new tag's
`containerd.service` and `script/setup/runc-version`, and the RELEASES.md support table.

**Not shown by Molecule (task 11/14 [L]):**
- Loading `overlay` with `modprobe`. The container shares the Docker VM's kernel, where it is already present.
- `swapoff` of real swap. A container sees the Docker VM's swap, so Molecule sets `baseline_swap_off_now: false`;
  only the fstab half is tested.
- chrony synchronising. 169.254.169.123 is unreachable off EC2, and Molecule runs chronyd with `-x` so it never
  steers the Docker VM's clock. On a node, `node_chrony_synchronized` must read 1 and the offset must be under
  100 ms (R34).
- `amazon.aws.aws_ssm` reaching a node with the generated inventory and the transfer bucket.
- Whether a pod sandbox needs the CNI `loopback` plugin beside Cilium's (D02).
- Cilium's `rp_filter` needs on Ubuntu 24.04's systemd (D04).
- The first CI run of both scenarios on the amd64 runner.

## T13: `api_proxy` (L11)

`bootstrap.yml` runs it after containerd, so its manifest exists before task 14's `kubeadm init`.

**What it writes:**
- `/etc/kubernetes/api-proxy/nginx.conf` (0644):
  - one `server <node address>:6443 max_fails=1 fail_timeout=10s` per node (`nodes_private_addresses`, rendered
    from `render.node_addresses()`);
  - `listen 127.0.0.1:7443`, `proxy_connect_timeout 2s`, `proxy_timeout 1h`;
  - `error_log stderr warn`, and no access log.
- `/etc/kubernetes/manifests/api-proxy.yaml` (0600), a static pod in `kube-system`:
  - the image by digest (`versions.api_proxy_image`), `command: nginx -g 'daemon off;'`;
  - `hostNetwork`, `system-node-critical`;
  - uid/gid 101, `runAsNonRoot`, a read-only root, every capability dropped, no privilege escalation,
    `RuntimeDefault` seccomp;
  - the config as a read-only `hostPath` file, and `/tmp` as a 16 Mi memory `emptyDir`;
  - a `tcpSocket` liveness probe on `127.0.0.1:7443`, and no readiness probe;
  - resources from `api_proxy.*`.
  - The annotation `themistra.io/config-sha256` is the config's checksum. kubelet watches manifests, not the files
    they mount, so a config change reaches the pod through it.

**Measured (T13 phase 4):**
- kube-apiserver ends a watch within 30–60 minutes, so `proxy_timeout 1h` cuts none.
- `system-node-critical` always exists.
- The image runs its stream module as uid 101 with nothing writable but `/tmp`, in 4.6 MiB.

**The failover test** (`molecule/default/files/failover.sh`, run in verify on the Molecule host's Docker):
- It puts three stand-in API servers at rehearsal's node addresses on a `10.21.0.0/16` network, runs the role's
  config unchanged as the pod would, and checks that connections reach all three.
- Then it stops one and opens ten new connections. All ten must be answered by a live server, none may take 4 s
  or more, and the ten must take under 10 s in all (R50).
- Measured: the first connection waits out the 2 s connect timeout and is retried on a live server (about 2.3 s);
  the rest take under 0.4 s each; all ten take 3–5 s.
- The stand-ins speak HTTP and the client is `wget`. A client that half-closes at once (`nc < /dev/null`) gets
  nothing back, because nginx closes before relaying the answer. An API client does not do that.

**[L], task 14/25:**
- kubelet starts the pod. The mirror pod shows in `kube-system`, and its liveness probe passes.
- The first node's cold start, with two absent upstreams.
- R50 against real API servers: stop one, time new connections from each node.
- `emptyDir` and `hostPath` `type: File` in a static pod, at the pinned kubelet.

## T15: `etcd_snapshot` and `restore-etcd.yml` (R10)

**The snapshot** (`roles/etcd_snapshot`):
- `bootstrap.yml` writes `/etc/kubernetes/etcd-snapshot/cronjob.yaml` (root, 0644) on every node.
- **Task 14 applies it** (`kubectl apply -f`) after `kubeadm init`.
- **The CronJob:** `kube-system/etcd-snapshot`, label `app.kubernetes.io/name: etcd-snapshot`.
  - It runs every `data.etcd_snapshots.interval_minutes` (render derives `0 * * * *`), in UTC, one run at a time.
  - It runs on a control-plane node's host network: IMDSv2's hop limit 1 admits nothing else, and etcd listens on
    `127.0.0.1:2379`.
  - It uses the node role, which may write only this bucket. No API token is mounted.
- **Its three steps:**
  1. `etcdctl snapshot save` with kubeadm's `healthcheck-client` certificate;
  2. `etcdutl snapshot status`, so a corrupt file never reaches S3;
  3. `aws s3 cp` to `s3://<bucket>/etcd-snapshot-<YYYYMMDDTHHMMSSZ>.db`.
- **The bucket** comes from the data stack's `EtcdSnapshotsBucketName`, through `tools/inventory.py`.
  - The bucket expires snapshots after `retention_days` (7): S3 deletes at the next midnight UTC, so each is kept
    7 to 8 days.
  - The job deletes nothing.
- **Images:** etcd's from `versions.etcd_image`, the one kubeadm 1.37.4 runs (3.7.0; **task 14 must give kubeadm
  this image**), and `versions.aws_cli_image`. Both are pinned by digest.

**The restore** (`playbooks/restore-etcd.yml`), from the operator's machine:
```
AWS_PROFILE=<profile> ansible-playbook -i generated/<env> playbooks/restore-etcd.yml [-e snapshot_key=etcd-snapshot-<UTC>.db]
```
1. **Download:** the newest snapshot, or the one named, is downloaded and checksummed. Each node gets a copy,
   which is checked against that checksum.
2. **Check the members:** each member's name and peer URL are read from its own kubeadm etcd manifest. They must be
   the nodes in config.
3. **Stop:** the API server, the controllers and etcd, by moving their manifests to
   `/etc/kubernetes/manifests-stopped/`.
4. **Restore:** each member is restored from the same file as a new cluster, with
   `--bump-revision 1000000000 --mark-compacted`. `etcdutl` comes from the pinned etcd image, through `ctr`.
5. **Swap:** the old data is kept at `/var/lib/etcd.pre-restore-<UTC>`. **Remove it by hand** once the cluster is
   right.
6. **Start:** etcd first (three healthy members), then the rest, until `/readyz` is `ok`.

Every command the restore runs is in `playbooks/restore-etcd/args.yml`.

**If a restore stops part way** (Kimi T15-IR03): the playbook runs once, and refuses to start while
`/var/lib/etcd-restore/data` or `/etc/kubernetes/manifests-stopped/` exists on any node. Put each node right by hand
first:
- if `/var/lib/etcd.pre-restore-<UTC>` exists and `/var/lib/etcd` does not, move it back;
- remove `/var/lib/etcd-restore/data`;
- move every manifest in `manifests-stopped/` back to `manifests/`, then remove the directory.

Then run it again.

**Not done, by choice (Kimi T15 phase 8):**
- The snapshot travels operator → node over SSM (IR05). Snapshots are tens of MB, and the nodes have no S3
  client.
- No free-space pre-check (IR09).
- No S3-side checksum (IR10): `etcdutl snapshot restore` checks the snapshot's own integrity hash unless given
  `--skip-hash-check` (its help, 3.7.0).
- The job runs as root (IR07): kubeadm's client key is root's, 0600.

**The offline rehearsal** (the scenario's verify, on the Molecule host's Docker):
- **Setup:** a three-member etcd 3.7.0 cluster with TLS, each member started with kubeadm's flags and given a
  kubeadm-shaped manifest. Its certificates come from a throwaway CA (`files/pki.py`). Beside it, an S3 stand-in
  (moto 5.2.7, test only).
- **Snapshots:** the rendered CronJob's own containers (`files/run_pod.py` reads the manifest) take two snapshots,
  with a write before each. Then comes a third write.
- **Restore:**
  - the restore playbook's own `fetch.yml` chooses and downloads the newer snapshot;
  - its `member.yml` and `guard.yml` read the manifests;
  - its `args.yml` commands restore, swap and check the cluster.
- **Checks:** three healthy members; the second write back and the third lost; the revision past 10⁹; the old
  data kept.

**[L], task 14/26:**
- the CronJob applied, its first hourly object, and the job's memory under its 256 Mi limit;
- the expiry acting;
- `ctr`, `crictl` and `kubectl` steps on real nodes;
- the whole `restore-etcd.yml` on rehearsal, timed (R45);
- task 17's IMDS policy, which this job does not need: it is on the host network, admitted only in `kube-system`;
- task 23's alert on the newest object's age, and on failed jobs;
- the first CI run of the rehearsal, where the controller is the runner, not a container;
- the `snap` emptyDir's `sizeLimit`, which the rehearsal's Docker volume does not enforce (IR06; kubelet does).

## T14: `kubeadm` and `cluster.yml` (kubeadm, Cilium, Flux)

```
AWS_PROFILE=<profile> ansible-playbook -i generated/<env> playbooks/bootstrap.yml
AWS_PROFILE=<profile> ansible-playbook -i generated/<env> playbooks/cluster.yml
```

**The role** (`roles/kubeadm`, on every node):
- **Binaries:** kubeadm, kubelet and kubectl from `dl.k8s.io`, crictl and Helm from their releases. Each is
  checked against a sha256 in config, per architecture.
- **Units:** kubelet's unit and kubeadm's drop-in are upstream's (kubernetes/release v0.24.1).
- **The API server's three files:**
  - **Secret encryption:** `secretbox`, then `identity` (0600).
  - **The audit policy (R23):** Metadata for every Secret request and every write; nothing for leases, Events,
    the kubelets' status updates or other reads.
  - **Pod Security:** enforce `baseline` by default, warn and audit `restricted`; `kube-system` is exempt.
- **`/etc/kubernetes/kubeadm.yaml`:** the proxy endpoint `127.0.0.1:7443`, every node in the certificate, the
  issuer from the inventory, no taint, no kube-proxy, `provider-id`, etcd metrics on `:2381`, and kubelet serving
  certificates. The role checks it with `kubeadm config validate`.

**The playbook** (`playbooks/cluster.yml`):
1. **The key:** read from SSM at `/<project>/<env>/kubernetes/secrets-encryption-key`. The first run generates it
   and stores it as a SecureString under the platform key, never overwritten. It is never printed.
2. **Init:** `kubeadm init --upload-certs` on node-0, guarded by `admin.conf`. T13's proxy manifest is already in
   `manifests/`, so one preflight check is skipped by name.
3. **Cilium:** `helm install`, the first time only, with the values read from
   `gitops/infrastructure/cni/cilium.yaml`. Flux's `infra-cni` layer owns the release from then on.
4. **Join:** the other nodes one at a time, guarded by `kubelet.conf`. Each gets a fresh 30-minute token and
   certificate key; the join file is removed afterwards.
5. **node-0 then does the rest:**
   - approves the kubelets' serving CSRs, for this inventory's nodes only;
   - applies T15's CronJob;
   - uploads the issuer's two documents to the oidc-discovery bucket when they differ;
   - installs Flux from its pinned `install.yaml` (the four controllers the layers use);
   - applies `platform-outputs` and the sync objects. Flux follows `github.repository` / `github.branch` over
     HTTPS, with no credential.

**Tested:**
- Molecule `kubeadm`: the pinned versions, kubelet enabled, the file modes, kubeadm's config as config gives it,
  `kubeadm config validate`, and a second converge with no change.
- `tools/kind-control-plane.sh` (CI job `control-plane`): the role's three files mounted into kind's API server.
  - A new Secret is stored in etcd as `k8s:enc:secretbox:v1:key1`, with its value absent from etcd's bytes.
  - The audit log has a Secret create and get and a ConfigMap create, each at Metadata with no body; no lease or
    Event appears.
  - A privileged pod is refused in a namespace with no labels.
  - Idle, the audit log grew 0 bytes in 60 s while the API server took 1.2 lease writes a second (laptop, one
    node).

**[L], task 14 on rehearsal:**
- init and join on real nodes, through the proxy;
- Cilium's WireGuard between nodes, and its adoption by the HelmRelease;
- AWS STS accepting a projected token against the uploaded documents;
- Flux reconciling from GitHub;
- the audit log's volume on three nodes.
