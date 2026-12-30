#!/usr/bin/env python3
"""CDK entry point (spec/infra L4: CDK owns every AWS resource; T5). Reads the rendered context and builds the five
stacks in ORDER; tasks 6-10 fill them. Guards: the R39 and R11/L6 aspects (stacks/guards.py) and cdk-nag; any
error fails synth.

    cdk synth -c env=prod
"""
from __future__ import annotations

import json
import os
import sys

import aws_cdk as cdk
from cdk_nag import AwsSolutionsChecks

from stacks import guards
from stacks.cluster import ClusterStack
from stacks.data import DataStack
from stacks.network import NetworkStack
from stacks.ops import OpsStack
from stacks.security import SecurityStack

HERE = os.path.dirname(os.path.abspath(__file__))
# Every context path a stack reads is here; ContextCoverageTest keeps it equal to what render.py emits for cdk.
REQUIRED = {"environment": {"name"}, "tags": {"project", "environment"}, "aws": {"region", "availability_zones"},
            "network": {"vpc_cidr", "subnet_prefix", "flow_log_retention_days", "s3_endpoint_aws_buckets"},
            "nodes": {"count", "instance_type", "spot_allowed", "root_volume_gb", "ami_id", "host_offset",
                      "private_addresses"}, "budget": {"monthly_usd", "alert_percentages", "account_wide_budget"},
            "data": {"postgres", "kafka", "buckets", "object_lock", "locked_glacier_ir_after_days", "bucket_writers", "trail_glacier_ir_after_days",
                     "oidc_discovery_objects", "etcd_snapshots"}, "observability": {"volume_gb"},
            "security": {"key_rotation_days", "key_pending_window_days", "key_users"},
            "ecr": {"images_kept", "repositories"}, "github": {"repository", "branch", "oidc_provider_exists"},
            "identities": set()}
# Build order, and the only stacks each may reference (T5 D01). A stack may use only those before it.
ORDER = [
    (NetworkStack, ()),
    (SecurityStack, ()),
    (DataStack, ("security",)),
    (ClusterStack, ("network", "security", "data")),
    (OpsStack, ("network", "security", "data", "cluster")),
]


def validate_context(ctx: dict, env: str) -> dict:
    for section, keys in REQUIRED.items():
        missing = keys - set(ctx.get(section, {}))
        if missing:
            raise SystemExit(f"context.{env}.json lacks {section}.{sorted(missing)}; rerun tools/render.py")
    return ctx


def platform_context(env: str) -> dict:
    with open(os.path.join(HERE, "generated", f"context.{env}.json"), encoding="utf-8") as f:
        return validate_context(json.load(f)["platform"], env)


# Which task fills each stack; named in the acknowledgement an empty stack gets.
FILLED_BY = {"network": 6, "security": 7, "data": 8, "cluster": 9, "ops": 10}


def cdk_json_context() -> dict:
    """cdk.json's feature flags. The CLI reads them; a plain cdk.App() does not (measured), so build() passes
    them, and the tests synthesize what the CLI does."""
    with open(os.path.join(HERE, "cdk.json"), encoding="utf-8") as f:
        return json.load(f)["context"]


def acknowledge_if_empty(stack: cdk.Stack) -> bool:
    """CloudFormation cannot deploy an empty stack, and validateAgainstDefaultRules makes one an error. A shell is
    acknowledged only while it holds no resource, so the acknowledgement lapses on its own."""
    if any(isinstance(c, cdk.CfnResource) for c in stack.node.find_all()):
        return False
    cdk.Validations.of(stack).acknowledge(cdk.Acknowledgment(
        id="CloudFormation-Validate::F0001",
        reason=f"shell: task {FILLED_BY[stack.NAME]} adds its resources; an empty stack is never deployed"))
    return True


def illegal_dependencies(app: cdk.App) -> list[str]:
    """Each stack may depend only on the stacks ORDER allows it (T5 D01). Dependencies a cross-stack reference
    creates exist only after synthesis, so synth_checked() calls this before and after it."""
    allowed = {cls.NAME: set(deps) for cls, deps in ORDER}
    out = []
    for stack in app.node.children:
        if isinstance(stack, cdk.Stack) and getattr(stack, "NAME", None) in allowed:
            for dep in stack.dependencies:
                if getattr(dep, "NAME", None) not in allowed[stack.NAME]:
                    out.append(f"{stack.stack_name} depends on {dep.stack_name}, which ORDER does not allow")
    return out


def build(env: str) -> cdk.App:
    ctx = platform_context(env)
    app = cdk.App(context={**cdk_json_context(), "env": env})
    built: dict[str, cdk.Stack] = {}
    for cls, allowed in ORDER:
        stack = built[cls.NAME] = cls(app, env, ctx=ctx, deps={n: built[n] for n in allowed})
        acknowledge_if_empty(stack)
    guards.add_to(app, ctx["tags"])
    # cdk-nag v3 runs as a validation plugin: any finding fails synth (ValidationFailed). A finding may be
    # acknowledged only with a written reason (§8):
    #   cdk.Validations.of(construct).acknowledge(cdk.Acknowledgment(id="AwsSolutions-S1", reason="..."))
    # (measured, aws-cdk-lib 2.279.0: acknowledge takes Acknowledgment objects, not keyword arguments).
    cdk.Validations.of(app).add_plugins(AwsSolutionsChecks(app))
    return app


class SynthFailed(Exception):
    pass


def synth_checked(app: cdk.App) -> cdk.cx_api.CloudAssembly:
    """Synthesize, and fail on any error annotation. With cdk.json's validateAgainstDefaultRules and
    annotationsInValidationReport, app.synth() itself raises ValidationFailed on one; without them it only
    records it (both measured, 2.279.0), so the scan below stays as the fallback."""
    order = illegal_dependencies(app)
    if order:
        raise SynthFailed("\n".join(order))
    asm = app.synth()
    # A reference between stacks becomes a dependency only during synthesis (Kimi T5-IR02), so check again.
    order = illegal_dependencies(app)
    if order:
        raise SynthFailed("\n".join(order))
    errors = [f"{m.id}: {m.entry.data}" for s in asm.stacks for m in s.messages if m.level == cdk.cx_api.SynthesisMessageLevel.ERROR]
    if errors:
        raise SynthFailed("\n".join(errors))
    return asm


def main() -> int:
    """What `cdk synth` runs. The CLI passes `-c env=` as context, which a bare App reads."""
    env = cdk.App().node.try_get_context("env") or "prod"
    try:
        synth_checked(build(env))
    except SynthFailed as e:
        print(f"synth failed:\n{e}", file=sys.stderr)
        return 1
    except RuntimeError as e:  # jsii's form of ValidationFailed: cdk-nag, template validation, annotations
        if "ValidationFailed" not in str(e):
            raise
        print(f"synth failed:\n{e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
