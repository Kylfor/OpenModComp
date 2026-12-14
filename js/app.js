// Application bootstrapper: wires reactive autorun updates to 2D Viewer, 3D WebGL Viewer,
// OpenMC Python code generator, validator, toolbar actions, and keyboard shortcuts.
import { store, clone } from './state.js';
import { PRESETS } from './presets.js';
import { MATERIAL_LIBRARY, SHAPE_MODULES } from './openmcCatalog.js';
import { Viewer2D } from './viewer2d.js';
import { Viewer3D } from './viewer3d.js';
import { generateOpenMCScript, highlightPython } from './codeGenerator.js';
import { validateModel } from './csgEngine.js';
import { renderSidebar } from './ui.js';

const sidebarContent = document.getElementById('sidebarContent');
const canvas2d = document.getElementById('canvas2d');
const hud2d = document.getElementById('hud2d');
const empty2dOverlay = document.getElementById('empty2dOverlay');
const container3d = document.getElementById('container3d');
const hud3d = document.getElementById('hud3d');
const webglFallback = document.getElementById('webglFallback');
const codeHighlight = document.getElementById('codeHighlight');
const metaCode = document.getElementById('metaCode');
const meta2d = document.getElementById('meta2d');
const validatorBar = document.getElementById('validatorBar');
const legendStrip = document.getElementById('legendStrip');
const renderTimingBadge = document.getElementById('renderTimingBadge');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

let currentOverlapCount = 0;
const viewer2d = new Viewer2D(canvas2d, hud2d, count => {
  currentOverlapCount = count;
});

const viewer3d = new Viewer3D(container3d, hud3d, webglFallback, shapeId => {
  store.updateUI({ activeTab: 'geometry', selectedShapeId: shapeId });
});

let latestPythonCode = '';

function updateCountsAndButtons(state) {
  document.getElementById('countShapes').textContent = state.shapes.length;
  document.getElementById('countMaterials').textContent = state.materials.length;
  document.getElementById('countTallies').textContent = state.tallies.length;
  document.getElementById('btnUndo').disabled = !store.canUndo();
  document.getElementById('btnRedo').disabled = !store.canRedo();

  const hasContent = state.shapes.length > 0 || state.lattice?.enabled;
  empty2dOverlay.hidden = hasContent;

  const axis = state.view?.plane2d || 'xy';
  const slicePos = Number(state.view?.slicePos) || 0;
  const perpAxis = axis === 'xy' ? 'z' : axis === 'xz' ? 'y' : 'x';
  document.getElementById('sliceAxisLabel').textContent = `${perpAxis}:`;
  meta2d.textContent = `${axis.toUpperCase()} @ ${perpAxis} = ${slicePos.toFixed(2)} cm`;

  document.querySelectorAll('#planeSelector .mini-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.plane === axis)
  );
  document.querySelectorAll('#mode3dSelector .mini-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === (state.view?.mode3d || 'solid'))
  );

  // Sync sidebar tab pills
  document.querySelectorAll('.tab-btn').forEach(b => {
    const active = b.dataset.tab === (state.ui?.activeTab || 'geometry');
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
}

function updateLegendAndValidation(state) {
  const issues = validateModel(state, currentOverlapCount);
  validatorBar.innerHTML = issues.map(i => `
    <span class="val-pill val-${i.level}">${i.level === 'ok' ? '✓' : i.level === 'warn' ? '⚠' : '✕'} ${i.text}</span>
  `).join('');

  legendStrip.innerHTML = (state.materials || []).map(m => `
    <span class="legend-chip">
      <span class="swatch" style="background:${m.hex};width:10px;height:10px;"></span>
      <span>${m.name}</span>
    </span>
  `).join('');
}

let autorunTimer = null;
function runAutorunPipeline(state, meta) {
  const t0 = performance.now();

  // Re-render sidebar only when structural UI/data changed (not while dragging slider or view-only updates unless tab changed)
  if (meta?.reason !== 'update_view' && meta?.reason !== 'update_shape' && meta?.reason !== 'update_material') {
    renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast });
  } else if (meta?.reason === 'update_material') {
    const activeType = document.activeElement?.type;
    if (activeType !== 'text' && activeType !== 'number') {
      renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast });
    }
  }

  updateCountsAndButtons(state);

  // 2D + 3D + Code autorun
  viewer2d.render(state);
  viewer3d.render(state);

  const { code, lineCount } = generateOpenMCScript(state);
  latestPythonCode = code;
  codeHighlight.innerHTML = highlightPython(code);
  metaCode.textContent = `${lineCount} lines`;

  updateLegendAndValidation(state);

  const elapsed = Math.max(1, Math.round(performance.now() - t0));
  renderTimingBadge.textContent = `${elapsed} ms`;
}

store.subscribe((state, meta) => {
  clearTimeout(autorunTimer);
  autorunTimer = setTimeout(() => runAutorunPipeline(state, meta), 25);
});

// --- Topbar & Controls Wiring ---
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    store.updateUI({ activeTab: btn.dataset.tab });
  });
});

document.getElementById('presetSelect').addEventListener('change', e => {
  const key = e.target.value;
  if (!key || !PRESETS[key]) return;
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.loadProject(PRESETS[key].build(), 'preset');
  showToast(`Loaded preset: ${PRESETS[key].label}`);
  e.target.value = '';
});

document.getElementById('btnBlank').addEventListener('click', () => {
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.resetBlank();
  showToast('Reset to Blank Canvas');
});

document.getElementById('btnQuickCylinder').addEventListener('click', () => {
  const matId = store.addMaterial(clone(MATERIAL_LIBRARY[0]));
  const mod = SHAPE_MODULES.find(m => m.id === 'cylinder');
  store.addShape({
    name: 'Cylinder 1',
    type: 'cylinder',
    materialId: matId,
    universe: 'root',
    boundaryType: 'vacuum',
    autoNest: true,
    params: clone(mod.defaultParams)
  });
  showToast('Added Cylinder 1 with Light Water');
});

document.getElementById('btnQuickLoadPin').addEventListener('click', () => {
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.loadProject(PRESETS.pwr_pin.build(), 'preset');
  showToast('Loaded PWR Fuel Pin Cell');
});

document.getElementById('btnUndo').addEventListener('click', () => store.undo());
document.getElementById('btnRedo').addEventListener('click', () => store.redo());

window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      store.undo();
    }
  } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
    if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      store.redo();
    }
  }
});

// Layout Switcher
document.querySelectorAll('.seg-btn[data-layout]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn[data-layout]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelector('.workbench').setAttribute('data-layout', btn.dataset.layout);
    setTimeout(() => viewer2d.render(store.getState()), 40);
  });
});

// 2D Controls
document.querySelectorAll('#planeSelector .mini-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    viewer2d.userZoomed = false;
    store.updateView({ plane2d: btn.dataset.plane, slicePos: 0 });
    document.getElementById('sliceSlider').value = 0;
    document.getElementById('sliceNumber').value = 0;
  });
});

const sliceSlider = document.getElementById('sliceSlider');
const sliceNumber = document.getElementById('sliceNumber');
sliceSlider.addEventListener('input', () => {
  sliceNumber.value = sliceSlider.value;
  store.updateView({ slicePos: parseFloat(sliceSlider.value) || 0 });
});
sliceNumber.addEventListener('input', () => {
  sliceSlider.value = sliceNumber.value;
  store.updateView({ slicePos: parseFloat(sliceNumber.value) || 0 });
});

document.getElementById('chkShowSource2d').addEventListener('change', e =>
  store.updateView({ showSource2d: e.target.checked })
);
document.getElementById('btnFit2d').addEventListener('click', () => viewer2d.fit());
document.getElementById('btnExportPng2d').addEventListener('click', () => {
  viewer2d.exportPNG(`${(store.getState().meta?.name || 'openmc').replace(/\s+/g, '_')}_2d.png`);
  showToast('Exported 2D slice PNG');
});

// 3D Controls
document.querySelectorAll('#mode3dSelector .mini-btn').forEach(btn =>
  btn.addEventListener('click', () => store.updateView({ mode3d: btn.dataset.mode }))
);
document.querySelectorAll('#cam3dPresets .mini-btn').forEach(btn =>
  btn.addEventListener('click', () => viewer3d.setCameraPreset(btn.dataset.cam))
);

const chkClip3d = document.getElementById('chkClip3d');
const clipAxis3d = document.getElementById('clipAxis3d');
const clipSlider3d = document.getElementById('clipSlider3d');
chkClip3d.addEventListener('change', () => {
  clipAxis3d.disabled = !chkClip3d.checked;
  clipSlider3d.disabled = !chkClip3d.checked;
  store.updateView({ clipEnabled: chkClip3d.checked });
});
clipAxis3d.addEventListener('change', () => store.updateView({ clipAxis: clipAxis3d.value }));
clipSlider3d.addEventListener('input', () => store.updateView({ clipPos: parseFloat(clipSlider3d.value) || 0 }));

// Code & JSON Actions
document.getElementById('chkIncludePlots').addEventListener('change', e =>
  store.updateSettings({ includePlots: e.target.checked })
);

function copyCode() {
  navigator.clipboard.writeText(latestPythonCode).then(
    () => showToast('Copied model.py to clipboard'),
    () => showToast('Clipboard permission denied')
  );
}
document.getElementById('btnCopyCode').addEventListener('click', copyCode);
document.getElementById('btnCopyCodeMini').addEventListener('click', copyCode);

document.getElementById('btnDownloadCode').addEventListener('click', () => {
  const blob = new Blob([latestPythonCode], { type: 'text/x-python' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'model.py';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Downloaded model.py');
});

document.getElementById('btnExportJson').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(store.getState(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'openmodcomp_project.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Saved JSON project');
});

const jsonFileInput = document.getElementById('jsonFileInput');
document.getElementById('btnImportJson').addEventListener('click', () => jsonFileInput.click());
jsonFileInput.addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(String(reader.result));
      if (!obj || !Array.isArray(obj.shapes) || !Array.isArray(obj.materials)) {
        throw new Error('Invalid OpenModComp project schema');
      }
      viewer2d.userZoomed = false;
      viewer3d.hasAutoFitted = false;
      store.loadProject(obj, 'import');
      showToast(`Imported ${file.name}`);
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Theme Toggle
document.getElementById('btnTheme').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  viewer3d.setTheme(next === 'light');
  viewer2d.render(store.getState());
});

// Resize listener for 2D canvas
window.addEventListener('resize', () => viewer2d.render(store.getState()));

// Boot!
renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast });
runAutorunPipeline(store.getState(), { reason: 'init' });
viewer3d.init();
