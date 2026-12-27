# infra · T03 · Phase 10 — Test Manifest

[L] items: R32 and R33 are live, in T22/T27. T03's service-side settings are proven statically here.

| Test | Verifies |
|---|---|
| `KafkaProducerConfigTest.producerFactoryHasAcksAllAndIdempotenceEnabled` × 3 | AC1: pinned settings |
| `…scramOverTlsGivenAsSpringKafkaPropertiesReachesTheOutboxProducer` × 3 | AC1, R20, L19 (S2 AC6) |
| `…neitherOverrideRouteLoosensAcksIdempotenceOrSerializers` × 3 | AC1, D08 |
| `…exactlyOneStringStringKafkaTemplateBeanExists` × 3 | existing AC (crypto/payment AC5) |
| auth `…bootstrapServersComeFromTheConnectionDetailsNotTheProperty` | AC1, D02 |
| `ProdProfileTest.prodIsTheOnlyActiveProfileWhenThePodSetsIt` × 4 | AC2 setup (measured: `setActiveProfiles` left `local` active) |
| `…prodDrainsGracefullyWithinTheTimeT22Expects` × 4 | AC2, AC7, R32 |
| `…prodHasSeparateStateOnlyLivenessAndReadinessGroups` × 4 | AC2, R30, OQ-T03-2 |
| `…prodKafkaClientsUseScramOverTlsWithTheSecretsFromTheEnvironment` × 4 | AC6, R20 |
| `…aMissingKafkaSecretFailsStartupByItsName` × 3, `…aKafkaSecretSetButBlankFailsStartup` × 3 | AC6, R04 |
| `…theLocalProfileIsUnchanged` × 4 | AC5 |
| auth `…prodRequiresConfiguredSigningKeysEvenIfTheVariableSaysOtherwise`, `…prodWithoutSigningKeysRefusesToStart`, `…theJwkSourceBeanRefusesToStartUnderProdWithoutKeys`, `…StartsUnderProdWithAConfiguredKey` | AC3, R33 |
| `DockerfileTest`: pins, unpinned found, commented FROM, unprivileged + default site, pnpm hash from lockfile, no ARG/ENV | AC4, D04, D10, R06 |
| `NginxSyntaxTest` (both sites, pinned image) | AC4, D09 |
| `ImageRuntimeTest`: arm64, UID 101, SPA + deep links, `/app` → `/app/`, assets immutable / missing 404, frontend nothing else, landing page + receipts + logo, landing nothing else | AC4, AC8, §4c |
| Full suites | AC5: auth 837, crypto 854; payment 646/647 and notification 466/474, the 9 needing the stopped shared broker (06) |

**Each guard removed once:** 9 Java rows (J1–J9), 4 image rows (I1–I4) and 3 phase-9 rows (K1–K3), 16 in all, every
one killed, with clean controls. J4's first form did not compile; it was replaced by a compiling mutant, which was
killed.
