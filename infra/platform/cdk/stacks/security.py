"""The three KMS keys and their policies (task 7). Stateful: RETAIN and termination protection (L6)."""
from __future__ import annotations

from .base import PlatformStack


class SecurityStack(PlatformStack):
    NAME = "security"
    TERMINATION_PROTECTION = True
