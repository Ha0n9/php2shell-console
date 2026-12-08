#!/usr/bin/env bash
# Toggle the lab defense (mitigation.ini + ModSecurity override) and rebuild
# the affected container. Run from the lab/ directory of the PoC repo.
#
# EDIT the service name / compose files below to match YOUR lab. The console
# streams whatever this prints, so if a path is wrong you will see it.
set -euo pipefail

ACTION="${1:-}"
BASE="docker-compose.yml"
OVERRIDE="compose.isolation.override.yml"
DEFENSE="compose.defense.override.yml"   # mitigation.ini + modsecurity mounted here

echo "[defense] action=${ACTION}  cwd=$(pwd)"

if [[ ! -f "${BASE}" ]]; then
  echo "[defense] ERROR: ${BASE} not found. cd into the lab/ dir or fix the path."
  exit 2
fi

case "${ACTION}" in
  enable)
    echo "[defense] bringing lab up WITH defense overlay"
    docker compose -f "${BASE}" -f "${OVERRIDE}" -f "${DEFENSE}" up -d
    ;;
  disable)
    echo "[defense] bringing lab up WITHOUT defense overlay (baseline)"
    docker compose -f "${BASE}" -f "${OVERRIDE}" up -d --force-recreate
    ;;
  *)
    echo "[defense] usage: apply_defense.sh enable|disable"
    exit 1
    ;;
esac

echo "[defense] current services:"
docker compose ps
echo "[defense] done (${ACTION})"
