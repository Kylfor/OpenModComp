# OpenModComp Design System — Bauhaus Drafting Atlas

## Aesthetic Direction
OpenModComp uses a daylight-first **Bauhaus Drafting Atlas** aesthetic built for computational nuclear engineering students and professionals:
- **Dark Architectural L-Frame**: A deep navy-slate top command bar (`#0F2036`) seamlessly joined to a deep cobalt module rail (`#18314F`), framing the workspace without turning the entire app into a dark-navy dashboard.
- **Visualizers First**: Twin bordered `#FFFFFF` viewport plates (`1.5px solid #18314F`, `10px` radius) give the 2D CSG cross-section and 3D WebGL cutaway maximum visual priority, while the live `model.py` script lives in a collapsible bottom drawer (`▲ Live model.py` or `Ctrl+\``).
- **Intentional Pastel System**: High-contrast pastel surface/ink pairs distinguish CSG primitives, shells, booleans, plate headers, volume readouts, and validation states without clashing with user-defined material hex colors.

## Color Tokens

### Structural Frame & Grounds
| Token | Daylight | Dark Mode | Role |
|---|---|---|---|
| `--top-bg` | `#0F2036` | `#0B1220` | Top command bar |
| `--rail-bg` | `#18314F` | `#111B2C` | Left vertical module rail |
| `--bg` | `#EDF1F7` | `#13161D` | Drafting stage ground |
| `--bg-elev` | `#F7F9FC` | `#191D26` | Modular inspector panel |
| `--bg-card` | `#FFFFFF` | `#202531` | Viewport plates & inspector cards |
| `--border-strong` | `#18314F` | `#475569` | Plate borders & active card frames |
| `--accent` | `#C23B1D` | `#C83E1F` | Primary CTA & active rail tab (WCAG AA >= 5.1:1 with `#FFF`) |

### Pastel Accent Pairs (Surface / Border / Ink)
| Family | Surface | Border | Ink | Usage |
|---|---|---|---|---|
| Sky | `#E0F2FE` | `#93C5FD` | `#075985` | Cylinders, `2D` plate badge, Docs links, active lattice brush |
| Peach | `#FDE8E1` | `#F5B8A3` | `#9A3412` | Boxes, Blank Canvas eyebrow |
| Lavender | `#EDE9FE` | `#C4B5FD` | `#5B21B6` | Spheres, `3D` plate badge, preset chips |
| Butter | `#FEF3C7` | `#FCD34D` | `#92400E` | Hex prisms, active layout segment, volume/mass readouts, warnings |
| Mint | `#DCFCE7` | `#86EFAC` | `#166534` | Cylindrical shells, Autorun live pill, `PY` badge, valid model status |
| Rose | `#FCE7F3` | `#F9A8D4` | `#9D174D` | Spherical shells, delete actions, validation errors |
| Apricot | `#FFEDD5` | `#FDBA74` | `#9A3412` | Cones / Frustums |
| Periwinkle | `#E0E7FF` | `#A5B4FC` | `#3730A3` | Boolean CSG modules |

## Typography
- **UI & Headings**: `IBM Plex Sans` (`400 / 500 / 600 / 700`), base `13px`, crisp uppercase section titles (`12.5px`, `0.05em` tracking).
- **Technical Readouts & Code**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` for coordinates, dimensions, OpenMC class names, and syntax-highlighted `model.py`.

## Layout & Responsive Behavior
- **Desktop (`> 900px`)**: `100vh` locked studio shell with `54px` dark header, `68px` cobalt rail, `324px` scrollable inspector, twin `1fr 1fr` bordered 2D/3D plates, collapsible `model.py` drawer, and wrapping bottom validation + material swatch strip.
- **Mobile (`<= 900px`)**: Top bar wraps cleanly, cobalt rail flips to a horizontal tab bar, inspector stacks above `360px` 2D & 3D plates, and the `Live model.py` drawer trigger docks inline with zero horizontal overflow.

## Accessibility Guardrails
- All interactive controls expose visible `:focus-visible` outlines (`2px solid var(--accent)`).
- Primary vermilion buttons meet WCAG AA (`>= 5.1:1`), and all pastel badges pair light tints with dark saturated inks (`>= 7:1`).
- Both 2D HTML5 Canvas and 3D Three.js studio backgrounds dynamically synchronize with `<html data-theme="light|dark">`.
