# OpenModComp Local Runner Bridge

Run OpenMC simulations directly from the [OpenModComp](https://kylfor.github.io/OpenModComp/) web app using your local machine's CPU cores (OpenMP) and local ENDF/B HDF5 cross-section library — with **zero extra Python dependencies**.

## Quick Start (Linux, macOS, or Windows WSL2)

1. Activate the environment where OpenMC is installed:
   ```bash
   conda activate openmc-env
   ```
2. Start the local bridge:
   ```bash
   python openmodcomp_runner.py
   ```
3. Copy the printed **Token** (e.g. `omc_7f9a2b4c1d8e`) into OpenModComp → **RUN** tab → **Local Runner Bridge**, then click **Connect**.
4. Click **Run OpenMC**, **Geometry Debug**, or **Generate Plots** to stream live batch output, $k_{\text{eff}}$ convergence, and `statepoint.*.h5` tally summaries directly into the browser.

## Quick Start (Docker on Windows / macOS / Linux)

If OpenMC runs inside a Docker container, expose port `8765` to localhost (`-p 127.0.0.1:8765:8765`) and pass `--host 0.0.0.0` inside the container:

```bash
docker run -it --rm \
  -p 127.0.0.1:8765:8765 \
  -v "$(pwd)/openmodcomp_runner.py:/work/openmodcomp_runner.py:ro" \
  -v "$(pwd)/openmodcomp_runs:/work/runs" \
  <your-openmc-image> \
  python /work/openmodcomp_runner.py --host 0.0.0.0 --port 8765 --workdir /work/runs
```

Then copy the printed **Token** into OpenModComp → **RUN** tab → **Local Runner Bridge** (`http://127.0.0.1:8765`) and click **Connect / Test**.

## Security Model
- Binds strictly to `127.0.0.1` (localhost only).
- Restricts CORS to `https://kylfor.github.io` and `localhost` origins.
- Requires the per-session pairing token (`X-OpenModComp-Token`) for all `/run`, `/cancel`, and `/stream` requests.
