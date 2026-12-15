// High-DPI HTML5 Canvas 2D CSG cross-section visualizer with overlap hatching, zoom/pan, and PNG export.
import { evaluateSceneAtPoint, computeSceneBounds } from './csgEngine.js';

function hexToRgba(hex) {
  const clean = String(hex || '#64748b').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [100, 116, 139, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

export class Viewer2D {
  constructor(canvas, hudEl, onOverlapMeasured, onSelectShape) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hudEl = hudEl;
    this.onOverlapMeasured = onOverlapMeasured;
    this.onSelectShape = onSelectShape;
    this.state = null;
    this.lastOverlapCount = 0;
    this.lastOverlapPair = null;

    // View transform: world center (cx, cy) in slice plane and scale (pixels per cm)
    this.centerU = 0;
    this.centerV = 0;
    this.pxPerCm = 24;
    this.userZoomed = false;

    this.dragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, cu: 0, cv: 0 };

    this.#bindEvents();
  }

  #bindEvents() {
    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      this.userZoomed = true;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const [wu, wv] = this.screenToWorld(sx, sy);
      this.pxPerCm = Math.min(2000, Math.max(0.5, this.pxPerCm * factor));
      const [wu2, wv2] = this.screenToWorld(sx, sy);
      this.centerU += wu - wu2;
      this.centerV += wv - wv2;
      if (this.state) this.render(this.state);
    }, { passive: false });

    this.canvas.addEventListener('mousedown', e => {
      this.dragging = true;
      this.dragMoved = false;
      this.dragStart = { x: e.clientX, y: e.clientY, cu: this.centerU, cv: this.centerV };
    });

    window.addEventListener('mousemove', e => {
      if (this.dragging) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.hypot(dx, dy) > 4) {
          this.dragMoved = true;
          this.userZoomed = true;
        }
        this.centerU = this.dragStart.cu - dx / this.pxPerCm;
        this.centerV = this.dragStart.cv + dy / this.pxPerCm;
        if (this.state) this.render(this.state);
      }
    });

    window.addEventListener('mouseup', () => { this.dragging = false; });

    this.canvas.addEventListener('click', e => {
      if (!this.state || this.dragMoved || !this.onSelectShape) return;
      const rect = this.canvas.getBoundingClientRect();
      const [u, v] = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const [x, y, z] = this.#sliceTo3D(u, v);
      const hiddenIds = new Set(this.state.view?.hiddenShapeIds || []);
      const res = evaluateSceneAtPoint(this.state, x, y, z, { hiddenIds });
      const hitId = res.primary?.id || res.hits?.[0]?.id;
      if (hitId) this.onSelectShape(hitId);
    });

    this.canvas.addEventListener('keydown', e => {
      if (!this.state) return;
      const panStep = 28 / this.pxPerCm;
      if (e.key === 'ArrowLeft') { e.preventDefault(); this.userZoomed = true; this.centerU -= panStep; this.render(this.state); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); this.userZoomed = true; this.centerU += panStep; this.render(this.state); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.userZoomed = true; this.centerV += panStep; this.render(this.state); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.userZoomed = true; this.centerV -= panStep; this.render(this.state); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); this.userZoomed = true; this.pxPerCm = Math.min(2000, this.pxPerCm * 1.18); this.render(this.state); }
      else if (e.key === '-') { e.preventDefault(); this.userZoomed = true; this.pxPerCm = Math.max(0.5, this.pxPerCm / 1.18); this.render(this.state); }
      else if (e.key === '0') { e.preventDefault(); this.fit(); }
    });

    this.canvas.addEventListener('mousemove', e => {
      if (!this.state || this.dragging) return;
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const [u, v] = this.screenToWorld(sx, sy);
      const [x, y, z] = this.#sliceTo3D(u, v);
      const hiddenIds = new Set(this.state.view?.hiddenShapeIds || []);
      const res = evaluateSceneAtPoint(this.state, x, y, z, { hiddenIds });
      const mat = (this.state.materials || []).find(m => m.id === res.materialId);
      const cellStr = res.overlap
        ? `OVERLAP (${res.hits.map(h => h.name).join(' ∩ ')})`
        : res.primary
          ? `${res.primary.name}${res.latticeSlot ? ` ${res.latticeSlot}` : ''}`
          : 'Void / Outside';
      const matStr = mat ? `${mat.name} (${mat.hex}, ${mat.density} ${mat.densityUnit})` : 'Void';
      this.hudEl.textContent = `(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}) cm  |  ${cellStr}  |  ${matStr}`;
    });
  }

  #sliceTo3D(u, v) {
    const plane = this.state?.view?.plane2d || 'xy';
    const s = Number(this.state?.view?.slicePos) || 0;
    if (plane === 'xy') return [u, v, s];
    if (plane === 'xz') return [u, s, v];
    return [s, u, v]; // yz
  }

  screenToWorld(sx, sy) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const u = this.centerU + (sx - w / 2) / this.pxPerCm;
    const v = this.centerV - (sy - h / 2) / this.pxPerCm;
    return [u, v];
  }

  worldToScreen(u, v) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    return [
      w / 2 + (u - this.centerU) * this.pxPerCm,
      h / 2 - (v - this.centerV) * this.pxPerCm
    ];
  }

  fit(state = this.state) {
    if (!state) return;
    this.userZoomed = false;
    const b = computeSceneBounds(state);
    const plane = state.view?.plane2d || 'xy';
    let minU, maxU, minV, maxV;
    if (plane === 'xy') { minU = b.minX; maxU = b.maxX; minV = b.minY; maxV = b.maxY; }
    else if (plane === 'xz') { minU = b.minX; maxU = b.maxX; minV = b.minZ; maxV = b.maxZ; }
    else { minU = b.minY; maxU = b.maxY; minV = b.minZ; maxV = b.maxZ; }

    this.centerU = (minU + maxU) / 2;
    this.centerV = (minV + maxV) / 2;
    const spanU = Math.max(1, maxU - minU);
    const spanV = Math.max(1, maxV - minV);
    const cw = this.canvas.clientWidth || 400;
    const ch = this.canvas.clientHeight || 400;
    this.pxPerCm = Math.min((cw * 0.78) / spanU, (ch * 0.78) / spanV);
    this.render(state);
  }

  render(state) {
    this.state = state;
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (!cw || !ch) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.floor(cw * dpr) || this.canvas.height !== Math.floor(ch * dpr)) {
      this.canvas.width = Math.floor(cw * dpr);
      this.canvas.height = Math.floor(ch * dpr);
    }

    if (!this.userZoomed && (state.shapes.length > 0 || state.lattice?.enabled)) {
      // Auto-fit when not manually zoomed
      const b = computeSceneBounds(state);
      const plane = state.view?.plane2d || 'xy';
      let minU, maxU, minV, maxV;
      if (plane === 'xy') { minU = b.minX; maxU = b.maxX; minV = b.minY; maxV = b.maxY; }
      else if (plane === 'xz') { minU = b.minX; maxU = b.maxX; minV = b.minZ; maxV = b.maxZ; }
      else { minU = b.minY; maxU = b.maxY; minV = b.minZ; maxV = b.maxZ; }
      this.centerU = (minU + maxU) / 2;
      this.centerV = (minV + maxV) / 2;
      this.pxPerCm = Math.min((cw * 0.78) / Math.max(1, maxU - minU), (ch * 0.78) / Math.max(1, maxV - minV));
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.getAttribute('data-theme') !== 'dark';
    ctx.fillStyle = isLight ? '#ffffff' : '#10141c';
    ctx.fillRect(0, 0, cw, ch);

    const hasContent = (state.shapes?.length > 0) || state.lattice?.enabled;
    const hiddenIds = new Set(state.view?.hiddenShapeIds || []);
    const highlightIds = new Set(state.view?.highlightedShapeIds || []);
    const hasHighlight = highlightIds.size > 0;
    const hlBounds = new Map(); // shapeId -> { minPx, maxPx, minPy, maxPy, count, name }
    let overlapCount = 0;
    let firstOverlapPair = null;
    let sampleScaleUsed = 1;

    if (hasContent) {
      // Sample CSG on an adaptive offscreen pixel buffer (up to 340px wide for instant 60fps autorun)
      const scaleSample = Math.max(1, Math.ceil(Math.max(cw, ch) / 340));
      sampleScaleUsed = scaleSample;
      const sw = Math.max(1, Math.floor(cw / scaleSample));
      const sh = Math.max(1, Math.floor(ch / scaleSample));
      const img = ctx.createImageData(sw, sh);
      const data = img.data;
      const hlMask = hasHighlight ? new Uint8Array(sw * sh) : null;

      const matMap = new Map();
      for (const m of state.materials || []) {
        matMap.set(m.id, hexToRgba(m.hex));
      }

      for (let py = 0; py < sh; py++) {
        const sy = (py + 0.5) * scaleSample;
        const v = this.centerV - (sy - ch / 2) / this.pxPerCm;
        for (let px = 0; px < sw; px++) {
          const sx = (px + 0.5) * scaleSample;
          const u = this.centerU + (sx - cw / 2) / this.pxPerCm;
          const [x, y, z] = this.#sliceTo3D(u, v);
          const res = evaluateSceneAtPoint(state, x, y, z, { hiddenIds });
          const idx = (py * sw + px) * 4;

          if (res.overlap) {
            overlapCount++;
            if (!firstOverlapPair && res.hits?.length >= 2) {
              firstOverlapPair = { a: res.hits[0], b: res.hits[1] };
            }
            const stripe = ((px + py) % 6) < 3;
            data[idx] = stripe ? 236 : 120;
            data[idx + 1] = stripe ? 72 : 20;
            data[idx + 2] = stripe ? 153 : 90;
            data[idx + 3] = 240;
          } else if (res.primary) {
            const isHL = hasHighlight && highlightIds.has(res.primary.id);
            const rgba = res.materialId && matMap.has(res.materialId)
              ? matMap.get(res.materialId)
              : [148, 163, 184, 150]; // void cell tint
            data[idx] = rgba[0];
            data[idx + 1] = rgba[1];
            data[idx + 2] = rgba[2];
            data[idx + 3] = isHL ? 255 : (hasHighlight ? 82 : 235);
            if (isHL) {
              hlMask[py * sw + px] = 1;
              let b = hlBounds.get(res.primary.id);
              if (!b) {
                b = { minPx: px, maxPx: px, minPy: py, maxPy: py, count: 0, name: res.primary.name };
                hlBounds.set(res.primary.id, b);
              }
              if (px < b.minPx) b.minPx = px;
              if (px > b.maxPx) b.maxPx = px;
              if (py < b.minPy) b.minPy = py;
              if (py > b.maxPy) b.maxPy = py;
              b.count++;
            }
          } else {
            data[idx + 3] = 0;
          }
        }
      }

      // Crisp high-contrast outline around highlighted cell pixels
      if (hlMask) {
        for (let py = 0; py < sh; py++) {
          for (let px = 0; px < sw; px++) {
            if (!hlMask[py * sw + px]) continue;
            const edge =
              px === 0 || px === sw - 1 || py === 0 || py === sh - 1 ||
              !hlMask[py * sw + (px - 1)] || !hlMask[py * sw + (px + 1)] ||
              !hlMask[(py - 1) * sw + px] || !hlMask[(py + 1) * sw + px];
            if (edge) {
              const idx = (py * sw + px) * 4;
              data[idx] = 250;     // #FACC15 vivid amber-gold border
              data[idx + 1] = 204;
              data[idx + 2] = 21;
              data[idx + 3] = 255;
            }
          }
        }
      }

      const off = document.createElement('canvas');
      off.width = sw;
      off.height = sh;
      off.getContext('2d').putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true;
    }

    // Draw coordinate grid & axes
    this.#drawGridAndAxes(ctx, cw, ch, isLight);

    // Optional IndependentSource spatial overlay
    if (hasContent && state.view?.showSource2d && state.source?.enabled) {
      this.#drawSourceOverlay(ctx, state);
    }

    // Highlight callout labels & off-slice indicator
    if (hasHighlight) {
      this.#drawHighlightCallouts(ctx, cw, ch, state, highlightIds, hlBounds, sampleScaleUsed);
    }

    this.lastOverlapCount = overlapCount;
    this.lastOverlapPair = firstOverlapPair;
    if (this.onOverlapMeasured) this.onOverlapMeasured(overlapCount, firstOverlapPair);
  }

  #drawGridAndAxes(ctx, cw, ch, isLight) {
    const plane = this.state?.view?.plane2d || 'xy';
    const [uLbl, vLbl] = plane === 'xy' ? ['x (cm)', 'y (cm)'] : plane === 'xz' ? ['x (cm)', 'z (cm)'] : ['y (cm)', 'z (cm)'];

    // Choose clean step in cm
    const targetPx = 70;
    const rawStep = targetPx / this.pxPerCm;
    const mag = 10 ** Math.floor(Math.log10(rawStep));
    const norm = rawStep / mag;
    const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;

    const uMin = this.centerU - cw / (2 * this.pxPerCm);
    const uMax = this.centerU + cw / (2 * this.pxPerCm);
    const vMin = this.centerV - ch / (2 * this.pxPerCm);
    const vMax = this.centerV + ch / (2 * this.pxPerCm);

    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';

    for (let u = Math.floor(uMin / step) * step; u <= uMax; u += step) {
      const [sx] = this.worldToScreen(u, 0);
      const isZero = Math.abs(u) < step * 1e-4;
      ctx.strokeStyle = isZero
        ? (isLight ? 'rgba(24, 49, 79, 0.38)' : 'rgba(56, 189, 248, 0.45)')
        : (isLight ? 'rgba(24, 49, 79, 0.08)' : 'rgba(148, 163, 184, 0.12)');
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, ch); ctx.stroke();
      ctx.fillStyle = isLight ? '#4b5d73' : '#94a3b8';
      ctx.fillText(Number(u.toFixed(3)).toString(), sx + 3, 12);
    }

    for (let v = Math.floor(vMin / step) * step; v <= vMax; v += step) {
      const [, sy] = this.worldToScreen(0, v);
      const isZero = Math.abs(v) < step * 1e-4;
      ctx.strokeStyle = isZero
        ? (isLight ? 'rgba(24, 49, 79, 0.38)' : 'rgba(56, 189, 248, 0.45)')
        : (isLight ? 'rgba(24, 49, 79, 0.08)' : 'rgba(148, 163, 184, 0.12)');
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(cw, sy); ctx.stroke();
      ctx.fillStyle = isLight ? '#4b5d73' : '#94a3b8';
      ctx.fillText(Number(v.toFixed(3)).toString(), 4, sy - 3);
    }

    ctx.fillStyle = isLight ? '#18314f' : '#7dd3fc';
    ctx.font = '600 11px "IBM Plex Sans", sans-serif';
    ctx.fillText(uLbl, cw - 52, ch - 12);
    ctx.fillText(vLbl, 42, 24);
  }

  #drawSourceOverlay(ctx, state) {
    const src = state.source;
    const plane = state.view?.plane2d || 'xy';
    const slice = Number(state.view?.slicePos) || 0;
    const [cx, cy, cz] = src.center || [0, 0, 0];

    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);

    if (src.spaceType === 'point') {
      const [u, v] = plane === 'xy' ? [cx, cy] : plane === 'xz' ? [cx, cz] : [cy, cz];
      const [sx, sy] = this.worldToScreen(u, v);
      ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.stroke();
    } else if (src.spaceType === 'cylinder') {
      const r = Number(src.radius) || 0.5;
      const h = (Number(src.height) || 5) / 2;
      if (plane === 'xy' && Math.abs(slice - cz) <= h) {
        const [sx, sy] = this.worldToScreen(cx, cy);
        ctx.beginPath(); ctx.arc(sx, sy, r * this.pxPerCm, 0, Math.PI * 2); ctx.stroke();
      } else if (plane !== 'xy') {
        const u0 = plane === 'xz' ? cx : cy;
        const [x1, y1] = this.worldToScreen(u0 - r, cz + h);
        const [x2, y2] = this.worldToScreen(u0 + r, cz - h);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      }
    } else if (src.spaceType === 'box') {
      const [hx, hy, hz] = src.halfWidths || [1, 1, 1];
      let u0, v0, hu, hv, inSlice;
      if (plane === 'xy') { u0 = cx; v0 = cy; hu = hx; hv = hy; inSlice = Math.abs(slice - cz) <= hz; }
      else if (plane === 'xz') { u0 = cx; v0 = cz; hu = hx; hv = hz; inSlice = Math.abs(slice - cy) <= hy; }
      else { u0 = cy; v0 = cz; hu = hy; hv = hz; inSlice = Math.abs(slice - cx) <= hx; }
      if (inSlice) {
        const [x1, y1] = this.worldToScreen(u0 - hu, v0 + hv);
        const [x2, y2] = this.worldToScreen(u0 + hu, v0 - hv);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      }
    }
    ctx.restore();
  }

  #drawHighlightCallouts(ctx, cw, ch, state, highlightIds, hlBounds, scaleSample) {
    ctx.save();
    ctx.font = '700 11px "IBM Plex Sans", sans-serif';
    const offSlice = [];
    const plane = state.view?.plane2d || 'xy';
    const perpAxis = plane === 'xy' ? 'z' : plane === 'xz' ? 'y' : 'x';

    for (const id of highlightIds) {
      const sh = (state.shapes || []).find(s => s.id === id);
      if (!sh) continue;
      const b = hlBounds.get(id);
      if (b && b.count > 0) {
        const cx = ((b.minPx + b.maxPx) / 2 + 0.5) * scaleSample;
        const cy = ((b.minPy + b.maxPy) / 2 + 0.5) * scaleSample;
        const rx = Math.max(8, ((b.maxPx - b.minPx + 1) * scaleSample) / 2);
        const ry = Math.max(8, ((b.maxPy - b.minPy + 1) * scaleSample) / 2);

        // Dashed target box around highlighted footprint
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.75;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(cx - rx - 3, cy - ry - 3, (rx + 3) * 2, (ry + 3) * 2);
        ctx.setLineDash([]);

        // Crisp pill badge above box
        const label = sh.name;
        const tw = ctx.measureText(label).width;
        const bx = Math.min(Math.max(6, cx - tw / 2 - 6), cw - tw - 18);
        const by = Math.max(20, cy - ry - 24);
        ctx.fillStyle = '#0f1422';
        ctx.fillRect(bx, by, tw + 12, 18);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(bx, by, tw + 12, 18);
        ctx.fillStyle = '#facc15';
        ctx.fillText(label, bx + 6, by + 13);
      } else {
        const coord = Number(sh.params?.[`${perpAxis}0`]);
        const hint = Number.isFinite(coord) ? `${sh.name} (${perpAxis}₀=${coord})` : sh.name;
        offSlice.push(hint);
      }
    }

    if (offSlice.length > 0) {
      const msg = `Not in this slice: ${offSlice.join(', ')}`;
      ctx.font = '600 11px "IBM Plex Sans", sans-serif';
      const tw = ctx.measureText(msg).width;
      const bx = Math.max(8, cw - tw - 22);
      const by = 8;
      ctx.fillStyle = 'rgba(15, 20, 34, 0.9)';
      ctx.fillRect(bx, by, tw + 14, 20);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, tw + 14, 20);
      ctx.fillStyle = '#fde047';
      ctx.fillText(msg, bx + 7, by + 14);
    }
    ctx.restore();
  }

  exportPNG(filename = 'openmc_slice.png') {
    const a = document.createElement('a');
    a.href = this.canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  }
}
