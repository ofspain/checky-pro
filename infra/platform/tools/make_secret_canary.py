#!/usr/bin/env python3
"""Write throwaway secret-shaped files into DIR so CI can prove the secret scan still catches them.

Generated at run time, never committed: a committed canary would itself be a leak to every other scanner.
    python3 make_secret_canary.py DIR
"""
import base64
import os
import secrets
import sys


def main(out: str) -> int:
    os.makedirs(out, exist_ok=True)
    key_id = "AKIA" + base64.b32encode(secrets.token_bytes(10)).decode()[:16]
    body = base64.b64encode(secrets.token_bytes(600)).decode()
    label = " ".join(["RSA", "PRIVATE", "KEY"])  # assembled so this file is not itself a finding
    pem = f"-----BEGIN {label}-----\n" + "\n".join(body[i:i + 64] for i in range(0, len(body), 64)) \
        + f"\n-----END {label}-----\n"
    with open(os.path.join(out, "leak.yaml"), "w", encoding="utf-8") as f:
        f.write(f"aws_access_key_id: {key_id}\nalert_email: someone.{secrets.token_hex(3)}@example-corp.com\n")
    with open(os.path.join(out, "leak.pem"), "w", encoding="utf-8") as f:
        f.write(pem)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
