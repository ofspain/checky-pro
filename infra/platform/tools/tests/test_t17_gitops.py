"""T17: every ${name} the base layer substitutes exists, and every namespace it creates is locked down (R18, R19).

Flux leaves an unknown ${name} empty, so a misspelt variable would deploy a blank value without an error.
"""
from __future__ import annotations

import glob
import os
import re
import sys
import unittest

import yaml

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import render  # noqa: E402

GITOPS = os.path.join(render.PLATFORM, "gitops", "infrastructure")
OUTPUTS = {"platform_key_arn", "aws_account_id", "backups_bucket"}  # inventory.platform_outputs (D07); typed: test_t17_outputs.py


def documents():
    for f in sorted(glob.glob(os.path.join(GITOPS, "**", "*.yaml"), recursive=True)):
        for d in yaml.safe_load_all(open(f, encoding="utf-8")):
            if d:
                yield f, d


class SubstitutionTest(unittest.TestCase):
    def test_every_variable_is_a_value_or_an_output(self):
        used = set()
        for f in glob.glob(os.path.join(GITOPS, "**", "*.yaml"), recursive=True):
            used |= set(re.findall(r"\$\{([^}]*)\}", open(f, encoding="utf-8").read()))
        self.assertGreater(len(used), 20)  # the scan found the tree's variables
        for env in render.envs():
            values = yaml.safe_load(render.render(env)[f"gitops/clusters/{env}/generated/platform-values.yaml"])
            with self.subTest(env):
                self.assertEqual(sorted(used - set(values["data"]) - OUTPUTS), [])


class NamespaceTest(unittest.TestCase):
    def test_each_namespace_is_restricted_and_denies_by_default(self):
        namespaces = {d["metadata"]["name"]: d for _, d in documents() if d["kind"] == "Namespace"}
        denies = {d["metadata"]["namespace"]: d["spec"] for _, d in documents()
                  if d["kind"] == "NetworkPolicy" and d["metadata"]["name"] == "default-deny"}
        self.assertEqual(sorted(namespaces), sorted(["cert-manager", "pod-identity", "external-secrets", "auth",
                                                     "crypto", "payment", "notification", "postgres",
                                                     "cnpg-system",  # T20
                                                     "strimzi-system", "kafka"]))  # T21
        for name, ns in namespaces.items():
            with self.subTest(name):
                labels = ns["metadata"]["labels"]
                for mode in ("enforce", "audit", "warn"):
                    self.assertEqual(labels[f"pod-security.kubernetes.io/{mode}"], "restricted")
                self.assertEqual(denies[name], {"podSelector": {}, "policyTypes": ["Ingress", "Egress"]})

    def test_every_identity_namespace_is_created(self):
        created = {d["metadata"]["name"] for _, d in documents() if d["kind"] == "Namespace"}
        for env in render.envs():
            with self.subTest(env):
                self.assertLessEqual({w["namespace"] for w in render.load(env)["identities"].values()}, created)


class InstanceMetadataTest(unittest.TestCase):
    """R17 (Kimi T17-TR01): the cluster-wide deny is present, selects every pod, denies only that address, and
    leaves default-deny off. tools/kind-base-layer.sh shows it working."""

    def test_the_deny_policy(self):
        policies = [d for _, d in documents() if d["kind"] == "CiliumClusterwideNetworkPolicy"]
        self.assertEqual(len(policies), 1)
        self.assertEqual(policies[0]["spec"], {
            "endpointSelector": {}, "enableDefaultDeny": {"egress": False, "ingress": False},
            "egressDeny": [{"toCIDR": ["169.254.169.254/32"]}]})
