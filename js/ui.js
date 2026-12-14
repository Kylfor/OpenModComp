// Modular UI controller for Geometry, Materials, Lattices, Settings & Source, Tallies, and OpenMC Docs.
import {
  SHAPE_MODULES,
  MATERIAL_LIBRARY,
  SAB_TABLES,
  REFERENCE_SECTIONS,
  DOC_BASE
} from './openmcCatalog.js';
import { computeShapeVolume } from './csgEngine.js';
import { uid, clone } from './state.js';

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSidebar(container, store, { viewer2d, viewer3d, showToast }) {
  const state = store.getState();
  const tab = state.ui?.activeTab || 'geometry';

  if (tab === 'geometry') renderGeometryTab(container, state, store, { viewer2d, viewer3d, showToast });
  else if (tab === 'materials') renderMaterialsTab(container, state, store, showToast);
  else if (tab === 'lattices') renderLatticesTab(container, state, store, showToast);
  else if (tab === 'settings') renderSettingsTab(container, state, store);
  else if (tab === 'tallies') renderTalliesTab(container, state, store);
  else if (tab === 'reference') renderReferenceTab(container);
}

function renderGeometryTab(container, state, store, { showToast }) {
  const mats = state.materials || [];
  const shapes = state.shapes || [];
  const latUnivs = (state.lattice?.universes || []).map(u => u.universeId).filter(Boolean);
  const universeOptions = ['root', ...new Set(latUnivs), 'u_pin', 'u_ctrl'];

  const tilesHtml = SHAPE_MODULES.map(m => `
    <button class="shape-tile" data-add-shape="${m.id}" title="${escHtml(m.description)}">
      <span class="shape-tile-title">+ ${escHtml(m.name)}</span>
      <span class="shape-tile-api">${escHtml(m.openmcClass.split('+')[0].trim())}</span>
    </button>
  `).join('');

  const cardsHtml = shapes.length === 0
    ? `<div class="card"><p class="section-desc">No shapes yet. Click any shape module above to add it — the 2D &amp; 3D visualizers and Python script update immediately.</p></div>`
    : shapes.map((sh, idx) => {
        const mod = SHAPE_MODULES.find(m => m.id === sh.type) || SHAPE_MODULES[0];
        const mat = mats.find(m => m.id === sh.materialId);
        const vol = computeShapeVolume(sh, shapes);
        const mass = (vol.volumeCm3 != null && mat && mat.densityUnit === 'g/cm3')
          ? `${(vol.volumeCm3 * Number(mat.density)).toFixed(2)} g`
          : '—';
        const isSel = state.ui?.selectedShapeId === sh.id;

        const fieldsHtml = mod.fields.map(f => {
          const val = sh.params?.[f.key] ?? '';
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

        return `
          <div class="card ${isSel ? 'selected' : ''}" data-shape-card="${sh.id}">
            <div class="card-head">
              <div class="card-title-row">
                <span class="swatch" style="background:${mat?.hex || '#64748b'}"></span>
                <input type="text" value="${escHtml(sh.name)}" data-shp-prop="name" data-shp="${sh.id}" style="width:140px;font-weight:600;" />
              </div>
              <div class="card-actions">
                <a class="doc-link" href="${mod.docUrl}" target="_blank" rel="noopener" title="OpenMC Docs">Docs↗</a>
                <button class="btn btn-mini" data-move-shp="${sh.id}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move inner / up">↑</button>
                <button class="btn btn-mini" data-move-shp="${sh.id}" data-dir="1" ${idx === shapes.length - 1 ? 'disabled' : ''} title="Move outer / down">↓</button>
                <button class="btn btn-mini" data-dup-shp="${sh.id}" title="Duplicate">⧉</button>
                <button class="btn btn-mini btn-danger" data-del-shp="${sh.id}" title="Delete">✕</button>
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label>Material Fill</label>
                <select data-shp-prop="materialId" data-shp="${sh.id}">
                  <option value="">Void (No Material)</option>
                  ${mats.map(m => `<option value="${m.id}" ${sh.materialId === m.id ? 'selected' : ''}>${escHtml(m.name)} (${m.hex})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label>Boundary Condition</label>
                <select data-shp-prop="boundaryType" data-shp="${sh.id}">
                  <option value="transmission" ${sh.boundaryType === 'transmission' ? 'selected' : ''}>transmission</option>
                  <option value="vacuum" ${sh.boundaryType === 'vacuum' ? 'selected' : ''}>vacuum</option>
                  <option value="reflective" ${sh.boundaryType === 'reflective' ? 'selected' : ''}>reflective</option>
                </select>
              </div>
              <div class="field">
                <label>Universe</label>
                <select data-shp-prop="universe" data-shp="${sh.id}">
                  ${universeOptions.map(u => `<option value="${u}" ${(sh.universe || 'root') === u ? 'selected' : ''}>${u}</option>`).join('')}
                </select>
              </div>
              <div class="field" style="justify-content:flex-end;">
                <label class="chk-inline" title="Automatically subtract earlier shapes in the same universe (~inner_region)">
                  <input type="checkbox" data-shp-chk="autoNest" data-shp="${sh.id}" ${sh.autoNest ? 'checked' : ''} />
                  <span>Auto-Nest (Complement Inner)</span>
                </label>
              </div>
              ${fieldsHtml}
            </div>

            <div class="volume-pill">
              <span>Vol: ${vol.volumeCm3 != null ? `${vol.volumeCm3.toFixed(3)} cm³` : 'CSG'} (${vol.note})</span>
              <span>Mass: ${mass}</span>
            </div>
          </div>
        `;
      }).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Modular CSG Shapes</h2>
        <p class="section-desc">Add cylinders, spheres, prisms, cones, or boolean regions. Order shapes inner → outer when Auto-Nest is on.</p>
      </div>
    </div>
    <div class="palette-grid">${tilesHtml}</div>
    <div class="section-hdr" style="margin-top:4px;">
      <h2>Active Cells (${shapes.length})</h2>
      ${mats.length === 0 ? `<button class="btn btn-mini btn-secondary" id="btnQuickAddWater">+ Add Water Mat</button>` : ''}
    </div>
    ${cardsHtml}
  `;

  // Event bindings
  container.querySelectorAll('[data-add-shape]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mod = SHAPE_MODULES.find(m => m.id === btn.dataset.addShape);
      if (!mod) return;
      // Auto-create a default material if user starts completely blank so shape is colored nicely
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
      store.updateShape(el.dataset.shp, { [el.dataset.shpProp]: val });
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
      const val = el.type === 'number' ? parseFloat(el.value) : el.value;
      if (el.type === 'number' && Number.isNaN(val)) return;
      store.updateShape(el.dataset.shp, { params: { [el.dataset.param]: val } });
    });
  });

  container.querySelectorAll('[data-del-shp]').forEach(btn =>
    btn.addEventListener('click', () => store.deleteShape(btn.dataset.delShp))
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
    ? `<div class="card"><p class="section-desc">No materials defined yet. Pick one from the curated nuclear library above or create a custom material with any hex color.</p></div>`
    : mats.map(m => {
        const compsHtml = (m.components || []).map((c, idx) => `
          <div class="comp-row">
            <select data-mat="${m.id}" data-cidx="${idx}" data-ckey="kind">
              <option value="nuclide" ${c.kind === 'nuclide' ? 'selected' : ''}>Nuclide</option>
              <option value="element" ${c.kind === 'element' ? 'selected' : ''}>Element</option>
            </select>
            <input type="text" value="${escHtml(c.name)}" placeholder="e.g. U235" data-mat="${m.id}" data-cidx="${idx}" data-ckey="name" />
            <input type="number" step="0.0001" value="${c.value}" data-mat="${m.id}" data-cidx="${idx}" data-ckey="value" />
            <select data-mat="${m.id}" data-cidx="${idx}" data-ckey="percentType">
              <option value="ao" ${c.percentType === 'ao' ? 'selected' : ''}>ao</option>
              <option value="wo" ${c.percentType === 'wo' ? 'selected' : ''}>wo</option>
            </select>
            <button class="btn btn-mini btn-danger" data-del-comp="${m.id}" data-cidx="${idx}" title="Remove row">✕</button>
          </div>
        `).join('');

        return `
          <div class="card">
            <div class="card-head">
              <div class="card-title-row">
                <span class="swatch" style="background:${m.hex}"></span>
                <input type="text" value="${escHtml(m.name)}" data-mat-prop="name" data-mat="${m.id}" style="width:165px;font-weight:600;" />
              </div>
              <div class="card-actions">
                <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Material.html" target="_blank" rel="noopener">Docs↗</a>
                <button class="btn btn-mini btn-danger" data-del-mat="${m.id}">✕</button>
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label>Material Hex Color</label>
                <div class="color-row">
                  <input type="color" value="${m.hex || '#38bdf8'}" data-mat-color="${m.id}" />
                  <input type="text" value="${escHtml(m.hex || '#38bdf8')}" data-mat-hex="${m.id}" style="width:86px;font-family:var(--font-mono);" maxlength="7" />
                </div>
              </div>
              <div class="field">
                <label>3D Opacity (${Math.round((m.opacity ?? 1) * 100)}%)</label>
                <input type="range" min="0.1" max="1" step="0.05" value="${m.opacity ?? 1}" data-mat-op="${m.id}" style="accent-color:${m.hex};margin-top:6px;" />
              </div>
              <div class="field">
                <label>Density</label>
                <input type="number" step="0.001" value="${m.density}" data-mat-num="density" data-mat="${m.id}" />
              </div>
              <div class="field">
                <label>Density Unit &amp; Temp (K)</label>
                <div style="display:flex;gap:4px;">
                  <select data-mat-prop="densityUnit" data-mat="${m.id}" style="width:76px;">
                    <option value="g/cm3" ${m.densityUnit === 'g/cm3' ? 'selected' : ''}>g/cm3</option>
                    <option value="atom/b-cm" ${m.densityUnit === 'atom/b-cm' ? 'selected' : ''}>at/b-cm</option>
                  </select>
                  <input type="number" step="1" value="${m.temperature || 293.6}" data-mat-num="temperature" data-mat="${m.id}" style="width:68px;" />
                </div>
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
        <p class="section-desc">Custom hex colors sync automatically to 2D slices, 3D WebGL meshes, and <code class="inline-code">openmc.Plot.colors</code>.</p>
      </div>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="field full">
          <label>Import from Nuclear Material Library</label>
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
    el.addEventListener('change', () => {
      const v = el.value.trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
        store.updateMaterial(el.dataset.matHex, { hex: v.toUpperCase() });
      }
    });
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
      const v = parseFloat(el.value);
      if (!Number.isNaN(v)) store.updateMaterial(el.dataset.mat, { [el.dataset.matNum]: v });
    });
  });

  container.querySelectorAll('[data-mat-sab]').forEach(el => {
    el.addEventListener('change', () => {
      store.updateMaterial(el.dataset.matSab, { sab: el.value ? [el.value] : [] });
    });
  });

  container.querySelectorAll('[data-del-mat]').forEach(btn =>
    btn.addEventListener('click', () => store.deleteMaterial(btn.dataset.delMat))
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
      const nextComps = mat.components.filter((_, i) => i !== idx);
      store.updateMaterial(mat.id, { components: nextComps });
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
  const paintKey = state.ui?.paintKey || lat.universes?.[0]?.key || 'F';

  const paintChips = (lat.universes || []).map(u => `
    <button class="paint-chip ${paintKey === u.key ? 'active' : ''}" data-paint-key="${u.key}">
      <span class="swatch" style="background:${u.color}"></span>
      <span><strong>${escHtml(u.key)}</strong> — ${escHtml(u.name)}</span>
    </button>
  `).join('');

  const gridButtons = [];
  for (let r = 0; r < lat.rows; r++) {
    for (let c = 0; c < lat.cols; c++) {
      const k = lat.grid?.[r]?.[c] || 'W';
      const u = lat.universes?.find(x => x.key === k);
      gridButtons.push(`<button class="lat-cell-btn" style="background:${u?.color || '#38BDF8'}" data-lat-r="${r}" data-lat-c="${c}">${escHtml(k)}</button>`);
    }
  }

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>2D Lattice Builder</h2>
        <p class="section-desc">Configure <code class="inline-code">openmc.RectLattice</code> and click cells below to paint pin universes.</p>
      </div>
      <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.RectLattice.html" target="_blank" rel="noopener">Docs↗</a>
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
          <label>Lattice Name</label>
          <input type="text" id="latName" value="${escHtml(lat.name)}" />
        </div>
        <div class="field">
          <label>Matrix / Outer Material</label>
          <select id="latOuterMat">
            <option value="">Void</option>
            ${mats.map(m => `<option value="${m.id}" ${lat.outerMaterialId === m.id ? 'selected' : ''}>${escHtml(m.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Rows (Ny)</label>
          <input type="number" min="1" max="15" id="latRows" value="${lat.rows}" />
        </div>
        <div class="field">
          <label>Cols (Nx)</label>
          <input type="number" min="1" max="15" id="latCols" value="${lat.cols}" />
        </div>
        <div class="field">
          <label>Pitch X (cm)</label>
          <input type="number" step="0.05" min="0.1" id="latPitchX" value="${lat.pitchX}" />
        </div>
        <div class="field">
          <label>Pitch Y (cm)</label>
          <input type="number" step="0.05" min="0.1" id="latPitchY" value="${lat.pitchY}" />
        </div>
        <div class="field full">
          <label>Lattice Axial Length Z (cm)</label>
          <input type="number" step="0.5" min="0.5" id="latLenZ" value="${lat.lengthZ}" />
        </div>
      </div>
    </div>

    <div class="card">
      <label class="field-mini-label">1. Select Brush Universe</label>
      <div class="lattice-paint-bar">${paintChips}</div>
      <label class="field-mini-label" style="margin-top:4px;">2. Click Grid Cells (Row 0 = +Y Top)</label>
      <div class="lattice-grid-editor" style="grid-template-columns:repeat(${lat.cols}, 34px);">
        ${gridButtons.join('')}
      </div>
    </div>
  `;

  container.querySelector('#chkLatEnabled').addEventListener('change', e =>
    store.updateLattice({ enabled: e.target.checked })
  );
  container.querySelector('#latName').addEventListener('change', e =>
    store.updateLattice({ name: e.target.value })
  );
  container.querySelector('#latOuterMat').addEventListener('change', e =>
    store.updateLattice({ outerMaterialId: e.target.value || null })
  );
  container.querySelector('#latPitchX').addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ pitchX: v });
  });
  container.querySelector('#latPitchY').addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ pitchY: v });
  });
  container.querySelector('#latLenZ').addEventListener('input', e => {
    const v = parseFloat(e.target.value); if (v > 0) store.updateLattice({ lengthZ: v });
  });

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

  container.querySelectorAll('[data-paint-key]').forEach(btn =>
    btn.addEventListener('click', () => store.updateUI({ paintKey: btn.dataset.paintKey }))
  );

  container.querySelectorAll('[data-lat-r]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = parseInt(btn.dataset.latR, 10);
      const c = parseInt(btn.dataset.latC, 10);
      const nextGrid = clone(store.getState().lattice.grid);
      nextGrid[r][c] = store.getState().ui?.paintKey || 'F';
      store.updateLattice({ grid: nextGrid });
    });
  });
}

function renderSettingsTab(container, state, store) {
  const st = state.settings;
  const src = state.source;

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>Simulation Settings &amp; Source</h2>
        <p class="section-desc">Configure <code class="inline-code">openmc.Settings</code> and <code class="inline-code">IndependentSource</code>.</p>
      </div>
      <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Settings.html" target="_blank" rel="noopener">Docs↗</a>
    </div>

    <div class="card">
      <div class="card-head"><strong>Run Settings</strong></div>
      <div class="form-grid">
        <div class="field">
          <label>Run Mode</label>
          <select id="setRunMode">
            <option value="eigenvalue" ${st.runMode === 'eigenvalue' ? 'selected' : ''}>eigenvalue (k-eff)</option>
            <option value="fixed source" ${st.runMode === 'fixed source' ? 'selected' : ''}>fixed source</option>
          </select>
        </div>
        <div class="field">
          <label>Particles / Batch</label>
          <input type="number" id="setParticles" step="1000" min="10" value="${st.particles}" />
        </div>
        <div class="field">
          <label>Total Batches</label>
          <input type="number" id="setBatches" min="1" value="${st.batches}" />
        </div>
        <div class="field">
          <label>Inactive Batches</label>
          <input type="number" id="setInactive" min="0" value="${st.inactive}" ${st.runMode === 'fixed source' ? 'disabled' : ''} />
        </div>
        <div class="field">
          <label>Default Temp (K)</label>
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
          <label>Spatial Distribution</label>
          <select id="srcSpaceType">
            <option value="box" ${src.spaceType === 'box' ? 'selected' : ''}>stats.Box</option>
            <option value="cylinder" ${src.spaceType === 'cylinder' ? 'selected' : ''}>stats.CylindricalIndependent</option>
            <option value="point" ${src.spaceType === 'point' ? 'selected' : ''}>stats.Point</option>
          </select>
        </div>
        <div class="field">
          <label>Energy Spectrum</label>
          <select id="srcEnergyType">
            <option value="watt" ${src.energyType === 'watt' ? 'selected' : ''}>stats.Watt (Fission)</option>
            <option value="discrete" ${src.energyType === 'discrete' ? 'selected' : ''}>stats.Discrete (Mono)</option>
            <option value="tabular_histogram" ${src.energyType === 'tabular_histogram' ? 'selected' : ''}>stats.Tabular (MCNP Bin → PDF)</option>
          </select>
        </div>
        <div class="field">
          <label>Center X, Y, Z (cm)</label>
          <div class="form-grid-3">
            <input type="number" step="0.5" id="srcCx" value="${src.center[0]}" />
            <input type="number" step="0.5" id="srcCy" value="${src.center[1]}" />
            <input type="number" step="0.5" id="srcCz" value="${src.center[2]}" />
          </div>
        </div>
        <div class="field">
          <label>${src.spaceType === 'cylinder' ? 'Radius & Height (cm)' : 'Half-Widths (cm)'}</label>
          ${src.spaceType === 'cylinder'
            ? `<div style="display:flex;gap:4px;">
                 <input type="number" step="0.1" id="srcRad" value="${src.radius}" />
                 <input type="number" step="0.5" id="srcHgt" value="${src.height}" />
               </div>`
            : `<div class="form-grid-3">
                 <input type="number" step="0.2" id="srcHx" value="${src.halfWidths[0]}" />
                 <input type="number" step="0.2" id="srcHy" value="${src.halfWidths[1]}" />
                 <input type="number" step="0.5" id="srcHz" value="${src.halfWidths[2]}" />
               </div>`}
        </div>

        ${src.energyType === 'discrete' ? `
          <div class="field">
            <label>Discrete Energy (MeV)</label>
            <input type="number" step="0.1" id="srcDiscE" value="${src.discreteEnergyMeV}" />
          </div>
        ` : ''}

        ${src.energyType === 'tabular_histogram' ? `
          <div class="field full">
            <label>Bin Upper Edges (eV, comma-separated)</label>
            <input type="text" id="srcTabE" value="${escHtml(src.tabularEnergies)}" />
          </div>
          <div class="field full">
            <label>MCNP Bin Probabilities (auto-divided by ΔE in Python)</label>
            <input type="text" id="srcTabP" value="${escHtml(src.tabularProbs)}" />
          </div>
        ` : ''}

        <div class="field">
          <label>Particle &amp; Strength (n/s)</label>
          <div style="display:flex;gap:4px;">
            <select id="srcParticle" style="width:86px;">
              <option value="neutron" ${src.particle === 'neutron' ? 'selected' : ''}>neutron</option>
              <option value="photon" ${src.particle === 'photon' ? 'selected' : ''}>photon</option>
            </select>
            <input type="number" step="1e5" id="srcStrength" value="${src.strength}" />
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

function renderTalliesTab(container, state, store) {
  const tallies = state.tallies || [];
  const shapes = state.shapes || [];
  const mats = state.materials || [];
  const allScores = ['flux', 'fission', 'nu-fission', 'absorption', 'heating', 'elastic'];

  const cardsHtml = tallies.length === 0
    ? `<div class="card"><p class="section-desc">No tallies defined yet. Add an <code class="inline-code">openmc.Tally</code> to score flux, fission, or heating rates.</p></div>`
    : tallies.map(t => `
        <div class="card">
          <div class="card-head">
            <input type="text" value="${escHtml(t.name)}" data-tal-name="${t.id}" style="width:170px;font-weight:600;" />
            <div class="card-actions">
              <a class="doc-link" href="${DOC_BASE}/pythonapi/generated/openmc.Tally.html" target="_blank" rel="noopener">Docs↗</a>
              <button class="btn btn-mini btn-danger" data-del-tal="${t.id}">✕</button>
            </div>
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Spatial Filter</label>
              <select data-tal-ftype="${t.id}">
                <option value="cell" ${t.filterType === 'cell' ? 'selected' : ''}>CellFilter</option>
                <option value="material" ${t.filterType === 'material' ? 'selected' : ''}>MaterialFilter</option>
                <option value="mesh" ${t.filterType === 'mesh' ? 'selected' : ''}>MeshFilter (RegularMesh)</option>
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
                       <input type="number" min="1" value="${(t.meshShape || [10, 10, 1])[0]}" data-tal-mesh="${t.id}" data-mi="0" />
                       <input type="number" min="1" value="${(t.meshShape || [10, 10, 1])[1]}" data-tal-mesh="${t.id}" data-mi="1" />
                       <input type="number" min="1" value="${(t.meshShape || [10, 10, 1])[2]}" data-tal-mesh="${t.id}" data-mi="2" />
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
    el.addEventListener('click', () => store.deleteTally(el.dataset.delTal))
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
        <a class="doc-link" href="${sec.docUrl}" target="_blank" rel="noopener">docs.openmc.org ↗</a>
      </div>
      <p class="section-desc" style="margin:0;">${escHtml(sec.summary)}</p>
      <div class="ref-eq">${escHtml(sec.equation)}</div>
      <div style="font-size:11px;color:var(--text-muted);"><strong>Note:</strong> ${escHtml(sec.pitfalls)}</div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="section-hdr">
      <div>
        <h2>OpenMC Documentation Reference</h2>
        <p class="section-desc">Module specifications and equations anchored to <a class="doc-link" href="${DOC_BASE}/" target="_blank" rel="noopener">docs.openmc.org/en/stable/</a>.</p>
      </div>
    </div>
    <input type="text" id="refSearchInput" placeholder="Search OpenMC classes, equations, or pitfalls…" />
    <div id="refCardsList" style="display:flex;flex-direction:column;gap:8px;">${cards}</div>
  `;

  const input = container.querySelector('#refSearchInput');
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase();
    container.querySelectorAll('#refCardsList .ref-card').forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
    });
  });
}
