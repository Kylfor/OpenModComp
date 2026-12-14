// Authoritative OpenMC module catalog, surface equations, curated nuclear materials,
// thermal scattering tables, and official docs.openmc.org references.

export const DOC_BASE = 'https://docs.openmc.org/en/stable';

export const BOUNDARY_TYPES = ['transmission', 'vacuum', 'reflective', 'periodic', 'white'];

/**
 * Returns the exact list of OpenMC surfaces generated for a shape, in display order.
 * Each entry has { key, label, defaultToShapeBC } where defaultToShapeBC=false means
 * an internal surface (like r_in or cone apex plane) defaults to 'transmission' unless
 * explicitly overridden in shape.surfaceBoundaries[key].
 */
export function getShapeSurfaceSpecs(sh) {
  const p = sh?.params || {};
  const ax = (p.axis || 'z').toUpperCase();
  switch (sh?.type) {
    case 'cylinder': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const specs = [];
      if (rIn > 0) specs.push({ key: 'inner', label: `Inner ${ax}Cylinder (r_in)`, defaultToShapeBC: false });
      specs.push({ key: 'outer', label: `${rIn > 0 ? 'Outer ' : ''}${ax}Cylinder (r_out)`, defaultToShapeBC: true });
      specs.push({ key: 'top', label: `Top ${ax}Plane (+L/2)`, defaultToShapeBC: true });
      specs.push({ key: 'bottom', label: `Bottom ${ax}Plane (-L/2)`, defaultToShapeBC: true });
      return specs;
    }
    case 'cyl_shell':
      return [
        { key: 'inner', label: `Inner ${ax}Cylinder (r_in)`, defaultToShapeBC: false },
        { key: 'outer', label: `Outer ${ax}Cylinder (r_out)`, defaultToShapeBC: true },
        { key: 'top', label: `Top ${ax}Plane (+L/2)`, defaultToShapeBC: true },
        { key: 'bottom', label: `Bottom ${ax}Plane (-L/2)`, defaultToShapeBC: true }
      ];
    case 'box':
      return [
        { key: 'prism', label: 'Side Walls (RectPrism)', defaultToShapeBC: true },
        { key: 'top', label: 'Top ZPlane (+wz/2)', defaultToShapeBC: true },
        { key: 'bottom', label: 'Bottom ZPlane (-wz/2)', defaultToShapeBC: true }
      ];
    case 'sphere': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const specs = [];
      if (rIn > 0) specs.push({ key: 'inner', label: 'Inner Sphere (r_in)', defaultToShapeBC: false });
      specs.push({ key: 'outer', label: `${rIn > 0 ? 'Outer ' : ''}Sphere (r_out)`, defaultToShapeBC: true });
      return specs;
    }
    case 'sphere_shell':
      return [
        { key: 'inner', label: 'Inner Sphere (r_in)', defaultToShapeBC: false },
        { key: 'outer', label: 'Outer Sphere (r_out)', defaultToShapeBC: true }
      ];
    case 'hex_prism':
      return [
        { key: 'prism', label: 'Side Walls (HexPrism)', defaultToShapeBC: true },
        { key: 'top', label: 'Top ZPlane (+L/2)', defaultToShapeBC: true },
        { key: 'bottom', label: 'Bottom ZPlane (-L/2)', defaultToShapeBC: true }
      ];
    case 'cone':
      return [
        { key: 'outer', label: 'Cone Wall (ZCone)', defaultToShapeBC: true },
        { key: 'top', label: 'Top ZPlane (+L/2)', defaultToShapeBC: true },
        { key: 'bottom', label: 'Bottom ZPlane (-L/2)', defaultToShapeBC: true }
      ];
    case 'torus':
      return [{ key: 'outer', label: `${ax}Torus Surface`, defaultToShapeBC: true }];
    case 'zplane':
    case 'xplane':
    case 'yplane': {
      const c = sh.type[0].toUpperCase();
      if (p.mode === 'halfspace') {
        return [{ key: 'plane', label: `${c}Plane`, defaultToShapeBC: true }];
      }
      return [
        { key: 'lo', label: `Low ${c}Plane (-t/2)`, defaultToShapeBC: true },
        { key: 'hi', label: `High ${c}Plane (+t/2)`, defaultToShapeBC: true }
      ];
    }
    case 'plane':
      return [{ key: 'plane', label: 'Plane (Ax+By+Cz=D)', defaultToShapeBC: true }];
    case 'inf_cylinder': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const specs = [];
      if (rIn > 0) specs.push({ key: 'inner', label: `Inner ${ax}Cylinder (r_in)`, defaultToShapeBC: false });
      specs.push({ key: 'outer', label: `${rIn > 0 ? 'Outer ' : ''}${ax}Cylinder (r_out)`, defaultToShapeBC: true });
      return specs;
    }
    case 'inf_cone': {
      const specs = [{ key: 'outer', label: `${ax}Cone Surface`, defaultToShapeBC: true }];
      if (p.sheet === 'upper' || p.sheet === 'lower') {
        specs.push({ key: 'apex', label: `Apex ${ax}Plane`, defaultToShapeBC: false });
      }
      return specs;
    }
    case 'quadric':
      return [{ key: 'outer', label: 'Quadric Surface', defaultToShapeBC: true }];
    default:
      return [];
  }
}

export function getSurfaceBoundary(sh, spec) {
  const override = sh?.surfaceBoundaries?.[spec.key];
  if (override && BOUNDARY_TYPES.includes(override)) return override;
  if (spec.defaultToShapeBC) return sh?.boundaryType || 'transmission';
  return 'transmission';
}

export const SHAPE_MODULES = [
  {
    id: 'cylinder',
    name: 'Finite Cylinder',
    openmcClass: 'openmc.ZCylinder / XCylinder / YCylinder + Planes',
    equation: 'r_in² ≤ (x - x₀)² + (y - y₀)² ≤ r_out²  (r_in=0 for solid),  z ∈ [z₀ - L/2, z₀ + L/2]',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZCylinder.html`,
    description: 'Solid or hollow finite circular cylinder along X, Y, or Z axis (set r_in = 0 for solid).',
    defaultParams: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0, rOut: 2.0, length: 10.0 },
    fields: [
      { key: 'axis', label: 'Axis', type: 'select', options: ['z', 'y', 'x'] },
      { key: 'rIn', label: 'Inner Radius r_in (cm)', type: 'number', step: 0.05, min: 0 },
      { key: 'rOut', label: 'Outer Radius r_out (cm)', type: 'number', step: 0.05, min: 0.001 },
      { key: 'length', label: 'Length L (cm)', type: 'number', step: 0.5, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'cyl_shell',
    name: 'Cylindrical Shell (Annulus)',
    openmcClass: 'openmc.ZCylinder (r_in, r_out) + Planes',
    equation: 'r_in² ≤ (x - x₀)² + (y - y₀)² ≤ r_out²,  z ∈ [z₀ - L/2, z₀ + L/2]',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZCylinder.html`,
    description: 'Hollow cylindrical cladding, pipe, tank wall, or annular sleeve.',
    defaultParams: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 2.0, rOut: 2.5, length: 10.0 },
    fields: [
      { key: 'axis', label: 'Axis', type: 'select', options: ['z', 'y', 'x'] },
      { key: 'rIn', label: 'Inner Radius r_in (cm)', type: 'number', step: 0.05, min: 0.001 },
      { key: 'rOut', label: 'Outer Radius r_out (cm)', type: 'number', step: 0.05, min: 0.002 },
      { key: 'length', label: 'Length L (cm)', type: 'number', step: 0.5, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'box',
    name: 'Rectangular Box / Prism',
    openmcClass: 'openmc.model.RectangularPrism + ZPlanes',
    equation: '|x - x₀| ≤ wx/2,  |y - y₀| ≤ wy/2,  |z - z₀| ≤ wz/2',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.model.RectangularPrism.html`,
    description: 'Bounded 3D rectangular parallelepiped (e.g. unit-cell boundary or plate).',
    defaultParams: { x0: 0, y0: 0, z0: 0, wx: 8.0, wy: 8.0, wz: 12.0 },
    fields: [
      { key: 'wx', label: 'Width X (cm)', type: 'number', step: 0.25, min: 0.001 },
      { key: 'wy', label: 'Depth Y (cm)', type: 'number', step: 0.25, min: 0.001 },
      { key: 'wz', label: 'Height Z (cm)', type: 'number', step: 0.25, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'sphere',
    name: 'Solid / Hollow Sphere',
    openmcClass: 'openmc.Sphere',
    equation: 'r_in² ≤ (x - x₀)² + (y - y₀)² + (z - z₀)² ≤ r_out²  (r_in=0 for solid)',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Sphere.html`,
    description: 'Solid or hollow spherical region (set r_in = 0 for solid, or r_in > 0 for shell).',
    defaultParams: { x0: 0, y0: 0, z0: 0, rIn: 0, rOut: 6.0 },
    fields: [
      { key: 'rIn', label: 'Inner Radius r_in (cm)', type: 'number', step: 0.1, min: 0 },
      { key: 'rOut', label: 'Outer Radius r_out (cm)', type: 'number', step: 0.1, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'sphere_shell',
    name: 'Spherical Shell',
    openmcClass: 'openmc.Sphere (r_in, r_out)',
    equation: 'r_in² ≤ (x - x₀)² + (y - y₀)² + (z - z₀)² ≤ r_out²',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Sphere.html`,
    description: 'Hollow spherical reflector, pressure vessel, or shielding shell.',
    defaultParams: { x0: 0, y0: 0, z0: 0, rIn: 6.0, rOut: 8.0 },
    fields: [
      { key: 'rIn', label: 'Inner Radius r_in (cm)', type: 'number', step: 0.1, min: 0.001 },
      { key: 'rOut', label: 'Outer Radius r_out (cm)', type: 'number', step: 0.1, min: 0.002 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'hex_prism',
    name: 'Hexagonal Prism',
    openmcClass: 'openmc.model.HexagonalPrism + ZPlanes',
    equation: 'Regular 6-sided prism (edge length s), z ∈ [z₀ - L/2, z₀ + L/2]',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.model.HexagonalPrism.html`,
    description: 'Bounded hexagonal assembly duct or VVER/HTGR/fast-reactor unit cell.',
    defaultParams: { edgeLength: 3.0, length: 12.0, orientation: 'y', x0: 0, y0: 0, z0: 0 },
    fields: [
      { key: 'edgeLength', label: 'Edge Length (cm)', type: 'number', step: 0.1, min: 0.001 },
      { key: 'length', label: 'Height L (cm)', type: 'number', step: 0.5, min: 0.001 },
      { key: 'orientation', label: 'Orientation', type: 'select', options: ['y', 'x'] },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'cone',
    name: 'Truncated Cone / Frustum',
    openmcClass: 'openmc.ZCone / XCone / YCone + Planes',
    equation: 'r(z) = r_bot + (r_top - r_bot)(z - z_bot)/L,  z ∈ [z₀ - L/2, z₀ + L/2]',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZCone.html`,
    description: 'Tapered conical nozzle, collimator, or fuel end-cap frustum.',
    defaultParams: { x0: 0, y0: 0, z0: 0, rBottom: 3.0, rTop: 1.0, length: 6.0 },
    fields: [
      { key: 'rBottom', label: 'Bottom Radius (cm)', type: 'number', step: 0.1, min: 0.0 },
      { key: 'rTop', label: 'Top Radius (cm)', type: 'number', step: 0.1, min: 0.0 },
      { key: 'length', label: 'Height L (cm)', type: 'number', step: 0.5, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'torus',
    name: 'Torus (ZTorus / XTorus / YTorus)',
    openmcClass: 'openmc.ZTorus / XTorus / YTorus',
    equation: '(z - z₀)²/B² + (√((x-x₀)²+(y-y₀)²) - A)²/C² = 1',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZTorus.html`,
    description: 'Toroidal surface for tokamak plasma vessels, blankets, or ring headers.',
    defaultParams: { axis: 'z', x0: 0, y0: 0, z0: 0, a: 6.0, b: 1.5, c: 1.5 },
    fields: [
      { key: 'axis', label: 'Axis', type: 'select', options: ['z', 'y', 'x'] },
      { key: 'a', label: 'Major Radius A (cm)', type: 'number', step: 0.25, min: 0.01 },
      { key: 'b', label: 'Axial Minor B (cm)', type: 'number', step: 0.1, min: 0.01 },
      { key: 'c', label: 'Radial Minor C (cm)', type: 'number', step: 0.1, min: 0.01 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'zplane',
    name: 'Z-Plane Slab / Half-Space',
    openmcClass: 'openmc.ZPlane',
    equation: 'z - z₀ = 0  (half-space ± or slab z ∈ [z₀ - t/2, z₀ + t/2])',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZPlane.html`,
    description: 'Horizontal plane perpendicular to Z-axis (axial reflector, floor, or slab).',
    defaultParams: { mode: 'slab', z0: 0, thickness: 2.0, side: 'below', extent: 16.0 },
    fields: [
      { key: 'mode', label: 'Region Mode', type: 'select', options: ['slab', 'halfspace'] },
      { key: 'z0', label: 'Plane z₀ (cm)', type: 'number', step: 0.5 },
      { key: 'thickness', label: 'Slab Thickness (cm)', type: 'number', step: 0.25, min: 0.01 },
      { key: 'side', label: 'Half-Space Side', type: 'select', options: ['below', 'above'] },
      { key: 'extent', label: '3D Display Width (cm)', type: 'number', step: 1, min: 1 }
    ]
  },
  {
    id: 'xplane',
    name: 'X-Plane Slab / Half-Space',
    openmcClass: 'openmc.XPlane',
    equation: 'x - x₀ = 0  (half-space ± or slab x ∈ [x₀ - t/2, x₀ + t/2])',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.XPlane.html`,
    description: 'Vertical plane perpendicular to X-axis (shield wall or slab boundary).',
    defaultParams: { mode: 'slab', x0: 0, thickness: 2.0, side: 'below', extent: 16.0 },
    fields: [
      { key: 'mode', label: 'Region Mode', type: 'select', options: ['slab', 'halfspace'] },
      { key: 'x0', label: 'Plane x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'thickness', label: 'Slab Thickness (cm)', type: 'number', step: 0.25, min: 0.01 },
      { key: 'side', label: 'Half-Space Side', type: 'select', options: ['below', 'above'] },
      { key: 'extent', label: '3D Display Width (cm)', type: 'number', step: 1, min: 1 }
    ]
  },
  {
    id: 'yplane',
    name: 'Y-Plane Slab / Half-Space',
    openmcClass: 'openmc.YPlane',
    equation: 'y - y₀ = 0  (half-space ± or slab y ∈ [y₀ - t/2, y₀ + t/2])',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.YPlane.html`,
    description: 'Vertical plane perpendicular to Y-axis (shield wall or slab boundary).',
    defaultParams: { mode: 'slab', y0: 0, thickness: 2.0, side: 'below', extent: 16.0 },
    fields: [
      { key: 'mode', label: 'Region Mode', type: 'select', options: ['slab', 'halfspace'] },
      { key: 'y0', label: 'Plane y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'thickness', label: 'Slab Thickness (cm)', type: 'number', step: 0.25, min: 0.01 },
      { key: 'side', label: 'Half-Space Side', type: 'select', options: ['below', 'above'] },
      { key: 'extent', label: '3D Display Width (cm)', type: 'number', step: 1, min: 1 }
    ]
  },
  {
    id: 'plane',
    name: 'Arbitrary Plane (Ax+By+Cz=D)',
    openmcClass: 'openmc.Plane',
    equation: 'A·x + B·y + C·z = D  (negative - or positive + half-space)',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Plane.html`,
    description: 'General tilted/angled plane defined by normal (A, B, C) and offset D.',
    defaultParams: { a: 1, b: 1, c: 0, d: 2.0, side: 'neg', extent: 16.0 },
    fields: [
      { key: 'a', label: 'Coeff A (x)', type: 'number', step: 0.1 },
      { key: 'b', label: 'Coeff B (y)', type: 'number', step: 0.1 },
      { key: 'c', label: 'Coeff C (z)', type: 'number', step: 0.1 },
      { key: 'd', label: 'Offset D', type: 'number', step: 0.5 },
      { key: 'side', label: 'Half-Space', type: 'select', options: ['neg', 'pos'] },
      { key: 'extent', label: '3D Display Span (cm)', type: 'number', step: 1, min: 1 }
    ]
  },
  {
    id: 'inf_cylinder',
    name: 'Infinite Cylinder',
    openmcClass: 'openmc.ZCylinder / XCylinder / YCylinder',
    equation: 'r_in² ≤ (x - x₀)² + (y - y₀)² ≤ r_out²  (unbounded axially)',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZCylinder.html`,
    description: 'Pure unbounded OpenMC cylinder surface (set r_in = 0 for solid, or r_in > 0 for annulus).',
    defaultParams: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0, rOut: 1.5 },
    fields: [
      { key: 'axis', label: 'Axis', type: 'select', options: ['z', 'y', 'x'] },
      { key: 'rIn', label: 'Inner Radius r_in (cm)', type: 'number', step: 0.05, min: 0 },
      { key: 'rOut', label: 'Outer Radius r_out (cm)', type: 'number', step: 0.05, min: 0.001 },
      { key: 'x0', label: 'Center x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Center y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Center z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'inf_cone',
    name: 'Infinite Cone (ZCone/XCone/YCone)',
    openmcClass: 'openmc.ZCone / XCone / YCone',
    equation: '(x - x₀)² + (y - y₀)² = r² · (z - z₀)²',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZCone.html`,
    description: 'Pure OpenMC conical surface defined by apex (x₀, y₀, z₀) and squared slope r².',
    defaultParams: { axis: 'z', x0: 0, y0: 0, z0: 0, r2: 0.25, sheet: 'upper' },
    fields: [
      { key: 'axis', label: 'Axis', type: 'select', options: ['z', 'y', 'x'] },
      { key: 'r2', label: 'Slope r²', type: 'number', step: 0.05, min: 0.001 },
      { key: 'sheet', label: 'Sheet', type: 'select', options: ['upper', 'lower', 'both'] },
      { key: 'x0', label: 'Apex x₀ (cm)', type: 'number', step: 0.5 },
      { key: 'y0', label: 'Apex y₀ (cm)', type: 'number', step: 0.5 },
      { key: 'z0', label: 'Apex z₀ (cm)', type: 'number', step: 0.5 }
    ]
  },
  {
    id: 'quadric',
    name: 'General Quadric Surface',
    openmcClass: 'openmc.Quadric',
    equation: 'Ax² + By² + Cz² + Dxy + Eyz + Fxz + Gx + Hy + Jz + K = 0',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Quadric.html`,
    description: 'General 2nd-order surface (ellipsoid, hyperboloid, paraboloid, rotated cylinder).',
    defaultParams: { a: 0.0625, b: 0.1111, c: 0.04, d: 0, e: 0, f: 0, g: 0, h: 0, j: 0, k: -1.0 },
    fields: [
      { key: 'a', label: 'A (x²)', type: 'number', step: 0.01 },
      { key: 'b', label: 'B (y²)', type: 'number', step: 0.01 },
      { key: 'c', label: 'C (z²)', type: 'number', step: 0.01 },
      { key: 'd', label: 'D (xy)', type: 'number', step: 0.01 },
      { key: 'e', label: 'E (yz)', type: 'number', step: 0.01 },
      { key: 'f', label: 'F (xz)', type: 'number', step: 0.01 },
      { key: 'g', label: 'G (x)', type: 'number', step: 0.1 },
      { key: 'h', label: 'H (y)', type: 'number', step: 0.1 },
      { key: 'j', label: 'J (z)', type: 'number', step: 0.1 },
      { key: 'k', label: 'K (const)', type: 'number', step: 0.25 }
    ]
  },
  {
    id: 'boolean',
    name: 'CSG Boolean Region',
    openmcClass: 'openmc.Intersection (&) / Union (|) / Complement (~)',
    equation: 'Custom CSG expression combining existing shapes (e.g. A & ~B)',
    docUrl: `${DOC_BASE}/usersguide/geometry.html`,
    description: 'Combine two or more earlier shapes via Intersection, Union, or Difference.',
    defaultParams: { op: 'difference', shapeAId: '', shapeBId: '' },
    fields: [
      { key: 'op', label: 'Boolean Op', type: 'select', options: ['difference', 'intersection', 'union'] },
      { key: 'shapeAId', label: 'Primary Shape A', type: 'shape_ref' },
      { key: 'shapeBId', label: 'Secondary Shape B', type: 'shape_ref' }
    ]
  }
];

export const SAB_TABLES = [
  { id: 'c_H_in_H2O', label: 'c_H_in_H2O (H in Light Water)' },
  { id: 'c_D_in_D2O', label: 'c_D_in_D2O (D in Heavy Water)' },
  { id: 'c_Graphite', label: 'c_Graphite (Reactor Graphite)' },
  { id: 'c_Be_metal', label: 'c_Be_metal (Beryllium Metal)' },
  { id: 'c_H_in_ZrH', label: 'c_H_in_ZrH (H in Zirconium Hydride)' },
  { id: 'c_Zr_in_ZrH', label: 'c_Zr_in_ZrH (Zr in Zirconium Hydride)' },
  { id: 'c_U_in_UO2', label: 'c_U_in_UO2 (U in Uranium Dioxide)' },
  { id: 'c_O_in_UO2', label: 'c_O_in_UO2 (O in Uranium Dioxide)' },
  { id: 'c_H_in_CH2', label: 'c_H_in_CH2 (H in Polyethylene)' }
];

export const MATERIAL_LIBRARY = [
  {
    key: 'light_water',
    name: 'Light Water (H2O)',
    density: 0.997,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#38BDF8',
    opacity: 0.35,
    sab: ['c_H_in_H2O'],
    components: [
      { kind: 'element', name: 'H', value: 2.0, percentType: 'ao' },
      { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }
    ],
    notes: 'Standard light-water moderator & coolant at ~20 °C'
  },
  {
    key: 'heavy_water',
    name: 'Heavy Water (D2O)',
    density: 1.105,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#0EA5E9',
    opacity: 0.35,
    sab: ['c_D_in_D2O'],
    components: [
      { kind: 'nuclide', name: 'H2', value: 2.0, percentType: 'ao' },
      { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }
    ],
    notes: 'Deuterium oxide moderator'
  },
  {
    key: 'uo2_35',
    name: 'UO2 Fuel (3.5% LEU)',
    density: 10.4,
    densityUnit: 'g/cm3',
    temperature: 600.0,
    hex: '#EF4444',
    opacity: 1.0,
    sab: ['c_U_in_UO2', 'c_O_in_UO2'],
    components: [
      { kind: 'nuclide', name: 'U235', value: 0.035, percentType: 'ao' },
      { kind: 'nuclide', name: 'U238', value: 0.965, percentType: 'ao' },
      { kind: 'element', name: 'O', value: 2.0, percentType: 'ao' }
    ],
    notes: 'Typical commercial PWR ceramic fuel pellet'
  },
  {
    key: 'uo2_1975',
    name: 'UO2 Fuel (19.75% HALEU)',
    density: 10.4,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#DC2626',
    opacity: 1.0,
    sab: [],
    components: [
      { kind: 'nuclide', name: 'U235', value: 0.1975, percentType: 'ao' },
      { kind: 'nuclide', name: 'U238', value: 0.8025, percentType: 'ao' },
      { kind: 'element', name: 'O', value: 2.0, percentType: 'ao' }
    ],
    notes: 'High-assay low-enriched uranium oxide'
  },
  {
    key: 'heu_metal',
    name: 'HEU Metal (Godiva, 93.7% U235)',
    density: 18.74,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#F97316',
    opacity: 1.0,
    sab: [],
    components: [
      { kind: 'nuclide', name: 'U234', value: 0.0102, percentType: 'wo' },
      { kind: 'nuclide', name: 'U235', value: 0.9371, percentType: 'wo' },
      { kind: 'nuclide', name: 'U238', value: 0.0527, percentType: 'wo' }
    ],
    notes: 'Bare metallic highly enriched uranium benchmark'
  },
  {
    key: 'zircaloy4',
    name: 'Zircaloy-4',
    density: 6.56,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#94A3B8',
    opacity: 0.85,
    sab: [],
    components: [
      { kind: 'element', name: 'Zr', value: 0.9823, percentType: 'wo' },
      { kind: 'element', name: 'Sn', value: 0.0145, percentType: 'wo' },
      { kind: 'element', name: 'Fe', value: 0.0021, percentType: 'wo' },
      { kind: 'element', name: 'Cr', value: 0.0011, percentType: 'wo' }
    ],
    notes: 'Standard PWR fuel cladding alloy'
  },
  {
    key: 'ss304',
    name: 'Stainless Steel 304',
    density: 8.03,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#64748B',
    opacity: 0.82,
    sab: [],
    components: [
      { kind: 'element', name: 'Fe', value: 0.68345, percentType: 'wo' },
      { kind: 'element', name: 'Cr', value: 0.1900, percentType: 'wo' },
      { kind: 'element', name: 'Ni', value: 0.0950, percentType: 'wo' },
      { kind: 'element', name: 'Mn', value: 0.0200, percentType: 'wo' },
      { kind: 'element', name: 'Si', value: 0.0100, percentType: 'wo' },
      { kind: 'element', name: 'C', value: 0.0008, percentType: 'wo' }
    ],
    notes: 'PNNL-15870 Type 304 structural stainless steel'
  },
  {
    key: 'al6061',
    name: 'Aluminum 6061',
    density: 2.70,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#CBD5E1',
    opacity: 0.80,
    sab: [],
    components: [
      { kind: 'element', name: 'Al', value: 0.972, percentType: 'wo' },
      { kind: 'element', name: 'Mg', value: 0.010, percentType: 'wo' },
      { kind: 'element', name: 'Si', value: 0.006, percentType: 'wo' },
      { kind: 'element', name: 'Fe', value: 0.004, percentType: 'wo' },
      { kind: 'element', name: 'Cu', value: 0.003, percentType: 'wo' },
      { kind: 'element', name: 'Cr', value: 0.002, percentType: 'wo' },
      { kind: 'element', name: 'Zn', value: 0.003, percentType: 'wo' }
    ],
    notes: 'Structural aluminum alloy'
  },
  {
    key: 'graphite',
    name: 'Reactor Graphite',
    density: 1.70,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#334155',
    opacity: 0.92,
    sab: ['c_Graphite'],
    components: [
      { kind: 'element', name: 'C', value: 1.0, percentType: 'wo' }
    ],
    notes: 'Nuclear-grade carbon moderator/reflector'
  },
  {
    key: 'b4c',
    name: 'Boron Carbide (B4C)',
    density: 2.52,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#10B981',
    opacity: 1.0,
    sab: [],
    components: [
      { kind: 'element', name: 'B', value: 4.0, percentType: 'ao' },
      { kind: 'element', name: 'C', value: 1.0, percentType: 'ao' }
    ],
    notes: 'Neutron absorber / control material'
  },
  {
    key: 'beryllium',
    name: 'Beryllium Metal',
    density: 1.848,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#14B8A6',
    opacity: 0.95,
    sab: ['c_Be_metal'],
    components: [
      { kind: 'nuclide', name: 'Be9', value: 1.0, percentType: 'wo' }
    ],
    notes: 'Neutron reflector / multiplier'
  },
  {
    key: 'lead',
    name: 'Lead (Pb Shield)',
    density: 11.34,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#475569',
    opacity: 0.78,
    sab: [],
    components: [
      { kind: 'element', name: 'Pb', value: 1.0, percentType: 'wo' }
    ],
    notes: 'Gamma & biological shielding'
  },
  {
    key: 'helium',
    name: 'Helium Gap Gas',
    density: 0.000178,
    densityUnit: 'g/cm3',
    temperature: 600.0,
    hex: '#FEF08A',
    opacity: 0.45,
    sab: [],
    components: [
      { kind: 'element', name: 'He', value: 1.0, percentType: 'ao' }
    ],
    notes: 'Pin-cell fuel-clad fill gas'
  },
  {
    key: 'dry_air',
    name: 'Dry Air (Sea Level)',
    density: 0.001205,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#E2E8F0',
    opacity: 0.15,
    sab: [],
    components: [
      { kind: 'element', name: 'N', value: 0.7553, percentType: 'wo' },
      { kind: 'element', name: 'O', value: 0.2318, percentType: 'wo' },
      { kind: 'element', name: 'Ar', value: 0.0129, percentType: 'wo' }
    ],
    notes: 'Atmospheric air gap / ambient region'
  },
  {
    key: 'lead_shield',
    name: 'Lead Shield (Pb)',
    density: 11.34,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#475569',
    opacity: 0.85,
    sab: [],
    components: [
      { kind: 'element', name: 'Pb', value: 1.0, percentType: 'wo' }
    ],
    notes: 'High-Z gamma-ray biological shielding'
  },
  {
    key: 'concrete',
    name: 'Concrete (Ordinary)',
    density: 2.30,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#A8A29E',
    opacity: 0.75,
    sab: [],
    components: [
      { kind: 'element', name: 'O', value: 0.5291, percentType: 'wo' },
      { kind: 'element', name: 'Si', value: 0.3370, percentType: 'wo' },
      { kind: 'element', name: 'Ca', value: 0.0440, percentType: 'wo' },
      { kind: 'element', name: 'Al', value: 0.0339, percentType: 'wo' },
      { kind: 'element', name: 'H', value: 0.0100, percentType: 'wo' },
      { kind: 'element', name: 'Fe', value: 0.0140, percentType: 'wo' },
      { kind: 'element', name: 'Na', value: 0.0160, percentType: 'wo' },
      { kind: 'element', name: 'K', value: 0.0130, percentType: 'wo' },
      { kind: 'element', name: 'Mg', value: 0.0020, percentType: 'wo' },
      { kind: 'element', name: 'C', value: 0.0010, percentType: 'wo' }
    ],
    notes: 'Standard structural & biological shield concrete'
  },
  {
    key: 'borated_poly',
    name: 'Borated Polyethylene (5% B)',
    density: 0.95,
    densityUnit: 'g/cm3',
    temperature: 293.6,
    hex: '#F59E0B',
    opacity: 0.7,
    sab: ['c_H_in_CH2'],
    components: [
      { kind: 'element', name: 'C', value: 0.814, percentType: 'wo' },
      { kind: 'element', name: 'H', value: 0.136, percentType: 'wo' },
      { kind: 'element', name: 'B', value: 0.050, percentType: 'wo' }
    ],
    notes: 'Fast-neutron moderation + thermal capture shield'
  },
  {
    key: 'sic_triso',
    name: 'Silicon Carbide (SiC)',
    density: 3.18,
    densityUnit: 'g/cm3',
    temperature: 900.0,
    hex: '#14B8A6',
    opacity: 0.85,
    sab: [],
    components: [
      { kind: 'element', name: 'Si', value: 1.0, percentType: 'ao' },
      { kind: 'element', name: 'C', value: 1.0, percentType: 'ao' }
    ],
    notes: 'High-temperature TRISO coating & ATF cladding'
  }
];

export const REFERENCE_SECTIONS = [
  {
    title: 'openmc.Material & Thermal Scattering',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Material.html`,
    summary: 'Defines isotopic/elemental mixtures, mass or atom densities, and bound thermal scattering laws S(α,β).',
    equation: 'set_density("g/cm3", ρ) • add_nuclide("U235", val, "ao"|"wo") • add_s_alpha_beta("c_H_in_H2O")',
    pitfalls: 'Use percent_type="wo" for weight fractions and "ao" for atom fractions; attach c_H_in_H2O for room-temperature light water.'
  },
  {
    title: 'CSG Surfaces & Half-Spaces',
    docUrl: `${DOC_BASE}/usersguide/geometry.html`,
    summary: 'OpenMC surfaces split 3D space into negative (-) inside and positive (+) outside half-spaces combined via & (AND), | (OR), and ~ (NOT).',
    equation: 'ZCylinder: (x-x₀)² + (y-y₀)² = r²  |  Sphere: (x-x₀)² + (y-y₀)² + (z-z₀)² = r²  |  ZCone: (x-x₀)² + (y-y₀)² = r²(z-z₀)²',
    pitfalls: 'Avoid instantiating duplicate coincident surfaces at identical coordinates; reuse one surface reference across adjacent cells. Outer boundary cells must carry boundary_type="vacuum" or "reflective".'
  },
  {
    title: 'openmc.model.RectangularPrism & HexagonalPrism',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.model.RectangularPrism.html`,
    summary: 'Composite surfaces representing infinite rectangular or regular hexagonal prisms along an axis.',
    equation: '-openmc.model.RectangularPrism(width=wx, height=wy, axis="z", origin=(x₀, y₀))',
    pitfalls: 'RectangularPrism returns a Surface (not a Region); apply unary minus (-) to get the interior region.'
  },
  {
    title: 'openmc.RectLattice (2D/3D Structured Grids)',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.RectLattice.html`,
    summary: 'Arranges repeated Universe objects (pins, guide tubes, assemblies) on a Cartesian pitch grid.',
    equation: 'lattice.lower_left = (-Nx·px/2, -Ny·py/2) • lattice.pitch = (px, py) • lattice.universes = [[...]]',
    pitfalls: 'In 2D RectLattice, universes[0] is the TOP row (+Y) while lower_left[1] is the BOTTOM (-Y). Never add universe-owned cells directly into the root Geometry([cells]) list!'
  },
  {
    title: 'openmc.Settings & openmc.IndependentSource',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.IndependentSource.html`,
    summary: 'Configures eigenvalue (k-effective) vs. fixed-source transport, batching, temperature handling, Shannon entropy mesh, and phase-space source distributions.',
    equation: 'run_mode="eigenvalue" | "fixed source"  •  IndependentSource(space=..., energy=..., angle=..., strength=...)',
    pitfalls: 'Eigenvalue mode ignores fixed-source strength and energy after Batch 1. When converting MCNP SI/SP histograms to openmc.stats.Tabular(..., interpolation="histogram"), divide bin probabilities by bin width ΔE to supply probability density (1/eV).'
  },
  {
    title: 'openmc.Tally & Filters',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Tally.html`,
    summary: 'Scores physical quantities (flux, fission, absorption, heating, kappa-fission) over CellFilter, MaterialFilter, RegularMesh MeshFilter, and EnergyFilter.',
    equation: 'tally.filters = [openmc.MeshFilter(mesh), openmc.EnergyFilter([0, 0.625, 1e5, 2e7])] • tally.scores = ["flux"]',
    pitfalls: 'EnergyFilter boundaries are in eV (e.g., 0.625 eV thermal cutoff, 100 keV fast cutoff, 20 MeV upper bound).'
  },
  {
    title: 'openmc.XPlane / YPlane / ZPlane / Plane',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.Plane.html`,
    summary: 'Planar surfaces splitting 3D space into negative (-) and positive (+) half-spaces, or paired to bound finite slabs and axial caps.',
    equation: 'XPlane(x0) • YPlane(y0) • ZPlane(z0) • Plane(a, b, c, d): Ax + By + Cz = D',
    pitfalls: 'Use -zplane for z < z0 (below) and +zplane for z > z0 (above). Assign boundary_type="vacuum" | "reflective" | "periodic" | "white" on outermost planes.'
  },
  {
    title: 'openmc.ZTorus / XTorus / YTorus & openmc.Quadric',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.ZTorus.html`,
    summary: 'Higher-order CSG surfaces for toroidal fusion vessels (tokamaks, blankets) and general 2nd-order quadrics (ellipsoids, hyperboloids, rotated cylinders).',
    equation: 'ZTorus(x0,y0,z0,a,b,c): (z-z₀)²/B² + (√((x-x₀)²+(y-y₀)²)-A)²/C² = 1  |  Quadric: Ax²+By²+Cz²+Dxy+Eyz+Fxz+Gx+Hy+Jz+K=0',
    pitfalls: 'For ZTorus, A is major radius, B is axial minor semi-axis, and C is radial minor semi-axis (A > C for a ring torus).'
  },
  {
    title: 'openmc.HexLattice (Hexagonal Assemblies)',
    docUrl: `${DOC_BASE}/pythonapi/generated/openmc.HexLattice.html`,
    summary: 'Arranges repeated Universe objects in concentric hexagonal rings (VVER, HTGR, SFR, and TRISO compacts).',
    equation: 'hex_lat.center = (0., 0.) • hex_lat.pitch = (p,) • hex_lat.universes = [outer_ring, ..., [center]]',
    pitfalls: 'In HexLattice, universes[0] is the OUTERMOST ring (6·N elements for ring N) and the last entry is the 1-element center ring.'
  },
  {
    title: 'openmc.Plot & Geometry Debugging',
    docUrl: `${DOC_BASE}/usersguide/plots.html`,
    summary: 'Generates 2D slice PNGs and 3D voxel files colored by material RGB tuples, and supports overlap verification via openmc --geometry-debug.',
    equation: 'plot.colors = {material: (R, G, B)} • openmc --geometry-debug',
    pitfalls: 'OpenModComp automatically converts your chosen #RRGGBB material hex color into OpenMC (R, G, B) integer tuples inside model.py.'
  }
];
