// Pure-JS analytic 3D CSG evaluator, bounding box calculator, volume calculator, and model validator.

export function computeShapeVolume(shape, allShapes = []) {
  const p = shape.params || {};
  switch (shape.type) {
    case 'cylinder': {
      const r = Math.max(0, Number(p.r) || 0);
      const L = Math.max(0, Number(p.length) || 0);
      return { volumeCm3: Math.PI * r * r * L, note: 'πr²L' };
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
      const r = Math.max(0, Number(p.r) || 0);
      return { volumeCm3: (4 / 3) * Math.PI * r * r * r, note: '(4/3)πr³' };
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
      const r = Number(p.r) || 0;
      const halfL = (Number(p.length) || 0) / 2;
      const axis = p.axis || 'z';
      if (axis === 'z') return Math.abs(dz) <= halfL && (dx * dx + dy * dy <= r * r);
      if (axis === 'y') return Math.abs(dy) <= halfL && (dx * dx + dz * dz <= r * r);
      return Math.abs(dx) <= halfL && (dy * dy + dz * dz <= r * r);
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
      const r = Number(p.r) || 0;
      return dx * dx + dy * dy + dz * dz <= r * r;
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

export function evaluateSceneAtPoint(state, x, y, z) {
  const shapes = state.shapes || [];
  const lat = state.lattice;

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
        const uShapes = shapes.filter(s => s.universe === uDef.universeId);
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

  const rootShapes = shapes.filter(s => !s.universe || s.universe === 'root');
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
      const r = sh.type === 'cylinder' ? (Number(p.r) || 1) : (Number(p.rOut) || 1);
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
      const r = sh.type === 'sphere' ? (Number(p.r) || 1) : (Number(p.rOut) || 1);
      rx = ry = rz = r;
    } else if (sh.type === 'hex_prism') {
      const s = Number(p.edgeLength) || 1;
      rx = ry = s;
      rz = (Number(p.length) || 2) / 2;
    } else if (sh.type === 'cone') {
      const r = Math.max(Number(p.rBottom) || 0, Number(p.rTop) || 0, 0.5);
      rx = ry = r;
      rz = (Number(p.length) || 2) / 2;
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

  // Boundary condition check on root shapes
  const rootShapes = shapes.filter(s => !s.universe || s.universe === 'root');
  const hasBC = rootShapes.some(s => s.boundaryType === 'vacuum' || s.boundaryType === 'reflective');
  if (!hasBC) {
    issues.push({
      level: 'err',
      text: 'Missing outer vacuum/reflective boundary_type',
      tab: 'geometry',
      shapeId: rootShapes[rootShapes.length - 1]?.id || null
    });
  } else if (rootShapes.length > 1) {
    const outer = rootShapes[rootShapes.length - 1];
    const innerBC = rootShapes.slice(0, -1).find(s => s.boundaryType === 'vacuum' || s.boundaryType === 'reflective');
    if (outer && outer.boundaryType === 'transmission' && innerBC) {
      issues.push({
        level: 'warn',
        text: `Inner "${innerBC.name}" has ${innerBC.boundaryType} while outermost "${outer.name}" is transmission`,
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
