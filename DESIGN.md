# OpenModComp Design System — Variant 2C: Wayfinding Industrial Instrument (Periwinkle Iris & Midnight)

## Aesthetic Direction
OpenModComp is a precision **Wayfinding Industrial Instrument** built with **strictly `0px` square architectural geometry** throughout — zero rounded rectangles, zero pills, zero floating glass overlays, and zero two-column card grids:
- **Midnight Indigo Chrome**: A 50px deep midnight-indigo command bar (`#0F1422`) joined to a 64px vertical pictogram rail (`GEO`, `MAT`, `GRID`, `SIM`, `TALLY`, `DOCS`).
- **Signature Periwinkle Iris Accent**: Crisp pastel-periwinkle (`#A5B4FC` with stark `#0F1422` ink, **9.4:1 WCAG AAA**) is reserved strictly for three wayfinding landmarks: the active vertical rail square, the top-right `Download .py` block, and the left toggle block on the docked dark `model.py` bar.
- **Single-Column Hairline-Ruled Outliner**: `CSG PRIMITIVES` and `ACTIVE CELLS` are clean, full-width single-column lists separated by `1px` architectural hairlines, with soft pastel lavender (`#E8E6FC`) highlighting hovered/active rows.
- **Monumental White Viewports**: Twin sharp `#FFFFFF` 2D CSG and 3D WebGL viewports separated by a `1px` ink rule, with stark white headers and sharp `1px solid #0F1422` square toggles (`XY | XZ | YZ`, `Solid | X-Ray | Wire`).

## Color Tokens

| Token | Daylight | Dark Mode | Role |
|---|---|---|---|
| `--top-bg` / `--rail-bg` | `#0F1422` | `#090D17` | Command bar & vertical pictogram rail |
| `--accent` / `--accent-ink` | `#A5B4FC` / `#0F1422` | `#A5B4FC` / `#090D17` | Active rail square, `Download .py`, `model.py` index block |
| `--wash` / `--wash-ink` | `#E8E6FC` / `#1E1B4B` | `#222947` / `#E0E7FF` | Active/hovered single-column row & contextual help blocks |
| `--bg` / `--bg-elev` | `#F5F6FA` | `#0F1420` / `#131929` | Inspector ground |
| `--bg-pane` | `#FFFFFF` | `#171E30` | 2D/3D viewport plates & hairline cell rows |
| `--border-ink` | `#0F1422` | `#4B5A82` | Primary `1px` structural rules & square toggle frames |
| `--code-bar` / `--code-bg` | `#161C2E` / `#0D1220` | `#0C111D` / `#090D17` | Docked `model.py` bar & syntax-highlighted editor |

## Typography & Geometry Discipline
- **Border Radius**: `0px` globally (`*, *::before, *::after { border-radius: 0; }`).
- **UI & Headings**: `IBM Plex Sans` (`400 / 500 / 600 / 700`), `13px` base, uppercase `12px` section headers (`0.05–0.06em` tracking).
- **Technical Data & Code**: `JetBrains Mono` (`tabular-nums`) for right-aligned OpenMC classes (`ZCylinder`, `RectPrism`, `Sphere`, `HexPrism`, `CylShell`, `SphShell`, `ZCone`, `Boolean`), coordinates, dimensions, and live `model.py`.
- **Iconography**: Uniform `1.8px–2.1px` monochrome inline SVGs across all CSG list rows, rail tabs, and card controls (zero Unicode glyph icons).
