import * as THREE from 'three';

import { makeCarGeometry } from './CarModel.js';

export class VehicleSystem {
  constructor(worldData, scene, terrainSystem, collision) {
    this.collision = collision;
    this.driving = false;
    this.speed = 0;
    this.traffic = [];
    this.routes = new Map();
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.57 });
    this.car = new THREE.Mesh(makeCarGeometry(0xbd4933), this.material);
    this.car.rotation.order = 'YXZ';
    this.car.visible = false;
    this.car.castShadow = true;
    scene.add(this.car);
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
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.1) continue;
      const link = (from, to, start, end) => {
        if (!this.routes.has(from)) this.routes.set(from, []);
        this.routes.get(from).push({ from, to, start, end, length, speed, width });
      };
      if (speed <= 60 && width >= 4) {
        if (oneway >= 0) link(idA, idB, a, b);
        if (oneway <= 0) link(idB, idA, b, a);
      }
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

  clearFootprint(x, z, yaw) {
    const bounds = this.collision.bounds;
    for (const offset of [-1.15, 0, 1.15]) {
      const px = x + Math.sin(yaw) * offset;
      const pz = z + Math.cos(yaw) * offset;
      if (px < bounds.minX + 1 || px > bounds.maxX - 1 ||
          pz < bounds.minZ + 1 || pz > bounds.maxZ - 1 ||
          this.collision.isInsideAnyBuilding(px, pz, 1)) return false;
    }
    return true;
  }

  place(mesh, x, z, yaw) {
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const front = this.terrain.getHeightAt(x - 1.2 * dx, z - 1.2 * dz);
    const rear = this.terrain.getHeightAt(x + 1.2 * dx, z + 1.2 * dz);
    mesh.position.set(x, (front + rear) / 2 + .20, z);
    mesh.rotation.set(Math.atan2(front - rear, 2.4), yaw, 0, 'YXZ');
  }

  enter(player) {
    const pos = player.position;
    if (!this.car.visible || Math.hypot(pos.x - this.car.position.x, pos.z - this.car.position.z) > 6) {
      // Retrieve the car on a nearby street. Stay clear of intersections, buildings and traffic.
      const options = [];
      for (const s of this.drivableSegments) {
        const dx = s.bx - s.ax, dz = s.bz - s.az, length = Math.hypot(dx, dz);
        if (length < 6 || s.width < 4 || s.speed > 60) continue;
        const t = THREE.MathUtils.clamp(((pos.x - s.ax) * dx + (pos.z - s.az) * dz) / length ** 2, 2.5 / length, 1 - 2.5 / length);
        const dir = s.oneway === -1 ? -1 : 1;
        const x = s.ax + dx * t - dir * dz / length * s.width * .2;
        const z = s.az + dz * t + dir * dx / length * s.width * .2;
        const distance = Math.hypot(x - pos.x, z - pos.z);
        options.push({x, z, distance, yaw: Math.atan2(-dir * dx, -dir * dz)});
      }
      options.sort((a,b) => a.distance - b.distance);
      const spot = options.find(s => this.clearFootprint(s.x,s.z,s.yaw) && !this.nearTraffic(s.x,s.z));
      if (!spot) return false;
      this.place(this.car, spot.x, spot.z, spot.yaw);
    }
    this.driving = true;
    this.car.visible = true;
    this.speed = 0;
    this.syncDriver(player);
    return true;
  }

  leave(player) {
    if (Math.abs(this.speed) > 1.5) return false;
    const {x,z} = this.car.position, yaw = this.car.rotation.y;
    for (const [side,end] of [[-2.7,0],[2.7,0],[0,3.8],[0,-3.8]]) {
      const px = x + Math.cos(yaw)*side + Math.sin(yaw)*end;
      const pz = z - Math.sin(yaw)*side + Math.cos(yaw)*end;
      const check = this.collision.resolveCircle(px,pz,1.8);
      if (Math.hypot(check.x-px,check.z-pz) > .01 || this.nearTraffic(px,pz)) continue;
      this.driving = false;
      this.speed = 0;
      player.teleport(px,pz,yaw);
      return true;
    }
    return false;
  }

  blocksWalker(x, z, radius) {
    const overlaps = mesh => {
      const dx = x - mesh.position.x, dz = z - mesh.position.z;
      const cosine = Math.cos(mesh.rotation.y), sine = Math.sin(mesh.rotation.y);
      const side = Math.max(0, Math.abs(dx * cosine - dz * sine) - 0.9);
      const end = Math.max(0, Math.abs(dx * sine + dz * cosine) - 1.94);
      return side * side + end * end < radius * radius;
    };
    return (this.car.visible && overlaps(this.car)) || this.traffic.some(v => overlaps(v.mesh));
  }

  nearTraffic(x,z) {
    return this.traffic.some(v => Math.hypot(v.mesh.position.x-x,v.mesh.position.z-z) < 3.7);
  }

  drive(dt, player) {
    const keys = player.keys, stick = player.touchInput;
    const axis = (pos,neg) => Number(pos.some(k=>keys.has(k))) - Number(neg.some(k=>keys.has(k)));
    const throttle = THREE.MathUtils.clamp(stick.forward + axis(['KeyW','ArrowUp'],['KeyS','ArrowDown']),-1,1);
    const steer = THREE.MathUtils.clamp(stick.right + axis(['KeyD','ArrowRight'],['KeyA','ArrowLeft']),-1,1);
    const braking = keys.has('Space') || stick.sprint;
    const target = braking ? 0 : throttle * (throttle >= 0 ? 17 : 4);
    const rate = braking || throttle*this.speed < 0 ? 12 : throttle ? 5 : 2;
    this.speed += THREE.MathUtils.clamp(target-this.speed,-rate*dt,rate*dt);
    const yaw = this.car.rotation.y - steer * this.speed / (2.65 + Math.abs(this.speed)*.27) * .57 * dt;
    const x = this.car.position.x - Math.sin(yaw)*this.speed*dt;
    const z = this.car.position.z - Math.cos(yaw)*this.speed*dt;
    if (this.clearFootprint(x,z,yaw) && !this.nearTraffic(x,z)) this.place(this.car,x,z,yaw);
    else this.speed = 0;
    this.syncDriver(player);
  }

  syncDriver(player) {
    const {x,y,z} = this.car.position, yaw = this.car.rotation.y;
    player.position.copy(this.car.position);
    player.currentSpeed = Math.abs(this.speed);
    player.yaw = yaw;
    player.avatar.visible = false;
    const hood = player.cameraMode === 'first';
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    let distance = hood ? -1.25 : 6.8;
    if (!hood) {
      for (let d=1; d<distance; d+=.4) {
        if (this.collision.isInsideAnyBuilding(x+dx*d,z+dz*d,.2)) { distance=d-.4; break; }
      }
    }
    const cx=x+dx*distance, cz=z+dz*distance;
    player.camera.position.set(cx,Math.max(y+(hood?1.38:3.3),this.terrain.getHeightAt(cx,cz)+.6),cz);
    player.camera.lookAt(x-dx*7,y+(hood?1:.8),z-dz*7);
  }

  routePose(edge, distance) {
    const dx=(edge.end[0]-edge.start[0])/edge.length, dz=(edge.end[1]-edge.start[1])/edge.length;
    return { x:edge.start[0]+dx*distance-dz*edge.width*.2,
      z:edge.start[1]+dz*distance+dx*edge.width*.2, yaw:Math.atan2(-dx,-dz) };
  }

  startTraffic(origin) {
    const candidates = Array.from(this.routes.values()).flat().filter(e=>e.length>18);
    candidates.sort((a,b)=>Math.hypot(a.start[0]-origin.x,a.start[1]-origin.z)-Math.hypot(b.start[0]-origin.x,b.start[1]-origin.z));
    const geometries = [0x367395,0xe4c577,0xafbabd].map(makeCarGeometry);
    for (const edge of candidates) {
      const d=edge.length*.5, p=this.routePose(edge,d);
      if (!this.clearFootprint(p.x,p.z,p.yaw) || Math.hypot(p.x-origin.x,p.z-origin.z)<18 ||
        this.traffic.some(v=>Math.hypot(v.mesh.position.x-p.x,v.mesh.position.z-p.z)<38)) continue;
      const mesh=new THREE.Mesh(geometries[this.traffic.length%3],this.material);
      mesh.castShadow=true;
      this.place(mesh,p.x,p.z,p.yaw);
      this.scene.add(mesh);
      this.traffic.push({edge,d,mesh});
      if (this.traffic.length===8) break;
    }
  }

  updateTraffic(dt, player) {
    for (const v of this.traffic) {
      let edge=v.edge, d=v.d+dt*Math.min(7,edge.speed/3.6);
      if (d>=edge.length) {
        const exits=this.routes.get(edge.to) || [];
        const forward=exits.filter(e=>e.to!==edge.from);
        const choices=forward.length?forward:exits;
        if (!choices.length) continue;
        d-=edge.length;
        edge=choices[Math.floor(Math.random()*choices.length)];
      }
      const p=this.routePose(edge,d);
      const other=this.car.position;
      const blocked=(x,z,r)=>Math.hypot(x-p.x,z-p.z)<r;
      if (!this.clearFootprint(p.x,p.z,p.yaw) || blocked(player.position.x,player.position.z,3.2) ||
        (this.car.visible && blocked(other.x,other.z,4.2)) ||
        this.traffic.some(w=>w!==v && blocked(w.mesh.position.x,w.mesh.position.z,4.2))) continue;
      v.d=d; v.edge=edge;
      this.place(v.mesh,p.x,p.z,p.yaw);
    }
  }
}
