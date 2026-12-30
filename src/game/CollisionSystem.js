/**
 * Spatial-grid 2D polygon collision system over all real Catastro building footprints.
 * Handles circle-vs-polygon wall sliding (both player and future Phase 2 vehicles)
 * and safe-spawn search so spawns/teleports never land inside buildings.
 */
export class CollisionSystem {
  constructor(buildings, worldBounds, cellSize = 30) {
    this.cellSize = cellSize;
    this.bounds = worldBounds;
    this.grid = new Map();
    this.buildings = buildings;

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const [minX, minZ, maxX, maxZ] = b.bb;
      const gx0 = Math.floor(minX / cellSize);
      const gx1 = Math.floor(maxX / cellSize);
      const gz0 = Math.floor(minZ / cellSize);
      const gz1 = Math.floor(maxZ / cellSize);

      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`;
          let bucket = this.grid.get(key);
          if (!bucket) {
            bucket = [];
            this.grid.set(key, bucket);
          }
          bucket.push(b);
        }
      }
    }
  }

  /**
   * Removes Catastro solid building colliders matching a given ref (so bespoke walkable interiors
   * like Portal Passatge Monturiol nº 9 can register exact wall colliders around interior rooms).
   */
  removeBuildingsByRef(ref) {
    this.buildings = this.buildings.filter((b) => b.ref !== ref);
    for (const [key, bucket] of this.grid.entries()) {
      const next = bucket.filter((b) => b.ref !== ref);
      if (next.length > 0) this.grid.set(key, next);
      else this.grid.delete(key);
    }
  }

  /**
   * Registers a custom 2D polygon wall collider into the spatial grid.
   */
  addPolyCollider(id, pts) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const c = { id, p: pts, bb: [minX, minZ, maxX, maxZ] };
    this.buildings.push(c);
    const cs = this.cellSize;
    for (let gx = Math.floor(minX / cs); gx <= Math.floor(maxX / cs); gx++) {
      for (let gz = Math.floor(minZ / cs); gz <= Math.floor(maxZ / cs); gz++) {
        const key = `${gx},${gz}`;
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }

  _queryCandidates(x, z, radius) {
    const gx0 = Math.floor((x - radius) / this.cellSize);
    const gx1 = Math.floor((x + radius) / this.cellSize);
    const gz0 = Math.floor((z - radius) / this.cellSize);
    const gz1 = Math.floor((z + radius) / this.cellSize);

    const seen = new Set();
    const result = [];
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.grid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const b = bucket[i];
          if (!seen.has(b)) {
            seen.add(b);
            if (
              x + radius >= b.bb[0] &&
              x - radius <= b.bb[2] &&
              z + radius >= b.bb[1] &&
              z - radius <= b.bb[3]
            ) {
              result.push(b);
            }
          }
        }
      }
    }
    return result;
  }

  _pointInPolygon(px, pz, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const zi = ring[i][1];
      const xj = ring[j][0];
      const zj = ring[j][1];
      const intersect =
        zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  isInsideAnyBuilding(x, z, margin = 0.35) {
    const candidates = this._queryCandidates(x, z, margin + 0.5);
    for (const b of candidates) {
      if (this._pointInPolygon(x, z, b.p)) {
        // Check if inside a courtyard hole
        let inHole = false;
        if (b.holes) {
          for (const h of b.holes) {
            if (this._pointInPolygon(x, z, h)) {
              inHole = true;
              break;
            }
          }
        }
        if (!inHole) return true;
      }
      // Also check distance to exterior edges for margin
      if (margin > 0) {
        const ring = b.p;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const c = ring[(i + 1) % ring.length];
          const d2 = this._distToSegmentSq(x, z, a[0], a[1], c[0], c[1]);
          if (d2 < margin * margin) return true;
        }
      }
    }
    return false;
  }

  _distToSegmentSq(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 1e-9 ? ((px - ax) * abx + (pz - az) * abz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * abx;
    const cz = az + t * abz;
    const dx = px - cx;
    const dz = pz - cz;
    return dx * dx + dz * dz;
  }

  /**
   * Resolves horizontal circle collision against all nearby buildings,
   * smoothly pushing out along edge normals for crisp wall sliding.
   */
  resolveCircle(x, z, radius = 0.45) {
    let rx = x;
    let rz = z;

    // Keep inside playable Montmeló bounds (extended west so full Carrer de Montserrat -> Blas Infante is walkable!)
    const pad = 12;
    rx = Math.max(this.bounds.minX - 65, Math.min(this.bounds.maxX - pad, rx));
    rz = Math.max(this.bounds.minZ + pad, Math.min(this.bounds.maxZ - pad, rz));

    const candidates = this._queryCandidates(rx, rz, radius + 1.5);
    if (candidates.length === 0) return { x: rx, z: rz, collided: false };

    let collided = false;

    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const b of candidates) {
        const ring = b.p;
        const insideOuter = this._pointInPolygon(rx, rz, ring);
        let insideHole = false;
        if (insideOuter && b.holes) {
          for (const h of b.holes) {
            if (this._pointInPolygon(rx, rz, h)) {
              insideHole = true;
              break;
            }
          }
        }
        const insideSolid = insideOuter && !insideHole;

        let bestDistSq = Infinity;
        let bestCx = rx;
        let bestCz = rz;

        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const c = ring[(i + 1) % ring.length];
          const abx = c[0] - a[0];
          const abz = c[1] - a[1];
          const lenSq = abx * abx + abz * abz;
          let t = lenSq > 1e-9 ? ((rx - a[0]) * abx + (rz - a[1]) * abz) / lenSq : 0;
          t = Math.max(0, Math.min(1, t));
          const cx = a[0] + t * abx;
          const cz = a[1] + t * abz;
          const dx = rx - cx;
          const dz = rz - cz;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestCx = cx;
            bestCz = cz;
          }
        }

        if (insideSolid) {
          // Push outside through nearest edge
          const dx = bestCx - rx;
          const dz = bestCz - rz;
          const dist = Math.hypot(dx, dz) || 1e-5;
          rx = bestCx + (dx / dist) * (radius + 0.05);
          rz = bestCz + (dz / dist) * (radius + 0.05);
          collided = true;
          pushed = true;
        } else if (bestDistSq < radius * radius) {
          const dx = rx - bestCx;
          const dz = rz - bestCz;
          const dist = Math.sqrt(bestDistSq) || 1e-5;
          const overlap = radius - dist + 0.005;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
          collided = true;
          pushed = true;
        }
      }
      if (!pushed) break;
    }

    return { x: rx, z: rz, collided };
  }

  /**
   * Finds the closest open walkable position outside any building footprint.
   * Ideal for spawning at POIs (like Ajuntament or Estació) right outside the entrance.
   */
  findSafePoint(x, z, clearance = 1.6) {
    if (!this.isInsideAnyBuilding(x, z, clearance)) {
      return { x, z };
    }
    for (let r = 2; r <= 60; r += 2) {
      const steps = Math.max(12, Math.floor(r * 2.5));
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const tx = x + Math.cos(angle) * r;
        const tz = z + Math.sin(angle) * r;
        if (!this.isInsideAnyBuilding(tx, tz, clearance)) {
          return { x: tx, z: tz };
        }
      }
    }
    return { x: 0, z: 0 };
  }
}
