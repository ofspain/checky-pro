#!/usr/bin/env python3
"""Write each Postgres role's password to SSM once (spec/infra T20 D04).

    AWS_PROFILE=<profile> python3 infra/platform/tools/postgres-passwords.py <env>

The roles are the ones the Cluster manifest manages (gitops/infrastructure/postgres/cluster.yaml). Each password is
a random SecureString under the environment's platform key (L13), at <ssm_parameter_path>postgres/<role>. A
parameter that already exists is left alone, so a rerun or a cluster rebuild keeps every password. ESO reads them
(passwords.yaml); no value is printed or written anywhere else.
"""
from __future__ import annotations

import argparse
import os
import secrets
import sys

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python -I does not add the script's directory
import render  # noqa: E402

CLUSTER = os.path.join(render.PLATFORM, "gitops", "infrastructure", "postgres", "cluster.yaml")


def roles() -> list[str]:
    with open(CLUSTER, encoding="utf-8") as f:
        cluster = yaml.safe_load(f)
    return [r["name"] for r in cluster["spec"]["managed"]["roles"]]


def parameters(env: str) -> tuple[str, str, list[str]]:
    """(region, key alias, parameter names) for env, from config: nothing typed here."""
    cfg = render.load(env)
    base = f"{cfg['tags']['project']}-{cfg['environment']['name']}"
    path = f"/{cfg['tags']['project']}/{cfg['environment']['name']}/postgres/"
    return cfg["aws"]["region"], f"alias/{base}-platform", [path + r for r in roles()]


def write(ssm, key: str, names: list[str]) -> tuple[list[str], list[str]]:
    created, kept = [], []
    for name in names:
        try:
            ssm.put_parameter(Name=name, Type="SecureString", KeyId=key, Value=secrets.token_urlsafe(32),
                              Overwrite=False, Tier="Standard")
            created.append(name)
        except ssm.exceptions.ParameterAlreadyExists:
            kept.append(name)
    return created, kept


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("env")
    args = ap.parse_args(argv)
    import boto3  # here, so the tests import this file without AWS
    region, key, names = parameters(args.env)
    created, kept = write(boto3.client("ssm", region_name=region), key, names)
    for n in created:
        print(f"postgres-passwords: created {n}")
    for n in kept:
        print(f"postgres-passwords: kept {n} (exists)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
