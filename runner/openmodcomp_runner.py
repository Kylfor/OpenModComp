#!/usr/bin/env python3
"""
OpenModComp Local Runner Bridge (Zero External Dependencies)
============================================================
Connects the OpenModComp web app (https://kylfor.github.io/OpenModComp/)
to your local OpenMC installation using 100% of your local CPU cores and
local ENDF/B HDF5 cross-section libraries.

Usage:
    python openmodcomp_runner.py
    python openmodcomp_runner.py --port 8765 --workdir ./openmodcomp_runs

Security:
    - Binds strictly to 127.0.0.1 (localhost only).
    - Restricts CORS to https://kylfor.github.io and localhost origins.
    - Requires a session pairing token for all execution endpoints.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import platform
import queue
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ALLOWED_ORIGIN_RE = re.compile(
    r"^(https://kylfor\.github\.io|http://localhost(:\d+)?|http://127\.0\.0\.1(:\d+)?)$"
)
# Matches OpenMC eigenvalue batch lines, e.g.:
#   10/1    1.01234    1.00512 +/- 0.00231
BATCH_LINE_RE = re.compile(
    r"^\s*(\d+)/\d+\s+([0-9]+\.[0-9]+)(?:\s+([0-9]+\.[0-9]+)\s*\+/-\s*([0-9]+\.[0-9]+))?"
)


def detect_openmc_env() -> dict:
    info = {
        "openmc_installed": False,
        "openmc_version": None,
        "openmc_exe": shutil.which("openmc"),
        "python_version": platform.python_version(),
        "platform": platform.system(),
        "cpu_count": os.cpu_count() or 1,
        "cross_sections_env": os.environ.get("OPENMC_CROSS_SECTIONS", ""),
        "cross_sections_exists": False,
    }
    xs = info["cross_sections_env"]
    if xs and os.path.isfile(xs):
        info["cross_sections_exists"] = True

    try:
        import openmc  # type: ignore
        info["openmc_installed"] = True
        info["openmc_version"] = getattr(openmc, "__version__", "unknown")
    except Exception:
        pass
    return info


class JobManager:
    def __init__(self, base_workdir: Path):
        self.base_workdir = base_workdir
        self.base_workdir.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.jobs: dict[str, dict] = {}
        self.active_proc: subprocess.Popen | None = None
        self.active_job_id: str | None = None

    def is_running(self) -> bool:
        with self.lock:
            return self.active_proc is not None and self.active_proc.poll() is None

    def start_job(self, code: str, mode: str = "run", threads: int = 0) -> dict:
        with self.lock:
            if self.active_proc is not None and self.active_proc.poll() is None:
                raise RuntimeError("A simulation is already running. Cancel it first.")

            job_id = f"run_{time.strftime('%Y%m%d_%H%M%S')}_{secrets.token_hex(3)}"
            job_dir = self.base_workdir / job_id
            job_dir.mkdir(parents=True, exist_ok=True)

            # Ensure model.py exports model.xml cleanly without auto-calling model.run()
            # (we invoke `openmc` directly so we can pass -s threads, --geometry-debug, or --plot)
            patched_code = re.sub(r"^\s*model\.run\s*\(.*\)\s*$", "# model.run() invoked by runner", code, flags=re.MULTILINE)
            model_py = job_dir / "model.py"
            model_py.write_text(patched_code, encoding="utf-8")

            q: queue.Queue = queue.Queue()
            job = {
                "id": job_id,
                "mode": mode,
                "threads": max(0, int(threads or 0)),
                "dir": str(job_dir),
                "queue": q,
                "history": [],
                "done": False,
                "returncode": None,
            }
            self.jobs[job_id] = job
            self.active_job_id = job_id

        t = threading.Thread(target=self._run_worker, args=(job,), daemon=True)
        t.start()
        return {"job_id": job_id, "workdir": str(job_dir), "mode": mode}

    def _emit(self, job: dict, event: str, payload: dict) -> None:
        item = (event, payload)
        job["history"].append(item)
        job["queue"].put(item)

    def _stream_subprocess(self, job: dict, cmd: list[str], cwd: str) -> int:
        self._emit(job, "log", {"text": f"$ {' '.join(cmd)}", "kind": "cmd"})
        proc = subprocess.Popen(
            cmd,
            cwd=cwd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            env=os.environ.copy(),
        )
        with self.lock:
            self.active_proc = proc

        assert proc.stdout is not None
        for raw_line in proc.stdout:
            line = raw_line.rstrip("\r\n")
            self._emit(job, "log", {"text": line, "kind": "stdout"})
            m = BATCH_LINE_RE.match(line)
            if m:
                self._emit(job, "batch", {
                    "batch": int(m.group(1)),
                    "k_batch": float(m.group(2)),
                    "k_comb": float(m.group(3)) if m.group(3) else None,
                    "k_std": float(m.group(4)) if m.group(4) else None,
                })
        return proc.wait()

    def _extract_statepoint(self, job_dir: str) -> dict | None:
        sps = sorted(glob.glob(os.path.join(job_dir, "statepoint.*.h5")))
        if not sps:
            return None
        latest_sp = sps[-1]
        try:
            import openmc  # type: ignore
            with openmc.StatePoint(latest_sp) as sp:
                out: dict = {
                    "statepoint": os.path.basename(latest_sp),
                    "run_mode": getattr(sp, "run_mode", None),
                    "n_batches": int(getattr(sp, "n_batches", 0)),
                    "n_particles": int(getattr(sp, "n_particles", 0)),
                    "tallies": [],
                }
                if getattr(sp, "run_mode", "") == "eigenvalue" and getattr(sp, "keff", None) is not None:
                    out["keff"] = {
                        "nominal": float(sp.keff.nominal_value),
                        "std_dev": float(sp.keff.std_dev),
                    }
                for t in sp.tallies.values():
                    mean = t.mean.flatten()
                    std = t.std_dev.flatten()
                    out["tallies"].append({
                        "id": int(t.id),
                        "name": t.name or f"Tally {t.id}",
                        "scores": list(t.scores),
                        "mean_sum": float(mean.sum()),
                        "mean_max": float(mean.max()) if len(mean) else 0.0,
                        "std_max": float(std.max()) if len(std) else 0.0,
                        "n_bins": int(len(mean)),
                    })
                return out
        except Exception as exc:
            return {"statepoint": os.path.basename(latest_sp), "parse_error": str(exc)}

    def _run_worker(self, job: dict) -> None:
        t0 = time.time()
        cwd = job["dir"]
        mode = job["mode"]
        try:
            self._emit(job, "status", {"state": "running", "stage": "export_xml"})
            rc = self._stream_subprocess(job, [sys.executable, "model.py"], cwd)
            if rc != 0:
                self._emit(job, "status", {"state": "error", "message": f"model.py exited with code {rc}"})
                job["returncode"] = rc
                return

            openmc_exe = shutil.which("openmc")
            if not openmc_exe:
                self._emit(job, "log", {
                    "text": "ERROR: 'openmc' executable not found in PATH. Activate your OpenMC conda/WSL environment and restart openmodcomp_runner.py.",
                    "kind": "error",
                })
                self._emit(job, "status", {"state": "error", "message": "openmc executable not found in PATH"})
                job["returncode"] = 127
                return

            if mode == "geometry-debug":
                cmd = [openmc_exe, "--geometry-debug"]
            elif mode == "plot":
                cmd = [openmc_exe, "--plot"]
            else:
                cmd = [openmc_exe]
                if job["threads"] > 0:
                    cmd.extend(["-s", str(job["threads"])])

            self._emit(job, "status", {"state": "running", "stage": mode})
            rc = self._stream_subprocess(job, cmd, cwd)
            job["returncode"] = rc
            elapsed = round(time.time() - t0, 2)

            if rc == 0:
                summary = self._extract_statepoint(cwd) if mode == "run" else None
                self._emit(job, "result", {
                    "elapsed_sec": elapsed,
                    "workdir": cwd,
                    "mode": mode,
                    "summary": summary,
                })
                self._emit(job, "status", {"state": "completed", "elapsed_sec": elapsed})
            else:
                self._emit(job, "status", {"state": "error", "message": f"openmc exited with code {rc}", "elapsed_sec": elapsed})
        except Exception as exc:
            self._emit(job, "log", {"text": f"Runner exception: {exc}", "kind": "error"})
            self._emit(job, "status", {"state": "error", "message": str(exc)})
        finally:
            with self.lock:
                self.active_proc = None
                self.active_job_id = None
                job["done"] = True
            self._emit(job, "done", {"returncode": job["returncode"]})

    def cancel_active(self) -> bool:
        with self.lock:
            if self.active_proc is not None and self.active_proc.poll() is None:
                self.active_proc.terminate()
                return True
            return False


def make_handler(manager: JobManager, token: str):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            # Keep terminal output clean
            pass

        def _send_cors(self):
            origin = self.headers.get("Origin", "")
            if ALLOWED_ORIGIN_RE.match(origin):
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-OpenModComp-Token")

        def _send_json(self, status: int, obj: dict):
            raw = json.dumps(obj).encode("utf-8")
            self.send_response(status)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _check_token(self, query_token: str | None = None) -> bool:
            provided = self.headers.get("X-OpenModComp-Token") or query_token or ""
            return secrets.compare_digest(provided.strip(), token)

        def do_OPTIONS(self):
            self.send_response(204)
            self._send_cors()
            self.end_headers()

        def do_GET(self):
            parsed = urlparse(self.path)
            qs = parse_qs(parsed.query)
            qtok = qs.get("token", [None])[0]

            if parsed.path == "/health":
                env = detect_openmc_env()
                env["ok"] = True
                env["running"] = manager.is_running()
                env["paired"] = self._check_token(qtok)
                self._send_json(200, env)
                return

            if parsed.path.startswith("/stream/"):
                if not self._check_token(qtok):
                    self._send_json(401, {"error": "Invalid or missing pairing token"})
                    return
                job_id = parsed.path.split("/stream/", 1)[1]
                job = manager.jobs.get(job_id)
                if not job:
                    self._send_json(404, {"error": "Job not found"})
                    return

                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "keep-alive")
                self.end_headers()

                idx = 0
                try:
                    while True:
                        while idx < len(job["history"]):
                            ev, payload = job["history"][idx]
                            idx += 1
                            msg = f"event: {ev}\ndata: {json.dumps(payload)}\n\n".encode("utf-8")
                            self.wfile.write(msg)
                            self.wfile.flush()
                            if ev == "done":
                                return
                        if job["done"] and idx >= len(job["history"]):
                            return
                        try:
                            job["queue"].get(timeout=0.5)
                        except queue.Empty:
                            self.wfile.write(b": keepalive\n\n")
                            self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError):
                    return

            self._send_json(404, {"error": "Not found"})

        def do_POST(self):
            parsed = urlparse(self.path)
            if not self._check_token():
                self._send_json(401, {"error": "Invalid or missing X-OpenModComp-Token"})
                return

            length = int(self.headers.get("Content-Length", "0") or 0)
            body = self.rfile.read(length) if length > 0 else b"{}"
            try:
                data = json.loads(body.decode("utf-8"))
            except Exception:
                self._send_json(400, {"error": "Invalid JSON body"})
                return

            if parsed.path == "/run":
                code = str(data.get("code", ""))
                mode = str(data.get("mode", "run"))
                threads = int(data.get("threads", 0) or 0)
                if not code.strip():
                    self._send_json(400, {"error": "Empty model.py code"})
                    return
                if mode not in ("run", "geometry-debug", "plot"):
                    self._send_json(400, {"error": f"Unsupported mode: {mode}"})
                    return
                try:
                    info = manager.start_job(code, mode=mode, threads=threads)
                    self._send_json(200, info)
                except RuntimeError as exc:
                    self._send_json(409, {"error": str(exc)})
                return

            if parsed.path == "/cancel":
                cancelled = manager.cancel_active()
                self._send_json(200, {"cancelled": cancelled})
                return

            self._send_json(404, {"error": "Not found"})

    return Handler


def main():
    parser = argparse.ArgumentParser(description="OpenModComp Local OpenMC Runner Bridge")
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Bind host (default: 127.0.0.1; use 0.0.0.0 inside Docker with -p 127.0.0.1:8765:8765)")
    parser.add_argument("--port", type=int, default=8765, help="Local port (default: 8765)")
    parser.add_argument("--workdir", type=str, default="./openmodcomp_runs", help="Directory for run workspaces")
    parser.add_argument("--token", type=str, default="", help="Custom pairing token (default: auto-generated)")
    args = parser.parse_args()

    token = args.token.strip() or f"omc_{secrets.token_hex(6)}"
    env = detect_openmc_env()
    manager = JobManager(Path(args.workdir).resolve())
    server = ThreadingHTTPServer((args.host, args.port), make_handler(manager, token))

    print("=" * 68)
    print("  OpenModComp Local Runner Bridge")
    print("=" * 68)
    print(f"  Endpoint : http://127.0.0.1:{args.port}  (bound to {args.host}:{args.port})")
    print(f"  Token    : {token}")
    print(f"  OpenMC   : {env['openmc_version'] or 'NOT FOUND in current env'} ({env['cpu_count']} CPU threads)")
    print(f"  XS Lib   : {env['cross_sections_env'] or 'OPENMC_CROSS_SECTIONS not set'}")
    print(f"  Workdir  : {manager.base_workdir}")
    print("-" * 68)
    print("  Paste the Token into OpenModComp -> RUN tab -> Local Runner.")
    print("  Press Ctrl+C to stop.")
    print("=" * 68)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down OpenModComp Local Runner...")
        manager.cancel_active()
        server.shutdown()


if __name__ == "__main__":
    main()
