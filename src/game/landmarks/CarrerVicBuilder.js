import * as THREE from 'three';

const pompeu = [27.79, 12.03];
const campsa = [192.94, -247.54];

export function vicStreetSections(roads) {
  const approach = roads.find(road => road.id === 955236636);
  const vic = roads.find(road => road.id === 1535210310);
  if (!approach || !vic) return [];
  const end = vic.pts.findIndex(([x, z]) => x === campsa[0] && z === campsa[1]);
  if (end < 0) return [];
  return [
    { ...approach, pts: [pompeu, [30.07, -6.27], ...approach.pts.slice().reverse()] },
    { ...vic, pts: vic.pts.slice(end).reverse() },
  ];
}

function nearestSegment(segments, x, z) {
  let best = null;
  for (const segment of segments) {
    const { ax, az, dx, dz, length } = segment;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    const px = ax + dx * t, pz = az + dz * t;
    const distance = Math.hypot(x - px, z - pz);
    if (!best || distance < best.distance) best = { x: px, z: pz, distance, segment };
  }
  return best;
}

function toSegments(roads) {
  return roads.flatMap(road => road.pts.slice(1).map(([bx, bz], i) => {
    const [ax, az] = road.pts[i];
    return { ax, az, dx: bx - ax, dz: bz - az, length: Math.hypot(bx - ax, bz - az), width: road.w || 6 };
  })).filter(segment => segment.length > 0.1);
}

export class CarrerVicBuilder {
  constructor(world) {
    this.world = world;
    const roads = vicStreetSections(world.data.roads);
    this.segments = toSegments(roads);
    this.vicSegments = toSegments(roads.slice(1));
    const excluded = new Set([...roads.map(road => road.id), 139844776]);
    this.crossStreets = toSegments(world.data.roads.filter(road =>
      !excluded.has(road.id) && road.drivable &&
      road.pts.some(([x, z]) => x > -45 && x < 255 && z < 40 && z > -285)
    ));
    this.batches = new Map();
    this.pavement = [];
  }

  covers(x, z) {
    return (nearestSegment(this.segments, x, z)?.distance ?? Infinity) < 7.6;
  }

  onCarriageway(x, z, margin = 0) {
    return [this.segments, this.crossStreets].some(segments => segments.some(segment => {
      const { ax, az, dx, dz, length, width } = segment;
      const radius = width / 2 + margin;
      if (x < Math.min(ax, ax + dx) - radius || x > Math.max(ax, ax + dx) + radius ||
          z < Math.min(az, az + dz) - radius || z > Math.max(az, az + dz) + radius) return false;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz) < radius;
    }));
  }

  streetGrade(x, z, measured) {
    // Keep the measured longitudinal grade. Regularize only the narrow cross-section
    // between the carriageway and the shopfronts, fading into the surveyed side streets.
    if (z >= -89 || z <= -229 || x < 60 || x > 200) return measured;
    const hit = nearestSegment(this.vicSegments, x, z);
    if (!hit || hit.distance >= 13) return measured;
    const smooth = (value) => {
      const t = Math.max(0, Math.min(1, value));
      return t * t * (3 - 2 * t);
    };
    const weight = smooth((13 - hit.distance) / 5) * smooth((-89 - z) / 12) * smooth((z + 229) / 9);
    const centre = this.world.terrain.getSurveyHeightAt(hit.x, hit.z);
    return measured + (centre - measured) * weight;
  }

  box(color, x, y, z, width, height, depth, yaw = 0, shape = 'box') {
    const key = shape + color;
    if (!this.batches.has(key)) this.batches.set(key, { color, shape, transforms: [] });
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    obj.scale.set(width, height, depth);
    obj.rotation.y = yaw;
    obj.updateMatrix();
    this.batches.get(key).transforms.push(obj.matrix);
  }

  build() {
    this.buildStreetscape();
    if (this.pavement.length) {
      const tiles = this.world._createSidewalkTexture();
      tiles.repeat.set(0.65, 0.65);
      const pavement = new THREE.Mesh(this.world._merge(this.pavement), new THREE.MeshStandardMaterial({
        map: tiles, color: 0xb6b5ad, roughness: 0.91,
      }));
      pavement.receiveShadow = true;
      this.world.scene.add(pavement);
    }
    for (const { color, shape, transforms } of this.batches.values()) {
      const geometry = shape === 'crown' ? new THREE.IcosahedronGeometry(0.5, 1)
        : shape === 'trunk' ? new THREE.CylinderGeometry(0.32, 0.5, 1, 7)
          : new THREE.BoxGeometry(1, 1, 1);
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.86 }), transforms.length);
      transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.world.scene.add(mesh);
    }
  }

  addFacade(building, base) {
    const reference = building.ref.slice(0, 7);
    if (!['7506403', '7506107', '7506401', '7607801'].includes(reference) || building.h < 10) return;
    const apartments = reference === '7607801';
    const palette = reference === '7506403' ? [0xa6a39c, 0xddd8c6] :
      apartments ? [0xd5ccba, 0xbeb9a7] : [0x9b624c, 0xd0c3b0];
    for (let i = 0; i < building.p.length; i++) {
      const [ax, az] = building.p[i], [bx, bz] = building.p[(i + 1) % building.p.length];
      const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
      if (length < 6) continue;
      const x = (ax + bx) / 2, z = (az + bz) / 2;
      const street = nearestSegment(this.segments, x, z);
      if (!street || street.distance > (apartments ? 43 : 24)) continue;
      const cross = (-dz * (street.x - x) + dx * (street.z - z)) / length;
      if (Math.abs(cross) < street.distance * 0.62) continue;
      const nx = -dz / length * Math.sign(cross), nz = dx / length * Math.sign(cross);
      if (this.world.collision.isInsideAnyBuilding(x + nx * 1.65, z + nz * 1.65, 0.05)) continue;
      const yaw = Math.atan2(-dz, dx);
      const count = Math.ceil(length / 3.3);
      const bay = length / count;
      const facade = (color, along, y, out, w, h, d) =>
        this.box(color, x + along * dx / length + out * nx, y, z + along * dz / length + out * nz, w, h, d, yaw);
      facade(palette[0], 0, base + (building.h + 0.35) / 2, 0.02, length - 0.06, building.h - 0.14, 0.10);
      for (let j = 0; j < count; j++) {
        const along = (j + 0.5) * bay - length / 2;
        const door = j % 3 === 1;
        const ground = this.world._h(x + along * dx / length + nx * 0.45, z + along * dz / length + nz * 0.45);
        const height = Math.max(2.4, base + 3.1 - ground);
        facade(0x5d5650, along, ground + height / 2, 0.09, bay - 0.17, height, 0.09);
        facade(door ? 0x514539 : 0x344348, along, ground + height / 2, 0.15, bay * 0.74, height - 0.35, 0.06);
        if (!door) facade(0xb9c0bd, along, ground + height / 2, 0.19, 0.045, height - 0.4, 0.04);
        for (let y = base + 3.25; y + 2.2 < base + building.h; y += 3.05) {
          const balcony = reference === '7506403' || (apartments ? j % 4 >= 1 : j % 3 !== 2);
          facade(palette[1], along, y + 1.18, 0.09, bay * 0.74, 2.1, 0.08);
          facade(0x36464e, along, y + 1.15, 0.14, bay * 0.65, 1.94, 0.055);
          facade(0xc0c4bd, along, y + 1.15, 0.18, 0.055, 1.94, 0.04);
          if (!balcony) continue;
          facade(palette[1], along, y, 0.52, bay - 0.045, 0.18, 1.03);
          facade(0xced0c8, along, y + 0.96, 1.01, bay - 0.05, 0.055, 0.045);
          for (let k = -3; k <= 3; k++) {
            facade(0xbabeb8, along + k * bay / 8, y + 0.52, 1.01, 0.028, 0.88, 0.03);
          }
          if ((j + Math.round(y - base)) % 3 === 0) {
            facade(0x377c6d, along, y + 2.36, 0.57, bay - 0.19, 0.09, 1.02);
            facade(0x397968, along, y + 2.19, 1.06, bay - 0.19, 0.31, 0.055);
          }
        }
      }
    }
  }

  buildStreetscape() {
    const { world } = this;
    let distance = 0;
    let next = 4;
    let index = 0;
    for (const segment of this.segments) {
      const { ax, az, dx, dz, length, width } = segment;
      const nx = -dz / length, nz = dx / length;
      const yaw = Math.atan2(-dz, dx);
      for (; next < distance + length; next += 3.2, index++) {
        const t = (next - distance) / length;
        const x = ax + dx * t, z = az + dz * t;
        for (const side of [-1, 1]) {
          // Keep the existing Plaça Gran terrace and Campsa access clear.
          if ((z > -25 && side > 0) || (z < -230 && side < 0)) continue;
          const lateral = width / 2 + 0.58;
          const bx = x + nx * lateral * side, bz = z + nz * lateral * side;
          const street = nearestSegment(this.crossStreets, bx, bz);
          if (street && street.distance < street.segment.width / 2 + 2.2) continue;
          if (world.collision.isInsideAnyBuilding(bx, bz, 0.55)) continue;
          const by = world._h(bx, bz) + 0.16;
          this.box(0x465259, bx, by + 0.27, bz, 0.16, 0.54, 0.16, yaw);

          const tx = bx + nx * side * 0.83, tz = bz + nz * side * 0.83;
          if (world.collision.isInsideAnyBuilding(tx, tz, 0.75)) continue;
          const ty = world._h(tx, tz) + 0.16;
          const pavement = [
            [bx - dx / length * 1.59, bz - dz / length * 1.59],
            [bx + dx / length * 1.59, bz + dz / length * 1.59],
            [tx + nx * side * 0.9 + dx / length * 1.59, tz + nz * side * 0.9 + dz / length * 1.59],
            [tx + nx * side * 0.9 - dx / length * 1.59, tz + nz * side * 0.9 - dz / length * 1.59],
          ];
          if (!pavement.some(([px, pz]) => this.onCarriageway(px, pz, 0.08))) {
            this.pavement.push(world._polygonDrapedGeo(pavement, 0.185));
          }
          if ((index + (side === 1 ? 2 : 0)) % 4 === 0) {
            this.box(0x72685a, tx, ty + 1.65, tz, 0.36, 3.3, 0.34, yaw, 'trunk');
            this.box(0x525451, tx, ty + 0.012, tz, 1.18, 0.025, 1.12, yaw);
            const greens = [0x526d3e, 0x688446, 0x859553];
            for (let lobe = 0; lobe < 5; lobe++) {
              const phase = index + lobe * 2.4;
              this.box(greens[lobe % 3], tx + Math.sin(phase) * 0.9, ty + 3.5 + lobe * 0.29,
                tz + Math.cos(phase) * 0.9, 2.8, 2.8, 2.7, phase, 'crown');
            }
          } else if (index % 13 === 5 && side === 1) {
            this.box(0x99978c, tx, ty + 0.49, tz, 1.9, 0.16, 0.48, yaw);
            for (const offset of [-0.65, 0.65]) this.box(0x696d69,
              tx + dx / length * offset, ty + 0.21, tz + dz / length * offset, 0.18, 0.42, 0.38, yaw);
          }
        }
      }
      distance += length;
    }
  }
}
