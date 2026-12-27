"""Assertion-test harness (spec/infra T5 D08). Each environment is synthesized once per test process, with the
aspects, template validation and cdk-nag on, exactly as `cdk synth` runs them.

    from harness import template, resources
    resources("prod", "AWS::KMS::Key")        # {(stack, logical id): resource}
"""
from __future__ import annotations

import functools
import os
import sys

import aws_cdk as cdk
from aws_cdk.assertions import Template

CDK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, CDK)

import app as platform_app  # noqa: E402

ENVS = ("prod", "rehearsal")
NAMES = [cls.NAME for cls, _ in platform_app.ORDER]


@functools.lru_cache(maxsize=None)
def built(env: str):
    a = platform_app.build(env)
    asm = platform_app.synth_checked(a)
    return a, asm


def stacks(env: str) -> dict[str, cdk.Stack]:
    a, _ = built(env)
    return {c.NAME: c for c in a.node.children if isinstance(c, cdk.Stack)}


def template(env: str, name: str) -> dict:
    return Template.from_stack(stacks(env)[name]).to_json()


def resources(env: str, type_: str | None = None) -> dict[tuple[str, str], dict]:
    out = {}
    for name in NAMES:
        for lid, r in template(env, name).get("Resources", {}).items():
            if type_ is None or r["Type"] == type_:
                out[(name, lid)] = r
    return out


def exports(env: str) -> dict[str, list[str]]:
    return {name: sorted(o["Export"]["Name"] for o in template(env, name).get("Outputs", {}).values()
                         if "Export" in o) for name in NAMES}


WORLD = ("0.0.0.0/0", "::/0")


def internet_ingress(templates: dict[str, dict]) -> list[str]:
    """Every ingress from the internet (R14) in the given {stack: template}: SecurityGroupIngress inside a group,
    AWS::EC2::SecurityGroupIngress resources, and NetworkAclEntry resources with Egress false (T6 D07)."""
    found = []
    for stack, t in templates.items():
        for lid, r in t.get("Resources", {}).items():
            p = r.get("Properties", {})
            if r["Type"] == "AWS::EC2::SecurityGroup":
                rules = p.get("SecurityGroupIngress", [])
            elif r["Type"] == "AWS::EC2::SecurityGroupIngress":
                rules = [p]
            elif r["Type"] == "AWS::EC2::NetworkAclEntry" and not p.get("Egress", False):
                rules = [{"CidrIp": p.get("CidrBlock"), "CidrIpv6": p.get("Ipv6CidrBlock")}]
            else:
                continue
            for rule in rules:
                for key in ("CidrIp", "CidrIpv6"):
                    if rule.get(key) in WORLD:
                        found.append(f"{stack}/{lid}: ingress from {rule[key]}")
    return found


def all_templates(env: str) -> dict[str, dict]:
    return {name: template(env, name) for name in NAMES}


def synth_fails(app: cdk.App) -> str:
    """Synthesize a fixture app that must fail; return the failure text (an AssertionError if it passes)."""
    try:
        platform_app.synth_checked(app)
    except Exception as e:  # SynthFailed (annotations) or ValidationFailed (cdk-nag, template validation)
        return str(e)
    raise AssertionError("synth passed, but this fixture must fail")
