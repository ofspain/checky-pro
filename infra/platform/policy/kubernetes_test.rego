package main

import rego.v1

good := {
	"kind": "Deployment", "metadata": {"name": "w"},
	"spec": {"template": {"spec": {
		"securityContext": {"runAsNonRoot": true},
		"containers": [{
			"name": "app",
			"resources": {"requests": {"memory": "64Mi"}, "limits": {"memory": "64Mi"}},
			"readinessProbe": {"httpGet": {"path": "/", "port": 8080}},
			"livenessProbe": {"httpGet": {"path": "/", "port": 8080}},
		}],
	}}},
}

test_good_workload_passes if count(deny) == 0 with input as good

test_missing_memory_limit_is_denied if {
	bad := json.remove(good, ["spec/template/spec/containers/0/resources/limits"])
	some msg in deny with input as bad
	contains(msg, "no memory limit")
}

test_request_unequal_to_limit_is_denied if {
	bad := json.patch(good, [{"op": "replace", "path": "spec/template/spec/containers/0/resources/requests/memory", "value": "32Mi"}])
	some msg in deny with input as bad
	contains(msg, "must equal")
}

test_missing_readiness_probe_is_denied if {
	bad := json.remove(good, ["spec/template/spec/containers/0/readinessProbe"])
	some msg in deny with input as bad
	contains(msg, "readinessProbe")
}

test_container_overriding_non_root_is_denied if {
	bad := json.patch(good, [{"op": "add", "path": "spec/template/spec/containers/0/securityContext", "value": {"runAsNonRoot": false}}])
	some msg in deny with input as bad
	contains(msg, "runAsNonRoot")
}

test_non_workloads_are_ignored if count(deny) == 0 with input as {"kind": "ConfigMap", "metadata": {"name": "c"}}
