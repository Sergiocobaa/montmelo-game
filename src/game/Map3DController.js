import * as THREE from 'three';

/**
 * Full-screen interactive 3D GTA VI-style tactical/satellite map controller.
 * Uses the live 1:1 3D Montmeló Three.js scene with:
 * - Smooth mouse-wheel zoom (55m street close-up to 920m full-town overview)
 * - Smooth left-drag panning & right-drag 360° orbit / pitch tilt (3D Isometric <-> 2D Top-Down)
 * - Live ground raycast reticle with street name, altitude ASL & distance from player
 * - Projected HTML 3D pins for POIs and pulsing live player marker
 * - Single-click instant teleport (when not dragging) or POI sidebar fly-to / teleport
 */
export class Map3DController {
  constructor(engine, terrain, vehicles, worldData, overlayEl, pinsLayerEl, onTeleport) {
    this.engine = engine;
    this.camera = engine.camera;
    this.canvas = engine.canvas;
    this.terrain = terrain;
    this.vehicles = vehicles;
    this.bounds = worldData.meta.bounds;
    this.overlayEl = overlayEl;
    this.pinsLayerEl = pinsLayerEl;
    this.onTeleport = onTeleport;

    this.active = false;
    this.isTopDown = false;
    this.pois = [];
    this.pinElements = [];
    this.playerPinEl = null;

    // Smooth camera state (target & current for silky spring damping)
    this.target = new THREE.Vector3(0, 0, 0);
    this.curTarget = new THREE.Vector3(0, 0, 0);
    this.distance = 320;
    this.curDistance = 320;
    this.yaw = 0; // 0 = North up (-Z)
    this.curYaw = 0;
    this.pitch = 0.94; // ~54° GTA VI isometric tilt (PI/2 = 90° top-down)
    this.curPitch = 0.94;

    this.minDist = 52;
    this.maxDist = 920;

    // Pointer interaction state
    this.dragging = null; // 'pan' | 'orbit' | null
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.hoverWorld = null;
    this.playerPos = new THREE.Vector3();
    this.playerDeg = 0;

    // Ground cursor ring in 3D space (visible only in map mode)
    this._create3DCursorRing();

    // HUD callbacks
    this.onCursorInfo = null;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._tmpVec = new THREE.Vector3();
    this._projVec = new THREE.Vector3();

    this._bindEvents();
  }

  _create3DCursorRing() {
    this.cursorGroup = new THREE.Group();
    this.cursorGroup.visible = false;

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.2, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff5a36,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthTest: false,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.renderOrder = 999;

    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthTest: false,
      })
    );
    innerDot.rotation.x = -Math.PI / 2;
    innerDot.renderOrder = 1000;

    this.cursorGroup.add(outerRing, innerDot);
    this.engine.scene.add(this.cursorGroup);
  }

  setPois(pois) {
    this.pois = pois;
    this.pinsLayerEl.innerHTML = '';
    this.pinElements = [];

    // Live pulsing player marker
    const pEl = document.createElement('div');
    pEl.className = 'map3d-player-pin';
    pEl.innerHTML = `<div class="map3d-player-pulse"></div><div class="map3d-player-arrow"></div><span class="map3d-player-tag">TÚ</span>`;
    this.pinsLayerEl.appendChild(pEl);
    this.playerPinEl = pEl;

    // Curated POI pins (first 16 iconic landmarks)
    for (const poi of pois.slice(0, 16)) {
      const el = document.createElement('button');
      el.className = 'map3d-poi-pin';
      el.type = 'button';
      el.innerHTML = `<span class="pin-dot"></span><span class="pin-label">${poi.name}</span>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onTeleport(poi.spawnX ?? poi.x, poi.spawnZ ?? poi.z, poi.name, poi.spawnYaw ?? null);
      });
      this.pinsLayerEl.appendChild(el);
      this.pinElements.push({
        el,
        poi,
        wx: poi.x,
        wy: this.terrain.getHeightAt(poi.x, poi.z) + 5.0,
        wz: poi.z,
      });
    }
  }

  open(playerX, playerZ, compassDeg) {
    this.active = true;
    this.playerPos.set(playerX, this.terrain.getHeightAt(playerX, playerZ), playerZ);
    this.playerDeg = compassDeg;

    this.target.set(playerX, this.playerPos.y, playerZ);
    // Start slightly closer & zoom out smoothly like GTA!
    this.curTarget.copy(this.target);
    this.curDistance = 120;
    this.distance = 310;
    this.yaw = 0;
    this.curYaw = 0;
    this.pitch = this.isTopDown ? 1.52 : 0.94;
    this.curPitch = this.pitch;

    this.engine.setMapVisualMode(true);
    this.cursorGroup.visible = true;
    this.overlayEl.classList.remove('hidden');
  }

  close() {
    this.active = false;
    this.touchGesture = null;
    this.dragging = null;
    this.cursorGroup.visible = false;
    this.engine.setMapVisualMode(false);
    this.overlayEl.classList.add('hidden');
  }

  toggleTopDown() {
    this.isTopDown = !this.isTopDown;
    this.pitch = this.isTopDown ? 1.53 : 0.94;
    if (this.isTopDown) this.yaw = 0;
    return this.isTopDown;
  }

  centerOnPlayer() {
    this.target.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.distance = Math.min(this.distance, 260);
  }

  flyTo(x, z, zoomDist = 175) {
    const y = this.terrain.getHeightAt(x, z);
    this.target.set(x, y, z);
    this.distance = Math.max(this.minDist, Math.min(this.maxDist, zoomDist));
  }

  zoomBy(factor) {
    this.distance = Math.max(this.minDist, Math.min(this.maxDist, this.distance * factor));
  }

  _clampTarget() {
    const pad = 120;
    this.target.x = Math.max(this.bounds.minX - pad, Math.min(this.bounds.maxX + pad, this.target.x));
    this.target.z = Math.max(this.bounds.minZ - pad, Math.min(this.bounds.maxZ + pad, this.target.z));
    this.target.y = this.terrain.getHeightAt(this.target.x, this.target.z);
  }

  _screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    this._groundPlane.constant = -this.curTarget.y;
    const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._tmpVec);
    if (!hit) return null;
    // Refine once with real terrain height at hit
    const ty = this.terrain.getHeightAt(hit.x, hit.z);
    this._groundPlane.constant = -ty;
    const hit2 = this._raycaster.ray.intersectPlane(this._groundPlane, this._tmpVec);
    return hit2 ? { x: hit2.x, y: this.terrain.getHeightAt(hit2.x, hit2.z), z: hit2.z } : null;
  }

  _bindEvents() {
    const hitTarget = this.overlayEl;
    this._bindTouchEvents();

    hitTarget.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        // Let the POI sidebar scroll naturally if hovering over it
        if (e.target.closest('.map3d-sidebar')) return;
        e.preventDefault();

        const zoomStep = Math.exp(e.deltaY * 0.00125);
        const before = this._screenToWorld(e.clientX, e.clientY);
        const newDist = Math.max(this.minDist, Math.min(this.maxDist, this.distance * zoomStep));
        const ratio = newDist / this.distance;
        this.distance = newDist;

        // Subtle zoom-toward-cursor pull (Google Earth / GTA VI feel!)
        if (before && ratio < 1) {
          const pull = (1 - ratio) * 0.42;
          this.target.x += (before.x - this.target.x) * pull;
          this.target.z += (before.z - this.target.z) * pull;
          this._clampTarget();
        }
      },
      { passive: false }
    );

    hitTarget.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault();
    });

    hitTarget.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (e.target.closest('.map3d-ui-interactive')) return;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragMoved = false;
      this.dragging = e.button === 2 || e.shiftKey ? 'orbit' : 'pan';
      hitTarget.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;

      if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
          this.dragMoved = true;
        }

        if (this.dragging === 'pan') {
          const panScale = this.curDistance * 0.00145;
          const cosY = Math.cos(this.curYaw);
          const sinY = Math.sin(this.curYaw);
          // Screen X -> right vector, Screen Y -> forward vector projected on ground
          this.target.x += (-dx * cosY - dy * sinY) * panScale;
          this.target.z += (dx * sinY - dy * cosY) * panScale;
          this._clampTarget();
        } else if (this.dragging === 'orbit') {
          this.yaw -= dx * 0.006;
          this.pitch = Math.max(0.42, Math.min(1.53, this.pitch + dy * 0.0055));
          this.isTopDown = this.pitch > 1.48;
        }
        return;
      }

      // Live cursor raycast on the 3D terrain
      if (e.target.closest('.map3d-ui-interactive')) {
        this.hoverWorld = null;
        return;
      }
      const w = this._screenToWorld(e.clientX, e.clientY);
      this.hoverWorld = w;
      if (w) {
        this.cursorGroup.position.set(w.x, w.y + 0.65, w.z);
        const s = Math.max(0.65, this.curDistance / 220);
        this.cursorGroup.scale.set(s, s, s);
        if (this.onCursorInfo) {
          const loc = this.vehicles.getLocationInfo(w.x, w.z);
          const alt = Math.round(this.terrain.getAltitudeASL(w.x, w.z));
          const dist = Math.round(Math.hypot(w.x - this.playerPos.x, w.z - this.playerPos.z));
          this.onCursorInfo({ street: loc.street, sub: loc.sub, alt, dist, x: w.x, z: w.z });
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.active || !this.dragging) return;
      const wasPan = this.dragging === 'pan';
      const moved = this.dragMoved;
      this.dragging = null;
      hitTarget.classList.remove('is-dragging');

      // Clean single-click on the 3D map -> instant teleport!
      if (wasPan && !moved && !e.target.closest('.map3d-ui-interactive')) {
        const w = this._screenToWorld(e.clientX, e.clientY);
        if (w) {
          const loc = this.vehicles.getLocationInfo(w.x, w.z);
          this.onTeleport(w.x, w.z, loc.street || 'punto seleccionado', null);
        }
      }
    });
  }

  _bindTouchEvents() {
    const surface = this.overlayEl;
    const snapshot = (touches) => {
      const a = touches[0];
      const b = touches[1] || a;
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        count: touches.length,
      };
    };
    surface.addEventListener('touchstart', (event) => {
      if (!this.active || event.target.closest('.map3d-ui-interactive, .map3d-poi-pin')) return;
      event.preventDefault();
      const next = snapshot(event.touches);
      this.touchGesture = {
        ...next,
        startX: next.x,
        startY: next.y,
        moved: event.touches.length > 1 || Boolean(this.touchGesture?.moved),
      };
    }, { passive: false });
    surface.addEventListener('touchmove', (event) => {
      const previous = this.touchGesture;
      if (!this.active || !previous) return;
      event.preventDefault();
      const next = snapshot(event.touches);
      if (next.count === previous.count) {
        const dx = next.x - previous.x;
        const dy = next.y - previous.y;
        const scale = this.curDistance * 0.00145;
        this.target.x += (-dx * Math.cos(this.curYaw) - dy * Math.sin(this.curYaw)) * scale;
        this.target.z += (dx * Math.sin(this.curYaw) - dy * Math.cos(this.curYaw)) * scale;
        this._clampTarget();
        if (next.count > 1 && previous.distance > 0 && next.distance > 0) {
          this.zoomBy(previous.distance / next.distance);
        }
      }
      const moved = previous.moved || next.count > 1 ||
        Math.hypot(next.x - previous.startX, next.y - previous.startY) > 8;
      this.touchGesture = { ...previous, ...next, moved };
    }, { passive: false });
    surface.addEventListener('touchend', (event) => {
      const previous = this.touchGesture;
      if (!previous) return;
      event.preventDefault();
      if (event.touches.length) {
        this.touchGesture = { ...previous, ...snapshot(event.touches), moved: true };
        return;
      }
      this.touchGesture = null;
      if (!this.active || previous.moved) return;
      const touch = event.changedTouches[0];
      const world = this._screenToWorld(touch.clientX, touch.clientY);
      if (world) {
        const loc = this.vehicles.getLocationInfo(world.x, world.z);
        this.onTeleport(world.x, world.z, loc.street || 'punto seleccionado', null);
      }
    }, { passive: false });
    surface.addEventListener('touchcancel', () => { this.touchGesture = null; });
    window.addEventListener('blur', () => { this.touchGesture = null; });
  }

  update(dt, playerX, playerZ, compassDeg) {
    if (!this.active) return;

    this.playerPos.set(playerX, this.terrain.getHeightAt(playerX, playerZ), playerZ);
    this.playerDeg = compassDeg;

    // Silky exponential damping
    const k = 1 - Math.exp(-10 * dt);
    this.curTarget.lerp(this.target, k);
    this.curDistance += (this.distance - this.curDistance) * k;
    this.curYaw += (this.yaw - this.curYaw) * k;
    this.curPitch += (this.pitch - this.curPitch) * k;

    const horiz = Math.cos(this.curPitch) * this.curDistance;
    const vert = Math.sin(this.curPitch) * this.curDistance;

    const camX = this.curTarget.x + Math.sin(this.curYaw) * horiz;
    const camZ = this.curTarget.z + Math.cos(this.curYaw) * horiz;
    const camY = this.curTarget.y + vert;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.curTarget);

    // Keep shadows & sky dome centered on the viewed map region
    this.engine.updateFocusCenter(this.curTarget.x, this.curTarget.z, this.curTarget.y);

    // Project 3D pins onto screen coordinates
    this._updateProjectedPins();
  }

  _projectToScreen(wx, wy, wz) {
    this._projVec.set(wx, wy, wz).project(this.camera);
    if (this._projVec.z > 1) return null;
    const sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;
    return [sx, sy];
  }

  _updateProjectedPins() {
    const W = window.innerWidth;
    const H = window.innerHeight;

    // 1. Live pulsing player marker
    if (this.playerPinEl) {
      const sp = this._projectToScreen(this.playerPos.x, this.playerPos.y + 3.0, this.playerPos.z);
      if (sp && sp[0] > -40 && sp[0] < W + 40 && sp[1] > -40 && sp[1] < H + 40) {
        this.playerPinEl.style.display = 'flex';
        this.playerPinEl.style.transform = `translate3d(${sp[0].toFixed(1)}px, ${sp[1].toFixed(1)}px, 0)`;
        const arrow = this.playerPinEl.querySelector('.map3d-player-arrow');
        if (arrow) {
          const rot = this.playerDeg - (this.curYaw * 180) / Math.PI;
          arrow.style.transform = `rotate(${rot.toFixed(1)}deg)`;
        }
      } else {
        this.playerPinEl.style.display = 'none';
      }
    }

    // 2. Non-overlapping floating POI pins
    const placed = [];
    for (const item of this.pinElements) {
      const sp = this._projectToScreen(item.wx, item.wy, item.wz);
      if (!sp || sp[0] < 285 || sp[0] > W - 40 || sp[1] < 78 || sp[1] > H - 64) {
        item.el.style.display = 'none';
        continue;
      }
      const [sx, sy] = sp;
      // Avoid clutter when zoomed far out
      const minSepX = this.curDistance > 480 ? 128 : 96;
      const minSepY = 28;
      const overlaps = placed.some((p) => Math.abs(p[0] - sx) < minSepX && Math.abs(p[1] - sy) < minSepY);
      if (overlaps) {
        item.el.style.display = 'none';
        continue;
      }
      placed.push([sx, sy]);
      item.el.style.display = 'flex';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
  }
}
