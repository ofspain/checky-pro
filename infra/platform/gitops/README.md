# GitOps (Flux)

Everything inside the cluster after bootstrap (spec/infra L4, L14). `clusters/<env>/` is each environment's Flux
entry (T17). `infrastructure/` holds the platform layers: Cilium, EBS CSI, cert-manager, ESO, pod identity, the
gateway, cloudflared, CNPG, Strimzi and observability (T17–T23). `apps/` holds the services and the two static
sites (T22). Values come from the generated `platform-values` ConfigMap through `postBuild.substituteFrom`.
Versions are never typed here (`tools/check_literals.py`).
