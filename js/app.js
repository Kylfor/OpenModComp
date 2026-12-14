// Application bootstrapper: wires reactive autorun updates to 2D Viewer, 3D WebGL Viewer,
// OpenMC Python code generator, validator, toolbar actions, accessibility, and keyboard shortcuts.
import { store, clone } from './state.js';
import { PRESETS } from './presets.js';
import { MATERIAL_LIBRARY, SHAPE_MODULES } from './openmcCatalog.js';
import { Viewer2D } from './viewer2d.js';
import { Viewer3D } from './viewer3d.js';
import { generateOpenMCScript, highlightPython } from './codeGenerator.js';
import { validateModel } from './csgEngine.js';
import { renderSidebar, patchLiveCardReadouts } from './ui.js';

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
const fileMenu = document.getElementById('fileMenu');

const sliceSlider = document.getElementById('sliceSlider');
const sliceNumber = document.getElementById('sliceNumber');
const chkShowSource2d = document.getElementById('chkShowSource2d');
const chkClip3d = document.getElementById('chkClip3d');
const clipAxis3d = document.getElementById('clipAxis3d');
const clipSlider3d = document.getElementById('clipSlider3d');
const chkIncludePlots = document.getElementById('chkIncludePlots');

const scrollByTab = {};
let toastTimer = null;

function showToast(msg, opts = {}) {
  toastEl.innerHTML = '';
  const span = document.createElement('span');
  span.textContent = msg;
  toastEl.appendChild(span);

  if (opts.undo && store.canUndo()) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-mini btn-secondary';
    btn.textContent = 'Undo';
    btn.addEventListener('click', () => {
      store.undo();
      toastEl.classList.remove('show');
    });
    toastEl.appendChild(btn);
  }

  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), opts.duration || (opts.undo ? 4500 : 2800));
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

  // Sync all 2D/3D/Code controls with state (fixes F3)
  if (document.activeElement !== sliceSlider) sliceSlider.value = slicePos;
  if (document.activeElement !== sliceNumber) sliceNumber.value = slicePos;
  chkShowSource2d.checked = state.view?.showSource2d !== false;

  const clipOn = !!state.view?.clipEnabled;
  chkClip3d.checked = clipOn;
  clipAxis3d.disabled = !clipOn;
  clipSlider3d.disabled = !clipOn;
  clipAxis3d.value = state.view?.clipAxis || 'z';
  if (document.activeElement !== clipSlider3d) clipSlider3d.value = Number(state.view?.clipPos) || 0;
  chkIncludePlots.checked = state.settings?.includePlots !== false;

  document.querySelectorAll('#planeSelector .mini-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.plane === axis)
  );
  document.querySelectorAll('#mode3dSelector .mini-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === (state.view?.mode3d || 'solid'))
  );

  // Sync sidebar tabs & ARIA tabpanel link (fixes F5)
  const activeTab = state.ui?.activeTab || 'geometry';
  sidebarContent.setAttribute('aria-labelledby', `tab-${activeTab}`);
  document.querySelectorAll('.tab-btn').forEach(b => {
    const active = b.dataset.tab === activeTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
}

function updateLegendAndValidation(state) {
  const issues = validateModel(state, currentOverlapCount);
  validatorBar.innerHTML = '';
  for (const i of issues) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `val-pill val-${i.level}`;
    btn.textContent = `${i.level === 'ok' ? '✓' : i.level === 'warn' ? '⚠' : '✕'} ${i.text}`;
    btn.addEventListener('click', () => {
      if (/fissile|inactive|eigenvalue|fixed source/i.test(i.text)) {
        store.updateUI({ activeTab: 'settings' });
      } else if (/material|void/i.test(i.text)) {
        store.updateUI({ activeTab: 'materials' });
      } else {
        store.updateUI({ activeTab: 'geometry' });
      }
    });
    validatorBar.appendChild(btn);
  }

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
  const activeTab = state.ui?.activeTab || 'geometry';

  if (meta?.reason !== 'update_view' && meta?.reason !== 'update_shape' && meta?.reason !== 'update_material') {
    renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast });
    if (scrollByTab[activeTab] != null) sidebarContent.scrollTop = scrollByTab[activeTab];
  } else if (meta?.reason === 'update_shape' || meta?.reason === 'update_material') {
    patchLiveCardReadouts(sidebarContent, state);
  }

  updateCountsAndButtons(state);

  viewer2d.render(state);
  viewer3d.render(state);

  const { code, lineCount } = generateOpenMCScript(state);
  latestPythonCode = code;
  codeHighlight.innerHTML = highlightPython(code);
  metaCode.textContent = `${lineCount} lines`;
  const drawerLinesBadge = document.getElementById('drawerLinesBadge');
  if (drawerLinesBadge) drawerLinesBadge.textContent = `${lineCount} lines`;

  updateLegendAndValidation(state);

  const elapsed = Math.max(1, Math.round(performance.now() - t0));
  renderTimingBadge.textContent = `${elapsed} ms`;
}

store.subscribe((state, meta) => {
  clearTimeout(autorunTimer);
  autorunTimer = setTimeout(() => runAutorunPipeline(state, meta), 25);
});

// --- Sidebar Tabs + Arrow-Key Navigation + Scroll Persistence ---
const tabButtons = [...document.querySelectorAll('.tab-btn')];
tabButtons.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    const prevTab = store.getState().ui?.activeTab || 'geometry';
    scrollByTab[prevTab] = sidebarContent.scrollTop;
    store.updateUI({ activeTab: btn.dataset.tab });
  });
  btn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = tabButtons[(idx + 1) % tabButtons.length];
      next.focus();
      next.click();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = tabButtons[(idx - 1 + tabButtons.length) % tabButtons.length];
      prev.focus();
      prev.click();
    }
  });
});

function hasUnsavedWork() {
  const s = store.getState();
  return s.shapes.length > 0 || s.materials.length > 0 || s.lattice?.enabled;
}

document.getElementById('presetSelect').addEventListener('change', e => {
  const key = e.target.value;
  if (!key || !PRESETS[key]) return;
  if (hasUnsavedWork() && !window.confirm(`Replace current model with "${PRESETS[key].label}"? (You can still Undo with Ctrl+Z.)`)) {
    e.target.value = '';
    return;
  }
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.loadProject(PRESETS[key].build(), 'preset');
  showToast(`Loaded preset: ${PRESETS[key].label}`, { undo: true });
  e.target.value = '';
});

document.getElementById('btnBlank').addEventListener('click', () => {
  if (hasUnsavedWork() && !window.confirm('Clear workspace to a Blank Canvas? (You can still Undo with Ctrl+Z.)')) return;
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.resetBlank();
  showToast('Reset to Blank Canvas', { undo: true });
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

// Allow Ctrl+Z/Ctrl+Y on checkboxes & sliders; only skip on text-entry controls (fixes F7)
window.addEventListener('keydown', e => {
  const el = document.activeElement;
  const isTextEntry = el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && ['text', 'number', 'search', 'email', 'url'].includes(el.type)));
  if (isTextEntry) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    store.undo();
  } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
    e.preventDefault();
    store.redo();
  } else if ((e.ctrlKey || e.metaKey) && e.key === '`') {
    e.preventDefault();
    toggleCodeDrawer();
  }
});

// Collapsible Live model.py Drawer
const workbenchEl = document.querySelector('.workbench');
const btnToggleCodeDrawer = document.getElementById('btnToggleCodeDrawer');
const btnCloseCodeDrawer = document.getElementById('btnCloseCodeDrawer');

function setCodeDrawer(open) {
  if (!workbenchEl) return;
  workbenchEl.setAttribute('data-drawer', open ? 'open' : 'closed');
  if (btnToggleCodeDrawer) btnToggleCodeDrawer.setAttribute('aria-expanded', String(open));
  setTimeout(() => viewer2d.render(store.getState()), 50);
}

function toggleCodeDrawer() {
  const isOpen = workbenchEl?.getAttribute('data-drawer') === 'open';
  setCodeDrawer(!isOpen);
}

if (btnToggleCodeDrawer) {
  btnToggleCodeDrawer.addEventListener('click', () => setCodeDrawer(true));
}
if (btnCloseCodeDrawer) {
  btnCloseCodeDrawer.addEventListener('click', () => {
    const curLayout = workbenchEl?.getAttribute('data-layout');
    if (curLayout === 'split' || curLayout === 'code') {
      document.getElementById('layoutVisual')?.click();
    }
    setCodeDrawer(false);
  });
}

// Layout Switcher
document.querySelectorAll('.seg-btn[data-layout]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn[data-layout]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    workbenchEl.setAttribute('data-layout', btn.dataset.layout);
    if (btn.dataset.layout === 'visual') setCodeDrawer(false);
    setTimeout(() => viewer2d.render(store.getState()), 50);
  });
});

// 2D Controls
document.querySelectorAll('#planeSelector .mini-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    viewer2d.userZoomed = false;
    store.updateView({ plane2d: btn.dataset.plane, slicePos: 0 });
  });
});

sliceSlider.addEventListener('input', () => {
  sliceNumber.value = sliceSlider.value;
  store.updateView({ slicePos: parseFloat(sliceSlider.value) || 0 });
});
sliceNumber.addEventListener('input', () => {
  sliceSlider.value = sliceNumber.value;
  store.updateView({ slicePos: parseFloat(sliceNumber.value) || 0 });
});

chkShowSource2d.addEventListener('change', e => store.updateView({ showSource2d: e.target.checked }));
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

chkClip3d.addEventListener('change', () => store.updateView({ clipEnabled: chkClip3d.checked }));
clipAxis3d.addEventListener('change', () => store.updateView({ clipAxis: clipAxis3d.value }));
clipSlider3d.addEventListener('input', () => store.updateView({ clipPos: parseFloat(clipSlider3d.value) || 0 }));

// Code & JSON Actions (with export safety check for F10)
chkIncludePlots.addEventListener('change', e => store.updateSettings({ includePlots: e.target.checked }));

function confirmExportIfErrors(actionLabel) {
  const errs = validateModel(store.getState(), currentOverlapCount).filter(i => i.level === 'err');
  if (errs.length === 0) return true;
  return window.confirm(
    `Your model currently has ${errs.length} validation error(s):\n• ${errs.map(e => e.text).join('\n• ')}\n\n${actionLabel} anyway?`
  );
}

function copyCode() {
  if (fileMenu) fileMenu.open = false;
  if (!confirmExportIfErrors('Copy model.py')) return;
  navigator.clipboard.writeText(latestPythonCode).then(
    () => showToast('Copied model.py to clipboard'),
    () => showToast('Clipboard permission denied')
  );
}
document.getElementById('btnCopyCode').addEventListener('click', copyCode);
document.getElementById('btnCopyCodeMini').addEventListener('click', copyCode);

document.getElementById('btnDownloadCode').addEventListener('click', () => {
  if (!confirmExportIfErrors('Download model.py')) return;
  const blob = new Blob([latestPythonCode], { type: 'text/x-python' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'model.py';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Downloaded model.py');
});

document.getElementById('btnExportJson').addEventListener('click', () => {
  if (fileMenu) fileMenu.open = false;
  const blob = new Blob([JSON.stringify(store.getState(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'openmodcomp_project.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Saved JSON project');
});

const jsonFileInput = document.getElementById('jsonFileInput');
document.getElementById('btnImportJson').addEventListener('click', () => {
  if (fileMenu) fileMenu.open = false;
  jsonFileInput.click();
});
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
      showToast(`Import failed: ${err.message}`, { duration: 6000 });
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Close File dropdown on outside click
document.addEventListener('click', e => {
  if (fileMenu?.open && !fileMenu.contains(e.target)) fileMenu.open = false;
});

// Theme Toggle
document.getElementById('btnTheme').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  viewer3d.setTheme(next === 'light');
  viewer2d.render(store.getState());
});

window.addEventListener('resize', () => viewer2d.render(store.getState()));

// Boot!
renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast });
runAutorunPipeline(store.getState(), { reason: 'init' });
viewer3d.init();
