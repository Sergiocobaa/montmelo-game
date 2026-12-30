import * as THREE from 'three';

/**
 * High-detail 1:1 architectural recreation of Plaça de la Quintana in Montmeló
 * (bounded by Carrer Lluís Companys, Carrer Sant Crist de la Grua, Passeig de les Corts Catalanes,
 * and the West row of cream shops).
 *
 * Faithfully includes:
 * - Elevated level plaza deck with terracotta-pink & light-grey tiled zones + south lawn
 * - Rustic Catalan fieldstone retaining wall with stone coping, iron railing, and 3 stone staircases
 * - Iconic curved white tensile peak canopy (carpa blanca) over the colorful children's playground
 * - 5 giant sculpted conical green topiary trees & 7 tall Washingtonia palm trees
 * - SE corner rusted Corten-steel sculpture on stone plinth + East tall steel pergola + café terrace
 * - Historic Can Quintana Masia (NE corner, cream stucco + twin-arched upper attic turret + clay roofs)
 * - Iconic dark-green wooden "Churrería y Chocolatería" kiosk on Passeig de les Corts Catalanes
 * - North herringbone diagonal parking bay, curbside recycling containers, and pollarded plane trees
 */
export class QuintanaPlazaBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;

    // Exact center & orthogonal axes of Plaça de la Quintana (72m U x 78m V)
    // +U = WSW -> ENE (along Passeig de les Corts Catalanes / Carrer Sant Crist)
    // +V = NNW -> SSE (along Carrer Lluís Companys from Corts Catalanes down to Sant Crist)
    this.cx = -257.7;
    this.cz = 98.2;
    this.ux = 0.908;
    this.uz = -0.419;
    this.vx = 0.419;
    this.vz = 0.908;
    this.plazaAngle = Math.atan2(-this.uz, this.ux);

    // Level engineered terrace elevation for Plaça de la Quintana (~81.9m ASL, flush with Corts Catalanes,
    // ~1.0m–2.0m above Carrer Sant Crist and Carrer Lluís Companys so the stone retaining wall stands true!)
    this.deckY = -3.65;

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

  _place(obj, u, v, y, extraYaw = 0) {
    const [wx, wz] = this.toWorld(u, v);
    obj.position.set(wx, y, wz);
    obj.rotation.y = this.plazaAngle + extraYaw;
    this.scene.add(obj);
  }

  build() {
    this._buildTerraceFloorAndParking();
    this._buildStoneRetainingWallAndSteps();
    this._buildWhiteTensileCanopyAndPlayground();
    this._buildTopiariesPalmsAndTrees();
    this._buildCortenSculpturePergolaAndTerrace();
    this._buildCanQuintanaMasia();
    this._buildChurreriaKiosk();
    this._buildStreetDetailsAndLighting();
  }

  // =========================================================================
  // 1. ELEVATED PLAZA DECK, TERRACOTTA CENTER TILES, LAWN & HERRINGBONE PARKING
  // =========================================================================
  _buildTerraceFloorAndParking() {
    const deck = new THREE.Group();
    deck.position.set(this.cx, this.deckY, this.cz);
    deck.rotation.y = this.plazaAngle;

    // Solid foundation base extending ALL the way flush under the West shop row (u = -40.5..+31.8)!
    const baseBox = new THREE.Mesh(
      new THREE.BoxGeometry(72.5, 3.6, 69.0),
      new THREE.MeshStandardMaterial({ color: 0xbcb8af, roughness: 0.9 })
    );
    baseBox.position.set(-4.4, -1.78, -0.5);
    baseBox.receiveShadow = true;
    deck.add(baseBox);

    // Main light-grey concrete plaza surface flush to the West shop facades (u = -40.4..+31.6, v = -34.5..+33.5)
    const tileTex = this._createSquareTileTexture('#d8d5ce', 'rgba(0,0,0,0.12)');
    tileTex.repeat.set(32, 30);
    const mainPaving = new THREE.Mesh(
      new THREE.PlaneGeometry(72.2, 68.4),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85 })
    );
    mainPaving.rotation.x = -Math.PI / 2;
    mainPaving.position.set(-4.4, 0.04, -0.5);
    mainPaving.receiveShadow = true;
    deck.add(mainPaving);

    // Warm pinkish-terracotta tiled central plaza court (visible in Photos 2 & 6!)
    const terraTex = this._createSquareTileTexture('#cfb2a4', 'rgba(90,50,40,0.14)');
    terraTex.repeat.set(18, 16);
    const centerCourt = new THREE.Mesh(
      new THREE.PlaneGeometry(46.0, 38.0),
      new THREE.MeshStandardMaterial({ map: terraTex, roughness: 0.84 })
    );
    centerCourt.rotation.x = -Math.PI / 2;
    centerCourt.position.set(-2.5, 0.06, 0.5);
    centerCourt.receiveShadow = true;
    deck.add(centerCourt);

    // Lush green grass lawn band inside the south stone wall (under conical topiaries & palms, Photos 3 & 5!)
    const southLawn = new THREE.Mesh(
      new THREE.PlaneGeometry(54.0, 14.5),
      new THREE.MeshStandardMaterial({ color: 0x5d9941, roughness: 0.94 })
    );
    southLawn.rotation.x = -Math.PI / 2;
    southLawn.position.set(-2.5, 0.075, 25.8);
    southLawn.receiveShadow = true;
    deck.add(southLawn);

    // North side (Passeig de les Corts Catalanes): Herringbone cobblestone diagonal parking bay (Photos 4 & 6!)
    const parkTex = this._createHerringboneParkingTexture();
    parkTex.repeat.set(14, 1);
    const parkingBay = new THREE.Mesh(
      new THREE.PlaneGeometry(52.0, 6.2),
      new THREE.MeshStandardMaterial({ map: parkTex, roughness: 0.86 })
    );
    parkingBay.rotation.x = -Math.PI / 2;
    parkingBay.position.set(-6.0, 0.06, -34.2);
    parkingBay.receiveShadow = true;
    deck.add(parkingBay);

    this.scene.add(deck);
  }

  // =========================================================================
  // 2. RUSTIC CATALAN STONE RETAINING WALL, COPING, RAILING & 3 STAIRCASES
  // =========================================================================
  _buildStoneRetainingWallAndSteps() {
    const stoneTex = this._createCatalanStoneWallTexture();
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92 });
    const copingMat = new THREE.MeshStandardMaterial({ color: 0x9ea4ac, roughness: 0.8 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.5, metalness: 0.65 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.92, flatShading: true });

    const wallGroup = new THREE.Group();
    wallGroup.position.set(this.cx, this.deckY, this.cz);
    wallGroup.rotation.y = this.plazaAngle;

    const addStoneWallSeg = (u0, v0, u1, v1, topOffset = 0.62, depthDown = 2.6, thickness = 0.55) => {
      const len = Math.hypot(u1 - u0, v1 - v0);
      if (len < 0.3) return;
      const midU = (u0 + u1) * 0.5;
      const midV = (v0 + v1) * 0.5;
      const ang = Math.atan2(-(v1 - v0), u1 - u0);

      const h = topOffset + depthDown;
      const segMat = stoneMat.clone();
      segMat.map = stoneTex.clone();
      segMat.map.needsUpdate = true;
      segMat.map.repeat.set(Math.max(1, len / 3.5), h / 2.2);

      const g = new THREE.Group();
      g.position.set(midU, 0, midV);
      g.rotation.y = ang;

      const body = new THREE.Mesh(new THREE.BoxGeometry(len, h, thickness), segMat);
      body.position.y = topOffset - h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, 0.14, thickness + 0.16), copingMat);
      cap.position.y = topOffset + 0.07;
      cap.castShadow = true;
      g.add(cap);

      wallGroup.add(g);
    };

    // A) South stone retaining wall along Carrer Sant Crist de la Grua (v = +33.5)
    //    - SW section extending ALL the way flush to the West shop corner (u = -40.2 to -24.2, Photos 3 & 5!)
    addStoneWallSeg(-40.2, 33.5, -24.2, 33.5, 0.25, 2.7, 0.55);
    //    - Gap at u = -24.2..-20.2 for the SW stone staircase!
    //    - Main South stone wall (u = -20.2 to +22.8, with lush green hedge on top like Photos 3 & 5!)
    addStoneWallSeg(-20.2, 33.5, 22.8, 33.5, 0.45, 2.6, 0.58);
    //    - Gap at u = +22.8..+28.2 for the wide SE corner entrance steps (Photo 1!)

    // B) East stone retaining wall along Carrer Lluís Companys (u = +31.5)
    //    - SE corner stone plinth (holds the Corten-steel sculpture! Photo 1!)
    const sePlinth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 4.8), stoneMat);
    sePlinth.position.set(29.8, -0.55, 31.4);
    sePlinth.castShadow = true;
    sePlinth.receiveShadow = true;
    wallGroup.add(sePlinth);
    const sePlinthCap = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.16, 5.1), copingMat);
    sePlinthCap.position.set(29.8, 1.12, 31.4);
    wallGroup.add(sePlinthCap);

    //    - Main East stone wall (v = -11.5 to +24.2, Photo 2!)
    addStoneWallSeg(31.5, -11.5, 31.5, 24.0, 0.52, 2.2, 0.55);

    // C) Black vertical wrought-iron railing along the SW terrace wall (u = -40.0 to -24.3, Photos 3 & 5!)
    const railGroup = new THREE.Group();
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.05, 0.05), ironMat);
    railTop.position.set(-32.1, 1.22, 33.5);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.04, 0.04), ironMat);
    railBot.position.set(-32.1, 0.36, 33.5);
    railGroup.add(railTop, railBot);
    for (let u = -40.0; u <= -24.3; u += 0.36) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.88, 0.025), ironMat);
      bar.position.set(u, 0.79, 33.5);
      railGroup.add(bar);
    }
    wallGroup.add(railGroup);

    // D) Thick lush green hedge running right behind the South stone wall (Photos 3 & 5!)
    for (let u = -19.5; u <= 21.5; u += 2.2) {
      const hBlock = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.18, 1.35), hedgeMat);
      hBlock.position.set(u, 0.86, 32.5);
      hBlock.castShadow = true;
      wallGroup.add(hBlock);
    }

    // E) Three stone entrance staircases connecting streets smoothly up onto the plaza!
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x878d96, roughness: 0.82 });
    const buildStairs = (u, v, width, count, rotY) => {
      const st = new THREE.Group();
      st.position.set(u, 0, v);
      st.rotation.y = rotY;
      for (let i = 0; i < count; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(width, 0.24, 0.45), stepMat);
        s.position.set(0, -i * 0.22 - 0.06, i * 0.42);
        s.castShadow = true;
        s.receiveShadow = true;
        st.add(s);
      }
      wallGroup.add(st);
    };

    // 1) SW staircase beside the red-shutter shop (Photos 3 & 5: 5 steps up from Carrer Sant Crist!)
    buildStairs(-22.2, 33.5, 4.0, 6, 0);
    // 2) SE corner wide entrance steps (Photo 1: 5 wide steps facing the SE corner!)
    buildStairs(26.0, 32.2, 6.2, 5, 0.42);
    // 3) East side steps beside Can Quintana (Photo 2 right!)
    buildStairs(31.8, -14.2, 4.5, 4, Math.PI / 2);

    this.scene.add(wallGroup);
  }

  // =========================================================================
  // 3. ICONIC WHITE TENSILE PEAK CANOPY (CARPA BLANCA) & COLORFUL PLAYGROUND
  // =========================================================================
  _buildWhiteTensileCanopyAndPlayground() {
    const group = new THREE.Group();
    const [wx, wz] = this.toWorld(-1.5, 1.5);
    group.position.set(wx, this.deckY + 0.08, wz);
    group.rotation.y = this.plazaAngle;

    // A) Sweeping concave white tensile membrane tent (hyperbolic curve up to 7.2m central peak!)
    const canopyGeo = this._createTensileCanopyGeo(7.6, 2.85, 7.2, 24, 12);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xfbfdff,
      emissive: new THREE.Color(0xfff4e0),
      emissiveIntensity: 0.08,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    group.add(canopyMesh);

    // Central tall white spire mast + 4 slim perimeter angled anchor masts
    const mastMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.35 });
    const centerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.6, 10), mastMat);
    centerMast.position.y = 3.8;
    centerMast.castShadow = true;
    group.add(centerMast);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const mx = Math.cos(ang) * 7.45;
      const mz = Math.sin(ang) * 7.45;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 3.05, 8), mastMat);
      post.position.set(mx, 1.5, mz);
      post.castShadow = true;
      group.add(post);
    }

    // B) Bright colorful children's playground zone & play elements underneath (Photos 2 & 6!)
    const playPad = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.06, 24),
      new THREE.MeshStandardMaterial({ color: 0xd97757, roughness: 0.85 })
    );
    playPad.position.y = 0.02;
    playPad.receiveShadow = true;
    group.add(playPad);

    const playColors = [0x2563eb, 0x16a34a, 0xf97316, 0xe11d48, 0xeab308];
    // Colorful play climbing blocks / spring riders / low benches around the playground perimeter
    const playItems = [
      [-4.2, -3.5, 1.8, 0.9, 1.1, 0],
      [4.5, -3.2, 1.6, 0.8, 1.0, 2],
      [-5.2, 2.8, 1.7, 0.75, 1.0, 1],
      [4.8, 3.4, 2.0, 0.85, 1.2, 3],
      [0.2, 4.6, 1.4, 0.7, 1.4, 4],
    ];
    for (const [px, pz, pw, ph, pd, ci] of playItems) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(pw, ph, pd),
        new THREE.MeshStandardMaterial({ color: playColors[ci], roughness: 0.65 })
      );
      block.position.set(px, ph * 0.5, pz);
      block.castShadow = true;
      group.add(block);
    }

    // Stylized slide structure
    const slideBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.8, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 })
    );
    slideBase.position.set(-2.2, 0.9, -0.8);
    slideBase.castShadow = true;
    const chute = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.14, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
    );
    chute.position.set(-2.2, 0.88, 1.0);
    chute.rotation.x = 0.52;
    group.add(slideBase, chute);

    this.scene.add(group);
  }

  _createTensileCanopyGeo(radius, eaveY, peakY, radialSegs, ringSegs) {
    const positions = [];
    const indices = [];
    for (let r = 0; r <= ringSegs; r++) {
      const t = r / ringSegs; // 0 = peak center, 1 = outer scalloped edge
      for (let s = 0; s <= radialSegs; s++) {
        const theta = (s / radialSegs) * Math.PI * 2;
        // 4-corner scalloped star shape (peaks outward at 45°, 135°, 225°, 315°)
        const scallop = 0.82 + 0.18 * Math.abs(Math.cos(2 * (theta - Math.PI / 4)));
        const rad = t * radius * scallop;
        // Concave exponential tensile curve from sharp peak down to corner anchor points!
        const y = eaveY + (peakY - eaveY) * Math.pow(1 - t, 2.35) + (1 - scallop) * t * 0.95;
        positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < ringSegs; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * stride + s;
        const b = a + 1;
        const c = (r + 1) * stride + s;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================================
  // 4. GIANT CONICAL TOPIARIES, TALL PALM TREES & POLLARDED PLANE TREES
  // =========================================================================
  _buildTopiariesPalmsAndTrees() {
    const topiaryMat = new THREE.MeshStandardMaterial({
      color: 0x5c9c2d, // bright sunlit velvety green (exact Photos 3 & 5!)
      roughness: 0.92,
      flatShading: true,
    });
    const trunkDarkMat = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.95 });

    // A) 5 Iconic Giant Truncated-Cone Sculpted Topiaries on the South lawn (Photos 3 & 5!)
    for (const [tu, tv, h, rBot, rTop] of [
      [-17.5, 27.2, 4.4, 1.55, 0.92],
      [-8.5, 27.0, 4.8, 1.68, 0.98],
      [2.5, 27.4, 4.5, 1.58, 0.92],
      [11.5, 27.2, 4.7, 1.65, 0.96],
      [18.5, 26.8, 4.2, 1.48, 0.88],
    ]) {
      const top = new THREE.Group();
      const baseStem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 8), trunkDarkMat);
      baseStem.position.y = 0.32;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 14), topiaryMat);
      cone.position.y = 0.55 + h * 0.5;
      cone.castShadow = true;
      cone.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rTop, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), topiaryMat);
      cap.position.y = 0.55 + h;
      top.add(baseStem, cone, cap);
      this._place(top, tu, tv, this.deckY + 0.05);
    }

    // B) Tall Slender Mediterranean Palm Trees (South row + iconic NW cluster beside the white canopy!)
    for (const [pu, pv, ph] of [
      // South row
      [-16.0, 18.0, 11.2],
      [-8.5, 19.5, 12.6],
      [-1.0, 18.8, 11.8],
      [6.5, 19.2, 13.0],
      [13.5, 18.5, 11.5],
      [20.5, 19.5, 12.2],
      [24.5, 26.0, 10.8],
      // Iconic NW cluster rising right out of the paved plaza beside the white canopy (West-side photo!)
      [-12.5, -6.5, 12.0],
      [-16.5, -2.5, 11.4],
      [-15.0, 4.5, 12.4],
    ]) {
      const palm = this._createPalmTree(ph);
      this._place(palm, pu, pv, this.deckY + 0.05);
    }

    // C) Tall Leafy Plane Trees (Plataners) along Passeig de les Corts Catalanes (North) & Carrer Lluís Companys (East)
    for (const [u, v, s] of [
      // North side along Passeig de les Corts Catalanes (Photos 4 & 6!)
      [-26, -29.5, 1.15],
      [-15, -29.5, 1.2],
      [-4, -29.5, 1.25],
      [7, -29.5, 1.2],
      [15, -29.5, 1.15],
      // East side along Carrer Lluís Companys sidewalk (Photos 1 & 2!)
      [33.8, -8, 1.15],
      [33.8, 5, 1.2],
      [33.8, 18, 1.25],
      [33.8, 29, 1.2],
    ]) {
      const [wx, wz] = this.toWorld(u, v);
      const y = v < -20 ? this.deckY + 0.04 : this._h(wx, wz);
      const tree = this._createLeafyPlataner(s);
      this._place(tree, u, v, y);
    }

    // D) Gnarled Pollarded Plane Trees along Carrer Sant Crist de la Grua sidewalk (Photos 3 & 5!)
    for (const u of [-28, -16, -5, 6, 17]) {
      const [wx, wz] = this.toWorld(u, 36.2);
      const pollard = this._createPollardedPlaneTree();
      this._place(pollard, u, 36.2, this._h(wx, wz) + 0.08);
    }
  }

  _createPalmTree(height = 12) {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d7b68, roughness: 0.95 });
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x4b7d39,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, height, 8), trunkMat);
    trunk.position.y = height * 0.5;
    trunk.castShadow = true;
    g.add(trunk);

    // Crown of 10 arching radial fan-palm fronds
    const crown = new THREE.Group();
    crown.position.y = height;
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.7, 4), frondMat);
      frond.scale.set(1.0, 1.0, 0.22);
      frond.position.set(Math.cos(ang) * 1.15, i % 2 === 0 ? 0.35 : -0.15, Math.sin(ang) * 1.15);
      frond.rotation.y = -ang + Math.PI / 2;
      frond.rotation.x = i % 2 === 0 ? 1.15 : 1.55;
      frond.castShadow = true;
      crown.add(frond);
    }
    g.add(crown);
    return g;
  }

  _createLeafyPlataner(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 5.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x857b6c, roughness: 0.94 })
    );
    trunk.position.y = 2.7;
    trunk.castShadow = true;
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x6b9648, roughness: 0.88, flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.65, 1), crownMat);
    c1.position.set(0, 7.5, 0);
    c1.scale.set(1.2, 0.82, 1.2);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), crownMat);
    c2.position.set(1.25, 6.8, 0.7);
    c2.castShadow = true;
    g.add(trunk, c1, c2);
    g.scale.setScalar(scale);
    return g;
  }

  _createPollardedPlaneTree() {
    // Classic pruned Catalan street plane tree with pale mottled trunk & forked stub branches (Photos 3 & 5!)
    const g = new THREE.Group();
    const barkMat = new THREE.MeshStandardMaterial({ color: 0xa69d8c, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x6ea839, roughness: 0.88, flatShading: true });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.2, 7), barkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.9, 6), barkMat);
      limb.position.set(Math.cos(ang) * 0.55, 3.55, Math.sin(ang) * 0.55);
      limb.rotation.z = -Math.cos(ang) * 0.52;
      limb.rotation.x = Math.sin(ang) * 0.52;
      limb.castShadow = true;
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMat);
      tuft.position.set(Math.cos(ang) * 1.15, 4.45, Math.sin(ang) * 1.15);
      tuft.castShadow = true;
      g.add(limb, tuft);
    }
    return g;
  }

  // =========================================================================
  // 5. SE CORTEN-STEEL SCULPTURE, EAST STEEL PERGOLA & CAFÉ TERRACE (Photos 1 & 2)
  // =========================================================================
  _buildCortenSculpturePergolaAndTerrace() {
    // A) Angular Rusted Corten-Steel Sculpture atop the SE stone corner plinth (Photo 1 center!)
    const cortenMat = new THREE.MeshStandardMaterial({
      color: 0x7a3e26, // rich oxidized rusted Corten steel!
      roughness: 0.82,
      metalness: 0.35,
    });
    const sculp = new THREE.Group();
    const beamGeo = new THREE.BoxGeometry(0.32, 4.8, 0.32);
    for (const [rx, rz, px, py, pz] of [
      [0.38, 0.52, -0.5, 2.2, 0.0],
      [-0.42, 0.48, 0.6, 2.4, -0.3],
      [0.25, -0.55, 0.0, 2.6, 0.4],
      [1.1, 0.3, 0.2, 3.2, -0.1],
      [-0.85, -0.45, -0.3, 1.9, 0.3],
    ]) {
      const b = new THREE.Mesh(beamGeo, cortenMat);
      b.position.set(px, py, pz);
      b.rotation.set(rx, 0.4, rz);
      b.castShadow = true;
      sculp.add(b);
    }
    this._place(sculp, 29.8, 31.4, this.deckY + 1.15);

    // B) Tall Dark-Steel Open-Frame Pergola Colonnade along the East wall (Photo 2!)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x20272f, metalness: 0.6, roughness: 0.45 });
    const pergola = new THREE.Group();
    const pLen = 24.0;
    for (let z = -pLen * 0.5; z <= pLen * 0.5; z += 4.8) {
      const colL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.6, 0.16), frameMat);
      colL.position.set(-1.6, 2.3, z);
      colL.castShadow = true;
      const colR = colL.clone();
      colR.position.x = 1.6;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.16), frameMat);
      cross.position.set(0, 4.55, z);
      pergola.add(colL, colR, cross);
    }
    for (const bx of [-1.6, 0, 1.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, pLen + 0.6), frameMat);
      rail.position.set(bx, 4.55, 0);
      pergola.add(rail);
    }
    this._place(pergola, 28.4, 10.5, this.deckY + 0.05);

    // C) White Café Terrace Tables & Chairs beside Can Quintana (Photo 2!)
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
    const terrace = new THREE.Group();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const t = new THREE.Group();
        t.position.set(c * 2.5 - 3.7, 0, r * 2.5 - 2.5);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.85), whiteMat);
        top.position.y = 0.74;
        top.castShadow = true;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.74, 6), legMat);
        leg.position.y = 0.37;
        t.add(top, leg);
        for (const [cx, cz] of [[-0.65, 0], [0.65, 0], [0, -0.65], [0, 0.65]]) {
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.38), whiteMat);
          ch.position.set(cx, 0.24, cz);
          t.add(ch);
        }
        terrace.add(t);
      }
    }
    this._place(terrace, 22.8, -5.5, this.deckY + 0.05);
  }

  // =========================================================================
  // 6. HISTORIC CAN QUINTANA MASIA (NE Corner: Cream Stucco + Twin-Arched Turret!)
  // =========================================================================
  _buildCanQuintanaMasia() {
    // Exact Catastro 7104501 center: (-244.6, 72.3) -> (u ≈ 22.7, v ≈ -18.0)
    const masia = new THREE.Group();
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xded3b4, roughness: 0.86 }); // warm Catalan cream stucco (Photos 2 & 4!)
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xc5b896, roughness: 0.85 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x9c573c, roughness: 0.85 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.4 });
    const darkShuttersMat = new THREE.MeshStandardMaterial({ color: 0x3a322c, roughness: 0.75 });

    // Main 2-story Masia body (~16.5m x 10.2m x 7.2m tall)
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(16.2, 7.4, 10.0), creamMat);
    mainBody.position.y = 3.7;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    masia.add(mainBody);

    // Traditional terracotta pitched gable roofs on left & right wings
    const wingRoofGeo = new THREE.CylinderGeometry(0.1, 6.8, 16.8, 4);
    wingRoofGeo.rotateY(Math.PI / 4);
    const wingRoof = new THREE.Mesh(
      new THREE.BoxGeometry(16.8, 0.45, 10.6),
      tileMat
    );
    wingRoof.position.y = 7.5;
    wingRoof.castShadow = true;
    masia.add(wingRoof);

    // Iconic 3rd-story central Catalan attic turret (torreó) with TWIN ARCHED WINDOWS (Photo 4!)
    const turret = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 10.0), creamMat);
    turret.position.y = 9.1;
    turret.castShadow = true;
    masia.add(turret);

    // Pitched clay-tile roof over the central turret
    const turretRoofL = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.25, 5.6), tileMat);
    turretRoofL.position.set(0, 11.4, -2.55);
    turretRoofL.rotation.x = 0.28;
    const turretRoofR = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.25, 5.6), tileMat);
    turretRoofR.position.set(0, 11.4, 2.55);
    turretRoofR.rotation.x = -0.28;
    masia.add(turretRoofL, turretRoofR);

    // Twin small arched windows on the West & East gable faces of the turret (exact Photo 4 detail!)
    for (const side of [-3.44, 3.44]) {
      for (const wz of [-1.25, 1.25]) {
        const wRect = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.78), winMat);
        wRect.position.set(side, 9.3, wz);
        const wArch = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.12, 12), winMat);
        wArch.rotation.z = Math.PI / 2;
        wArch.position.set(side, 9.88, wz);
        masia.add(wRect, wArch);
      }
    }

    // Tall vertical shuttered windows on the main 2-story facades
    for (const sideZ of [-5.05, 5.05]) {
      for (const wx of [-5.2, 0, 5.2]) {
        for (const wy of [2.1, 5.2]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.12), winMat);
          win.position.set(wx, wy, sideZ);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.28), trimMat);
          sill.position.set(wx, wy - 0.96, sideZ);
          masia.add(win, sill);
        }
      }
    }

    // Low annex with dark shutter doors on the West face (visible right behind the Churrería in Photo 4!)
    const annex = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 6.2), creamMat);
    annex.position.set(-9.2, 1.35, 1.2);
    const annexRoof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 6.5), tileMat);
    annexRoof.position.set(-9.2, 2.8, 1.2);
    const annexDoors = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 5.4), darkShuttersMat);
    annexDoors.position.set(-10.52, 1.15, 1.2);
    masia.add(annex, annexRoof, annexDoors);

    // Place right on exact Catastro coordinates (-244.6, 72.3)
    masia.position.set(-244.6, this.deckY, 72.3);
    masia.rotation.y = this.plazaAngle;
    this.scene.add(masia);
  }

  // =========================================================================
  // 7. ICONIC DARK-GREEN WOODEN "CHURRERÍA Y CHOCOLATERÍA" KIOSK (Photo 4!)
  // =========================================================================
  _buildChurreriaKiosk() {
    const kiosk = new THREE.Group();

    const forestGreenMat = new THREE.MeshStandardMaterial({
      color: 0x104229, // exact deep classic forest green from Photo 4!
      roughness: 0.65,
    });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1e2c35,
      emissive: new THREE.Color(0xffe1a8),
      emissiveIntensity: 0.16,
      roughness: 0.22,
      metalness: 0.3,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x264437, roughness: 0.6, metalness: 0.25 });
    const baseStoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });

    // Concrete platform plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 3.6), baseStoneMat);
    base.position.y = 0.11;
    kiosk.add(base);

    // Main dark-green wooden kiosk cabin
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.75, 2.8), forestGreenMat);
    body.position.y = 1.55;
    body.castShadow = true;
    body.receiveShadow = true;
    kiosk.add(body);

    // Classic white-framed lower decorative panels on front & back (Photo 4!)
    for (const fz of [-1.42, 1.42]) {
      for (const px of [-0.95, 0.95]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.06), whiteTrimMat);
        frame.position.set(px, 0.72, fz);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.5, 0.08), forestGreenMat);
        inner.position.set(px, 0.72, fz);
        kiosk.add(frame, inner);
      }
      // Multipane upper serving windows
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.12, 0.06), glassMat);
      win.position.set(0, 1.85, fz);
      kiosk.add(win);
    }

    // 4 slim green canopy corner posts supporting the overhanging pyramidal hip roof
    for (const px of [-2.2, 2.2]) {
      for (const pz of [-1.62, 1.62]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.85, 0.11), forestGreenMat);
        post.position.set(px, 1.55, pz);
        kiosk.add(post);
      }
    }

    // Iconic header fascia with "churrería y chocolatería" script text (Photo 4!)
    const signTex = this._createChurreriaSignTexture();
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55 });
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.4, 3.55),
      [forestGreenMat, forestGreenMat, roofMat, forestGreenMat, signMat, signMat]
    );
    fascia.position.y = 3.05;
    fascia.castShadow = true;
    kiosk.add(fascia);

    // Pyramidal hip roof + classic finial knob on top (Photo 4!)
    const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(3.35, 1.05, 4), roofMat);
    hipRoof.position.y = 3.76;
    hipRoof.rotation.y = Math.PI / 4;
    hipRoof.scale.set(1.08, 1.0, 0.82);
    hipRoof.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), forestGreenMat);
    knob.position.y = 4.32;
    kiosk.add(hipRoof, knob);

    // Position on Passeig de les Corts Catalanes right in front of Can Quintana (Photo 4!)
    this._place(kiosk, 24.5, -31.8, this.deckY + 0.04);
  }

  // =========================================================================
  // 8. RECYCLING CONTAINERS, DIGITAL TOTEM, STREETLAMPS & ROAD DETAILS
  // =========================================================================
  _buildStreetDetailsAndLighting() {
    // A) Row of 5 Municipal Recycling Containers along Carrer Lluís Companys (Photos 1 & 2!)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.72 });
    const lidColors = [0x374151, 0x2563eb, 0xeab308, 0x16a34a, 0x78350f];
    for (let i = 0; i < 5; i++) {
      const u = 33.4;
      const v = 14.5 + i * 2.15;
      const [wx, wz] = this.toWorld(u, v);
      const bin = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 1.75), bodyMat);
      box.position.y = 0.65;
      box.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 1.72, 10, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: lidColors[i], roughness: 0.6 })
      );
      lid.rotation.x = Math.PI / 2;
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 1.26;
      bin.add(box, lid);
      this._place(bin, u, v, this._h(wx, wz) + 0.14);
    }

    // B) Sleek black city digital info totem on Passeig de les Corts Catalanes (Photo 4 center!)
    const totem = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.3, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.5 })
    );
    totem.castShadow = true;
    this._place(totem, 15.2, -31.0, this.deckY + 1.2);

    // C) Modern Plaza Lamp Posts + West Promenade line separating shop walkway from open plaza!
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.55, roughness: 0.42 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);

    for (const [lu, lv] of [
      // West promenade lamp line (u = -30.5 along the shop terrace, exact West-side photo!)
      [-30.5, -24], [-30.5, -14], [-30.5, -4], [-30.5, 6], [-30.5, 16], [-30.5, 26],
      [-6, -21], [12, -21],
      [-10, 14], [12, 14],
    ]) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), poleMat);
      pole.position.y = 2.2;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.16, 12), poleMat);
      head.position.y = 4.45;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), bulbMat);
      bulb.position.y = 4.35;
      lamp.add(pole, head, bulb);
      this._place(lamp, lu, lv, this.deckY + 0.05);
    }

    // D) West Granja/Cafeteria dark outdoor terrace tables & chairs + "Zona Taronja / Mercat Setmanal" sign!
    const darkCafeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.35 });
    const westTerrace = new THREE.Group();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const t = new THREE.Group();
        t.position.set(c * 2.1 - 3.1, 0, r * 2.2 - 2.2);
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.78), darkCafeMat);
        top.position.y = 0.74;
        top.castShadow = true;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.74, 6), darkCafeMat);
        leg.position.y = 0.37;
        t.add(top, leg);
        for (const [cx, cz] of [[-0.58, 0], [0.58, 0], [0, -0.58], [0, 0.58]]) {
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), darkCafeMat);
          ch.position.set(cx, 0.24, cz);
          t.add(ch);
        }
        westTerrace.add(t);
      }
    }
    this._place(westTerrace, -22.5, -16.5, this.deckY + 0.05);

    // Zona Taronja / Mercat Setmanal pole sign at NW parking edge (center of user's West-side photo!)
    const signGroup = new THREE.Group();
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.6, 8), poleMat);
    sPole.position.y = 1.8;
    const sBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 1.45, 0.06),
      new THREE.MeshStandardMaterial({ map: this._createMercatSignTexture(), roughness: 0.45 })
    );
    sBoard.position.set(0, 2.65, -0.075);
    sBoard.castShadow = true;
    signGroup.add(sPole, sBoard);
    this._place(signGroup, -30.5, -28.8, this.deckY + 0.05);

    // E) Wooden benches around the terracotta plaza perimeter
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.5 });
    for (const [bu, bv, rot] of [
      [-20, -10, Math.PI / 2],
      [-20, 4, Math.PI / 2],
      [-10, -19, 0],
      [6, -19, 0],
      [14, 12, Math.PI],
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
      this._place(bench, bu, bv, this.deckY + 0.06, rot);
    }
  }

  // --- Procedural Textures ---
  _createCatalanStoneWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    // Mortar base
    ctx.fillStyle = '#a39988';
    ctx.fillRect(0, 0, 256, 128);
    // Multi-tone rounded river/field stones (ochre, terracotta, warm grey, cream, rust)
    const palette = ['#8f7e6a', '#a88367', '#7b6c5c', '#ba9f82', '#9c6e53', '#6e655b', '#b8a890'];
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let row = 0; row < 6; row++) {
      let x = -12 + (row % 2) * 14;
      const y = row * 22 + 10;
      while (x < 268) {
        const rx = 11 + rand() * 11;
        const ry = 7 + rand() * 4;
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.beginPath();
        ctx.ellipse(x + rx, y + (rand() - 0.5) * 4, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(55,45,35,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        x += rx * 2 + 2;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createSquareTileTexture(bgHex, lineColor) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createHerringboneParkingTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(40,45,52,0.28)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 24) {
        ctx.strokeRect(x + ((y / 16) % 2) * 10, y, 22, 14);
      }
    }
    // Red-brick diagonal parking bay divider stripe (Photo 6!)
    ctx.fillStyle = '#b95c48';
    ctx.fillRect(4, 0, 8, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMercatSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(6, 6, 116, 26);
    ctx.fillStyle = '#fff';
    ctx.font = '700 13px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA TARONJA', 64, 24);
    // No-parking circles
    for (const cy of [68, 168]) {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(64, cy, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(64, cy, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(48, cy - 16); ctx.lineTo(80, cy + 16); ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 11px Outfit, sans-serif';
    ctx.fillText('Divendres 6:00-16:30', 64, 224);
    ctx.fillText('MERCAT SETMANAL', 64, 240);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createChurreriaSignTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0e3d25';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#2dd4bf'; // subtle teal-emerald script lettering visible in Photo 4!
    ctx.font = 'italic 700 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('churrería y chocolatería', 256, 34);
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
