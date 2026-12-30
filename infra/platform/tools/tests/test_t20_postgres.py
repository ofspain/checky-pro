"""T20: the databases, roles and passwords agree with each other (D03, D04), and pg_hba refuses first (S2)."""
from __future__ import annotations

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_t17_gitops import documents  # noqa: E402

SERVICES = ["auth", "crypto", "payment", "notification"]  # task 20: the four databases, typed


def of(kind):
    return [d for _, d in documents() if d["kind"] == kind]


class PostgresTest(unittest.TestCase):
    def test_four_databases_each_owned_by_its_owner_role(self):
        self.assertEqual(sorted((d["spec"]["name"], d["spec"]["owner"]) for d in of("Database")),
                         sorted((s, f"{s}_owner") for s in SERVICES))

    def test_each_role_has_its_password_where_cnpg_and_its_service_read_it(self):
        (cluster,) = of("Cluster")
        roles = {r["name"]: r["passwordSecret"]["name"] for r in cluster["spec"]["managed"]["roles"]}
        self.assertEqual(sorted(roles), sorted(f"{s}_{k}" for s in SERVICES for k in ("owner", "app")))
        secrets = {(e["metadata"]["namespace"], e["spec"]["target"]["name"]): e for e in of("ExternalSecret")
                   if e["spec"]["target"]["name"].startswith("pg-")}  # T21 adds Kafka's
        for role, secret in roles.items():
            for ns in ("postgres", role.split("_")[0]):
                with self.subTest(role=role, namespace=ns):
                    e = secrets[(ns, secret)]
                    self.assertEqual(e["spec"]["target"]["template"]["data"]["username"], role)
                    self.assertEqual(e["spec"]["data"][0]["remoteRef"]["key"], f"${{ssm_parameter_path}}postgres/{role}")
        self.assertEqual(len(secrets), 16)

    def test_pg_hba_refuses_plain_connections_first_and_other_databases_last(self):
        (cluster,) = of("Cluster")
        hba = cluster["spec"]["postgresql"]["pg_hba"]
        self.assertEqual(hba[0], "hostnossl all all all reject")
        self.assertEqual(hba[1:5], [f"hostssl {s} {s}_owner,{s}_app all scram-sha-256" for s in SERVICES])
        self.assertEqual(hba[5].split()[:2] + hba[5].split()[3:], ["hostssl", "all", "all", "reject"])
        self.assertEqual(sorted(hba[5].split()[2].split(",")),
                         sorted(f"{s}_{k}" for s in SERVICES for k in ("owner", "app")))
