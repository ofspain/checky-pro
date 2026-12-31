#!/bin/sh
# T15 D08: the offline rehearsal's machinery. A three-member etcd cluster with TLS on a Docker network, each
# member started with kubeadm's flags and given a kubeadm-shaped manifest; an S3 stand-in (moto) beside it. The
# verify play drives it, and runs the CronJob's containers and the restore playbook's commands against it.
#   rehearse.sh <dir> <etcd image> <aws cli image> <moto image> up|put KEY VALUE|get KEY|stop|start|down
# <dir> is a host path (bind mounts are the daemon's); it holds pki/<i>/ (pki.py) and m<i>/etcd.yaml.
# BUCKET and AWS_REGION come from the environment (the verify play, from the inventory and config).
set -eu
dir=$1; etcd=$2; cli=$3; moto=$4; shift 4
N=t15-rehearsal
ip() { echo "10.98.0.1$1"; }
cluster="m0=https://$(ip 0):2380,m1=https://$(ip 1):2380,m2=https://$(ip 2):2380"
P=/etc/kubernetes/pki/etcd
flags() {  # kubeadm v1.37's etcd flags (its manifest), for member $1
  a=$(ip "$1")
  printf '%s\n' etcd "--advertise-client-urls=https://$a:2379" "--cert-file=$P/server.crt" \
    "--client-cert-auth=true" "--data-dir=/var/lib/etcd" "--initial-advertise-peer-urls=https://$a:2380" \
    "--initial-cluster=$cluster" "--initial-cluster-state=new" "--key-file=$P/server.key" \
    "--listen-client-urls=https://127.0.0.1:2379,https://$a:2379" "--listen-peer-urls=https://$a:2380" \
    "--name=m$1" "--peer-cert-file=$P/peer.crt" "--peer-client-cert-auth=true" "--peer-key-file=$P/peer.key" \
    "--peer-trusted-ca-file=$P/ca.crt" "--snapshot-count=10000" "--trusted-ca-file=$P/ca.crt"
}
start() {
  for i in 0 1 2; do
    # shellcheck disable=SC2046
    docker run -d --name "$N-e$i" --network $N --ip "$(ip $i)" -v "$N-lib$i:/var/lib" \
      -v "$dir/pki/$i:$P:ro" --entrypoint etcd "$etcd" $(flags $i | tail -n +2) >/dev/null
  done
  ctl endpoint health --cluster >/dev/null 2>&1 || { sleep 2; ctl endpoint health --cluster >/dev/null 2>&1; } ||
    { sleep 5; ctl endpoint health --cluster >/dev/null; }
}
ctl() { docker run --rm --network "container:$N-e0" -v "$dir/pki/0:$P:ro" --entrypoint etcdctl "$etcd" \
  --endpoints=https://127.0.0.1:2379 --cacert=$P/ca.crt --cert=$P/healthcheck-client.crt \
  --key=$P/healthcheck-client.key "$@"; }
case $1 in
  up)
    # kubeadm's keys are root's, 0600; the CronJob's containers run as uid 0 with no capabilities, so on Linux they
    # read only files root owns (CI: no CAP_DAC_OVERRIDE; Docker Desktop does not check). Files only: the
    # directories stay the runner's, so the play can remove them.
    docker run --rm -v "$dir/pki:/p" --entrypoint sh "$cli" -c 'find /p -type f -exec chown 0:0 {} +'
    docker network create --subnet 10.98.0.0/24 $N >/dev/null
    # Inside the toolbox the controller is itself a container: put it on the network to reach the S3 stand-in.
    if [ -f /.dockerenv ]; then docker network connect $N "$(hostname)"; fi
    for i in 0 1 2; do
      mkdir -p "$dir/m$i"
      { echo "apiVersion: v1"; echo "kind: Pod"; echo "metadata: {name: etcd, namespace: kube-system}";
        echo "spec:"; echo "  containers:"; echo "    - name: etcd"; echo "      command:";
        flags $i | sed 's/^/        - "/; s/$/"/'; } > "$dir/m$i/etcd.yaml"
    done
    start
    docker run -d --name $N-s3 --network $N --ip 10.98.0.20 "$moto" >/dev/null
    sleep 2
    docker run --rm --network $N -e AWS_ACCESS_KEY_ID=rehearsal -e AWS_SECRET_ACCESS_KEY=rehearsal \
      "$cli" --endpoint-url http://10.98.0.20:5000 --region "$AWS_REGION" s3 mb "s3://$BUCKET" >/dev/null ;;
  put) ctl put "$2" "$3" >/dev/null ;;
  get) ctl get "$2" --print-value-only ;;
  stop) docker rm -f $N-e0 $N-e1 $N-e2 >/dev/null ;;  # as kubelet does when the manifest leaves; data kept
  start) start ;;
  down)
    docker rm -f $N-e0 $N-e1 $N-e2 $N-s3 >/dev/null 2>&1 || true
    if [ -f /.dockerenv ]; then docker network disconnect $N "$(hostname)" >/dev/null 2>&1 || true; fi
    docker network rm $N >/dev/null 2>&1 || true
    docker volume rm $N-lib0 $N-lib1 $N-lib2 $N-snap >/dev/null 2>&1 || true ;;
  *) echo "rehearse.sh: unknown step $1" >&2; exit 2 ;;
esac
