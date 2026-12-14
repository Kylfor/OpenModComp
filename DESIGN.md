# OpenModComp Design System — Architectural Drafting Studio

## Aesthetic Direction
OpenModComp is an engineered **Architectural Drafting Studio** for computational nuclear modeling (`OpenMC`):
- **Dark Architectural L-Frame**: A 50px deep ink-navy command bar (`#0F1E30`) joined cleanly to a 64px deep cobalt module rail (`#162942`), anchoring workspace controls without turning the canvases dark.
- **Flush Hairline Panes (Zero Nested-Card Soup)**: The 2D CSG cross-section, 3D WebGL viewport, docked `model.py` drawer bar, and bottom status strip sit as full-bleed architectural surfaces separated by `1px` hairlines (`#CFD9E6`), maximizing canvas area and eliminating floating glass overlays, pill clutter, and drop-shadow boxes.
- **Disciplined Pastel Washes**: Rather than rainbow badge confetti, four calm architectural pastel washes organize functional domains while preserving exact user-chosen material hex color fidelity on the `#FFFFFF` drafting canvases.
- **Uniform Iconography**: All UI controls use authored `1.8px–2.1px` stroke inline SVGs (never Unicode arrows or symbols).

## Color Tokens

### Structural Frame & Grounds
| Token | Daylight | Dark Mode | Role |
|---|---|---|---|
| `--top-bg` | `#0F1E30` | `#0A111C` | 50px top command header |
| `--rail-bg` | `#162942` | `#101928` | 64px vertical module rail |
| `--bg` | `#EEF2F6` | `#11151D` | Workspace ground |
| `--bg-elev` | `#F7F9FC` | `#161B24` | Inspector & bottom status strip |
| `--bg-pane` | `#FFFFFF` | `#1B212D` | Viewport panes & flat inspector cards |
| `--bg-footer` | `#F8FAFC` | `#151A24` | Docked 28px canvas coordinate footers |
| `--border` | `#CFD9E6` | `#2C3648` | Primary `1px` structural hairlines |
| `--accent` | `#C23B1D` | `#CC4425` | Single primary CTA & active rail tab (WCAG AA ≥ 5.2:1 with `#FFF`) |

### Disciplined Pastel Drafting Washes (Surface / Border / High-Contrast Ink)
| Family | Daylight | Dark Mode | Domain Role |
|---|---|---|---|
| Sky | `#EAF3FB` / `#B6D6F2` / `#0C4A6E` | `#16293D` / `#2C557D` / `#BAE6FD` | 2D slice header, cylinders/shells, active lattice brush, help boxes |
| Lavender | `#F2EEFC` / `#CFC0F5` / `#4C1D95` | `#251E3D` / `#4E3F85` / `#DDD6FE` | 3D WebGL header, spheres/cones, session restore |
| Peach | `#FDF0EB` / `#F3C4B3` / `#9A3412` | `#35211C` / `#733E32` / `#FED7AA` | Box, hex prism, and CSG boolean tiles |
| Mint | `#EBF7F0` / `#A7E0BE` / `#14532D` | `#152E23` / `#286148` / `#BBF7D0` | Docked `model.py` drawer bar |
| Butter | `#FEF8E6` / `#EED284` / `#7C4A03` | `#302613` / `#6B5322` / `#FDE68A` | Flat inset analytic Volume/Mass readout & WebGL fallback |
| Rose | `#FDF2F4` / `#F2B4C1` / `#9F1239` | `#381C28` / `#7A3450` / `#FECDD3` | `.is-invalid` error inputs, delete actions, dialog error jumps |

## Typography & Browser Surfaces
- **UI & Headings**: `IBM Plex Sans` (`400 / 500 / 600 / 700`), `13px` base, `>= 12px` functional UI & coordinate readouts.
- **Technical Data & Code**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` for coordinates, dimensions, OpenMC API signatures, and syntax-highlighted `model.py`.
- **Themed Native Surfaces**: Custom `8px` subtle scrollbars, palette-tinted `::selection`, `caret-color: var(--accent)`, `color-scheme: light | dark`, and styled native `<dialog>` confirmation modals (`Esc`-dismissible).

## Layout, Interaction & Accessibility
- **Topbar**: Exactly 4 mutually exclusive layout options (`2D + 3D`, `2D`, `3D`, `Python`), single inline `Live · X ms` status readout, and single primary CTA (`Download .py`).
- **Docked `model.py` Drawer**: Full-width 36px hairline bar docked flush above the status strip (`Ctrl+\`` to toggle, `Esc` to collapse), never overlapping 2D/3D canvas footers.
- **Direct Manipulation & Recovery**: Click-to-select on both 2D and 3D viewports, keyboard pan/zoom on `#canvas2d` (`Arrow` keys, `+/-`, `0`), `Ctrl+S` download, `Ctrl+Z`/`Ctrl+Y` undo/redo, physics boundary validation, clickable overlap jumps, and one-click **Restore Previous Session** from `localStorage` on the Blank Canvas prompt.
- **Accessibility**: Visible `2px solid var(--accent)` `:focus-visible` outlines on every control including inspector inputs, full dark-mode WCAG AA contrast across all states, and zero horizontal overflow on `390×844` mobile viewports with ≥36px touch hit targets.
