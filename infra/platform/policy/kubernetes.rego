# Workload rules from spec/infra design §4a and R30 (CPU and memory requests, L17 limits, probes, Pod Security
# restricted). T02 starts with the
# per-workload rules; PodDisruptionBudget and NetworkPolicy presence are cross-resource and arrive with T22.
package main

import rego.v1

workload_kinds := {"Deployment", "StatefulSet", "DaemonSet"}

pod_spec := input.spec.template.spec if input.kind in workload_kinds

containers contains c if some c in pod_spec.containers

deny contains msg if {
	some c in containers
	not c.resources.limits.memory
	msg := sprintf("%s/%s: container %s has no memory limit (L17)", [input.kind, input.metadata.name, c.name])
}

deny contains msg if {
	some c in containers
	c.resources.limits.memory != c.resources.requests.memory
	msg := sprintf("%s/%s: container %s memory request must equal its limit (L17)", [input.kind, input.metadata.name, c.name])
}

deny contains msg if {
	some c in containers
	not c.resources.requests.cpu
	msg := sprintf("%s/%s: container %s has no CPU request (R30)", [input.kind, input.metadata.name, c.name])
}

deny contains msg if {
	some c in containers
	uid := object.get(c, ["securityContext", "runAsUser"], object.get(pod_spec, ["securityContext", "runAsUser"], null))
	uid == 0
	msg := sprintf("%s/%s: container %s runs as UID 0 (restricted)", [input.kind, input.metadata.name, c.name])
}

deny contains msg if {
	some c in containers
	some probe in {"readinessProbe", "livenessProbe"}
	not c[probe]
	msg := sprintf("%s/%s: container %s has no %s", [input.kind, input.metadata.name, c.name, probe])
}

deny contains msg if {
	some c in containers
	not run_as_non_root(c)
	msg := sprintf("%s/%s: container %s does not set runAsNonRoot (restricted)", [input.kind, input.metadata.name, c.name])
}

run_as_non_root(c) if c.securityContext.runAsNonRoot == true

run_as_non_root(c) if {
	not c.securityContext.runAsNonRoot == false
	pod_spec.securityContext.runAsNonRoot == true
}
