# Recording runbook: Kali vs server attack demo

Goal: record a clean simulated attack from a Kali attacker onto a victim
server, inside an offline sandbox, for your submission video.

## Topology

```
  ATTACKER (Kali VM)                        VICTIM ("the server")
  +--------------------------+              +--------------------------+
  |  PHP2Shell Lab Console   |              |  nginx :80  -> php-fpm   |
  |  + public PoC scripts    |  host-only   |  apache mod_php          |
  |  (ikow/php2shell-poc)    | -----------> |  vulnerable PHP build     |
  |  192.168.56.1            |   network    |  192.168.56.10            |
  +--------------------------+              +--------------------------+
            no internet (egress probe proves it)
```

Everything can live in ONE Kali VM (attacker scripts + victim containers). To
make it read as two boxes on camera, bind the victim to the VM's host-only
interface and attack that IP instead of 127.0.0.1. True two-VM is optional
(see bottom), skip it if you are short on time.

## One-time setup for the two-box look

1. VirtualBox, File, Host Network Manager, create a host-only net if you have
   none. Note its range (usually 192.168.56.0/24, host is .1).
2. VM, Settings, Network: keep Adapter 1 on Host-Only (your isolation). Note
   the VM's host-only IP: `ip -4 addr show | grep 192.168.56`.
3. Publish the victim on that IP, not just loopback. In the lab compose (or the
   isolation override), make the web port bind to the host-only IP, for example
   `192.168.56.10:18080:80`. If the repo binds to `127.0.0.1` only, change that
   one mapping. Boot it from the console Target tab.
4. Point the console at the server over the network:
   ```bash
   export PHP2SHELL_LAB_URL="http://192.168.56.10:18080"
   ```
   Restart the backend. The guard allows private/host-only IPs, so this works,
   but it still refuses any public host.

Now the console (attacker) talks to the server over a real, contained network.

## Pre-record checklist (30 seconds, do it before you hit record)

- Header badge shows green ISOLATED. If it is red, you still have internet,
  switch to Host-Only. This is your ethics proof, get it on screen.
- Target tab: victim services show running.
- Do ONE dry run of the Verify ladder so you know it passes today. Memory bugs
  are timing dependent, you want to know the state before the camera is on.

## Shot list (about 4 to 6 minutes)

Drive the console live, it looks better on video than a raw terminal. Narrate
each beat.

1. **Intro + scope (20s).** Say what the CVEs are (CVE-2026-109618 /
   CVE-2026-109619, PHP core use-after-free, pre-auth RCE) and that this is a
   public PoC in an offline sandbox. Show the Lab status tab: ISOLATED badge,
   repo commit hash.

2. **The two boxes (20s).** Target tab: boot the victim, show the container
   table going green. Say "this is the server, 192.168.56.10". Show the Kali
   side is a separate IP.

3. **Recon / verify (60s).** Verify ladder: run the four checks against the
   server. Narrate each PASS as "the fault condition is reachable". This is
   your guaranteed evidence, it does not depend on luck.

4. **The attack (60 to 90s).** Chain runner: pick a chain, command `id`, Run.
   Narrate the request going to the server. If a clean result comes back, show
   it. If it does not land cleanly, say so plainly and move on, the next beat
   covers why.

5. **Honesty beat / Limitations (30s).** State on camera that memory-corruption
   RCE is non-deterministic (heap, allocator, build), so a clean shell is not
   guaranteed per run, and that reproducing the fault condition plus analysis is
   the substance. This is critical-analysis points, not a weakness.

6. **Reset (10s).** Target tab: Reset, so the next part starts from a clean
   victim.

7. **Defense A/B (60 to 90s).** Defense tab: run the same chain on the baseline
   (left), then Apply defense overlay, run again (right). Show the difference
   and the live detection alerts. This is your strongest, most reliable finish.

8. **Evidence (15s).** Evidence tab: show that every run was logged with argv,
   timestamp and full output. Say these are attached to the report.

## Do not fake it

Record the real runs. A chain that does not land, shown honestly with good
root-cause and defense analysis, scores better than a staged shell, and a
staged result is academic dishonesty. The verify ladder and the defense A/B
are the parts that reliably demo, lean the video on those.

## Optional: true two VMs

If you want genuinely separate machines: run the victim containers in a second
small VM (any Linux + docker) on the same host-only net at 192.168.56.10, keep
Kali as attacker at 192.168.56.1, and set PHP2SHELL_LAB_URL to the victim VM.
More realistic, more setup. Not worth it if the deadline is tonight.
