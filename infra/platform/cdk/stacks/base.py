"""The base every platform stack derives from (spec/infra T5): name, region, R39 tags, termination protection."""
from __future__ import annotations

import aws_cdk as cdk
from constructs import Construct


class PlatformStack(cdk.Stack):
    """One of the five stacks. Subclasses set NAME and, for the stateful stacks, TERMINATION_PROTECTION (L6).

    `deps` holds the stacks this one may use (app.ORDER); a reference to any other stack fails a test.
    """

    NAME = ""
    TERMINATION_PROTECTION = False

    def __init__(self, scope: Construct, env_name: str, *, ctx: dict, deps: dict[str, "PlatformStack"]) -> None:
        name = f"themistra-{env_name}-{self.NAME}"
        tags = {**ctx["tags"], "owner-stack": name}
        # With @aws-cdk/core:explicitStackTags (cdk.json), Tags.of tags the resources and `tags=` tags the stack
        # itself; CloudFormation passes stack tags on to what it creates. Both are set (R39).
        super().__init__(scope, name, env=cdk.Environment(region=ctx["aws"]["region"]),
                         termination_protection=self.TERMINATION_PROTECTION, tags=tags)
        self.ctx = ctx
        self.deps = deps
        for key, value in tags.items():
            cdk.Tags.of(self).add(key, value)
