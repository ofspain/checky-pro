#!/usr/bin/env python3
"""Monthly cost and storage-growth model for spec/infra (R38, R51).

Rates come from the rate card written by prices.py (measured). Quantities come from an inputs file, where every
quantity carries a basis: "measured" (with where), "spec" (a value the spec fixes), or "estimate" (with why).
A total is only as good as its weakest quantity, so the printed table labels each line by its inputs.

    python3 cost_model.py --rates rates.json --inputs inputs.json [--months 12]

Exits 2 if the first month's on-demand total exceeds the ceiling (T01 AC2/D15): the answer then goes to the owner;
nobody shrinks a quantity to make the table fit.
"""
from __future__ import annotations

import argparse
import json
import sys

HOURS = 730  # AWS's monthly hour convention, used by the spec's table


def q(inputs: dict, key: str) -> float:
    return float(inputs["quantities"][key]["value"])


def basis(inputs: dict, *keys: str) -> str:
    kinds = {inputs["quantities"][k]["basis"] for k in keys}
    return "estimate" if "estimate" in kinds else ("measured" if "measured" in kinds else "spec")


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
        ("KMS keys", q(i, "kms_keys") * rate("kms.key_month"), f"{q(i, 'kms_keys'):g} × {rate('kms.key_month')}",
         basis(i, "kms_keys")),
        ("KMS requests", q(i, "kms_requests") * rate("kms.request")
         + q(i, "kms_sign_requests") * rate("kms.asymmetric_request"),
         f"{q(i, 'kms_requests'):,.0f} symmetric + {q(i, 'kms_sign_requests'):,.0f} Sign", basis(i, "kms_requests")),
        ("ECR storage", ecr_gb * rate("ecr.storage.gb_month"), f"{ecr_gb:.1f} GB × {rate('ecr.storage.gb_month')}",
         basis(i, "image_gb_per_release", "ecr_images_kept")),
        ("SES email", q(i, "emails") * rate("ses.recipient_from_ec2"),
         f"{q(i, 'emails'):,.0f} × {rate('ses.recipient_from_ec2')}", basis(i, "emails")),
        ("CloudWatch alarms", q(i, "cloudwatch_alarms") * rate("cloudwatch.alarm_month"),
         f"{q(i, 'cloudwatch_alarms'):g} × {rate('cloudwatch.alarm_month')}", basis(i, "cloudwatch_alarms")),
        ("SSM Parameter Store", q(i, "ssm_advanced_api_calls") * rate("ssm.advanced_param_api"),
         "standard parameters only", basis(i, "ssm_advanced_api_calls")),
        ("Cloudflare", 0.0, "free plan (owner)", "spec"),
    ]


def model(rates: dict, inputs: dict, months: int) -> dict:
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
    ap.add_argument("--months", type=int, default=12)
    a = ap.parse_args(argv)
    with open(a.rates, encoding="utf-8") as f:
        rates = json.load(f)
    with open(a.inputs, encoding="utf-8") as f:
        inputs = json.load(f)
    m = model(rates, inputs, a.months)
    print(render(m))
    if m["total"] > m["ceiling"]:
        print(f"\nBLOCKER: on-demand total {m['total']:.2f} exceeds the ceiling {m['ceiling']:.0f}.",
              file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
