// Clean OpenMC Python API (openmc.Model) script generator + lightweight syntax highlighter.
import { hexToRgbTuple, sanitizePyVar } from './state.js';
import { getShapeSurfaceSpecs, getSurfaceBoundary } from './openmcCatalog.js';

function num(v, d = 4) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0.0';
  return Number(n.toFixed(d)).toString();
}

export function generateOpenMCScript(state) {
  const lines = [];
  const mats = state.materials || [];
  const shapes = state.shapes || [];
  const lat = state.lattice;
  const settings = state.settings || {};
  const src = state.source || {};
  const tallies = state.tallies || [];

  const matVarById = new Map();
  const usedMatVars = new Set();
  for (const m of mats) {
    let v = sanitizePyVar(m.name, 'mat');
    while (usedMatVars.has(v)) v += '_1';
    usedMatVars.add(v);
    matVarById.set(m.id, v);
  }

  lines.push('# =============================================================================');
  lines.push(`# OpenMC Input Script — ${state.meta?.name || 'OpenModComp Model'}`);
  lines.push('# Generated automatically by OpenModComp (https://kylfor.github.io/OpenModComp/)');
  lines.push('# Reference: https://docs.openmc.org/en/stable/pythonapi/index.html');
  lines.push('# =============================================================================');
  lines.push('import openmc');
  lines.push('');

  // --- 1. MATERIALS ---
  lines.push('# 1. MATERIALS');
  if (mats.length === 0) {
    lines.push('materials = openmc.Materials([])');
  } else {
    for (const m of mats) {
      const mv = matVarById.get(m.id);
      lines.push(`${mv} = openmc.Material(name=${JSON.stringify(m.name)})`);
      lines.push(`${mv}.set_density(${JSON.stringify(m.densityUnit || 'g/cm3')}, ${num(m.density, 6)})`);
      if (m.temperature) lines.push(`${mv}.temperature = ${num(m.temperature, 2)}`);
      if (m.depletable) lines.push(`${mv}.depletable = True`);
      if (m.volume && Number(m.volume) > 0) lines.push(`${mv}.volume = ${num(m.volume, 4)}`);
      for (const c of m.components || []) {
        if (!c.name) continue;
        if (c.kind === 'nuclide') {
          lines.push(`${mv}.add_nuclide(${JSON.stringify(c.name)}, ${num(c.value, 6)}, percent_type=${JSON.stringify(c.percentType || 'ao')})`);
        } else {
          lines.push(`${mv}.add_element(${JSON.stringify(c.name)}, ${num(c.value, 6)}, percent_type=${JSON.stringify(c.percentType || 'ao')})`);
        }
      }
      for (const sab of m.sab || []) {
        lines.push(`${mv}.add_s_alpha_beta(${JSON.stringify(sab)})`);
      }
      lines.push('');
    }
    lines.push(`materials = openmc.Materials([${mats.map(m => matVarById.get(m.id)).join(', ')}])`);
  }
  lines.push('');

  // --- 2. SURFACES & CELLS ---
  lines.push('# 2. GEOMETRY (SURFACES, CELLS & UNIVERSES)');
  const shapeVarById = new Map();
  const regionVarById = new Map();
  const cellVarById = new Map();
  const usedShapeVars = new Set();

  for (const sh of shapes) {
    let base = sanitizePyVar(sh.name, 'shape');
    while (usedShapeVars.has(base)) base += '_1';
    usedShapeVars.add(base);
    shapeVarById.set(sh.id, base);
    regionVarById.set(sh.id, `${base}_region`);
    cellVarById.set(sh.id, `${base}_cell`);
  }

  const universeBuckets = new Map();
  for (const sh of shapes) {
    const u = sh.universe || 'root';
    if (!universeBuckets.has(u)) universeBuckets.set(u, []);
    universeBuckets.get(u).push(sh);
  }

  for (const sh of shapes) {
    const v = shapeVarById.get(sh.id);
    const rv = regionVarById.get(sh.id);
    const cv = cellVarById.get(sh.id);
    const p = sh.params || {};
    const surfSpecs = getShapeSurfaceSpecs(sh);
    const bcArg = (key) => {
      const spec = surfSpecs.find(sp => sp.key === key) || { key, defaultToShapeBC: key !== 'inner' && key !== 'apex' };
      const bt = getSurfaceBoundary(sh, spec);
      return bt && bt !== 'transmission' ? `, boundary_type=${JSON.stringify(bt)}` : '';
    };

    lines.push(`# --- ${sh.name} (${sh.type}) ---`);
    if (sh.type === 'cylinder') {
      const ax = p.axis || 'z';
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = num(p.rOut ?? p.r);
      const hL = (Number(p.length) || 0) / 2;
      if (rIn > 0) {
        if (ax === 'z') {
          lines.push(`${v}_in = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.ZPlane(z0=${num((Number(p.z0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.ZPlane(z0=${num((Number(p.z0) || 0) - hL)}${bcArg('bottom')})`);
        } else if (ax === 'y') {
          lines.push(`${v}_in = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.YPlane(y0=${num((Number(p.y0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.YPlane(y0=${num((Number(p.y0) || 0) - hL)}${bcArg('bottom')})`);
        } else {
          lines.push(`${v}_in = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.XPlane(x0=${num((Number(p.x0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.XPlane(x0=${num((Number(p.x0) || 0) - hL)}${bcArg('bottom')})`);
        }
        lines.push(`${rv} = +${v}_in & -${v}_out & +${v}_bot & -${v}_top`);
      } else {
        if (ax === 'z') {
          lines.push(`${v}_cyl = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.ZPlane(z0=${num((Number(p.z0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.ZPlane(z0=${num((Number(p.z0) || 0) - hL)}${bcArg('bottom')})`);
        } else if (ax === 'y') {
          lines.push(`${v}_cyl = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.YPlane(y0=${num((Number(p.y0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.YPlane(y0=${num((Number(p.y0) || 0) - hL)}${bcArg('bottom')})`);
        } else {
          lines.push(`${v}_cyl = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
          lines.push(`${v}_top = openmc.XPlane(x0=${num((Number(p.x0) || 0) + hL)}${bcArg('top')})`);
          lines.push(`${v}_bot = openmc.XPlane(x0=${num((Number(p.x0) || 0) - hL)}${bcArg('bottom')})`);
        }
        lines.push(`${rv} = -${v}_cyl & +${v}_bot & -${v}_top`);
      }
    } else if (sh.type === 'cyl_shell') {
      const ax = p.axis || 'z';
      const hL = (Number(p.length) || 0) / 2;
      if (ax === 'z') {
        lines.push(`${v}_in = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${num(p.rIn)}${bcArg('inner')})`);
        lines.push(`${v}_out = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${num(p.rOut)}${bcArg('outer')})`);
        lines.push(`${v}_top = openmc.ZPlane(z0=${num((Number(p.z0) || 0) + hL)}${bcArg('top')})`);
        lines.push(`${v}_bot = openmc.ZPlane(z0=${num((Number(p.z0) || 0) - hL)}${bcArg('bottom')})`);
      } else if (ax === 'y') {
        lines.push(`${v}_in = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${num(p.rIn)}${bcArg('inner')})`);
        lines.push(`${v}_out = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${num(p.rOut)}${bcArg('outer')})`);
        lines.push(`${v}_top = openmc.YPlane(y0=${num((Number(p.y0) || 0) + hL)}${bcArg('top')})`);
        lines.push(`${v}_bot = openmc.YPlane(y0=${num((Number(p.y0) || 0) - hL)}${bcArg('bottom')})`);
      } else {
        lines.push(`${v}_in = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(p.rIn)}${bcArg('inner')})`);
        lines.push(`${v}_out = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(p.rOut)}${bcArg('outer')})`);
        lines.push(`${v}_top = openmc.XPlane(x0=${num((Number(p.x0) || 0) + hL)}${bcArg('top')})`);
        lines.push(`${v}_bot = openmc.XPlane(x0=${num((Number(p.x0) || 0) - hL)}${bcArg('bottom')})`);
      }
      lines.push(`${rv} = +${v}_in & -${v}_out & +${v}_bot & -${v}_top`);
    } else if (sh.type === 'box') {
      const hz = (Number(p.wz) || 0) / 2;
      lines.push(`${v}_prism = openmc.model.RectangularPrism(width=${num(p.wx)}, height=${num(p.wy)}, axis='z', origin=(${num(p.x0)}, ${num(p.y0)})${bcArg('prism')})`);
      lines.push(`${v}_top = openmc.ZPlane(z0=${num((Number(p.z0) || 0) + hz)}${bcArg('top')})`);
      lines.push(`${v}_bot = openmc.ZPlane(z0=${num((Number(p.z0) || 0) - hz)}${bcArg('bottom')})`);
      lines.push(`${rv} = -${v}_prism & +${v}_bot & -${v}_top`);
    } else if (sh.type === 'sphere') {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = num(p.rOut ?? p.r);
      if (rIn > 0) {
        lines.push(`${v}_in = openmc.Sphere(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(rIn)}${bcArg('inner')})`);
        lines.push(`${v}_out = openmc.Sphere(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        lines.push(`${rv} = +${v}_in & -${v}_out`);
      } else {
        lines.push(`${v}_sph = openmc.Sphere(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        lines.push(`${rv} = -${v}_sph`);
      }
    } else if (sh.type === 'sphere_shell') {
      lines.push(`${v}_in = openmc.Sphere(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(p.rIn)}${bcArg('inner')})`);
      lines.push(`${v}_out = openmc.Sphere(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(p.rOut)}${bcArg('outer')})`);
      lines.push(`${rv} = +${v}_in & -${v}_out`);
    } else if (sh.type === 'hex_prism') {
      const hz = (Number(p.length) || 0) / 2;
      lines.push(`${v}_hex = openmc.model.HexagonalPrism(edge_length=${num(p.edgeLength)}, orientation=${JSON.stringify(p.orientation || 'y')}, origin=(${num(p.x0)}, ${num(p.y0)})${bcArg('prism')})`);
      lines.push(`${v}_top = openmc.ZPlane(z0=${num((Number(p.z0) || 0) + hz)}${bcArg('top')})`);
      lines.push(`${v}_bot = openmc.ZPlane(z0=${num((Number(p.z0) || 0) - hz)}${bcArg('bottom')})`);
      lines.push(`${rv} = -${v}_hex & +${v}_bot & -${v}_top`);
    } else if (sh.type === 'cone') {
      const L = Number(p.length) || 1;
      const rB = Number(p.rBottom) || 0;
      const rT = Number(p.rTop) || 0;
      const z0 = Number(p.z0) || 0;
      const zBot = z0 - L / 2;
      const zTop = z0 + L / 2;
      if (Math.abs(rB - rT) < 1e-6) {
        lines.push(`${v}_cyl = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${num(rB)}${bcArg('outer')})`);
        lines.push(`${v}_top = openmc.ZPlane(z0=${num(zTop)}${bcArg('top')})`);
        lines.push(`${v}_bot = openmc.ZPlane(z0=${num(zBot)}${bcArg('bottom')})`);
        lines.push(`${rv} = -${v}_cyl & +${v}_bot & -${v}_top`);
      } else {
        const slope = (rT - rB) / L;
        const zApex = zBot - rB / slope;
        lines.push(`${v}_cone = openmc.ZCone(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(zApex)}, r2=${num(slope * slope, 6)}${bcArg('outer')})`);
        lines.push(`${v}_top = openmc.ZPlane(z0=${num(zTop)}${bcArg('top')})`);
        lines.push(`${v}_bot = openmc.ZPlane(z0=${num(zBot)}${bcArg('bottom')})`);
        lines.push(`${rv} = -${v}_cone & +${v}_bot & -${v}_top`);
      }
    } else if (sh.type === 'torus') {
      const ax = p.axis || 'z';
      const cls = ax === 'x' ? 'XTorus' : ax === 'y' ? 'YTorus' : 'ZTorus';
      lines.push(`${v}_tor = openmc.${cls}(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, a=${num(p.a)}, b=${num(p.b)}, c=${num(p.c)}${bcArg('outer')})`);
      lines.push(`${rv} = -${v}_tor`);
    } else if (sh.type === 'zplane' || sh.type === 'xplane' || sh.type === 'yplane') {
      const axisChar = sh.type[0];
      const cls = `${axisChar.toUpperCase()}Plane`;
      const coordKey = `${axisChar}0`;
      const c0 = Number(p[coordKey]) || 0;
      if (p.mode === 'halfspace') {
        lines.push(`${v}_pln = openmc.${cls}(${coordKey}=${num(c0)}${bcArg('plane')})`);
        lines.push(`${rv} = ${p.side === 'above' ? '+' : '-'}${v}_pln`);
      } else {
        const ht = Math.max(0.001, Number(p.thickness) || 2) / 2;
        lines.push(`${v}_lo = openmc.${cls}(${coordKey}=${num(c0 - ht)}${bcArg('lo')})`);
        lines.push(`${v}_hi = openmc.${cls}(${coordKey}=${num(c0 + ht)}${bcArg('hi')})`);
        lines.push(`${rv} = +${v}_lo & -${v}_hi`);
      }
    } else if (sh.type === 'plane') {
      lines.push(`${v}_pln = openmc.Plane(a=${num(p.a)}, b=${num(p.b)}, c=${num(p.c)}, d=${num(p.d)}${bcArg('plane')})`);
      lines.push(`${rv} = ${p.side === 'pos' ? '+' : '-'}${v}_pln`);
    } else if (sh.type === 'inf_cylinder') {
      const ax = p.axis || 'z';
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = num(p.rOut ?? p.r);
      if (rIn > 0) {
        if (ax === 'z') {
          lines.push(`${v}_in = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${rOut}${bcArg('outer')})`);
        } else if (ax === 'y') {
          lines.push(`${v}_in = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        } else {
          lines.push(`${v}_in = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${num(rIn)}${bcArg('inner')})`);
          lines.push(`${v}_out = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        }
        lines.push(`${rv} = +${v}_in & -${v}_out`);
      } else {
        if (ax === 'z') lines.push(`${v}_cyl = openmc.ZCylinder(x0=${num(p.x0)}, y0=${num(p.y0)}, r=${rOut}${bcArg('outer')})`);
        else if (ax === 'y') lines.push(`${v}_cyl = openmc.YCylinder(x0=${num(p.x0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        else lines.push(`${v}_cyl = openmc.XCylinder(y0=${num(p.y0)}, z0=${num(p.z0)}, r=${rOut}${bcArg('outer')})`);
        lines.push(`${rv} = -${v}_cyl`);
      }
    } else if (sh.type === 'inf_cone') {
      const ax = p.axis || 'z';
      const cls = ax === 'x' ? 'XCone' : ax === 'y' ? 'YCone' : 'ZCone';
      const pCls = ax === 'x' ? 'XPlane' : ax === 'y' ? 'YPlane' : 'ZPlane';
      const pArg = `${ax}0=${num(p[`${ax}0`])}`;
      lines.push(`${v}_cone = openmc.${cls}(x0=${num(p.x0)}, y0=${num(p.y0)}, z0=${num(p.z0)}, r2=${num(p.r2, 6)}${bcArg('outer')})`);
      if (p.sheet === 'upper') {
        lines.push(`${v}_apex = openmc.${pCls}(${pArg}${bcArg('apex')})`);
        lines.push(`${rv} = -${v}_cone & +${v}_apex`);
      } else if (p.sheet === 'lower') {
        lines.push(`${v}_apex = openmc.${pCls}(${pArg}${bcArg('apex')})`);
        lines.push(`${rv} = -${v}_cone & -${v}_apex`);
      } else {
        lines.push(`${rv} = -${v}_cone`);
      }
    } else if (sh.type === 'quadric') {
      lines.push(`${v}_quad = openmc.Quadric(a=${num(p.a, 6)}, b=${num(p.b, 6)}, c=${num(p.c, 6)}, d=${num(p.d, 6)}, e=${num(p.e, 6)}, f=${num(p.f, 6)}, g=${num(p.g, 6)}, h=${num(p.h, 6)}, j=${num(p.j, 6)}, k=${num(p.k, 6)}${bcArg('outer')})`);
      lines.push(`${rv} = -${v}_quad`);
    } else if (sh.type === 'boolean') {
      const rA = regionVarById.get(p.shapeAId) || 'None';
      const rB = regionVarById.get(p.shapeBId) || 'None';
      const expr = p.op === 'difference' ? `${rA} & ~(${rB})` : p.op === 'intersection' ? `${rA} & ${rB}` : `${rA} | ${rB}`;
      lines.push(`${rv} = ${expr}`);
    }

    // Apply auto-nest complements against earlier shapes in same universe
    let finalRegionExpr = rv;
    if (sh.autoNest) {
      const peers = universeBuckets.get(sh.universe || 'root') || [];
      const myIdx = peers.findIndex(s => s.id === sh.id);
      const innerComps = peers.slice(0, myIdx).map(s => `~(${regionVarById.get(s.id)})`);
      if (innerComps.length > 0) {
        finalRegionExpr = `${rv} & ${innerComps.join(' & ')}`;
      }
    }

    const fillArg = sh.materialId && matVarById.has(sh.materialId)
      ? `, fill=${matVarById.get(sh.materialId)}`
      : '';
    lines.push(`${cv} = openmc.Cell(name=${JSON.stringify(sh.name)}${fillArg}, region=${finalRegionExpr})`);
    lines.push('');
  }

  // --- 3. UNIVERSES & LATTICE ---
  const rootCells = (universeBuckets.get('root') || []).map(s => cellVarById.get(s.id));

  if (lat?.enabled) {
    lines.push('# 3. PIN UNIVERSES & RECTANGULAR LATTICE');
    const uVars = new Map();
    for (const u of lat.universes || []) {
      const uVar = sanitizePyVar(u.universeId || u.key, 'univ');
      uVars.set(u.key, uVar);
      const uShapes = universeBuckets.get(u.universeId) || [];
      const outerFill = lat.outerMaterialId && matVarById.has(lat.outerMaterialId)
        ? `fill=${matVarById.get(lat.outerMaterialId)}`
        : '';

      if (uShapes.length > 0) {
        const uCells = uShapes.map(s => cellVarById.get(s.id));
        const compExpr = uShapes.map(s => `~(${regionVarById.get(s.id)})`).join(' & ');
        lines.push(`${uVar}_bg = openmc.Cell(name=${JSON.stringify(u.name + ' Matrix')}${outerFill ? `, ${outerFill}` : ''}, region=${compExpr})`);
        lines.push(`${uVar} = openmc.Universe(name=${JSON.stringify(u.name)}, cells=[${[...uCells, `${uVar}_bg`].join(', ')}])`);
      } else {
        lines.push(`${uVar}_cell = openmc.Cell(name=${JSON.stringify(u.name)}${outerFill ? `, ${outerFill}` : ''})`);
        lines.push(`${uVar} = openmc.Universe(name=${JSON.stringify(u.name)}, cells=[${uVar}_cell])`);
      }
    }

    const totW = (Number(lat.cols) || 1) * (Number(lat.pitchX) || 1);
    const totH = (Number(lat.rows) || 1) * (Number(lat.pitchY) || 1);
    const halfZ = (Number(lat.lengthZ) || 10) / 2;

    lines.push('');
    lines.push(`${sanitizePyVar(lat.name, 'lattice')} = openmc.RectLattice(name=${JSON.stringify(lat.name)})`);
    const latVar = sanitizePyVar(lat.name, 'lattice');
    lines.push(`${latVar}.lower_left = (${num(-totW / 2)}, ${num(-totH / 2)})`);
    lines.push(`${latVar}.pitch = (${num(lat.pitchX)}, ${num(lat.pitchY)})`);
    lines.push(`${latVar}.universes = [`);
    for (let r = 0; r < lat.rows; r++) {
      const rowVars = (lat.grid[r] || []).map(k => uVars.get(k) || 'None');
      lines.push(`    [${rowVars.join(', ')}],`);
    }
    lines.push(']');
    const outerBgVar = `${latVar}_outer_bg`;
    const outerMatFill = lat.outerMaterialId && matVarById.has(lat.outerMaterialId)
      ? `fill=${matVarById.get(lat.outerMaterialId)}`
      : '';
    lines.push(`${outerBgVar} = openmc.Universe(cells=[openmc.Cell(${outerMatFill})])`);
    lines.push(`${latVar}.outer = ${outerBgVar}`);
    lines.push(`${latVar}_box = openmc.model.RectangularPrism(width=${num(totW)}, height=${num(totH)}, axis='z')`);
    lines.push(`${latVar}_ztop = openmc.ZPlane(z0=${num(halfZ)})`);
    lines.push(`${latVar}_zbot = openmc.ZPlane(z0=${num(-halfZ)})`);
    lines.push(`${latVar}_region = -${latVar}_box & +${latVar}_zbot & -${latVar}_ztop`);
    lines.push(`${latVar}_cell = openmc.Cell(name=${JSON.stringify(lat.name + '_cell')}, fill=${latVar}, region=${latVar}_region)`);

    // Complement lattice region out of root cells so there is zero overlap
    const patchedRoots = [];
    for (const sh of (universeBuckets.get('root') || [])) {
      const cv = cellVarById.get(sh.id);
      if (sh.autoNest) {
        lines.push(`${cv}.region = ${cv}.region & ~(${latVar}_region)`);
      }
      patchedRoots.push(cv);
    }
    lines.push('');
    lines.push(`geometry = openmc.Geometry([${[...patchedRoots, `${latVar}_cell`].join(', ')}])`);
  } else {
    lines.push(`geometry = openmc.Geometry([${rootCells.join(', ')}])`);
  }
  lines.push('');

  // --- 4. SETTINGS & SOURCE ---
  lines.push('# 4. SETTINGS & INDEPENDENT SOURCE');
  lines.push('settings = openmc.Settings()');
  lines.push(`settings.run_mode = ${JSON.stringify(settings.runMode || 'eigenvalue')}`);
  lines.push(`settings.batches = ${Math.max(1, parseInt(settings.batches, 10) || 100)}`);
  if (settings.runMode !== 'fixed source') {
    lines.push(`settings.inactive = ${Math.max(0, parseInt(settings.inactive, 10) || 20)}`);
  }
  lines.push(`settings.particles = ${Math.max(10, parseInt(settings.particles, 10) || 10000)}`);
  lines.push(`settings.temperature = {'default': ${num(settings.temperature || 293.6, 2)}, 'method': ${JSON.stringify(settings.temperatureMethod || 'interpolation')}}`);
  if (settings.photonTransport) lines.push('settings.photon_transport = True');
  if (settings.survivalBiasing) lines.push('settings.survival_biasing = True');

  if (src.enabled) {
    const [cx, cy, cz] = src.center || [0, 0, 0];
    if (src.spaceType === 'point') {
      lines.push(`space_dist = openmc.stats.Point((${num(cx)}, ${num(cy)}, ${num(cz)}))`);
    } else if (src.spaceType === 'cylinder') {
      const h = (Number(src.height) || 5) / 2;
      lines.push(`r_dist = openmc.stats.PowerLaw(0.0, ${num(src.radius || 0.5)}, 1.0)`);
      lines.push('phi_dist = openmc.stats.Uniform(0.0, 2.0 * 3.141592653589793)');
      lines.push(`z_dist = openmc.stats.Uniform(${num(cz - h)}, ${num(cz + h)})`);
      lines.push(`space_dist = openmc.stats.CylindricalIndependent(r=r_dist, phi=phi_dist, z=z_dist, origin=(${num(cx)}, ${num(cy)}, 0.0))`);
    } else {
      const [hx, hy, hz] = src.halfWidths || [1, 1, 1];
      const fConstraint = settings.runMode === 'eigenvalue' && src.onlyFissionable ? ', only_fissionable=True' : '';
      lines.push(`space_dist = openmc.stats.Box((${num(cx - hx)}, ${num(cy - hy)}, ${num(cz - hz)}), (${num(cx + hx)}, ${num(cy + hy)}, ${num(cz + hz)})${fConstraint})`);
    }

    if (src.energyType === 'discrete') {
      const eEv = (Number(src.discreteEnergyMeV) || 2.0) * 1e6;
      lines.push(`energy_dist = openmc.stats.Discrete([${eEv.toExponential(3)}], [1.0])`);
    } else if (src.energyType === 'tabular_histogram') {
      const xs = String(src.tabularEnergies || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite);
      const ps = String(src.tabularProbs || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite);
      if (xs.length >= 2 && ps.length === xs.length) {
        // Convert bin probabilities p[1..N-1] into probability densities p_dens[i] = p[i+1] / dE_i
        const dens = [];
        for (let i = 0; i < xs.length - 1; i++) {
          const dE = Math.max(1e-9, xs[i + 1] - xs[i]);
          dens.push((ps[i + 1] / dE).toExponential(4));
        }
        dens.push('0.0');
        lines.push(`# Converted MCNP bin probabilities to OpenMC histogram densities (p_bin / dE)`);
        lines.push(`energy_dist = openmc.stats.Tabular([${xs.map(v => v.toExponential(3)).join(', ')}], [${dens.join(', ')}], interpolation='histogram')`);
      } else {
        lines.push('energy_dist = openmc.stats.Watt()');
      }
    } else if (src.energyType === 'maxwell') {
      const thetaEv = (Number(src.maxwellTempMeV) || 1.2895) * 1e6;
      lines.push(`energy_dist = openmc.stats.Maxwell(theta=${thetaEv.toExponential(4)})`);
    } else {
      lines.push('energy_dist = openmc.stats.Watt()');
    }

    const strengthArg = settings.runMode === 'fixed source' ? `, strength=${Number(src.strength || 1.0).toExponential(3)}` : '';
    lines.push(`source = openmc.IndependentSource(space=space_dist, angle=openmc.stats.Isotropic(), energy=energy_dist, particle=${JSON.stringify(src.particle || 'neutron')}${strengthArg})`);
    lines.push('settings.source = source');
  }

  if (settings.runMode === 'eigenvalue' && settings.entropyMesh) {
    const [nx, ny, nz] = settings.entropyShape || [5, 5, 5];
    lines.push('entropy_mesh = openmc.RegularMesh()');
    lines.push(`entropy_mesh.dimension = (${nx}, ${ny}, ${nz})`);
    lines.push('entropy_mesh.lower_left = (-5.0, -5.0, -5.0)');
    lines.push('entropy_mesh.upper_right = (5.0, 5.0, 5.0)');
    lines.push('settings.entropy_mesh = entropy_mesh');
  }
  lines.push('');

  // --- 5. TALLIES ---
  lines.push('# 5. TALLIES');
  if (tallies.length === 0) {
    lines.push('tallies = openmc.Tallies([])');
  } else {
    const tVars = [];
    for (const t of tallies) {
      const tv = sanitizePyVar(t.name, 'tally');
      tVars.push(tv);
      lines.push(`${tv} = openmc.Tally(name=${JSON.stringify(t.name)})`);
      const filterExprs = [];
      if (t.filterType === 'cell' && t.targetShapeId && cellVarById.has(t.targetShapeId)) {
        filterExprs.push(`openmc.CellFilter(${cellVarById.get(t.targetShapeId)})`);
      } else if (t.filterType === 'material' && t.targetMaterialId && matVarById.has(t.targetMaterialId)) {
        filterExprs.push(`openmc.MaterialFilter(${matVarById.get(t.targetMaterialId)})`);
      } else if (t.filterType === 'mesh') {
        const [mx, my, mz] = t.meshShape || [10, 10, 1];
        lines.push(`${tv}_mesh = openmc.RegularMesh()`);
        lines.push(`${tv}_mesh.dimension = (${mx}, ${my}, ${mz})`);
        lines.push(`${tv}_mesh.lower_left = (-6.0, -6.0, -6.0)`);
        lines.push(`${tv}_mesh.upper_right = (6.0, 6.0, 6.0)`);
        filterExprs.push(`openmc.MeshFilter(${tv}_mesh)`);
      } else if (t.filterType === 'cyl_mesh') {
        const [nr, nphi, nz] = t.meshShape || [8, 1, 10];
        lines.push(`${tv}_mesh = openmc.CylindricalMesh(r_grid=[0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0], z_grid=[-6.0, 0.0, 6.0], phi_grid=[0.0, 6.2831853])  # ${nr}x${nphi}x${nz}`);
        filterExprs.push(`openmc.MeshFilter(${tv}_mesh)`);
      }
      if (t.particleFilter && t.particleFilter !== 'all') {
        filterExprs.push(`openmc.ParticleFilter([${JSON.stringify(t.particleFilter)}])`);
      }
      if (t.energyGroups) {
        filterExprs.push('openmc.EnergyFilter([0.0, 0.625, 1.0e5, 2.0e7])');
      }
      lines.push(`${tv}.filters = [${filterExprs.join(', ')}]`);
      lines.push(`${tv}.scores = [${(t.scores || ['flux']).map(s => JSON.stringify(s)).join(', ')}]`);
      lines.push('');
    }
    lines.push(`tallies = openmc.Tallies([${tVars.join(', ')}])`);
  }
  lines.push('');

  // --- 6. PLOTS (Using exact Material Hex Colors!) ---
  if (settings.includePlots && mats.length > 0) {
    lines.push('# 6. GEOMETRY PLOTS (Material Hex -> RGB Tuples)');
    lines.push('plot_colors = {');
    for (const m of mats) {
      const [r, g, b] = hexToRgbTuple(m.hex);
      lines.push(`    ${matVarById.get(m.id)}: (${r}, ${g}, ${b}),  # ${m.hex}`);
    }
    lines.push('}');
    lines.push("plot_xy = openmc.Plot(name='slice_xy')");
    lines.push("plot_xy.basis = 'xy'");
    lines.push(`plot_xy.origin = (0.0, 0.0, ${num(state.view?.slicePos || 0, 2)})`);
    lines.push('plot_xy.width = (20.0, 20.0)');
    lines.push('plot_xy.pixels = (1200, 1200)');
    lines.push("plot_xy.color_by = 'material'");
    lines.push('plot_xy.colors = plot_colors');
    lines.push('plots = openmc.Plots([plot_xy])');
    lines.push('');
    lines.push('# 7. BUILD & RUN MODEL');
    lines.push('model = openmc.Model(geometry=geometry, materials=materials, settings=settings, tallies=tallies, plots=plots)');
  } else {
    lines.push('# 6. BUILD & RUN MODEL');
    lines.push('model = openmc.Model(geometry=geometry, materials=materials, settings=settings, tallies=tallies)');
  }
  lines.push('model.export_to_model_xml()');
  lines.push('# Verify zero overlaps via: openmc --geometry-debug');
  lines.push('# model.run()');

  return {
    code: lines.join('\n'),
    lineCount: lines.length
  };
}

export function highlightPython(code) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return code
    .split('\n')
    .map(line => {
      const commentIdx = (() => {
        let inStr = false;
        let q = '';
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (inStr) {
            if (ch === q && line[i - 1] !== '\\') inStr = false;
          } else {
            if (ch === '"' || ch === "'") { inStr = true; q = ch; }
            else if (ch === '#') return i;
          }
        }
        return -1;
      })();

      const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
      const comPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

      let html = esc(codePart)
        .replace(/(&quot;[^&]*&quot;|'[^']*')/g, '<span class="tok-str">$1</span>')
        .replace(/\b(import|from|as|True|False|None)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/\b(openmc(?:\.[A-Za-z0-9_]+)*)\b/g, '<span class="tok-api">$1</span>')
        .replace(/\b(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/g, '<span class="tok-num">$1</span>');

      if (comPart) {
        html += `<span class="tok-com">${esc(comPart)}</span>`;
      }
      return html;
    })
    .join('\n');
}
