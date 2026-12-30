#!/usr/bin/env python3
"""Write each platform password to SSM once (spec/infra T20 D04, T21 D06).

    AWS_PROFILE=<profile> python3 infra/platform/tools/platform-passwords.py <env>

- Postgres: one per role the Cluster manages (gitops/infrastructure/postgres/cluster.yaml), at
  <ssm_parameter_path>postgres/<role>.
- Kafka: one per SCRAM user (gitops/infrastructure/kafka/users.yaml), at <ssm_parameter_path>kafka/<user>.
- auth (T22 D08): its JWT signing key (RSA 2048, PKCS#8 PEM, as SigningKeyMaterial reads it) and kid, and the
  OAuth client secret of each service client it registers, at <ssm_parameter_path>auth/....
- Grafana (T23 D11): its admin password, at <ssm_parameter_path>grafana/admin.

Each is a random SecureString under the environment's platform key (L13). A parameter that already exists is left
alone, so a rerun or a cluster rebuild keeps every password. ESO reads them (postgres/passwords.yaml,
kafka/credentials.yaml); no value is printed or written anywhere else.
"""
from __future__ import annotations

import argparse
import os
import secrets
import sys

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python -I does not add the script's directory
import render  # noqa: E402

GITOPS = os.path.join(render.PLATFORM, "gitops", "infrastructure")
CLUSTER = os.path.join(GITOPS, "postgres", "cluster.yaml")
USERS = os.path.join(GITOPS, "kafka", "users.yaml")
# T22 D08: auth's signing key and the clients auth registers (CRYPTO_/PAYMENT_/NOTIFICATION_SERVICE_CLIENT_SECRET).
AUTH = ["jwt-kid", "jwt-private-key", "client/crypto", "client/payment", "client/notification"]


def roles() -> list[str]:
    with open(CLUSTER, encoding="utf-8") as f:
        cluster = yaml.safe_load(f)
    return [r["name"] for r in cluster["spec"]["managed"]["roles"]]


def kafka_users() -> list[str]:
    with open(USERS, encoding="utf-8") as f:
        return [d["metadata"]["name"] for d in yaml.safe_load_all(f) if d and d["kind"] == "KafkaUser"]


def parameters(env: str) -> tuple[str, str, list[str]]:
    """(region, key alias, parameter names) for env, from config: nothing typed here."""
    cfg = render.load(env)
    base = f"{cfg['tags']['project']}-{cfg['environment']['name']}"
    path = f"/{cfg['tags']['project']}/{cfg['environment']['name']}/"
    names = ([f"{path}postgres/{r}" for r in roles()] + [f"{path}kafka/{u}" for u in kafka_users()]
             + [f"{path}auth/{n}" for n in AUTH] + [f"{path}grafana/admin"])  # T23 D11
    return cfg["aws"]["region"], f"alias/{base}-platform", names


def value(name: str) -> str:
    """A new value for one parameter: an RSA private key, a key id, or a random password."""
    if name.endswith("/auth/jwt-private-key"):
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        k = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        return k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                               serialization.NoEncryption()).decode()
    if name.endswith("/auth/jwt-kid"):
        return "k-" + secrets.token_hex(8)
    return secrets.token_urlsafe(32)


def write(ssm, key: str, names: list[str]) -> tuple[list[str], list[str]]:
    created, kept = [], []
    for name in names:
        try:
            ssm.put_parameter(Name=name, Type="SecureString", KeyId=key, Value=value(name),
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
        print(f"platform-passwords: created {n}")
    for n in kept:
        print(f"platform-passwords: kept {n} (exists)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
