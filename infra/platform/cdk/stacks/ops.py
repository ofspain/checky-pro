"""Budgets, status-check alarms, the alert route and the CloudTrail trail (task 10)."""
from __future__ import annotations

from .base import PlatformStack


class OpsStack(PlatformStack):
    NAME = "ops"
