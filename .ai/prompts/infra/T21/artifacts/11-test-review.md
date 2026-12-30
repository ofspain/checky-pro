# infra · T21 · Phase 11 — Test Review

**Self-produced.** The owner ended the Kimi gates on 2026-12-30. An adversarial pass over the tests, against the
source, looking for checks that can pass for the wrong reason.

| ID | Gap | Verdict |
|---|---|---|
| TR01 | **The no-SCRAM refusal can pass for the wrong reason.** `kafka-topics --list` with `/tmp/nosasl.properties` "not listing `chain.tx.seen`" is also true if that file is broken (say, a wrong truststore path), and then nothing was refused. The control uses a different file | **Accept.** The no-SCRAM output must also show the client got past TLS and failed at authentication: a disconnect, not an SSL error. Assert there is no `SSLHandshakeException`, plus a disconnect or timeout line, and print the output |
| TR02 | **`peak` silently falls back** to `memory.current` when `memory.peak` is missing, yet prints "peak". The figure in the drill record could be a point sample | **Accept.** Print which file was read. Run 3's lines show it; if run 2 read `memory.current`, the drill record says so |
| TR03 | **`produced()` reads only the first `Map.of(`.** A switch to `Map.ofEntries` (more than 10 entries) yields an empty set for that service | **Reject.** It fails loudly: TopicsTest compares the declared topics with the manifests by equality, so a service's topics vanishing from the expectation leaves extra manifests and fails. The crypto probe guards the parser itself |
| TR04 | **`consumed()` crashes on a listener using a constant or `topicPattern`** (`re.search(...)` is None) | **Reject.** An `AttributeError` is a loud failure that points at the new listener, which is the right outcome |
| TR05 | The R5 check reads back as notification with `--from-beginning`. That is ignored if `notification-service` already has committed offsets on the topic | **Reject.** The cluster is fresh, and that group first reads `payments.invoice.created` in this check (the earlier flow is payment on `chain.tx.seen`) |
| TR06 | No test reads `network.yaml` | **Reject.** Behaviour is measured: the service flows pass through the allows; `default` is refused; the operator reconciles (IR09) |
| TR07 | The `default` refusal uses agnhost, which also fails if DNS fails in `default` | **Reject.** `default` has no policy, so DNS works there. The T17 IMDS checks use the same pod pattern with a control |

TR01 and TR02 are applied after run 3 (never edit a running script), and measured in run 4.
