import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  POOLS, PADEL_COURTS, POOL_TERRACE_Y, COURT_TERRACE_Y,
  POOL_ANGLE, COURT_ANGLE, FACILITY_BOUNDARY, insideFacility,
} from './PoolsPadelLayout.js';

/** Municipal pools and five padel courts, positioned from OSM and the supplied photographs. */
export class PoolsPadelBuilder {
  constructor(scene, terrain, collision) {
    this.scene = scene;
    this.terrain = terrain;
    this.collision = collision;
    this.root = new THREE.Group();
    this.root.name = 'Piscines municipals i pistes de pàdel';
    this.batches = new Map();
    const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
    this.materials = {
      paving: mat(0xe4ddca, { map: this.tileTexture() }),
      grass: mat(0x578044), stone: mat(0xb3ada0), brick: mat(0xa56548),
      roof: mat(0x7394a6, { metalness: 0.25, roughness: 0.55 }),
      greenRoof: mat(0x6f7962), blue: mat(0x174f9d),
      white: mat(0xf5f2e7), metal: mat(0xaeb9bb, { metalness: 0.65, roughness: 0.35 }),
      fence: mat(0x627578, { metalness: 0.35 }), gate: mat(0x236e8d),
      glass: mat(0x9ed7df, { transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
      mesh: mat(0x799291, { map: this.meshTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
      net: mat(0xe2e1d7, { map: this.meshTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
      dark: mat(0x273333), wood: mat(0x886345), trunk: mat(0x62503d),
      leaves: mat(0x35623b, { flatShading: true }), yellow: mat(0xf2c52b),
      water: mat(0x249ec2, { roughness: 0.23, metalness: 0.35, normalMap: this.waterTexture(), normalScale: new THREE.Vector2(0.3, 0.3) }),
      bulb: mat(0xf1edcf, { emissive: 0xffe6ac, emissiveIntensity: 0.15 }),
    };
  }

  build() {
    this.buildGroundAndBoundary();
    this.buildSeparationFence();
    for (const pool of POOLS) this.buildPool(pool);
    PADEL_COURTS.forEach(([x, z], index) => this.buildCourt(x, z, index));
    this.buildBuildings();
    this.buildGarden();
    // Merge repeated railings, posts and furniture by material to limit mobile draw calls.
    for (const [material, geometries] of this.batches) {
      const merged = mergeGeometries(geometries);
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      geometries.forEach((geometry) => geometry.dispose());
    }
    this.scene.add(this.root);
  }

  frame(x, y, z, angle = 0) {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle), new THREE.Vector3(1, 1, 1));
  }

  add(geometry, material, frame, x = 0, y = 0, z = 0) {
    if (geometry.index) {
      const source = geometry;
      geometry = source.toNonIndexed();
      source.dispose();
    }
    geometry.translate(x, y, z);
    geometry.applyMatrix4(frame);
    if (!this.batches.has(material)) this.batches.set(material, []);
    this.batches.get(material).push(geometry);
  }

  box(frame, material, x, y, z, width, height, depth) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    if (material === this.materials.paving) {
      const positions = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (positions.getX(i) + x) / 4, (positions.getZ(i) + z) / 4);
      }
    }
    this.add(geometry, material, frame, x, y, z);
  }

  bar(frame, material, a, b, radius = 0.035) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 6);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    const center = start.add(end).multiplyScalar(0.5);
    this.add(geometry, material, frame, center.x, center.y, center.z);
  }

  collider(id, frame, x, z, width, depth) {
    const p = [[x - width / 2, z - depth / 2], [x + width / 2, z - depth / 2],
      [x + width / 2, z + depth / 2], [x - width / 2, z + depth / 2]].map(([px, pz]) => {
      const point = new THREE.Vector3(px, 0, pz).applyMatrix4(frame);
      return [point.x, point.z];
    });
    const xs = p.map((point) => point[0]);
    const zs = p.map((point) => point[1]);
    const bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const building = { id, p, bb };
    this.collision.buildings.push(building);
    const size = this.collision.cellSize;
    for (let gx = Math.floor(bb[0] / size); gx <= Math.floor(bb[2] / size); gx++) {
      for (let gz = Math.floor(bb[1] / size); gz <= Math.floor(bb[3] / size); gz++) {
        const key = `${gx},${gz}`;
        if (!this.collision.grid.has(key)) this.collision.grid.set(key, []);
        this.collision.grid.get(key).push(building);
      }
    }
  }

  buildGroundAndBoundary() {
    const m = this.materials;
    // Small draped lawn triangles follow both terraces and the slope between them.
    const verts = [];
    for (let x = 128; x < 249; x += 1) {
      for (let z = 300; z < 445; z += 1) {
        if (!insideFacility(x + 0.5, z + 0.5)) continue;
        for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
          verts.push(x + dx, this.terrain.getHeightAt(x + dx, z + dz) + 0.06, z + dz);
        }
      }
    }
    const lawn = new THREE.BufferGeometry();
    lawn.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    lawn.computeVertexNormals();
    this.add(lawn, m.grass, this.frame(0, 0, 0));
    for (let edge = 0; edge < FACILITY_BOUNDARY.length; edge++) {
      const a = FACILITY_BOUNDARY[edge];
      const b = FACILITY_BOUNDARY[(edge + 1) % FACILITY_BOUNDARY.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.ceil(length / 2.5);
      for (let i = 0; i < count; i++) {
        // Walkable entrances from Folch i Torres and Vial de Ronda.
        if ((edge === 1 && i >= 1 && i <= 2) || (edge === 5 && i >= 3 && i <= 4)) continue;
        const t = (i + 0.5) / count;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        const f = this.frame(x, this.terrain.getHeightAt(x, z), z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
        this.box(f, m.mesh, 0, 1.15, 0, length / count, 2.1, 0.025);
        this.box(f, m.fence, -length / count / 2, 1.2, 0, 0.07, 2.4, 0.07);
        this.collider(`piscines-fence-${edge}-${i}`, f, 0, 0, length / count, 0.12);
      }
    }
  }

  buildSeparationFence() {
    // The opening meets the pedestrian path between the pool lawn and the courts.
    const points = [[145.6, 407], [160, 405.6], [164, 404.9], [168, 404.1], [238.2, 392.6]];
    for (let edge = 0; edge < points.length - 1; edge++) {
      if (edge === 2) continue;
      const [ax, az] = points[edge];
      const [bx, bz] = points[edge + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const count = Math.ceil(length / 2.2);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const frame = this.frame(x, this.terrain.getHeightAt(x, z), z, Math.atan2(-(bz - az), bx - ax));
        this.box(frame, this.materials.mesh, 0, 1.1, 0, length / count, 2.1, 0.025);
        this.box(frame, this.materials.fence, -length / count / 2, 1.15, 0, 0.07, 2.3, 0.07);
        this.collider(`padel-separacion-${edge}-${i}`, frame, 0, 0, length / count, 0.12);
      }
    }
  }

  buildPool(pool) {
    const m = this.materials;
    const { x, z, width: w, length: d, depth } = pool;
    const f = this.frame(x, POOL_TERRACE_Y, z, POOL_ANGLE);
    // A solid recessed water surface and coping keep the pool distinct at pedestrian height.
    this.box(f, m.paving, 0, 0.105, 0, w + 4, 0.16, d + 4);
    for (const side of [-1, 1]) {
      this.box(f, m.white, side * (w / 2 + 0.15), 0.27, 0, 0.3, 0.06, d + 0.6);
      this.box(f, m.white, 0, 0.27, side * (d / 2 + 0.15), w, 0.06, 0.3);
    }
    this.box(f, m.water, 0, 0.245, 0, w, 0.025, d);
    this.collider(`piscina-${pool.name}`, f, 0, 0, w - 0.1, d - 0.1);
    for (const side of [-1, 1]) {
      this.box(f, m.stone, side * (w / 2 + 0.6), 0.19, 0, 0.12, 0.025, d + 1.2);
      this.box(f, m.stone, 0, 0.19, side * (d / 2 + 0.6), w + 1.2, 0.025, 0.12);
    }
    if (depth > 0.5) {
      for (const lx of [-w * 0.33, w * 0.33]) {
        for (const side of [-1, 1]) this.ladder(f, lx, side * d / 2, side);
      }
    }
    if (pool.name === 'principal') {
      // Long accessible ramp with twin stainless rails, visible in the reference.
      for (const rz of [-d / 2 + 1.0, -d / 2 + 2.2]) {
        this.bar(f, m.metal, [-w / 2 + 0.5, 1.1, rz], [1.8, 0.35, rz]);
        for (const rx of [-w / 2 + 0.5, -7, -3, 1.8]) {
          const height = 1.1 - (rx + w / 2 - 0.5) * 0.055;
          this.bar(f, m.metal, [rx, 0.26, rz], [rx, height, rz]);
        }
      }
    }
    if (pool.name === 'natació') {
      for (const lx of [-w / 3, 0, w / 3]) {
        this.box(f, m.blue, lx, 0.261, 0, 0.12, 0.006, d - 1);
        for (const side of [-1, 1]) this.box(f, m.blue, lx, 0.263, side * (d / 2 - 1), 1.1, 0.006, 0.13);
      }
    }
    if (pool.name === 'infantil') {
      this.bar(f, m.blue, [0, 0.26, 0], [0, 1.2, 0], 0.07);
      const dome = new THREE.SphereGeometry(0.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      this.add(dome, m.glass, f, 0, 0.65, 0);
      this.box(f, m.yellow, -1.2, 0.6, 1.9, 0.65, 0.12, 1.9);
    }
  }

  ladder(f, x, z, side) {
    const m = this.materials;
    for (const offset of [-0.28, 0.28]) {
      this.bar(f, m.metal, [x + offset, 0.2, z + side * 0.6], [x + offset, 0.93, z + side * 0.35]);
      this.bar(f, m.metal, [x + offset, 0.93, z + side * 0.35], [x + offset, 0.93, z - side * 0.15]);
      this.bar(f, m.metal, [x + offset, 0.93, z - side * 0.15], [x + offset, 0.27, z - side * 0.48]);
    }
    this.bar(f, m.metal, [x - 0.28, 0.29, z - side * 0.48], [x + 0.28, 0.29, z - side * 0.48]);
  }

  buildCourt(x, z, index) {
    const f = this.frame(x, COURT_TERRACE_Y, z, COURT_ANGLE);
    const m = this.materials;
    this.box(f, m.paving, 0, 0.07, 0, 11, 0.12, 21);
    this.box(f, m.blue, 0, 0.15, 0, 10, 0.045, 20);
    for (const sx of [-1, 1]) {
      this.box(f, m.white, sx * 4.95, 0.18, 0, 0.05, 0.008, 20);
      this.box(f, m.white, 0, 0.18, sx * 6.95, 10, 0.008, 0.05);
      this.box(f, m.white, 0, 0.18, sx * 9.95, 10, 0.008, 0.05);
      this.box(f, m.white, 0, 0.18, sx * 3.48, 0.05, 0.008, 6.95);
      // The gap in each side is the real court entrance beside the net.
      for (const sz of [-1, 1]) {
        this.box(f, m.mesh, sx * 5, 2.15, sz * 5.5, 0.025, 4, 9);
        this.box(f, m.glass, sx * 4.98, 1.65, sz * 8, 0.02, 3, 4);
        this.collider(`padel-${index}-side-${sx}-${sz}`, f, sx * 5, sz * 5.5, 0.13, 9);
        this.box(f, m.metal, 0, 3.2, sz * 10, 10.1, 0.06, 0.06);
      }
      this.box(f, m.glass, 0, 1.65, sx * 10, 10, 3, 0.025);
      this.box(f, m.mesh, 0, 3.65, sx * 10, 10, 1, 0.025);
      this.collider(`padel-${index}-back-${sx}`, f, 0, sx * 10, 10, 0.13);
      for (let pz = -10; pz <= 10; pz += 2) {
        this.box(f, m.metal, sx * 5, 2.2, pz, 0.07, 4.1, 0.07);
      }
      for (const px of [-2.5, 0, 2.5]) this.box(f, m.metal, px, 2.15, sx * 10, 0.065, 4, 0.065);
      this.box(f, m.fence, sx * 5, 0.7, 0, 0.09, 1.05, 0.09);
    }
    this.box(f, m.net, 0, 0.64, 0, 10, 0.92, 0.015);
    this.box(f, m.white, 0, 1.12, 0, 10, 0.045, 0.03);
    // Two pairs of LED fittings per court on slender galvanized poles.
    for (const px of [-5.3, 5.3]) {
      for (const pz of [-6.4, 6.4]) {
        this.bar(f, m.metal, [px, 0.1, pz], [px, 6, pz], 0.055);
        this.box(f, m.dark, px, 6.05, pz, 0.85, 0.12, 0.4);
        this.box(f, m.bulb, px, 5.97, pz, 0.7, 0.025, 0.32);
      }
    }
  }

  buildBuildings() {
    const m = this.materials;
    // Three joined, hipped blue-grey roofs follow the changing-room footprint.
    for (const [x, z, width, depth] of [[143.8, 325.6, 12.2, 12], [153.5, 320.8, 11.6, 12], [155.5, 335.1, 11.4, 12.4]]) {
      const y = this.terrain.getHeightAt(x, z);
      const f = this.frame(x, y, z, -0.215);
      this.box(f, m.white, 0, 1.6, 0, width, 3.2, depth);
      this.hipRoof(f, width + 1, depth + 1, 3.2, 2.6, m.roof);
      for (const px of [-width * 0.3, 0, width * 0.3]) {
        this.box(f, m.gate, px, 1.65, depth / 2 + 0.02, 1.1, 1.3, 0.05);
      }
    }
    const x = 134, z = 316;
    const gate = this.frame(x, this.terrain.getHeightAt(x, z), z, POOL_ANGLE);
    this.box(gate, m.brick, 0, 1.25, 0, 4.2, 2.5, 3.6);
    this.hipRoof(gate, 4.9, 4.3, 2.5, 1.25, m.greenRoof);
    this.box(gate, m.white, 0, 1.65, 1.82, 1.55, 1, 0.08);
    this.box(gate, m.gate, 0, 1.65, 1.87, 1.35, 0.8, 0.04);
    this.collider('piscines-ticket-office', gate, 0, 0, 4.2, 3.6);
    // Entrance gates are represented open, so the concourse stays accessible.
    for (const offset of [-4, 4]) {
      this.box(gate, m.gate, offset, 1.15, 0, 0.1, 2.3, 3);
      for (let pz = -1.4; pz <= 1.4; pz += 0.22) this.box(gate, m.metal, offset, 1.1, pz, 0.12, 2, 0.035);
    }
    this.sign(gate, 'PISCINES MUNICIPALS', 0, 2.3, 1.91, 3.5, 0.38);
    const courtSign = this.frame(228, this.terrain.getHeightAt(228, 407), 407, COURT_ANGLE);
    this.sign(courtSign, 'PÀDEL MONTMELÓ', 0, 2.2, 0, 4.4, 0.65);
    for (const px of [-2, 2]) this.bar(courtSign, m.metal, [px, 0, 0], [px, 2.5, 0]);
  }

  hipRoof(frame, width, depth, base, height, material) {
    const vertices = [];
    const corners = [[-width / 2, -depth / 2], [width / 2, -depth / 2], [width / 2, depth / 2], [-width / 2, depth / 2]];
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      vertices.push(a[0], base, a[1], 0, base + height, 0, b[0], base, b[1]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    this.add(geometry, material, frame);
  }

  sign(frame, text, x, y, z, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e9e9da'; ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#215669'; ctx.font = 'bold 33px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 48, 490);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ map: texture });
    this.box(frame, material, x, y, z, width, height, 0.07);
  }

  buildGarden() {
    const m = this.materials;
    // Walkway links the entrance to the main pool and the lower court terrace.
    const path = [[132, 319], [140, 342], [141, 354], [143, 365], [159, 377], [167, 404], [225, 394], [234, 410]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.ceil(length / 1.5);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count;
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const f = this.frame(x, this.terrain.getHeightAt(x, z), z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]));
        this.box(f, m.paving, 0, 0.08, 0, length / count + 0.03, 0.08, 2.2);
      }
    }
    const treePositions = [[136, 337], [139, 350], [142, 371], [146, 391], [154, 403], [173, 401], [190, 399],
      [208, 395], [229, 388], [234, 376], [235, 358], [226, 346], [210, 334], [194, 327], [177, 317]];
    treePositions.forEach(([x, z], index) => {
      const f = this.frame(x, this.terrain.getHeightAt(x, z), z);
      const height = 6 + index % 4;
      this.bar(f, m.trunk, [0, 0, 0], [0, height, 0], 0.25);
      const crown = new THREE.IcosahedronGeometry(3.4 + (index % 3) * 0.5, 1);
      crown.scale(1, 1.15, 1);
      this.add(crown, m.leaves, f, 0, height, 0);
    });
    for (const [x, z] of [[163, 313], [166, 314], [169, 315]]) {
      const f = this.frame(x, this.terrain.getHeightAt(x, z), z);
      this.add(new THREE.ConeGeometry(0.8, 9, 8), m.leaves, f, 0, 4.5, 0);
    }
    for (const [x, z] of [[163, 389], [185, 396], [229, 394], [141, 343]]) {
      const f = this.frame(x, this.terrain.getHeightAt(x, z), z, POOL_ANGLE);
      this.box(f, m.wood, 0, 0.55, 0, 2.1, 0.12, 0.5);
      this.box(f, m.wood, 0, 0.9, -0.24, 2.1, 0.55, 0.08);
      for (const px of [-0.8, 0.8]) this.box(f, m.metal, px, 0.27, 0, 0.07, 0.54, 0.4);
      this.bar(f, m.metal, [2, 0, 0], [2, 2.35, 0], 0.04);
      this.bar(f, m.metal, [2, 2.35, 0], [2.4, 2.35, 0]);
      this.add(new THREE.SphereGeometry(0.13, 8, 6), m.metal, f, 2.4, 2.3, 0);
    }
  }

  tileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#eee8d7'; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 1;
    for (let n = 0; n <= 128; n += 16) {
      ctx.beginPath(); ctx.moveTo(n, 0); ctx.lineTo(n, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, n); ctx.lineTo(128, n); ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  meshTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#dce4e1'; ctx.lineWidth = 1;
    for (let n = 0; n < 128; n += 4) {
      ctx.beginPath(); ctx.moveTo(n, 0); ctx.lineTo(n, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, n); ctx.lineTo(128, n); ctx.stroke();
    }
    return new THREE.CanvasTexture(canvas);
  }

  waterTexture() {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const offset = (y * size + x) * 4;
        data[offset] = 128 + Math.round(30 * Math.cos(x * Math.PI / 8 + Math.sin(y * Math.PI / 16)));
        data[offset + 1] = 128 + Math.round(30 * Math.cos(y * Math.PI / 8 + Math.sin(x * Math.PI / 16)));
        data[offset + 2] = 245; data[offset + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 5);
    texture.needsUpdate = true;
    return texture;
  }

  update(time) {
    this.materials.water.normalMap.offset.set(time * 0.012, time * 0.007);
  }

  setNightGlow(factor) {
    this.materials.bulb.emissiveIntensity = 0.15 + factor * 2;
  }
}
