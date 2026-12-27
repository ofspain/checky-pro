# infra · T03 · Phase 9 — Review Resolution

Frozen on the defaults (owner practice, 2026-12-27). Every finding was checked against the source first.
Code in cad8b44c.

| ID | Verdict | Reason / change |
|---|---|---|
| R01 notification's guard only in the pod | **Accepted, documented** | a validator in notification would be new service code beyond L19 ("anything else … a follow-up"). The profile now says T22 MUST use non-optional `secretKeyRef`s, and why |
| R02 auth test skips the real bean | **Accepted (verified: `JwksConfig.jwkSource` calls `load`)** | `ApplicationContextRunner` with `JwksConfig` and the prod profile's value: it fails without keys and starts with a generated key |
| R03 crypto and payment ignore connection details | **Rejected** | no regression, since they read the raw property before T03 too, and the frozen D12 kept it. None of their tests uses a Kafka `@ServiceConnection`; aligning them is a follow-up if one is added |
| R04 blank secret; `${` in a real value | **Accepted** | a set-but-blank `sasl.jaas.config` or `ssl.truststore.certificates` is refused at startup (test). `${` cannot occur: Strimzi's SCRAM passwords are alphanumeric and a PEM is base64; stated in the Javadoc |
| R05 arm64 runtime on amd64 CI | **Accepted, documented** | test header: an arm64 runner (`ubuntu-24.04-arm`) or QEMU; T04 chooses |
| R06 pnpm not verified | **Accepted** | the tarball is checked against the sha512 that `pnpm-lock.yaml` records; the test derives the hex from the lockfile. The real tarball matched before the edit |
| R07 runtime tests off by default | **Accepted** | flag documented in the test header and `frontend/README.md` |
| R08 lint gates the image | **Accepted, documented** | Dockerfile comment: same gate as CI, and `ci.yml` reports it first |
| R09 relaxed binding untested | **Rejected (factual)** | the profile names its own variables. A typo there leaves the placeholder unresolved, and the existing assertion (`"test-jaas-config"` bound) fails |
| R10 readiness UP with the database down | **Rejected** | needs a full context with a database. The include list is asserted, and Boot's state-only group is documented behaviour; the live check is T22/T27 |
| R11 no label | **Accepted** | OCI `title` and `description` labels (asserted on the built image) |
| R12 validator not exercised | **Rejected (covered)** | `LinkPropertiesStartupValidationTest` exists |
| R13 duplicate probes line | **Accepted, kept with a reason** | commented: the prod file alone states every probe setting T22 relies on |

**Self-review:** SR2 → R04 (done); the other SR items are unchanged.

**Proof:**
- 3 new mutation rows, all killed, with clean controls: blank check, `require-configured=false`, and the pnpm
  hash changed by one digit.
- Java: auth 16, crypto 11, payment 11, notification 5.
- Image: 15 tests.
