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
        super().__init__(scope, f"themistra-{env_name}-{self.NAME}",
                         env=cdk.Environment(region=ctx["aws"]["region"]),
                         termination_protection=self.TERMINATION_PROTECTION)
        self.ctx = ctx
        self.deps = deps
        for key, value in ctx["tags"].items():
            cdk.Tags.of(self).add(key, value)
        cdk.Tags.of(self).add("owner-stack", self.stack_name)
