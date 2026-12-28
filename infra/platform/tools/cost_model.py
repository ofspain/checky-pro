#!/usr/bin/env python3
"""Monthly cost and storage-growth model for spec/infra (R38, R51).

Rates come from the rate card written by prices.py (measured). Platform quantities (node count, volume sizes,
retention) come from infra/platform/config/<env>.yaml, so nothing is typed twice (R35); the inputs file holds only
usage, where every quantity carries a basis: "measured" (with where), "spec" (a value the spec fixes and config
does not hold), or "estimate" (with why). A key given by both is an error. The printed table labels each line by
its weakest input.

    python3 cost_model.py --rates rates.json --inputs inputs.json [--config config/prod.yaml] [--months 12] [--json]

Exits 2 if the first month's on-demand total exceeds the ceiling (T01 AC2/D15): the answer then goes to the owner;
nobody shrinks a quantity to make the table fit.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

HOURS = 730  # AWS's monthly hour convention, used by the spec's table


DEFAULT_CONFIG = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "config", "prod.yaml")


def from_config(cfg: dict) -> dict[str, float]:
    """Platform quantities derived from the environment's config file."""
    pg, kafka, etcd = cfg["data"]["postgres"], cfg["data"]["kafka"], cfg["data"]["etcd_snapshots"]
    return {
        "nodes": cfg["nodes"]["count"],
        "gp3_gb": cfg["nodes"]["count"] * cfg["nodes"]["root_volume_gb"] + pg["instances"] * pg["volume_gb"]
        + kafka["nodes"] * kafka["volume_gb"] + cfg["observability"]["volume_gb"],
        "postgres_standbys": pg["instances"] - 1,
        "base_backups_retained": pg["base_backup_retention_days"],
        "backup_retention_days": pg["base_backup_retention_days"],
        "etcd_snapshots_retained": etcd["retention_days"] * 24 * 60 // etcd["interval_minutes"],
        "flow_log_retention_days": cfg["network"]["flow_log_retention_days"],
        "key_rotation_days": cfg["security"]["key_rotation_days"],
        "glacier_ir_after_days": cfg["data"]["locked_glacier_ir_after_days"],  # T8 D12
        "ecr_images_kept": cfg["ecr"]["images_kept"],
    }


def rotations(i: dict, month: int) -> int:
    """Rotations each rotated key has had by `month` (30-day months, as the Glacier transition). KMS bills the
    first and second rotation as one more key-month each, and no later one (KMS pricing, T7 D09)."""
    return min(2, int(month * 30 // q(i, "key_rotation_days")))


def merge(inputs: dict, cfg: dict) -> dict:
    derived = from_config(cfg)
    both = sorted(set(derived) & set(inputs["quantities"]))
    if both:
        raise SystemExit(f"typed twice (in the inputs file and derived from config): {', '.join(both)}")
    merged = json.loads(json.dumps(inputs))
    for k, v in derived.items():
        merged["quantities"][k] = {"value": v, "basis": "config", "why": "infra/platform/config"}
    return merged


def q(inputs: dict, key: str) -> float:
    return float(inputs["quantities"][key]["value"])


def basis(inputs: dict, *keys: str) -> str:
    kinds = {inputs["quantities"][k]["basis"] for k in keys}
    for weakest in ("estimate", "measured", "spec"):
        if weakest in kinds:
            return weakest
    return "config"


def cross_az_gb(i: dict) -> float:
    """GB a month crossing an AZ boundary. Three nodes, one per AZ: a peer is in another AZ 2/3 of the time."""
    other = 2 / 3
    scrapes = 30 * 24 * 3600 / q(i, "scrape_interval_s")
    service_scrape_gb = q(i, "service_scrape_bytes_per_round") * scrapes / 1e9
    metrics = service_scrape_gb * (1 + q(i, "platform_scrape_factor")) * other
    kafka = q(i, "kafka_produced_gb") * ((q(i, "kafka_replication_factor") - 1)
                                         + q(i, "kafka_consumer_groups") * other)
    postgres = q(i, "postgres_wal_gb") * q(i, "postgres_standbys")
    logs = q(i, "log_gb") * other
    services = q(i, "service_call_gb") * other
    return metrics + kafka + postgres + logs + services


def month_lines(r: dict, i: dict, month: int) -> list[tuple[str, float, str, str]]:
    """(item, USD, how, basis) for month `month` (0 = launch)."""
    rate = lambda k: r[k]["rate_usd"]  # noqa: E731
    nodes = q(i, "nodes")
    gp3 = q(i, "gp3_gb")
    xaz = cross_az_gb(i)
    # Regional transfer bills each side of a crossing; the xAZ rows are listed separately (see the record).
    xaz_rate = 2 * max(rate("dt.regional.gb"), rate("dt.xaz_out.gb") + rate("dt.xaz_in.gb"))

    receipts_gb = q(i, "locked_gb_per_month") * (month + 1)
    hot_months = q(i, "glacier_ir_after_days") / 30
    locked_hot = q(i, "locked_gb_per_month") * min(month + 1, hot_months)
    locked_cold = max(0.0, receipts_gb - locked_hot)
    db_gb = q(i, "postgres_db_gb") + q(i, "postgres_db_growth_gb_per_month") * month
    backups = db_gb * q(i, "base_backups_retained") + q(i, "postgres_wal_gb") * q(i, "wal_gzip_ratio") \
        * q(i, "backup_retention_days") / 30
    etcd = q(i, "etcd_snapshot_gb") * q(i, "etcd_snapshots_retained")
    standard_gb = locked_hot + backups + etcd
    puts = q(i, "s3_puts")
    transitions = q(i, "locked_objects_per_month") if month * 30 >= q(i, "glacier_ir_after_days") else 0

    ecr_gb = q(i, "image_gb_per_release") * q(i, "ecr_images_kept")
    return [
        ("EC2 m7g.large", nodes * HOURS * rate("ec2.m7g_large.hour"),
         f"{nodes:g} × {HOURS} h × {rate('ec2.m7g_large.hour')}", basis(i, "nodes")),
        ("EBS gp3 storage", gp3 * rate("ebs.gp3.gb_month"), f"{gp3:g} GB × {rate('ebs.gp3.gb_month')}",
         basis(i, "gp3_gb")),
        ("EBS gp3 IOPS/throughput above baseline",
         q(i, "gp3_extra_iops") * rate("ebs.gp3.iops_month")
         + q(i, "gp3_extra_mibps") / 1024 * rate("ebs.gp3.throughput_gibps_month"),
         f"{q(i, 'gp3_extra_iops'):g} IOPS, {q(i, 'gp3_extra_mibps'):g} MiB/s", basis(i, "gp3_extra_iops")),
        ("Public IPv4", nodes * HOURS * rate("vpc.public_ipv4.in_use_hour"),
         f"{nodes:g} × {HOURS} h × {rate('vpc.public_ipv4.in_use_hour')}", basis(i, "nodes")),
        ("Data between AZs", xaz * xaz_rate, f"{xaz:.0f} GB × {xaz_rate:g}",
         basis(i, "service_scrape_bytes_per_round", "platform_scrape_factor", "kafka_produced_gb",
               "postgres_wal_gb")),
        ("S3 Standard (backups, etcd, locked < 90 d)", standard_gb * rate("s3.standard.gb_month"),
         f"{standard_gb:.1f} GB × {rate('s3.standard.gb_month')}",
         basis(i, "postgres_db_gb", "locked_gb_per_month", "etcd_snapshot_gb")),
        ("S3 Glacier IR (locked ≥ 90 d)", locked_cold * rate("s3.gir.gb_month"),
         f"{locked_cold:.1f} GB × {rate('s3.gir.gb_month')}", basis(i, "locked_gb_per_month")),
        ("S3 requests and transitions",
         puts * rate("s3.standard.put_request") + transitions * rate("s3.gir.put_request"),
         f"{puts:,.0f} PUT + {transitions:,.0f} transitions", basis(i, "s3_puts")),
        ("S3 reads (GET, Glacier IR retrieval)",
         q(i, "s3_gets") * rate("s3.standard.get_request")
         + (q(i, "gir_retrieval_gb") * rate("s3.gir.retrieval_gb") + q(i, "gir_gets") * rate("s3.gir.get_request")
            if locked_cold > 0 else 0.0),
         f"{q(i, 's3_gets'):,.0f} GET; Glacier IR {q(i, 'gir_retrieval_gb'):g} GB once objects are there",
         basis(i, "s3_gets", "gir_retrieval_gb")),
        ("KMS keys", (q(i, "kms_keys") + q(i, "kms_rotated_keys") * rotations(i, month)) * rate("kms.key_month"),
         f"{q(i, 'kms_keys'):g} × {rate('kms.key_month')}"
         + (f" + {q(i, 'kms_rotated_keys') * rotations(i, month):g} rotated" if rotations(i, month) else ""),
         basis(i, "kms_keys")),
        ("KMS requests", q(i, "kms_requests") * rate("kms.request")
         + q(i, "kms_sign_requests") * rate("kms.asymmetric_request"),
         f"{q(i, 'kms_requests'):,.0f} symmetric + {q(i, 'kms_sign_requests'):,.0f} Sign", basis(i, "kms_requests")),
        ("ECR storage", ecr_gb * rate("ecr.storage.gb_month"), f"{ecr_gb:.1f} GB × {rate('ecr.storage.gb_month')}",
         basis(i, "image_gb_per_release", "ecr_images_kept")),
        ("SES email", q(i, "emails") * rate("ses.recipient_from_ec2"),
         f"{q(i, 'emails'):,.0f} × {rate('ses.recipient_from_ec2')}", basis(i, "emails")),
        ("CloudWatch Logs (REJECT flow logs)",
         q(i, "flow_log_gb_per_month") * (rate("cloudwatch.vended_log.gb")
                                          + q(i, "flow_log_retention_days") / 30 * rate("cloudwatch.log_storage.gb_month")),
         f"{q(i, 'flow_log_gb_per_month'):g} GB × {rate('cloudwatch.vended_log.gb')} ingested, kept "
         f"{q(i, 'flow_log_retention_days'):g} d × {rate('cloudwatch.log_storage.gb_month')}/GB-month",
         basis(i, "flow_log_gb_per_month")),
        ("CloudWatch alarms", q(i, "cloudwatch_alarms") * rate("cloudwatch.alarm_month"),
         f"{q(i, 'cloudwatch_alarms'):g} × {rate('cloudwatch.alarm_month')}", basis(i, "cloudwatch_alarms")),
        ("SSM Parameter Store", q(i, "ssm_advanced_api_calls") * rate("ssm.advanced_param_api"),
         "standard parameters only", basis(i, "ssm_advanced_api_calls")),
        ("Cloudflare", 0.0, "free plan (owner)", "spec"),
    ]


def model(rates: dict, inputs: dict, months: int, cfg: dict | None = None) -> dict:
    if cfg is not None:
        inputs = merge(inputs, cfg)
    r = rates["rates"]
    launch = month_lines(r, inputs, 0)
    total = sum(x[1] for x in launch)
    sp_saving = q(inputs, "nodes") * HOURS * (r["ec2.m7g_large.hour"]["rate_usd"]
                                              - r["sp.compute_1yr_no_upfront.m7g_large.hour"]["rate_usd"])
    forecast = [round(sum(x[1] for x in month_lines(r, inputs, m)), 2) for m in range(months)]
    return {"lines": launch, "total": total, "with_savings_plan": total - sp_saving,
            "ceiling": float(inputs["ceiling_usd"]), "forecast": forecast,
            "cross_az_gb": cross_az_gb(inputs)}


def render(m: dict) -> str:
    out = ["| Item | Quantity × rate | Quantity basis | USD/month |", "|---|---|---|---|"]
    for item, usd, how, b in m["lines"]:
        out.append(f"| {item} | {how} | {b} | {usd:.2f} |")
    out.append(f"| **Total (on demand)** | | | **{m['total']:.2f}** |")
    out.append(f"| With a 1-year no-upfront Compute Savings Plan | | measured rate | **{m['with_savings_plan']:.2f}** |")
    out.append("")
    out.append(f"Ceiling USD {m['ceiling']:.0f}; headroom on demand USD {m['ceiling'] - m['total']:.2f}.")
    out.append("Forecast, month 0 onward: " + ", ".join(f"{v:.2f}" for v in m["forecast"]))
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rates", required=True)
    ap.add_argument("--inputs", required=True)
    ap.add_argument("--config", default=DEFAULT_CONFIG, help="the environment's config file (platform quantities)")
    ap.add_argument("--months", type=int, default=12)
    ap.add_argument("--json", action="store_true", help="machine-readable output (lines, totals, forecast)")
    a = ap.parse_args(argv)
    import yaml  # only needed here; the model itself takes dicts
    with open(a.rates, encoding="utf-8") as f:
        rates = json.load(f)
    with open(a.inputs, encoding="utf-8") as f:
        inputs = json.load(f)
    with open(a.config, encoding="utf-8") as f:
        cfg = yaml.safe_load(f)
    m = model(rates, inputs, a.months, cfg)
    if a.json:
        out = {**m, "lines": [{"item": x[0], "usd": round(x[1], 4), "how": x[2], "basis": x[3]} for x in m["lines"]]}
        print(json.dumps(out, indent=2))
    else:
        print(render(m))
    if m["total"] > m["ceiling"]:
        print(f"\nBLOCKER: on-demand total {m['total']:.2f} exceeds the ceiling {m['ceiling']:.0f}.",
              file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
