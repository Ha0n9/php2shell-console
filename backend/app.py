"""
PHP2Shell Lab Console - backend API.

Run from this directory:
    uvicorn app:app --host 127.0.0.1 --port 8000

It drives the PUBLIC PoC (ikow/php2shell-poc) against your offline sandbox and
streams the real output. It does not contain or generate exploit code.
"""
import json
import socket
import subprocess
import urllib.request
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

import config
import runner

app = FastAPI(title="PHP2Shell Lab Console")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def sse(gen):
    def _emit():
        for ev in gen:
            yield f"data: {json.dumps(ev)}\n\n"
    return StreamingResponse(_emit(), media_type="text/event-stream")


@app.get("/api/status")
def status():
    # Live lab reachability.
    lab_up, lab_detail = False, ""
    try:
        with urllib.request.urlopen(config.LAB_BASE_URL, timeout=2) as r:
            lab_up, lab_detail = True, f"HTTP {r.status}"
    except Exception as e:  # noqa: BLE001 - we want the real reason shown
        lab_detail = str(e)

    # Egress probe. In Host-Only this SHOULD fail => isolation confirmed.
    egress = False
    try:
        s = socket.create_connection(("1.1.1.1", 53), timeout=2)
        s.close()
        egress = True
    except Exception:  # noqa: BLE001
        egress = False

    repo_ok = config.POC_REPO.exists()
    commit = ""
    if repo_ok:
        try:
            commit = subprocess.check_output(
                ["git", "-C", str(config.POC_REPO), "rev-parse", "--short", "HEAD"],
                text=True,
            ).strip()
        except Exception:  # noqa: BLE001
            commit = ""

    return {
        "lab_up": lab_up,
        "lab_detail": lab_detail,
        "lab_url": config.LAB_BASE_URL,
        "patched_url": config.PATCHED_URL,
        "egress_reachable": egress,
        "isolated": not egress,
        "poc_repo": str(config.POC_REPO),
        "poc_repo_ok": repo_ok,
        "commit": commit,
        "allowed_commands": list(config.ALLOWED_COMMANDS.keys()),
        "verify": [
            {"key": k, "label": config.VERIFY_LABELS.get(k, k)}
            for k in config.VERIFY_SCRIPTS
        ],
        "chains": list(config.CHAINS.keys()),
    }


@app.get("/api/verify/{name}")
def verify(name: str):
    if name not in config.VERIFY_SCRIPTS:
        raise HTTPException(404, "unknown verify script")
    runner.guard_target(config.LAB_BASE_URL)
    script = config.VERIFY_SCRIPTS[name]
    if name == "oom_trigger":
        argv = ["python3", script, "--host", config.LAB_OOM_HOST,
                "--port", str(config.LAB_OOM_PORT)]
    else:
        argv = ["python3", script, "--target", config.LAB_BASE_URL]
    return sse(runner.stream_command(argv, config.POC_REPO, f"verify-{name}"))


@app.get("/api/chain/{name}")
def chain(name: str, command: str, target: str = ""):
    if name not in config.CHAINS:
        raise HTTPException(404, "unknown chain")
    if command not in config.ALLOWED_COMMANDS:
        raise HTTPException(400, "command not in allowlist")
    tgt = target or config.LAB_BASE_URL
    try:
        runner.guard_target(tgt)
    except ValueError as e:
        raise HTTPException(400, str(e))
    argv = ["python3", config.CHAINS[name], "--target", tgt,
            "--command", config.ALLOWED_COMMANDS[command]]
    return sse(runner.stream_command(
        argv, config.POC_REPO, f"{name}", meta={"command": command, "target": tgt}))


@app.get("/api/defense/{action}")
def defense(action: str):
    if action not in ("enable", "disable"):
        raise HTTPException(400, "action must be enable or disable")
    script = Path(__file__).parent / "apply_defense.sh"
    cwd = config.POC_REPO / "lab"
    if not cwd.exists():
        cwd = config.POC_REPO
    return sse(runner.stream_command(
        ["bash", str(script), action], cwd, f"defense-{action}"))


LAB_CTL = Path(__file__).parent / "lab_ctl.sh"


@app.get("/api/target/status")
def target_status():
    """Live container state from `docker compose ps`. Returns the real error
    if docker or the compose file is not reachable; it never invents state."""
    try:
        out = subprocess.check_output(
            ["docker", "compose", "ps", "--format", "json"],
            cwd=str(config.LAB_DIR), text=True, stderr=subprocess.STDOUT, timeout=12,
        ).strip()
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "error": str(e), "services": [], "dir": str(config.LAB_DIR)}

    rows = []
    if out:
        try:
            data = json.loads(out)
            if isinstance(data, dict):
                data = [data]
        except json.JSONDecodeError:
            data = []
            for line in out.splitlines():
                line = line.strip()
                if line:
                    try:
                        data.append(json.loads(line))
                    except json.JSONDecodeError:
                        pass
        for d in data:
            rows.append({
                "name": d.get("Service") or d.get("Name", ""),
                "state": d.get("State") or d.get("Status", ""),
                "ports": d.get("Ports", ""),
            })
    return {"ok": True, "services": rows, "dir": str(config.LAB_DIR)}


@app.get("/api/target/{action}")
def target(action: str, service: str = ""):
    if action not in ("up", "down", "reset", "logs"):
        raise HTTPException(400, "action must be up, down, reset or logs")
    argv = ["bash", str(LAB_CTL), action]
    if action == "logs":
        argv.append(service)
    return sse(runner.stream_command(argv, config.LAB_DIR, f"target-{action}"))


@app.get("/api/detections")
def detections():
    out = []
    for source, path in (("modsecurity", config.MODSEC_LOG),
                         ("suricata", config.SURICATA_LOG)):
        p = Path(path)
        if p.exists():
            for line in p.read_text(errors="ignore").splitlines()[-40:]:
                if line.strip():
                    out.append({"source": source, "line": line})
    return {"alerts": out, "checked": [config.MODSEC_LOG, config.SURICATA_LOG]}


@app.get("/api/evidence")
def evidence():
    runs = []
    for d in sorted(config.EVIDENCE_DIR.glob("*"), reverse=True)[:100]:
        if d.is_dir():
            log = d / "run.log"
            runs.append({
                "name": d.name,
                "size": log.stat().st_size if log.exists() else 0,
            })
    return {"runs": runs, "dir": str(config.EVIDENCE_DIR)}


@app.get("/api/evidence/{name}")
def evidence_one(name: str):
    # name is a directory under EVIDENCE_DIR; reject traversal.
    if "/" in name or ".." in name:
        raise HTTPException(400, "bad name")
    log = config.EVIDENCE_DIR / name / "run.log"
    if not log.exists():
        raise HTTPException(404, "no such run")
    return JSONResponse({"name": name, "log": log.read_text(errors="ignore")})
