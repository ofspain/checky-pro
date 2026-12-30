# T21 D10: Kafka memory under load (kind, 2026-12-30)

**Where:**
- `tools/kind-base-layer.sh` with `KIND_STAGES=kafka`, run 2;
- a laptop: Docker 7.8 GiB, 8 CPUs, kind (1 control plane, 3 workers);
- Strimzi 1.4.0, Kafka 4.3.2, the deliverable's sizing (1280 MiB limit, `-Xms`/`-Xmx` 640m).

**Load:**
- `kafka-producer-perf-test` as `payment`, 1 KiB records, `acks=all`, to `payments.invoice.created` (3
  partitions, RF 3);
- `kafka-consumer-perf-test` as `notification-service` reading meanwhile;
- just before: an `acks=all` stream of 3000 records with one node deleted (none lost).

**The target was 2000/s for 300 s; the laptop saturated:**

```
547380 records sent, 917.148659 records/sec (0.90 MB/sec), 19412.89 ms avg latency,
121438.00 ms max latency, 13622 ms 50th, 48783 ms 95th, 97432 ms 99th
```

**Peaks** (cgroup v2 `memory.peak`, since each container started):

| Container | Peak MiB | Limit MiB |
|---|---|---|
| kafka `themistra-dual-0` (deleted and restarted before the load) | 776 | 1280 |
| kafka `themistra-dual-1` | 864 | 1280 |
| kafka `themistra-dual-2` | 814 | 1280 |
| entity operator, topic-operator | 156 | 256 → 384 |
| entity operator, user-operator | 219 | 256 → 384 |
| cluster operator | 265 | 384 |

No container was OOM-killed.

**Sizing set (D10: peak + 25 %, rounded up to 128 MiB, heap at most half):**
- **Brokers:** 864 + 25 % = 1080 → 1152. That would put the measured 640 MiB heap above half, so the smallest size
  that keeps it is **1280** (unchanged; 48 % headroom over the peak). Smaller brokers need a smaller heap, measured
  first.
- **Entity operator:** 219 + 25 % = 274 → **384** each (it was 256: 86 % used).
- **Cluster operator:** 265 + 25 % = 331 → **384** (unchanged).

**Caveat:** a saturated laptop, not r7g.large on gp3. The peaks are under saturation (p99 97 s), which bounds the
heap's working set more than a steady 2000/s would. T27 measures on AWS.
