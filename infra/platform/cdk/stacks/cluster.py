"""The three nodes, node role, IAM OIDC provider and service roles (task 9)."""
from __future__ import annotations

from .base import PlatformStack


class ClusterStack(PlatformStack):
    NAME = "cluster"
