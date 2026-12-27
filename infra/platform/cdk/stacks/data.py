"""Buckets, ECR repositories, SES identity, GitHub OIDC push role, CloudTrail bucket (task 8). Stateful: RETAIN and termination protection (L6)."""
from __future__ import annotations

from .base import PlatformStack


class DataStack(PlatformStack):
    NAME = "data"
    TERMINATION_PROTECTION = True
