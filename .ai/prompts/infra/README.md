# AI prompt workflows — `infra`

One task folder per implementation task in [`spec/infra/tasks.md`](../../../spec/infra/tasks.md). Each folder holds the 14-phase prompt set and a README.

**Spec package:** [`spec/infra/`](../../../spec/infra/) — `package.md` · `requirements.md` · `design.md` · `tasks.md` · `agents.md`

**Tasks (32):**

| Task | Title | Section |
|---|---|---|
| [S01](S01/) | Gateway capability proof | Spikes (before any task that installs into a cluster) |
| [S02](S02/) | Data-layer capability proof | Spikes (before any task that installs into a cluster) |
| [T01](T01/) | Re-measure and record | Foundation |
| [T02](T02/) | Layout, config and CI gates | Foundation |
| [T03](T03/) | Service production readiness | Foundation |
| [T04](T04/) | Images | Foundation |
| [T05](T05/) | CDK app and guards | AWS (CDK, Python) |
| [T06](T06/) | Network stack | AWS (CDK, Python) |
| [T07](T07/) | Security stack | AWS (CDK, Python) |
| [T08](T08/) | Data stack | AWS (CDK, Python) |
| [T09](T09/) | Cluster stack | AWS (CDK, Python) |
| [T10](T10/) | Ops stack | AWS (CDK, Python) |
| [T11](T11/) | Rehearsal deploy (live) | AWS (CDK, Python) |
| [T12](T12/) | Baseline role | Hosts and Kubernetes (Ansible) |
| [T13](T13/) | API proxy role | Hosts and Kubernetes (Ansible) |
| [T14](T14/) | kubeadm bootstrap (live, rehearsal) | Hosts and Kubernetes (Ansible) |
| [T15](T15/) | etcd snapshots | Hosts and Kubernetes (Ansible) |
| [T16](T16/) | Lifecycle playbooks | Hosts and Kubernetes (Ansible) |
| [T17](T17/) | Base layer | Cluster platform (Flux) |
| [T18](T18/) | Cloudflare tool | Cluster platform (Flux) |
| [T19](T19/) | Edge | Cluster platform (Flux) |
| [T20](T20/) | Postgres | Cluster platform (Flux) |
| [T21](T21/) | Kafka | Cluster platform (Flux) |
| [T22](T22/) | Workloads | Cluster platform (Flux) |
| [T23](T23/) | Observability | Cluster platform (Flux) |
| [T24](T24/) | End-to-end on rehearsal (live) | Prove it |
| [T25](T25/) | Drills R40–R43 (live, rehearsal) | Prove it |
| [T26](T26/) | Drills R44–R47 (live, rehearsal) | Prove it |
| [T27](T27/) | Capacity measurement (live), a go/no-go gate for T28 | Prove it |
| [T28](T28/) | Production build (live) | Production |
| [T29](T29/) | Cut-over (live) | Production |
| [T30](T30/) | Retire the demo | Production |

To execute a task, open its folder and run `00-…` through `13-…` in order with the model named in each file's header. See [`../../WORKFLOW.md`](../../WORKFLOW.md).
