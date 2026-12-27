"""The VPC, subnets, S3 endpoint and node security group (task 6)."""
from __future__ import annotations

from .base import PlatformStack


class NetworkStack(PlatformStack):
    NAME = "network"
