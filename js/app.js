// Application bootstrapper: wires reactive autorun updates to 2D Viewer, 3D WebGL Viewer,
// OpenMC Python code generator, validator, custom dialogs, session restore, and keyboard shortcuts.
import { store, clone } from './state.js';
import { PRESETS } from './presets.js';
import { MATERIAL_LIBRARY, SHAPE_MODULES } from './openmcCatalog.js';
import { Viewer2D } from './viewer2d.js';
import { Viewer3D } from './viewer3d.js';
import { generateOpenMCScript, highlightPython } from './codeGenerator.js';
import { validateModel } from './csgEngine.js';
import { renderSidebar, patchLiveCardReadouts, patchRunTab } from './ui.js';
import { LocalRunnerClient } from './runnerClient.js';
import { downloadColabNotebook } from './colabExporter.js';

const runner = new LocalRunnerClient();
const runRailDot = document.getElementById('runRailDot');

const sidebarContent = document.getElementById('sidebarContent');
const canvas2d = document.getElementById('canvas2d');
const hud2d = document.getElementById('hud2d');
const empty2dOverlay = document.getElementById('empty2dOverlay');
const btnRestoreSession = document.getElementById('btnRestoreSession');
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
const camMenu = document.getElementById('camMenu');

const sliceSlider = document.getElementById('sliceSlider');
const sliceNumber = document.getElementById('sliceNumber');
const chkShowSource2d = document.getElementById('chkShowSource2d');
const chkClip3d = document.getElementById('chkClip3d');
const clipControls3d = document.getElementById('clipControls3d');
const clipAxis3d = document.getElementById('clipAxis3d');
const clipSlider3d = document.getElementById('clipSlider3d');
const chkIncludePlots = document.getElementById('chkIncludePlots');

const workbenchEl = document.querySelector('.workbench');
const btnToggleCodeDrawer = document.getElementById('btnToggleCodeDrawer');

// Custom Native <dialog> Confirmation Modal (F9)
const confirmDialog = document.getElementById('confirmDialog');
const confirmDialogTitle = document.getElementById('confirmDialogTitle');
const confirmDialogMessage = document.getElementById('confirmDialogMessage');
const confirmDialogIssues = document.getElementById('confirmDialogIssues');
const btnDialogCancel = document.getElementById('btnDialogCancel');
const btnDialogConfirm = document.getElementById('btnDialogConfirm');

const VAL_SVG = {
  ok: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  err: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
};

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

function focusShapeInInspector(shapeId) {
  store.updateUI({ activeTab: 'geometry', selectedShapeId: shapeId });
  setTimeout(() => {
    const card = sidebarContent.querySelector(`[data-shape-card="${shapeId}"]`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 50);
}

function focusValidationIssue(issue) {
  if (issue.shapeId) {
    focusShapeInInspector(issue.shapeId);
  } else if (issue.tab) {
    store.updateUI({ activeTab: issue.tab });
  } else {
    store.updateUI({ activeTab: 'geometry' });
  }
}

function showConfirmDialog({ title, message, confirmLabel = 'Continue', issues = [] }) {
  return new Promise(resolve => {
    if (!confirmDialog || typeof confirmDialog.showModal !== 'function') {
      resolve(window.confirm(`${title}\n\n${message}`));
      return;
    }
    confirmDialogTitle.textContent = title;
    confirmDialogMessage.textContent = message;
    confirmDialogIssues.innerHTML = '';

    if (issues.length > 0) {
      confirmDialogIssues.hidden = false;
      for (const issue of issues) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dialog-issue-btn';
        b.textContent = `${issue.text} (Jump to fix)`;
        b.addEventListener('click', () => {
          confirmDialog.close('cancel');
          focusValidationIssue(issue);
        });
        confirmDialogIssues.appendChild(b);
      }
    } else {
      confirmDialogIssues.hidden = true;
    }

    btnDialogConfirm.textContent = confirmLabel;

    const cleanup = result => {
      btnDialogConfirm.removeEventListener('click', onConfirm);
      btnDialogCancel.removeEventListener('click', onCancel);
      confirmDialog.removeEventListener('close', onClose);
      resolve(result);
    };
    const onConfirm = () => { confirmDialog.close('confirm'); };
    const onCancel = () => { confirmDialog.close('cancel'); };
    const onClose = () => { cleanup(confirmDialog.returnValue === 'confirm'); };

    btnDialogConfirm.addEventListener('click', onConfirm);
    btnDialogCancel.addEventListener('click', onCancel);
    confirmDialog.addEventListener('close', onClose);
    confirmDialog.showModal();
  });
}

let currentOverlapCount = 0;
let currentOverlapPair = null;

const viewer2d = new Viewer2D(
  canvas2d,
  hud2d,
  (count, pair) => {
    currentOverlapCount = count;
    currentOverlapPair = pair || null;
  },
  shapeId => focusShapeInInspector(shapeId)
);

const viewer3d = new Viewer3D(container3d, hud3d, webglFallback, shapeId => {
  focusShapeInInspector(shapeId);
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
  if (btnRestoreSession) {
    btnRestoreSession.hidden = hasContent || !store.hasSavedSession();
  }

  const axis = state.view?.plane2d || 'xy';
  const slicePos = Number(state.view?.slicePos) || 0;
  const perpAxis = axis === 'xy' ? 'z' : axis === 'xz' ? 'y' : 'x';
  document.getElementById('sliceAxisLabel').textContent = perpAxis;
  meta2d.textContent = `${axis.toUpperCase()} @ ${perpAxis} = ${slicePos.toFixed(2)} cm`;

  if (document.activeElement !== sliceSlider) sliceSlider.value = slicePos;
  if (document.activeElement !== sliceNumber) sliceNumber.value = slicePos;
  chkShowSource2d.checked = state.view?.showSource2d !== false;

  const clipOn = !!state.view?.clipEnabled;
  chkClip3d.checked = clipOn;
  if (clipControls3d) clipControls3d.hidden = !clipOn;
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

  const activeTab = state.ui?.activeTab || 'geometry';
  sidebarContent.setAttribute('aria-labelledby', `tab-${activeTab}`);
  document.querySelectorAll('.tab-btn').forEach(b => {
    const active = b.dataset.tab === activeTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
}

function updateLegendAndValidation(state) {
  const issues = validateModel(state, currentOverlapCount, currentOverlapPair);
  validatorBar.innerHTML = '';
  for (const i of issues) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `val-item val-${i.level}`;
    btn.innerHTML = `${VAL_SVG[i.level] || ''}<span></span>`;
    btn.querySelector('span').textContent = i.text;
    btn.addEventListener('click', () => focusValidationIssue(i));
    validatorBar.appendChild(btn);
  }

  legendStrip.innerHTML = (state.materials || []).map(m => `
    <span class="legend-item">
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
    renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast, runner });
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

document.getElementById('presetSelect').addEventListener('change', async e => {
  const key = e.target.value;
  e.target.value = '';
  if (!key || !PRESETS[key]) return;
  if (hasUnsavedWork()) {
    const ok = await showConfirmDialog({
      title: `Load "${PRESETS[key].label}"?`,
      message: 'This replaces your current model. You can still revert immediately with Ctrl+Z.',
      confirmLabel: 'Load Preset'
    });
    if (!ok) return;
  }
  viewer2d.userZoomed = false;
  viewer3d.hasAutoFitted = false;
  store.loadProject(PRESETS[key].build(), 'preset');
  showToast(`Loaded preset: ${PRESETS[key].label}`, { undo: true });
});

document.getElementById('btnBlank').addEventListener('click', async () => {
  if (hasUnsavedWork()) {
    const ok = await showConfirmDialog({
      title: 'Reset to Blank Canvas?',
      message: 'This clears all shapes, materials, lattices, and tallies. You can still Undo with Ctrl+Z.',
      confirmLabel: 'Reset Workspace'
    });
    if (!ok) return;
  }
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

if (btnRestoreSession) {
  btnRestoreSession.addEventListener('click', () => {
    viewer2d.userZoomed = false;
    viewer3d.hasAutoFitted = false;
    if (store.restoreSavedSession()) {
      showToast('Restored previous session');
    }
  });
}

document.getElementById('btnUndo').addEventListener('click', () => store.undo());
document.getElementById('btnRedo').addEventListener('click', () => store.redo());

// Docked Collapsible model.py Drawer
function setCodeDrawer(open) {
  if (!workbenchEl) return;
  workbenchEl.setAttribute('data-drawer', open ? 'open' : 'closed');
  if (btnToggleCodeDrawer) btnToggleCodeDrawer.setAttribute('aria-expanded', String(open));
  setTimeout(() => viewer2d.render(store.getState()), 50);
}

function toggleCodeDrawer() {
  if (workbenchEl?.getAttribute('data-layout') === 'code') {
    document.getElementById('layoutVisual')?.click();
    return;
  }
  const isOpen = workbenchEl?.getAttribute('data-drawer') === 'open';
  setCodeDrawer(!isOpen);
}

if (btnToggleCodeDrawer) {
  btnToggleCodeDrawer.addEventListener('click', toggleCodeDrawer);
}

// Global Keyboard Shortcuts (F11)
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (fileMenu?.open) { fileMenu.open = false; return; }
    if (camMenu?.open) { camMenu.open = false; return; }
    if (workbenchEl?.getAttribute('data-drawer') === 'open') {
      setCodeDrawer(false);
      return;
    }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    downloadCode();
    return;
  }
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

// Layout Switcher (4 Mutually Exclusive Modes)
document.querySelectorAll('.seg-btn[data-layout]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn[data-layout]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    workbenchEl.setAttribute('data-layout', btn.dataset.layout);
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
document.querySelectorAll('#nav3dSelector .mini-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('#nav3dSelector .mini-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    viewer3d.setNavMode(btn.dataset.nav);
  })
);
document.querySelectorAll('[data-pan3d]').forEach(btn =>
  btn.addEventListener('click', () => {
    const act = btn.dataset.pan3d;
    if (act === 'up') viewer3d.panScreen(0, 1.1);
    else if (act === 'down') viewer3d.panScreen(0, -1.1);
    else if (act === 'left') viewer3d.panScreen(-1.1, 0);
    else if (act === 'right') viewer3d.panScreen(1.1, 0);
    else if (act === 'zin') viewer3d.zoomBy(0.8);
    else if (act === 'zout') viewer3d.zoomBy(1.25);
    else if (act === 'fit') viewer3d.setCameraPreset('fit');
  })
);
document.querySelectorAll('#mode3dSelector .mini-btn').forEach(btn =>
  btn.addEventListener('click', () => store.updateView({ mode3d: btn.dataset.mode }))
);
document.querySelectorAll('#cam3dPresets [data-cam]').forEach(btn =>
  btn.addEventListener('click', () => {
    viewer3d.setCameraPreset(btn.dataset.cam);
    if (camMenu) camMenu.open = false;
  })
);

chkClip3d.addEventListener('change', () => store.updateView({ clipEnabled: chkClip3d.checked }));
clipAxis3d.addEventListener('change', () => store.updateView({ clipAxis: clipAxis3d.value }));
clipSlider3d.addEventListener('input', () => store.updateView({ clipPos: parseFloat(clipSlider3d.value) || 0 }));

// Code & JSON Actions (with styled dialog validation guard)
chkIncludePlots.addEventListener('change', e => store.updateSettings({ includePlots: e.target.checked }));

async function confirmExportIfErrors(actionLabel) {
  const errs = validateModel(store.getState(), currentOverlapCount, currentOverlapPair).filter(i => i.level === 'err');
  if (errs.length === 0) return true;
  return showConfirmDialog({
    title: `${errs.length} validation error(s) found`,
    message: 'Click an error below to jump straight to the problem, or export anyway.',
    confirmLabel: `${actionLabel} Anyway`,
    issues: errs
  });
}

async function copyCode() {
  if (fileMenu) fileMenu.open = false;
  if (!(await confirmExportIfErrors('Copy model.py'))) return;
  navigator.clipboard.writeText(latestPythonCode).then(
    () => showToast('Copied model.py to clipboard'),
    () => showToast('Clipboard permission denied')
  );
}
document.getElementById('btnCopyCode').addEventListener('click', copyCode);
document.getElementById('btnCopyCodeMini').addEventListener('click', copyCode);

const btnExportColab = document.getElementById('btnExportColab');
if (btnExportColab) {
  btnExportColab.addEventListener('click', async () => {
    if (fileMenu) fileMenu.open = false;
    if (!(await confirmExportIfErrors('Export Colab'))) return;
    const fname = downloadColabNotebook(store.getState());
    showToast(`Downloaded ${fname}`);
  });
}

async function downloadCode() {
  if (!(await confirmExportIfErrors('Download'))) return;
  const blob = new Blob([latestPythonCode], { type: 'text/x-python' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'model.py';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Downloaded model.py');
}
document.getElementById('btnDownloadCode').addEventListener('click', downloadCode);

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

// Close Dropdown Menus on Outside Click
document.addEventListener('click', e => {
  if (fileMenu?.open && !fileMenu.contains(e.target)) fileMenu.open = false;
  if (camMenu?.open && !camMenu.contains(e.target)) camMenu.open = false;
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

runner.subscribe(() => {
  if (runRailDot) {
    runRailDot.className = `run-rail-dot ${runner.connected && runner.paired ? 'is-ok' : runner.connected ? 'is-warn' : ''}`;
    runRailDot.title = runner.connected && runner.paired
      ? `Local Runner Connected (${runner.env?.cpu_count || 1} threads)`
      : runner.connected ? 'Local Runner Reachable (Token needed)' : 'Local Runner Disconnected';
  }
  if (store.getState().ui?.activeTab === 'run') {
    patchRunTab(sidebarContent, runner);
  }
});

// Boot!
renderSidebar(sidebarContent, store, { viewer2d, viewer3d, showToast, runner });
runAutorunPipeline(store.getState(), { reason: 'init' });
viewer3d.init();
