# Platform layers

T17 builds `base/`, `identity/`, `secrets/`, `secret-store/` and `storage/`, ordered by `layers/layers.yaml`. The
layer table, where the values come from, and what task 14 must do are in `../README.md` ("The base layer").
Later tasks add theirs here: gateway, cloudflared, CNPG, Strimzi, observability (T19–T23).

**Variables:**
- every `${name}` is a key of `platform-values` (render.py) or `platform-outputs` (inventory.py);
- `tools/tests/test_t17_gitops.py` refuses any other: Flux would substitute an empty string;
- every layer reads both ConfigMaps, so **no layer reconciles until task 14 has applied `platform-outputs`**
  (Kimi T17-IR09).

**Every namespace created in this tree** must be Pod Security `restricted` and carry `default-deny`. The same test
scans every file here, so a later task's namespace is held to it too (Kimi T17-IR04).

**The local test** (Docker, kind, helm, kubectl; about 15 minutes): from `infra/platform`, run
`PYTHON=<a python with PyYAML> tools/kind-base-layer.sh`.
