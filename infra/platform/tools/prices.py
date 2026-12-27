#!/usr/bin/env python3
"""Measure the unit rates behind spec/infra/design.md §4d from AWS's public bulk price-list files.

No AWS account or credentials are needed: the offer files are public. Each file is streamed row by row (the EC2
file is ~280 MB), so memory stays flat. Every rate below must match exactly one row, or the run fails: a filter
that matches nothing or several rows is a wrong filter, not a price.

    python3 prices.py --cache DIR --out rates.json            # the pinned offer versions (reproducible)
    python3 prices.py --cache DIR --out rates.json --latest   # resolve today's versions instead

Downloads go to --cache (use a scratch directory, never the repository). Every request is retried up to
ATTEMPTS times with exponential backoff (2 s, 4 s, ...): a transient error should not abort a 280 MB download.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.request

BASE = "https://pricing.us-east-1.amazonaws.com"
REGION = "eu-west-1"

# Offer versions read on 2026-12-26 (T01). --latest replaces them; the record names the versions it used.
PINNED = {
    "AmazonEC2": "20261224172308",
    "AmazonVPC": "20261214171413",
    "AWSDataTransfer": "20261216201215",
    "AmazonS3": "20261214230727",
    "awskms": "20261210175552",
    "AmazonECR": "20261210175457",
    "AmazonSES": "20261218182116",
    "AmazonCloudWatch": "20261217171758",
    "AWSSystemsManager": "20261210175440",
    "AWSComputeSavingsPlan": "20261224183403",
}

ATTEMPTS = 4
OD = {"TermType": "OnDemand", "StartingRange": "0"}

# id -> (offer, column filters). Savings Plans use a different file layout (DiscountedRate, no TermType).
RATES: dict[str, tuple[str, dict[str, str]]] = {
    "ec2.m7g_large.hour": ("AmazonEC2", {**OD, "usageType": "EU-BoxUsage:m7g.large", "operation": "RunInstances",
                                         "Tenancy": "Shared", "CapacityStatus": "Used", "Pre Installed S/W": "NA"}),
    "ebs.gp3.gb_month": ("AmazonEC2", {**OD, "usageType": "EU-EBS:VolumeUsage.gp3"}),
    "ebs.gp3.iops_month": ("AmazonEC2", {**OD, "usageType": "EU-EBS:VolumeP-IOPS.gp3"}),
    "ebs.gp3.throughput_gibps_month": ("AmazonEC2", {**OD, "usageType": "EU-EBS:VolumeP-Throughput.gp3"}),
    "vpc.public_ipv4.in_use_hour": ("AmazonVPC", {**OD, "usageType": "EU-PublicIPv4:InUseAddress"}),
    "dt.regional.gb": ("AWSDataTransfer", {**OD, "usageType": "EU-DataTransfer-Regional-Bytes"}),
    "dt.xaz_out.gb": ("AWSDataTransfer", {**OD, "usageType": "EU-DataTransfer-xAZ-Out-Bytes"}),
    "dt.xaz_in.gb": ("AWSDataTransfer", {**OD, "usageType": "EU-DataTransfer-xAZ-In-Bytes"}),
    "s3.standard.gb_month": ("AmazonS3", {**OD, "usageType": "EU-TimedStorage-ByteHrs"}),
    "s3.gir.gb_month": ("AmazonS3", {**OD, "usageType": "EU-TimedStorage-GIR-ByteHrs"}),
    "s3.standard.put_request": ("AmazonS3", {**OD, "usageType": "EU-Requests-Tier1"}),
    "s3.standard.get_request": ("AmazonS3", {**OD, "usageType": "EU-Requests-Tier2"}),
    "s3.gir.put_request": ("AmazonS3", {**OD, "usageType": "EU-Requests-GIR-Tier1"}),
    "s3.gir.get_request": ("AmazonS3", {**OD, "usageType": "EU-Requests-GIR-Tier2"}),
    "s3.gir.retrieval_gb": ("AmazonS3", {**OD, "usageType": "EU-Retrieval-GIR"}),
    "kms.key_month": ("awskms", {**OD, "usageType": "eu-west-1-KMS-Keys"}),
    "kms.request": ("awskms", {**OD, "usageType": "eu-west-1-KMS-Requests"}),
    "kms.asymmetric_request": ("awskms", {**OD, "usageType": "eu-west-1-KMS-Requests-Asymmetric"}),
    "ecr.storage.gb_month": ("AmazonECR", {**OD, "usageType": "EU-TimedStorage-ByteHrs"}),
    "ses.recipient_from_ec2": ("AmazonSES", {**OD, "usageType": "EU-Recipients-EC2"}),
    "cloudwatch.alarm_month": ("AmazonCloudWatch", {**OD, "usageType": "EU-CW:AlarmMonitorUsage"}),
    # VPC flow logs to CloudWatch Logs are vended logs (Standard class, first tier) (T6 D03).
    "cloudwatch.vended_log.gb": ("AmazonCloudWatch", {**OD, "usageType": "EU-VendedLog-Bytes"}),
    "cloudwatch.log_storage.gb_month": ("AmazonCloudWatch", {**OD, "usageType": "EU-TimedStorage-ByteHrs"}),
    "ssm.advanced_param_api": ("AWSSystemsManager", {**OD, "usageType": "EU-PS-Param-Processed-Tier1"}),
    "sp.compute_1yr_no_upfront.m7g_large.hour": ("AWSComputeSavingsPlan", {
        "DiscountedUsageType": "EU-BoxUsage:m7g.large", "DiscountedOperation": "RunInstances",
        "UsageType": "ComputeSP:1yrNoUpfront"}),
}


def offer_path(offer: str, version: str) -> str:
    family = "savingsPlan" if offer == "AWSComputeSavingsPlan" else "offers"
    return f"/{family}/v1.0/aws/{offer}/{version}/{REGION}/index.csv"


def with_retries(fn, what: str, attempts: int = ATTEMPTS, sleep=time.sleep):
    for n in range(1, attempts + 1):
        try:
            return fn()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if n == attempts:
                raise SystemExit(f"{what}: failed after {attempts} attempts: {e}")
            sleep(2 ** n)


def latest_version(offer: str, opener=urllib.request.urlopen) -> str:
    family = "savingsPlan" if offer == "AWSComputeSavingsPlan" else "offers"

    def get():
        with opener(f"{BASE}/{family}/v1.0/aws/{offer}/current/region_index.json", timeout=60) as r:
            return json.load(r)
    regions = with_retries(get, f"{offer} region index")["regions"]
    if isinstance(regions, dict):
        url = regions[REGION]["currentVersionUrl"]
    else:
        url = next(x["versionUrl"] for x in regions if x["regionCode"] == REGION)
    return url.split("/")[-3]


def fetch(offer: str, version: str, cache: str) -> str:
    dest = os.path.join(cache, f"{offer}-{version}.csv")
    if not os.path.exists(dest):
        part = dest + ".part"

        def get():
            with urllib.request.urlopen(BASE + offer_path(offer, version), timeout=600) as r, open(part, "wb") as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
        with_retries(get, f"{offer} {version}")
        os.replace(part, dest)
    return dest


def read_rows(path: str):
    """Yield (preamble, row) for a bulk CSV: five 'key,value' lines, then a header, then rows."""
    with open(path, newline="", encoding="utf-8") as fh:
        preamble = {}
        for _ in range(5):
            k, _, v = fh.readline().strip().partition(",")
            preamble[k.strip('"')] = v.strip('"')
        for row in csv.DictReader(fh):
            yield preamble, row


def measure(path: str, filters: dict[str, dict[str, str]]) -> dict[str, dict]:
    """Return one rate per id; raise if any id matches zero or several rows."""
    hits: dict[str, list[dict]] = {k: [] for k in filters}
    preamble: dict = {}
    for preamble, row in read_rows(path):
        for rid, flt in filters.items():
            if all(row.get(c) == v for c, v in flt.items()):
                hits[rid].append(row)
    out = {}
    for rid, rows in hits.items():
        if len(rows) != 1:
            raise SystemExit(f"{rid}: {len(rows)} rows match {filters[rid]} in {os.path.basename(path)}")
        row = rows[0]
        sp = "DiscountedRate" in row
        out[rid] = {
            "rate_usd": float(row["DiscountedRate" if sp else "PricePerUnit"]),
            "unit": row["Unit"],
            "sku": row["SKU"],
            "rate_code": row["RateCode"],
            "effective": row["EffectiveDate"],
            "description": row["Description" if sp else "PriceDescription"],
            "offer": preamble.get("OfferCode") or "AWSComputeSavingsPlan",
            "version": preamble.get("Version"),
        }
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cache", required=True, help="download directory (outside the repository)")
    ap.add_argument("--out", required=True, help="where to write the rate card (JSON)")
    ap.add_argument("--latest", action="store_true", help="use today's offer versions instead of the pinned ones")
    a = ap.parse_args(argv)
    os.makedirs(a.cache, exist_ok=True)
    versions = {o: (latest_version(o) if a.latest else v) for o, v in PINNED.items()}
    rates: dict[str, dict] = {}
    for offer, version in versions.items():
        filters = {rid: f for rid, (o, f) in RATES.items() if o == offer}
        path = fetch(offer, version, a.cache)
        for rid, r in measure(path, filters).items():
            r["url"] = BASE + offer_path(offer, version)
            rates[rid] = r
    card = {"region": REGION, "versions": versions, "rates": dict(sorted(rates.items()))}
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(card, f, indent=2, sort_keys=False)
        f.write("\n")
    print(f"{len(rates)} rates from {len(versions)} offer files -> {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
