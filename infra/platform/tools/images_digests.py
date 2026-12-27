"""Merge the publish legs' digest files into image-digests.json for T22 (spec/infra T4, Kimi T4-T02).

  images_digests.py DIR OUT [SUMMARY]
Reads DIR/<workload>.json (each written by images_publish.sh; the .spdx.json SBOMs beside them are ignored),
refuses a malformed or duplicated record, writes OUT as {workload: {workload, repository, tag, digest}}, and
appends a Markdown table to SUMMARY (the job summary) when given. No record at all is not an error: nothing
was published.
"""
import glob
import json
import os
import re
import sys

FIELDS = {"workload", "repository", "tag", "digest"}


def load(directory):
    out = {}
    for path in sorted(glob.glob(os.path.join(directory, "*.json"))):
        if path.endswith(".spdx.json"):
            continue
        with open(path, encoding="utf-8") as f:
            record = json.load(f)
        if not isinstance(record, dict) or set(record) != FIELDS:
            raise ValueError(f"{path}: expected exactly {sorted(FIELDS)}")
        if not re.fullmatch(r"sha256:[0-9a-f]{64}", record["digest"]):
            raise ValueError(f"{path}: digest {record['digest']!r} is not sha256:<64 hex>")
        if not re.fullmatch(r"sha-[0-9a-f]{40}", record["tag"]):
            raise ValueError(f"{path}: tag {record['tag']!r} is not sha-<commit>")
        if record["workload"] in out:
            raise ValueError(f"{path}: {record['workload']} appears twice")
        out[record["workload"]] = record
    return out


def main(argv):
    directory, target = argv[0], argv[1]
    try:
        records = load(directory)
    except ValueError as e:
        print(f"images_digests: {e}", file=sys.stderr)
        return 1
    if not records:
        print("images_digests: nothing was published")
        return 0
    with open(target, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2, sort_keys=True)
        f.write("\n")
    if len(argv) > 2:
        with open(argv[2], "a", encoding="utf-8") as s:
            s.write("| workload | image |\n|---|---|\n")
            for r in records.values():
                s.write(f"| {r['workload']} | `{r['repository']}@{r['digest']}` |\n")
    print(f"images_digests: {len(records)} image(s) in {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
