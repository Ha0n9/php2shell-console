"""
Configuration for the PHP2Shell Lab Console backend.

Everything is overridable via environment variables so you do not have to
touch code. Defaults assume the public repo `ikow/php2shell-poc` cloned at
~/php2shell-poc and the lab exposed on loopback.

This console NEVER ships exploit code. It only launches the scripts that
already exist inside the public PoC repo and streams their real output.
"""
import os
from pathlib import Path

# Path to the PUBLIC PoC repo you cloned (ikow/php2shell-poc).
POC_REPO = Path(os.environ.get("PHP2SHELL_POC", str(Path.home() / "php2shell-poc")))

# Lab endpoints (loopback only, inside your VM).
LAB_BASE_URL = os.environ.get("PHP2SHELL_LAB_URL", "http://127.0.0.1:18082")   # PHP 8.2.34, vulnerable
PATCHED_URL = os.environ.get("PHP2SHELL_PATCHED_URL", "http://127.0.0.1:18085")  # PHP 8.2.35, patched
LAB_OOM_HOST = os.environ.get("PHP2SHELL_OOM_HOST", "127.0.0.1")
LAB_OOM_PORT = int(os.environ.get("PHP2SHELL_OOM_PORT", "18082"))

# Where the console saves real run logs (your report evidence).
EVIDENCE_DIR = Path(os.environ.get("PHP2SHELL_EVIDENCE", str(Path.cwd() / "evidence")))
EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

# Detection logs to tail (may not exist until you wire them up; that is fine,
# the console just shows an empty list, it does not invent alerts).
MODSEC_LOG = os.environ.get("PHP2SHELL_MODSEC_LOG", str(POC_REPO / "lab" / "logs" / "modsec_audit.log"))
SURICATA_LOG = os.environ.get("PHP2SHELL_SURICATA_LOG", str(POC_REPO / "lab" / "logs" / "fast.log"))

# Only these commands may be handed to the public chain PoC from this console.
# This is a teaching console, not an attack tool: proof-of-RCE commands only.
# If you need another harmless proof command, add it here on purpose.
ALLOWED_COMMANDS = {
    "id": "id",
    "whoami": "whoami",
    "hostname": "hostname",
    "uname -a": "uname -a",
    "php -v": "php -v",
}

# Verify scripts from the public repo. Adjust the right-hand paths if the repo
# names them differently (the console surfaces the exact argv it runs, so a
# wrong path shows up immediately as "cannot launch").
VERIFY_SCRIPTS = {
    "session_injection": "poc/verify_session_injection.py",
    "handler_mismatch": "poc/verify_handler_mismatch.py",
    "fpm_stale_state": "poc/verify_fpm_stale_state.py",
    "oom_trigger": "poc/verify_oom_trigger.py",
}

VERIFY_LABELS = {
    "session_injection": "Session upload_progress injection reachable",
    "handler_mismatch": "PHP handler mismatch (nginx vs fpm)",
    "fpm_stale_state": "FPM worker stale global state (UAF condition)",
    "oom_trigger": "OOM path reaches invalid Zend state",
}

# Public exploit chains in the repo. The console only invokes them; it does not
# contain their logic.
CHAINS = {
    "chain_a": "exploit/chain_a_session_lfi.py",
    "chain_c": "exploit/chain_c_mismatch_rce.py",
}

LOOPBACK_MARKERS = ("127.", "::1", "localhost", "0.0.0.0")

# Sandbox target (the victim) lifecycle. The console controls the PUBLIC lab's
# compose; it does not define or ship the vulnerable target itself.
LAB_DIR = Path(os.environ.get("PHP2SHELL_LAB_DIR", str(POC_REPO / "lab")))
COMPOSE_BASE = os.environ.get("PHP2SHELL_COMPOSE_BASE", "docker-compose.yml")
COMPOSE_ISOLATION = os.environ.get("PHP2SHELL_COMPOSE_ISOLATION", "compose.isolation.override.yml")
