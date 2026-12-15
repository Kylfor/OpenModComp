// Modular UI controller for Geometry, Materials, Lattices, Settings & Source, Tallies, and OpenMC Docs.
import {
  SHAPE_MODULES,
  MATERIAL_LIBRARY,
  SAB_TABLES,
  REFERENCE_SECTIONS,
  DOC_BASE,
  BOUNDARY_TYPES,
  getShapeSurfaceSpecs,
  getSurfaceBoundary
} from './openmcCatalog.js';
import { computeShapeVolume } from './csgEngine.js';
import { uid, clone, hexToRgbTuple } from './state.js';
import { generateOpenMCScript } from './codeGenerator.js';
import { downloadColabNotebook } from './colabExporter.js';

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SVG = {
  chevDown: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
  chevRight: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  up: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
  down: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>',
  dup: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  close: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  ext: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  eye: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
  target: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>'
};

function contrastTextColor(hex) {
  const [r, g, b] = hexToRgbTuple(hex);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.56 ? '#0f172a' : '#ffffff';
}

export function patchLiveCardReadouts(container, state) {
  const mats = state.materials || [];
  const shapes = state.shapes || [];
  for (const sh of shapes) {
    const card = container.querySelector(`[data-shape-card="${sh.id}"]`);
    if (!card) continue;
    const mat = mats.find(m => m.id === sh.materialId);
    const vol = computeShapeVolume(sh, shapes);
    const mass = (vol.volumeCm3 != null && mat && mat.densityUnit === 'g/cm3')
      ? `${(vol.volumeCm3 * Number(mat.density)).toFixed(2)} g`
      : '—';
    const pill = card.querySelector('.volume-pill');
    if (pill) {
      pill.innerHTML = `<span>Vol: ${vol.volumeCm3 != null ? `${vol.volumeCm3.toFixed(3)} cm³` : 'CSG'} (${vol.note})</span><span>Mass: ${mass}</span>`;
    }
    const sw = card.querySelector('.swatch');
    if (sw) sw.style.background = mat?.hex || '#64748b';
  }
  for (const m of mats) {
    const card = container.querySelector(`[data-mat-card="${m.id}"]`);
    if (!card) continue;
    const sw = card.querySelector('.swatch');
    if (sw) sw.style.background = m.hex || '#38bdf8';
    const opLbl = card.querySelector(`[data-mat-op-lbl="${m.id}"]`);
    if (opLbl) opLbl.textContent = `3D Opacity (${Math.round((m.opacity ?? 1) * 100)}%)`;
    const colorPicker = card.querySelector(`[data-mat-color="${m.id}"]`);
    if (colorPicker && document.activeElement !== colorPicker) colorPicker.value = m.hex || '#38bdf8';
    const hexInput = card.querySelector(`[data-mat-hex="${m.id}"]`);
    if (hexInput && document.activeElement !== hexInput) hexInput.value = m.hex || '#38bdf8';
  }
}

export function renderSidebar(container, store, { viewer2d, viewer3d, showToast, runner }) {
  const state = store.getState();
  const tab = state.ui?.activeTab || 'geometry';

  if (tab === 'geometry') renderGeometryTab(container, state, store, { viewer2d, viewer3d, showToast });
  else if (tab === 'materials') renderMaterialsTab(container, state, store, showToast);
  else if (tab === 'lattices') renderLatticesTab(container, state, store, showToast);
  else if (tab === 'settings') renderSettingsTab(container, state, store);
  else if (tab === 'tallies') renderTalliesTab(container, state, store, showToast);
  else if (tab === 'run') renderRunTab(container, state, store, { showToast, runner });
  else if (tab === 'reference') renderReferenceTab(container);
}

const SHAPE_ICONS = {
  cylinder: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7" ry="2.8"/><path d="M5 5.5v13c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8v-13"/></svg>',
  cyl_shell: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><ellipse cx="12" cy="5.5" rx="3.4" ry="1.2"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/></svg>',
  inf_cylinder: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><line x1="6" y1="2.5" x2="6" y2="21.5"/><line x1="18" y1="2.5" x2="18" y2="21.5"/><ellipse cx="12" cy="12" rx="6" ry="2.4" stroke-dasharray="2 2"/></svg>',
  box: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2.5 21 7 21 17 12 21.5 3 17 3 7 12 2.5"/><polyline points="3 7 12 11.5 21 7"/><line x1="12" y1="11.5" x2="12" y2="21.5"/></svg>',
  sphere: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.2"/></svg>',
  sphere_shell: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.3"/></svg>',
  hex_prism: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2.5 20 7 20 17 12 21.5 4 17 4 7 12 2.5"/></svg>',
  cone: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="5.5" rx="4" ry="1.6"/><path d="M8 5.5L4.5 18.5c0 1.6 3.36 2.8 7.5 2.8s7.5-1.2 7.5-2.8L16 5.5"/></svg>',
  inf_cone: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 3 20 20 4 20 12 3"/></svg>',
  torus: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="5.5"/><ellipse cx="12" cy="12" rx="4" ry="2"/></svg>',
  zplane: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="3 12 12 7 21 12 12 17 3 12"/><line x1="12" y1="3" x2="12" y2="7"/></svg>',
  xplane: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="9 4 15 7 15 20 9 17 9 4"/><line x1="3" y1="12" x2="9" y2="12"/></svg>',
  yplane: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="5 6 19 6 19 18 5 18 5 6"/><line x1="12" y1="18" x2="12" y2="22"/></svg>',
  plane: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="4 16 14 4 20 8 10 20 4 16"/></svg>',
  quadric: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-25 12 12)"/><ellipse cx="12" cy="12" rx="5" ry="9" transform="rotate(-25 12 12)" stroke-dasharray="2 2"/></svg>',
  boolean: '<svg class="csg-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="11" height="11"/><rect x="9.5" y="9.5" width="11" height="11"/></svg>'
};

const SHAPE_SHORT_API = {
  cylinder: 'ZCylinder',
  cyl_shell: 'CylShell',
  inf_cylinder: 'InfCyl',
  box: 'RectPrism',
  sphere: 'Sphere',
  sphere_shell: 'SphShell',
  hex_prism: 'HexPrism',
  cone: 'Frustum',
  inf_cone: 'ZCone',
  torus: 'ZTorus',
  zplane: 'ZPlane',
  xplane: 'XPlane',
  yplane: 'YPlane',
  plane: 'Plane',
  quadric: 'Quadric',
  boolean: 'Boolean'
};

function renderGeometryTab(container, state, store, { showToast }) {
  const mats = state.materials || [];
  const shapes = state.shapes || [];
  const latUnivs = (state.lattice?.universes || []).map(u => u.universeId).filter(Boolean);
  const existingUnivs = shapes.map(s => s.universe).filter(Boolean);
  const universeOptions = ['root', ...new Set([...latUnivs, ...existingUnivs])];

  const orderedShapes = [
    'cylinder', 'cyl_shell', 'box', 'sphere', 'sphere_shell', 'hex_prism',
    'torus', 'cone', 'zplane', 'xplane', 'yplane', 'plane',
    'inf_cylinder', 'inf_cone', 'quadric', 'boolean'
  ].map(id => SHAPE_MODULES.find(m => m.id === id)).filter(Boolean);

  const selectedShape = shapes.find(s => s.id === state.ui?.selectedShapeId);
  const activePrim = selectedShape?.type || 'cylinder';
  const hiddenIds = new Set(state.view?.hiddenShapeIds || []);
  const highlightIds = new Set(state.view?.highlightedShapeIds || []);
  const visibleCount = shapes.filter(s => !hiddenIds.has(s.id)).length;

  const csgRowsHtml = orderedShapes.map(m => `
    <button class="csg-row ${m.id === activePrim ? 'active-prim' : ''}" data-add-shape="${m.id}" data-search="${escHtml((m.name + ' ' + m.openmcClass + ' ' + m.description).toLowerCase())}" title="${escHtml(m.description)}">
      <span class="csg-row-left">
        ${SHAPE_ICONS[m.id] || ''}
        <span class="csg-row-name">${escHtml(m.name)}</span>
      </span>
      <span class="csg-row-api">${SHAPE_SHORT_API[m.id] || escHtml(m.openmcClass)}</span>
    </button>
  `).join('');

  const cardsHtml = shapes.length === 0
    ? `<div class="card"><p class="section-desc">No shapes yet. Pick a primitive or shell above — 2D, 3D, and Python update automatically.</p></div>`
    : shapes.map((sh, idx) => {
        const mod = SHAPE_MODULES.find(m => m.id === sh.type) || SHAPE_MODULES[0];
        const mat = mats.find(m => m.id === sh.materialId);
        const vol = computeShapeVolume(sh, shapes);
        const mass = (vol.volumeCm3 != null && mat && mat.densityUnit === 'g/cm3')
          ? `${(vol.volumeCm3 * Number(mat.density)).toFixed(2)} g`
          : '—';
        const isExpanded = state.ui?.selectedShapeId === sh.id || shapes.length <= 2;

        const fieldsHtml = mod.fields.map(f => {
          let val = sh.params?.[f.key];
          if (val === undefined && f.key === 'rOut') val = sh.params?.r;
          if (val === undefined && f.key === 'rIn') val = 0;
          val = val ?? '';
          if (f.type === 'select') {
            return `
              <div class="field">
                <label>${escHtml(f.label)}</label>
                <select data-shp="${sh.id}" data-param="${f.key}">
                  ${f.options.map(o => `<option value="${o}" ${val === o ? 'selected' : ''}>${o}</option>`).join('')}
                </select>
              </div>`;
          }
          if (f.type === 'shape_ref') {
            const others = shapes.filter(o => o.id !== sh.id);
            return `
              <div class="field">
                <label>${escHtml(f.label)}</label>
                <select data-shp="${sh.id}" data-param="${f.key}">
                  <option value="">-- Select Shape --</option>
                  ${others.map(o => `<option value="${o.id}" ${val === o.id ? 'selected' : ''}>${escHtml(o.name)}</option>`).join('')}
                </select>
              </div>`;
          }
          return `
            <div class="field">
              <label>${escHtml(f.label)}</label>
              <input type="number" step="${f.step ?? '0.1'}" ${f.min != null ? `min="${f.min}"` : ''} value="${val}" data-shp="${sh.id}" data-param="${f.key}" />
            </div>`;
        }).join('');

        const surfSpecs = getShapeSurfaceSpecs(sh);
        const hasCustomSurfBC = surfSpecs.some(sp => {
          const cur = getSurfaceBoundary(sh, sp);
          const def = sp.defaultToShapeBC ? (sh.boundaryType || 'transmission') : 'transmission';
          return cur !== def;
        });
        const bcSummaryText = hasCustomSurfBC
          ? 'per-surface BC'
          : (sh.boundaryType || 'transmission');

        const surfBcHtml = surfSpecs.length > 0 ? `
          <details class="surface-bc-details field full" ${hasCustomSurfBC ? 'open' : ''}>
            <summary class="surface-bc-summary">
              <span class="surface-bc-title"><span class="surface-bc-caret" aria-hidden="true">▸</span> Per-Surface Boundaries (${surfSpecs.length})</span>
              ${hasCustomSurfBC ? '<span class="surface-bc-badge">Custom</span>' : '<span class="surface-bc-hint">Planes / walls</span>'}
            </summary>
            <div class="surface-bc-grid">
              ${surfSpecs.map(sp => {
                const cur = getSurfaceBoundary(sh, sp);
                return `
                  <div class="surface-bc-row">
                    <label for="sbc_${sh.id}_${sp.key}">${escHtml(sp.label)}</label>
                    <select id="sbc_${sh.id}_${sp.key}" data-surf-bc="${sp.key}" data-shp="${sh.id}">
                      ${BOUNDARY_TYPES.map(bt => `<option value="${bt}" ${cur === bt ? 'selected' : ''}>${bt}</option>`).join('')}
                    </select>
                  </div>`;
              }).join('')}
            </div>
          </details>
        ` : '';

        const isHiddenVis = hiddenIds.has(sh.id);
        const isHighlighted = highlightIds.has(sh.id);
        const isSolo = !isHiddenVis && shapes.length > 1 && visibleCount === 1;

        return `
          <div class="card ${isExpanded ? 'selected' : ''} ${isHiddenVis ? 'is-hidden-vis' : ''} ${isHighlighted ? 'is-highlighted' : ''}" data-shape-card="${sh.id}">
            <div class="card-head">
              <div class="card-title-row">
                <button class="collapse-btn" data-toggle-shp="${sh.id}" aria-expanded="${isExpanded}" aria-label="${isExpanded ? 'Collapse' : 'Expand'} ${escHtml(sh.name)}">${isExpanded ? SVG.chevDown : SVG.chevRight}</button>
                <button class="vis-btn ${isHiddenVis ? 'is-off' : ''}" data-vis-shp="${sh.id}" aria-pressed="${!isHiddenVis}" aria-label="${isHiddenVis ? 'Show' : 'Hide'} ${escHtml(sh.name)} in visualization" title="${isHiddenVis ? 'Show in 2D & 3D' : 'Hide in 2D & 3D (model.py unchanged)'}">${isHiddenVis ? SVG.eyeOff : SVG.eye}</button>
                <button class="hl-btn ${isHighlighted ? 'is-on' : ''}" data-hl-shp="${sh.id}" aria-pressed="${isHighlighted}" aria-label="${isHighlighted ? 'Clear highlight on' : 'Highlight'} ${escHtml(sh.name)}" title="${isHighlighted ? 'Remove highlight' : 'Highlight in 2D & 3D to locate cell'}">${SVG.target}</button>
                <span class="swatch" style="background:${mat?.hex || '#64748b'}"></span>
                <input type="text" class="card-name-input" value="${escHtml(sh.name)}" aria-label="Shape name" data-shp-prop="name" data-shp="${sh.id}" />
              </div>
              <div class="card-actions">
                <button class="btn btn-mini ${isSolo ? 'btn-solo-on' : ''}" data-solo-shp="${sh.id}" aria-pressed="${isSolo}" aria-label="${isSolo ? 'Show all cells' : 'Solo ' + escHtml(sh.name)}" title="${isSolo ? 'Show all cells' : 'Solo: show only this cell'}">S</button>
                <a class="btn btn-mini" href="${mod.docUrl}" target="_blank" rel="noopener" title="OpenMC docs: ${escHtml(mod.name)}" aria-label="OpenMC documentation for ${escHtml(mod.name)}">${SVG.ext}</a>
                <button class="btn btn-mini" data-move-shp="${sh.id}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Move ${escHtml(sh.name)} up" title="Move inner / up">${SVG.up}</button>
                <button class="btn btn-mini" data-move-shp="${sh.id}" data-dir="1" ${idx === shapes.length - 1 ? 'disabled' : ''} aria-label="Move ${escHtml(sh.name)} down" title="Move outer / down">${SVG.down}</button>
                <button class="btn btn-mini" data-dup-shp="${sh.id}" aria-label="Duplicate ${escHtml(sh.name)}" title="Duplicate">${SVG.dup}</button>
                <button class="btn btn-mini btn-danger" data-del-shp="${sh.id}" aria-label="Delete ${escHtml(sh.name)}" title="Delete">${SVG.close}</button>
              </div>
            </div>

            ${!isExpanded ? `
              <div class="card-summary-line">
                <span>${escHtml(mat?.name || 'Void')} • ${escHtml(bcSummaryText)} • ${escHtml(sh.universe || 'root')}</span>
                <span>${vol.volumeCm3 != null ? `${vol.volumeCm3.toFixed(2)} cm³` : 'CSG'}</span>
              </div>
            ` : `
              <div class="form-grid">
                <div class="field">
                  <label>Material Fill</label>
                  <select data-shp-prop="materialId" data-shp="${sh.id}">
                    <option value="">Void (No Material)</option>
                    ${mats.map(m => `<option value="${m.id}" ${sh.materialId === m.id ? 'selected' : ''}>${escHtml(m.name)} (${m.hex})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label>
                    <span>Boundary Type (All)</span>
                    <button type="button" class="help-btn" data-help-toggle="bc_${sh.id}" aria-label="Explain OpenMC boundary conditions">?</button>
                  </label>
                  <select data-shp-prop="boundaryType" data-shp="${sh.id}">
                    ${BOUNDARY_TYPES.map(bt => `<option value="${bt}" ${(sh.boundaryType || 'transmission') === bt ? 'selected' : ''}>${bt}</option>`).join('')}
                  </select>
                </div>
                <div class="field full help-box" id="help_bc_${sh.id}" hidden>
                  <strong>transmission:</strong> particles pass across surface. <strong>vacuum:</strong> particles terminate at outer model boundary. <strong>reflective:</strong> mirrors particles. Use <strong>Per-Surface Boundaries</strong> below to set each plane/cylinder independently.
                </div>
                ${surfBcHtml}
                <div class="field">
                  <label>Universe</label>
                  <select data-shp-prop="universe" data-shp="${sh.id}">
                    ${universeOptions.map(u => `<option value="${u}" ${(sh.universe || 'root') === u ? 'selected' : ''}>${u}</option>`).join('')}
                  </select>
                </div>
                <div class="field" style="justify-content:flex-end;">
                  <label class="chk-inline">
                    <input type="checkbox" data-shp-chk="autoNest" data-shp="${sh.id}" ${sh.autoNest ? 'checked' : ''} />
                    <span>Auto-Nest</span>
                    <button type="button" class="help-btn" data-help-toggle="nest_${sh.id}" aria-label="Explain Auto-Nest complement">?</button>
                  </label>
                </div>
                <div class="field full help-box" id="help_nest_${sh.id}" hidden>
                  <strong>Auto-Nest</strong> automatically appends <code>&amp; ~(inner_region)</code> in OpenMC for all earlier shapes in the same universe so concentric regions never overlap.
                </div>
                ${fieldsHtml}
              </div>

              <div class="volume-pill">
                <span>Vol: ${vol.volumeCm3 != null ? `${vol.volumeCm3.toFixed(3)} cm³` : 'CSG'} (${vol.note})</span>
                <span>Mass: ${mass}</span>
              </div>
            `}
          </div>
        `;
      }).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <h2>CSG Primitives &amp; Surfaces (${orderedShapes.length})</h2>
    </div>
    <div class="csg-search-wrap">
      <input type="search" id="shapeSearchInput" aria-label="Search OpenMC surfaces and shapes" placeholder="Search ZPlane, ZTorus, Quadric, Cone…" />
    </div>
    <div class="csg-list" id="csgPrimitivesList" role="group" aria-label="Add CSG shape module">${csgRowsHtml}</div>
    <div class="section-hdr">
      <h2>Active Cells (${shapes.length})</h2>
      ${mats.length === 0 ? `<button class="btn btn-mini btn-secondary" id="btnQuickAddWater">+ Water Mat</button>` : ''}
    </div>
    ${shapes.length > 0 ? `
      <div class="vis-toolbar" role="group" aria-label="Cell visibility and highlight controls">
        <span class="vis-count">${visibleCount}/${shapes.length} visible</span>
        <div class="vis-toolbar-btns">
          <button type="button" class="btn btn-mini" id="btnVisShowAll" ${visibleCount === shapes.length ? 'disabled' : ''} title="Show all cells in 2D & 3D">Show All</button>
          <button type="button" class="btn btn-mini" id="btnVisHideAll" ${visibleCount === 0 ? 'disabled' : ''} title="Hide all cells in 2D & 3D">Hide All</button>
          ${highlightIds.size > 0 ? `<button type="button" class="btn btn-mini btn-hl-clear" id="btnClearHL" title="Clear all cell highlights">Clear HL (${highlightIds.size})</button>` : ''}
        </div>
      </div>
    ` : ''}
    ${cardsHtml}
  `;

  const shapeSearch = container.querySelector('#shapeSearchInput');
  if (shapeSearch) {
    shapeSearch.addEventListener('input', () => {
      const q = shapeSearch.value.trim().toLowerCase();
      container.querySelectorAll('#csgPrimitivesList .csg-row').forEach(row => {
        const hay = row.dataset.search || row.textContent.toLowerCase();
        row.hidden = !!q && !hay.includes(q);
      });
    });
  }

  container.querySelectorAll('[data-add-shape]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mod = SHAPE_MODULES.find(m => m.id === btn.dataset.addShape);
      if (!mod) return;
      let matId = store.getState().materials[0]?.id || null;
      if (!matId) {
        const lib = MATERIAL_LIBRARY[0];
        matId = store.addMaterial(clone(lib));
        showToast(`Created default material "${lib.name}" (${lib.hex})`);
      }
      store.addShape({
        name: `${mod.name.split(' ')[0]} ${store.getState().shapes.length + 1}`,
        type: mod.id,
        materialId: matId,
        universe: 'root',
        boundaryType: store.getState().shapes.length === 0 ? 'vacuum' : 'transmission',
        autoNest: true,
        params: clone(mod.defaultParams)
      });
    });
  });

  container.querySelectorAll('[data-toggle-shp]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cur = store.getState().ui?.selectedShapeId;
      store.updateUI({ selectedShapeId: cur === btn.dataset.toggleShp ? null : btn.dataset.toggleShp });
    });
  });

  container.querySelectorAll('[data-vis-shp]').forEach(btn => {
    btn.addEventListener('click', () => store.toggleShapeVisibility(btn.dataset.visShp));
  });

  container.querySelectorAll('[data-hl-shp]').forEach(btn => {
    btn.addEventListener('click', () => store.toggleShapeHighlight(btn.dataset.hlShp));
  });

  container.querySelectorAll('[data-solo-shp]').forEach(btn => {
    btn.addEventListener('click', () => store.soloShape(btn.dataset.soloShp));
  });

  const btnShowAll = container.querySelector('#btnVisShowAll');
  if (btnShowAll) btnShowAll.addEventListener('click', () => store.showAllShapes());
  const btnHideAll = container.querySelector('#btnVisHideAll');
  if (btnHideAll) btnHideAll.addEventListener('click', () => store.hideAllShapes());
  const btnClearHL = container.querySelector('#btnClearHL');
  if (btnClearHL) btnClearHL.addEventListener('click', () => store.clearHighlights());

  container.querySelectorAll('[data-help-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const box = container.querySelector(`#help_${btn.dataset.helpToggle}`);
      if (box) box.hidden = !box.hidden;
    });
  });

  const quickWater = container.querySelector('#btnQuickAddWater');
  if (quickWater) {
    quickWater.addEventListener('click', () => {
      store.addMaterial(clone(MATERIAL_LIBRARY[0]));
      showToast('Added Light Water (H2O)');
    });
  }

  container.querySelectorAll('[data-shp-prop]').forEach(el => {
    el.addEventListener('change', () => {
      const val = el.value === '' && el.dataset.shpProp === 'materialId' ? null : el.value;
      if (el.dataset.shpProp === 'boundaryType') {
        store.updateShape(el.dataset.shp, { boundaryType: val, surfaceBoundaries: null }, 'update_shape_structure');
      } else {
        store.updateShape(el.dataset.shp, { [el.dataset.shpProp]: val });
      }
    });
  });

  container.querySelectorAll('[data-surf-bc]').forEach(el => {
    el.addEventListener('change', () => {
      store.updateShape(el.dataset.shp, { surfaceBoundaries: { [el.dataset.surfBc]: el.value } }, 'update_shape_structure');
    });
  });

  container.querySelectorAll('[data-shp-chk]').forEach(el => {
    el.addEventListener('change', () => {
      store.updateShape(el.dataset.shp, { [el.dataset.shpChk]: el.checked });
    });
  });

  container.querySelectorAll('[data-param]').forEach(el => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (el.type === 'number') {
        const val = parseFloat(el.value);
        const bad = Number.isNaN(val) || (el.min !== '' && val < parseFloat(el.min));
        el.classList.toggle('is-invalid', bad);
        el.setAttribute('aria-invalid', String(bad));
        if (bad) return;
        store.updateShape(el.dataset.shp, { params: { [el.dataset.param]: val } });
      } else {
        const structural = el.dataset.param === 'axis' || el.dataset.param === 'mode' || el.dataset.param === 'sheet';
        store.updateShape(el.dataset.shp, { params: { [el.dataset.param]: el.value } }, structural ? 'update_shape_structure' : 'update_shape');
      }
    });
    if (el.type === 'number' && el.dataset.param === 'rIn') {
      el.addEventListener('change', () => {
        const val = parseFloat(el.value);
        if (!Number.isNaN(val) && val >= 0) {
          store.updateShape(el.dataset.shp, { params: { rIn: val } }, 'update_shape_structure');
        }
      });
    }
  });

  container.querySelectorAll('[data-del-shp]').forEach(btn =>
    btn.addEventListener('click', () => {
      const sh = store.getState().shapes.find(s => s.id === btn.dataset.delShp);
      store.deleteShape(btn.dataset.delShp);
      showToast(`Deleted "${sh?.name || 'shape'}"`, { undo: true });
    })
  );

  container.querySelectorAll('[data-move-shp]').forEach(btn =>
    btn.addEventListener('click', () => store.moveShape(btn.dataset.moveShp, parseInt(btn.dataset.dir, 10)))
  );

  container.querySelectorAll('[data-dup-shp]').forEach(btn => {
    btn.addEventListener('click', () => {
      const orig = store.getState().shapes.find(s => s.id === btn.dataset.dupShp);
      if (!orig) return;
      store.addShape({ ...clone(orig), id: uid('shp'), name: `${orig.name} Copy` });
    });
  });
}

function renderMaterialsTab(container, state, store, showToast) {
  const mats = state.materials || [];

  const libOptions = MATERIAL_LIBRARY.map(m =>
    `<option value="${m.key}">${escHtml(m.name)} (${m.hex})</option>`
  ).join('');

  const cardsHtml = mats.length === 0
    ? `<div class="card"><p class="section-desc">No materials defined yet. Import from the library above or create a custom material with any hex color.</p></div>`
    : mats.map(m => {
        const compsHtml = (m.components || []).map((c, idx) => `
          <div class="comp-row">
            <select aria-label="Component kind" data-mat="${m.id}" data-cidx="${idx}" data-ckey="kind">
              <option value="nuclide" ${c.kind === 'nuclide' ? 'selected' : ''}>Nuclide</option>
              <option value="element" ${c.kind === 'element' ? 'selected' : ''}>Element</option>
            </select>
            <input type="text" aria-label="Nuclide or element name" value="${escHtml(c.name)}" placeholder="e.g. U235" data-mat="${m.id}" data-cidx="${idx}" data-ckey="name" />
            <input type="number" aria-label="Fraction value" step="0.0001" value="${c.value}" data-mat="${m.id}" data-cidx="${idx}" data-ckey="value" />
            <select aria-label="Percent type" data-mat="${m.id}" data-cidx="${idx}" data-ckey="percentType">
              <option value="ao" ${c.percentType === 'ao' ? 'selected' : ''}>ao</option>
              <option value="wo" ${c.percentType === 'wo' ? 'selected' : ''}>wo</option>
            </select>
            <button class="btn btn-mini btn-danger" data-del-comp="${m.id}" data-cidx="${idx}" aria-label="Remove composition row" title="Remove row">${SVG.close}</button>
          </div>
        `).join('');

        return `
          <div class="card" data-mat-card="${m.id}">
            <div class="card-head">
              <div class="card-title-row">
                <span class="swatch" style="background:${m.hex}"></span>
                <input type="text" aria-label="Material name" value="${escHtml(m.name)}" data-mat-prop="name" data-mat="${m.id}" style="min-width:110px;font-weight:600;" />
              </div>
              <div class="card-actions">
                <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Material.html" target="_blank" rel="noopener">Docs${SVG.ext}</a>
                <button class="btn btn-mini btn-danger" data-del-mat="${m.id}" aria-label="Delete ${escHtml(m.name)}" title="Delete material">${SVG.close}</button>
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label>Material Hex Color</label>
                <div class="color-row">
                  <input type="color" aria-label="Pick hex color for ${escHtml(m.name)}" value="${m.hex || '#38bdf8'}" data-mat-color="${m.id}" />
                  <input type="text" aria-label="Hex color code for ${escHtml(m.name)}" value="${escHtml(m.hex || '#38bdf8')}" data-mat-hex="${m.id}" style="width:86px;font-family:var(--font-mono);" maxlength="7" />
                </div>
                <span class="inline-err" data-hex-err="${m.id}" hidden>Use 6-digit hex (e.g. #FF5722)</span>
              </div>
              <div class="field">
                <label data-mat-op-lbl="${m.id}">3D Opacity (${Math.round((m.opacity ?? 1) * 100)}%)</label>
                <input type="range" aria-label="3D opacity for ${escHtml(m.name)}" min="0.1" max="1" step="0.05" value="${m.opacity ?? 1}" data-mat-op="${m.id}" style="accent-color:${m.hex};margin-top:6px;" />
              </div>
              <div class="field">
                <label>Density</label>
                <input type="number" step="0.001" min="0" value="${m.density}" data-mat-num="density" data-mat="${m.id}" />
              </div>
              <div class="field">
                <label>Unit &amp; Temp (K)</label>
                <div style="display:flex;gap:4px;">
                  <select aria-label="Density unit" data-mat-prop="densityUnit" data-mat="${m.id}" style="width:76px;">
                    <option value="g/cm3" ${m.densityUnit === 'g/cm3' ? 'selected' : ''}>g/cm3</option>
                    <option value="atom/b-cm" ${m.densityUnit === 'atom/b-cm' ? 'selected' : ''}>at/b-cm</option>
                  </select>
                  <input type="number" aria-label="Temperature in Kelvin" step="1" min="1" value="${m.temperature || 293.6}" data-mat-num="temperature" data-mat="${m.id}" style="width:68px;" />
                </div>
              </div>
              <div class="field">
                <label>Depletion Volume (cm³)</label>
                <input type="number" step="0.1" min="0" placeholder="Auto" value="${m.volume || ''}" data-mat-num="volume" data-mat="${m.id}" />
              </div>
              <div class="field" style="justify-content:flex-end;">
                <label class="chk-inline" title="Enable openmc.deplete burnup tracking">
                  <input type="checkbox" data-mat-chk="depletable" data-mat="${m.id}" ${m.depletable ? 'checked' : ''} />
                  <span>Depletable</span>
                </label>
              </div>
            </div>

            <div class="field">
              <label>
                <span>Composition (Nuclides / Elements)</span>
                <button class="btn btn-mini" data-add-comp="${m.id}">+ Row</button>
              </label>
              <div style="display:flex;flex-direction:column;gap:4px;">${compsHtml}</div>
            </div>

            <div class="field">
              <label>S(α,β) Thermal Scattering</label>
              <select data-mat-sab="${m.id}">
                <option value="">None</option>
                ${SAB_TABLES.map(t => `<option value="${t.id}" ${(m.sab || []).includes(t.id) ? 'selected' : ''}>${escHtml(t.label)}</option>`).join('')}
              </select>
            </div>
          </div>
        `;
      }).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Materials &amp; Hex Colors</h2>
        <p class="section-desc">Custom hex colors sync to 2D slices, 3D WebGL, and <code class="inline-code">openmc.Plot.colors</code>.</p>
      </div>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="field full">
          <label for="selMatLibrary">Import from Nuclear Material Library</label>
          <div style="display:flex;gap:6px;">
            <select id="selMatLibrary" style="flex:1;">${libOptions}</select>
            <button class="btn btn-secondary" id="btnAddLibMat">+ Import</button>
          </div>
        </div>
        <div class="field full">
          <button class="btn btn-primary" id="btnAddCustomMat">+ Create Blank Custom Material</button>
        </div>
      </div>
    </div>
    ${cardsHtml}
  `;

  container.querySelector('#btnAddLibMat').addEventListener('click', () => {
    const key = container.querySelector('#selMatLibrary').value;
    const item = MATERIAL_LIBRARY.find(m => m.key === key);
    if (!item) return;
    store.addMaterial(clone(item));
    showToast(`Added ${item.name}`);
  });

  container.querySelector('#btnAddCustomMat').addEventListener('click', () => {
    const palette = ['#22C55E', '#A855F7', '#EC4899', '#F59E0B', '#06B6D4', '#E11D48'];
    const hex = palette[store.getState().materials.length % palette.length];
    store.addMaterial({
      name: `Custom Mat ${store.getState().materials.length + 1}`,
      density: 1.0,
      densityUnit: 'g/cm3',
      temperature: 293.6,
      hex,
      opacity: 0.9,
      sab: [],
      components: [{ kind: 'element', name: 'Fe', value: 1.0, percentType: 'wo' }]
    });
  });

  container.querySelectorAll('[data-mat-color]').forEach(el => {
    el.addEventListener('input', () => {
      store.updateMaterial(el.dataset.matColor, { hex: el.value.toUpperCase() });
    });
  });

  container.querySelectorAll('[data-mat-hex]').forEach(el => {
    const applyHex = () => {
      const v = el.value.trim();
      const valid = /^#[0-9A-Fa-f]{6}$/.test(v);
      el.classList.toggle('is-invalid', !valid);
      el.setAttribute('aria-invalid', String(!valid));
      const errEl = container.querySelector(`[data-hex-err="${el.dataset.matHex}"]`);
      if (errEl) errEl.hidden = valid;
      if (valid) store.updateMaterial(el.dataset.matHex, { hex: v.toUpperCase() });
    };
    el.addEventListener('input', applyHex);
    el.addEventListener('change', applyHex);
  });

  container.querySelectorAll('[data-mat-op]').forEach(el => {
    el.addEventListener('input', () => {
      store.updateMaterial(el.dataset.matOp, { opacity: parseFloat(el.value) });
    });
  });

  container.querySelectorAll('[data-mat-prop]').forEach(el => {
    el.addEventListener('change', () => {
      store.updateMaterial(el.dataset.mat, { [el.dataset.matProp]: el.value });
    });
  });

  container.querySelectorAll('[data-mat-num]').forEach(el => {
    el.addEventListener('input', () => {
      if (el.dataset.matNum === 'volume' && el.value.trim() === '') {
        el.classList.remove('is-invalid');
        store.updateMaterial(el.dataset.mat, { volume: null });
        return;
      }
      const v = parseFloat(el.value);
      const bad = Number.isNaN(v) || v < 0;
      el.classList.toggle('is-invalid', bad);
      el.setAttribute('aria-invalid', String(bad));
      if (!bad) store.updateMaterial(el.dataset.mat, { [el.dataset.matNum]: v });
    });
  });
  container.querySelectorAll('[data-mat-chk]').forEach(el =>
    el.addEventListener('change', () => store.updateMaterial(el.dataset.mat, { [el.dataset.matChk]: el.checked }))
  );

  container.querySelectorAll('[data-mat-sab]').forEach(el => {
    el.addEventListener('change', () => {
      store.updateMaterial(el.dataset.matSab, { sab: el.value ? [el.value] : [] });
    });
  });

  container.querySelectorAll('[data-del-mat]').forEach(btn =>
    btn.addEventListener('click', () => {
      const mat = store.getState().materials.find(m => m.id === btn.dataset.delMat);
      const usedCount = store.getState().shapes.filter(s => s.materialId === btn.dataset.delMat).length;
      store.deleteMaterial(btn.dataset.delMat);
      showToast(
        usedCount > 0
          ? `Deleted "${mat?.name}" (${usedCount} cell(s) set to Void)`
          : `Deleted "${mat?.name}"`,
        { undo: true }
      );
    })
  );

  container.querySelectorAll('[data-add-comp]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mat = store.getState().materials.find(m => m.id === btn.dataset.addComp);
      if (!mat) return;
      const nextComps = [...(mat.components || []), { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }];
      store.updateMaterial(mat.id, { components: nextComps });
    });
  });

  container.querySelectorAll('[data-del-comp]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mat = store.getState().materials.find(m => m.id === btn.dataset.delComp);
      if (!mat) return;
      const idx = parseInt(btn.dataset.cidx, 10);
      store.updateMaterial(mat.id, { components: mat.components.filter((_, i) => i !== idx) });
    });
  });

  container.querySelectorAll('[data-ckey]').forEach(el => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const mat = store.getState().materials.find(m => m.id === el.dataset.mat);
      if (!mat) return;
      const idx = parseInt(el.dataset.cidx, 10);
      const nextComps = clone(mat.components);
      nextComps[idx][el.dataset.ckey] = el.type === 'number' ? (parseFloat(el.value) || 0) : el.value;
      store.updateMaterial(mat.id, { components: nextComps });
    });
  });
}

function renderLatticesTab(container, state, store) {
  const lat = state.lattice;
  const mats = state.materials || [];
  const shapes = state.shapes || [];
  const paintKey = state.ui?.paintKey || lat.universes?.[0]?.key || 'F';

  const paintChips = (lat.universes || []).map(u => {
    const assigned = shapes.filter(s => s.universe === u.universeId).map(s => s.name);
    const assignedText = assigned.length > 0 ? assigned.join(', ') : 'Matrix only';
    return `
      <button class="paint-chip ${paintKey === u.key ? 'active' : ''}" data-paint-key="${u.key}" title="Shapes: ${escHtml(assignedText)}">
        <span class="swatch" style="background:${u.color}"></span>
        <span><strong>${escHtml(u.key)}</strong> — ${escHtml(u.name)} <em style="color:var(--text-muted);font-style:normal;">(${assigned.length})</em></span>
      </button>
    `;
  }).join('');

  const cellPx = lat.cols > 11 ? 22 : lat.cols > 8 ? 27 : 34;
  const gridButtons = [];
  for (let r = 0; r < lat.rows; r++) {
    for (let c = 0; c < lat.cols; c++) {
      const k = lat.grid?.[r]?.[c] || 'W';
      const u = lat.universes?.find(x => x.key === k);
      const bg = u?.color || '#38BDF8';
      const fg = contrastTextColor(bg);
      gridButtons.push(`<button class="lat-cell-btn" style="background:${bg};color:${fg};" data-lat-r="${r}" data-lat-c="${c}" aria-label="Row ${r + 1} Col ${c + 1} (${escHtml(k)})">${escHtml(k)}</button>`);
    }
  }

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>2D Lattice Builder</h2>
        <p class="section-desc">Click or drag across cells to paint <code class="inline-code">openmc.RectLattice</code> universes.</p>
      </div>
      <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.RectLattice.html" target="_blank" rel="noopener">Docs${SVG.ext}</a>
    </div>

    <div class="card">
      <div class="card-head">
        <label class="chk-inline">
          <input type="checkbox" id="chkLatEnabled" ${lat.enabled ? 'checked' : ''} />
          <strong>Enable RectLattice in Model</strong>
        </label>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="latName">Lattice Name</label>
          <input type="text" id="latName" value="${escHtml(lat.name)}" />
        </div>
        <div class="field">
          <label for="latOuterMat">Matrix / Outer Material</label>
          <select id="latOuterMat">
            <option value="">Void</option>
            ${mats.map(m => `<option value="${m.id}" ${lat.outerMaterialId === m.id ? 'selected' : ''}>${escHtml(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="latRows">Rows (Ny)</label>
          <input type="number" min="1" max="15" id="latRows" value="${lat.rows}" />
        </div>
        <div class="field">
          <label for="latCols">Cols (Nx)</label>
          <input type="number" min="1" max="15" id="latCols" value="${lat.cols}" />
        </div>
        <div class="field">
          <label for="latPitchX">Pitch X (cm)</label>
          <input type="number" step="0.05" min="0.1" id="latPitchX" value="${lat.pitchX}" />
        </div>
        <div class="field">
          <label for="latPitchY">Pitch Y (cm)</label>
          <input type="number" step="0.05" min="0.1" id="latPitchY" value="${lat.pitchY}" />
        </div>
        <div class="field full">
          <label for="latLenZ">Lattice Axial Length Z (cm)</label>
          <input type="number" step="0.5" min="0.5" id="latLenZ" value="${lat.lengthZ}" />
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="field-mini-label">Brush Universe (assigned shape count)</span>
        <button class="btn btn-mini" id="btnLatJumpGeo" title="Edit pin shapes in Geometry tab">Edit Pins</button>
      </div>
      <div class="lattice-paint-bar">${paintChips}</div>
      <div class="card-head" style="margin-top:4px;">
        <span class="field-mini-label">Lattice Grid (Row 0 = +Y Top)</span>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-mini" id="btnLatFillAll">Fill All</button>
          <button class="btn btn-mini" id="btnLatFillEdge">Fill Border</button>
        </div>
      </div>
      <div class="lattice-grid-editor" id="latGridBox" style="grid-template-columns:repeat(${lat.cols}, ${cellPx}px);">
        ${gridButtons.join('')}
      </div>
    </div>
  `;

  container.querySelector('#chkLatEnabled').addEventListener('change', e => store.updateLattice({ enabled: e.target.checked }));
  container.querySelector('#latName').addEventListener('change', e => store.updateLattice({ name: e.target.value }));
  container.querySelector('#latOuterMat').addEventListener('change', e => store.updateLattice({ outerMaterialId: e.target.value || null }));
  container.querySelector('#latPitchX').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ pitchX: v }); });
  container.querySelector('#latPitchY').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ pitchY: v }); });
  container.querySelector('#latLenZ').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ lengthZ: v }); });

  const resizeGrid = (newR, newC) => {
    const rows = Math.max(1, Math.min(15, newR));
    const cols = Math.max(1, Math.min(15, newC));
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) row.push(lat.grid?.[r]?.[c] || 'F');
      grid.push(row);
    }
    store.updateLattice({ rows, cols, grid });
  };
  container.querySelector('#latRows').addEventListener('change', e => resizeGrid(parseInt(e.target.value, 10), lat.cols));
  container.querySelector('#latCols').addEventListener('change', e => resizeGrid(lat.rows, parseInt(e.target.value, 10)));

  container.querySelector('#btnLatJumpGeo').addEventListener('click', () => store.updateUI({ activeTab: 'geometry' }));

  container.querySelector('#btnLatFillAll').addEventListener('click', () => {
    const brush = store.getState().ui?.paintKey || 'F';
    const nextGrid = store.getState().lattice.grid.map(row => row.map(() => brush));
    store.updateLattice({ grid: nextGrid });
  });

  container.querySelector('#btnLatFillEdge').addEventListener('click', () => {
    const brush = store.getState().ui?.paintKey || 'W';
    const g = clone(store.getState().lattice.grid);
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (r === 0 || c === 0 || r === g.length - 1 || c === g[r].length - 1) g[r][c] = brush;
      }
    }
    store.updateLattice({ grid: g });
  });

  container.querySelectorAll('[data-paint-key]').forEach(btn =>
    btn.addEventListener('click', () => store.updateUI({ paintKey: btn.dataset.paintKey }))
  );

  // Drag-to-paint support (F13: register pointerup reset per stroke so it never sticks)
  let painting = false;
  const paintCell = btn => {
    const r = parseInt(btn.dataset.latR, 10);
    const c = parseInt(btn.dataset.latC, 10);
    const brush = store.getState().ui?.paintKey || 'F';
    if (store.getState().lattice.grid[r][c] === brush) return;
    const nextGrid = clone(store.getState().lattice.grid);
    nextGrid[r][c] = brush;
    store.updateLattice({ grid: nextGrid });
  };
  container.querySelectorAll('[data-lat-r]').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      painting = true;
      window.addEventListener('pointerup', () => { painting = false; }, { once: true });
      window.addEventListener('pointercancel', () => { painting = false; }, { once: true });
      paintCell(btn);
    });
    btn.addEventListener('pointerenter', () => {
      if (painting) paintCell(btn);
    });
  });
}

function renderSettingsTab(container, state, store) {
  const st = state.settings;
  const src = state.source;

  const xs = String(src.tabularEnergies || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite);
  const ps = String(src.tabularProbs || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite);
  const tabInvalid = src.energyType === 'tabular_histogram' && (xs.length < 2 || xs.length !== ps.length);

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Simulation Settings &amp; Source</h2>
        <p class="section-desc">Configure <code class="inline-code">openmc.Settings</code> and <code class="inline-code">IndependentSource</code>.</p>
      </div>
      <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Settings.html" target="_blank" rel="noopener">Docs${SVG.ext}</a>
    </div>

    <div class="card">
      <div class="card-head"><strong>Run Settings</strong></div>
      <div class="form-grid">
        <div class="field">
          <label for="setRunMode">Run Mode</label>
          <select id="setRunMode">
            <option value="eigenvalue" ${st.runMode === 'eigenvalue' ? 'selected' : ''}>eigenvalue (k-eff)</option>
            <option value="fixed source" ${st.runMode === 'fixed source' ? 'selected' : ''}>fixed source</option>
          </select>
        </div>
        <div class="field">
          <label for="setParticles">Particles / Batch</label>
          <input type="number" id="setParticles" step="1000" min="10" value="${st.particles}" />
        </div>
        <div class="field">
          <label for="setBatches">Total Batches</label>
          <input type="number" id="setBatches" min="1" value="${st.batches}" />
        </div>
        <div class="field">
          <label for="setInactive">Inactive Batches</label>
          <input type="number" id="setInactive" min="0" value="${st.inactive}" ${st.runMode === 'fixed source' ? 'disabled' : ''} />
        </div>
        <div class="field">
          <label for="setTemp">Default Temp (K)</label>
          <input type="number" id="setTemp" step="1" value="${st.temperature}" />
        </div>
        <div class="field" style="justify-content:flex-end;">
          <label class="chk-inline">
            <input type="checkbox" id="setPhoton" ${st.photonTransport ? 'checked' : ''} />
            <span>Photon Transport</span>
          </label>
          <label class="chk-inline">
            <input type="checkbox" id="setEntropy" ${st.entropyMesh ? 'checked' : ''} ${st.runMode === 'fixed source' ? 'disabled' : ''} />
            <span>Shannon Entropy Mesh</span>
          </label>
          <label class="chk-inline" title="Enable implicit capture / survival biasing">
            <input type="checkbox" id="setSurvival" ${st.survivalBiasing ? 'checked' : ''} />
            <span>Survival Biasing</span>
          </label>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <label class="chk-inline">
          <input type="checkbox" id="srcEnabled" ${src.enabled ? 'checked' : ''} />
          <strong>IndependentSource</strong>
        </label>
        <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.IndependentSource.html" target="_blank" rel="noopener">Docs↗</a>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="srcSpaceType">Spatial Distribution</label>
          <select id="srcSpaceType">
            <option value="box" ${src.spaceType === 'box' ? 'selected' : ''}>stats.Box</option>
            <option value="cylinder" ${src.spaceType === 'cylinder' ? 'selected' : ''}>stats.CylindricalIndependent</option>
            <option value="point" ${src.spaceType === 'point' ? 'selected' : ''}>stats.Point</option>
          </select>
        </div>
        <div class="field">
          <label for="srcEnergyType">Energy Spectrum</label>
          <select id="srcEnergyType">
            <option value="watt" ${src.energyType === 'watt' ? 'selected' : ''}>stats.Watt (Fission)</option>
            <option value="maxwell" ${src.energyType === 'maxwell' ? 'selected' : ''}>stats.Maxwell (Thermal/Fission)</option>
            <option value="discrete" ${src.energyType === 'discrete' ? 'selected' : ''}>stats.Discrete (Mono)</option>
            <option value="tabular_histogram" ${src.energyType === 'tabular_histogram' ? 'selected' : ''}>stats.Tabular (MCNP Bin → PDF)</option>
          </select>
        </div>
        <div class="field">
          <label>Center X, Y, Z (cm)</label>
          <div class="form-grid-3">
            <input type="number" aria-label="Source X" step="0.5" id="srcCx" value="${src.center[0]}" />
            <input type="number" aria-label="Source Y" step="0.5" id="srcCy" value="${src.center[1]}" />
            <input type="number" aria-label="Source Z" step="0.5" id="srcCz" value="${src.center[2]}" />
          </div>
        </div>
        <div class="field">
          <label>${src.spaceType === 'cylinder' ? 'Radius & Height (cm)' : 'Half-Widths (cm)'}</label>
          ${src.spaceType === 'cylinder'
            ? `<div style="display:flex;gap:4px;">
                 <input type="number" aria-label="Source radius" step="0.1" id="srcRad" value="${src.radius}" />
                 <input type="number" aria-label="Source height" step="0.5" id="srcHgt" value="${src.height}" />
               </div>`
            : `<div class="form-grid-3">
                 <input type="number" aria-label="Source half-width X" step="0.2" id="srcHx" value="${src.halfWidths[0]}" />
                 <input type="number" aria-label="Source half-width Y" step="0.2" id="srcHy" value="${src.halfWidths[1]}" />
                 <input type="number" aria-label="Source half-width Z" step="0.5" id="srcHz" value="${src.halfWidths[2]}" />
               </div>`}
        </div>

        ${src.energyType === 'discrete' ? `
          <div class="field">
            <label for="srcDiscE">Discrete Energy (MeV)</label>
            <input type="number" step="0.1" id="srcDiscE" value="${src.discreteEnergyMeV}" />
          </div>
        ` : ''}

        ${src.energyType === 'tabular_histogram' ? `
          <div class="field full">
            <label for="srcTabE">Bin Upper Edges (eV, comma-separated)</label>
            <input type="text" id="srcTabE" class="${tabInvalid ? 'is-invalid' : ''}" value="${escHtml(src.tabularEnergies)}" />
          </div>
          <div class="field full">
            <label for="srcTabP">MCNP Bin Probabilities (auto-divided by ΔE in Python)</label>
            <input type="text" id="srcTabP" class="${tabInvalid ? 'is-invalid' : ''}" value="${escHtml(src.tabularProbs)}" />
            ${tabInvalid ? `<span class="inline-err">Energy edges (${xs.length}) and probabilities (${ps.length}) must have matching counts ≥ 2.</span>` : ''}
          </div>
        ` : ''}

        <div class="field">
          <label>Particle &amp; Strength (n/s)</label>
          <div style="display:flex;gap:4px;">
            <select aria-label="Source particle" id="srcParticle" style="width:86px;">
              <option value="neutron" ${src.particle === 'neutron' ? 'selected' : ''}>neutron</option>
              <option value="photon" ${src.particle === 'photon' ? 'selected' : ''}>photon</option>
            </select>
            <input type="number" aria-label="Source strength" step="1e5" id="srcStrength" value="${src.strength}" />
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#setRunMode').addEventListener('change', e => {
    const mode = e.target.value;
    store.updateSettings({ runMode: mode, inactive: mode === 'fixed source' ? 0 : 20 });
  });
  container.querySelector('#setParticles').addEventListener('change', e => store.updateSettings({ particles: parseInt(e.target.value, 10) || 1000 }));
  container.querySelector('#setBatches').addEventListener('change', e => store.updateSettings({ batches: parseInt(e.target.value, 10) || 50 }));
  container.querySelector('#setInactive').addEventListener('change', e => store.updateSettings({ inactive: parseInt(e.target.value, 10) || 0 }));
  container.querySelector('#setTemp').addEventListener('change', e => store.updateSettings({ temperature: parseFloat(e.target.value) || 293.6 }));
  container.querySelector('#setPhoton').addEventListener('change', e => store.updateSettings({ photonTransport: e.target.checked }));
  container.querySelector('#setEntropy').addEventListener('change', e => store.updateSettings({ entropyMesh: e.target.checked }));
  const setSurvival = container.querySelector('#setSurvival');
  if (setSurvival) setSurvival.addEventListener('change', e => store.updateSettings({ survivalBiasing: e.target.checked }));

  container.querySelector('#srcEnabled').addEventListener('change', e => store.updateSource({ enabled: e.target.checked }));
  container.querySelector('#srcSpaceType').addEventListener('change', e => store.updateSource({ spaceType: e.target.value }));
  container.querySelector('#srcEnergyType').addEventListener('change', e => store.updateSource({ energyType: e.target.value }));
  container.querySelector('#srcParticle').addEventListener('change', e => store.updateSource({ particle: e.target.value }));
  container.querySelector('#srcStrength').addEventListener('change', e => store.updateSource({ strength: parseFloat(e.target.value) || 1 }));

  const updateCenter = () => store.updateSource({
    center: [
      parseFloat(container.querySelector('#srcCx').value) || 0,
      parseFloat(container.querySelector('#srcCy').value) || 0,
      parseFloat(container.querySelector('#srcCz').value) || 0
    ]
  });
  ['#srcCx', '#srcCy', '#srcCz'].forEach(sel => container.querySelector(sel).addEventListener('input', updateCenter));

  const srcRad = container.querySelector('#srcRad');
  if (srcRad) {
    srcRad.addEventListener('input', () => store.updateSource({ radius: parseFloat(srcRad.value) || 0.5 }));
    container.querySelector('#srcHgt').addEventListener('input', e => store.updateSource({ height: parseFloat(e.target.value) || 5 }));
  } else {
    const updateHW = () => store.updateSource({
      halfWidths: [
        parseFloat(container.querySelector('#srcHx').value) || 1,
        parseFloat(container.querySelector('#srcHy').value) || 1,
        parseFloat(container.querySelector('#srcHz').value) || 1
      ]
    });
    ['#srcHx', '#srcHy', '#srcHz'].forEach(sel => container.querySelector(sel).addEventListener('input', updateHW));
  }

  const discE = container.querySelector('#srcDiscE');
  if (discE) discE.addEventListener('input', () => store.updateSource({ discreteEnergyMeV: parseFloat(discE.value) || 2.0 }));
  const tabE = container.querySelector('#srcTabE');
  if (tabE) {
    tabE.addEventListener('change', () => store.updateSource({ tabularEnergies: tabE.value }));
    container.querySelector('#srcTabP').addEventListener('change', e => store.updateSource({ tabularProbs: e.target.value }));
  }
}

function renderTalliesTab(container, state, store, showToast) {
  const tallies = state.tallies || [];
  const shapes = state.shapes || [];
  const mats = state.materials || [];
  const allScores = ['flux', 'fission', 'nu-fission', 'absorption', 'heating', 'kappa-fission', 'scatter', 'total', 'damage-energy'];

  const cardsHtml = tallies.length === 0
    ? `<div class="card"><p class="section-desc">No tallies defined yet. Add an <code class="inline-code">openmc.Tally</code> to score flux, fission, or heating rates.</p></div>`
    : tallies.map(t => `
        <div class="card">
          <div class="card-head">
            <input type="text" aria-label="Tally name" value="${escHtml(t.name)}" data-tal-name="${t.id}" style="min-width:120px;font-weight:600;" />
            <div class="card-actions">
              <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Tally.html" target="_blank" rel="noopener">Docs${SVG.ext}</a>
              <button class="btn btn-mini btn-danger" data-del-tal="${t.id}" aria-label="Delete ${escHtml(t.name)}" title="Delete tally">${SVG.close}</button>
            </div>
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Spatial Filter</label>
              <select data-tal-ftype="${t.id}">
                <option value="cell" ${t.filterType === 'cell' ? 'selected' : ''}>CellFilter</option>
                <option value="material" ${t.filterType === 'material' ? 'selected' : ''}>MaterialFilter</option>
                <option value="mesh" ${t.filterType === 'mesh' ? 'selected' : ''}>MeshFilter (RegularMesh)</option>
                <option value="cyl_mesh" ${t.filterType === 'cyl_mesh' ? 'selected' : ''}>MeshFilter (CylindricalMesh)</option>
              </select>
            </div>
            <div class="field">
              <label>ParticleFilter</label>
              <select data-tal-pfilter="${t.id}">
                <option value="all" ${(t.particleFilter || 'all') === 'all' ? 'selected' : ''}>All Particles</option>
                <option value="neutron" ${t.particleFilter === 'neutron' ? 'selected' : ''}>neutron</option>
                <option value="photon" ${t.particleFilter === 'photon' ? 'selected' : ''}>photon</option>
                <option value="electron" ${t.particleFilter === 'electron' ? 'selected' : ''}>electron</option>
              </select>
            </div>
            <div class="field">
              <label>Filter Target</label>
              ${t.filterType === 'cell'
                ? `<select data-tal-target-shp="${t.id}">
                     <option value="">-- Select Cell --</option>
                     ${shapes.map(s => `<option value="${s.id}" ${t.targetShapeId === s.id ? 'selected' : ''}>${escHtml(s.name)}</option>`).join('')}
                   </select>`
                : t.filterType === 'material'
                  ? `<select data-tal-target-mat="${t.id}">
                       <option value="">-- Select Material --</option>
                       ${mats.map(m => `<option value="${m.id}" ${t.targetMaterialId === m.id ? 'selected' : ''}>${escHtml(m.name)}</option>`).join('')}
                     </select>`
                  : `<div class="form-grid-3">
                       <input type="number" aria-label="Mesh Nx" min="1" value="${(t.meshShape || [10, 10, 1])[0]}" data-tal-mesh="${t.id}" data-mi="0" />
                       <input type="number" aria-label="Mesh Ny" min="1" value="${(t.meshShape || [10, 10, 1])[1]}" data-tal-mesh="${t.id}" data-mi="1" />
                       <input type="number" aria-label="Mesh Nz" min="1" value="${(t.meshShape || [10, 10, 1])[2]}" data-tal-mesh="${t.id}" data-mi="2" />
                     </div>`}
            </div>
            <div class="field full">
              <label>Scores</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${allScores.map(sc => `
                  <label class="chk-inline">
                    <input type="checkbox" data-tal-score="${t.id}" value="${sc}" ${(t.scores || []).includes(sc) ? 'checked' : ''} />
                    <span>${sc}</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <div class="field full">
              <label class="chk-inline">
                <input type="checkbox" data-tal-eg="${t.id}" ${t.energyGroups ? 'checked' : ''} />
                <span>Add 3-Group EnergyFilter ([0, 0.625 eV, 100 keV, 20 MeV])</span>
              </label>
            </div>
          </div>
        </div>
      `).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Tallies &amp; Filters</h2>
        <p class="section-desc">Score neutron/photon flux, fission, and heating across cells, materials, or 3D meshes.</p>
      </div>
      <button class="btn btn-primary" id="btnAddTally">+ Add Tally</button>
    </div>
    ${cardsHtml}
  `;

  container.querySelector('#btnAddTally').addEventListener('click', () => {
    store.addTally({
      name: `Tally ${store.getState().tallies.length + 1}`,
      filterType: 'mesh',
      meshShape: [12, 12, 1],
      targetShapeId: store.getState().shapes[0]?.id || '',
      targetMaterialId: store.getState().materials[0]?.id || '',
      scores: ['flux'],
      energyGroups: true
    });
  });

  container.querySelectorAll('[data-tal-name]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talName, { name: el.value }))
  );
  container.querySelectorAll('[data-tal-ftype]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talFtype, { filterType: el.value }))
  );
  container.querySelectorAll('[data-tal-pfilter]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talPfilter, { particleFilter: el.value }))
  );
  container.querySelectorAll('[data-tal-target-shp]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talTargetShp, { targetShapeId: el.value }))
  );
  container.querySelectorAll('[data-tal-target-mat]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talTargetMat, { targetMaterialId: el.value }))
  );
  container.querySelectorAll('[data-tal-eg]').forEach(el =>
    el.addEventListener('change', () => store.updateTally(el.dataset.talEg, { energyGroups: el.checked }))
  );
  container.querySelectorAll('[data-del-tal]').forEach(el =>
    el.addEventListener('click', () => {
      store.deleteTally(el.dataset.delTal);
      showToast('Deleted tally', { undo: true });
    })
  );
  container.querySelectorAll('[data-tal-score]').forEach(el => {
    el.addEventListener('change', () => {
      const t = store.getState().tallies.find(x => x.id === el.dataset.talScore);
      if (!t) return;
      const set = new Set(t.scores || []);
      if (el.checked) set.add(el.value); else set.delete(el.value);
      store.updateTally(t.id, { scores: [...set] });
    });
  });
  container.querySelectorAll('[data-tal-mesh]').forEach(el => {
    el.addEventListener('change', () => {
      const t = store.getState().tallies.find(x => x.id === el.dataset.talMesh);
      if (!t) return;
      const shape = [...(t.meshShape || [10, 10, 1])];
      shape[parseInt(el.dataset.mi, 10)] = Math.max(1, parseInt(el.value, 10) || 1);
      store.updateTally(t.id, { meshShape: shape });
    });
  });
}

function renderReferenceTab(container) {
  const cards = REFERENCE_SECTIONS.map(sec => `
    <div class="ref-card">
      <div class="card-head">
        <strong>${escHtml(sec.title)}</strong>
        <a class="doc-link" href="${sec.docUrl}" target="_blank" rel="noopener">docs.openmc.org${SVG.ext}</a>
      </div>
      <p class="section-desc">${escHtml(sec.summary)}</p>
      <div class="ref-eq">${escHtml(sec.equation)}</div>
      <div style="font-size:12px;color:var(--text-muted);"><strong>Note:</strong> ${escHtml(sec.pitfalls)}</div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>OpenMC Reference &amp; Shortcuts</h2>
        <p class="section-desc">Module specifications anchored to <a class="doc-link" href="${DOC_BASE}/" target="_blank" rel="noopener">docs.openmc.org${SVG.ext}</a>.</p>
      </div>
    </div>
    <div class="ref-card">
      <div class="card-head"><strong>Keyboard Shortcuts</strong></div>
      <table class="shortcut-table">
        <tr><td>Undo / Redo</td><td style="text-align:right;"><kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Y</kbd></td></tr>
        <tr><td>Toggle live model.py</td><td style="text-align:right;"><kbd>Ctrl+\`</kbd></td></tr>
        <tr><td>Download model.py</td><td style="text-align:right;"><kbd>Ctrl+S</kbd></td></tr>
        <tr><td>Dismiss menu / drawer</td><td style="text-align:right;"><kbd>Esc</kbd></td></tr>
        <tr><td>2D Canvas Pan / Zoom / Fit</td><td style="text-align:right;"><kbd>Arrows</kbd> <kbd>+</kbd>/<kbd>-</kbd> <kbd>0</kbd></td></tr>
      </table>
    </div>
    <div class="ref-search-wrap">
      <input type="text" id="refSearchInput" aria-label="Search OpenMC reference" placeholder="Search OpenMC classes, equations, or pitfalls…" />
    </div>
    <div id="refCardsList">${cards}</div>
  `;

  const input = container.querySelector('#refSearchInput');
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase();
    container.querySelectorAll('#refCardsList .ref-card').forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
    });
  });
}

function buildKeffSvg(batches) {
  if (!batches || batches.length < 2) return '';
  const w = 280, h = 92, padL = 36, padR = 8, padT = 10, padB = 18;
  const vals = batches.flatMap(b => [b.k_batch, b.k_comb].filter(v => Number.isFinite(v)));
  const minK = Math.min(...vals);
  const maxK = Math.max(...vals);
  const spanK = Math.max(0.002, maxK - minK);
  const xMin = batches[0].batch;
  const xMax = Math.max(xMin + 1, batches[batches.length - 1].batch);

  const mapX = b => padL + ((b - xMin) / (xMax - xMin)) * (w - padL - padR);
  const mapY = k => padT + (1 - (k - minK) / spanK) * (h - padT - padB);

  const batchPts = batches.map(b => `${mapX(b.batch).toFixed(1)},${mapY(b.k_batch).toFixed(1)}`).join(' ');
  const combPts = batches
    .filter(b => Number.isFinite(b.k_comb))
    .map(b => `${mapX(b.batch).toFixed(1)},${mapY(b.k_comb).toFixed(1)}`)
    .join(' ');

  return `
    <svg class="keff-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="k-effective convergence chart">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${h - padB}" stroke="var(--border-ink)" stroke-width="1"/>
      <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="var(--border-ink)" stroke-width="1"/>
      <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="9" fill="var(--text-muted)">${maxK.toFixed(3)}</text>
      <text x="${padL - 4}" y="${h - padB}" text-anchor="end" font-size="9" fill="var(--text-muted)">${minK.toFixed(3)}</text>
      <text x="${w - padR}" y="${h - 4}" text-anchor="end" font-size="9" fill="var(--text-muted)">Batch ${xMax}</text>
      <polyline fill="none" stroke="var(--text-muted)" stroke-width="1" opacity="0.65" points="${batchPts}"/>
      ${combPts ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${combPts}"/>` : ''}
    </svg>
  `;
}

function renderRunResultsHtml(runner) {
  const res = runner?.lastResult;
  if (!res) return '';
  const sum = res.summary;
  const keffHtml = sum?.keff
    ? `<div class="run-metric"><span>Combined k_eff</span><strong>${sum.keff.nominal.toFixed(5)} ± ${sum.keff.std_dev.toFixed(5)}</strong></div>`
    : '';
  const talliesHtml = sum?.tallies?.length
    ? `<div class="run-tallies">${sum.tallies.map(t =>
        `<div class="run-tally-row"><span>${escHtml(t.name)} (${escHtml(t.scores.join(', '))})</span><code>sum ${t.mean_sum.toExponential(3)}</code></div>`
      ).join('')}</div>`
    : '';
  return `
    <div class="run-result-box">
      <div class="run-result-hdr">
        <strong>Completed (${escHtml(res.mode)})</strong>
        <span>${res.elapsed_sec}s</span>
      </div>
      ${keffHtml}
      ${talliesHtml}
      <div class="run-workdir">Workdir: <code>${escHtml(res.workdir)}</code></div>
    </div>
  `;
}

export function patchRunTab(container, runner) {
  if (!runner) return;
  const statusEl = container.querySelector('#runStatusPill');
  if (statusEl) {
    if (runner.connected && runner.paired) {
      const ver = runner.env?.openmc_version ? `OpenMC ${runner.env.openmc_version}` : 'OpenMC not in PATH';
      const cpus = runner.env?.cpu_count || 1;
      statusEl.className = 'run-status-pill is-ok';
      statusEl.textContent = `Connected · ${ver} · ${cpus} threads`;
    } else if (runner.connected) {
      statusEl.className = 'run-status-pill is-warn';
      statusEl.textContent = 'Reachable · Enter pairing token';
    } else {
      statusEl.className = 'run-status-pill is-off';
      statusEl.textContent = 'Disconnected';
    }
  }

  const errEl = container.querySelector('#runErrorBanner');
  if (errEl) {
    errEl.hidden = !runner.lastError;
    errEl.textContent = runner.lastError || '';
  }

  const canExec = runner.connected && runner.paired && !runner.running;
  for (const id of ['btnRunOpenMC', 'btnRunDebug', 'btnRunPlot']) {
    const b = container.querySelector(`#${id}`);
    if (b) b.disabled = !canExec;
  }
  const btnCancel = container.querySelector('#btnRunCancel');
  if (btnCancel) btnCancel.disabled = !runner.running;

  const chartWrap = container.querySelector('#runKeffWrap');
  if (chartWrap) {
    const svg = buildKeffSvg(runner.batches);
    chartWrap.hidden = !svg;
    chartWrap.innerHTML = svg;
  }

  const resWrap = container.querySelector('#runResultsWrap');
  if (resWrap) {
    resWrap.innerHTML = renderRunResultsHtml(runner);
  }

  const term = container.querySelector('#runTerminal');
  if (term) {
    term.textContent = runner.logs.length > 0
      ? runner.logs.map(l => l.text).join('\n')
      : 'Connect your Local Runner and click "Run OpenMC" to stream live simulation output here.';
    term.scrollTop = term.scrollHeight;
  }
}

function renderRunTab(container, state, store, { showToast, runner }) {
  const xsOk = runner?.env?.cross_sections_exists;
  const xsText = runner?.env?.cross_sections_env
    ? `${xsOk ? 'Found' : 'Missing'}: ${runner.env.cross_sections_env}`
    : 'Not checked yet';

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Run OpenMC</h2>
        <p class="section-desc">Execute on your local CPU cores via the Local Runner Bridge, or export a self-contained Google Colab notebook.</p>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <strong>Option A · Local Runner Bridge</strong>
        <a class="btn btn-mini" href="runner/openmodcomp_runner.py" download="openmodcomp_runner.py" title="Download zero-dependency Python Local Runner">Download Runner .py</a>
      </div>

      <div id="runStatusPill" class="run-status-pill is-off">Disconnected</div>
      <div id="runErrorBanner" class="run-err-banner" hidden></div>

      <div class="form-grid" style="margin-top:6px;">
        <div class="field full">
          <label for="inpRunnerUrl">Local Runner URL (127.0.0.1 only)</label>
          <input type="text" id="inpRunnerUrl" value="${escHtml(runner?.url || 'http://127.0.0.1:8765')}" placeholder="http://127.0.0.1:8765" />
        </div>
        <div class="field">
          <label for="inpRunnerToken">Pairing Token</label>
          <input type="password" id="inpRunnerToken" value="${escHtml(runner?.token || '')}" placeholder="omc_..." autocomplete="off" />
        </div>
        <div class="field">
          <label for="inpRunnerThreads">OpenMP Threads (0=auto)</label>
          <input type="number" id="inpRunnerThreads" min="0" max="256" step="1" value="${runner?.threads ?? 0}" />
        </div>
      </div>

      <div class="run-btn-row">
        <button type="button" class="btn btn-secondary" id="btnRunnerConnect">Connect / Test</button>
        <button type="button" class="btn btn-primary" id="btnRunOpenMC" disabled>Run OpenMC</button>
        <button type="button" class="btn" id="btnRunDebug" disabled title="Run openmc --geometry-debug">Geo Debug</button>
        <button type="button" class="btn" id="btnRunPlot" disabled title="Run openmc --plot">Plots</button>
        <button type="button" class="btn btn-danger" id="btnRunCancel" disabled>Cancel</button>
      </div>

      <div class="run-setup-note">
        <div><strong>Quick Start (Linux / macOS / WSL2):</strong></div>
        <code>python openmodcomp_runner.py</code>
        <div style="margin-top:4px;color:var(--text-muted);font-size:10.5px;">XS Library: ${escHtml(xsText)}</div>
      </div>

      <div id="runKeffWrap" class="run-keff-wrap" hidden></div>
      <div id="runResultsWrap"></div>

      <div class="run-term-hdr">
        <span>Live OpenMC Console</span>
        <button type="button" class="btn btn-mini" id="btnRunClearLog">Clear</button>
      </div>
      <pre id="runTerminal" class="run-terminal"></pre>
    </div>

    <div class="card">
      <div class="card-head">
        <strong>Option B · Google Colab Notebook</strong>
        <a class="doc-link" href="https://colab.research.google.com/" target="_blank" rel="noopener">Open Colab${SVG.ext}</a>
      </div>
      <p class="section-desc" style="margin:0;">
        No local OpenMC install? Download a ready-to-run <code>.ipynb</code> notebook that installs OpenMC + ENDF/B-VII.1 HDF5 cross sections in Colab, runs <code>--geometry-debug</code>, plots slices, and executes your model.
      </p>
      <div class="run-btn-row" style="margin-top:6px;">
        <button type="button" class="btn btn-primary" id="btnExportColabTab">Download Colab Notebook (.ipynb)</button>
      </div>
    </div>
  `;

  patchRunTab(container, runner);

  const urlIn = container.querySelector('#inpRunnerUrl');
  const tokIn = container.querySelector('#inpRunnerToken');
  const thrIn = container.querySelector('#inpRunnerThreads');

  const syncCfg = () => runner?.setConfig({
    url: urlIn.value,
    token: tokIn.value,
    threads: thrIn.value
  });

  urlIn.addEventListener('change', syncCfg);
  tokIn.addEventListener('change', syncCfg);
  thrIn.addEventListener('change', syncCfg);

  container.querySelector('#btnRunnerConnect').addEventListener('click', async () => {
    syncCfg();
    const res = await runner.checkHealth();
    if (res && runner.paired) {
      showToast(`Connected to Local Runner (${res.cpu_count} CPU threads)`);
    } else if (res) {
      showToast('Runner reachable — paste the pairing token from your terminal');
    } else {
      showToast('Local Runner not reachable at ' + runner.url);
    }
  });

  const triggerRun = async (mode) => {
    syncCfg();
    const { code } = generateOpenMCScript(store.getState());
    await runner.run(code, mode);
  };

  container.querySelector('#btnRunOpenMC').addEventListener('click', () => triggerRun('run'));
  container.querySelector('#btnRunDebug').addEventListener('click', () => triggerRun('geometry-debug'));
  container.querySelector('#btnRunPlot').addEventListener('click', () => triggerRun('plot'));
  container.querySelector('#btnRunCancel').addEventListener('click', () => {
    runner.cancel();
    showToast('Sent cancel signal to OpenMC');
  });
  container.querySelector('#btnRunClearLog').addEventListener('click', () => runner.clearLogs());

  container.querySelector('#btnExportColabTab').addEventListener('click', () => {
    const fname = downloadColabNotebook(store.getState());
    showToast(`Downloaded ${fname} — upload to colab.research.google.com`);
  });
}
