# PHP2Shell Lab Console

A real operator console (React + Ant Design + FastAPI) for the PHP2Shell
project (CVE-2026-109618 / CVE-2026-109619). It is a control and observability
layer that runs on top of your offline sandbox and the **public** PoC repo
`ikow/php2shell-poc`.

It is NOT a canned demo. Every panel drives the real public scripts against
your local lab and streams their real output. Results vary run to run because
the underlying bug is memory-timing dependent, so there is no pre-scripted
outcome. The console contains no exploit code of its own; it only launches
what already exists in the public repo.

## What is deliberately constrained (so this stays a teaching tool)

- The backend refuses any target that is not loopback (isolation guard).
- A live egress probe tells you whether the VM can still reach the internet,
  so you can prove Host-Only isolation on camera for the report.
- The chain runner only accepts harmless proof-of-RCE commands (id, whoami,
  uname -a, hostname, php -v). Edit `backend/config.py` if you need another.

## Layout

```
php2shell-console/
  backend/     FastAPI: status, verify, chain, defense A/B, detections, evidence
  frontend/    React + Ant Design dark console (Vite)
```

## Setup (do the install while NAT is still on, then cut the network)

Prereqs assume you already followed the lab runbook and have the public repo
cloned at `~/php2shell-poc` with the sandbox buildable.

### 1. Backend (while online, to install deps)

```bash
cd php2shell-console/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Frontend (while online, to install deps)

```bash
cd ../frontend
npm install
```

### 3. Cut the network

VirtualBox, VM, Settings, Network, Adapter 1, set to **Host-Only**. The console
header will flip to the green ISOLATED badge once egress is gone.

### 4. Run (offline is fine now)

Terminal A:
```bash
cd php2shell-console/backend
source .venv/bin/activate
uvicorn app:app --host 127.0.0.1 --port 8000
```

Terminal B:
```bash
cd php2shell-console/frontend
npm run dev
```

Open http://127.0.0.1:5173

## Pointing it at your lab

Defaults assume the repo at `~/php2shell-poc` and the lab on
`http://127.0.0.1:18080` (OOM path on `:18081`). Override with env vars before
starting the backend if yours differ:

```bash
export PHP2SHELL_POC="$HOME/php2shell-poc"
export PHP2SHELL_LAB_URL="http://127.0.0.1:18080"
export PHP2SHELL_OOM_PORT=18081
export PHP2SHELL_LAB_DIR="$HOME/php2shell-poc/lab"   # the victim's compose dir
```

The verify/chain script paths live in `backend/config.py`. The console shows
the exact command it launches, so if a path does not match the repo you will
see a clear "cannot launch" line rather than a fake result. Fix the path in
config and re-run.

### Defense A/B

`backend/apply_defense.sh` toggles the lab with and without the defense
overlay. Edit the compose file names and service names at the top to match your
lab. Detection alerts are tailed from `lab/logs/modsec_audit.log` and
`lab/logs/fast.log` (configurable). If those logs do not exist yet the panel
says so honestly instead of inventing alerts.

## Panels and how they map to your rubric

- **Lab status**: live reachability, isolation guard, repo commit hash
  (reproducibility evidence), topology, CVE context.
- **Target**: boot / reset / stop the victim container (the public lab) from
  the UI, with live `docker compose ps` state. Reset between runs for a clean
  worker state. This is the emulator loop: boot, verify, attack, inspect,
  reset, defend.
- **Verify ladder**: runs the 4 verify scripts. A PASS is your "reproduced the
  fault condition" evidence (the 20% reproduce bucket). Re-run to show it is a
  real condition, not a fixed script.
- **Chain runner**: runs a public chain with a proof command. Honest about
  non-deterministic outcomes, which feeds your Limitations / critical analysis.
- **Defense A/B**: same chain, same command, baseline vs mitigated, side by
  side, with live detection alerts. This is your defense evidence (bonus).
- **Evidence**: every run is saved with argv, timestamp and full log under
  `backend/evidence/`. Screenshot or attach these to the report and video.

## Scope note

This drives public exploit code for analysis inside an isolated sandbox. It
does not write, modify, or weaponize exploit logic. Keep the VM on Host-Only
whenever you run anything, and never point it at a host you do not own.
