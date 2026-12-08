"""
Subprocess orchestration. Launches a public PoC script, tees its real output
to an evidence log, and yields structured events for SSE streaming.

No output is ever fabricated. If a script is missing or the lab is down, you
see the real error, not a canned "success".
"""
import ipaddress
import json
import subprocess
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

import config


def _evidence_run_dir(label: str) -> Path:
    ts = datetime.now().strftime("%Y%m%d-%H%M%S")
    safe = "".join(c for c in label if c.isalnum() or c in "-_")
    d = config.EVIDENCE_DIR / f"{ts}-{safe}"
    d.mkdir(parents=True, exist_ok=True)
    return d


def guard_target(target: str) -> None:
    """Allow loopback, container/service names, and PRIVATE / host-only
    addresses (so a Kali-vs-server demo can cross a contained network). Refuse
    anything that resolves to a public host. Combined with the live egress
    probe, this keeps the attack inside the sandbox without pinning you to
    127.0.0.1 on camera."""
    raw = (target or "").strip()
    host = urlparse(raw).hostname if "://" in raw else raw.split("/")[0].split(":")[0]
    h = (host or "").lower()

    if h in ("localhost", "::1") or h.endswith(".local"):
        return
    try:
        ip = ipaddress.ip_address(h)
    except ValueError:
        # Bare hostname with no dots = internal container/service name, allowed.
        if "." not in h:
            return
        raise ValueError(
            f"Refused: '{target}' looks like a public host. The console only "
            "attacks the local sandbox (loopback or a private/host-only network)."
        )
    if ip.is_loopback or ip.is_private or ip.is_link_local:
        return
    raise ValueError(
        f"Refused: '{target}' is a public address. The console only attacks the "
        "local sandbox (loopback or a private/host-only network)."
    )


def stream_command(argv, cwd, label, meta=None):
    """Generator yielding dicts: start / line / end. Tees to evidence/run.log."""
    run_dir = _evidence_run_dir(label)
    logf = (run_dir / "run.log").open("w", encoding="utf-8")

    header = {
        "type": "start",
        "label": label,
        "argv": argv,
        "cwd": str(cwd),
        "run_dir": str(run_dir),
        "ts": datetime.now().isoformat(timespec="seconds"),
        "meta": meta or {},
    }
    logf.write(f"[console] {header['ts']}  {' '.join(argv)}  (cwd={cwd})\n")
    logf.flush()
    yield header

    try:
        proc = subprocess.Popen(
            argv,
            cwd=str(cwd),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
    except FileNotFoundError as e:
        msg = f"[console] cannot launch: {e}"
        logf.write(msg + "\n")
        logf.close()
        yield {"type": "line", "text": msg}
        yield {"type": "end", "code": 127, "run_dir": str(run_dir)}
        return

    for line in proc.stdout:
        line = line.rstrip("\n")
        logf.write(line + "\n")
        logf.flush()
        yield {"type": "line", "text": line}

    code = proc.wait()
    logf.write(f"[console] exit={code}\n")
    logf.close()
    yield {"type": "end", "code": code, "run_dir": str(run_dir)}
