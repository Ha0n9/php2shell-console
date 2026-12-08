#!/usr/bin/env bash
# Control the sandbox TARGET (the victim) from the console. This drives the
# PUBLIC lab's compose. It brings up the vulnerable baseline only; the defense
# overlay is handled separately by apply_defense.sh.
#
# EDIT the file / service names below to match your lab if they differ. The
# console streams whatever this prints, so a wrong name shows up immediately.
set -euo pipefail

ACTION="${1:-}"
SERVICE="${2:-}"
BASE="docker-compose.yml"
ISO="compose.isolation.override.yml"

compose() {
  if [[ -f "${ISO}" ]]; then
    docker compose -f "${BASE}" -f "${ISO}" "$@"
  else
    docker compose -f "${BASE}" "$@"
  fi
}

echo "[target] action=${ACTION} cwd=$(pwd)"
if [[ ! -f "${BASE}" ]]; then
  echo "[target] ERROR: ${BASE} not found here. Set PHP2SHELL_LAB_DIR to the lab/ dir."
  exit 2
fi

case "${ACTION}" in
  up)
    echo "[target] booting vulnerable victim (loopback only)"
    compose up -d
    compose ps
    ;;
  down)
    echo "[target] stopping victim"
    compose down
    ;;
  reset)
    echo "[target] RESET: down then fresh up, for a clean victim state"
    echo "[target] (do this between chain runs, a crashed worker gives false negatives)"
    compose down
    compose up -d --force-recreate
    compose ps
    ;;
  logs)
    echo "[target] tail logs ${SERVICE:-(all)}"
    compose logs --tail=120 ${SERVICE:+"${SERVICE}"}
    ;;
  *)
    echo "[target] usage: lab_ctl.sh up|down|reset|logs [service]"
    exit 1
    ;;
esac

echo "[target] done (${ACTION})"
