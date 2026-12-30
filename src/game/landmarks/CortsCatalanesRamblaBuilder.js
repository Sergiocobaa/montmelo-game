import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of Passeig de les Corts Catalanes — the iconic tree-lined
 * central rambla connecting Plaça de la Quintana (Carrer Lluís Companys) all the way West
 * to Plaça de Rafael Casanova across Carrer Josep Tarradellas, Carrer Lluís Chamizo,
 * and Carrer de Mercè Rodoreda.
 *
 * Matches all 4 real Street View photos:
 * - 3 capsule-shaped central rambla islands with rounded semicircular grey granite curbs
 * - Warm muted reddish-brown/terracotta rambla paving (NOT grass!)
 * - Twin parallel rows of broad-canopy tipuana/acacia shade trees in square earth tree pits
 * - Tall slim grey metal streetlamps along the centerline + wooden benches + trash bins
 * - White zebra crosswalks, painted white yield triangles (Ceda el paso), dashed lines,
 *   No-Entry (Dirección prohibida) signs, yellow curb accents & Mercè Rodoreda recycling bins
 */
export class CortsCatalanesRamblaBuilder {
  constructor(scene, terrainSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;

    // Exact shared Plaça de la Quintana urban grid frame
    this.cx = -257.7;
    this.cz = 98.2;
    this.ux = 0.908;
    this.uz = -0.419;
    this.vx = 0.419;
    this.vz = 0.908;
    this.gridAngle = Math.atan2(-this.uz, this.ux);

    // Exact 3 real rambla islands from OSM (between Lluís Companys, Tarradellas, Chamizo, Mercè Rodoreda)
    this.islands = [
      { uStart: -60.2, uEnd: 33.2, vCenter: -47.0, halfW: 5.4, yellowEast: true },
      { uStart: -119.8, uEnd: -67.6, vCenter: -47.8, halfW: 5.3, yellowEast: false },
      { uStart: -179.0, uEnd: -127.0, vCenter: -48.3, halfW: 5.3, yellowEast: false, binsWest: true },
    ];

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
    const ramblaMat = new THREE.MeshStandardMaterial({
      map: this._createReddishRamblaTexture(),
      color: 0x9b7e76, // authentic dusty reddish-brown Catalan rambla surface (Photos 1–4!)
      roughness: 0.88,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xcfd3d8, // crisp light-grey granite curb!
      roughness: 0.8,
    });
    const yellowCurbMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.72,
    });
    const pitMat = new THREE.MeshStandardMaterial({
      color: 0x6b5c4d, // square earth tree pit (alcorque)
      roughness: 0.96,
    });

    for (const isl of this.islands) {
      this._buildCapsuleIsland(isl, curbMat, ramblaMat, yellowCurbMat);
      this._populateIslandTreesAndFurniture(isl, pitMat);
    }

    this._buildCrosswalkAndYieldMarkings();
    this._buildTrafficSigns();
  }

  // =========================================================================
  // 1. CAPSULE-SHAPED TERRAIN-DRAPED RAMBLA ISLAND WITH SEMICIRCULAR CURBS
  // =========================================================================
  _buildCapsuleIsland(isl, curbMat, ramblaMat, yellowCurbMat) {
    const { uStart, uEnd, vCenter, halfW, yellowEast } = isl;
    const rOuter = halfW;
    const rInner = halfW - 0.42;

    // Build draped capsule polygon: straight body (uStart+r .. uEnd-r) + 2 semicircular noses!
    const buildCapsuleMesh = (r, lift, mat, repeatScale = 0.2) => {
      const straightStart = uStart + r;
      const straightEnd = uEnd - r;
      const positions = [];
      const uvs = [];
      const indices = [];
      let vOff = 0;

      // 1. Straight central section subdivided every 6m to follow real terrain slope
      const segs = Math.max(2, Math.ceil((straightEnd - straightStart) / 6));
      for (let i = 0; i < segs; i++) {
        const ua = straightStart + (i / segs) * (straightEnd - straightStart);
        const ub = straightStart + ((i + 1) / segs) * (straightEnd - straightStart);
        const [x00, z00] = this.toWorld(ua, vCenter - r);
        const [x01, z01] = this.toWorld(ua, vCenter + r);
        const [x11, z11] = this.toWorld(ub, vCenter + r);
        const [x10, z10] = this.toWorld(ub, vCenter - r);

        positions.push(
          x00, this._h(x00, z00) + lift, z00,
          x01, this._h(x01, z01) + lift, z01,
          x11, this._h(x11, z11) + lift, z11,
          x10, this._h(x10, z10) + lift, z10
        );
        uvs.push(
          ua * repeatScale, -r * repeatScale,
          ua * repeatScale, r * repeatScale,
          ub * repeatScale, r * repeatScale,
          ub * repeatScale, -r * repeatScale
        );
        indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
        vOff += 4;
      }

      // 2. Semicircular rounded noses at East (u = straightEnd) & West (u = straightStart)
      const addHalfDisk = (centerU, dirSign) => {
        const [cx, cz] = this.toWorld(centerU, vCenter);
        const cy = this._h(cx, cz) + lift;
        const centerIdx = vOff;
        positions.push(cx, cy, cz);
        uvs.push(centerU * repeatScale, 0);
        vOff++;

        const arcSegs = 12;
        for (let k = 0; k <= arcSegs; k++) {
          const ang = -Math.PI * 0.5 + (k / arcSegs) * Math.PI; // -90° to +90°
          const pu = centerU + dirSign * Math.cos(ang) * r;
          const pv = vCenter + Math.sin(ang) * r;
          const [px, pz] = this.toWorld(pu, pv);
          positions.push(px, this._h(px, pz) + lift, pz);
          uvs.push(pu * repeatScale, (pv - vCenter) * repeatScale);
          if (k > 0) {
            if (dirSign > 0) {
              // East nose (+U): fan from -V to +V -> upward +Y winding
              indices.push(centerIdx, vOff, vOff - 1);
            } else {
              // West nose (-U): reverse winding for upward +Y
              indices.push(centerIdx, vOff - 1, vOff);
            }
          }
          vOff++;
        }
      };

      addHalfDisk(straightEnd, 1);
      addHalfDisk(straightStart, -1);

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Outer grey granite curb capsule (sits slightly raised above surrounding asphalt!)
    buildCapsuleMesh(rOuter, 0.27, curbMat, 0.15);
    // Inner warm reddish-brown rambla paving slightly proud of the curb border
    buildCapsuleMesh(rInner, 0.295, ramblaMat, 0.22);

    // Optional yellow no-parking curb arc around the East nose at Carrer Lluís Companys (Photo 2!)
    if (yellowEast) {
      const centerU = uEnd - rOuter;
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const ang = -Math.PI * 0.5 + (k / 12) * Math.PI;
        pts.push([centerU + Math.cos(ang) * (rOuter + 0.28), vCenter + Math.sin(ang) * (rOuter + 0.28)]);
      }
      this._buildDrapedLineUV(pts, 0.22, 0.23, yellowCurbMat);
    }
  }

  // =========================================================================
  // 2. DOUBLE ROW OF SPREADING TIPUANA TREES, TREE PITS, BENCHES & LAMPS
  // =========================================================================
  _populateIslandTreesAndFurniture(isl, pitMat) {
    const { uStart, uEnd, vCenter, halfW, binsWest } = isl;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xa0a8b2, metalness: 0.6, roughness: 0.38 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x875835, roughness: 0.84 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.5 });

    // Twin parallel rows of broad-canopy tipuana/acacia shade trees inside square tree pits!
    const treeStart = uStart + halfW + 2.5;
    const treeEnd = uEnd - halfW - 2.5;
    const spacing = 11.8;
    const treeOffV = halfW - 1.55; // ~3.8m from center -> leaves a generous 7.5m shaded central walk!

    let idx = 0;
    for (let u = treeStart; u <= treeEnd; u += spacing) {
      for (const side of [-1, 1]) {
        const tv = vCenter + side * treeOffV;
        // Square dirt tree pit (alcorque) flush with rambla paving
        const pit = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 1.45), pitMat);
        this._place(pit, u, tv, 0.295);

        // Broad airy spreading tipuana shade tree
        const tree = this._createTipuanaTree(0.92 + ((idx + (side > 0 ? 1 : 0)) % 3) * 0.09);
        this._place(tree, u, tv, 0.22, idx * 0.9);
      }

      // Wooden benches tucked between trees along alternate sides (Photos 2 & 4!)
      if (idx % 2 === 0 && u + spacing * 0.5 < treeEnd) {
        const benchU = u + spacing * 0.5;
        const side = (idx / 2) % 2 === 0 ? -1 : 1;
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.09, 0.5), woodMat);
        seat.position.y = 0.46;
        seat.castShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.4, 0.08), woodMat);
        back.position.set(0, 0.72, -0.22);
        const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.46), ironMat);
        l1.position.set(-0.72, 0.23, 0);
        const l2 = l1.clone();
        l2.position.x = 0.72;
        bench.add(seat, back, l1, l2);
        this._place(bench, benchU, vCenter + side * (treeOffV - 0.15), 0.3, side > 0 ? Math.PI : 0);
      }

      // Tall sleek brushed-grey cylindrical lamp posts along the centerline (Photos 1–4!)
      if (idx % 2 === 0) {
        const lamp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.2, 8), poleMat);
        pole.position.y = 3.1;
        pole.castShadow = true;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.25, 10), poleMat);
        head.position.y = 6.2;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bulbMat);
        bulb.position.y = 6.1;
        lamp.add(pole, head, bulb);
        this._place(lamp, u, vCenter, 0.28);
      }
      idx++;
    }

    // Extra sleek grey pole right at the East rounded nose (exact Photo 2 & 3 foreground pole!)
    const nosePole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 6.2, 8), poleMat);
    nosePole.castShadow = true;
    this._place(nosePole, uEnd - 3.2, vCenter + 0.8, 3.35);

    // Dark manhole cover on East nose (Photo 2!)
    const manhole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 0.7, metalness: 0.4 })
    );
    this._place(manhole, uEnd - 4.2, vCenter - 1.2, 0.305);

    // Recycling containers near the Carrer de Mercè Rodoreda West nose (visible in Photo 4!)
    if (binsWest) {
      const binMat = new THREE.MeshStandardMaterial({ color: 0x525b66, roughness: 0.75 });
      for (const offset of [-1.2, 1.0]) {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 1.05), binMat);
        bin.castShadow = true;
        this._place(bin, uStart + 2.2, vCenter + offset, 0.9);
      }
    }
  }

  _createTipuanaTree(scale = 1.0) {
    // Graceful broad-canopy Mediterranean tipuana / acacia tree (exact Photos 1–4!)
    const g = new THREE.Group();
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6e5d4f, roughness: 0.95 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x558c38, roughness: 0.88, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x6ba342, roughness: 0.88, flatShading: true });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 3.6, 7), barkMat);
    trunk.position.y = 1.8;
    trunk.castShadow = true;
    g.add(trunk);

    // Wide spreading airy umbrella foliage lobes (starts cleanly at y = 3.6m so people walk underneath!)
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.85, 1), leafMat1);
    c1.position.set(0, 5.1, 0);
    c1.scale.set(1.38, 0.68, 1.38);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), leafMat2);
    c2.position.set(1.5, 4.9, 0.8);
    c2.scale.set(1.2, 0.62, 1.2);
    c2.castShadow = true;
    const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), leafMat1);
    c3.position.set(-1.3, 5.0, -0.7);
    c3.scale.set(1.15, 0.6, 1.15);
    c3.castShadow = true;

    g.add(c1, c2, c3);
    g.scale.setScalar(scale);
    return g;
  }

  // =========================================================================
  // 3. ZEBRA CROSSWALKS & PAINTED WHITE YIELD TRIANGLES AT ALL CROSS STREETS
  // =========================================================================
  _buildCrosswalkAndYieldMarkings() {
    const paintMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.65 });

    // Cross streets along Passeig de les Corts Catalanes: Lluís Companys (+35), Tarradellas (-64), Chamizo (-123.5), Rodoreda (-182.5)
    for (const cu of [34.5, -63.8, -123.4, -182.6]) {
      // Zebra crosswalks on BOTH North (v = -56.2) and South (v = -39.2) carriageways!
      for (const laneV of [-56.2, -39.2]) {
        for (let s = -2.2; s <= 2.2; s += 0.9) {
          this._buildDrapedLineUV(
            [
              [cu - 1.35, laneV + s],
              [cu + 1.35, laneV + s],
            ],
            0.44,
            0.235,
            paintMat
          );
        }
      }

      // White dashed yield line + painted white Yield Triangle (Ceda el paso) on approach (Photos 1 & 3!)
      if (cu < 0) {
        // Dashed line across South lane approaching cross street
        for (let s = -2.2; s <= 2.2; s += 1.1) {
          this._buildDrapedLineUV(
            [
              [cu + 3.2, -39.2 + s - 0.3],
              [cu + 3.2, -39.2 + s + 0.3],
            ],
            0.45,
            0.235,
            paintMat
          );
        }
        // Hollow-style white yield triangle on asphalt
        const triU = cu + 5.8;
        const triV = -39.2;
        this._buildDrapedLineUV([[triU - 1.3, triV], [triU + 1.2, triV - 0.85]], 0.28, 0.235, paintMat);
        this._buildDrapedLineUV([[triU - 1.3, triV], [triU + 1.2, triV + 0.85]], 0.28, 0.235, paintMat);
        this._buildDrapedLineUV([[triU + 1.2, triV - 0.85], [triU + 1.2, triV + 0.85]], 0.28, 0.235, paintMat);
      }
    }
  }

  // =========================================================================
  // 4. TRAFFIC SIGNS: RED NO-ENTRY (DIRECCIÓN PROHIBIDA) & PEDESTRIAN SIGNS
  // =========================================================================
  _buildTrafficSigns() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4 });
    const noEntryTex = this._createNoEntrySignTexture();
    const noEntryMat = new THREE.MeshStandardMaterial({ map: noEntryTex, roughness: 0.45 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 });

    // Place No Entry signs at the rounded East noses of each rambla island (Photo 2 iconic red circle!)
    for (const isl of this.islands) {
      const sg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.55, 8), poleMat);
      pole.position.y = 1.28;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.04, 18),
        [backMat, noEntryMat, noEntryMat]
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.y = 2.28;
      disc.castShadow = true;
      sg.add(pole, disc);
      this._place(sg, isl.uEnd - 1.2, isl.vCenter + 2.8, 0.28);
    }
  }

  _buildDrapedLineUV(uvPts, width, lift, mat) {
    const hw = width * 0.5;
    const positions = [];
    const indices = [];
    let vOff = 0;

    for (let i = 0; i < uvPts.length - 1; i++) {
      const [u0, v0] = uvPts[i];
      const [u1, v1] = uvPts[i + 1];
      const du = u1 - u0, dv = v1 - v0;
      const len = Math.hypot(du, dv);
      if (len < 0.05) continue;
      const nu = (-dv / len) * hw;
      const nv = (du / len) * hw;

      const [x0, z0] = this.toWorld(u0 + nu, v0 + nv);
      const [x1, z1] = this.toWorld(u0 - nu, v0 - nv);
      const [x2, z2] = this.toWorld(u1 - nu, v1 - nv);
      const [x3, z3] = this.toWorld(u1 + nu, v1 + nv);

      positions.push(
        x0, this._h(x0, z0) + lift, z0,
        x1, this._h(x1, z1) + lift, z1,
        x2, this._h(x2, z2) + lift, z2,
        x3, this._h(x3, z3) + lift, z3
      );
      indices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
      vOff += 4;
    }

    if (positions.length === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  _createReddishRamblaTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle aggregate grain of Catalan porphyry/granitic rambla surface
    for (let i = 0; i < 650; i++) {
      const v = 212 + ((i * 31) % 42);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 6})`;
      ctx.fillRect((i * 47) % 128, (i * 89) % 128, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createNoEntrySignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 52, 92, 24);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.2 + factor * 2.2;
    }
  }
}
