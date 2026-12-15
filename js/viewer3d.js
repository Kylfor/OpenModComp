// Three.js WebGL real-time 3D geometry visualizer with OrbitControls, Material Hex Colors,
// interactive X/Y/Z cutaway clipping planes, Solid/X-Ray/Wireframe modes, and mesh picking.
import { computeSceneBounds } from './csgEngine.js';

export class Viewer3D {
  constructor(container, hudEl, fallbackEl, onSelectShape) {
    this.container = container;
    this.hudEl = hudEl;
    this.fallbackEl = fallbackEl;
    this.onSelectShape = onSelectShape;
    this.ready = false;
    this.THREE = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.modelGroup = null;
    this.clipPlane = null;
    this.raycaster = null;
    this.pointer = null;
    this.state = null;
    this.hasAutoFitted = false;
  }

  async init() {
    try {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
      this.THREE = THREE;

      const w = this.container.clientWidth || 400;
      const h = this.container.clientHeight || 400;

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.localClippingEnabled = true;
      this.container.prepend(this.renderer.domElement);

      const isLight = document.documentElement.getAttribute('data-theme') !== 'dark';
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(isLight ? '#f8fafc' : '#10141c');

      this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 5000);
      this.camera.up.set(0, 0, 1); // OpenMC Z-up convention!
      this.camera.position.set(18, -22, 16);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.screenSpacePanning = true; // Pan moves camera up/down/left/right relative to screen
      this.controls.panSpeed = 1.1;
      this.controls.rotateSpeed = 0.9;
      this.controls.zoomSpeed = 1.15;
      this.navMode = 'orbit';
      this.pointerDownPos = { x: 0, y: 0 };

      // Studio lighting
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.72));
      const d1 = new THREE.DirectionalLight(0xffffff, 0.9);
      d1.position.set(30, -25, 45);
      this.scene.add(d1);
      const d2 = new THREE.DirectionalLight(0x93c5fd, 0.45);
      d2.position.set(-30, 25, -20);
      this.scene.add(d2);

      this.axes = new THREE.AxesHelper(6);
      this.scene.add(this.axes);

      this.grid = new THREE.GridHelper(40, 20, isLight ? 0x94a3b8 : 0x334155, isLight ? 0xe2e8f0 : 0x1e293b);
      this.grid.rotation.x = Math.PI / 2; // XY ground plane in Z-up
      this.scene.add(this.grid);

      this.modelGroup = new THREE.Group();
      this.scene.add(this.modelGroup);

      this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();

      this.renderer.domElement.addEventListener('pointerdown', e => {
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
      });
      this.renderer.domElement.addEventListener('click', e => this.#handleClick(e));

      this.container.addEventListener('keydown', e => {
        if (!this.ready) return;
        const step = 1.0;
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') { e.preventDefault(); this.panScreen(0, step); }
        else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') { e.preventDefault(); this.panScreen(0, -step); }
        else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { e.preventDefault(); this.panScreen(-step, 0); }
        else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { e.preventDefault(); this.panScreen(step, 0); }
        else if (e.key === 'PageUp' || e.key.toLowerCase() === 'e') { e.preventDefault(); this.panWorldZ(step); }
        else if (e.key === 'PageDown' || e.key.toLowerCase() === 'q') { e.preventDefault(); this.panWorldZ(-step); }
        else if (e.key === '+' || e.key === '=') { e.preventDefault(); this.zoomBy(0.82); }
        else if (e.key === '-') { e.preventDefault(); this.zoomBy(1.22); }
        else if (e.key === '0' || e.key.toLowerCase() === 'r') { e.preventDefault(); this.setCameraPreset('fit'); }
      });

      const ro = new ResizeObserver(() => this.#resize());
      ro.observe(this.container);

      const animate = () => {
        requestAnimationFrame(animate);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
      };
      animate();
      this.ready = true;
      if (this.state) this.render(this.state);
    } catch (err) {
      console.error('Three.js failed to initialize:', err);
      if (this.fallbackEl) this.fallbackEl.hidden = false;
    }
  }

  #resize() {
    if (!this.ready) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  #handleClick(e) {
    if (!this.ready || !this.modelGroup) return;
    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.modelGroup.children, true);
    if (hits.length > 0) {
      const data = hits[0].object.userData;
      if (data?.label) {
        this.hudEl.textContent = `Selected: ${data.label} (${data.matName || 'Void'})`;
      }
      if (data?.shapeId && this.onSelectShape) {
        this.onSelectShape(data.shapeId);
      }
    }
  }

  setNavMode(mode) {
    if (!this.ready || !this.controls) return;
    this.navMode = mode === 'pan' ? 'pan' : 'orbit';
    if (this.navMode === 'pan') {
      this.controls.mouseButtons = {
        LEFT: this.THREE.MOUSE.PAN,
        MIDDLE: this.THREE.MOUSE.DOLLY,
        RIGHT: this.THREE.MOUSE.ROTATE
      };
      this.renderer.domElement.style.cursor = 'grab';
    } else {
      this.controls.mouseButtons = {
        LEFT: this.THREE.MOUSE.ROTATE,
        MIDDLE: this.THREE.MOUSE.DOLLY,
        RIGHT: this.THREE.MOUSE.PAN
      };
      this.renderer.domElement.style.cursor = 'default';
    }
  }

  panScreen(dx, dy) {
    if (!this.ready || !this.controls || !this.camera) return;
    const dist = this.camera.position.distanceTo(this.controls.target);
    const scale = Math.max(0.4, dist * 0.08);
    const right = new this.THREE.Vector3();
    const up = new this.THREE.Vector3();
    this.camera.matrixWorld.extractBasis(right, up, new this.THREE.Vector3());
    const delta = new this.THREE.Vector3()
      .addScaledVector(right, dx * scale)
      .addScaledVector(up, dy * scale);
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.update();
  }

  panWorldZ(dz) {
    if (!this.ready || !this.controls || !this.camera) return;
    const dist = this.camera.position.distanceTo(this.controls.target);
    const scale = Math.max(0.4, dist * 0.08);
    this.camera.position.z += dz * scale;
    this.controls.target.z += dz * scale;
    this.controls.update();
  }

  zoomBy(factor) {
    if (!this.ready || !this.controls || !this.camera) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const len = offset.length();
    const nextLen = Math.min(2000, Math.max(0.5, len * factor));
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  setTheme(isLight) {
    if (!this.ready) return;
    this.scene.background = new this.THREE.Color(isLight ? '#f8fafc' : '#10141c');
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
    }
    this.grid = new this.THREE.GridHelper(40, 20, isLight ? 0x94a3b8 : 0x334155, isLight ? 0xe2e8f0 : 0x1e293b);
    this.grid.rotation.x = Math.PI / 2;
    this.scene.add(this.grid);
  }

  setCameraPreset(preset) {
    if (!this.ready || !this.state) return;
    const b = computeSceneBounds(this.state);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const span = Math.max(4, b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ);
    const dist = span * 1.65;

    this.controls.target.set(cx, cy, cz);
    if (preset === 'top') this.camera.position.set(cx, cy - 0.01, cz + dist);
    else if (preset === 'front') this.camera.position.set(cx, cy - dist, cz);
    else if (preset === 'side') this.camera.position.set(cx + dist, cy, cz);
    else this.camera.position.set(cx + dist * 0.72, cy - dist * 0.85, cz + dist * 0.62);
    this.controls.update();
  }

  #createGeometryForShape(sh) {
    const THREE = this.THREE;
    const p = sh.params || {};

    if (sh.type === 'cylinder') {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn + 0.005, Number(p.rOut ?? p.r) || 1);
      const L = Math.max(0.01, Number(p.length) || 2);
      if (rIn > 0) {
        const shape2d = new THREE.Shape();
        shape2d.absarc(0, 0, rOut, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
        shape2d.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape2d, { depth: L, bevelEnabled: false, curveSegments: 44 });
        geo.translate(0, 0, -L / 2);
        const ax = p.axis || 'z';
        if (ax === 'x') geo.rotateY(Math.PI / 2);
        else if (ax === 'y') geo.rotateX(-Math.PI / 2);
        return geo;
      }
      const geo = new THREE.CylinderGeometry(rOut, rOut, L, 44);
      this.#orientAxis(geo, p.axis || 'z');
      return geo;
    }

    if (sh.type === 'cyl_shell') {
      const rIn = Math.max(0.005, Number(p.rIn) || 0.5);
      const rOut = Math.max(rIn + 0.005, Number(p.rOut) || 1.0);
      const L = Math.max(0.01, Number(p.length) || 2);
      const shape2d = new THREE.Shape();
      shape2d.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      shape2d.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape2d, { depth: L, bevelEnabled: false, curveSegments: 44 });
      geo.translate(0, 0, -L / 2); // Centered on Z
      const ax = p.axis || 'z';
      if (ax === 'x') geo.rotateY(Math.PI / 2);
      else if (ax === 'y') geo.rotateX(-Math.PI / 2);
      return geo;
    }

    if (sh.type === 'box') {
      return new THREE.BoxGeometry(
        Math.max(0.01, Number(p.wx) || 1),
        Math.max(0.01, Number(p.wy) || 1),
        Math.max(0.01, Number(p.wz) || 1)
      );
    }

    if (sh.type === 'sphere') {
      return new THREE.SphereGeometry(Math.max(0.01, Number(p.rOut ?? p.r) || 1), 36, 24);
    }

    if (sh.type === 'sphere_shell') {
      // Render outer sphere shell (clipped interactively via cutaway plane to see inside)
      return new THREE.SphereGeometry(Math.max(0.02, Number(p.rOut) || 1), 36, 24);
    }

    if (sh.type === 'hex_prism') {
      const s = Math.max(0.01, Number(p.edgeLength) || 1);
      const L = Math.max(0.01, Number(p.length) || 2);
      const geo = new THREE.CylinderGeometry(s, s, L, 6);
      geo.rotateX(Math.PI / 2); // Align to Z-up
      if ((p.orientation || 'y') === 'x') geo.rotateZ(Math.PI / 6);
      return geo;
    }

    if (sh.type === 'cone') {
      const rB = Math.max(0.001, Number(p.rBottom) || 0);
      const rT = Math.max(0.001, Number(p.rTop) || 0);
      const L = Math.max(0.01, Number(p.length) || 2);
      const geo = new THREE.CylinderGeometry(rT, rB, L, 44);
      geo.rotateX(Math.PI / 2);
      return geo;
    }

    if (sh.type === 'torus') {
      const a = Math.max(0.05, Number(p.a) || 6);
      const b = Math.max(0.02, Number(p.b) || 1.5);
      const c = Math.max(0.02, Number(p.c) || 1.5);
      const geo = new THREE.TorusGeometry(a, c, 24, 64);
      if (Math.abs(b - c) > 1e-4) geo.scale(1, 1, b / c);
      const ax = p.axis || 'z';
      if (ax === 'y') geo.rotateX(Math.PI / 2);
      else if (ax === 'x') geo.rotateY(Math.PI / 2);
      return geo;
    }

    if (sh.type === 'zplane' || sh.type === 'xplane' || sh.type === 'yplane') {
      const ext = Math.max(2, Number(p.extent) || 16);
      const t = p.mode === 'halfspace' ? 0.12 : Math.max(0.05, Number(p.thickness) || 2);
      if (sh.type === 'zplane') return new THREE.BoxGeometry(ext, ext, t);
      if (sh.type === 'xplane') return new THREE.BoxGeometry(t, ext, ext);
      return new THREE.BoxGeometry(ext, t, ext);
    }

    if (sh.type === 'plane') {
      const ext = Math.max(2, Number(p.extent) || 16);
      const geo = new THREE.BoxGeometry(ext, ext, 0.14);
      const nx = Number(p.a) || 0, ny = Number(p.b) || 0, nz = Number(p.c) || 0;
      const n = new THREE.Vector3(nx, ny, nz);
      if (n.lengthSq() > 1e-9) {
        const len = n.length();
        const unit = n.clone().divideScalar(len);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), unit);
        geo.applyQuaternion(q);
        const dist = (Number(p.d) || 0) / len;
        geo.translate(unit.x * dist, unit.y * dist, unit.z * dist);
      }
      return geo;
    }

    if (sh.type === 'inf_cylinder') {
      const rIn = Math.max(0, Number(p.rIn) || 0);
      const rOut = Math.max(rIn + 0.005, Number(p.rOut ?? p.r) || 1.5);
      if (rIn > 0) {
        const shape2d = new THREE.Shape();
        shape2d.absarc(0, 0, rOut, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
        shape2d.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape2d, { depth: 32, bevelEnabled: false, curveSegments: 44 });
        geo.translate(0, 0, -16);
        const ax = p.axis || 'z';
        if (ax === 'x') geo.rotateY(Math.PI / 2);
        else if (ax === 'y') geo.rotateX(-Math.PI / 2);
        return geo;
      }
      const geo = new THREE.CylinderGeometry(rOut, rOut, 32, 44);
      this.#orientAxis(geo, p.axis || 'z');
      return geo;
    }

    if (sh.type === 'inf_cone') {
      const r2 = Math.max(0.001, Number(p.r2) || 0.25);
      const h = 10;
      const rad = Math.sqrt(r2) * h;
      const geo = new THREE.CylinderGeometry(rad, 0.001, h, 44);
      geo.translate(0, h / 2, 0);
      if (p.sheet === 'lower') geo.rotateX(Math.PI);
      this.#orientAxis(geo, p.axis || 'z');
      return geo;
    }

    if (sh.type === 'quadric') {
      const a = Number(p.a) || 0, b = Number(p.b) || 0, c = Number(p.c) || 0;
      const k = Number(p.k) || 0;
      if (a > 0 && b > 0 && c > 0 && k < 0) {
        const rhs = -k;
        const geo = new THREE.SphereGeometry(1, 36, 24);
        geo.scale(Math.sqrt(rhs / a), Math.sqrt(rhs / b), Math.sqrt(rhs / c));
        return geo;
      }
      return new THREE.BoxGeometry(6, 6, 6);
    }

    return null;
  }

  #orientAxis(geo, axis) {
    // CylinderGeometry is Y-up by default; convert to Z-up / Y-up / X-up
    if (axis === 'z') geo.rotateX(Math.PI / 2);
    else if (axis === 'x') geo.rotateZ(-Math.PI / 2);
  }

  #buildMaterial(matObj, mode3d, clippingPlanes, { isHighlighted = false, isDimmed = false } = {}) {
    const THREE = this.THREE;
    const color = matObj?.hex || '#94a3b8';
    const baseOp = matObj?.opacity != null ? Number(matObj.opacity) : 0.6;
    let opacity = mode3d === 'xray' ? Math.min(0.32, baseOp) : baseOp;
    if (isHighlighted) opacity = 1.0;
    else if (isDimmed) opacity = Math.min(opacity, 0.12);
    const transparent = opacity < 0.99 || mode3d === 'xray' || isDimmed;

    return new THREE.MeshStandardMaterial({
      color,
      emissive: isHighlighted ? new THREE.Color('#facc15') : new THREE.Color(0x000000),
      emissiveIntensity: isHighlighted ? 0.42 : 0.0,
      opacity,
      transparent,
      wireframe: mode3d === 'wire',
      roughness: isHighlighted ? 0.3 : 0.45,
      metalness: 0.15,
      side: THREE.DoubleSide,
      depthWrite: !transparent,
      clippingPlanes
    });
  }

  render(state) {
    this.state = state;
    if (!this.ready) return;
    const THREE = this.THREE;

    // Clear previous meshes
    while (this.modelGroup.children.length > 0) {
      const obj = this.modelGroup.children[0];
      this.modelGroup.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    }

    // Update clipping plane
    const clipOn = !!state.view?.clipEnabled;
    const clipAxis = state.view?.clipAxis || 'z';
    const clipPos = Number(state.view?.clipPos) || 0;
    if (clipAxis === 'x') this.clipPlane.normal.set(-1, 0, 0);
    else if (clipAxis === 'y') this.clipPlane.normal.set(0, -1, 0);
    else this.clipPlane.normal.set(0, 0, -1);
    this.clipPlane.constant = clipPos;
    const clippingPlanes = clipOn ? [this.clipPlane] : [];

    const mode3d = state.view?.mode3d || 'solid';
    const matMap = new Map((state.materials || []).map(m => [m.id, m]));
    const shapes = state.shapes || [];
    const hiddenIds = new Set(state.view?.hiddenShapeIds || []);
    const highlightIds = new Set(state.view?.highlightedShapeIds || []);
    const hasHighlight = highlightIds.size > 0;

    const addShapeMesh = (sh, offsetX = 0, offsetY = 0, offsetZ = 0) => {
      if (hiddenIds.has(sh.id)) return;
      const geo = this.#createGeometryForShape(sh);
      if (!geo) return;
      const matObj = matMap.get(sh.materialId);
      const isHighlighted = highlightIds.has(sh.id);
      const isDimmed = hasHighlight && !isHighlighted;
      const threeMat = this.#buildMaterial(matObj, mode3d, clippingPlanes, { isHighlighted, isDimmed });
      const mesh = new THREE.Mesh(geo, threeMat);
      const p = sh.params || {};
      const px = (Number(p.x0) || 0) + offsetX;
      const py = (Number(p.y0) || 0) + offsetY;
      const pz = (Number(p.z0) || 0) + offsetZ;
      mesh.position.set(px, py, pz);
      mesh.renderOrder = isHighlighted ? 2 : 0;
      mesh.userData = { shapeId: sh.id, label: sh.name, matName: matObj?.name || 'Void' };
      this.modelGroup.add(mesh);

      if (isHighlighted) {
        const edgeWire = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: 0xfacc15, clippingPlanes })
        );
        edgeWire.position.set(px, py, pz);
        edgeWire.renderOrder = 3;
        this.modelGroup.add(edgeWire);
      }
    };

    // 1. Render root shapes
    for (const sh of shapes) {
      if (!sh.universe || sh.universe === 'root') {
        addShapeMesh(sh);
      }
    }

    // 2. Render lattice pins if enabled
    const lat = state.lattice;
    if (lat?.enabled) {
      const totW = (Number(lat.cols) || 1) * (Number(lat.pitchX) || 1);
      const totH = (Number(lat.rows) || 1) * (Number(lat.pitchY) || 1);

      for (let r = 0; r < lat.rows; r++) {
        for (let c = 0; c < lat.cols; c++) {
          const key = lat.grid?.[r]?.[c];
          const uDef = lat.universes?.find(u => u.key === key);
          if (!uDef?.universeId) continue;
          const rowFromBottom = (lat.rows - 1) - r;
          const cx = -totW / 2 + (c + 0.5) * lat.pitchX;
          const cy = -totH / 2 + (rowFromBottom + 0.5) * lat.pitchY;

          for (const sh of shapes) {
            if (sh.universe === uDef.universeId) {
              addShapeMesh(sh, cx, cy, 0);
            }
          }
        }
      }
    }

    // 3. Translucent source wireframe overlay
    if (state.source?.enabled && (shapes.length > 0 || lat?.enabled)) {
      const src = state.source;
      const [cx, cy, cz] = src.center || [0, 0, 0];
      let sGeo = null;
      if (src.spaceType === 'box') {
        const [hx, hy, hz] = src.halfWidths || [1, 1, 1];
        sGeo = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2);
      } else if (src.spaceType === 'cylinder') {
        sGeo = new THREE.CylinderGeometry(src.radius || 0.5, src.radius || 0.5, src.height || 5, 24);
        sGeo.rotateX(Math.PI / 2);
      }
      if (sGeo) {
        const wire = new THREE.LineSegments(
          new THREE.EdgesGeometry(sGeo),
          new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.75 })
        );
        wire.position.set(cx, cy, cz);
        this.modelGroup.add(wire);
        sGeo.dispose();
      }
    }

    if (!this.hasAutoFitted && (shapes.length > 0 || lat?.enabled)) {
      this.hasAutoFitted = true;
      this.setCameraPreset('iso');
    }
  }
}
