# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Computational students learning OpenMC constructive solid geometry (CSG) and nuclear/radiation-transport professionals who want to build, inspect, and verify OpenMC models rapidly in a browser.

## Product Purpose

OpenModComp enables users to assemble modular OpenMC input files (`model.py`)—choosing CSG shapes, materials with custom hex colors, lattices, settings/sources, and tallies—while seeing real-time autorun 2D cross-sections, interactive 3D WebGL geometry with cutaways, validation checks, and live Python output.

## Positioning

A zero-install, zero-build browser studio combining modular OpenMC Python generation with instant autorun 2D/3D CSG visualization, material hex-to-RGB synchronization, and inline official `docs.openmc.org` module references.

## Operating Context

Used on desktop browsers (local static server or GitHub Pages at `https://kylfor.github.io/OpenModComp/`) as a pre-simulation geometry/input authoring and visual verification workbench before running OpenMC on a workstation or cluster.

## Capabilities and Constraints

- Zero-build static HTML/CSS/ES6 Modules web app hosted on GitHub Pages (`Kylfor/OpenModComp`).
- Strict separation from any confidential reactor/facility datasets; ships only a blank canvas default and standard public OpenMC textbook presets.
- Real-time autorun pipeline updating 2D CSG slices (`XY`/`XZ`/`YZ`), 3D WebGL meshes (Three.js CDN), `model.py`, and overlap/boundary validation on every edit.
- Custom `#RRGGBB` material hex colors synced across 2D, 3D, and `openmc.Plot.colors`.

## Brand Commitments

- Name: **OpenModComp**
- Voice: Precise, technical, accessible to computational students and professionals alike.

## Evidence on Hand

- Live application files in `index.html`, `styles.css`, and `js/` (`openmcCatalog.js`, `state.js`, `presets.js`, `csgEngine.js`, `viewer2d.js`, `viewer3d.js`, `codeGenerator.js`, `ui.js`, `app.js`).
- Standard public textbook presets (PWR Fuel Pin Cell, 3×3 Fuel Assembly Lattice, Godiva Bare HEU Sphere, Fixed-Source Shielded Capsule).

## Product Principles

- Instant visual feedback: every parameter or material color edit updates 2D, 3D, and Python output automatically.
- Fidelity to OpenMC Python API conventions (`openmc.Model`, `RectLattice`, `IndependentSource`, `Tally`) with direct `docs.openmc.org` links.
- Zero-install portability: works directly from static hosting with no build step or server backend required.
