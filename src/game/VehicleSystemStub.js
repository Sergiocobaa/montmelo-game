import * as THREE from 'three';

/**
 * Phase 2 Vehicle & Road Network Foundation.
 *
 * Right now (Phase 1), this module:
 *  - Indexes all 1,351 real drivable OSM road edges & named streets for real-time HUD street detection.
 *  - Provides a toggleable 3D visual preview of the drivable road network (showing lanes & one-way segments).
 *  - Exposes the clean interface (VehicleSystem) ready to attach drivable cars, physics & AI traffic in Phase 2.
 */
export class VehicleSystemStub {
  constructor(worldData, scene, terrainSystem = null) {
    this.worldData = worldData;
    this.scene = scene;
    this.terrain = terrainSystem;
    this.roadGraph = worldData.roadGraph || { nodes: {}, edges: [] };
    this.plazas = worldData.plazas || [];
    this.namedRoads = (worldData.roads || []).filter((r) => r.name);
    this.pois = worldData.pois || [];

    this.debugGroup = null;
    this.debugVisible = false;

    // Pre-build flat segment list for fast nearest-street queries
    this.streetSegments = [];
    for (const road of this.namedRoads) {
      const pts = road.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        this.streetSegments.push({
          ax: pts[i][0],
          az: pts[i][1],
          bx: pts[i + 1][0],
          bz: pts[i + 1][1],
          name: road.name,
          speed: road.speed || 30,
          drivable: road.drivable,
          cat: road.cat,
        });
      }
    }

    // Pre-build Phase 2 vehicle spawn candidates (drivable edges near origin & major streets)
    this.drivableSegments = [];
    const nodes = this.roadGraph.nodes;
    for (const edge of this.roadGraph.edges) {
      const [idA, idB, speed, oneway, width, name] = edge;
      const a = nodes[idA];
      const b = nodes[idB];
      if (!a || !b) continue;
      this.drivableSegments.push({
        ax: a[0],
        az: a[1],
        bx: b[0],
        bz: b[1],
        speed,
        oneway,
        width,
        name,
      });
    }
  }

  /**
   * Returns current real street or plaza name at (x, z) for the HUD.
   */
  getLocationInfo(x, z) {
    // 1. Check if inside any real named plaza first
    for (const plaza of this.plazas) {
      if (!plaza.name || plaza.name === 'Plaça') continue;
      if (this._pointInPolygon(x, z, plaza.p)) {
        return {
          street: plaza.name,
          sub: 'Montmeló · Plaça peatonal',
        };
      }
    }

    // 2. Check nearest named street
    let bestDistSq = Infinity;
    let bestSeg = null;
    for (let i = 0; i < this.streetSegments.length; i++) {
      const s = this.streetSegments[i];
      const dSq = this._distToSegmentSq(x, z, s.ax, s.az, s.bx, s.bz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = s;
      }
    }

    // 3. Check if very close to a landmark POI
    let nearPoi = null;
    let bestPoiDist = 34;
    for (const poi of this.pois) {
      const d = Math.hypot(x - poi.x, z - poi.z);
      if (d < bestPoiDist) {
        bestPoiDist = d;
        nearPoi = poi;
      }
    }

    if (bestSeg && bestDistSq < 55 * 55) {
      const roadTag = bestSeg.drivable
        ? `Via rodable · ${bestSeg.speed} km/h`
        : 'Zona peatonal';
      const sub = nearPoi
        ? `Cerca de ${nearPoi.name} · ${roadTag}`
        : `Montmeló · ${roadTag}`;
      return { street: bestSeg.name, sub };
    }

    if (nearPoi) {
      return { street: nearPoi.name, sub: nearPoi.desc || 'Montmeló' };
    }

    return { street: 'Casco urbano de Montmeló', sub: 'Vallès Oriental · Escala 1:1' };
  }

  /**
   * Finds nearest drivable road point & heading (used in Phase 2 to spawn cars cleanly on the road).
   */
  getNearestDrivablePoint(x, z) {
    let bestDistSq = Infinity;
    let best = null;
    for (const s of this.drivableSegments) {
      const abx = s.bx - s.ax;
      const abz = s.bz - s.az;
      const lenSq = abx * abx + abz * abz;
      let t = lenSq > 1e-6 ? ((x - s.ax) * abx + (z - s.az) * abz) / lenSq : 0;
      t = Math.max(0, Math.min(1, t));
      const cx = s.ax + t * abx;
      const cz = s.az + t * abz;
      const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = {
          x: cx,
          z: cz,
          heading: Math.atan2(abx, abz),
          speedLimit: s.speed,
          roadWidth: s.width,
          streetName: s.name || 'Calle de Montmeló',
          distance: Math.sqrt(dSq),
        };
      }
    }
    return best;
  }

  /**
   * Toggles a sleek 3D glowing road-graph overlay showing all drivable streets ready for Phase 2 cars.
   */
  toggleRoadGraphOverlay(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !this.debugVisible;
    this.debugVisible = next;

    if (!this.debugGroup && next) {
      this._buildDebugOverlay();
    }
    if (this.debugGroup) {
      this.debugGroup.visible = next;
    }
    return this.debugVisible;
  }

  _buildDebugOverlay() {
    this.debugGroup = new THREE.Group();
    this.debugGroup.name = 'Phase2RoadGraphOverlay';

    const positionsTwoWay = [];
    const positionsOneWay = [];
    const h = (x, z) => (this.terrain ? this.terrain.getHeightAt(x, z) : 0) + 0.48;

    for (const s of this.drivableSegments) {
      const target = s.oneway !== 0 ? positionsOneWay : positionsTwoWay;
      target.push(s.ax, h(s.ax, s.az), s.az, s.bx, h(s.bx, s.bz), s.bz);
    }

    if (positionsTwoWay.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positionsTwoWay, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
      this.debugGroup.add(new THREE.LineSegments(geo, mat));
    }

    if (positionsOneWay.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positionsOneWay, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.95 });
      this.debugGroup.add(new THREE.LineSegments(geo, mat));
    }

    this.scene.add(this.debugGroup);
  }

  _distToSegmentSq(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 1e-9 ? ((px - ax) * abx + (pz - az) * abz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * abx;
    const cz = az + t * abz;
    return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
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

  // Phase 2 lifecycle hook (no-op in Phase 1)
  update(_dt) {}
}
