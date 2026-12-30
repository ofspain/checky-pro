# infra · T15 · Phase 7 — Self-Review

| # | Concern | Disposition |
|---|---|---|
| SR1 | **R5:** nothing tests that `guard.yml` refuses members whose addresses are not the nodes' | open: a refusal case in the rehearsal (a wrong address list) |
| SR2 | **Nothing runs on a real node:** `ctr run`, `crictl ps`, `kubectl get --raw /readyz`, the static-pod moves, kubelet stopping and starting the pods | [L], task 14/26 (README) |
| SR3 | **The rehearsal stands in for kubelet and for the node** (Docker containers, a shared network namespace for `hostNetwork`) and for S3 (moto) | the commands, images, flags and settings are the real ones; the README lists what is not |
| SR4 | **The swap is run in the rehearsal by the AWS CLI image's `sh`;** on a node it is the host's | the same `args.yml` command line |
| SR5 | **A restore reached through `ctr` needs the image in containerd's `k8s.io` namespace by its digest name** | the playbook pulls it by digest first. [L] |
| SR6 | **The CronJob is written but not applied by T15** | the task 14 hand-off, in the README |
| SR7 | **The listing takes up to 1000 keys** (`s3_object_info`); 8 days hourly is 192 | recorded |
| SR8 | **The job runs as root** (the client key is 0600 root) **on the host network** in `kube-system` | the narrowest that works; only `kube-system` admits it (PSA) |
| SR9 | **Task 14 must give kubeadm `versions.etcd_image`**, or the job's and the restore's tools differ from the running etcd | README, task 14 |
| SR10 | **The mutation run was stopped after R6** (no closing control) | owner's call, 2026-12-30 |
