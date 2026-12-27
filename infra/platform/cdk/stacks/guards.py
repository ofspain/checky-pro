"""Synth-time guards on every stack (spec/infra T5). Each records an error annotation; app.synth_checked() turns
any error into a failed synth (measured: a plain app.synth() only records them).

- R39Tags: every taggable resource carries project, environment and owner-stack with the right values.
- Stateful (R11, L6): buckets, keys, registries and volumes are RETAIN on delete and on replacement, and live in
  the security or data stack. No opt-out: a new exception is a spec change, not a flag.
"""
from __future__ import annotations

import aws_cdk as cdk
import jsii

STATEFUL = {"AWS::S3::Bucket", "AWS::KMS::Key", "AWS::ECR::Repository", "AWS::EC2::Volume"}
STATEFUL_STACKS = {"security", "data"}


@jsii.implements(cdk.IAspect)
class R39Tags:
    def __init__(self, tags: dict[str, str]) -> None:
        self.tags = tags

    def visit(self, node) -> None:
        if not (isinstance(node, cdk.CfnResource) and cdk.TagManager.is_taggable(node)):
            return
        want = {**self.tags, "owner-stack": cdk.Stack.of(node).stack_name}
        have = node.tags.tag_values()
        for key, value in want.items():
            if have.get(key) != value:
                cdk.Annotations.of(node).add_error(
                    f"R39: tag {key} is {have.get(key)!r}, must be {value!r}")


@jsii.implements(cdk.IAspect)
class Stateful:
    def visit(self, node) -> None:
        if not (isinstance(node, cdk.CfnResource) and node.cfn_resource_type in STATEFUL):
            return
        stack = cdk.Stack.of(node)
        name = getattr(stack, "NAME", stack.stack_name)
        if name not in STATEFUL_STACKS:
            cdk.Annotations.of(node).add_error(
                f"L6: {node.cfn_resource_type} must live in the security or data stack, not {name}")
        for attr in ("DeletionPolicy", "UpdateReplacePolicy"):
            value = node.cfn_options.deletion_policy if attr == "DeletionPolicy" else node.cfn_options.update_replace_policy
            if value != cdk.CfnDeletionPolicy.RETAIN:
                cdk.Annotations.of(node).add_error(f"R11: {node.cfn_resource_type} needs {attr} Retain")


def add_to(app: cdk.App, tags: dict[str, str]) -> None:
    # READONLY (1000) runs after Tags.of (MUTATING, 200), so the checks see the tags (measured, aws-cdk-lib 2.279.0).
    cdk.Aspects.of(app).add(R39Tags(tags), priority=cdk.AspectPriority.READONLY)
    cdk.Aspects.of(app).add(Stateful(), priority=cdk.AspectPriority.READONLY)
