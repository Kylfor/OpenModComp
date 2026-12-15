// Pure-JS analytic 3D CSG evaluator, bounding box calculator, volume calculator, and model validator.
import { getShapeSurfaceSpecs, getSurfaceBoundary } from './openmcCatalog.js';

export function computeShapeVolume(shape, allShapes = []) {
  const p = shape.params || {};
  switch (shape.type) {
    case 'cylinder': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn, Number(p.rOut ?? p.r) || 0);
      const L = Math.max(0, Number(p.length) || 0);
      return rIn > 0
        ? { volumeCm3: Math.PI * (rOut * rOut - rIn * rIn) * L, note: 'π(r_out² - r_in²)L' }
        : { volumeCm3: Math.PI * rOut * rOut * L, note: 'πr²L' };
    }
    case 'cyl_shell': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn, Number(p.rOut) || 0);
      const L = Math.max(0, Number(p.length) || 0);
      return { volumeCm3: Math.PI * (rOut * rOut - rIn * rIn) * L, note: 'π(r_out² - r_in²)L' };
    }
    case 'box': {
      const wx = Math.max(0, Number(p.wx) || 0);
      const wy = Math.max(0, Number(p.wy) || 0);
      const wz = Math.max(0, Number(p.wz) || 0);
      return { volumeCm3: wx * wy * wz, note: 'wx·wy·wz' };
    }
    case 'sphere': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn, Number(p.rOut ?? p.r) || 0);
      return rIn > 0
        ? { volumeCm3: (4 / 3) * Math.PI * (rOut ** 3 - rIn ** 3), note: '(4/3)π(r_out³ - r_in³)' }
        : { volumeCm3: (4 / 3) * Math.PI * rOut * rOut * rOut, note: '(4/3)πr³' };
    }
    case 'sphere_shell': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn, Number(p.rOut) || 0);
      return { volumeCm3: (4 / 3) * Math.PI * (rOut ** 3 - rIn ** 3), note: '(4/3)π(r_out³ - r_in³)' };
    }
    case 'hex_prism': {
      const s = Math.max(0, Number(p.edgeLength) || 0);
      const L = Math.max(0, Number(p.length) || 0);
      return { volumeCm3: ((3 * Math.sqrt(3)) / 2) * s * s * L, note: '(3√3/2)s²L' };
    }
    case 'cone': {
      const r1 = Math.max(0, Number(p.rBottom) || 0);
      const r2 = Math.max(0, Number(p.rTop) || 0);
      const L = Math.max(0, Number(p.length) || 0);
      return { volumeCm3: (Math.PI * L / 3) * (r1 * r1 + r1 * r2 + r2 * r2), note: '(πL/3)(r₁²+r₁r₂+r₂²)' };
    }
    case 'torus': {
      const a = Math.max(0, Number(p.a) || 0);
      const b = Math.max(0, Number(p.b) || 0);
      const c = Math.max(0, Number(p.c) || 0);
      return { volumeCm3: 2 * Math.PI * Math.PI * a * b * c, note: '2π²·A·B·C' };
    }
    case 'zplane':
    case 'xplane':
    case 'yplane': {
      if (p.mode === 'halfspace') return { volumeCm3: null, note: 'Unbounded half-space' };
      const t = Math.max(0, Number(p.thickness) || 0);
      const ext = Math.max(1, Number(p.extent) || 16);
      return { volumeCm3: t * ext * ext, note: 'Slab (display span)' };
    }
    case 'plane':
      return { volumeCm3: null, note: 'Ax+By+Cz=D half-space' };
    case 'inf_cylinder':
      return { volumeCm3: null, note: 'Infinite cylinder' };
    case 'inf_cone':
      return { volumeCm3: null, note: 'Infinite cone' };
    case 'quadric': {
      const a = Number(p.a) || 0, b = Number(p.b) || 0, c = Number(p.c) || 0;
      const d = Number(p.d) || 0, e = Number(p.e) || 0, f = Number(p.f) || 0;
      const k = Number(p.k) || 0;
      if (a > 0 && b > 0 && c > 0 && d === 0 && e === 0 && f === 0 && k < 0) {
        const rhs = -k;
        const rx = Math.sqrt(rhs / a), ry = Math.sqrt(rhs / b), rz = Math.sqrt(rhs / c);
        return { volumeCm3: (4 / 3) * Math.PI * rx * ry * rz, note: '(4/3)π·rx·ry·rz' };
      }
      return { volumeCm3: null, note: 'Quadric F(x,y,z)≤0' };
    }
    case 'boolean': {
      const a = allShapes.find(s => s.id === p.shapeAId);
      const b = allShapes.find(s => s.id === p.shapeBId);
      if (!a || !b) return { volumeCm3: null, note: 'Select shapes A & B' };
      const va = computeShapeVolume(a, allShapes).volumeCm3;
      const vb = computeShapeVolume(b, allShapes).volumeCm3;
      if (va == null || vb == null) return { volumeCm3: null, note: 'CSG' };
      if (p.op === 'difference') return { volumeCm3: Math.max(0, va - vb), note: 'approx V(A) - V(B)' };
      return { volumeCm3: null, note: 'CSG analytic' };
    }
    default:
      return { volumeCm3: null, note: '—' };
  }
}

function pointInHexagon(dx, dy, edgeLength, orientation = 'y') {
  // Regular hexagon of side s: circumradius R = s, apothem a = s*sqrt(3)/2
  const s = Math.max(1e-9, edgeLength);
  const a = (s * Math.sqrt(3)) / 2;
  let u = Math.abs(dx);
  let v = Math.abs(dy);
  if (orientation === 'x') [u, v] = [v, u];
  // OpenMC orientation='y': flat sides at x = ±a, angled faces at |x|/2 + |y|*sqrt(3)/2 <= a
  if (u > a) return false;
  return 0.5 * u + (Math.sqrt(3) / 2) * v <= a;
}

export function evaluatePointInShape(shape, x, y, z, allShapes = [], depth = 0) {
  if (!shape || depth > 5) return false;
  const p = shape.params || {};
  const dx = x - (Number(p.x0) || 0);
  const dy = y - (Number(p.y0) || 0);
  const dz = z - (Number(p.z0) || 0);

  switch (shape.type) {
    case 'cylinder': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Number(p.rOut ?? p.r) || 0;
      const halfL = (Number(p.length) || 0) / 2;
      const axis = p.axis || 'z';
      let r2, axial;
      if (axis === 'z') { r2 = dx * dx + dy * dy; axial = Math.abs(dz); }
      else if (axis === 'y') { r2 = dx * dx + dz * dz; axial = Math.abs(dy); }
      else { r2 = dy * dy + dz * dz; axial = Math.abs(dx); }
      return axial <= halfL && r2 >= rIn * rIn && r2 <= rOut * rOut;
    }
    case 'cyl_shell': {
      const rIn = Number(p.rIn) || 0;
      const rOut = Number(p.rOut) || 0;
      const halfL = (Number(p.length) || 0) / 2;
      const axis = p.axis || 'z';
      let r2, axial;
      if (axis === 'z') { r2 = dx * dx + dy * dy; axial = Math.abs(dz); }
      else if (axis === 'y') { r2 = dx * dx + dz * dz; axial = Math.abs(dy); }
      else { r2 = dy * dy + dz * dz; axial = Math.abs(dx); }
      return axial <= halfL && r2 >= rIn * rIn && r2 <= rOut * rOut;
    }
    case 'box': {
      return (
        Math.abs(dx) <= (Number(p.wx) || 0) / 2 &&
        Math.abs(dy) <= (Number(p.wy) || 0) / 2 &&
        Math.abs(dz) <= (Number(p.wz) || 0) / 2
      );
    }
    case 'sphere': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Number(p.rOut ?? p.r) || 0;
      const d2 = dx * dx + dy * dy + dz * dz;
      return d2 >= rIn * rIn && d2 <= rOut * rOut;
    }
    case 'sphere_shell': {
      const rIn = Number(p.rIn) || 0;
      const rOut = Number(p.rOut) || 0;
      const d2 = dx * dx + dy * dy + dz * dz;
      return d2 >= rIn * rIn && d2 <= rOut * rOut;
    }
    case 'hex_prism': {
      const halfL = (Number(p.length) || 0) / 2;
      if (Math.abs(dz) > halfL) return false;
      return pointInHexagon(dx, dy, Number(p.edgeLength) || 0, p.orientation || 'y');
    }
    case 'cone': {
      const L = Number(p.length) || 0;
      const halfL = L / 2;
      if (Math.abs(dz) > halfL || L <= 0) return false;
      const t = (dz + halfL) / L;
      const rBot = Number(p.rBottom) || 0;
      const rTop = Number(p.rTop) || 0;
      const rAtZ = rBot + (rTop - rBot) * t;
      return dx * dx + dy * dy <= rAtZ * rAtZ;
    }
    case 'torus': {
      const a = Math.max(1e-6, Number(p.a) || 1);
      const b = Math.max(1e-6, Number(p.b) || 0.5);
      const c = Math.max(1e-6, Number(p.c) || 0.5);
      const ax = p.axis || 'z';
      let rho, axial;
      if (ax === 'z') { rho = Math.hypot(dx, dy); axial = dz; }
      else if (ax === 'y') { rho = Math.hypot(dx, dz); axial = dy; }
      else { rho = Math.hypot(dy, dz); axial = dx; }
      return ((axial * axial) / (b * b)) + (((rho - a) * (rho - a)) / (c * c)) <= 1.0;
    }
    case 'zplane': {
      const z0 = Number(p.z0) || 0;
      if (p.mode === 'halfspace') return p.side === 'above' ? z >= z0 : z <= z0;
      const ht = Math.max(0.001, Number(p.thickness) || 2) / 2;
      return Math.abs(z - z0) <= ht;
    }
    case 'xplane': {
      const x0 = Number(p.x0) || 0;
      if (p.mode === 'halfspace') return p.side === 'above' ? x >= x0 : x <= x0;
      const ht = Math.max(0.001, Number(p.thickness) || 2) / 2;
      return Math.abs(x - x0) <= ht;
    }
    case 'yplane': {
      const y0 = Number(p.y0) || 0;
      if (p.mode === 'halfspace') return p.side === 'above' ? y >= y0 : y <= y0;
      const ht = Math.max(0.001, Number(p.thickness) || 2) / 2;
      return Math.abs(y - y0) <= ht;
    }
    case 'plane': {
      const val = (Number(p.a) || 0) * x + (Number(p.b) || 0) * y + (Number(p.c) || 0) * z - (Number(p.d) || 0);
      return p.side === 'pos' ? val >= 0 : val <= 0;
    }
    case 'inf_cylinder': {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Number(p.rOut ?? p.r) || 0;
      const ax = p.axis || 'z';
      let r2;
      if (ax === 'z') r2 = dx * dx + dy * dy;
      else if (ax === 'y') r2 = dx * dx + dz * dz;
      else r2 = dy * dy + dz * dz;
      return r2 >= rIn * rIn && r2 <= rOut * rOut;
    }
    case 'inf_cone': {
      const r2 = Math.max(1e-9, Number(p.r2) || 0.25);
      const ax = p.axis || 'z';
      let rad2, axial;
      if (ax === 'z') { rad2 = dx * dx + dy * dy; axial = dz; }
      else if (ax === 'y') { rad2 = dx * dx + dz * dz; axial = dy; }
      else { rad2 = dy * dy + dz * dz; axial = dx; }
      if (p.sheet === 'upper' && axial < 0) return false;
      if (p.sheet === 'lower' && axial > 0) return false;
      return rad2 <= r2 * axial * axial;
    }
    case 'quadric': {
      const a = Number(p.a) || 0, b = Number(p.b) || 0, c = Number(p.c) || 0;
      const d = Number(p.d) || 0, e = Number(p.e) || 0, f = Number(p.f) || 0;
      const g = Number(p.g) || 0, h = Number(p.h) || 0, j = Number(p.j) || 0, k = Number(p.k) || 0;
      const val = a * x * x + b * y * y + c * z * z + d * x * y + e * y * z + f * x * z + g * x + h * y + j * z + k;
      return val <= 0;
    }
    case 'boolean': {
      const sA = allShapes.find(s => s.id === p.shapeAId);
      const sB = allShapes.find(s => s.id === p.shapeBId);
      if (!sA || !sB) return false;
      const inA = evaluatePointInShape(sA, x, y, z, allShapes, depth + 1);
      const inB = evaluatePointInShape(sB, x, y, z, allShapes, depth + 1);
      if (p.op === 'difference') return inA && !inB;
      if (p.op === 'intersection') return inA && inB;
      return inA || inB;
    }
    default:
      return false;
  }
}

function resolveUniverseHits(shapesInUniverse, x, y, z, allShapes) {
  const activeHits = [];
  for (const sh of shapesInUniverse) {
    if (evaluatePointInShape(sh, x, y, z, allShapes)) {
      if (sh.autoNest && activeHits.length > 0) {
        // Auto-nested outer cell complements earlier inner cells automatically in generated OpenMC code
        continue;
      }
      activeHits.push(sh);
    }
  }
  return activeHits;
}

export function evaluateSceneAtPoint(state, x, y, z, options = null) {
  const shapes = state.shapes || [];
  const lat = state.lattice;
  const hiddenIds = options?.hiddenIds && options.hiddenIds.size > 0 ? options.hiddenIds : null;

  // Check lattice footprint first if enabled
  if (lat?.enabled) {
    const totW = (Number(lat.cols) || 1) * (Number(lat.pitchX) || 1);
    const totH = (Number(lat.rows) || 1) * (Number(lat.pitchY) || 1);
    const halfZ = (Number(lat.lengthZ) || 10) / 2;

    if (
      Math.abs(x) <= totW / 2 &&
      Math.abs(y) <= totH / 2 &&
      Math.abs(z) <= halfZ
    ) {
      const col = Math.min(lat.cols - 1, Math.max(0, Math.floor((x + totW / 2) / lat.pitchX)));
      // OpenMC RectLattice row 0 is top (+Y)
      const rowFromBottom = Math.min(lat.rows - 1, Math.max(0, Math.floor((y + totH / 2) / lat.pitchY)));
      const row = (lat.rows - 1) - rowFromBottom;
      const key = lat.grid?.[row]?.[col];
      const uDef = lat.universes?.find(u => u.key === key);

      const cx = -totW / 2 + (col + 0.5) * lat.pitchX;
      const cy = -totH / 2 + (rowFromBottom + 0.5) * lat.pitchY;
      const lx = x - cx;
      const ly = y - cy;

      if (uDef?.universeId) {
        const uShapes = shapes.filter(s => s.universe === uDef.universeId && (!hiddenIds || !hiddenIds.has(s.id)));
        const uHits = resolveUniverseHits(uShapes, lx, ly, z, shapes);
        if (uHits.length > 0) {
          return {
            hits: uHits,
            primary: uHits[0],
            overlap: uHits.length > 1,
            latticeSlot: `[${row},${col}] (${key})`,
            materialId: uHits[0].materialId
          };
        }
      }

      return {
        hits: [{ id: 'lat_bg', name: `Lattice Matrix (${key || 'W'})`, materialId: lat.outerMaterialId }],
        primary: { id: 'lat_bg', name: `Lattice Matrix (${key || 'W'})`, materialId: lat.outerMaterialId },
        overlap: false,
        latticeSlot: `[${row},${col}] (${key})`,
        materialId: lat.outerMaterialId
      };
    }
  }

  const rootShapes = shapes.filter(s => (!s.universe || s.universe === 'root') && (!hiddenIds || !hiddenIds.has(s.id)));
  const hits = resolveUniverseHits(rootShapes, x, y, z, shapes);

  return {
    hits,
    primary: hits[0] || null,
    overlap: hits.length > 1,
    latticeSlot: null,
    materialId: hits[0]?.materialId || null
  };
}

export function computeSceneBounds(state) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  const rootShapes = (state.shapes || []).filter(s => !s.universe || s.universe === 'root');
  const toCheck = rootShapes.length > 0 ? rootShapes : (state.shapes || []);

  for (const sh of toCheck) {
    if (sh.type === 'boolean') continue;
    const p = sh.params || {};
    const x0 = Number(p.x0) || 0;
    const y0 = Number(p.y0) || 0;
    const z0 = Number(p.z0) || 0;
    let rx = 1, ry = 1, rz = 1;

    if (sh.type === 'cylinder' || sh.type === 'cyl_shell') {
      const r = sh.type === 'cylinder' ? (Number(p.rOut ?? p.r) || 1) : (Number(p.rOut) || 1);
      const hL = (Number(p.length) || 2) / 2;
      const ax = p.axis || 'z';
      if (ax === 'z') { rx = r; ry = r; rz = hL; }
      else if (ax === 'y') { rx = r; ry = hL; rz = r; }
      else { rx = hL; ry = r; rz = r; }
    } else if (sh.type === 'box') {
      rx = (Number(p.wx) || 2) / 2;
      ry = (Number(p.wy) || 2) / 2;
      rz = (Number(p.wz) || 2) / 2;
    } else if (sh.type === 'sphere' || sh.type === 'sphere_shell') {
      const r = sh.type === 'sphere' ? (Number(p.rOut ?? p.r) || 1) : (Number(p.rOut) || 1);
      rx = ry = rz = r;
    } else if (sh.type === 'hex_prism') {
      const s = Number(p.edgeLength) || 1;
      rx = ry = s;
      rz = (Number(p.length) || 2) / 2;
    } else if (sh.type === 'cone') {
      const r = Math.max(Number(p.rBottom) || 0, Number(p.rTop) || 0, 0.5);
      rx = ry = r;
      rz = (Number(p.length) || 2) / 2;
    } else if (sh.type === 'torus') {
      const a = Number(p.a) || 6, b = Number(p.b) || 1.5, c = Number(p.c) || 1.5;
      const ax = p.axis || 'z';
      if (ax === 'z') { rx = a + c; ry = a + c; rz = b; }
      else if (ax === 'y') { rx = a + c; ry = b; rz = a + c; }
      else { rx = b; ry = a + c; rz = a + c; }
    } else if (sh.type === 'zplane' || sh.type === 'xplane' || sh.type === 'yplane' || sh.type === 'plane') {
      const ext = (Number(p.extent) || 16) / 2;
      rx = ry = rz = ext;
    } else if (sh.type === 'inf_cylinder') {
      const r = Number(p.rOut ?? p.r) || 1.5;
      rx = ry = rz = Math.max(r, 8);
    } else if (sh.type === 'inf_cone' || sh.type === 'quadric') {
      rx = ry = rz = 8;
    }

    minX = Math.min(minX, x0 - rx); maxX = Math.max(maxX, x0 + rx);
    minY = Math.min(minY, y0 - ry); maxY = Math.max(maxY, y0 + ry);
    minZ = Math.min(minZ, z0 - rz); maxZ = Math.max(maxZ, z0 + rz);
  }

  if (state.lattice?.enabled) {
    const hw = ((Number(state.lattice.cols) || 1) * (Number(state.lattice.pitchX) || 1)) / 2;
    const hh = ((Number(state.lattice.rows) || 1) * (Number(state.lattice.pitchY) || 1)) / 2;
    const hz = (Number(state.lattice.lengthZ) || 10) / 2;
    minX = Math.min(minX, -hw); maxX = Math.max(maxX, hw);
    minY = Math.min(minY, -hh); maxY = Math.max(maxY, hh);
    minZ = Math.min(minZ, -hz); maxZ = Math.max(maxZ, hz);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -10, maxX: 10, minY: -10, maxY: 10, minZ: -10, maxZ: 10 };
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

export function validateModel(state, overlapCount = 0, overlapPair = null) {
  const issues = [];
  const shapes = state.shapes || [];
  const mats = state.materials || [];
  const settings = state.settings || {};

  if (shapes.length === 0 && !state.lattice?.enabled) {
    issues.push({ level: 'warn', text: 'Empty geometry — add a shape module or load a preset', tab: 'geometry' });
    return issues;
  }

  // Boundary condition check on root shapes (supports both shape-level & per-surface BCs)
  const rootShapes = shapes.filter(s => !s.universe || s.universe === 'root');
  const shapeHasTerminalBC = (s) => {
    const specs = getShapeSurfaceSpecs(s);
    if (specs.length === 0) return s.boundaryType === 'vacuum' || s.boundaryType === 'reflective';
    return specs.some(sp => {
      const bt = getSurfaceBoundary(s, sp);
      return bt === 'vacuum' || bt === 'reflective';
    });
  };
  const hasBC = rootShapes.some(shapeHasTerminalBC);
  if (!hasBC) {
    issues.push({
      level: 'err',
      text: 'Missing outer vacuum/reflective boundary_type',
      tab: 'geometry',
      shapeId: rootShapes[rootShapes.length - 1]?.id || null
    });
  } else if (rootShapes.length > 1) {
    const outer = rootShapes[rootShapes.length - 1];
    const innerBC = rootShapes.slice(0, -1).find(shapeHasTerminalBC);
    if (outer && !shapeHasTerminalBC(outer) && innerBC) {
      issues.push({
        level: 'warn',
        text: `Inner "${innerBC.name}" has vacuum/reflective while outermost "${outer.name}" is transmission`,
        tab: 'geometry',
        shapeId: outer.id
      });
    }
  }

  // Overlap check
  if (overlapCount > 0) {
    const pairText = overlapPair ? ` (${overlapPair.a.name} ∩ ${overlapPair.b.name})` : '';
    issues.push({
      level: 'err',
      text: `${overlapCount} overlapping px in 2D slice${pairText} — enable Auto-Nest or adjust radii`,
      tab: 'geometry',
      shapeId: overlapPair?.b?.id || overlapPair?.a?.id || null
    });
  } else {
    issues.push({ level: 'ok', text: '0 CSG overlaps', tab: 'geometry' });
  }

  // Unassigned materials
  const unassigned = shapes.filter(s => !s.materialId && s.type !== 'boolean');
  if (unassigned.length > 0) {
    issues.push({
      level: 'warn',
      text: `${unassigned.length} shape(s) assigned void (no material)`,
      tab: 'geometry',
      shapeId: unassigned[0].id
    });
  }

  // Eigenvalue fissile check
  const hasFissile = mats.some(m =>
    (m.components || []).some(c => /^U23[35]|^Pu23[9]|^Pu241/i.test(c.name))
  );
  if (settings.runMode === 'eigenvalue' && !hasFissile) {
    issues.push({ level: 'warn', text: 'Eigenvalue mode with no fissile nuclide (U235/Pu239)', tab: 'materials' });
  }
  if (settings.runMode === 'fixed source' && Number(settings.inactive) > 0) {
    issues.push({ level: 'warn', text: 'Inactive batches ignored in fixed source mode (set to 0)', tab: 'settings' });
  }

  if (issues.every(i => i.level !== 'err' && i.level !== 'warn')) {
    issues.push({ level: 'ok', text: 'Valid OpenMC model', tab: 'geometry' });
  }
  return issues;
}
