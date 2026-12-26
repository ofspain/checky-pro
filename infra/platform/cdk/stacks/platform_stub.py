"""T02's only stack: no resources, only the R39 tags, so the pipeline has something to synthesize and check."""
from __future__ import annotations

import aws_cdk as cdk
from constructs import Construct


class PlatformStub(cdk.Stack):
    def __init__(self, scope: Construct, cid: str, *, ctx: dict, **kw) -> None:
        super().__init__(scope, cid, **kw)
        for key, value in ctx["tags"].items():
            cdk.Tags.of(self).add(key, value)
        cdk.Tags.of(self).add("owner-stack", cid)
        cdk.CfnOutput(self, "Environment", value=ctx["environment"]["name"])
