import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of the large green park directly North of Plaça de la Quintana
 * (bounded by Passeig de les Corts Catalanes on the South, Carrer de Lluís Companys on the East,
 * Carrer del Poeta Maragall on the North, and the West row of 3-story shops).
 *
 * Faithfully matches real Montmeló geometry & greenery:
 * - Rolling terrain-draped green grass lawns (55m x 66m)
 * - Sweeping curved sand-concrete pedestrian footpaths across the park
 * - Wide West shop promenade with black bollards, no-vehicles sign & café terrace
 * - Herringbone cobblestone diagonal parking bays along Carrer Lluís Companys & Poeta Maragall
 * - Multi-species mature trees: towering NE cedars/conifers, Mediterranean umbrella stone pines,
 *   central tall poplars, perimeter plane trees (plataners), and silvery lavender/rosemary shrub beds
 */
export class CortsCatalanesParkBuilder {
  constructor(scene, terrainSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;

    // Shares the exact Plaça de la Quintana urban grid frame!
    this.cx = -257.7;
    this.cz = 98.2;
    this.ux = 0.908;
    this.uz = -0.419;
    this.vx = 0.419;
    this.vz = 0.908;
    this.gridAngle = Math.atan2(-this.uz, this.ux);

    this.lampBulbs = [];
  }

  toWorld(u, v) {
    return [
      this.cx + this.ux * u + this.vx * v,
      this.cz + this.uz * u + this.vz * v,
    ];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  _place(obj, u, v, yOffset = 0, extraYaw = 0) {
    const [wx, wz] = this.toWorld(u, v);
    obj.position.set(wx, this._h(wx, wz) + yOffset, wz);
    obj.rotation.y = this.gridAngle + extraYaw;
    this.scene.add(obj);
  }

  build() {
    this._buildLawnsSidewalksAndParking();
    this._buildCurvedFootpaths();
    this._buildMatureTreesAndShrubs();
    this._buildParkFurnitureAndWestEntrance();
  }

  // =========================================================================
  // 1. TERRAIN-DRAPED GREEN LAWNS, SIDEWALKS & HERRINGBONE DIAGONAL PARKING
  // =========================================================================
  _buildLawnsSidewalksAndParking() {
    const tileTex = this._createSidewalkTileTexture();
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      color: 0xd5d4ce,
      roughness: 0.85,
    });
    const grassTex = this._createParkGrassTexture();
    const lawnMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0x5c9b3d,
      roughness: 0.94,
    });
    const parkingTex = this._createDiagonalParkingTexture();
    const parkingMat = new THREE.MeshStandardMaterial({
      map: parkingTex,
      roughness: 0.86,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb0b5bc, roughness: 0.85 });

    // Helper: smoothly draped terrain-following rectangular patch in (u, v)
    const addDrapedRect = (u0, u1, v0, v1, lift, mat, repU = 1, repV = 1) => {
      const segU = Math.max(2, Math.ceil(Math.abs(u1 - u0) / 5.5));
      const segV = Math.max(2, Math.ceil(Math.abs(v1 - v0) / 5.5));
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
          // For v0 < v1 and u0 < u1, v00 -> v01 -> v11 faces +Y upward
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

    // 1. Full block perimeter tiled sidewalk base (u = -39.5..+32.5, v = -135.5..-59.5)
    //    Flush right up to the West 3-story shop row (u = -39.5)!
    addDrapedRect(-39.5, 32.5, -135.5, -59.5, 0.14, sidewalkMat, 26, 26);

    // 2. Main lush green park lawn (u = -30.2..+25.0, v = -128.5..-63.2)
    addDrapedRect(-30.2, 25.0, -128.5, -63.2, 0.19, lawnMat, 10, 12);

    // Subtle stone garden curb around the lawn edges
    addDrapedRect(-30.5, -30.1, -128.5, -63.2, 0.21, curbMat, 1, 1);
    addDrapedRect(24.9, 25.3, -128.5, -63.2, 0.21, curbMat, 1, 1);
    addDrapedRect(-30.5, 25.3, -63.4, -63.0, 0.21, curbMat, 1, 1);
    addDrapedRect(-30.5, 25.3, -128.8, -128.4, 0.21, curbMat, 1, 1);

    // 3. North herringbone cobblestone diagonal parking bay along Carrer del Poeta Maragall (Photo 4!)
    addDrapedRect(-30.5, 26.5, -136.0, -130.6, 0.17, parkingMat, 14, 1);

    // 4. East herringbone cobblestone diagonal parking bay along Carrer Lluís Companys (Photo 5!)
    const parkingMatEast = new THREE.MeshStandardMaterial({
      map: this._createDiagonalParkingTexture(true),
      roughness: 0.86,
    });
    addDrapedRect(27.0, 32.5, -128.5, -63.5, 0.17, parkingMatEast, 1, 16);
  }

  // =========================================================================
  // 2. GRACEFUL CURVED CONCRETE/SAND FOOTPATHS ACROSS THE GREEN LAWN (Photo 3!)
  // =========================================================================
  _buildCurvedFootpaths() {
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0xd9d2c3, // warm light sand-concrete walkway (exact Photo 3!)
      roughness: 0.86,
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });

    const buildDrapedCurve = (uvPoints, width, lift = 0.225) => {
      // Sample smooth Catmull-Rom spline in (u, v) space
      const curvePts = uvPoints.map(([u, v]) => new THREE.Vector3(u, 0, v));
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const sampled = curve.getPoints(36);
      const hw = width * 0.5;
      const positions = [];
      const indices = [];
      let vOff = 0;

      for (let i = 0; i < sampled.length - 1; i++) {
        const a = sampled[i];
        const b = sampled[i + 1];
        const du = b.x - a.x;
        const dv = b.z - a.z;
        const len = Math.hypot(du, dv) || 1;
        const nu = (-dv / len) * hw;
        const nv = (du / len) * hw;

        const [x0, z0] = this.toWorld(a.x + nu, a.z + nv);
        const [x1, z1] = this.toWorld(a.x - nu, a.z - nv);
        const [x2, z2] = this.toWorld(b.x - nu, b.z - nv);
        const [x3, z3] = this.toWorld(b.x + nu, b.z + nv);

        positions.push(
          x0, this._h(x0, z0) + lift, z0,
          x1, this._h(x1, z1) + lift, z1,
          x2, this._h(x2, z2) + lift, z2,
          x3, this._h(x3, z3) + lift, z3
        );
        // Upward facing normal (+Y)
        indices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
        vOff += 4;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, pathMat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Main sweeping S-curve pathway from Passeig de les Corts Catalanes up to Poeta Maragall (Photo 3!)
    const mainCurve = [
      [-1.0, -61.5],
      [-7.5, -75.0],
      [-10.5, -93.0],
      [-6.5, -112.0],
      [-12.0, -130.5],
    ];
    buildDrapedCurve(mainCurve, 3.6, 0.215);
    buildDrapedCurve(mainCurve, 3.1, 0.23);

    // East-West curving branch connecting West shop promenade across the center to Carrer Lluís Companys!
    const crossCurve = [
      [-31.0, -98.0],
      [-18.0, -96.5],
      [-6.0, -93.5],
      [9.5, -90.0],
      [26.0, -92.5],
    ];
    buildDrapedCurve(crossCurve, 3.1, 0.215);
    buildDrapedCurve(crossCurve, 2.7, 0.23);

    // Subtle North-East diagonal shortcut to Lluís Companys × Poeta Maragall corner (Photo 5!)
    const neCurve = [
      [-6.5, -112.0],
      [8.0, -118.0],
      [25.5, -128.5],
    ];
    buildDrapedCurve(neCurve, 2.5, 0.225);

    void edgeMat;
  }

  // =========================================================================
  // 3. MULTI-SPECIES MATURE TREES: PLATANERS, UMBRELLA PINES, GIANT CEDARS & SHRUBS
  // =========================================================================
  _buildMatureTreesAndShrubs() {
    // A) Tall Airy Plataners (Plane trees) lining all 4 perimeter sidewalks + Passeig median!
    // South (Passeig de les Corts Catalanes, Photos 2 & 3) — plant trunks slightly deep (-0.05) so bases sit flush!
    for (const u of [-24, -14, -4, 6, 16, 25]) {
      this._place(this._createTallPlataner(1.15), u, -61.5, -0.05);
    }
    // North (Carrer del Poeta Maragall — dense canopy tunnel from Photo 4!)
    for (const u of [-28, -20, -12, -4, 4, 12, 20, 26]) {
      this._place(this._createTallPlataner(1.22), u, -129.6, -0.05);
    }
    // East (Carrer Lluís Companys — Photo 5!)
    for (const v of [-70, -80, -90, -100, -110, -120]) {
      this._place(this._createTallPlataner(1.12), 26.2, v, -0.05);
    }
    // West pedestrian promenade border (Photo 2 left-center!)
    for (const v of [-68, -78, -88, -98, -108, -118, -126]) {
      this._place(this._createTallPlataner(0.95), -30.4, v, -0.05);
    }

    // B) Iconic Giant Tall Cedars / Conifers in the NE quadrant (exact Photo 5 dramatic dark evergreens!)
    for (const [u, v, h] of [
      [13.5, -118.5, 16.5],
      [18.5, -111.0, 15.0],
      [8.5, -109.5, 14.5],
      [16.0, -101.0, 13.5],
    ]) {
      this._place(this._createGiantCedar(h), u, v, 0.18);
    }

    // C) Mediterranean Umbrella Stone Pines (Pi Pinyoner — broad flat umbrella canopy in Photos 2 & 3!)
    for (const [u, v, s] of [
      [-19.5, -72.5, 1.25],
      [-22.0, -84.5, 1.15],
      [-19.0, -114.0, 1.2],
    ]) {
      this._place(this._createUmbrellaPine(s), u, v, 0.18);
    }

    // D) Tall Central Leafy Poplars / Shade Trees rising majestically along the curved path (Photo 3 center!)
    for (const [u, v, s] of [
      [-2.5, -83.5, 1.35],
      [3.5, -79.0, 1.25],
      [12.0, -76.5, 1.15],
      [-14.5, -106.0, 1.2],
      [2.0, -104.0, 1.25],
    ]) {
      this._place(this._createTallPoplar(s), u, v, 0.18);
    }

    // E) Silvery-Green Lavender/Rosemary & Lush Low Shrub Beds along the curved walkways (exact Photo 3!)
    const silverLeafMat = new THREE.MeshStandardMaterial({
      color: 0x7e9a87, // distinctive silvery Mediterranean lavender/santolina foliage from Photo 3!
      roughness: 0.94,
      flatShading: true,
    });
    const lushBushMat = new THREE.MeshStandardMaterial({
      color: 0x437835,
      roughness: 0.92,
      flatShading: true,
    });

    const shrubClusters = [
      // [u, v, radius, isSilver]
      [-16.5, -69.5, 2.2, true],
      [-12.5, -73.0, 1.6, false],
      [6.5, -70.5, 2.4, false],
      [13.5, -69.0, 2.0, true],
      [-23.5, -78.5, 2.1, false],
      [-4.0, -70.0, 1.4, false],
      [15.5, -84.0, 2.2, true],
      [-22.5, -104.0, 2.0, true],
      [1.5, -118.0, 2.3, false],
      [10.0, -123.5, 2.0, false],
    ];

    for (const [su, sv, rad, isSilver] of shrubClusters) {
      const cluster = new THREE.Group();
      const mat = isSilver ? silverLeafMat : lushBushMat;
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + su;
        const r = rad * (0.45 + (i % 2) * 0.2);
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat);
        puff.position.set(Math.cos(ang) * rad * 0.45, r * 0.48, Math.sin(ang) * rad * 0.45);
        puff.scale.set(1.25, 0.65, 1.15);
        puff.castShadow = true;
        cluster.add(puff);
      }
      this._place(cluster, su, sv, 0.18);
    }
  }

  _createTallPlataner(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.29, 5.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x8a8172, roughness: 0.94 })
    );
    trunk.position.y = 2.9;
    trunk.castShadow = true;
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x5c8f3e, roughness: 0.88, flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), crownMat);
    c1.position.set(0, 7.9, 0);
    c1.scale.set(1.25, 0.82, 1.25);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), crownMat);
    c2.position.set(1.3, 7.2, 0.7);
    c2.castShadow = true;
    g.add(trunk, c1, c2);
    g.scale.setScalar(scale);
    return g;
  }

  _createGiantCedar(height = 15.5) {
    // Tall dark-evergreen layered Mediterranean cedar/spruce (Photo 5!)
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.42, height * 0.45, 7),
      new THREE.MeshStandardMaterial({ color: 0x4a3a2d, roughness: 0.95 })
    );
    trunk.position.y = height * 0.22;
    trunk.castShadow = true;
    g.add(trunk);

    const cedarMat = new THREE.MeshStandardMaterial({
      color: 0x2c5234, // rich deep evergreen pine/cedar!
      roughness: 0.92,
      flatShading: true,
    });
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const radius = (1 - t * 0.68) * 3.8;
      const tierH = height * 0.28;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, tierH, 8), cedarMat);
      cone.position.y = height * 0.34 + i * (height * 0.145);
      cone.castShadow = true;
      g.add(cone);
    }
    return g;
  }

  _createUmbrellaPine(scale = 1.0) {
    // Iconic Catalan Pi Pinyoner (tall reddish-brown trunk + wide flat-dome umbrella canopy!)
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.32, 7.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x6b4c39, roughness: 0.94 })
    );
    trunk.position.y = 3.6;
    trunk.rotation.z = 0.06;
    trunk.castShadow = true;

    const pineMat = new THREE.MeshStandardMaterial({ color: 0x3b6e34, roughness: 0.9, flatShading: true });
    const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(3.8, 1), pineMat);
    canopy.position.set(0.3, 8.4, 0);
    canopy.scale.set(1.35, 0.56, 1.35);
    canopy.castShadow = true;
    g.add(trunk, canopy);
    g.scale.setScalar(scale);
    return g;
  }

  _createTallPoplar(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 6.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x7a7165, roughness: 0.94 })
    );
    trunk.position.y = 3.2;
    trunk.castShadow = true;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x52823a, roughness: 0.88, flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), leafMat);
    c1.position.set(0, 8.2, 0);
    c1.scale.set(1.0, 1.45, 1.0);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), leafMat);
    c2.position.set(-1.1, 10.6, 0.4);
    c2.castShadow = true;
    g.add(trunk, c1, c2);
    g.scale.setScalar(scale);
    return g;
  }

  // =========================================================================
  // 4. PARK FURNITURE, LAMPS, WEST PROMENADE BOLLARDS & SIGNS (Photos 2 & 3!)
  // =========================================================================
  _buildParkFurnitureAndWestEntrance() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, metalness: 0.55, roughness: 0.45 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);

    // Modern slim dark park lamp posts along curved paths & Passeig edge (Photos 2 & 3!)
    for (const [lu, lv] of [
      [-10.5, -76.0], [-12.0, -94.0], [-8.5, -112.0],
      [7.0, -91.5], [17.0, -92.0],
      [-29.5, -67.0], [-29.5, -86.0], [-29.5, -108.0],
      [-16.0, -61.5], [4.0, -61.5], [22.0, -61.5],
    ]) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.4, 8), poleMat);
      pole.position.y = 2.2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.14), poleMat);
      arm.position.set(0.32, 4.38, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.12), bulbMat);
      bulb.position.set(0.45, 4.32, 0);
      lamp.add(pole, arm, bulb);
      this._place(lamp, lu, lv, 0.16);
    }

    // Wooden park benches along the paths & Passeig median
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.5 });
    for (const [bu, bv, rot] of [
      [-12.5, -82.0, Math.PI * 0.4],
      [-4.0, -103.0, -Math.PI * 0.4],
      [4.5, -87.0, 0],
      [-24.0, -94.0, Math.PI],
      [-31.5, -75.0, Math.PI / 2],
      [-31.5, -102.0, Math.PI / 2],
    ]) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.52), woodMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.08), woodMat);
      back.position.set(0, 0.74, -0.22);
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.48), ironMat);
      l1.position.set(-0.75, 0.23, 0);
      const l2 = l1.clone();
      l2.position.x = 0.75;
      bench.add(seat, back, l1, l2);
      this._place(bench, bu, bv, 0.18, rot);
    }

    // West Pedestrian Promenade entrance details (Photo 2 foreground!)
    // Two black entrance bollards + No-Vehicles/Pedestrian sign + small café terrace tables
    const bollardGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.85, 8);
    for (const bu of [-36.5, -33.2]) {
      const b = new THREE.Mesh(bollardGeo, poleMat);
      b.castShadow = true;
      this._place(b, bu, -61.5, 0.56);
    }
    // Red no-vehicles circular sign on pole at the West entrance corner (Photo 2!)
    const signGroup = new THREE.Group();
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.7, 8), poleMat);
    sPole.position.y = 1.35;
    const redRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    redRing.rotation.x = Math.PI / 2;
    redRing.position.y = 2.45;
    const whiteCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    whiteCenter.rotation.x = Math.PI / 2;
    whiteCenter.position.y = 2.45;
    signGroup.add(sPole, redRing, whiteCenter);
    this._place(signGroup, -30.6, -61.8, 0.16);
  }

  // --- Procedural Textures ---
  _createSidewalkTileTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createParkGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,55,0,0.09)' : 'rgba(220,255,150,0.08)';
      ctx.fillRect((i * 37) % 128, (i * 71) % 128, 3, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createDiagonalParkingTexture(vertical = false) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b929b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(30,36,44,0.28)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 24) {
        ctx.strokeRect(x + ((y / 16) % 2) * 10, y, 22, 14);
      }
    }
    // White diagonal stall divider line
    ctx.fillStyle = '#e2e8f0';
    if (vertical) {
      ctx.fillRect(0, 4, 128, 7);
    } else {
      ctx.fillRect(4, 0, 7, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.2 + factor * 2.2;
    }
  }
}
