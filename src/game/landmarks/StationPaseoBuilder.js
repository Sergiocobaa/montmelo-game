import * as THREE from 'three';

/**
 * High-detail 1:1 architectural recreation of Estació de Montmeló and the adjacent
 * Paseo peatonal (over the buried Rodalies R2/R8 tracks), faithfully matching
 * real-world Montmeló geometry (Carrer Primer de Maig, Carrer Lluís Companys,
 * Cafeteria l'Estació terrace, granite steps, sloped grass embankment, UFO streetlamps,
 * and Estació Vella along the promenade).
 */
export class StationPaseoBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;

    // Exact OSM footprint of Estació de Montmeló (way 352770879) in world meters
    this.stationFootprint = [
      [-197.86, 176.42], // NE (by Lluís Companys & green technical box)
      [-189.90, 194.43], // SE (Cafeteria corner)
      [-251.82, 221.58], // SW (dramatic slanted glass corner)
      [-259.78, 203.57], // NW (back toward brick blocks)
    ];

    // Local orthogonal frame aligned exactly with the Station & Paseo corridor:
    // +U = East-Northeast along the station & paseo toward Estació Vella
    // +V = South-Southeast facing Carrer Primer de Maig
    const dx = -197.86 - -259.78;
    const dz = 176.42 - 203.57;
    const lenU = Math.hypot(dx, dz); // 67.61 m
    this.ux = dx / lenU; // ~0.9158
    this.uz = dz / lenU; // ~-0.4016
    this.vx = -this.uz;  // ~0.4016 (points SSE toward Primer de Maig)
    this.vz = this.ux;   // ~0.9158
    this.stationLength = lenU; // 67.6m
    this.stationDepth = Math.hypot(-251.82 - -259.78, 221.58 - 203.57); // 19.68m

    // Center of Station building in world (x, z)
    this.cx = (-197.86 + -189.90 + -251.82 + -259.78) * 0.25; // -224.84
    this.cz = (176.42 + 194.43 + 221.58 + 203.57) * 0.25;    // 199.00

    // Rotation around Y so local +X aligns with +U (ENE) and local +Z aligns with +V (SSE)
    // In Three.js: rotateY(theta) maps local (1,0,0) -> (cos(theta), 0, -sin(theta))
    // So cos(theta) = ux, -sin(theta) = uz => theta = atan2(-uz, ux)
    this.corridorAngle = Math.atan2(-this.uz, this.ux);

    this.lampBulbs = [];
    this.glassGlowMats = [];
  }

  /**
   * Converts corridor-local (u, v) relative to Station center into world (x, z).
   */
  toWorld(u, v) {
    return [
      this.cx + this.ux * u + this.vx * v,
      this.cz + this.uz * u + this.vz * v,
    ];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  build() {
    // Register station building footprint in CollisionSystem so player collides cleanly with glass walls
    this._registerStationCollision();

    // Base elevation at the station plaza
    const stationY = this._h(this.cx, this.cz);

    this._buildStationPavilion(stationY);
    this._buildWestPlazaAndPergolas(stationY);
    this._buildStationEsplanadeAndGrassSlope(stationY);
    this._buildCafeteriaTerrace(stationY);
    this._buildLluisCompanysCrossingAndBollards(stationY);
    this._buildPaseoPromenade(stationY);
    this._buildEstacioJoveCourtyard();
    this._buildStationDirtParkingLots();
    this._buildLlosaEastPlaza();
  }

  // =========================================================================
  // 6B. ESTACIÓ JOVE: coral-pink 2-storey building in a sunken courtyard BELOW La Llosa,
  //     rainbow stair, white retaining walls, glass lift, sand square with stepped seating
  // =========================================================================
  _addPolyCollider(id, uvPoints) {
    if (!this.collision) return;
    const p = uvPoints.map(([u, v]) => this.toWorld(u, v));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of p) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const c = { id, p, bb: [minX, minZ, maxX, maxZ] };
    this.collision.buildings.push(c);
    const cs = this.collision.cellSize;
    for (let gx = Math.floor(minX / cs); gx <= Math.floor(maxX / cs); gx++) {
      for (let gz = Math.floor(minZ / cs); gz <= Math.floor(maxZ / cs); gz++) {
        const key = `${gx},${gz}`;
        let bucket = this.collision.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.collision.grid.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }

  _addWallCollider(id, u0, v0, u1, v1) {
    this._addPolyCollider(id, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  }

  _createJoveFacadeTexture() {
    const W = 1100, H = 410;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d96a5d';
    ctx.fillRect(0, 0, W, H);
    // subtle plaster mottling
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(${255},${220},${200},${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 40, 12);
    }
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, W, 26); // cornice
    ctx.fillRect(0, 196, W, 14); // string course between floors
    ctx.fillRect(0, 352, W, 58); // white plinth
    ctx.fillRect(0, 0, 26, H); // corner pilasters
    ctx.fillRect(W - 26, 0, 26, H);
    const arch = (cx, top, w, h, glass = '#2d3036', door = false) => {
      ctx.fillStyle = '#f3efe6';
      ctx.beginPath();
      ctx.rect(cx - w / 2 - 12, top + w / 2, w + 24, h - w / 2);
      ctx.arc(cx, top + w / 2, w / 2 + 12, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.rect(cx - w / 2, top + w / 2, w, h - w / 2);
      ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#f3efe6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(cx, top + h);
      ctx.moveTo(cx - w / 2, top + h * 0.55);
      ctx.lineTo(cx + w / 2, top + h * 0.55);
      ctx.stroke();
    };
    for (const x of [130, 330, 555, 780, 970]) arch(x, 232, 70, 112); // upper floor
    for (const x of [130, 330, 780, 970]) arch(x, 52, 70, 120, '#26282c'); // ground floor windows
    // ground-floor central door (wood, wider)
    ctx.fillStyle = '#f3efe6';
    ctx.beginPath();
    ctx.rect(555 - 56, 98, 112, 94);
    ctx.arc(555, 98, 56, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#4a3326';
    ctx.beginPath();
    ctx.rect(555 - 44, 98, 88, 94);
    ctx.arc(555, 98, 44, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(555 - 40, 110, 36, 80);
    const tex = new THREE.CanvasTexture(c);
    // canvas y=0 is top; flip so ground floor (bottom of facade) is at the bottom of the box face
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _createJoveGableTexture() {
    const W = 520, H = 410;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d96a5d';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, W, 26);   // cornice
    ctx.fillRect(0, 196, W, 14); // mid belt course
    ctx.fillRect(0, 352, W, 58); // white plinth
    ctx.fillRect(0, 0, 26, H);
    ctx.fillRect(W - 26, 0, 26, H);
    // Upper twin arched window (Photo 4!)
    const drawArch = (cx, top, w, h) => {
      ctx.fillStyle = '#f3efe6';
      ctx.beginPath();
      ctx.rect(cx - w / 2 - 12, top + w / 2, w + 24, h - w / 2);
      ctx.arc(cx, top + w / 2, w / 2 + 12, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#262b33';
      ctx.beginPath();
      ctx.rect(cx - w / 2, top + w / 2, w, h - w / 2);
      ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#f3efe6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(cx, top + h);
      ctx.stroke();
    };
    drawArch(W * 0.5, 56, 86, 118);  // upper center twin window
    drawArch(W * 0.5, 224, 96, 130); // lower center arched entrance/window
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _buildEstacioJoveCourtyard() {
    const terr = this.terrain;
    if (!terr || terr.jovePitFloor === undefined) {
      this._buildEstacioVellaHero();
      return;
    }
    const floorY = terr.jovePitFloor;
    const U0 = 121, U1 = 176, V0 = -32.0, V1 = -1.8;
    const A = [148, -12]; // anchor (u, v) of the local group
    const [ax, az] = this.toWorld(A[0], A[1]);
    const root = new THREE.Group();
    root.position.set(ax, floorY, az);
    root.rotation.y = this.corridorAngle;
    this.scene.add(root);
    const lp = (u, v) => [u - A[0], v - A[1]];
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const box = (w, h, d, m, u, y, v, parent = root) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      const [lx, lz] = lp(u, v);
      mesh.position.set(lx, y, lz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const deckAt = (u) => {
      const [x, z] = this.toWorld(u, 0);
      return this._h(x, z) + 0.62 - floorY;
    };
    const white = mat(0xf1eee6, 0.8);
    const coral = mat(0xd96a5d, 0.85);

    // A) Courtyard pedestrian paving + STRAIGHT descending Passeig de Miquel Biada road ending right at the sand ("la tierra")!
    const floorTex = this._createLargeConcreteTileTexture();
    floorTex.repeat.set(10, 5);
    const flat = (w, d, m, u, y, v) => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      g.rotation.x = -Math.PI / 2;
      const [lx, lz] = lp(u, v);
      g.position.set(lx, y, lz);
      g.receiveShadow = true;
      root.add(g);
    };
    const drapedRect = (u0, u1, v0, v1, lift, material, step = 2.5) => {
      const nu = Math.max(1, Math.ceil((u1 - u0) / step));
      const nv = Math.max(1, Math.ceil((v1 - v0) / step));
      const pos = [];
      const uvs = [];
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const uu = u0 + ((u1 - u0) * i) / nu;
          const vv = v0 + ((v1 - v0) * j) / nv;
          const [wx, wz] = this.toWorld(uu, vv);
          pos.push(wx, this._h(wx, wz) + lift, wz);
          uvs.push(i / nu, j / nv);
        }
      }
      const idx = [];
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const a = i * (nv + 1) + j;
          const b = a + 1;
          const d = (i + 1) * (nv + 1) + j;
          const c = d + 1;
          idx.push(a, b, c, a, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    const swMat = mat(0xd8d3c8, 0.88);
    const asphaltMat = mat(0x2c323b, 0.9);
    // Flat sidewalks flanking BOTH sides of the straight descending Passeig de Miquel Biada road
    // (North sidewalk starts at u = 97.5 cleanly EAST of Carrer de Girona's mouth so it never overlaps Girona's asphalt!)
    drapedRect(97.5, 153.5, -35.2, -24.3, 0.17, swMat);
    drapedRect(88.5, 121.5, -18.7, -14.6, 0.17, swMat);
    // 100% STRAIGHT asphalt road (u = 89.5 .. 152.2, v = -24.5 .. -18.5), parallel to Estació Jove & La Llosa,
    // descending smoothly down the ramp and ending squarely right where the sandy amphitheater earth ("la tierra") begins!
    drapedRect(89.5, 152.2, -24.5, -18.5, 0.22, asphaltMat);

    // Courtyard tiled floor around Estació Jove (south & sides)
    flat(U1 - U0 + 1, 17.0, new THREE.MeshStandardMaterial({ map: floorTex, color: 0xc9c6bd, roughness: 0.9 }), (U0 + U1) / 2, 0.08, -10.2);
    // Warm sandy amphitheater plaza ("la tierra") starting right at the end of the asphalt (u = 152.2 .. 170.5)!
    flat(18.5, 24.0, mat(0xcdb185, 0.98), 161.4, 0.16, -14.2);

    // Crisp granite curb + black bollards right at u = 152.2 marking the clean end of the road where the sand starts!
    box(0.32, 0.24, 6.4, mat(0xbab5aa, 0.82), 152.2, 0.14, -21.5);
    const bollardMat = mat(0x24282d, 0.5, { metalness: 0.45 });
    for (let bv = -24.2; bv <= -18.6; bv += 1.4) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8), bollardMat);
      const [lx, lz] = lp(152.2, bv);
      bol.position.set(lx, 0.5, lz);
      bol.castShadow = true;
      root.add(bol);
    }

    // White zebra crosswalk centered cleanly across the straight asphalt right before Estació Jove (exact Photo 4!)
    const whitePaint = mat(0xf4f7fb, 0.65);
    for (let k = 0; k < 5; k++) {
      drapedRect(117.4, 120.2, -24.0 + k * 1.15, -24.0 + k * 1.15 + 0.58, 0.25, whitePaint, 2.0);
    }

    // B) White retaining walls ONLY separating elevated La Llosa from the sunken street & courtyard!
    //    (NO north wall — Passeig de Miquel Biada is 100% open at Estació Jove level!)
    const wallTop = (u, off = 0.95) => deckAt(u) + off;
    const southSeg = (u0, u1) => {
      const um = (u0 + u1) / 2;
      box(u1 - u0, wallTop(um) + 0.3, 0.45, white, um, (wallTop(um) - 0.3) / 2, -1.85);
      box(u1 - u0 + 0.1, 0.1, 0.6, mat(0xdedad0), um, wallTop(um) + 0.05, -1.85);
    };
    southSeg(U0 - 0.5, 133.2);
    southSeg(138.8, U1 + 1);
    // West retaining wall ONLY along the elevated La Llosa slab (v = -14.8..-1.8, leaving Passeig de Miquel Biada OPEN!)
    const wTop = wallTop(U0);
    box(0.55, wTop + 0.3, 13.4, white, U0 - 0.25, (wTop - 0.3) / 2, -8.3);
    box(0.68, 0.1, 13.6, mat(0xdedad0), U0 - 0.25, wTop + 0.05, -8.3);
    // North retaining wall of La Llosa's West Extension running beside the descending Passeig de Miquel Biada ramp (u = 88.6..121, v = -14.8, Photos 3 & 4!)
    const rampWallLen = 32.4;
    const rwMidU = U0 - rampWallLen * 0.5;
    box(rampWallLen, wTop + 0.3, 0.5, white, rwMidU, (wTop - 0.3) / 2, -14.8);
    box(rampWallLen + 0.1, 0.1, 0.65, mat(0xdedad0), rwMidU, wTop + 0.05, -14.8);

    // Colliders only on actual retaining walls (north street side & east amphitheater gradas remain walkable!)
    this._addWallCollider('jove_wall_s1', U0 - 0.5, -2.1, 133.2, -1.6);
    this._addWallCollider('jove_wall_s2', 138.8, -2.1, U1 + 1, -1.6);
    this._addWallCollider('jove_wall_w', U0 - 0.6, -15.0, U0 + 0.1, -1.6);
    this._addWallCollider('jove_wall_ramp_s', U0 - rampWallLen, -15.1, U0, -14.5);

    // C) Rainbow stair (5.2 m wide) from the paseo down to the building entrance
    const deckRel = deckAt(136);
    const rainbow = [0xd35a5a, 0xe8934a, 0xe6cf5a, 0x6fbf73, 0x5b9fd6, 0x8e6fc4];
    const stepsN = 12;
    const run = 3.85 / stepsN;
    for (let i = 0; i < stepsN - 1; i++) {
      const topY = (deckRel * (stepsN - 1 - i)) / stepsN;
      const col = new THREE.Color(rainbow[Math.min(5, Math.floor((i * 6) / (stepsN - 1)))]).lerp(new THREE.Color(0xe8e4dc), 0.35);
      box(5.2, topY, run, mat(col.getHex(), 0.85), 136, topY / 2, -1.65 - run * (i + 0.5));
    }
    for (const su of [133.05, 138.95]) {
      const Ls = Math.hypot(3.85, deckRel);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, Ls), white);
      const [lx, lz] = lp(su, -1.65 - 1.925);
      rail.position.set(lx, deckRel / 2 + 0.35, lz);
      rail.rotation.x = -Math.atan2(deckRel, 3.85);
      rail.castShadow = true;
      root.add(rail);
    }
    this._addWallCollider('jove_stair_w', 132.9, -5.7, 133.2, -1.6);
    this._addWallCollider('jove_stair_e', 138.8, -5.7, 139.1, -1.6);

    // D) The Estació Jove building (coral stucco + white trims & arched windows on ALL 4 facades!)
    const bu = 136, bv = -12.3, BL = 22.2, BD = 10.4, BH = 8.2;
    const facadeMat = new THREE.MeshStandardMaterial({ map: this._createJoveFacadeTexture(), roughness: 0.85 });
    const gableMat = new THREE.MeshStandardMaterial({ map: this._createJoveGableTexture(), roughness: 0.85 });
    const faces = [gableMat, gableMat, mat(0xa39d93, 0.9), coral, facadeMat, facadeMat];
    const body = new THREE.Mesh(new THREE.BoxGeometry(BL, BH, BD), faces);
    {
      const [lx, lz] = lp(bu, bv);
      body.position.set(lx, BH / 2, lz);
    }
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);
    // flat roof with raised white parapet + cornice
    box(BL + 0.8, 0.55, BD + 0.8, white, bu, BH + 0.1, bv);
    box(BL - 0.4, 0.15, BD - 0.4, mat(0x8e8a82, 0.95), bu, BH + 0.45, bv);
    box(5.4, 1.0, 4.0, white, bu - 2, BH + 1.0, bv - 1);
    box(2.4, 0.9, 2.2, white, bu + 5, BH + 0.95, bv - 2);
    // plinth
    box(BL + 0.3, 0.9, BD + 0.3, white, bu, 0.45, bv);
    // first-floor terrace bay at the west front corner
    const bayU = 127, bayV = -5.4;
    box(4.6, 3.6, 3.4, coral, bayU, 1.8, bayV);
    box(5.0, 0.3, 3.8, white, bayU, 3.75, bayV);
    for (let k = -2.2; k <= 2.2; k += 0.45) {
      box(0.08, 0.8, 0.08, white, bayU + k, 4.3, bayV + 1.8);
    }
    box(5.0, 0.1, 0.1, white, bayU, 4.7, bayV + 1.8);
    for (let k = -1.5; k <= 1.5; k += 0.45) {
      box(0.08, 0.8, 0.08, white, bayU + 2.3, 4.3, bayV + k);
    }
    this._addWallCollider('jove_building', bu - BL / 2, bv - BD / 2, bu + BL / 2, bv + BD / 2);
    this._addWallCollider('jove_bay', bayU - 2.3, bayV - 1.7, bayU + 2.3, bayV + 1.7);

    // E) Dark glass lift tower beside the building (rises above La Llosa deck)
    const liftH = deckAt(149.5) + 3.6;
    box(2.3, liftH, 2.3, mat(0x2f3d4a, 0.25, { metalness: 0.5 }), 150.2, liftH / 2, -7.2);
    box(2.5, 0.25, 2.5, mat(0x6b7580, 0.6), 150.2, liftH + 0.1, -7.2);
    this._addWallCollider('jove_lift', 149, -8.4, 151.4, -6);

    // F) Walkable stepped white amphitheater seating ("gradas") closing the East end of the sand square (u = 169.5..176.5)
    const sTop = [0.45, 0.9, 1.35, 1.8, 2.2];
    for (let k = 0; k < 5; k++) {
      const uStart = 169.5 + 1.35 * k;
      box(U1 + 0.5 - uStart, sTop[k], 19.5, white, (uStart + U1 + 0.5) / 2, sTop[k] / 2, -13.5);
    }

    // G) Straight row of lush green trees neatly planted on the North sidewalk (v = -26.4), terrain-following on the ramp!
    const trunkMat = mat(0x6e5640, 0.95);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f7d34, roughness: 0.92, flatShading: true });
    for (const [u, v] of [
      [104, -26.4], [112, -26.4], [120, -26.4], [128, -26.4], [136, -26.4], [144, -26.4],
      [154, -27.2], [162, -27.2], [168, -27.2],
    ]) {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.6, 6), trunkMat);
      trunk.position.y = 1.8;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.25, 0), leafMat);
      crown.position.y = 4.6;
      crown.scale.set(1.12, 0.92, 1.12);
      crown.castShadow = true;
      t.add(trunk, crown);
      const [wx, wz] = this.toWorld(u, v);
      t.position.set(wx, this._h(wx, wz) + 0.14, wz);
      this.scene.add(t);
    }
    // White terrace umbrellas along the north pedestrian plaza beside Estació Jove (Photo 4!)
    const umbMat = mat(0xf8fafc, 0.72, { side: THREE.DoubleSide });
    for (const [uu, uv] of [[150.0, -28.0], [153.5, -28.0]]) {
      const umb = new THREE.Group();
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), mat(0x64748b, 0.4));
      p.position.y = 1.3;
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.55, 6), umbMat);
      top.position.y = 2.65;
      umb.add(p, top);
      const [lx, lz] = lp(uu, uv);
      umb.position.set(lx, 0, lz);
      root.add(umb);
    }
    const wood = mat(0x8b5a36, 0.8);
    for (const u of [157, 164]) {
      box(2.2, 0.1, 0.5, wood, u, 0.5, -26.8);
      box(2.2, 0.35, 0.07, wood, u, 0.8, -27.1);
    }
  }


  // =========================================================================
  // 6C. TWO STATION PARKING LOTS ("DESCAMPADOS DE TIERRA"):
  //     1) Dirt parking lot north of La Llosa between Carrer Lluís Companys & Carrer de Girona
  //        (u = 52.5..88.5, v = -37.6..-15.0) with low retaining walls, hedges, corner tree,
  //        recycling bins on La Llosa, raised concrete ventilation hatch & 2 rows of parked cars!
  //     2) Long commuter parking lot directly BEHIND (North of) Estació de Montmeló
  //        (u = -38.0..41.0, v = -28.0..-11.0) between the glass station and the red-brick blocks,
  //        with white parking bay stripes, hedges, curbs & 2 long rows of parked commuter cars!
  // =========================================================================
  _buildStationDirtParkingLots() {
    const mat = (c, r = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const dirtMat = new THREE.MeshStandardMaterial({
      map: this._createDirtLotTexture('#ccb796', '#b89f7c'),
      roughness: 0.96,
    });
    const backLotMat = new THREE.MeshStandardMaterial({
      map: this._createDirtLotTexture('#c4b9a6', '#ada08c'),
      roughness: 0.94,
    });
    const whiteWallMat = mat(0xefece4, 0.82);
    const weatheredWallMat = mat(0xb5a894, 0.92);
    const curbMat = mat(0xc7c2b8, 0.86);
    const hedgeMat = mat(0x3f6b31, 0.94, { flatShading: true });
    const trunkMat = mat(0x694e38, 0.95);
    const leafMat = mat(0x4d7b34, 0.92, { flatShading: true });

    const drapedRect = (u0, u1, v0, v1, lift, material, step = 4.0) => {
      const nu = Math.max(1, Math.ceil((u1 - u0) / step));
      const nv = Math.max(1, Math.ceil((v1 - v0) / step));
      const pos = [];
      const uvs = [];
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const uu = u0 + ((u1 - u0) * i) / nu;
          const vv = v0 + ((v1 - v0) * j) / nv;
          const [wx, wz] = this.toWorld(uu, vv);
          pos.push(wx, this._h(wx, wz) + lift, wz);
          uvs.push((uu - u0) * 0.12, (vv - v0) * 0.12);
        }
      }
      const idx = [];
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const a = i * (nv + 1) + j;
          const b = a + 1;
          const d = (i + 1) * (nv + 1) + j;
          const c = d + 1;
          idx.push(a, b, c, a, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    const place = (obj, u, v, lift = 0.16, extraYaw = 0) => {
      const [wx, wz] = this.toWorld(u, v);
      obj.position.set(wx, this._h(wx, wz) + lift, wz);
      obj.rotation.y = this.corridorAngle + extraYaw;
      this.scene.add(obj);
      return obj;
    };

    // Helper: terrain-following segmented fence/curb along any (u0,v0)->(u1,v1) line so it NEVER floats on slopes!
    const wireMeshTex = this._createWireMeshFenceTexture();
    const wireMeshMat = new THREE.MeshStandardMaterial({
      map: wireMeshTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.55,
      metalness: 0.5,
      side: THREE.DoubleSide,
    });
    const darkSlatTex = this._createDarkSlatFenceTexture();
    const darkSlatMat = new THREE.MeshStandardMaterial({
      map: darkSlatTex,
      roughness: 0.52,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    const galvPostMat = mat(0x9ca3af, 0.45, { metalness: 0.65 });
    const darkMetalMat = mat(0x33383e, 0.48, { metalness: 0.5 });

    const buildDrapedFence = (u0, v0, u1, v1, opts = {}) => {
      const {
        curbH = 0.55,
        fenceH = 1.25,
        step = 2.8,
        fenceMat = wireMeshMat,
        postMat = galvPostMat,
        curbColorMat = curbMat,
        lift = 0.14,
      } = opts;
      const totalLen = Math.hypot(u1 - u0, v1 - v0);
      const segs = Math.max(1, Math.ceil(totalLen / step));
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const ua = u0 + (u1 - u0) * t0;
        const va = v0 + (v1 - v0) * t0;
        const ub = u0 + (u1 - u0) * t1;
        const vb = v0 + (v1 - v0) * t1;
        const [xa, za] = this.toWorld(ua, va);
        const [xb, zb] = this.toWorld(ub, vb);
        const ya = this._h(xa, za) + lift;
        const yb = this._h(xb, zb) + lift;
        const segLen = Math.hypot(xb - xa, zb - za);
        const yaw = Math.atan2(-(zb - za), xb - xa);
        const midX = (xa + xb) * 0.5;
        const midZ = (za + zb) * 0.5;
        const midY = (ya + yb) * 0.5;
        const slope = Math.atan2(yb - ya, segLen);

        const seg = new THREE.Group();
        seg.position.set(midX, midY, midZ);
        seg.rotation.y = yaw;

        if (curbH > 0) {
          // Deep skirt (-0.4m) so curb hugs uneven terrain with zero gap!
          const cMesh = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.06, curbH + 0.45, 0.24), curbColorMat);
          cMesh.position.y = (curbH - 0.45) * 0.5;
          cMesh.rotation.z = slope;
          cMesh.castShadow = true;
          cMesh.receiveShadow = true;
          seg.add(cMesh);
        }
        if (fenceH > 0) {
          const fMesh = new THREE.Mesh(new THREE.BoxGeometry(segLen, fenceH, 0.05), fenceMat);
          fMesh.position.y = curbH + fenceH * 0.5;
          fMesh.rotation.z = slope;
          seg.add(fMesh);
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.05, 0.07), postMat);
          topRail.position.y = curbH + fenceH;
          topRail.rotation.z = slope;
          seg.add(topRail);
        }
        // Vertical post at start of segment
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, curbH + fenceH + 0.1, 0.07), postMat);
        post.position.set(-segLen * 0.5, (ya - midY) + (curbH + fenceH) * 0.5, 0);
        seg.add(post);
        if (i === segs - 1) {
          const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.07, curbH + fenceH + 0.1, 0.07), postMat);
          endPost.position.set(segLen * 0.5, (yb - midY) + (curbH + fenceH) * 0.5, 0);
          seg.add(endPost);
        }
        this.scene.add(seg);
      }
    };

    // =====================================================================
    // A) DESCAMPADO #1: East of Carrer Lluís Companys, North of La Llosa, West of diagonal Carrer de Girona!
    //    Exact trapezoid footprint: West u=52.4, North v=-37.6 (u=52.4..82.4), South v=-15.0 (u=52.4..88.6)
    //    so Carrer de Girona stays 100% clear (exact Photo 2!)
    // =====================================================================
    {
      const vMin = -37.6, vMax = -15.0, uWest = 52.4, uEastN = 82.4, uEastS = 88.6;
      const nu = 10, nv = 8;
      const pos = [], uvs = [], idx = [];
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const tv = j / nv;
          const vv = vMin + (vMax - vMin) * tv;
          const uEast = uEastN + (uEastS - uEastN) * tv;
          const uu = uWest + (uEast - uWest) * (i / nu);
          const [wx, wz] = this.toWorld(uu, vv);
          pos.push(wx, this._h(wx, wz) + 0.27, wz);
          uvs.push((uu - uWest) * 0.12, (vv - vMin) * 0.12);
        }
      }
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const a = i * (nv + 1) + j;
          const b = a + 1;
          const d = (i + 1) * (nv + 1) + j;
          const c = d + 1;
          idx.push(a, b, c, a, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, dirtMat);
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // 1) West fence along Carrer de Lluís Companys (Photos 3 & 4 left!):
    //    Low concrete wall + galvanized wire-mesh fence, with open car entrance at v = -32.2..-27.2
    buildDrapedFence(52.4, -27.2, 52.4, -15.0, { curbH: 0.58, fenceH: 1.25, step: 2.5 });
    buildDrapedFence(52.4, -37.5, 52.4, -32.2, { curbH: 0.58, fenceH: 1.25, step: 2.6 });
    this._addWallCollider('descampado1_west_s', 52.2, -27.2, 52.6, -14.8);
    this._addWallCollider('descampado1_west_n', 52.2, -37.6, 52.6, -32.2);

    // Iconic SW corner street furniture on Carrer de Lluís Companys (exact Photos 3 & 4!):
    // Blue pedestrian crossing sign + round convex traffic mirror
    {
      const pedSign = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.55, 8), galvPostMat);
      pole.position.y = 1.28;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.06),
        new THREE.MeshStandardMaterial({ map: this._createBlueCrosswalkSignTexture(), roughness: 0.45 })
      );
      board.position.y = 2.38;
      pedSign.add(pole, board);
      place(pedSign, 52.2, -15.1, 0.22);

      const mirror = new THREE.Group();
      const mPole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.45, 8), galvPostMat);
      mPole.position.y = 1.22;
      const mRim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 16), mat(0xe5e7eb, 0.5));
      mRim.rotation.z = Math.PI / 2;
      mRim.position.y = 2.25;
      const mGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.11, 16), mat(0xb8c7d9, 0.12, { metalness: 0.85 }));
      mGlass.rotation.z = Math.PI / 2;
      mGlass.position.y = 2.25;
      mirror.add(mPole, mRim, mGlass);
      place(mirror, 52.2, -21.2, 0.22);
    }

    // 2) South wire-mesh fence separating Descampado #1 from La Llosa (exact Photo 4 — NO floating white wall!)
    buildDrapedFence(52.4, -15.0, 88.6, -15.0, { curbH: 0.22, fenceH: 1.45, step: 3.0 });
    this._addWallCollider('descampado1_south_fence', 52.4, -15.2, 88.6, -14.8);

    // Tall lush trees & wild scrub bushes right along the wire-mesh fence facing La Llosa (exact Photos 3 & 4!)
    const addBushyTree = (tu, tv, trunkH, crownR, leafColor = 0x487532) => {
      const ct = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, trunkH, 7), trunkMat);
      tr.position.y = trunkH * 0.5;
      const lMat = mat(leafColor, 0.92, { flatShading: true });
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(crownR, 1), lMat);
      c1.position.y = trunkH + crownR * 0.55;
      c1.scale.set(1.08, 1.15, 1.05);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(crownR * 0.72, 1), lMat);
      c2.position.set(crownR * 0.4, trunkH * 0.85, -crownR * 0.25);
      c2.castShadow = true;
      ct.add(tr, c1, c2);
      place(ct, tu, tv, 0.2);
    };
    addBushyTree(56.8, -15.6, 3.6, 3.3, 0x3f6e2d); // Iconic big lush tree at the SW corner (Photos 3 & 4!)
    addBushyTree(68.5, -15.8, 2.8, 2.3, 0x4c7c35); // Mid-fence tree (Photo 4 right!)
    addBushyTree(85.2, -16.8, 3.4, 3.0, 0x457330); // East corner tree behind the Girona wall (Photo 2 center!)

    // Wild low bushes tucked against the wire fence (Photo 3 & 4!)
    for (const bu of [54.2, 60.5, 63.8, 72.5, 76.5, 80.5]) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), hedgeMat);
      b.scale.set(1.4, 0.85, 0.95);
      b.position.y = 0.58;
      b.castShadow = true;
      place(new THREE.Group().add(b), bu, -15.6, 0.22);
    }

    // 3) East terrain-following weathered concrete block wall running DIAGONALLY along Carrer de Girona's West sidewalk
    //    (82.4, -37.6) -> (88.6, -15.0) so Carrer de Girona stays 100% open & matches real Photo 2!
    buildDrapedFence(82.4, -37.6, 88.6, -15.0, {
      curbH: 1.65,
      fenceH: 0,
      step: 2.8,
      curbColorMat: weatheredWallMat,
      postMat: weatheredWallMat,
      lift: 0.16,
    });
    this._addPolyCollider('descampado1_east_wall', [
      [82.1, -37.6], [82.7, -37.6], [88.9, -15.0], [88.3, -15.0],
    ]);

    // 4) North low curb + fence against the cream-yellow apartment block (stops cleanly at u = 82.4 before Girona!)
    buildDrapedFence(52.8, -37.6, 82.4, -37.6, {
      curbH: 0.5,
      fenceH: 0.85,
      step: 3.5,
      curbColorMat: weatheredWallMat,
    });

    // 2 Recycling bins perched on top of La Llosa right by the fence (visible in Photo 1 & 2!)
    {
      const binMat = mat(0x64748b, 0.72);
      const lids = [0xeab308, 0x2563eb];
      for (let i = 0; i < 2; i++) {
        const bg = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 1.05), binMat);
        body.position.y = 0.62;
        body.castShadow = true;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 1.02), mat(lids[i], 0.6));
        lid.position.y = 1.3;
        bg.add(body, lid);
        place(bg, 68.5 + i * 1.8, -13.4, 0.64);
      }
    }

    // Square raised concrete ventilation hatch platform on La Llosa right near Lluís Companys (Photo 1 bottom-right & Photo 2!)
    {
      const hatch = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.34, 8.8), mat(0x9ea5ae, 0.82));
      rim.position.y = 0.17;
      rim.castShadow = true;
      rim.receiveShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.38, 8.0), mat(0xd8d2c5, 0.86));
      top.position.y = 0.19;
      top.receiveShadow = true;
      hatch.add(rim, top);
      place(hatch, 64.5, 2.2, 0.62);
    }

    // Two rows of parked 3D cars inside Descampado #1 (exact Photo 1 & Photo 2!)
    const lot1SouthCars = [
      [56.5, -19.2, 0x23272e],
      [60.0, -19.3, 0x8b939e],
      [63.8, -19.1, 0x5c738a],
      [67.2, -19.2, 0xb8bec7],
      [70.6, -19.3, 0xf1f5f9],
      [74.2, -19.1, 0x475569],
      [81.0, -19.5, 0xc83232],
      [84.2, -19.3, 0x64748b],
    ];
    for (const [cu, cv, col] of lot1SouthCars) {
      place(this._createParkedCar(col), cu, cv, 0.28, Math.PI * 0.5 + ((cu * 7) % 5 - 2) * 0.03);
    }
    const lot1NorthCars = [
      [56.8, -34.2, 0xb92b2b],
      [60.2, -34.1, 0x6b7280],
      [63.6, -34.3, 0xe2e8f0],
      [67.0, -34.1, 0x2d4f82],
      [70.4, -34.2, 0xf8fafc],
      [74.0, -34.1, 0xc43131],
      [78.2, -34.0, 0x737a84],
    ];
    for (const [cu, cv, col] of lot1NorthCars) {
      place(this._createParkedCar(col), cu, cv, 0.28, -Math.PI * 0.5 + ((cu * 5) % 5 - 2) * 0.03);
    }

    // =====================================================================
    // B) DESCAMPADO / PARKING #2: Directly BEHIND (North of) Estació de Montmeló (Photo 2!)
    //    Enclosed along Carrer de Lluís Companys by the exact dark-grey vertical slat fence
    //    on a concrete base + wide solid dark-grey metal sliding gate + purple-leaf trees!
    // =====================================================================
    drapedRect(-38.0, 41.2, -28.0, -11.0, 0.24, backLotMat, 3.5);

    // Subtle white painted perpendicular parking bay divider stripes on both rows
    const lineMat = mat(0xe8edf2, 0.72);
    for (let bu = -35.0; bu <= 38.0; bu += 3.1) {
      drapedRect(bu - 0.07, bu + 0.07, -15.8, -11.4, 0.265, lineMat, 4.0);
      drapedRect(bu - 0.07, bu + 0.07, -27.4, -23.0, 0.265, lineMat, 4.0);
    }

    // East perimeter along Carrer de Lluís Companys (u = 41.2, exact Photo 2!):
    // South dark vertical-slat fence (v = -16.2..-11.0) + Solid dark-grey sliding gate (v = -22.2..-16.2)
    // + North dark vertical-slat fence (v = -28.0..-22.2)
    buildDrapedFence(41.2, -16.2, 41.2, -11.0, {
      curbH: 0.65,
      fenceH: 1.5,
      step: 2.6,
      fenceMat: darkSlatMat,
      postMat: darkMetalMat,
      lift: 0.2,
    });
    buildDrapedFence(41.2, -28.0, 41.2, -22.2, {
      curbH: 0.65,
      fenceH: 1.5,
      step: 2.9,
      fenceMat: darkSlatMat,
      postMat: darkMetalMat,
      lift: 0.2,
    });
    // Solid dark-grey sliding metal vehicle gate in the center (exact Photo 2!)
    {
      const gateGroup = new THREE.Group();
      const gatePanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.18, 6.0), darkMetalMat);
      gatePanel.position.y = 1.09;
      gatePanel.castShadow = true;
      gatePanel.receiveShadow = true;
      // Subtle vertical panel seam lines matching Photo 2
      for (const pz of [-2.0, -0.65, 0.65, 2.0]) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.12, 0.04), mat(0x1f2328, 0.5));
        seam.position.set(0, 1.09, pz);
        gateGroup.add(seam);
      }
      gateGroup.add(gatePanel);
      place(gateGroup, 41.2, -19.2, 0.2);

      // Blue pedestrian crossing sign on the sidewalk right in front of the fence (Photo 2!)
      const pedSign2 = new THREE.Group();
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.55, 8), galvPostMat);
      p2.position.y = 1.28;
      const b2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.06),
        new THREE.MeshStandardMaterial({ map: this._createBlueCrosswalkSignTexture(), roughness: 0.45 })
      );
      b2.position.y = 2.38;
      pedSign2.add(p2, b2);
      place(pedSign2, 42.1, -15.4, 0.2);
    }
    this._addWallCollider('parking2_east_fence', 41.0, -28.0, 41.4, -11.0);

    // West & North perimeter wire/slat fences enclosing Parking #2 cleanly
    buildDrapedFence(-38.0, -28.0, -38.0, -11.0, {
      curbH: 0.55,
      fenceH: 1.45,
      step: 3.4,
      fenceMat: darkSlatMat,
      postMat: darkMetalMat,
      lift: 0.2,
    });
    buildDrapedFence(-38.0, -28.0, 41.2, -28.0, {
      curbH: 0.45,
      fenceH: 1.35,
      step: 4.5,
      fenceMat: wireMeshMat,
      postMat: darkMetalMat,
      lift: 0.2,
    });

    // Reddish-purple ornamental plum trees peeking over the right (north) side of the dark fence (exact Photo 2 right!)
    const purpleLeafMat = mat(0x5b353e, 0.9, { flatShading: true });
    for (const [pu, pv] of [[39.6, -24.2], [39.6, -26.8], [35.5, -27.2]]) {
      const pt = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.8, 6), trunkMat);
      tr.position.y = 1.4;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), purpleLeafMat);
      cr.position.y = 3.5;
      cr.scale.set(1.1, 1.0, 1.1);
      cr.castShadow = true;
      pt.add(tr, cr);
      place(pt, pu, pv, 0.2);
    }

    // Two long rows of commuter parked cars behind Estació de Montmeló (exact Photo 2 top-center!)
    const palette = [
      0xf1f5f9, 0x334155, 0xb91c1c, 0x94a3b8, 0x1e293b, 0x1d4ed8,
      0xe2e8f0, 0x475569, 0x0f766e, 0xd1d5db, 0x7f1d1d, 0x262626,
    ];
    let idxC = 0;
    for (let cu = -33.5; cu <= 36.5; cu += 3.25) {
      if (idxC % 5 !== 2) {
        place(this._createParkedCar(palette[idxC % palette.length]), cu, -13.7, 0.25, Math.PI * 0.5);
      }
      if ((idxC + 2) % 4 !== 1) {
        place(this._createParkedCar(palette[(idxC + 5) % palette.length]), cu + 0.4, -25.1, 0.25, -Math.PI * 0.5);
      }
      idxC++;
    }
  }

  _createWireMeshFenceTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 128; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createDarkSlatFenceTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f2328';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 2; x < 128; x += 12) {
      ctx.fillStyle = '#3b4046';
      ctx.fillRect(x, 0, 9, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, 2, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBlueCrosswalkSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 116, 116);
    // White triangle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 22);
    ctx.lineTo(106, 102);
    ctx.lineTo(22, 102);
    ctx.closePath();
    ctx.fill();
    // Pedestrian silhouette & stripes
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(64, 48, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(59, 56, 10, 22);
    for (let x = 36; x <= 84; x += 12) ctx.fillRect(x, 86, 8, 10);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createParkedCar(colorHex) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.45 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6 });

    // Lower body chassis (4.2m long along X, 1.78m wide along Z)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.68, 1.78), bodyMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    // Upper cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 1.56), bodyMat);
    cabin.position.set(-0.18, 1.22, 0);
    cabin.castShadow = true;
    // Windshield & side windows band
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.42, 1.6), glassMat);
    glass.position.set(-0.18, 1.2, 0);
    car.add(chassis, cabin, glass);

    // 4 wheels
    const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    wGeo.rotateX(Math.PI / 2);
    const hGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.24, 8);
    hGeo.rotateX(Math.PI / 2);
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-0.84, 0.84]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(wx, 0.32, wz);
        const h = new THREE.Mesh(hGeo, hubMat);
        h.position.set(wx, 0.32, wz);
        car.add(w, h);
      }
    }

    // Headlights (+X front) & red taillights (-X rear)
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.25 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
    for (const lz of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.32), headMat);
      hl.position.set(2.07, 0.68, lz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.34), tailMat);
      tl.position.set(-2.07, 0.68, lz);
      car.add(hl, tl);
    }
    return car;
  }

  _createDirtLotTexture(baseHex, speckHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    // Natural sandy gravel variation & subtle tire wear tracks
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 3 === 0 ? speckHex : 'rgba(255,250,240,0.16)';
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillRect(x, y, 3 + (i % 5), 2 + (i % 4));
    }
    ctx.fillStyle = 'rgba(120,100,75,0.12)';
    ctx.fillRect(0, 92, 256, 14);
    ctx.fillRect(0, 146, 256, 14);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // =========================================================================
  // 7. LA LLOSA EAST PLAZA (u = 262..297, v = -9..19.5): granite plaza between the paseo and
  //    Avinguda de Pompeu Fabra with the long red→blue steel pergola, sand square with bronze
  //    stele, benches, planters, flagpoles, bollards and the rainbow crosswalk (user photos!)
  // =========================================================================
  _buildLlosaEastPlaza() {
    const lift = 0.62;
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const tileTex = this._createLargeConcreteTileTexture();
    tileTex.repeat.set(8, 6);
    const paveMat = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xd2cfc8, roughness: 0.86 });

    const strip = (u0, u1, v0, v1, yOff, material, step = 6) => {
      const nu = Math.max(1, Math.ceil((u1 - u0) / step));
      const nv = Math.max(1, Math.ceil((v1 - v0) / step));
      const pos = [];
      const uv = [];
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          const u = u0 + ((u1 - u0) * i) / nu;
          const v = v0 + ((v1 - v0) * j) / nv;
          const [x, z] = this.toWorld(u, v);
          pos.push(x, this._h(x, z) + yOff, z);
          uv.push(i / nu, j / nv);
        }
      }
      const idx = [];
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const a = i * (nv + 1) + j;
          const b = a + 1;
          const d = (i + 1) * (nv + 1) + j;
          const c = d + 1;
          idx.push(a, b, c, a, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    const place = (obj, u, v, yOff = 0) => {
      const [x, z] = this.toWorld(u, v);
      obj.position.set(x, this._h(x, z) + lift + yOff, z);
      obj.rotation.y = this.corridorAngle;
      this.scene.add(obj);
      return obj;
    };
    const box = (g, w, h, d, m, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };

    // A) Granite plaza deck + sand square
    strip(261.5, 297, -9, 19.5, lift, paveMat);
    strip(265, 293, -7, 1.6, lift + 0.06, mat(0xcbb085, 0.97));
    // darker brick-paved band along Avinguda de Pompeu Fabra
    strip(294, 297, -9, 19.5, lift + 0.02, mat(0x6c6f75, 0.88));

    // B) Concrete edge walls of the sand square + terraced shrub strips
    const concrete = mat(0xcfccc4);
    const edge = new THREE.Group();
    box(edge, 28.4, 0.5, 0.35, concrete, 0, 0.25, 0);
    place(edge, 279, 1.9);
    const edgeN = new THREE.Group();
    box(edgeN, 28.4, 0.4, 0.35, concrete, 0, 0.2, 0);
    place(edgeN, 279, -7.3);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x8aa08a, roughness: 0.95, flatShading: true });
    const redBush = new THREE.MeshStandardMaterial({ color: 0x7a3f4a, roughness: 0.95, flatShading: true });
    for (let k = 0; k < 14; k++) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), k % 4 === 3 ? redBush : bushMat);
      b.scale.set(1.5, 0.7, 1.2);
      b.castShadow = true;
      const g = new THREE.Group();
      g.add(b);
      b.position.y = 0.4;
      place(g, 266 + k * 2.1, 2.7 + (k % 2) * 0.5);
    }

    // C) Bronze stele sculpture in the sand square
    const stele = new THREE.Group();
    box(stele, 1.2, 0.3, 1.2, concrete, 0, 0.15, 0);
    box(stele, 0.9, 3.4, 0.7, mat(0x7b5a3e, 0.6, { metalness: 0.4 }), 0, 2.0, 0);
    box(stele, 0.5, 1.0, 0.5, mat(0x6a4c33, 0.6, { metalness: 0.4 }), 0.2, 4.2, 0);
    place(stele, 276, -2.5, 0.06);

    // D) Long steel pergola with red→blue slatted roof
    const pergola = new THREE.Group();
    const steel = mat(0x4e5d73, 0.5, { metalness: 0.5 });
    const L = 30;
    for (let x = -L / 2; x <= L / 2 + 0.01; x += 5) {
      for (const z of [-2.2, 2.2]) box(pergola, 0.2, 3.7, 0.2, steel, x, 1.85, z);
    }
    for (const z of [-2.2, 2.2]) box(pergola, L + 0.4, 0.22, 0.2, steel, 0, 3.75, z);
    const bands = [0xc0392b, 0xb8452f, 0x9a4a55, 0x6f5584, 0x40629e, 0x2f5fa8];
    const bandMats = bands.map((c) => mat(c, 0.65));
    for (let x = -L / 2 + 0.3; x < L / 2; x += 0.75) {
      const t = Math.min(bands.length - 1, Math.floor(((x + L / 2) / L) * bands.length));
      box(pergola, 0.35, 0.07, 5.0, bandMats[t], x, 3.9, 0);
    }
    // planters + wooden benches under/around the pergola
    const wood = mat(0x8b5a36, 0.8);
    const darkMetal = mat(0x2b3038, 0.5, { metalness: 0.5 });
    for (const x of [-9, 0, 9]) {
      box(pergola, 1.6, 0.9, 1.6, wood, x, 0.45, 0);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), mat(0x4f7f45, 0.93, { flatShading: true }));
      bush.position.set(x, 1.4, 0);
      bush.scale.set(1.1, 0.9, 1.1);
      pergola.add(bush);
    }
    place(pergola, 280, 12);

    for (const [u, v, rot] of [[270, 17, 0], [281, 17, 0], [289, 17, 0], [271, -8.2, Math.PI]]) {
      const bench = new THREE.Group();
      box(bench, 2.0, 0.1, 0.5, wood, 0, 0.5, 0);
      box(bench, 2.0, 0.4, 0.07, wood, 0, 0.8, -0.22);
      box(bench, 0.1, 0.5, 0.45, darkMetal, -0.8, 0.25, 0);
      box(bench, 0.1, 0.5, 0.45, darkMetal, 0.8, 0.25, 0);
      place(bench, u, v).rotation.y += rot;
    }

    // E) Young plane trees in alcorques + tall slender street lamps + 3 white flagpoles
    const trunkMat = mat(0x6e5640, 0.95);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x6f9a3c, roughness: 0.92, flatShading: true });
    for (const [u, v] of [[268, 7], [272, 21 - 2], [284, 18.6], [290, 6], [266, -6], [292, -6.5], [288, 12]]) {
      const t = new THREE.Group();
      box(t, 1.0, 0.06, 1.0, mat(0x8a5a40, 0.9), 0, 0.03, 0);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.0, 6), trunkMat);
      trunk.position.y = 1.5;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), leafMat);
      crown.position.y = 3.6;
      crown.scale.set(1, 0.85, 1);
      crown.castShadow = true;
      t.add(trunk, crown);
      place(t, u, v);
    }
    const lampPole = mat(0x9aa0a6, 0.4, { metalness: 0.6 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: new THREE.Color(0xffd07a), emissiveIntensity: 0.2 });
    this.lampBulbs.push(bulbMat);
    for (const [u, v] of [[266, 14.5], [276, 3.8], [287, 15], [295, 3]]) {
      const lamp = new THREE.Group();
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 7.2, 8), lampPole);
      p.position.y = 3.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), lampPole);
      arm.position.set(0.5, 7.15, 0);
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), bulbMat);
      bulb.position.set(1.0, 7.05, 0);
      lamp.add(p, arm, bulb);
      place(lamp, u, v);
    }
    for (const v of [13.5, 15.2, 16.9]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 9, 8), mat(0xf5f5f3, 0.4));
      f.position.y = 4.5;
      place(new THREE.Group().add(f), 264, v);
    }

    // F) Black bollards along the plaza edges + bin
    const bollardMat = mat(0x24282d, 0.5, { metalness: 0.4 });
    const addBollard = (u, v) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), bollardMat);
      b.position.y = 0.5;
      place(new THREE.Group().add(b), u, v);
    };
    for (let v = -8; v <= 19; v += 3.4) addBollard(296.2, v);
    for (let u = 264; u <= 296; u += 3.4) addBollard(u, 19.2);

    // G) Rainbow crosswalk across Avinguda de Pompeu Fabra (world coords)
    const cx = 51.0;
    const cz = 84.0;
    const dx = 0.379;
    const dz = 0.925;
    const px = -0.925;
    const pz = 0.379;
    const rainbow = [0xe53935, 0xfb8c00, 0xfdd835, 0x43a047, 0x1e88e5, 0x8e24aa];
    for (let k = 0; k < 6; k++) {
      const off = (k - 2.5) * 1.15;
      const bx = cx + px * off;
      const bz = cz + pz * off;
      const half = 1.5;
      const corners = [
        [bx - dx * half - px * 0.45, bz - dz * half - pz * 0.45],
        [bx - dx * half + px * 0.45, bz - dz * half + pz * 0.45],
        [bx + dx * half + px * 0.45, bz + dz * half + pz * 0.45],
        [bx + dx * half - px * 0.45, bz + dz * half - pz * 0.45],
      ];
      const pos = [];
      for (const [x, z] of corners) pos.push(x, this._h(x, z) + 0.26, z);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      geo.computeVertexNormals();
      let m = new THREE.Mesh(geo, mat(rainbow[k], 0.7));
      if (geo.attributes.normal.getY(0) < 0) {
        geo.setIndex([0, 2, 1, 0, 3, 2]);
        geo.computeVertexNormals();
      }
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  _registerStationCollision() {
    if (!this.collision) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of this.stationFootprint) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const stationCollider = {
      id: 'osm_estacio_montmelo',
      p: this.stationFootprint,
      bb: [minX, minZ, maxX, maxZ],
    };
    this.collision.buildings.push(stationCollider);
    const cs = this.collision.cellSize;
    for (let gx = Math.floor(minX / cs); gx <= Math.floor(maxX / cs); gx++) {
      for (let gz = Math.floor(minZ / cs); gz <= Math.floor(maxZ / cs); gz++) {
        const key = `${gx},${gz}`;
        let bucket = this.collision.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.collision.grid.set(key, bucket);
        }
        bucket.push(stationCollider);
      }
    }
  }

  // =========================================================================
  // 1. ESTACIÓ DE MONTMELÓ — Modern Glass Pavilion + Slanted West Wing + Roof
  // =========================================================================
  _buildStationPavilion(baseY) {
    const group = new THREE.Group();
    group.position.set(this.cx, baseY + 0.18, this.cz);
    group.rotation.y = this.corridorAngle;

    const L = this.stationLength; // 67.6m (u from -33.8 to +33.8)
    const D = this.stationDepth;  // 19.7m (v from -9.85 to +9.85)
    const H = 5.4;                // real modern station ceiling height (~5.4m)

    // Materials matching all real photos (crisp white-silver mullions, wood perimeter beams & giant MONTMELÓ letters!)
    const curtainGlassTex = this._createGlassCurtainTexture();
    const glassWallMat = new THREE.MeshStandardMaterial({
      map: curtainGlassTex.map,
      emissive: new THREE.Color(0xfff1d0),
      emissiveMap: curtainGlassTex.emissive,
      emissiveIntensity: 0.12,
      roughness: 0.16,
      metalness: 0.38,
    });
    this.glassGlowMats.push(glassWallMat);

    // Special South-facade glass texture featuring the iconic giant frosted "MONTMELÓ" letters!
    const montmeloGlassTex = this._createMontmeloLettersGlassTexture();
    const montmeloGlassMat = new THREE.MeshStandardMaterial({
      map: montmeloGlassTex.map,
      emissive: new THREE.Color(0xfff1d0),
      emissiveMap: montmeloGlassTex.emissive,
      emissiveIntensity: 0.14,
      roughness: 0.15,
      metalness: 0.38,
    });
    this.glassGlowMats.push(montmeloGlassMat);

    const roofFasciaMat = new THREE.MeshStandardMaterial({
      color: 0xe6eaef, // crisp thin white-silver outer roof fascia (Photo 2 close-up!)
      roughness: 0.38,
      metalness: 0.45,
    });
    const roofTopMat = new THREE.MeshStandardMaterial({
      color: 0x8f99a3,
      roughness: 0.78,
      metalness: 0.2,
    });
    const woodSoffitMat = new THREE.MeshStandardMaterial({
      map: this._createWoodTrussSoffitTexture(),
      color: 0xd9a06a,
      emissive: new THREE.Color(0x5c3818),
      emissiveIntensity: 0.32,
      roughness: 0.78,
    });
    const timberBeamMat = new THREE.MeshStandardMaterial({
      color: 0xa46534, // warm laminated timber beam under the white fascia (Photo 2!)
      emissive: new THREE.Color(0x3a200c),
      emissiveIntensity: 0.2,
      roughness: 0.74,
    });
    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: 0x2b333d,
      roughness: 0.5,
      metalness: 0.55,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xd6d4ce,
      roughness: 0.85,
    });

    // Concrete foundation slab + visible 0.45m low light-grey concrete perimeter curb at glass base (Photo 2!)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(L + 2.5, 3.2, D + 2.0), plinthMat);
    slab.position.set(0, -1.55, 0);
    slab.receiveShadow = true;
    group.add(slab);

    const baseCurb = new THREE.Mesh(new THREE.BoxGeometry(L - 0.2, 0.45, D - 0.3), plinthMat);
    baseCurb.position.set(0, 0.22, 0);
    group.add(baseCurb);

    // Main rectangular glass pavilion body (use the giant MONTMELÓ letters texture on front +Z face!)
    const mainLen = L - 8.5;
    const mainBody = new THREE.Mesh(
      new THREE.BoxGeometry(mainLen, H, D - 0.6),
      [glassWallMat, glassWallMat, roofTopMat, plinthMat, montmeloGlassMat, glassWallMat]
    );
    mainBody.position.set(4.1, H * 0.5, 0);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    // Dramatic slanted West glass wing (Photo 2: crisp acute outward prow!)
    const westWing = this._createSlantedWestWingGeo(10.5, H, D - 0.6);
    const westMesh = new THREE.Mesh(westWing, glassWallMat);
    westMesh.position.set(-L * 0.5 + 8.5, 0, 0);
    westMesh.castShadow = true;
    westMesh.receiveShadow = true;
    group.add(westMesh);

    // Steel structural columns along the glass perimeter
    const colGeo = new THREE.BoxGeometry(0.22, H, 0.22);
    for (let u = -24; u <= 33; u += 6.2) {
      const cFront = new THREE.Mesh(colGeo, darkFrameMat);
      cFront.position.set(u, H * 0.5, D * 0.5 - 0.25);
      const cBack = cFront.clone();
      cBack.position.z = -D * 0.5 + 0.25;
      group.add(cFront, cBack);
    }

    // Iconic cantilevered flat roof: warm laminated timber beam rim + crisp white-silver top fascia (Photo 2!)
    const roofW = L + 9.8;
    const roofD = D + 4.8;
    const roofX = -2.0;

    // Warm wood structural edge beam visible directly under the thin white roof cap
    const woodEdgeBeam = new THREE.Mesh(
      new THREE.BoxGeometry(roofW - 0.35, 0.42, roofD - 0.35),
      [timberBeamMat, timberBeamMat, roofTopMat, woodSoffitMat, timberBeamMat, timberBeamMat]
    );
    woodEdgeBeam.position.set(roofX, H + 0.2, 0.5);
    woodEdgeBeam.castShadow = true;
    woodEdgeBeam.receiveShadow = true;
    group.add(woodEdgeBeam);

    // Crisp thin white-silver top fascia overhanging slightly over the wood beam
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(roofW, 0.22, roofD),
      [roofFasciaMat, roofFasciaMat, roofTopMat, woodSoffitMat, roofFasciaMat, roofFasciaMat]
    );
    roofCap.position.set(roofX, H + 0.5, 0.5);
    roofCap.castShadow = true;
    group.add(roofCap);

    // Central recessed Rodalies main entrance bay + sleek protruding white entrance canopy (Photo 2!)
    const entGroup = new THREE.Group();
    entGroup.position.set(5.5, 0, D * 0.5 - 0.15);
    const entFrame = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.4, 0.55), darkFrameMat);
    entFrame.position.y = 2.2;
    entGroup.add(entFrame);

    // Protruding flat white entrance visor canopy visible in Photo 2
    const entCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.28, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
    );
    entCanopy.position.set(0, 3.65, 1.35);
    entCanopy.castShadow = true;
    entGroup.add(entCanopy);

    // Sliding glass entrance doors (slightly glowing interior)
    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 3.3, 0.6),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: new THREE.Color(0xffe9b5),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      })
    );
    doorGlass.position.y = 1.65;
    entGroup.add(doorGlass);

    // Crisp Rodalies "R2 · R8  Montmeló" header fascia over the main entrance
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.85, 0.22),
      new THREE.MeshStandardMaterial({ map: this._createRodaliesHeaderTexture(), roughness: 0.4 })
    );
    signBoard.position.set(0, 4.05, 0.28);
    entGroup.add(signBoard);
    group.add(entGroup);

    // Iconic East corner dark-green & brushed-steel technical/ventilation enclosure (Photo 2!)
    const techGroup = new THREE.Group();
    techGroup.position.set(L * 0.5 + 1.1, 0, -3.4);

    const greenMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0b5d34, // exact deep forest green from Photo 2!
      roughness: 0.55,
      metalness: 0.25,
    });
    const louverMat = new THREE.MeshStandardMaterial({
      map: this._createMetallicLouverTexture(),
      roughness: 0.5,
      metalness: 0.45,
    });

    const greenBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.5, 11.4), greenMetalMat);
    greenBox.position.set(0, 1.75, 0);
    greenBox.castShadow = true;
    greenBox.receiveShadow = true;
    techGroup.add(greenBox);

    // Grey louvered metal panels on the East face facing Carrer Lluís Companys (Photo 2!)
    const louverPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.35, 9.6), louverMat);
    louverPanel.position.set(1.72, 1.72, -0.35);
    techGroup.add(louverPanel);

    // Tiny yellow high-voltage warning triangles on the grey panels (exact Photo 2 detail!)
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const wz of [-3.2, -0.4, 2.4]) {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 3), warnMat);
      tri.rotation.z = -Math.PI / 2;
      tri.position.set(1.82, 2.05, wz);
      techGroup.add(tri);
    }
    group.add(techGroup);

    this.scene.add(group);
  }

  _createSlantedWestWingGeo(wingLen, height, depth) {
    // Creates a trapezoidal wedge where the west (-X) glass facade slants outward as it rises!
    const hd = depth * 0.5;
    const xBot = -wingLen;
    const xTop = -wingLen - 3.6; // dramatic ~34° outward cantilever slant (Photo 1!)

    const verts = [
      // Front face (+Z outward)
      0, 0, hd,  xTop, height, hd,  xBot, 0, hd,
      0, 0, hd,  0, height, hd,  xTop, height, hd,
      // Back face (-Z outward)
      0, 0, -hd,  xBot, 0, -hd,  xTop, height, -hd,
      0, 0, -hd,  xTop, height, -hd,  0, height, -hd,
      // Slanted West face (-X outward)
      xBot, 0, hd,  xTop, height, hd,  xTop, height, -hd,
      xBot, 0, hd,  xTop, height, -hd,  xBot, 0, -hd,
    ];
    const uvs = [
      0, 0,  1.6, 1,  1.2, 0,
      0, 0,  0, 1,  1.6, 1,
      0, 0,  1.2, 0,  1.6, 1,
      0, 0,  1.6, 1,  0, 1,
      0, 0,  0, 1,  2.2, 1,
      0, 0,  2.2, 1,  2.2, 0,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================================
  // 1b. WEST PLAZA (exact Carrer Navarra u = -51.4 to Station prow u = -34):
  //     3 Stepped Steel Pergolas, Red BiciBox, Sculptural White Benches,
  //     Flush Dark Paved Walkway, Carrer Navarra Bollards & Trimmed Hedge Garden!
  // =========================================================================
  _buildWestPlazaAndPergolas(_stationBaseY) {
    // Use exact local terrain height everywhere along the gentle leveled Station deck!
    const yAt = (u, v) => {
      const [wx, wz] = this.toWorld(u, v);
      return this._h(wx, wz);
    };

    const placeAt = (obj, u, v, yOffset = 0, extraYaw = 0) => {
      const [wx, wz] = this.toWorld(u, v);
      obj.position.set(wx, this._h(wx, wz) + yOffset, wz);
      obj.rotation.y = this.corridorAngle + extraYaw;
      this.scene.add(obj);
    };

    // Helper: draped flush quad over (u0..u1, v0..v1) sitting cleanly on terrain!
    const addFlushQuad = (u0, u1, v0, v1, lift, mat, repU = 1, repV = 1) => {
      const segU = Math.max(1, Math.ceil((u1 - u0) / 8));
      const segV = Math.max(1, Math.ceil((v1 - v0) / 8));
      const positions = [];
      const uvs = [];
      const indices = [];
      let vOff = 0;
      for (let iu = 0; iu < segU; iu++) {
        const ua = u0 + (iu / segU) * (u1 - u0);
        const ub = u0 + ((iu + 1) / segU) * (u1 - u0);
        for (let iv = 0; iv < segV; iv++) {
          const va = v0 + (iv / segV) * (v1 - v0);
          const vb = v0 + ((iv + 1) / segV) * (v1 - v0);
          const [x00, z00] = this.toWorld(ua, va);
          const [x01, z01] = this.toWorld(ua, vb);
          const [x11, z11] = this.toWorld(ub, vb);
          const [x10, z10] = this.toWorld(ub, va);
          positions.push(
            x00, this._h(x00, z00) + lift, z00,
            x01, this._h(x01, z01) + lift, z01,
            x11, this._h(x11, z11) + lift, z11,
            x10, this._h(x10, z10) + lift, z10
          );
          const tu0 = (iu / segU) * repU, tu1 = ((iu + 1) / segU) * repU;
          const tv0 = (iv / segV) * repV, tv1 = ((iv + 1) / segV) * repV;
          uvs.push(tu0, tv0, tu0, tv1, tu1, tv1, tu1, tv0);
          indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
          vOff += 4;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // 1. Flush light-grey large-tile West plaza from Carrer Navarra curb (u = -48.6) to Station (u = -33)
    const lightTileTex = this._createLargeConcreteTileTexture();
    lightTileTex.repeat.set(1, 1);
    const lightPlazaMat = new THREE.MeshStandardMaterial({
      map: lightTileTex,
      color: 0xd6d5cf,
      roughness: 0.85,
    });
    addFlushQuad(-48.6, -32.5, -12, 23, 0.23, lightPlazaMat, 8, 16);

    // 2. Flush dark-grey tiled pedestrian corner apron connecting Carrer Navarra to Carrer Primer de Maig!
    //    (Exact dark-grey walkway in center foreground of user's Carrer Navarra photo!)
    const darkTileTex = this._createLargeConcreteTileTexture();
    const darkWalkMat = new THREE.MeshStandardMaterial({
      map: darkTileTex,
      color: 0x8f969f,
      roughness: 0.84,
    });
    // Wide flush entry zone on SW corner (u = -48.6..-34, v = 22..41) + continuous walkway strip (u = -34..41.2, v = 20..25)
    addFlushQuad(-48.6, -35.5, 22, 41.0, 0.235, darkWalkMat, 7, 10);
    addFlushQuad(-35.5, 41.2, 20.0, 25.0, 0.235, darkWalkMat, 28, 3);

    // 3. Carrer Navarra shared-street light paved strip (u = -54.5..-48.6, v = -14..42)
    const navarraMat = new THREE.MeshStandardMaterial({
      map: this._createDarkCobbleTexture(),
      color: 0x9aa0a8,
      roughness: 0.85,
    });
    addFlushQuad(-54.2, -48.6, -14, 42.5, 0.22, navarraMat, 2, 18);

    // 4. Line of slender dark-grey bollards right along Carrer Navarra's East edge (u = -48.5, v = -8..39)!
    const darkBollardMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.45, metalness: 0.45 });
    const darkBollardGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.84, 8);
    for (let v = -8; v <= 39; v += 3.6) {
      const b = new THREE.Mesh(darkBollardGeo, darkBollardMat);
      b.castShadow = true;
      placeAt(b, -48.5, v, 0.64);
    }

    // 5. Three Stepped Modern Metallic Shade Pergolas right in front of the slanted West glass wall (u = -43..-36)!
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x626c78, metalness: 0.65, roughness: 0.42 });
    const meshCanopyMat = new THREE.MeshStandardMaterial({
      map: this._createPergolaMeshTexture(),
      color: 0x4b5563,
      roughness: 0.65,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });

    const pergolas = [
      [-42.0, -5.0, 5.8, 5.4, 4.25],
      [-40.2, 1.2, 5.8, 5.4, 3.65],
      [-38.4, 7.4, 5.8, 5.4, 3.05],
    ];
    for (const [pu, pv, pw, pd, ph] of pergolas) {
      const pg = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.14, pd), meshCanopyMat);
      top.position.y = ph;
      top.castShadow = true;
      pg.add(top);

      const legGeo = new THREE.CylinderGeometry(0.075, 0.085, ph, 8);
      for (const lx of [-pw * 0.44, pw * 0.44]) {
        for (const lz of [-pd * 0.44, pd * 0.44]) {
          const leg = new THREE.Mesh(legGeo, steelMat);
          leg.position.set(lx, ph * 0.5, lz);
          leg.castShadow = true;
          pg.add(leg);
        }
      }
      placeAt(pg, pu, pv, 0.22);
    }

    // 6. BiciBox / Mòbil Bike Parking Shelter with bright RED banner right inside Carrer Navarra north corner!
    const biciGroup = new THREE.Group();
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.6,
      metalness: 0.45,
      transparent: true,
      opacity: 0.82,
    });
    const biciBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.5, 3.4), cageMat);
    biciBody.position.y = 1.25;
    biciBody.castShadow = true;
    const biciBanner = new THREE.Mesh(
      new THREE.BoxGeometry(9.9, 0.5, 3.6),
      new THREE.MeshStandardMaterial({ map: this._createBiciBoxBannerTexture(), roughness: 0.4 })
    );
    biciBanner.position.y = 2.7;
    biciBanner.castShadow = true;
    biciGroup.add(biciBody, biciBanner);
    placeAt(biciGroup, -43.0, -9.8, 0.22);

    // 7. Sculptural Perforated White Bench & 2 Matching White Chairs (right inside the bollards at u = -45.5, v = 10..15!)
    const laceBenchMat = new THREE.MeshStandardMaterial({
      map: this._createWhitePerforatedBenchTexture(),
      color: 0xf8fafc,
      roughness: 0.55,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const makeSculpturalSeat = (len) => {
      const s = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.58), laceBenchMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(len, 0.72, 0.08), laceBenchMat);
      back.position.set(0, 0.8, -0.28);
      back.rotation.x = -0.14;
      back.castShadow = true;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.58), laceBenchMat);
      sideL.position.set(-len * 0.46, 0.23, 0);
      const sideR = sideL.clone();
      sideR.position.x = len * 0.46;
      s.add(seat, back, sideL, sideR);
      return s;
    };

    placeAt(makeSculpturalSeat(2.5), -45.4, 12.2, 0.23, 0.35);
    placeAt(makeSculpturalSeat(0.82), -46.4, 8.8, 0.23, 0.95);
    placeAt(makeSculpturalSeat(0.82), -43.2, 14.5, 0.23, -0.85);

    // 8. SW Geometric Trimmed-Hedge Corner Garden (exact match to user's Carrer Navarra photo right foreground!)
    //    Sits cleanly between the dark diagonal walkway (u = -35.5) and the main grass lawn (u = -16), v = 25..39.5!
    const gardenSoilMat = new THREE.MeshStandardMaterial({ color: 0x564637, roughness: 0.95 });
    const hedgeMainMat = new THREE.MeshStandardMaterial({ color: 0x4f6835, roughness: 0.92 }); // trimmed olive-bronze boxwood hedge!
    const hedgeTrimMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.92, flatShading: true });
    const hedgeTopMat = new THREE.MeshStandardMaterial({ color: 0x6b5c38, roughness: 0.94 }); // subtle reddish-brown trimmed top shoots from photo!

    addFlushQuad(-35.2, -16.0, 25.4, 39.2, 0.24, gardenSoilMat, 2, 2);

    // Long architectural trimmed rectangular boxwood hedge wall (Photo right foreground!)
    const hedgeBlock = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.92, 4.6),
      [hedgeMainMat, hedgeMainMat, hedgeTopMat, hedgeMainMat, hedgeMainMat, hedgeMainMat]
    );
    hedgeBlock.castShadow = true;
    hedgeBlock.receiveShadow = true;
    placeAt(hedgeBlock, -26.5, 30.2, 0.68);

    // Low rounded green bushes framing the hedge edge toward the walkway & Primer de Maig
    for (const [bu, bv, sr] of [
      [-33.5, 27.5, 0.72],
      [-31.5, 32.5, 0.78],
      [-29.5, 35.8, 0.82],
      [-25.5, 36.2, 0.75],
      [-21.5, 35.5, 0.8],
      [-18.5, 28.0, 0.95],
      [-22.0, 26.8, 0.65],
    ]) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(sr, 0), hedgeTrimMat);
      puff.scale.set(1.35, 0.68, 1.25);
      puff.castShadow = true;
      placeAt(puff, bu, bv, 0.55);
    }

    // Dark rectangular trash bin right beside the SW hedge & walkway (visible in user's photo!)
    const bin = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.85, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x2d343e, roughness: 0.55, metalness: 0.4 })
    );
    bin.castShadow = true;
    placeAt(bin, -35.2, 36.0, 0.66);

    // Tall leafy shade trees right on the Carrer Primer de Maig SW corner sidewalk (Photo far right!)
    for (const [tu, tv, ts] of [
      [-33.0, 40.0, 1.08],
      [-25.5, 39.8, 0.98],
      [-19.0, 39.6, 1.0],
    ]) {
      const tree = this._createPyramidalTree(ts);
      placeAt(tree, tu, tv, 0.22);
    }

    // Tall slim streetlamp pole standing cleanly at the junction of the West plaza & SW hedge (center of user's photo!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.6, roughness: 0.4 });
    const tallPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.5, 8), poleMat);
    tallPole.castShadow = true;
    placeAt(tallPole, -36.5, 24.5, 3.95);

    // Info totem near SW station corner
    const totem = new THREE.Group();
    const totemPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), darkBollardMat);
    totemPost.position.y = 1.25;
    const totemPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.35, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.45, metalness: 0.35 })
    );
    totemPanel.position.y = 2.1;
    totemPanel.castShadow = true;
    totem.add(totemPost, totemPanel);
    placeAt(totem, -35.0, 14.0, 0.23);

    void yAt;
  }

  // =========================================================================
  // 2. STATION ESPLANADE & SLOPED GREEN GRASS EMBANKMENT (Photos 1 & 2)
  // =========================================================================
  _buildStationEsplanadeAndGrassSlope(_baseY) {
    // Drape the entire station esplanade & green grass lawn cleanly over the gently-graded terrain!
    const tileTex = this._createLargeConcreteTileTexture();
    const esplanadeMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      color: 0xd9d7d1,
      roughness: 0.84,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x6ba644,
      roughness: 0.94,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xe2e0da, roughness: 0.85 });

    const buildDrapedPatch = (u0, u1, v0, v1, lift0, lift1, mat, repU = 1, repV = 1) => {
      const segU = Math.max(1, Math.ceil((u1 - u0) / 8));
      const segV = Math.max(1, Math.ceil((v1 - v0) / 6));
      const positions = [];
      const uvs = [];
      const indices = [];
      let vOff = 0;
      for (let iu = 0; iu < segU; iu++) {
        const ua = u0 + (iu / segU) * (u1 - u0);
        const ub = u0 + ((iu + 1) / segU) * (u1 - u0);
        for (let iv = 0; iv < segV; iv++) {
          const t0 = iv / segV;
          const t1 = (iv + 1) / segV;
          const va = v0 + t0 * (v1 - v0);
          const vb = v0 + t1 * (v1 - v0);
          const lA = lift0 + (lift1 - lift0) * t0;
          const lB = lift0 + (lift1 - lift0) * t1;
          const [x00, z00] = this.toWorld(ua, va);
          const [x01, z01] = this.toWorld(ua, vb);
          const [x11, z11] = this.toWorld(ub, vb);
          const [x10, z10] = this.toWorld(ub, va);
          positions.push(
            x00, this._h(x00, z00) + lA, z00,
            x01, this._h(x01, z01) + lB, z01,
            x11, this._h(x11, z11) + lB, z11,
            x10, this._h(x10, z10) + lA, z10
          );
          const tu0 = (iu / segU) * repU, tu1 = ((iu + 1) / segU) * repU;
          const tv0 = t0 * repV, tv1 = t1 * repV;
          uvs.push(tu0, tv0, tu0, tv1, tu1, tv1, tu1, tv0);
          indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
          vOff += 4;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Main light-grey tiled Station esplanade (u = -33..+41.2, v = -12..+25)
    buildDrapedPatch(-33, 41.2, -12, 25, 0.22, 0.22, esplanadeMat, 32, 16);

    // Smooth bright-green grass lawn embankment east of the SW hedge garden (u = -16..+41.0, v = 25..39.5)
    buildDrapedPatch(-16, 41.0, 25.0, 39.5, 0.26, 0.20, grassMat, 1, 1);

    // Clean concrete sidewalk curb bordering Carrer Primer de Maig (u = -35..+41.0, v = 39.5..41.2)
    buildDrapedPatch(-35, 41.0, 39.5, 41.2, 0.22, 0.22, curbMat, 1, 1);

    const place = (obj, u, v, yOff = 0) => {
      const [wx, wz] = this.toWorld(u, v);
      obj.position.set(wx, this._h(wx, wz) + yOff, wz);
      obj.rotation.y = this.corridorAngle;
      this.scene.add(obj);
    };

    // Low cylindrical white stone bollards separating the grass from the station walkway (Photo 1!)
    const whiteBollardGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.72, 8);
    const whiteBollardMat = new THREE.MeshStandardMaterial({ color: 0xeae8e2, roughness: 0.75 });
    for (let u = -14; u <= 38; u += 6.5) {
      const b = new THREE.Mesh(whiteBollardGeo, whiteBollardMat);
      b.castShadow = true;
      place(b, u, 25.0, 0.56);
    }

    // Row of tall bright-green pyramidal trees planted along the green lawn facing Primer de Maig (Photo 1!)
    for (const tu of [-10, 4, 18, 32]) {
      const tree = this._createPyramidalTree(1.0 + ((Math.abs(tu) * 7) % 3) * 0.12);
      place(tree, tu, 33.5, 0.2);
    }

    // Low planted shrub beds on the plaza + ornamental purple-leaf plum tree (Photos 1 & 2)
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4b7f3c, roughness: 0.92, flatShading: true });
    const darkBushMat = new THREE.MeshStandardMaterial({ color: 0x5c3642, roughness: 0.9, flatShading: true });
    for (const [bu, bv, bw, bd] of [
      [-10, 18.8, 5.5, 2.2],
      [14, 18.8, 7.0, 2.6],
      [25, 19.6, 8.5, 3.0],
    ]) {
      const g = new THREE.Group();
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.35, bd),
        new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.95 })
      );
      bed.position.y = 0.18;
      g.add(bed);
      for (let k = -bw * 0.35; k <= bw * 0.35; k += 1.4) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), bushMat);
        puff.position.set(k, 0.65, ((k * 3) % 0.4));
        puff.scale.set(1.2, 0.72, 1.1);
        puff.castShadow = true;
        g.add(puff);
      }
      place(g, bu, bv, 0.22);
    }

    const purpleTree = new THREE.Group();
    const ptTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 2.4, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a3b32 })
    );
    ptTrunk.position.y = 1.2;
    const ptCrown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), darkBushMat);
    ptCrown.position.y = 3.2;
    ptCrown.castShadow = true;
    purpleTree.add(ptTrunk, ptCrown);
    place(purpleTree, 27, 19.0, 0.22);
  }

  // =========================================================================
  // 3. CAFETERIA L'ESTACIÓ TERRACE (Photo 2: White umbrellas + silver tables)
  // =========================================================================
  _buildCafeteriaTerrace(_baseY) {
    // Place each umbrella & table set at exact local terrain height so everything rests 100% flush!
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d8e0, metalness: 0.72, roughness: 0.32 });
    const whiteCanopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, side: THREE.DoubleSide });
    const baseStoneMat = new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.8 });

    const place = (obj, u, v) => {
      const [wx, wz] = this.toWorld(u, v);
      obj.position.set(wx, this._h(wx, wz) + 0.23, wz);
      obj.rotation.y = this.corridorAngle;
      this.scene.add(obj);
    };

    for (const u of [16, 20.8, 25.6, 30.4]) {
      const umb = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.55), baseStoneMat);
      base.position.y = 0.07;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.75, 8), chromeMat);
      pole.position.y = 1.4;
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.25, 0.68, 4), whiteCanopyMat);
      canopy.position.y = 2.78;
      canopy.rotation.y = Math.PI / 4;
      canopy.castShadow = true;
      umb.add(base, pole, canopy);
      place(umb, u, 12.2);
    }

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        const set = new THREE.Group();
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10), chromeMat);
        top.position.y = 0.76;
        top.castShadow = true;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 6), chromeMat);
        leg.position.y = 0.38;
        set.add(top, leg);
        for (let c = 0; c < 3; c++) {
          const ang = (c / 3) * Math.PI * 2 + row * 0.6;
          const chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), chromeMat);
          chair.position.set(Math.cos(ang) * 0.72, 0.25, Math.sin(ang) * 0.72);
          set.add(chair);
        }
        place(set, 15.5 + col * 3.8, 12.5 + row * 3.1);
      }
    }

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.55), chromeMat);
    bench.castShadow = true;
    place(bench, 35.5, 22.0);
  }

  // =========================================================================
  // 4. CARRER LLUÍS COMPANYS COBBLED ROADWAY & BLACK/WHITE BOLLARDS (Photo 2)
  // =========================================================================
  _buildLluisCompanysCrossingAndBollards(_baseY) {
    // Carrer Lluís Companys crosses at u ≈ +41.5..+53.0 right between Station plaza and Paseo steps!
    // Drape the cobbled roadway and place EVERY bollard at exact local terrain height!
    const cobbleTex = this._createDarkCobbleTexture();
    cobbleTex.repeat.set(5, 24);
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: cobbleTex,
      color: 0x4b525c,
      roughness: 0.84,
    });

    const vSamples = [];
    for (let v = -18; v <= 36; v += 4.5) vSamples.push(v);
    const positions = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;

    for (let i = 0; i < vSamples.length - 1; i++) {
      const v0 = vSamples[i];
      const v1 = vSamples[i + 1];
      const [x0L, z0L] = this.toWorld(41.2, v0);
      const [x0R, z0R] = this.toWorld(53.2, v0);
      const [x1R, z1R] = this.toWorld(53.2, v1);
      const [x1L, z1L] = this.toWorld(41.2, v1);
      const lift = 0.28;

      positions.push(
        x0L, this._h(x0L, z0L) + lift, z0L,
        x1L, this._h(x1L, z1L) + lift, z1L,
        x1R, this._h(x1R, z1R) + lift, z1R,
        x0R, this._h(x0R, z0R) + lift, z0R
      );
      uvs.push(0, i * 0.2, 0, (i + 1) * 0.2, 1, (i + 1) * 0.2, 1, i * 0.2);
      indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const cobbleRoad = new THREE.Mesh(roadGeo, cobbleMat);
    cobbleRoad.receiveShadow = true;
    this.scene.add(cobbleRoad);

    // Iconic black cylindrical bollards with 2 white reflective stripes on BOTH curbs (Photos 2 & 3!)
    const bollardTex = this._createStripedBollardTexture();
    const bollardMat = new THREE.MeshStandardMaterial({ map: bollardTex, roughness: 0.42, metalness: 0.25 });
    const bollardGeo = new THREE.CylinderGeometry(0.08, 0.085, 0.92, 10);

    for (let v = -14; v <= 30; v += 3.2) {
      // West curb (station plaza side)
      const [wx, wz] = this.toWorld(41.3, v);
      const bW = new THREE.Mesh(bollardGeo, bollardMat);
      bW.position.set(wx, this._h(wx, wz) + 0.72, wz);
      bW.castShadow = true;
      this.scene.add(bW);

      // East curb (paseo steps side — exact Photo 3 foreground bollards!)
      const [ex, ez] = this.toWorld(53.0, v);
      const bE = new THREE.Mesh(bollardGeo, bollardMat);
      bE.position.set(ex, this._h(ex, ez) + 0.72, ez);
      bE.castShadow = true;
      this.scene.add(bE);
    }
  }

  // =========================================================================
  // 5. EL PASEO PEATONAL (Photo 3: 3 Granite Steps, Two-Tone Walkway, UFO Lamps,
  //    Sloped Grass Berm, Trees, Shrub Beds, Pedestrian Signs & Shade Sail!)
  // =========================================================================
  _buildPaseoPromenade(stationBaseY) {
    // Runs from u = +54m (just east of Carrer Lluís Companys) to u = +265m (~210 meters long!)
    // Follow real terrain height smoothly along the entire 210m corridor!
    const startU = 54.5;
    const endU = 262;
    const stepLen = 8;

    const tileTex = this._createLargeConcreteTileTexture();
    tileTex.repeat.set(6, 12);
    const sideTileMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      color: 0xd6d5cf,
      roughness: 0.85,
    });
    const centerStripMat = new THREE.MeshStandardMaterial({
      color: 0xa4abb3, // distinct darker smooth central pedestrian band (Photo 3!)
      roughness: 0.82,
    });
    const graniteStepMat = new THREE.MeshStandardMaterial({
      color: 0x7c848e,
      roughness: 0.78,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x67a142,
      roughness: 0.94,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.85 });

    // A) 3 Wide Granite Steps rising flush from Carrer Lluís Companys onto the Paseo (Photo 3!)
    // Add a clean paved granite apron right in front of the bottom step so zero grass peeks through!
    const [sx, sz] = this.toWorld(startU - 0.8, 9.5);
    const stepBaseY = this._h(sx, sz) + 0.24;
    const stepsGroup = new THREE.Group();
    stepsGroup.position.set(sx, stepBaseY, sz);
    stepsGroup.rotation.y = this.corridorAngle;

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.24, 26.0),
      new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.82 })
    );
    apron.position.set(-0.6, -0.04, 0);
    apron.receiveShadow = true;
    stepsGroup.add(apron);

    for (let s = 0; s < 3; s++) {
      const stepW = 1.05;
      const stepH = 0.18;
      const stepDepth = 24.0 - s * 1.4;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stepW, stepH * (s + 1), stepDepth),
        graniteStepMat
      );
      step.position.set(0.65 + s * 0.95, (stepH * (s + 1)) * 0.5, -s * 0.7);
      step.castShadow = true;
      step.receiveShadow = true;
      stepsGroup.add(step);
    }
    this.scene.add(stepsGroup);

    // B) Continuous Terrain-Following Paseo Surface + Central Strip + Right Grass Slope!
    const paseoLift = 0.62; // Elevated ~0.6m above street level (the 3 steps!)
    const uSamples = [];
    for (let u = startU + 2.4; u <= endU; u += stepLen) uSamples.push(u);

    const buildCorridorStrip = (vLeft, vRight, yOffLeft, yOffRight, mat) => {
      const positions = [];
      const uvs = [];
      const indices = [];
      let vOff = 0;

      for (let i = 0; i < uSamples.length - 1; i++) {
        const u0 = uSamples[i];
        const u1 = uSamples[i + 1];
        const [x0L, z0L] = this.toWorld(u0, vLeft);
        const [x0R, z0R] = this.toWorld(u0, vRight);
        const [x1R, z1R] = this.toWorld(u1, vRight);
        const [x1L, z1L] = this.toWorld(u1, vLeft);

        positions.push(
          x0L, this._h(x0L, z0L) + yOffLeft, z0L,
          x0R, this._h(x0R, z0R) + yOffRight, z0R,
          x1R, this._h(x1R, z1R) + yOffRight, z1R,
          x1L, this._h(x1L, z1L) + yOffLeft, z1L
        );
        const segD = (u1 - u0) * 0.25;
        uvs.push(0, i * segD, 1, i * segD, 1, (i + 1) * segD, 0, (i + 1) * segD);
        // Upward facing (+Y normal): v0->v1->v2 with +U=(1,0), +V=(0,1): v0=(u0,vL), v1=(u0,vR), v2=(u1,vR)
        // Cross((v1-v0), (v2-v0)) = (0,0,+) x (+,0,+) = (0, +, 0) -> CCW upward!
        indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
        vOff += 4;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    // Main wide light-grey paved promenade (v = -1.5 to +19.5)
    buildCorridorStrip(-1.5, 19.5, paseoLift, paseoLift, sideTileMat);

    // La Llosa North Extension slab west of Estació Jove (u = 56..120.8, v = -14.6..-1.5)
    // sits elevated above the descending Passeig de Miquel Biada road + features the big ventilation grate (Photos 3 & 4!)
    {
      const nu = 10;
      const uA = startU + 2.4;
      const uB = 120.8;
      const pos = [];
      const uvs = [];
      const idx = [];
      let vOff = 0;
      for (let i = 0; i < nu; i++) {
        const ua = uA + ((uB - uA) * i) / nu;
        const ub = uA + ((uB - uA) * (i + 1)) / nu;
        const [x0L, z0L] = this.toWorld(ua, -14.6);
        const [x0R, z0R] = this.toWorld(ua, -1.4);
        const [x1R, z1R] = this.toWorld(ub, -1.4);
        const [x1L, z1L] = this.toWorld(ub, -14.6);
        const y0 = this._h(x0R, z0R) + paseoLift;
        const y1 = this._h(x1R, z1R) + paseoLift;
        pos.push(x0L, y0, z0L, x0R, y0, z0R, x1R, y1, z1R, x1L, y1, z1L);
        uvs.push(0, i, 1, i, 1, i + 1, 0, i + 1);
        idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
        vOff += 4;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, sideTileMat);
      m.receiveShadow = true;
      this.scene.add(m);

      // Iconic grey slatted railway ventilation grate right west of Estació Jove (exact Photos 3 & 4!)
      const [gx, gz] = this.toWorld(111.0, -7.8);
      const gy = this._h(...this.toWorld(111.0, -1.4)) + paseoLift + 0.04;
      const grate = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 0.08, 7.6),
        new THREE.MeshStandardMaterial({
          map: this._createMetallicLouverTexture(),
          color: 0x6b7785,
          roughness: 0.6,
          metalness: 0.35,
        })
      );
      grate.position.set(gx, gy, gz);
      grate.rotation.y = this.corridorAngle;
      grate.receiveShadow = true;
      this.scene.add(grate);
    }
    // Distinct darker smooth central walkway strip (v = +7.5 to +13.2, Photo 3!)
    buildCorridorStrip(7.5, 13.2, paseoLift + 0.03, paseoLift + 0.03, centerStripMat);
    // Continuous sloped green grass embankment on the south/right side (v = +19.5 down to +31.5, Photo 3!)
    buildCorridorStrip(19.5, 31.5, paseoLift - 0.02, 0.14, grassMat);
    // Concrete curb along Carrer Primer de Maig
    buildCorridorStrip(31.4, 32.6, 0.18, 0.18, curbMat);

    // C) Modern Grey UFO/Disc Streetlamps lining BOTH sides of the Paseo (Photo 3!)
    const ufoPoleMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.6, roughness: 0.4 });
    const ufoHeadMat = new THREE.MeshStandardMaterial({ color: 0x525d6b, metalness: 0.5, roughness: 0.45 });
    const ufoBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(ufoBulbMat);

    const placeUfoLamp = (u, v, addPedSign = false) => {
      const [wx, wz] = this.toWorld(u, v);
      const wy = this._h(wx, wz) + paseoLift;
      const lamp = new THREE.Group();
      lamp.position.set(wx, wy, wz);
      lamp.rotation.y = this.corridorAngle;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), ufoPoleMat);
      pole.position.y = 2.6;
      pole.castShadow = true;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.22, 14), ufoHeadMat);
      head.position.y = 5.22;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), ufoHeadMat);
      dome.position.y = 5.32;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), ufoBulbMat);
      bulb.position.y = 5.08;
      lamp.add(pole, head, dome, bulb);

      // Iconic blue rectangular pedestrian-zone sign mounted on the first pole (Photo 3!)
      if (addPedSign) {
        const signMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.85, 0.62),
          new THREE.MeshStandardMaterial({ map: this._createPedestrianSignTexture(), roughness: 0.45 })
        );
        signMesh.position.set(-0.08, 3.0, 0);
        lamp.add(signMesh);
      }
      this.scene.add(lamp);
    };

    for (let u = startU + 6; u <= endU - 10; u += 22) {
      placeUfoLamp(u, 6.4, u < startU + 10);
      placeUfoLamp(u + 4, 15.2, false);
    }
    // Also place a few UFO lamps on the Station plaza (Photo 2 left!)
    for (const u of [18, 34]) {
      placeUfoLamp(u, 22.0, false);
    }

    // D) Trees lining the right grass embankment along the ENTIRE Paseo (Photo 3 right!)
    for (let u = startU + 10; u <= endU - 8; u += 13) {
      const [tx, tz] = this.toWorld(u, 24.5);
      const ty = this._h(tx, tz) + 0.32;
      const tree = this._createPyramidalTree(0.95 + ((u * 13) % 4) * 0.1);
      tree.position.set(tx, ty, tz);
      this.scene.add(tree);
    }

    // E) Raised planted shrub/lavender beds & wooden benches along the left side (Photo 3!)
    const bedBorderMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x527f48, roughness: 0.92, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.8 });
    const binMat = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.65, roughness: 0.35 });

    for (let u = startU + 22; u <= endU - 20; u += 34) {
      const [bx, bz] = this.toWorld(u, 3.2);
      const by = this._h(bx, bz) + paseoLift;
      const planter = new THREE.Group();
      planter.position.set(bx, by, bz);
      planter.rotation.y = this.corridorAngle;

      const box = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.42, 4.2), bedBorderMat);
      box.position.y = 0.21;
      planter.add(box);

      for (let k = -3.6; k <= 3.6; k += 1.6) {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), bushMat);
        bush.position.set(k, 0.72, ((k * 7) % 1.1) - 0.5);
        bush.scale.set(1.3, 0.72, 1.2);
        bush.castShadow = true;
        planter.add(bush);
      }

      // Bench facing the central walkway
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.46, 0.55), woodMat);
      bench.position.set(0, 0.26, 2.75);
      bench.castShadow = true;
      planter.add(bench);

      // Stainless steel trash bin beside the walkway (Photo 3!)
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.82, 10), binMat);
      bin.position.set(6.5, 0.45, 11.2);
      planter.add(bin);

      this.scene.add(planter);
    }

    // F) Iconic Dark-Blue Triangular Shade Sail Pergola further down the Paseo (visible in Photo 3 center!)
    const [px, pz] = this.toWorld(startU + 128, 10.5);
    const py = this._h(px, pz) + paseoLift;
    const pergola = new THREE.Group();
    pergola.position.set(px, py, pz);
    pergola.rotation.y = this.corridorAngle;

    const sailPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const postCoords = [
      [-6.5, -5.2, 4.6],
      [6.5, -4.5, 4.0],
      [0.5, 6.0, 5.2],
    ];
    for (const [cx, cz, ch] of postCoords) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, ch, 8), sailPoleMat);
      post.position.set(cx, ch * 0.5, cz);
      post.castShadow = true;
      pergola.add(post);
    }
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([
        -6.5, 4.4, -5.2,
        6.5, 3.85, -4.5,
        0.5, 5.0, 6.0,
      ], 3)
    );
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(
      sailGeo,
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.75, side: THREE.DoubleSide })
    );
    sail.castShadow = true;
    pergola.add(sail);
    this.scene.add(pergola);
  }

  // =========================================================================
  // 6. HISTORIC ESTACIÓ VELLA / ESTACIÓ JOVE (Visible mid-left of Photo 3!)
  //    Iconic Catalan terracotta-red building with crisp white-cream arched trims
  // =========================================================================
  _buildEstacioVellaHero() {
    // Real OSM location of Estació Jove / Estació Vella: (-104, 136)
    const ex = -104.3;
    const ez = 135.8;
    const ey = this._h(ex, ez);

    const group = new THREE.Group();
    group.position.set(ex, ey, ez);
    group.rotation.y = this.corridorAngle;

    const redFacadeTex = this._createEstacioVellaFacadeTexture();
    const redMat = new THREE.MeshStandardMaterial({ map: redFacadeTex, roughness: 0.82 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2eadc, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xa64d32, roughness: 0.86 });

    // Classic 2-story historic railway building (~22m x 10.5m x 8.2m)
    const body = new THREE.Mesh(new THREE.BoxGeometry(22.2, 8.2, 10.4), redMat);
    body.position.y = 4.1;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Cream classical cornice & roof parapet (exact Photo 3 silhouette!)
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(22.9, 0.75, 11.0), creamMat);
    cornice.position.y = 8.45;
    group.add(cornice);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(21.8, 0.4, 10.0), roofMat);
    roof.position.y = 8.8;
    group.add(roof);

    this.scene.add(group);
  }

  // --- Props & Procedural Textures ---
  _createPyramidalTree(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.17, 2.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.95 })
    );
    trunk.position.y = 1.25;
    trunk.castShadow = true;

    const green1 = new THREE.MeshStandardMaterial({ color: 0x569c34, roughness: 0.86, flatShading: true });
    const green2 = new THREE.MeshStandardMaterial({ color: 0x6ab53e, roughness: 0.86, flatShading: true });

    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(2.15, 3.8, 7), green1);
    tier1.position.y = 3.9;
    tier1.castShadow = true;
    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.3, 7), green2);
    tier2.position.y = 5.65;
    tier2.castShadow = true;

    g.add(trunk, tier1, tier2);
    g.scale.setScalar(scale);
    return g;
  }

  _createGlassCurtainTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = 256;
    e.height = 256;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, 256, 256);

    // Modern reflective blue-green architectural glass panels (Photos 1 & 2!)
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#70909e');
    grad.addColorStop(0.45, '#54707c');
    grad.addColorStop(1, '#3b4e57');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle interior sky/depth reflections inside panes
    ctx.fillStyle = 'rgba(220, 240, 250, 0.14)';
    ctx.fillRect(0, 12, 256, 82);

    // Crisp aluminium curtain-wall mullions (4 columns x 5 rows)
    ctx.fillStyle = '#cfd6de';
    for (let x = 0; x <= 256; x += 64) ctx.fillRect(x - 3, 0, 6, 256);
    for (let y = 0; y <= 256; y += 52) ctx.fillRect(0, y - 2, 256, 5);

    // Interior warm station lighting at night
    ectx.fillStyle = '#e8d7b0';
    ectx.fillRect(8, 30, 240, 210);
    ectx.fillStyle = '#000';
    for (let x = 0; x <= 256; x += 64) ectx.fillRect(x - 4, 0, 8, 256);
    for (let y = 0; y <= 256; y += 52) ectx.fillRect(0, y - 3, 256, 6);

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 1);
    map.colorSpace = THREE.SRGBColorSpace;

    const emissive = new THREE.CanvasTexture(e);
    emissive.wrapS = THREE.RepeatWrapping;
    emissive.wrapT = THREE.RepeatWrapping;
    emissive.repeat.set(6, 1);
    emissive.colorSpace = THREE.SRGBColorSpace;

    return { map, emissive };
  }

  _createMontmeloLettersGlassTexture() {
    // High-resolution wide canvas for the South glass curtain wall showing the iconic giant
    // translucent architectural "MONTMELÓ" letters right behind the crisp white mullions (Photo 2!)
    const W = 2048;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, W, H);

    // Reflective blue-slate architectural glass gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#7898a8');
    grad.addColorStop(0.42, '#4d6a78');
    grad.addColorStop(1, '#2f414b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle sky reflection band on upper panes
    ctx.fillStyle = 'rgba(225, 242, 255, 0.16)';
    ctx.fillRect(0, 8, W, 86);

    // GIANT architectural "MONTMELÓ" letters spanning cleanly BEFORE the central R2·R8 entrance portal!
    ctx.save();
    ctx.fillStyle = 'rgba(240, 248, 255, 0.44)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = 4;
    ctx.font = '800 156px Outfit, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const letters = 'MONTMELÓ';
    let lx = 26;
    for (const ch of letters) {
      ctx.fillText(ch, lx, H * 0.56);
      ctx.strokeText(ch, lx, H * 0.56);
      lx += ch === 'M' ? 124 : ch === 'L' ? 84 : 104;
    }
    ctx.restore();

    // Warm night interior glow (with MONTMELÓ subtly illuminated!)
    ectx.fillStyle = '#e8d7b0';
    ectx.fillRect(0, 26, W, H - 40);
    ectx.fillStyle = '#fff9e6';
    ectx.font = '800 156px Outfit, system-ui, sans-serif';
    ectx.textBaseline = 'middle';
    lx = 26;
    for (const ch of letters) {
      ectx.fillText(ch, lx, H * 0.56);
      lx += ch === 'M' ? 124 : ch === 'L' ? 84 : 104;
    }

    // Crisp bright white-silver aluminium curtain-wall mullions drawn OVER the glass & letters!
    ctx.fillStyle = '#e2e8f0';
    for (let x = 0; x <= W; x += 64) ctx.fillRect(x - 2.5, 0, 5, H);
    for (let y = 0; y <= H; y += 52) ctx.fillRect(0, y - 2, W, 4.5);

    ectx.fillStyle = '#000';
    for (let x = 0; x <= W; x += 64) ectx.fillRect(x - 3, 0, 6, H);
    for (let y = 0; y <= H; y += 52) ectx.fillRect(0, y - 2.5, W, 5);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;

    const emissive = new THREE.CanvasTexture(e);
    emissive.colorSpace = THREE.SRGBColorSpace;
    return { map, emissive };
  }

  _createWoodTrussSoffitTexture() {
    // Warm diagonal timber roof trusses against crisp white ceiling bays (exact Photo 2 soffit!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e2e5e9';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#9c5d2c';
    ctx.lineWidth = 14;
    // Longitudinal & diagonal timber truss grid
    ctx.strokeRect(4, 4, 248, 120);
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 64, 128);
      ctx.moveTo(x + 64, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createPergolaMeshTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let y = 4; y < 64; y += 8) ctx.fillRect(0, y, 64, 3);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  }

  _createBiciBoxBannerTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626'; // iconic bright red BiciBox header!
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px Outfit, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('MÒBIL · BICIBOX MONTMELÓ', 24, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWhitePerforatedBenchTexture() {
    // Artistic organic white lace/perforated bench pattern from Photo 1!
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < 65; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 23) % 124 + 2, (i * 37) % 58 + 3, 4 + (i % 4), 2.5, (i * 0.7) % 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWoodSlatTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a8754b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(40, 20, 5, 0.28)';
    for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 128, 2);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createRodaliesHeaderTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 72;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 72);
    ctx.fillStyle = '#ea580c'; // Rodalies Catalunya orange badge
    ctx.fillRect(10, 10, 125, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px Outfit, sans-serif';
    ctx.fillText('R2 · R8', 20, 48);
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.fillText('ESTACIÓ DE MONTMELÓ', 152, 48);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMetallicLouverTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b95a0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 128, 2);
    ctx.fillStyle = '#4b5563';
    for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 2, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createLargeConcreteTileTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeRect(65, 1, 62, 62);
    ctx.strokeRect(1, 65, 62, 62);
    ctx.strokeRect(65, 65, 62, 62);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createDarkCobbleTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4d8de';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 16) {
      const off = (y / 16) % 2 === 0 ? 0 : 12;
      for (let x = -12; x < 128; x += 24) {
        ctx.strokeRect(x + off, y, 24, 16);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createStripedBollardTexture() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181c22'; // black bollard body
    ctx.fillRect(0, 0, 32, 128);
    // Two crisp white reflective bands near the top (Photos 2 & 3!)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 16, 32, 14);
    ctx.fillRect(0, 42, 32, 14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createPedestrianSignTexture() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 96, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 86, 118);
    // Stylized white walking person icon
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(48, 34, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(42, 48, 12, 30);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(48, 76);
    ctx.lineTo(34, 106);
    ctx.moveTo(48, 76);
    ctx.lineTo(62, 106);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createEstacioVellaFacadeTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c45b42'; // warm Catalan terracotta-red walls (Photo 3!)
    ctx.fillRect(0, 0, 256, 128);
    // Cream horizontal cornice & base trim
    ctx.fillStyle = '#f3ece0';
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillRect(0, 62, 256, 8);
    ctx.fillRect(0, 116, 256, 12);
    // White-framed classical arched doors & upper windows
    for (let col = 0; col < 5; col++) {
      const wx = col * 50 + 16;
      // Upper arched window
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(wx - 4, 22, 28, 32);
      ctx.fillStyle = '#2d3b4e';
      ctx.fillRect(wx, 26, 20, 24);
      // Ground arched doorway
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(wx - 4, 76, 28, 40);
      ctx.fillStyle = '#2d3b4e';
      ctx.fillRect(wx, 80, 20, 34);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.glassGlowMats) {
      m.emissiveIntensity = 0.12 + factor * 0.9;
    }
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.2 + factor * 2.2;
    }
  }
}
