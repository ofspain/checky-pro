#!/usr/bin/env python3
"""CDK entry point (L4: CDK owns every AWS resource). T02 stub: reads the rendered context and synthesizes one
tags-only stack, so cdk synth, the assertion tests and cdk-nag have a target from day one. T05 replaces the stub
with the network, security, data, cluster and ops stacks.

    cdk synth -c env=prod
"""
from __future__ import annotations

import json
import os

import aws_cdk as cdk
from cdk_nag import AwsSolutionsChecks

from stacks.platform_stub import PlatformStub

HERE = os.path.dirname(os.path.abspath(__file__))
REQUIRED = {"environment": {"name"}, "tags": {"project", "environment"}, "aws": {"region", "availability_zones"},
            "nodes": {"count", "instance_type", "spot_allowed", "root_volume_gb"}, "budget": {"monthly_usd"},
            "data": {"postgres", "kafka"}, "observability": {"volume_gb"}}


def validate_context(ctx: dict, env: str) -> dict:
    for section, keys in REQUIRED.items():
        missing = keys - set(ctx.get(section, {}))
        if missing:
            raise SystemExit(f"context.{env}.json lacks {section}.{sorted(missing)}; rerun tools/render.py")
    return ctx


def platform_context(env: str) -> dict:
    with open(os.path.join(HERE, "generated", f"context.{env}.json"), encoding="utf-8") as f:
        return validate_context(json.load(f)["platform"], env)


def build(env: str) -> cdk.App:
    ctx = platform_context(env)
    app = cdk.App(context={"env": env})
    PlatformStub(app, f"themistra-{env}-stub", ctx=ctx,
                 env=cdk.Environment(region=ctx["aws"]["region"]))
    # cdk-nag v3 runs as a CDK validation plugin: any finding fails synth (ValidationFailed). A finding may be
    # acknowledged only with Validations.of(construct).acknowledge(id=..., reason=...) and a written reason (§8).
    cdk.Validations.of(app).add_plugins(AwsSolutionsChecks(app))
    return app


if __name__ == "__main__":
    probe = cdk.App()
    build(probe.node.try_get_context("env") or "prod").synth()
