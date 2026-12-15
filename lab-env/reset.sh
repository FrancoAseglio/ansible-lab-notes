#!/usr/bin/env bash
# Throw the four servers away and start fresh ones (the SSH key is kept).
# Use it whenever a lab says "start from clean servers".
set -euo pipefail
cd "$(dirname "$0")"
docker compose down --volumes --remove-orphans
./setup.sh
