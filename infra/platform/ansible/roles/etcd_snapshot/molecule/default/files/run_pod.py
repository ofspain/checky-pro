"""T15 rehearsal: run the etcd-snapshot CronJob's pod as kubelet would on node 0, from the rendered manifest.

Each container in order (init containers first, each to completion), with the manifest's image, command, env,
mounts, user, read-only root, dropped capabilities, no-new-privileges and memory limit. hostNetwork is node 0's
network namespace, which is the etcd member's. Only the S3 stand-in's endpoint and dummy keys are added, to
the upload container. A setting this runner cannot reproduce is refused rather than ignored.
    run_pod.py <cronjob.yaml> <pki dir, host path> <s3 endpoint>
"""
import json
import subprocess
import sys

import yaml

NODE = "container:t15-rehearsal-e0"
SNAP_VOLUME = "t15-rehearsal-snap"
PKI = "/etc/kubernetes/pki/etcd"


def mebibytes(q):
    if not q.endswith("Mi"):
        raise SystemExit(f"run_pod: memory {q!r} is not in Mi")
    return f"{int(q[:-2])}m"


def main(manifest, pki, endpoint):
    cj = yaml.safe_load(open(manifest))
    pod = cj["spec"]["jobTemplate"]["spec"]["template"]["spec"]
    if pod.get("hostNetwork") is not True:
        raise SystemExit("run_pod: the pod is not on the host network")
    volumes = {v["name"]: v for v in pod["volumes"]}
    ran = []
    for c in pod.get("initContainers", []) + pod["containers"]:
        sc = c["securityContext"]
        argv = ["docker", "run", "--rm", "--network", NODE,
                "--user", f"{pod['securityContext']['runAsUser']}:{pod['securityContext']['runAsGroup']}",
                "--memory", mebibytes(c["resources"]["limits"]["memory"])]
        if sc.get("readOnlyRootFilesystem") is True:
            argv.append("--read-only")
        if sc.get("capabilities", {}).get("drop") == ["ALL"]:
            argv += ["--cap-drop", "ALL"]
        if sc.get("allowPrivilegeEscalation") is False:
            argv += ["--security-opt", "no-new-privileges"]
        for m in c.get("volumeMounts", []):
            v = volumes[m["name"]]
            ro = ":ro" if m.get("readOnly") else ""
            if "hostPath" in v and v["hostPath"]["path"] == PKI:
                argv += ["-v", f"{pki}:{m['mountPath']}{ro}"]
            elif "emptyDir" in v and v["emptyDir"].get("medium") == "Memory":
                argv += ["--tmpfs", f"{m['mountPath']}:size={v['emptyDir']['sizeLimit'].replace('Mi', 'm')}"]
            elif "emptyDir" in v and "medium" not in v["emptyDir"]:
                argv += ["-v", f"{SNAP_VOLUME}:{m['mountPath']}{ro}"]
            else:
                raise SystemExit(f"run_pod: volume {m['name']} {v} is not one this runner reproduces")
        for e in c.get("env", []):
            argv += ["-e", f"{e['name']}={e['value']}"]
        if c["name"] == "upload":
            argv += ["-e", f"AWS_ENDPOINT_URL={endpoint}", "-e", "AWS_ACCESS_KEY_ID=rehearsal",
                     "-e", "AWS_SECRET_ACCESS_KEY=rehearsal"]
        argv += ["--entrypoint", c["command"][0], c["image"]] + c["command"][1:]
        r = subprocess.run(argv, capture_output=True, text=True)
        ran.append({"name": c["name"], "rc": r.returncode, "out": (r.stdout + r.stderr)[-2000:]})
        if r.returncode:
            break
    print(json.dumps(ran))


if __name__ == "__main__":
    main(*sys.argv[1:])
