# infra · T13 · Phase 7 — Self-Review

| # | Concern | Disposition |
|---|---|---|
| SR1 | **Nothing here runs under kubelet.** Static-pod admission, `emptyDir` and `hostPath type: File`, the probe, the mirror pod | task 14 [L] (README) |
| SR2 | **The failover test is a stand-in.** HTTP backends, not API servers; a docker bridge, not a VPC | R50 [L] against real API servers (task 14/25). The proxy and its config are the real ones |
| SR3 | **F4's kill margin is 225 ms** | recorded; the exact config check is what guards `max_fails` |
| SR4 | **The test network is `10.21.0.0/16`, rehearsal's VPC range,** on the Molecule host's Docker. It could collide with a local network in that range | it is created and removed per run, with cleanup on exit. A collision fails the test loudly |
| SR5 | **The CI nginx job now installs the Python tooling** (about a minute) to read the image from config | the price of one pin (D08) |
| SR6 | **First-node cold start:** kubeadm's own health checks may go through the proxy before the other nodes exist | the proxy starts with dead upstreams (fixed addresses). Task 14 [L] |
| SR7 | **The verify play is delegated to localhost and needs the docker CLI and GNU date** | the toolbox and the CI runner have both; the script says so |
| SR8 | **P7 is equivalent; P9 was weak, and P9b replaces it** | recorded |
