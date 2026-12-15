// Reactive application state store with Undo/Redo, PubSub notifications, and JSON persistence.
import { createBlankProject } from './presets.js';

const STORAGE_KEY = 'openmc_studio_openmodcomp_v1';

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-3)}`;
}

export function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function hexToRgbTuple(hex) {
  const clean = String(hex || '#38bdf8').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [56, 189, 248];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function sanitizePyVar(name, fallback = 'item') {
  let s = String(name || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!s || /^[0-9]/.test(s)) s = `${fallback}_${s || '1'}`;
  return s;
}

class StateStore {
  constructor() {
    this.listeners = new Set();
    this.undoStack = [];
    this.redoStack = [];
    this.savedSession = this.#peekSavedSession();
    this.state = this.#loadInitial();
  }

  #peekSavedSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && ((parsed.shapes?.length > 0) || parsed.lattice?.enabled)) {
        return parsed;
      }
    } catch (_) {
      // Ignore malformed storage
    }
    return null;
  }

  hasSavedSession() {
    return !!this.savedSession;
  }

  restoreSavedSession() {
    if (!this.savedSession) return false;
    const restored = clone(this.savedSession);
    this.savedSession = null;
    this.loadProject(restored, 'restore');
    return true;
  }

  #loadInitial() {
    // Boot into a clean blank canvas while preserving savedSession for one-click recovery.
    return createBlankProject();
  }

  getState() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  #notify(meta = {}) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {
      // Ignore storage quota errors
    }
    for (const fn of this.listeners) {
      fn(this.state, meta);
    }
  }

  setState(updater, { recordHistory = true, reason = 'edit' } = {}) {
    if (recordHistory) {
      this.undoStack.push(clone(this.state));
      if (this.undoStack.length > 50) this.undoStack.shift();
      this.redoStack = [];
    }
    const next = typeof updater === 'function' ? updater(clone(this.state)) : clone(updater);
    this.state = next;
    this.#notify({ reason });
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  undo() {
    if (!this.canUndo()) return false;
    this.redoStack.push(clone(this.state));
    this.state = this.undoStack.pop();
    this.#notify({ reason: 'undo' });
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.undoStack.push(clone(this.state));
    this.state = this.redoStack.pop();
    this.#notify({ reason: 'redo' });
    return true;
  }

  loadProject(projectObj, reason = 'load') {
    this.setState(() => clone(projectObj), { recordHistory: true, reason });
  }

  resetBlank() {
    this.setState(() => createBlankProject(), { recordHistory: true, reason: 'blank' });
  }

  // --- Material CRUD ---
  addMaterial(mat) {
    const id = mat.id || uid('mat');
    this.setState(s => {
      s.materials.push({ ...clone(mat), id });
      return s;
    }, { reason: 'add_material' });
    return id;
  }

  updateMaterial(id, patch) {
    this.setState(s => {
      const idx = s.materials.findIndex(m => m.id === id);
      if (idx !== -1) s.materials[idx] = { ...s.materials[idx], ...patch };
      return s;
    }, { reason: 'update_material' });
  }

  deleteMaterial(id) {
    this.setState(s => {
      s.materials = s.materials.filter(m => m.id !== id);
      for (const sh of s.shapes) {
        if (sh.materialId === id) sh.materialId = null;
      }
      return s;
    }, { reason: 'delete_material' });
  }

  // --- Shape CRUD ---
  addShape(shape) {
    const id = shape.id || uid('shp');
    this.setState(s => {
      s.shapes.push({ ...clone(shape), id });
      s.ui.selectedShapeId = id;
      return s;
    }, { reason: 'add_shape' });
    return id;
  }

  updateShape(id, patch, reason = 'update_shape') {
    this.setState(s => {
      const idx = s.shapes.findIndex(sh => sh.id === id);
      if (idx !== -1) {
        const nextSurfBC = patch.surfaceBoundaries === null
          ? {}
          : patch.surfaceBoundaries
            ? { ...(s.shapes[idx].surfaceBoundaries || {}), ...patch.surfaceBoundaries }
            : s.shapes[idx].surfaceBoundaries;
        s.shapes[idx] = {
          ...s.shapes[idx],
          ...patch,
          params: patch.params ? { ...s.shapes[idx].params, ...patch.params } : s.shapes[idx].params,
          surfaceBoundaries: nextSurfBC
        };
      }
      return s;
    }, { reason });
  }

  deleteShape(id) {
    this.setState(s => {
      s.shapes = s.shapes.filter(sh => sh.id !== id);
      if (s.view?.hiddenShapeIds) s.view.hiddenShapeIds = s.view.hiddenShapeIds.filter(x => x !== id);
      if (s.view?.highlightedShapeIds) s.view.highlightedShapeIds = s.view.highlightedShapeIds.filter(x => x !== id);
      if (s.ui.selectedShapeId === id) s.ui.selectedShapeId = s.shapes[0]?.id || null;
      return s;
    }, { reason: 'delete_shape' });
  }

  moveShape(id, dir) {
    this.setState(s => {
      const idx = s.shapes.findIndex(sh => sh.id === id);
      const nextIdx = idx + dir;
      if (idx >= 0 && nextIdx >= 0 && nextIdx < s.shapes.length) {
        const [item] = s.shapes.splice(idx, 1);
        s.shapes.splice(nextIdx, 0, item);
      }
      return s;
    }, { reason: 'reorder_shape' });
  }

  // --- Lattice, Settings, Source, Tallies, View ---
  updateLattice(patch) {
    this.setState(s => {
      s.lattice = { ...s.lattice, ...patch };
      return s;
    }, { reason: 'update_lattice' });
  }

  updateSettings(patch) {
    this.setState(s => {
      s.settings = { ...s.settings, ...patch };
      return s;
    }, { reason: 'update_settings' });
  }

  updateSource(patch) {
    this.setState(s => {
      s.source = { ...s.source, ...patch };
      return s;
    }, { reason: 'update_source' });
  }

  addTally(tally) {
    const id = uid('tal');
    this.setState(s => {
      s.tallies.push({ ...clone(tally), id });
      return s;
    }, { reason: 'add_tally' });
    return id;
  }

  updateTally(id, patch) {
    this.setState(s => {
      const idx = s.tallies.findIndex(t => t.id === id);
      if (idx !== -1) s.tallies[idx] = { ...s.tallies[idx], ...patch };
      return s;
    }, { reason: 'update_tally' });
  }

  deleteTally(id) {
    this.setState(s => {
      s.tallies = s.tallies.filter(t => t.id !== id);
      return s;
    }, { reason: 'delete_tally' });
  }

  updateView(patch) {
    this.setState(s => {
      s.view = { ...s.view, ...patch };
      return s;
    }, { recordHistory: false, reason: 'update_view' });
  }

  toggleShapeVisibility(id) {
    this.setState(s => {
      const cur = new Set(s.view?.hiddenShapeIds || []);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      s.view = { ...s.view, hiddenShapeIds: [...cur] };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  toggleShapeHighlight(id) {
    this.setState(s => {
      const cur = new Set(s.view?.highlightedShapeIds || []);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      // Automatically unhide if highlighting a hidden cell so the user can see it
      const hidden = new Set(s.view?.hiddenShapeIds || []);
      if (cur.has(id)) hidden.delete(id);
      s.view = { ...s.view, highlightedShapeIds: [...cur], hiddenShapeIds: [...hidden] };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  soloShape(id) {
    this.setState(s => {
      const allIds = (s.shapes || []).map(sh => sh.id);
      const others = allIds.filter(x => x !== id);
      const curHidden = new Set(s.view?.hiddenShapeIds || []);
      const alreadySolo = !curHidden.has(id) && others.every(x => curHidden.has(x));
      s.view = { ...s.view, hiddenShapeIds: alreadySolo ? [] : others };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  showAllShapes() {
    this.setState(s => {
      s.view = { ...s.view, hiddenShapeIds: [] };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  hideAllShapes() {
    this.setState(s => {
      s.view = { ...s.view, hiddenShapeIds: (s.shapes || []).map(sh => sh.id) };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  clearHighlights() {
    this.setState(s => {
      s.view = { ...s.view, highlightedShapeIds: [] };
      return s;
    }, { recordHistory: false, reason: 'update_visibility' });
  }

  updateUI(patch) {
    this.setState(s => {
      s.ui = { ...s.ui, ...patch };
      return s;
    }, { recordHistory: false, reason: 'update_ui' });
  }
}

export const store = new StateStore();
