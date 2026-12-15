#!/usr/bin/env bash
# Create the lab SSH key (once) and start the four servers.
# Safe to run again: an existing key is kept, servers are (re)created as needed.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p ssh
if [ ! -f ssh/id_ed25519 ]; then
  ssh-keygen -t ed25519 -N '' -C ansible-lab -f ssh/id_ed25519 >/dev/null
  echo "Created lab SSH key in lab-env/ssh/"
fi
chmod 600 ssh/id_ed25519

docker compose up -d --build

echo -n "Waiting for SSH on all four servers"
for port in 2201 2202 2203 2204; do
  for _ in $(seq 1 30); do
    if ssh -q -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
         -i ssh/id_ed25519 -p "$port" ansible@127.0.0.1 true 2>/dev/null; then
      echo -n " $port"; continue 2
    fi
    sleep 1
  done
  echo; echo "Server on port $port does not answer SSH. Check: docker compose logs" >&2; exit 1
done
echo " ready."
