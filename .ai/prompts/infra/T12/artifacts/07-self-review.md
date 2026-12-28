# infra · T12 · Phase 7 — Self-Review

| # | Concern | Disposition |
|---|---|---|
| SR1 | **B8 survives offline.** The offset field cannot be told apart without a synchronised source | [L] on a node: `node_chrony_system_time_offset_seconds` equals `chronyc tracking`'s System time, and is under 100 ms (R34) |
| SR2 | **Module loading and swapoff** are not exercised in a container (D01) | [L] (task 11/14); kubeadm's preflight also checks swap |
| SR3 | **OS packages (chrony, unattended-upgrades) are not version-pinned** | D05 decision: the AMI pins the OS, and security updates must apply |
| SR4 | **The containerd unit is copied from v2.4.4.** A version bump must re-read it | README "Bumping containerd" |
| SR5 | **The sandbox is pinned by tag and digest.** kubeadm compares only the name, so it may warn | [L] task 14 |
| SR6 | **The CI runner is amd64.** The first CI run of both scenarios is the amd64 proof | [L]: the first push's workflow |
| SR7 | **chronyd runs with `-x` in Molecule** (prepare), so the role's start of chronyd is tested, but its clock control is not | intended: it protects the Docker VM's clock. [L] on a node |
| SR8 | **The check_literals change is outside T12's file list.** It closes a hole T12's own files fell into | two tests, the old pattern fails the new case, the real tree is clean |
| SR9 | **No ExecStartPre=modprobe failure path:** upstream's unit ignores a failed modprobe (`-`). The baseline loads `overlay` first | `bootstrap.yml` orders baseline before containerd |
