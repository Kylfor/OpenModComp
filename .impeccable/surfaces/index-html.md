---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

## Direction contract

### THESIS
OpenModComp is a daylight-first **Bauhaus Drafting Atlas** for OpenMC nuclear engineering: a dark architectural L-frame (deep slate-navy `#0F2036` top command bar seamlessly joined to a deep cobalt `#18314F` module rail) framing a warm vellum drafting stage (`#F4F1EA`) where crisp white bordered 2D & 3D geometry plates dominate, accented with intentional pastel module surfaces (peach, sky, mint, butter, lavender) and a collapsible live `model.py` drawer.

### OWN-WORLD
- **Ground & Frame**: Deep architectural navy-slate top bar (`#0F2036`, 54px) + deep cobalt left module rail (`#18314F`, 68px) framing a warm vellum workspace (`#F4F1EA`) and parchment inspector (`#FAF8F3`).
- **Typography**: `IBM Plex Sans` for crisp engineering UI & labels; `JetBrains Mono` with `tabular-nums` for coordinates, dimensions, OpenMC class tags, and live Python code.
- **Pastel Accent System**: Soft Peach (`#FDE8E1`), Soft Sky (`#E0F2FE`), Soft Mint (`#DCFCE7`), Soft Butter (`#FEF3C7`), Soft Lavender (`#EDE9FE`), and Soft Rose (`#FCE7F3`) paired with high-contrast deep ink text (`>= 7:1` WCAG AAA/AA) for shape tiles, module pills, plate headers, and status tags, anchored by vermilion `#E04F2F` for primary actions and active rail selection.
- **Viewport Plates**: Twin bordered `#FFFFFF` plates (`1.5px solid #18314F`, `10px` radius) for 2D CSG cross-section and 3D WebGL cutaway, with subtle pastel-tinted plate headers and clean light drafting canvases so custom material hex colors read with full fidelity.

### STORY
Students and nuclear engineers open OpenModComp straight into an active 2D + 3D geometry drafting table—never a marketing hero or a dark-navy dashboard—where clicking any pastel CSG shape tile or tweaking a material hex swatch immediately updates both the 2D slice and 3D cutaway in milliseconds, while the live `model.py` script stays one click away in a collapsible bottom drawer.

### FIRST VIEWPORT
At `1440×900`, the viewport allocates 54px to the dark command bar (brand, preset selector, autorun status pill, view switcher `2D + 3D / 2D / 3D`, Undo/Redo, JSON save/load, Download `model.py`), 68px to the vertical cobalt module rail (`Geo`, `Mat`, `Grid`, `Src`, `Tally`, `Docs`), 310px to the scrollable parchment inspector, ~1060px to the twin 2D & 3D bordered plates (plus a floating `▲ Live model.py` drawer trigger), and 36px to the bottom validation & material swatch status strip.

### FORM
- Reference seed: `seed:4c1ec458747dccc7`
- Layout grammar: Fixed `100vh` studio shell (`grid-template-columns: 68px 310px 1fr`), collapsible bottom `model.py` code drawer (`0px` collapsed, `300px` expanded, resizable/toggleable), responsive mobile drawer/stacking below `1024px`.
- Guardrails kept from dealt challengers: crisp bordered viewport plates (`1.5px solid #18314F`) and zero double-labeling on controls or headers.

### FINISH
Zero generic dark-navy AI dashboard chrome, full WCAG AA contrast on every pastel badge and dark-header control, harmonized light drafting backgrounds in both `viewer2d.js` and `viewer3d.js`, 100% preservation of all OpenMC CSG shapes, hex materials, lattices, settings, tallies, docs, undo/redo, JSON save/load, and export validation guards, verified live in a real browser at desktop and mobile viewports.
