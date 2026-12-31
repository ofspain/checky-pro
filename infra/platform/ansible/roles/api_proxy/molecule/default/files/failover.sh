#!/bin/sh
# T13 D01, R50 offline: run the role's configuration, unchanged, against three stand-in API servers (HTTP) at its own
# upstream addresses; stop one; time ten new connections. Prints one JSON object. Needs the docker CLI and GNU date.
#   failover.sh <nginx.conf> <image@digest> [index of the server to stop, default 1]
set -eu
conf=$1; image=$2; k=${3:-1}; id=t13-failover-$$
net=$id-net; vol=$id-conf
cleanup() {
  docker rm -f $(docker ps -aq --filter "name=^$id-") >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  docker volume rm "$vol" >/dev/null 2>&1 || true
}
trap cleanup EXIT
addresses=$(sed -n 's/^ *server \([0-9.]*\):6443 .*/\1/p' "$conf")
first=$(echo "$addresses" | head -1)
stopped=$(echo "$addresses" | sed -n "$((k + 1))p")

docker volume create "$vol" >/dev/null
docker run --rm -i -v "$vol:/c" --entrypoint sh "$image" -c 'cat > /c/nginx.conf' < "$conf"
# The whole volume at /c, read with -c: a single-file volume-subpath mount fails on CI's Docker ("readdirent
# .../safe-mount...: not a directory", run 8). The configuration has no includes and names only /tmp and stderr.
mount="type=volume,src=$vol,dst=/c,readonly"
# The manifest's security settings (D02): uid 101, read-only root, a writable /tmp, no capabilities.
syntax=$(docker run --rm --user 101:101 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  --mount "$mount" --entrypoint nginx "$image" -t -c /c/nginx.conf 2>&1 | tail -1)

docker network create --subnet "${first%.*.*}.0.0/16" "$net" >/dev/null
i=0
for a in $addresses; do
  docker run -d --name "$id-b$i" --network "$net" --ip "$a" --entrypoint sh "$image" -c \
    "printf 'pid /tmp/b.pid;\nevents {}\nhttp { server { listen 6443; location / { return 200 $a; } } }\n' > /tmp/b.conf && exec nginx -c /tmp/b.conf -g 'daemon off;'" >/dev/null
  i=$((i + 1))
done
docker run -d --name "$id-proxy" --network "$net" --user 101:101 --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges --mount "$mount" --entrypoint nginx "$image" -c /c/nginx.conf -g 'daemon off;' >/dev/null

# A client that sends a request and waits for the answer, as an API client does. (nc with an early EOF is not one:
# nginx then closes the connection before the backend's answer is relayed, measured.) The stand-ins speak HTTP.
connect() { docker exec "$id-proxy" wget -qO- -T 5 http://127.0.0.1:7443/ 2>/dev/null || true; }
n=0; until [ -n "$(connect)" ] || [ $n -ge 30 ]; do sleep 0.5; n=$((n + 1)); done

before=""; for _ in 1 2 3 4 5 6 7 8 9; do before="$before\"$(connect)\","; done
docker rm -f "$id-b$k" >/dev/null
t0=$(date +%s%3N)
after=""; each=""
for _ in 1 2 3 4 5 6 7 8 9 10; do
  s=$(date +%s%3N); after="$after\"$(connect)\","; each="$each$(($(date +%s%3N) - s)),"
done
t1=$(date +%s%3N)
printf '{"syntax": "%s", "stopped": "%s", "before": [%s], "after": [%s], "each_ms": [%s], "elapsed_ms": %s}\n' \
  "$syntax" "$stopped" "${before%,}" "${after%,}" "${each%,}" "$((t1 - t0))"
