"""T21: the topics and ACLs are what the services' code produces and consumes (D05); credentials reach each
service's namespace (D06); the cluster keeps RF 3 / ISR 2 behind TLS + SCRAM only (AC2, AC3).

The expected sets are read from the Java sources (EventTopics, @KafkaListener, application.properties), never
from the manifests under test.
"""
from __future__ import annotations

import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_t17_gitops import documents  # noqa: E402

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
SERVICES = ["auth", "crypto", "payment", "notification"]  # task 21: one Kafka user per service, typed


def main_sources(svc):
    root = os.path.join(REPO, "services", svc, "src", "main")
    for d, _, files in os.walk(root):
        for f in files:
            if f.endswith((".java", ".properties")):
                with open(os.path.join(d, f), encoding="utf-8") as fh:
                    yield f, fh.read()


def strip_comments(java):
    return re.sub(r"//[^\n]*", "", re.sub(r"/\*.*?\*/", "", java, flags=re.S))


def produced(svc):
    """The topic values in the service's EventTopics map."""
    for f, text in main_sources(svc):
        if f == "EventTopics.java":
            body = strip_comments(text)
            block = body[body.index("Map.of("):]
            block = block[:block.index(");")]
            return set(re.findall(r'"[^"]+"\s*,\s*"([^"]+)"', block))
    return set()


def consumed(svc):
    """(topics, groups) from the service's @KafkaListener annotations, with ${...} groups resolved."""
    topics, groups, props = set(), set(), {}
    for f, text in main_sources(svc):
        if f == "application.properties":
            props.update(re.findall(r"^([\w.-]+)=(.*)$", text, flags=re.M))
    for f, text in main_sources(svc):
        if f.endswith(".java"):
            for args in re.findall(r"@KafkaListener\(([^)]*)\)", strip_comments(text)):
                topics.update(re.findall(r'"([^"]+)"', re.search(r"topics\s*=\s*(\{[^}]*\}|\"[^\"]*\")",
                                                                    args).group(1)))
                g = re.search(r'groupId\s*=\s*"([^"]+)"', args).group(1)
                m = re.fullmatch(r"\$\{([^}:]+)\}", g)
                groups.add(props[m.group(1)] if m else g)
    return topics, groups


def of(kind):
    return [d for _, d in documents() if d["kind"] == kind]


def acls(user, kind, op):
    return {a["resource"]["name"] for a in user["spec"]["authorization"]["acls"]
            if a["resource"]["type"] == kind and op in a["operations"]}


class TopicsTest(unittest.TestCase):
    def test_the_code_declares_topics_and_consumers(self):
        # Probe: an empty derivation would make every comparison below vacuous.
        self.assertEqual(len(produced("crypto")), 5)
        self.assertEqual(consumed("notification")[1], {"notification-service"})

    def test_one_topic_per_eventtopics_value_rf3_isr2(self):
        want = set().union(*(produced(s) for s in SERVICES))
        topics = {t["spec"]["topicName"]: t for t in of("KafkaTopic")}
        self.assertEqual(set(topics), want)
        for name, t in topics.items():
            with self.subTest(topic=name):
                self.assertEqual(t["spec"]["replicas"], 3)
                self.assertEqual(t["spec"]["config"]["min.insync.replicas"], 2)
                self.assertEqual(t["spec"]["partitions"], "${data_kafka_topic_partitions}")

    def test_every_consumed_topic_is_declared(self):
        declared = {t["spec"]["topicName"] for t in of("KafkaTopic")}
        for svc in SERVICES:
            with self.subTest(service=svc):
                self.assertLessEqual(consumed(svc)[0], declared)


class AclTest(unittest.TestCase):
    def test_each_user_may_do_exactly_what_its_code_does(self):
        users = {u["metadata"]["name"]: u for u in of("KafkaUser")}
        self.assertEqual(sorted(users), sorted(SERVICES))
        for svc in SERVICES:
            topics, groups = consumed(svc)
            u = users[svc]
            with self.subTest(service=svc):
                self.assertEqual(acls(u, "topic", "Write"), produced(svc))
                self.assertEqual(acls(u, "topic", "Read"), topics)
                self.assertEqual(acls(u, "topic", "Describe"), produced(svc) | topics)
                self.assertEqual(acls(u, "group", "Read"), groups)
                for a in u["spec"]["authorization"]["acls"]:
                    self.assertEqual(a["resource"]["patternType"], "literal")
                    self.assertIn(a["resource"]["type"], {"topic", "group"})
                    self.assertNotIn("*", a["resource"]["name"])
                    self.assertLessEqual(set(a["operations"]), {"Write", "Read", "Describe"})

    def test_scram_with_the_password_from_ssm(self):
        secrets = {(e["metadata"]["namespace"], e["metadata"]["name"]): e for e in of("ExternalSecret")}
        for u in of("KafkaUser"):
            svc = u["metadata"]["name"]
            with self.subTest(service=svc):
                self.assertEqual(u["spec"]["authentication"]["type"], "scram-sha-512")
                ref = u["spec"]["authentication"]["password"]["valueFrom"]["secretKeyRef"]
                kafka_side = secrets[("kafka", ref["name"])]
                service_side = secrets[(svc, f"kafka-{svc}")]
                want = f"${{ssm_parameter_path}}kafka/{svc}"
                self.assertEqual(kafka_side["spec"]["data"][0]["remoteRef"]["key"], want)
                self.assertEqual(service_side["spec"]["data"][0]["remoteRef"]["key"], want)
                jaas = service_side["spec"]["target"]["template"]["data"]["sasl.jaas.config"]
                self.assertIn(f'username="{svc}"', jaas)
                self.assertIn("ScramLoginModule", jaas)
                ca = secrets[(svc, "kafka-ca")]
                self.assertEqual(ca["spec"]["secretStoreRef"]["name"], "kafka-ca")
                self.assertEqual(ca["spec"]["data"][0]["remoteRef"]["property"], "ca.crt")


class ClusterTest(unittest.TestCase):
    def test_tls_scram_only_and_rf3_isr2(self):
        (kafka,) = of("Kafka")
        spec = kafka["spec"]["kafka"]
        self.assertEqual([(l["port"], l["tls"], l["authentication"]["type"]) for l in spec["listeners"]],
                         [(9093, True, "scram-sha-512")])
        self.assertEqual(spec["authorization"]["type"], "simple")
        c = spec["config"]
        self.assertEqual((c["default.replication.factor"], c["min.insync.replicas"]), (3, 2))
        self.assertEqual((c["offsets.topic.replication.factor"], c["transaction.state.log.replication.factor"],
                          c["transaction.state.log.min.isr"]), (3, 3, 2))
        self.assertIs(c["auto.create.topics.enable"], False)
        self.assertIn("@", spec["image"])

    def test_the_ca_reader_may_read_one_secret_only(self):
        (role,) = [r for r in of("Role") if r["metadata"]["name"] == "kafka-ca-reader"]
        self.assertEqual(role["rules"], [{"apiGroups": [""], "resources": ["secrets"],
                                          "resourceNames": ["themistra-cluster-ca-cert"], "verbs": ["get"]}])


if __name__ == "__main__":
    unittest.main()
