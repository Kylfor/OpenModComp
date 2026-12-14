# OpenModComp

**OpenModComp** is a zero-build, modular web studio for building **OpenMC** Monte Carlo particle transport input files (`model.py`) with a **live autorun 2D & 3D CSG geometry visualizer**.

**Live App:** https://kylfor.github.io/OpenModComp/

## Features

- **Modular OpenMC Component Builder:**
  - **Geometry Shapes:** Finite Cylinder (`openmc.ZCylinder` + `ZPlane`), Cylindrical Shell, Rectangular Box (`openmc.model.RectangularPrism`), Sphere (`openmc.Sphere`), Spherical Shell, Hexagonal Prism (`openmc.model.HexagonalPrism`), Truncated Cone / Frustum (`openmc.Cone`), and Custom CSG Boolean expressions.
  - **Materials & Custom Hex Colors:** Define `openmc.Material` mixtures using nuclides (`add_nuclide`) or natural elements (`add_element`), $S(\alpha,\beta)$ thermal scattering (`add_s_alpha_beta`), temperature, opacity, and custom **#RRGGBB hex colors** (automatically synced across 2D slices, 3D WebGL meshes, and `openmc.Plots` RGB tuples). Includes a curated nuclear materials library (Light Water, Heavy Water, LEU UO₂, Zircaloy-4, SS-304, Incoloy 800, Reactor Graphite, B₄C, Al-6061, Beryllium, Lead, Concrete, Dry Air).
  - **2D Lattices (`openmc.RectLattice`):** Interactive click-to-paint `N × M` pin/cell lattice builder.
  - **Settings & Source (`openmc.Settings`, `openmc.IndependentSource`):** Clean separation of `eigenvalue` ($k_{\text{eff}}$ + Shannon entropy mesh) and `fixed source` modes, spatial/energy distributions, plus a built-in **MCNP `SI/SP` to OpenMC `Tabular` density converter**.
  - **Tallies (`openmc.Tally`):** Modular cell, material, mesh, and energy-group filters with reaction scores.
- **Autorun 2D + 3D Geometry Visualizer:**
  - **2D CSG Cross-Section:** High-DPI `XY`, `XZ`, and `YZ` slices with live cursor coordinate/cell/material inspector, zoom/pan, source overlay, magenta **cell-overlap detection**, and PNG export.
  - **3D Interactive WebGL Viewport:** Powered by Three.js (`OrbitControls`), featuring Solid / X-Ray / Wireframe modes, **real-time X/Y/Z cutaway clipping planes**, camera presets, click-to-inspect, and live volume/mass readouts.
- **OpenMC Documentation Reference:** Built-in searchable module reference linking directly to [docs.openmc.org](https://docs.openmc.org/en/stable/).
- **Export & Project Persistence:** Instant Python `model.py` copy/download, JSON project save/load, Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), and dark/light themes.

## Local Usage

Serve the folder with any static HTTP server (required for ES modules):

```bash
python -m http.server 8765
```

Then open `http://localhost:8765` in your browser.
