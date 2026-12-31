import * as THREE from 'three';
import { DECK_Z_MAX, DECK_Z_MIN, deckEast, deckHeight, deckWest, onNorthLanding } from './landmarks/PlacaGranLayout.js';

/**
 * 1:1 human-scale character controller (1.72m tall, eye height 1.62m).
 * Supports both 3rd-person articulated character view and 1st-person exploration,
 * pointer-lock mouse look + drag fallback, sprint, true 1:1 stroll, jump, and smooth wall sliding.
 */
export class PlayerController {
  constructor(scene, camera, domElement, collisionSystem, terrainSystem = null, vehicles = null) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.collision = collisionSystem;
    this.terrain = terrainSystem;
    this.vehicles = vehicles;
    this.interiorProvider = null;

    // Physical state (meters)
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3();
    this.verticalVel = 0;
    this.grounded = true;
    this.radius = 0.42;

    // Camera / orientation
    this.yaw = Math.PI * 0.15; // facing north-west toward Ajuntament on spawn
    this.pitch = -0.18;
    this.cameraMode = 'third'; // 'third' | 'first'
    this.thirdPersonDistance = 5.2;
    this.thirdPersonHeight = 2.15;

    // Input state
    this.keys = new Set();
    this.touchInput = { forward: 0, right: 0, sprint: false };
    this.isPointerLocked = false;
    this.isDragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this.enabled = false;

    // Animation state
    this.walkPhase = 0;
    this.currentSpeed = 0;
    this.charYaw = this.yaw;

    // Build stylized 1.72m human avatar for 3rd-person mode
    this._buildAvatar();
    this._bindEvents();
  }

  _buildAvatar() {
    this.avatar = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.75 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0xe85d3f, roughness: 0.65 }); // Montmeló red-orange jacket
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2c221e, roughness: 0.85 });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), jacketMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    this.avatar.add(torso);

    // Backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.14), packMat);
    pack.position.set(0, 1.1, 0.17);
    pack.castShadow = true;
    this.avatar.add(pack);

    // Head + hair cap
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), skinMat);
    head.position.y = 1.52;
    head.castShadow = true;
    this.avatar.add(head);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.28), hairMat);
    hair.position.set(0, 1.63, 0.01);
    hair.castShadow = true;
    this.avatar.add(hair);

    // Pivoted limbs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.11, 0.8, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.18), pantsMat);
    lLegMesh.position.y = -0.35;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.25), shoeMat);
    lShoe.position.set(0, -0.75, -0.03);
    this.leftLeg.add(lLegMesh, lShoe);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.11, 0.8, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.18), pantsMat);
    rLegMesh.position.y = -0.35;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.25), shoeMat);
    rShoe.position.set(0, -0.75, -0.03);
    this.rightLeg.add(rLegMesh, rShoe);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.28, 1.3, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.54, 0.14), jacketMat);
    lArmMesh.position.y = -0.25;
    lArmMesh.castShadow = true;
    this.leftArm.add(lArmMesh);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.28, 1.3, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.54, 0.14), jacketMat);
    rArmMesh.position.y = -0.25;
    rArmMesh.castShadow = true;
    this.rightArm.add(rArmMesh);

    this.avatar.add(this.leftLeg, this.rightLeg, this.leftArm, this.rightArm);
    this.scene.add(this.avatar);
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      this.keys.add(e.code);
      if (e.code === 'Space' && this.enabled && this.grounded) {
        this.verticalVel = 5.6;
        this.grounded = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDragging = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });

    // Click canvas to lock mouse (or drag to look even without pointer lock)
    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) {
        this.isDragging = true;
        this.lastMouse.x = e.clientX;
        this.lastMouse.y = e.clientY;
        if (!this.isPointerLocked && this.domElement.requestPointerLock) {
          try {
            const p = this.domElement.requestPointerLock();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Drag fallback works seamlessly
          }
        }
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      const sensitivity = 0.0024;
      if (this.isPointerLocked) {
        this.yaw -= e.movementX * sensitivity;
        this.pitch -= e.movementY * sensitivity;
        this._clampPitch();
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse.x = e.clientX;
        this.lastMouse.y = e.clientY;
        this.yaw -= dx * sensitivity * 1.4;
        this.pitch -= dy * sensitivity * 1.4;
        this._clampPitch();
      }
    });

    // Mouse wheel zooms 3rd-person distance smoothly
    this.domElement.addEventListener(
      'wheel',
      (e) => {
        if (!this.enabled || this.cameraMode !== 'third') return;
        this.thirdPersonDistance = Math.max(
          2.6,
          Math.min(11.0, this.thirdPersonDistance + e.deltaY * 0.004)
        );
      },
      { passive: true }
    );
  }

  _clampPitch() {
    const minP = this.cameraMode === 'first' ? -1.35 : -1.15;
    const maxP = this.cameraMode === 'first' ? 1.35 : 0.45;
    this.pitch = Math.max(minP, Math.min(maxP, this.pitch));
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.keys.clear();
      this.resetTouchInput();
      this.velocity.set(0, 0, 0);
      this.currentSpeed = 0;
      this.isDragging = false;
      if (this.isPointerLocked && document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  resetTouchInput() {
    this.touchInput.forward = 0;
    this.touchInput.right = 0;
    this.touchInput.sprint = false;
  }

  jump() {
    if (!this.enabled || !this.grounded) return;
    this.verticalVel = 5.6;
    this.grounded = false;
  }

  look(dx, dy) {
    if (!this.enabled) return;
    this.yaw -= dx * 0.004;
    this.pitch -= dy * 0.004;
    this._clampPitch();
  }

  toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    this.avatar.visible = this.cameraMode === 'third';
    this._clampPitch();
    return this.cameraMode;
  }

  _groundY(x, z) {
    if (this.interiorProvider) {
      const ih = this.interiorProvider.getInteriorFloorY(x, z, this.position.y);
      if (ih !== null) return ih;
    }
    const base = this.terrain ? this.terrain.getHeightAt(x, z) : 0;
    // Smoothly step up onto the elevated Paseo peatonal (east of Carrer Lluís Companys)
    // Corridor origin: (-224.84, 199.00), ux=0.9158, uz=-0.4016, vx=0.4016, vz=0.9158
    const dx = x - -224.84;
    const dz = z - 199.0;
    const u = dx * 0.9158 + dz * -0.4016;
    const v = dx * 0.4016 + dz * 0.9158;
    // Rainbow stair descending from La Llosa deck into the sunken Estació Jove courtyard
    if (this.terrain && this.terrain.jovePitFloor !== undefined && u >= 133.4 && u <= 138.6 && v >= -5.6 && v <= -1.5) {
      const dxw = -224.84 + 0.9158 * u + 0.4016 * -0.4;
      const dzw = 199.0 - 0.4016 * u + 0.9158 * -0.4;
      const deckY = this.terrain.getHeightAt(dxw, dzw) + 0.64;
      const floorY = this.terrain.jovePitFloor + 0.16;
      const t = Math.max(0, Math.min(1, (v + 5.5) / 3.85));
      return floorY + t * (deckY - floorY);
    }
    // Walkable amphitheater gradas steps rising at the east end of the Estació Jove plaza (u=169.5..176.5)
    if (this.terrain && this.terrain.jovePitFloor !== undefined && u >= 169.2 && u <= 176.8 && v >= -25.0 && v <= -3.5) {
      const floorY = this.terrain.jovePitFloor + 0.16;
      const t = Math.max(0, Math.min(1, (u - 169.2) / 7.2));
      return Math.max(base + 0.16, floorY + t * 2.15);
    }
    // La Llosa North Extension deck (west of Estació Jove, above Passeig de Miquel Biada ramp: u=53.5..121, v=-14.5..-1.5)
    if (u >= 53.5 && u <= 121.0 && v >= -14.5 && v < -1.8) {
      const ramp = Math.max(0, Math.min(1, (u - 53.5) / 3.8));
      return base + 0.18 + ramp * 0.46;
    }
    if (u >= 53.5 && u <= 297 && v >= (u > 262 ? -9 : -1.8) && v <= 20.5) {
      // Smooth 3-step ramp from u=53.5..57.5 up to +0.62m paseo deck!
      const ramp = Math.max(0, Math.min(1, (u - 53.5) / 3.8));
      return base + 0.18 + ramp * 0.46;
    }
    // Station esplanade + West Navarra flush deck
    if (u >= -55 && u <= 42 && v >= -14 && v <= 42) {
      return base + 0.23;
    }

    // Plaça de la Quintana elevated flat terrace (-3.65m) + smooth stair ramps at the 3 entrances!
    const qdx = x - -257.7;
    const qdz = z - 98.2;
    const qu = qdx * 0.908 + qdz * -0.419;
    const qv = qdx * 0.419 + qdz * 0.908;
    const deckTop = -3.57;
    if (qu >= -40.5 && qu <= 31.6 && qv >= -35.0 && qv <= 33.5) {
      return Math.max(base + 0.16, deckTop);
    }
    // Smooth ramps for the 3 stone staircases (SW, SE, East)
    if (qu >= -25 && qu <= -19.5 && qv > 33.5 && qv <= 37.5) {
      const t = 1 - (qv - 33.5) / 4.0;
      return base + 0.16 + Math.max(0, deckTop - (base + 0.16)) * t;
    }
    if (qu >= 22 && qu <= 30 && qv > 32.0 && qv <= 37.0) {
      const t = 1 - (qv - 32.0) / 5.0;
      return base + 0.16 + Math.max(0, deckTop - (base + 0.16)) * t;
    }
    if (qu > 31.6 && qu <= 35.2 && qv >= -17 && qv <= -11.5) {
      const t = 1 - (qu - 31.6) / 3.6;
      return base + 0.16 + Math.max(0, deckTop - (base + 0.16)) * t;
    }

    // Plaça de Rafael Casanova 4-step amphitheater elevated deck (-5.65m + 0.72m = -4.93m)
    const rcDist = Math.hypot(x - -471.0, z - 142.0);
    if (rcDist < 26) {
      // Smoothly climb the 4 perimeter steps from r = 24..20m up onto the +0.72m sauló terrace!
      const t = Math.max(0, Math.min(1, (24.5 - rcDist) / 3.0));
      return base + 0.16 + t * 0.62;
    }

    // Plaça Gran: walkable South concrete staircase (descending from upper bus-stop terrace down to lower plaza/Llimona)
    if (x >= 56.5 && x <= 68.5 && z >= 29.0 && z <= 39.0 && this.terrain) {
      // Stair runs along axis from (58.5, 32.5) [upper terrace] to (66.5, 36.5) [lower plaza]
      const sdx = x - 58.5;
      const sdz = z - 32.5;
      const along = sdx * 0.894 + sdz * 0.447; // 0 .. 8.5m
      const perp = -sdx * 0.447 + sdz * 0.894;
      if (along >= -0.5 && along <= 8.5 && Math.abs(perp) <= 3.0) {
        const t = Math.max(0, Math.min(1, along / 8.0));
        const topY = deckHeight(this.terrain, 32.5);
        const botY = this.terrain.placaGranFloor + 0.08;
        return topY * (1 - t) + botY * t;
      }
    }
    // Plaça Gran: walkable North staircase (descending from upper Pompeu Fabra (45.8, -26.5) down into north sunken plaza)
    if (x >= 44.0 && x <= 57.5 && z >= -30.5 && z <= -18.5 && this.terrain) {
      const sdx = x - 45.8;
      const sdz = z - -26.5;
      const along = sdx * 0.87 + sdz * 0.493; // 0 .. 9.0m
      const perp = -sdx * 0.493 + sdz * 0.87;
      if (along >= -0.5 && along <= 9.0 && Math.abs(perp) <= 3.3) {
        const t = Math.max(0, Math.min(1, along / 8.5));
        const topY = deckHeight(this.terrain, -26.5);
        const botY = this.terrain.placaGranFloor + 0.08;
        return topY * (1 - t) + botY * t;
      }
    }

    if (this.terrain && onNorthLanding(x, z)) return deckHeight(this.terrain, -32) + 0.02;
    if (this.terrain && z >= DECK_Z_MIN && z <= DECK_Z_MAX && x >= deckWest(z) && x <= deckEast(z)) {
      return deckHeight(this.terrain, z) + 0.02;
    }

    return base + 0.16;
  }

  teleport(x, z, yaw = null) {
    const safe = this.collision.findSafePoint(x, z, 1.8);
    // Avoid spawning right inside the Plaça de la Vila fountain at (0, 0)
    let sx = safe.x;
    let sz = safe.z;
    if (Math.hypot(sx, sz) < 4.5) {
      sx = 5.5;
      sz = 5.5;
    }
    this.position.set(sx, this._groundY(sx, sz), sz);
    this.verticalVel = 0;
    this.grounded = true;
    if (yaw !== null) {
      this.yaw = yaw;
      this.charYaw = yaw;
    }
    this._syncVisuals(0);
  }

  update(dt) {
    if (!this.enabled) {
      this._syncVisuals(0);
      return;
    }

    // Keyboard turn fallback (ArrowLeft / ArrowRight / Q / E)
    const turnSpeed = 2.0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyE')) this.yaw -= turnSpeed * dt;

    // Movement input relative to camera yaw
    let forward = this.touchInput.forward;
    let right = this.touchInput.right;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD')) right += 1;
    if (this.keys.has('KeyA')) right -= 1;

    // Speed modes:
    // - Alt: 1.6 m/s (~5.8 km/h) true real-world 1:1 strolling pace
    // - Default: 4.5 m/s (~16 km/h) snappy town exploration walk
    // - Shift: 10.5 m/s (~38 km/h) fast sprint to cross Montmeló quickly
    const isSprinting = this.touchInput.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const inInteriorNow =
      this.interiorProvider && this.interiorProvider.isInsidePortal(this.position.x, this.position.z);
    const targetSpeed = isSprinting
      ? inInteriorNow ? 4.6 : 10.5
      : this.keys.has('AltLeft') || this.keys.has('AltRight')
        ? 1.5
        : inInteriorNow ? 2.55 : 4.5;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // Forward direction in Three.js when yaw = 0 is -Z: (-sinY, -cosY)
    let moveX = -sinY * forward + cosY * right;
    let moveZ = -cosY * forward - sinY * right;
    const len = Math.hypot(moveX, moveZ);

    if (len > 0.001) {
      const speed = targetSpeed * Math.min(1, len);
      moveX = (moveX / len) * speed;
      moveZ = (moveZ / len) * speed;
    } else {
      moveX = 0;
      moveZ = 0;
    }

    // Smooth acceleration/deceleration
    const accel = len > 0.001 ? 14 : 16;
    const blend = 1 - Math.exp(-accel * dt);
    this.velocity.x += (moveX - this.velocity.x) * blend;
    this.velocity.z += (moveZ - this.velocity.z) * blend;

    // Proposed horizontal step + building wall-sliding collision (slimmer indoor radius so doorways feel roomy!)
    const effRadius = inInteriorNow ? 0.27 : this.radius;
    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;
    const resolved = this.collision.resolveCircle(nextX, nextZ, effRadius);

    if (this.vehicles?.blocksWalker(resolved.x, resolved.z, this.radius)) {
      resolved.x = this.position.x;
      resolved.z = this.position.z;
      this.velocity.x = 0;
      this.velocity.z = 0;
    }

    // Measure actual speed after collision
    this.currentSpeed = Math.hypot(
      (resolved.x - this.position.x) / Math.max(dt, 1e-4),
      (resolved.z - this.position.z) / Math.max(dt, 1e-4)
    );

    this.position.x = resolved.x;
    this.position.z = resolved.z;

    // Terrain-following vertical physics & jumping
    const groundY = this._groundY(this.position.x, this.position.z);
    if (!this.grounded || this.verticalVel > 0) {
      this.verticalVel -= 16.5 * dt;
      this.position.y += this.verticalVel * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.verticalVel = 0;
        this.grounded = true;
      }
    } else {
      // Smoothly follow uphill/downhill slopes
      this.position.y = groundY;
    }

    // Smoothly turn 3rd-person avatar toward movement direction
    if (this.currentSpeed > 0.35 && len > 0.001) {
      const desiredYaw = Math.atan2(-moveX, -moveZ);
      let diff = desiredYaw - this.charYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.charYaw += diff * Math.min(1, dt * 12);
    }

    this._syncVisuals(dt);
  }

  _syncVisuals(dt) {
    // Animate walking limbs
    if (this.currentSpeed > 0.25 && this.grounded) {
      const cadence = 4.5 + Math.min(this.currentSpeed, 10) * 1.1;
      this.walkPhase += dt * cadence;
      const swing = Math.sin(this.walkPhase) * Math.min(0.75, 0.25 + this.currentSpeed * 0.06);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.75;
      this.rightArm.rotation.x = swing * 0.75;
    } else {
      const damp = Math.exp(-12 * dt);
      this.leftLeg.rotation.x *= damp;
      this.rightLeg.rotation.x *= damp;
      this.leftArm.rotation.x *= damp;
      this.rightArm.rotation.x *= damp;
    }

    const inInterior = this.interiorProvider && this.interiorProvider.isInsidePortal(this.position.x, this.position.z);
    const targetScale = inInterior ? 0.82 : 1.0;
    const curScale = this.avatar.scale.x + (targetScale - this.avatar.scale.x) * Math.min(1, dt * 10);
    this.avatar.scale.setScalar(curScale);

    this.avatar.position.copy(this.position);
    this.avatar.rotation.y = this.charYaw;
    this.avatar.visible = this.cameraMode === 'third';

    // Update camera
    if (this.cameraMode === 'first') {
      const bob =
        this.currentSpeed > 0.4 && this.grounded
          ? Math.sin(this.walkPhase * 2) * (inInterior ? 0.028 : 0.045)
          : 0;
      const eyeH = inInterior ? 1.44 : 1.64;
      this.camera.position.set(
        this.position.x,
        this.position.y + eyeH + bob,
        this.position.z
      );
      const lookX = this.camera.position.x - Math.sin(this.yaw) * Math.cos(this.pitch) * 10;
      const lookY = this.camera.position.y + Math.sin(this.pitch) * 10;
      const lookZ = this.camera.position.z - Math.cos(this.yaw) * Math.cos(this.pitch) * 10;
      this.camera.lookAt(lookX, lookY, lookZ);
    } else {
      // 3rd-person orbit camera behind player with soft building collision pull-in
      const targetX = this.position.x;
      const targetY = this.position.y + (inInterior ? 1.26 : 1.55);
      const targetZ = this.position.z;

      const dist = inInterior ? Math.min(this.thirdPersonDistance, 1.52) : this.thirdPersonDistance;
      const horizDist = Math.cos(-this.pitch) * dist;
      const vertOffset = Math.sin(-this.pitch) * dist + (inInterior ? 0.26 : 0.65);

      let camX = targetX + Math.sin(this.yaw) * horizDist;
      let camZ = targetZ + Math.cos(this.yaw) * horizDist;
      const camGround = this._groundY(camX, camZ);
      let camY = Math.max(camGround + 0.55, targetY + vertOffset);
      if (inInterior) {
        camY = Math.min(camY, this.position.y + 2.68);
      }

      // Step-check camera ray against buildings so camera never clips inside a wall
      for (let t = 0.25; t <= 1.0; t += 0.15) {
        const sx = targetX + (camX - targetX) * t;
        const sz = targetZ + (camZ - targetZ) * t;
        if (this.collision.isInsideAnyBuilding(sx, sz, 0.35)) {
          const safeT = Math.max(0.22, t - 0.15);
          camX = targetX + (camX - targetX) * safeT;
          camZ = targetZ + (camZ - targetZ) * safeT;
          camY = Math.max(this._groundY(camX, camZ) + 0.75, camY);
          break;
        }
      }

      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(targetX, targetY, targetZ);
    }
  }

  /**
   * Compass heading in degrees (0 = North/-Z, 90 = East/+X, 180 = South/+Z, 270 = West/-X).
   */
  getCompassDegrees() {
    // Forward vector is (-sin(yaw), -cos(yaw)) -> angle clockwise from North (-Z) is -yaw
    let deg = ((-this.yaw * 180) / Math.PI) % 360;
    if (deg < 0) deg += 360;
    return deg;
  }
}
