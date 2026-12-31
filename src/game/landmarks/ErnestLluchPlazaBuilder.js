import * as THREE from 'three';

export const campsaBuildingIds = new Set([
  '7607803DG3070N_part3',
  '7607803DG3070N_part4',
]);

/**
 * 1:1 recreation of the Plaça Ernest Lluch district of Montmeló (Catastro + Google Earth/Street View):
 * - CAP MONTMELÓ (7607404DG3070N): 3-storey grey-concrete health centre with ribbon windows, glass stair
 *   tower with blue "CAP" banner, rooftop railing + round tank, low white entrance wing with canopy and
 *   sliding doors facing the park, cars parked along the Ronda del Pedregar frontage.
 * - HOTEL MONTMELÓ + EL TAPEO (7607802DG3070N): white-grey hotel with blue-framed windows, vertical "HOTEL"
 *   sign, rooftop "H" box, dark charcoal single-storey "El tapeo" braseria with black awnings and corten planters.
 * - CAMPSA EXPRESS: open forecourt, orange/blue canopy, pump islands and glazed shop.
 * - PLAÇA ERNEST LLUCH PARK: sandy plaza with brick paving, ~20 trees, fenced children's playground with slide,
 *   rusty corten sculpture, bus shelter + MUPI, black granite cube bollards, olive tree, benches, lamp posts.
 */
export class ErnestLluchPlazaBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;
    this.lampBulbs = [];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  build() {
    this._buildCAP();
    this._buildHotelAndTapeo();
    this._buildGasStation();
    this._buildPlazaPark();
  }

  // ------------------------------------------------------------------ helpers
  _mat(c, r = 0.84, extra = {}) {
    return new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
  }

  _inPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
    }
    return inside;
  }

  _outNormal(poly, i) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    let nx = dz / len, nz = -dx / len;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (this._inPoly(mx + nx * 0.4, mz + nz * 0.4, poly)) {
      nx = -nx;
      nz = -nz;
    }
    return { nx, nz, len, mx, mz, dx, dz };
  }

  _minGround(poly) {
    return Math.min(...poly.map(([x, z]) => this._h(x, z))) - 0.1;
  }

  _extrude(poly, y0, y1, mats) {
    const shape = new THREE.Shape();
    shape.moveTo(poly[0][0], -poly[0][1]);
    for (let i = 1; i < poly.length; i++) shape.lineTo(poly[i][0], -poly[i][1]);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mats);
    m.position.y = y0;
    m.castShadow = true;
    m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  _windowGrid(poly, edgeIdx, y0, rowYs, spacing, w, h, frameMat, glassMat, offset = 0.08, inset = 1.3) {
    const e = this._outNormal(poly, edgeIdx);
    if (e.len < 4) return;
    const cols = Math.max(1, Math.floor((e.len - inset * 2) / spacing) + 1);
    const ux = e.dx / e.len, uz = e.dz / e.len;
    const yaw = Math.atan2(-e.dz, e.dx);
    const startOff = (e.len - (cols - 1) * spacing) / 2;
    for (const ry of rowYs) {
      for (let c = 0; c < cols; c++) {
        const t = startOff + c * spacing;
        const x = poly[edgeIdx][0] + ux * t + e.nx * offset;
        const z = poly[edgeIdx][1] + uz * t + e.nz * offset;
        const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.1), frameMat);
        fr.position.set(x, y0 + ry, z);
        fr.rotation.y = yaw;
        const gl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), glassMat);
        gl.position.set(x + e.nx * 0.02, y0 + ry, z + e.nz * 0.02);
        gl.rotation.y = yaw;
        this.scene.add(fr, gl);
      }
    }
  }

  _ribbon(poly, edgeIdx, y0, ry, h, glassMat, frameMat, offset = 0.08) {
    const e = this._outNormal(poly, edgeIdx);
    if (e.len < 4) return;
    const yaw = Math.atan2(-e.dz, e.dx);
    const x = e.mx + e.nx * offset, z = e.mz + e.nz * offset;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(e.len - 1.4, h + 0.22, 0.1), frameMat);
    fr.position.set(x, y0 + ry, z);
    fr.rotation.y = yaw;
    const gl = new THREE.Mesh(new THREE.BoxGeometry(e.len - 1.6, h, 0.13), glassMat);
    gl.position.set(x + e.nx * 0.02, y0 + ry, z + e.nz * 0.02);
    gl.rotation.y = yaw;
    this.scene.add(fr, gl);
  }

  _textTex(lines, w, h, bg, fg, fonts = [], extra = null) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (extra) extra(ctx, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((t, i) => {
      ctx.font = fonts[i] || `700 ${Math.floor(h / (n + 1))}px Outfit, sans-serif`;
      ctx.fillText(t, w / 2, (h * (i + 1)) / (n + 1));
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _signBox(w, h, d, tex, plainColor = 0x333a40) {
    const plain = this._mat(plainColor, 0.6);
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [plain, plain, plain, plain, face, face]);
  }

  _facing(obj, nx, nz) {
    obj.rotation.y = Math.atan2(nx, nz);
  }

  _drapedPoly(poly, mat, off = 0.16, cell = 1.6) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of poly) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const nx = Math.ceil((maxX - minX) / cell), nz = Math.ceil((maxZ - minZ) / cell);
    const pos = [], idx = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = minX + i * cell, z = minZ + j * cell;
        pos.push(x, this._h(x, z) + off, z);
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const cx = minX + (i + 0.5) * cell, cz = minZ + (j + 0.5) * cell;
        if (!this._inPoly(cx, cz, poly)) continue;
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  _car(colorHex) {
    const car = new THREE.Group();
    const body = this._mat(colorHex, 0.35, { metalness: 0.25 });
    const glass = this._mat(0x1e293b, 0.2, { metalness: 0.45 });
    const wheel = this._mat(0x17191c, 0.9);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.66, 1.75), body);
    ch.position.y = 0.6;
    ch.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 1.54), body);
    cab.position.set(-0.15, 1.18, 0);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.4, 1.58), glass);
    gl.position.set(-0.15, 1.16, 0);
    car.add(ch, cab, gl);
    const wg = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8);
    wg.rotateX(Math.PI / 2);
    for (const wx of [-1.2, 1.2]) for (const wz of [-0.82, 0.82]) {
      const w = new THREE.Mesh(wg, wheel);
      w.position.set(wx, 0.3, wz);
      car.add(w);
    }
    return car;
  }

  _tree(x, z, s = 1, mat = null) {
    const y = this._h(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 3.4 * s, 6), this._mat(0x5a4636, 0.95));
    trunk.position.y = 1.7 * s;
    const leaf = mat || this._mat(0x4a7a30, 0.92, { flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1 * s, 1), leaf);
    c1.position.y = 4.4 * s;
    c1.scale.set(1.15, 0.92, 1.15);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 * s, 1), leaf);
    c2.position.set(0.9 * s, 3.6 * s, 0.5 * s);
    g.add(trunk, c1, c2);
    this.scene.add(g);
  }

  _lamp(x, z, yaw = 0) {
    const y = this._h(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const gm = this._mat(0x8b949c, 0.45, { metalness: 0.55 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.4, 8), gm);
    pole.position.y = 3.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.12), gm);
    arm.position.set(0.7, 6.4, 0);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xfff2c9), emissiveIntensity: 0.2 });
    this.lampBulbs.push(bulbMat);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.34), bulbMat);
    head.position.set(1.4, 6.35, 0);
    g.add(pole, arm, head);
    this.scene.add(g);
  }

  _poleSign(x, z, kind, yaw = 0) {
    const y = this._h(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.5, 8), this._mat(0x94a3b8, 0.45, { metalness: 0.5 }));
    pole.position.set(x, y + 1.25, z);
    let disc;
    if (kind === 'noentry') {
      disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 18), this._mat(0xdc2626, 0.45));
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), this._mat(0xffffff, 0.4));
      bar.position.set(x, y + 2.3, z);
      bar.rotation.y = yaw;
      this.scene.add(bar);
    } else {
      disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 18), this._mat(0x1d4ed8, 0.45));
    }
    disc.rotation.x = Math.PI / 2;
    disc.rotation.z = yaw;
    disc.position.set(x, y + 2.3, z);
    this.scene.add(pole, disc);
  }

  _addCol(id, pts) {
    if (this.collision && this.collision.addPolyCollider) this.collision.addPolyCollider(id, pts);
  }

  // ================================================================ 1. CAP
  _buildCAP() {
    const p1 = [[230.9, -249.6], [219.3, -256.9], [224.1, -264.4], [241.7, -253.2], [243.1, -260], [246.7, -259.2], [245, -251.1], [256.1, -244], [251.4, -236.6], [246.7, -239.6]];
    const p2 = [[226.1, -243.1], [229.1, -243.1], [230.9, -249.6], [246.7, -239.6], [245.3, -233], [244.9, -231.1], [234.7, -232.6], [227, -241.6], [225.7, -243.1]];

    const concrete = this._mat(0xc3c1ba, 0.88);
    const roofM = this._mat(0x9a9a96, 0.9);
    const whiteWall = this._mat(0xece9e1, 0.82);
    const dark = this._mat(0x2f3a45, 0.3, { metalness: 0.4 });
    const frame = this._mat(0x7c8288, 0.5, { metalness: 0.4 });
    const glass = this._mat(0xa9bccd, 0.18, { metalness: 0.45, transparent: true, opacity: 0.62 });

    const g1 = this._minGround(p1);
    this._extrude(p1, g1 - 2.5, g1 + 11.5, [roofM, concrete]);
    const g2 = this._minGround(p2);
    this._extrude(p2, g2 - 2.5, g2 + 4.5, [roofM, whiteWall]);

    // Ribbon windows (2 rows) on concrete faces — exact Street View (Photo 6)
    for (let i = 2; i < p1.length; i++) {
      if (i === 9) continue; // shared with the low entrance wing
      for (const ry of [3.2, 7.2]) this._ribbon(p1, i, g1, ry, 1.15, dark, frame);
    }
    this._ribbon(p1, 9, g1, 7.2, 1.15, dark, frame);
    for (let i = 0; i < p2.length; i++) {
      if (i === 2 || i === 5) continue;
      this._ribbon(p2, i, g2, 2.3, 1.0, dark, frame);
    }

    // Glass stair tower at the SW corner (edges 0 & 1) with blue CAP banner
    for (const ei of [0, 1]) {
      const e = this._outNormal(p1, ei);
      const yaw = Math.atan2(-e.dz, e.dx);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(e.len - 0.2, 10.4, 0.18), glass);
      gl.position.set(e.mx + e.nx * 0.14, g1 + 5.6, e.mz + e.nz * 0.14);
      gl.rotation.y = yaw;
      this.scene.add(gl);
      for (let k = 0; k <= 4; k++) {
        const t = -e.len / 2 + (e.len * k) / 4;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 10.4, 0.24), frame);
        m.position.set(e.mx + (e.dx / e.len) * t + e.nx * 0.16, g1 + 5.6, e.mz + (e.dz / e.len) * t + e.nz * 0.16);
        m.rotation.y = yaw;
        this.scene.add(m);
      }
      for (const fy of [3.9, 7.5, 11.1]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(e.len, 0.3, 0.3), concrete);
        band.position.set(e.mx + e.nx * 0.14, g1 + fy, e.mz + e.nz * 0.14);
        band.rotation.y = yaw;
        this.scene.add(band);
      }
    }
    {
      const e = this._outNormal(p1, 1);
      const banner = this._signBox(5.2, 0.9, 0.16, this._textTex(['CAP MONTMELÓ', 'Institut Català de la Salut'], 512, 96, '#1e4f9c', '#ffffff', ['800 40px Outfit, sans-serif', '500 22px Outfit, sans-serif']));
      banner.position.set(e.mx + e.nx * 0.42, g1 + 4.8, e.mz + e.nz * 0.42);
      this._facing(banner, e.nx, e.nz);
      this.scene.add(banner);
      // red-brick lower entrance block under the tower (Photo 6)
      const brick = new THREE.Mesh(new THREE.BoxGeometry(e.len, 3.4, 0.5), this._mat(0x8a3a2e, 0.9));
      brick.position.set(e.mx + e.nx * 0.2, g1 + 1.7, e.mz + e.nz * 0.2);
      brick.rotation.y = Math.atan2(-e.dz, e.dx);
      this.scene.add(brick);
    }

    // Rooftop railing + round water tank
    const railMat = this._mat(0xcbd5e1, 0.35, { metalness: 0.7 });
    for (let i = 0; i < p1.length; i++) {
      const e = this._outNormal(p1, i);
      const yaw = Math.atan2(-e.dz, e.dx);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(e.len, 0.06, 0.06), railMat);
      rail.position.set(e.mx - e.nx * 0.2, g1 + 12.55, e.mz - e.nz * 0.2);
      rail.rotation.y = yaw;
      const rail2 = rail.clone();
      rail2.position.y = g1 + 12.1;
      this.scene.add(rail, rail2);
      const n = Math.max(2, Math.round(e.len / 2.2));
      for (let k = 0; k <= n; k++) {
        const t = -e.len / 2 + (e.len * k) / n;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 5), railMat);
        post.position.set(e.mx + (e.dx / e.len) * t - e.nx * 0.2, g1 + 12.0, e.mz + (e.dz / e.len) * t - e.nz * 0.2);
        this.scene.add(post);
      }
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 2.8, 20), this._mat(0xbab8b0, 0.9));
    tank.position.set(243.5, g1 + 12.9, -246.5);
    tank.castShadow = true;
    const ac1 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 1.3), this._mat(0xe2e8f0, 0.55));
    ac1.position.set(250.5, g1 + 12.2, -243);
    const ac2 = ac1.clone();
    ac2.position.set(252.3, g1 + 12.2, -240.4);
    this.scene.add(tank, ac1, ac2);

    // Entrance on the park-facing wing (edge 5: (244.9,-231.1) -> (234.7,-232.6))
    {
      const e = this._outNormal(p2, 5);
      const mx = e.mx, mz = e.mz;
      const yaw = Math.atan2(-e.dz, e.dx);
      const doors = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.7, 0.18), this._mat(0x1c2c33, 0.15, { metalness: 0.5, emissive: new THREE.Color(0xffe7b8), emissiveIntensity: 0.18 }));
      doors.position.set(mx + e.nx * 0.12, g2 + 1.55, mz + e.nz * 0.12);
      doors.rotation.y = yaw;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 3.4), this._mat(0x6b6f75, 0.6));
      canopy.position.set(mx + e.nx * 1.7, g2 + 3.35, mz + e.nz * 1.7);
      canopy.rotation.y = yaw;
      canopy.castShadow = true;
      this.scene.add(doors, canopy);
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.3, 8), railMat);
        col.position.set(mx + e.nx * 3.2 + (e.dx / e.len) * 3.1 * side, g2 + 1.65, mz + e.nz * 3.2 + (e.dz / e.len) * 3.1 * side);
        this.scene.add(col);
      }
      const plate = this._signBox(1.6, 0.5, 0.06, this._textTex(['CAP'], 128, 64, '#1e4f9c', '#ffffff', ['800 40px Outfit, sans-serif']));
      plate.position.set(mx + e.nx * 0.3, g2 + 3.9, mz + e.nz * 0.3);
      this._facing(plate, e.nx, e.nz);
      this.scene.add(plate);
      // brick-red forecourt + blue disabled bay marking (Photo 4)
      const ap = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), this._mat(0xb06a58, 0.9));
      ap.rotation.x = -Math.PI / 2;
      ap.rotation.z = -yaw;
      ap.position.set(mx + e.nx * 3.2, this._h(mx + e.nx * 3.2, mz + e.nz * 3.2) + 0.22, mz + e.nz * 3.2);
      ap.receiveShadow = true;
      this.scene.add(ap);
    }

    // Parked cars along the Ronda del Pedregar frontage (edge 2) — Photo 6
    {
      const e = this._outNormal(p1, 2);
      const yaw = Math.atan2(-e.dz, e.dx);
      const cols = [0x1e293b, 0x1d4ed8, 0xf8fafc, 0xdc2626, 0x111827, 0x334155];
      for (let k = 0; k < 6; k++) {
        const t = -e.len / 2 + 2.2 + k * 3.3;
        const x = e.mx + (e.dx / e.len) * t + e.nx * 3.6;
        const z = e.mz + (e.dz / e.len) * t + e.nz * 3.6;
        const car = this._car(cols[k]);
        car.position.set(x, this._h(x, z) + 0.04, z);
        car.rotation.y = yaw + Math.PI / 2;
        this.scene.add(car);
      }
      this._poleSign(e.mx + e.nx * 5.2 - (e.dx / e.len) * 9, e.mz + e.nz * 5.2 - (e.dz / e.len) * 9, 'nopark', yaw);
    }
    this._poleSign(257.5, -250, 'noentry', 0.6);
    // grassy bank + red-brick retaining wall right of the CAP (Photo 6 right)
    const bank = [[256, -244], [262, -250], [268, -262], [258, -262], [250, -258]];
    this._drapedPoly(bank, this._mat(0x5d8a3a, 0.96), 0.2);
    const bw = new THREE.Mesh(new THREE.BoxGeometry(14, 1.5, 0.5), this._mat(0xb07a5a, 0.9));
    bw.position.set(259, this._h(259, -262) + 0.4, -262);
    bw.rotation.y = 0.2;
    this.scene.add(bw);
  }

  // ====================================================== 2. HOTEL + EL TAPEO
  _buildHotelAndTapeo() {
    const hotel3 = [[198.5, -269.2], [174.9, -284.1], [182.2, -295.7], [182.5, -296.1], [185.8, -294], [185.5, -293.6], [203.5, -282.2], [200.8, -278], [202.8, -276.8], [200.5, -272.8], [199.3, -273.6], [197.6, -270.5], [198.8, -269.8]];
    const hotel1 = [[205.2, -281.1], [202.8, -276.8], [200.8, -278], [203.5, -282.2], [185.5, -293.6], [185.8, -294], [205.4, -281.6]];
    const hotel2 = [[198.8, -269.8], [197.6, -270.5], [199.3, -273.6], [200.5, -272.8], [200.2, -272.2]];
    const hotel6 = [[201.3, -274.3], [202.4, -273.6], [199.3, -268.7], [198.5, -269.2], [198.7, -269.5], [198.8, -269.8], [200.2, -272.2], [200.5, -272.8]];
    const tapeo = [[174.6, -283.7], [174.9, -284.1], [198.5, -269.2], [198.3, -268.8], [195.2, -263.3], [168.1, -273.4]];

    const wall = this._mat(0xd4d8dc, 0.84);
    const roof = this._mat(0xb8bcc0, 0.9);
    const blueFrame = this._mat(0x2f5fa8, 0.5);
    const glass = this._mat(0x8fb4dc, 0.2, { metalness: 0.4 });
    const charcoal = this._mat(0x363a40, 0.82);

    const gh = this._minGround(hotel3);
    for (const [p, h, m] of [[hotel3, 9.85, wall], [hotel1, 6.8, wall], [hotel2, 9.85, wall], [hotel6, 6.8, wall]]) {
      this._extrude(p, gh - 2.5, gh + h, [roof, m]);
    }
    // blue-framed square windows (Photo 5)
    for (let i = 0; i < hotel3.length; i++) {
      if (i === 0) continue; // wall shared with El Tapeo roofline (SW)
      this._windowGrid(hotel3, i, gh, [5.7, 8.3], 3.1, 1.05, 1.15, blueFrame, glass);
    }
    this._windowGrid(hotel1, 4, gh, [4.0], 3.2, 1.05, 1.1, blueFrame, glass);

    // rooftop "H" box and vertical HOTEL sign on the corner facing Pl. Ernest Lluch
    const gt = this._h(198, -276);
    const box = this._signBox(3, 3.4, 3, this._textTex(['H'], 128, 128, '#c9ced3', '#2f5fa8', ['800 90px Outfit, sans-serif']), 0xb8bcc0);
    box.position.set(196.5, gh + 11.55, -277);
    this.scene.add(box);
    {
      const e = this._outNormal(hotel3, 6);
      const sign = this._signBox(0.7, 5.2, 0.35, this._textTex(['H', 'O', 'T', 'E', 'L'], 64, 320, '#f5f5f2', '#2f5fa8', ['800 54px Outfit, sans-serif', '800 54px Outfit, sans-serif', '800 54px Outfit, sans-serif', '800 54px Outfit, sans-serif', '800 54px Outfit, sans-serif']), 0xe5e7eb);
      sign.position.set(201.4 + e.nx * 0.2, gh + 7.1, -280.6 + e.nz * 0.2);
      this._facing(sign, e.nx, e.nz);
      this.scene.add(sign);
    }

    // El Tapeo: dark single-storey braseria (7607802DG3070N_part4)
    const gt2 = this._minGround(tapeo);
    this._extrude(tapeo, gt2 - 2.5, gt2 + 3.75, [this._mat(0x2a2d32, 0.9), charcoal]);
    {
      const e = this._outNormal(tapeo, 4); // long SW facade (195.2,-263.3)->(168.1,-273.4)
      const yaw = Math.atan2(-e.dz, e.dx);
      const ux = e.dx / e.len, uz = e.dz / e.len;
      const sign = this._signBox(7.5, 1.0, 0.14, this._textTex(['El tapeo'], 512, 96, '#2c3036', '#f1f1ee', ['italic 600 62px Georgia, serif']), 0x2c3036);
      sign.position.set(e.mx + ux * 4 + e.nx * 0.2, gt2 + 3.0, e.mz + uz * 4 + e.nz * 0.2);
      this._facing(sign, e.nx, e.nz);
      const sub = this._signBox(4.2, 0.45, 0.1, this._textTex(['BRASERIA · RESTAURANT'], 512, 64, '#16181b', '#e5e7eb', ['600 34px Outfit, sans-serif']), 0x16181b);
      sub.position.set(e.mx + ux * 4 + e.nx * 0.22, gt2 + 2.1, e.mz + uz * 4 + e.nz * 0.22);
      this._facing(sub, e.nx, e.nz);
      const logo = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 22), this._mat(0x22262b, 0.5));
      logo.rotation.x = Math.PI / 2;
      logo.position.set(e.mx - ux * 9 + e.nx * 0.2, gt2 + 2.7, e.mz - uz * 9 + e.nz * 0.2);
      logo.rotation.z = yaw;
      this.scene.add(sign, sub, logo);
      // black retractable awnings over the terrace
      for (let k = 0; k < 3; k++) {
        const t = -e.len / 2 + 5 + k * 7;
        const aw = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 2.3), this._mat(0x15171a, 0.9));
        aw.position.set(e.mx + ux * t + e.nx * 1.2, gt2 + 2.7, e.mz + uz * t + e.nz * 1.2);
        aw.rotation.y = yaw;
        aw.rotation.z = 0.12;
        this.scene.add(aw);
      }
      // corten planters with shrubs & olive pots (Photo 5)
      const corten = this._mat(0x8b4a2b, 0.82);
      const shrub = this._mat(0x3f7331, 0.92, { flatShading: true });
      for (let k = 0; k < 8; k++) {
        const t = -e.len / 2 + 3 + k * 3.2;
        const px = e.mx + ux * t + e.nx * 3.0, pz = e.mz + uz * t + e.nz * 3.0;
        const pl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.7), corten);
        pl.position.set(px, this._h(px, pz) + 0.45, pz);
        pl.rotation.y = yaw;
        const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), shrub);
        sh.position.set(px, this._h(px, pz) + 1.2, pz);
        this.scene.add(pl, sh);
      }
      // 2 SUVs parked in front
      for (const [t, col] of [[-5, 0x4b4f55], [-2, 0x14161a]]) {
        const x = e.mx + ux * t + e.nx * 7.4, z = e.mz + uz * t + e.nz * 7.4;
        const car = this._car(col);
        car.position.set(x, this._h(x, z) + 0.04, z);
        car.rotation.y = yaw + Math.PI / 2 + 0.2;
        this.scene.add(car);
      }
    }
  }

  _buildGasStation() {
    const gx = 172;
    const gz = -249;
    const yaw = 1.07;
    const rect = (x0, x1, z0, z1) => this._localRect(gx, gz, yaw, x0, x1, z0, z1);
    this._drapedPoly(rect(-23, 18, -15, 14), this._mat(0xb7b2a8), 0.13, 0.8);

    const group = new THREE.Group();
    group.name = 'Campsa Express';
    group.position.set(gx, this._h(gx, gz), gz);
    group.rotation.y = yaw;
    this.scene.add(group);
    const concrete = this._mat(0xbdb9af);
    const white = this._mat(0xe4e1d7);
    const navy = this._mat(0x102956);
    const orange = this._mat(0xe7773c);
    const dark = this._mat(0x26343b);
    const black = this._mat(0x161b1d);
    const teal = this._mat(0x218da2);
    const glass = this._mat(0x32484a, 0.32);
    const silver = this._mat(0x939698);
    const light = this._mat(0xffffff, 0.5, { emissive: 0xfff1d7 });
    this.lampBulbs.push(light);

    const box = (mat, w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const ground = (x, z) => {
      const [[wx, wz]] = rect(x, x, z, z);
      return this._h(wx, wz) - group.position.y + 0.14;
    };
    const sign = (w, h, x, y, z, angle, texture) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this._mat(0xffffff, 0.65, { map: texture }));
      mesh.rotation.y = angle;
      mesh.position.set(x, y, z);
      group.add(mesh);
    };
    const fascia = (store, catalan, width) => this._textTex(
      [], width, 96, '#e47a41', '#fff', [],
      (ctx, w, h) => {
        ctx.fillStyle = '#102957';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.49, 0);
        ctx.quadraticCurveTo(w * 0.46, h, w * 0.38, h);
        ctx.lineTo(0, h);
        ctx.fill();
        ctx.textBaseline = 'middle';
        ctx.font = 'italic bold 51px Arial';
        ctx.fillStyle = '#f0894c';
        if (!store) ctx.fillText('C═', 17, 50);
        ctx.fillStyle = '#fff';
        ctx.font = 'italic bold 44px Arial';
        ctx.fillText(store ? 'botiga · tienda' : 'Campsa Express', store ? 24 : 100, 50, w * 0.36 - 20);
        ctx.fillStyle = '#212d4b';
        ctx.font = 'bold 47px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(catalan ? 'millor preu' : 'mejor precio', w * 0.73, 50);
      }
    );

    // The canopy is supported only by its columns, leaving the forecourt open.
    const canopy = box(white, 22, 0.18, 14, -10.5, 5.15, 3);
    canopy.castShadow = true;
    box(orange, 22, 0.95, 14, -10.5, 5.71, 3);
    sign(22, 0.95, -10.5, 5.71, 10.01, 0, fascia(false, true, 1536));
    sign(14, 0.95, -21.51, 5.71, 3, -Math.PI / 2, fascia(false, false, 1024));
    sign(14, 0.95, 0.51, 5.71, 3, Math.PI / 2, fascia(false, true, 1024));

    for (const x of [-18, -3]) {
      for (const z of [-0.9, 6.8]) {
        const base = ground(x, z);
        box(orange, 0.62, 4.12 - base, 0.64, x, (base + 4.12) / 2, z).castShadow = true;
        box(navy, 0.64, 0.94, 0.66, x, 4.59, z);
        box(light, 1.2, 0.035, 0.36, x + 1.4, 5.04, z);
        this._addCol('campsa-column-' + x + '-' + z, rect(x - 0.32, x + 0.32, z - 0.33, z + 0.33));
      }
    }

    for (const [i, x, z] of [[1, -18, 3.8], [2, -3, 3.8], [3, -18, -2.6], [4, -3, -2.6]]) {
      const y = ground(x, z);
      box(concrete, 1.48, 0.14, 2.45, x, y + 0.02, z);
      box(white, 0.94, 1.6, 0.53, x, y + 0.93, z);
      box(teal, 0.95, 0.57, 0.55, x, y + 0.41, z);
      box(dark, 0.49, 0.28, 0.023, x, y + 1.29, z + 0.27);
      for (const side of [-1, 1]) {
        const hoseX = x + side * 0.44;
        const endX = x + side * 0.57;
        const hose = new THREE.CatmullRomCurve3([
          new THREE.Vector3(hoseX, y + 1.28, z + 0.29),
          new THREE.Vector3(endX, y + 0.37, z + 0.42),
          new THREE.Vector3(endX, y + 0.19, z + 0.30),
          new THREE.Vector3(x + side * 0.27, y + 1.03, z + 0.30),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 14, 0.017, 5, false), black));
        box(side === 1 ? orange : navy, 0.08, 0.15, 0.1, x + side * 0.27, y + 1.06, z + 0.31);
        box(silver, 0.11, 0.86, 0.11, x + side * 0.64, y + 0.49, z + 0.83);
      }
      this._addCol('campsa-pump-' + i, rect(x - 0.74, x + 0.74, z - 0.4, z + 0.96));
    }

    // White service wing at the back and the shop to the right as seen from the road.
    const shopY = ground(5, -7);
    box(white, 30, 3.3, 6, 0, shopY + 1.49, -10);
    box(dark, 30.15, 0.16, 6.2, 0, shopY + 3.2, -10);
    box(orange, 2.9, 2.72, 0.14, -3.4, shopY + 1.36, -6.94);
    box(navy, 0.8, 1.9, 0.12, -3.4, shopY + 0.97, -6.84);
    box(teal, 0.82, 2.55, 0.07, 13.55, shopY + 1.32, -6.9);
    box(glass, 1.26, 1.12, 0.06, 14.6, shopY + 1.64, -6.91);
    box(dark, 15, 2.56, 0.13, 5.5, shopY + 1.28, -6.93);
    sign(15, 0.62, 5.5, shopY + 2.88, -6.86, 0, fascia(true, true, 1024));
    for (let i = 0; i < 6; i++) {
      const x = -0.75 + i * 2.5;
      const isDoor = i === 0;
      box(glass, 2.28, isDoor ? 2.28 : 1.66, 0.08, x, shopY + (isDoor ? 1.2 : 1.52), -6.82);
      box(silver, 0.048, 2.4, 0.055, x + 1.2, shopY + 1.22, -6.76);
      box(silver, 2.28, 0.034, 0.055, x, shopY + 1.05, -6.76);
    }
    for (const [x, z] of [[-5.8, -8.3], [0.2, -8.5], [9.6, -8.8]]) {
      box(silver, 0.94, 0.63, 0.55, x, shopY + 3.58, z);
      const vent = new THREE.Mesh(new THREE.CircleGeometry(0.21, 16), dark);
      vent.position.set(x, shopY + 3.58, z + 0.277);
      group.add(vent);
    }
    for (const x of [6.8, 12.5]) {
      box(black, 4.1, 0.55, 0.48, x, shopY + 0.36, -6.35);
      for (let i = 0; i < 9; i++) {
        box(orange, 0.29, 0.42, 0.32, x - 1.8 + i * 0.45, shopY + 0.35, -6.08);
      }
      box(black, 4.1, 0.055, 0.09, x, shopY + 0.29, -5.9);
    }
    this._addCol('campsa-shop', rect(-15, 15, -13, -7));

    const priceX = -21;
    const priceZ = 10.8;
    const priceY = ground(priceX, priceZ);
    box(orange, 1.5, 3.65, 0.4, priceX, priceY + 1.825, priceZ);
    const prices = this._textTex(['Campsa Express', '1.319', '1.469'], 256, 512, '#183048', '#ffd69e',
      ['bold 24px Arial', 'bold 59px monospace', 'bold 59px monospace']);
    sign(1.28, 2.65, priceX, priceY + 1.97, priceZ + 0.21, 0, prices);
    this._addCol('campsa-price-sign', rect(priceX - 0.75, priceX + 0.75, priceZ - 0.2, priceZ + 0.2));

    for (const [x, z] of [[2.3, 9.4], [9.5, 7.3], [13.7, 11]]) {
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.025, 20), dark);
      lid.position.set(x, ground(x, z) + 0.014, z);
      group.add(lid);
    }
  }

  _localRect(gx, gz, yaw, x0, x1, z0, z1) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const w = (lx, lz) => [gx + lx * c + lz * s, gz - lx * s + lz * c];
    return [w(x0, z0), w(x1, z0), w(x1, z1), w(x0, z1)];
  }

  // ============================================================ 4. PLAZA PARK
  _buildPlazaPark() {
    const plaza = [[188, -201], [218, -183], [246, -230], [245, -231], [235, -232], [226, -242], [220, -242], [212, -237]];
    // sandy ground + brick-red paved strips (aerial)
    this._drapedPoly(plaza, this._mat(0xcaa688, 0.97), 0.17);
    const brickPoly = [[210, -238], [220, -243], [227, -243], [236, -232.5], [246, -231], [241, -219], [224, -227], [207, -227]];
    this._drapedPoly(brickPoly, this._mat(0xb56a5a, 0.92), 0.2);
    const grey = this._mat(0x8d8a86, 0.9);
    this._drapedPoly([[214, -228], [217, -229.5], [226, -241], [223, -242]], grey, 0.215);
    this._drapedPoly([[228, -224], [231, -226], [239, -232], [236, -233]], grey, 0.215);

    // trees along the north edge & scattered (aerial + Photo 3)
    for (const [x, z, s] of [[205, -232, 1.05], [211, -235, 1.1], [217, -238, 1.0], [223, -236, 1.15], [229, -229, 1.0],
      [196, -203, 1.0], [199, -212, 1.1], [204, -221, 1.0], [205, -216, 0.95], [213, -222, 1.05], [219, -218, 1.0],
      [226, -211, 1.1], [233, -215, 1.0], [224, -199, 1.05], [231, -205, 0.95], [200, -197, 0.9], [238, -214, 1.0]]) {
      this._tree(x, z, s);
    }
    // olive tree (Photo 3)
    {
      const y = this._h(204, -228);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), this._mat(0x6b5a48, 0.95));
      tr.position.set(204, y + 0.8, -228);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), this._mat(0x7b8f5f, 0.92, { flatShading: true }));
      cr.position.set(204, y + 2.5, -228);
      cr.scale.set(1.2, 0.85, 1.2);
      this.scene.add(tr, cr);
    }

    // children's playground (Parc Infantil): sand pit + wooden fence + slide + benches
    {
      const px = 214, pz = -205;
      const pg = new THREE.Group();
      pg.position.set(px, this._h(px, pz) + 0.2, pz);
      pg.rotation.y = 0.55;
      const sand = new THREE.Mesh(new THREE.BoxGeometry(15, 0.14, 12), this._mat(0xe2cfa8, 0.98));
      pg.add(sand);
      const wood = this._mat(0x7b5a3c, 0.9);
      for (const [fw, fd, fx, fz] of [[15, 0.1, 0, -6], [15, 0.1, 0, 6], [0.1, 12, -7.5, 0], [0.1, 12, 7.5, 0]]) {
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.12, fd), wood);
        r1.position.set(fx, 0.75, fz);
        const r2 = r1.clone();
        r2.position.y = 0.4;
        pg.add(r1, r2);
      }
      for (let k = -7; k <= 7; k += 2.5) for (const z of [-6, 6]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), wood);
        p.position.set(k, 0.5, z);
        pg.add(p);
      }
      // blue/red slide tower
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 1.3), this._mat(0x1d4ed8, 0.6));
      tower.position.set(-1.5, 1.2, 0);
      const roofT = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.7, 4), this._mat(0xdc2626, 0.6));
      roofT.position.set(-1.5, 2.65, 0);
      roofT.rotation.y = Math.PI / 4;
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 3.0), this._mat(0xdc2626, 0.55));
      slide.position.set(-0.3, 1.0, 1.9);
      slide.rotation.x = -0.55;
      pg.add(tower, roofT, slide);
      for (const sx of [3, 4.6]) {
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), this._mat(0xfacc15, 0.5));
        spring.position.set(sx, 0.4, -2.5);
        const rider = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.35), this._mat(0xdc2626, 0.5));
        rider.position.set(sx, 0.85, -2.5);
        pg.add(spring, rider);
      }
      this.scene.add(pg);
    }

    // rusty corten sculpture on a circular brick base (aerial + Photo 4)
    {
      const sx = 233, sz = -226;
      const y = this._h(sx, sz);
      const baseM = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.3, 24), this._mat(0xb0a698, 0.9));
      baseM.position.set(sx, y + 0.3, sz);
      const cor = this._mat(0x7a4a32, 0.85, { metalness: 0.2 });
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.2, 2.6), cor);
      s1.position.set(sx, y + 2.4, sz);
      s1.rotation.y = 0.35;
      s1.rotation.z = 0.06;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 2.0), cor);
      s2.position.set(sx + 1.1, y + 1.9, sz + 0.3);
      s2.rotation.y = -0.5;
      s1.castShadow = s2.castShadow = true;
      this.scene.add(baseM, s1, s2);
      this._addCol('ernest_sculpture', [[sx - 2.2, sz - 2.2], [sx + 2.2, sz - 2.2], [sx + 2.2, sz + 2.2], [sx - 2.2, sz + 2.2]]);
    }

    // bus shelter + MUPI + 4 black granite cube bollards at the corner (Photo 3)
    {
      const bx = 222, bz = -239.5;
      const y = this._h(bx, bz);
      const dk = this._mat(0x2c3238, 0.5, { metalness: 0.5 });
      const roofB = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.5), dk);
      roofB.position.set(bx, y + 2.5, bz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 0.08), this._mat(0x9fb4c6, 0.2, { transparent: true, opacity: 0.5 }));
      back.position.set(bx, y + 1.3, bz - 0.7);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.4), this._mat(0x6b7280, 0.6));
      bench.position.set(bx, y + 0.5, bz - 0.4);
      this.scene.add(roofB, back, bench);
      for (const s of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), dk);
        post.position.set(bx + s, y + 1.25, bz + 0.6);
        this.scene.add(post);
      }
      const mupi = this._signBox(1.2, 2.0, 0.28, this._textTex(['Hora', '10:42', 'info'], 128, 192, '#101418', '#e5e7eb', ['600 22px Outfit, sans-serif', '800 40px JetBrains Mono, monospace', '600 22px Outfit, sans-serif']), 0x1a1f24);
      mupi.position.set(214.5, this._h(214.5, -238) + 1.15, -238);
      mupi.rotation.y = 0.4;
      this.scene.add(mupi);
      const cubeM = this._mat(0x23272c, 0.78);
      for (const [cx, cz] of [[206.5, -235.5], [209.4, -237], [212.2, -238.2], [201.5, -233]]) {
        const cb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), cubeM);
        cb.position.set(cx, this._h(cx, cz) + 0.4, cz);
        cb.rotation.y = 0.4;
        cb.castShadow = true;
        this.scene.add(cb);
      }
    }

    // benches, lamps, signs
    for (const [bx, bz, r] of [[205, -209, 0.5], [223, -213, 2.3], [196, -208, 0.5], [229, -218, 0.6]]) {
      const y = this._h(bx, bz);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.5), this._mat(0x6b4a2f, 0.9));
      seat.position.set(bx, y + 0.5, bz);
      seat.rotation.y = r;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.07), this._mat(0x6b4a2f, 0.9));
      back.position.set(bx, y + 0.85, bz);
      back.rotation.y = r;
      this.scene.add(seat, back);
    }
    for (const [lx, lz, yw] of [[200, -200, 2.0], [216, -190, 2.5], [236, -218, 0.3], [208, -241, 0.6], [231, -234, 0.2], [190, -216, 1.0]]) {
      this._lamp(lx, lz, yw);
    }
    this._poleSign(188, -204, 'noentry', 0.9);
    this._poleSign(224, -243.5, 'nopark', 0);
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) m.emissiveIntensity = 0.2 + factor * 2.2;
  }
}
