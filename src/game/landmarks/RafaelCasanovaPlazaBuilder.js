import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of Plaça de Rafael Casanova in Montmeló, featuring:
 * - The exact D-shaped / horseshoe elevated plaza with 4 concentric stone perimeter steps,
 *   warm sandy sauló surface, paved East ramp from Carrer de Mercè Rodoreda, central
 *   black-granite monument with carved sculpture, SW colorful children's playground + swings,
 *   drinking fountain, Holm oaks & shade trees, benches, lamps, and Mercè Rodoreda recycling row
 *   (including the iconic orange-red clothes donation bin).
 * - Bespoke museum-grade 3D model of Casa nº 17 (6904715DG3060S — the user's grandparents' house!),
 *   complete with salmon-terracotta brick pilasters, sage-green curved ground arch, white roller
 *   garage door & entrance door, bowed white-railed balcony with outdoor AC unit, upper twin
 *   windows, terracotta tile roof, and front courtyard with cream concrete celosía walls, white
 *   gates, "17" plaque + Gual Permanent sign, and the two little stone statuettes on the pillars!
 * - Neighboring front patios (#15, #16, #18, #19) so the whole block looks seamless like Street View.
 */
export class RafaelCasanovaPlazaBuilder {
  constructor(scene, terrainSystem, worldData) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.data = worldData;

    // Exact 12-vertex OSM polygon of Plaça de Rafael Casanova
    const plaza = (worldData.plazas || []).find((p) => /rafael casanova/i.test(p.name || ''));
    this.plazaRing = plaza
      ? plaza.p
      : [
          [-456.7, 113.91],
          [-440.71, 152.82],
          [-467.54, 163.95],
          [-474.59, 164.11],
          [-481.62, 161.6],
          [-486.72, 157.54],
          [-489.48, 152.5],
          [-491.33, 148.25],
          [-491.51, 142.57],
          [-489.66, 135.35],
          [-486.82, 129.8],
          [-482.53, 125.83],
        ];

    this.cx = this.plazaRing.reduce((s, p) => s + p[0], 0) / this.plazaRing.length; // ~-478.27
    this.cz = this.plazaRing.reduce((s, p) => s + p[1], 0) / this.plazaRing.length; // ~145.69

    // Plaza base road elevation (-5.65m rel, ~80m ASL) and 4-step top deck (+0.72m above road!)
    this.roadY = -5.65;
    this.deckY = this.roadY + 0.72;

    this.lampBulbs = [];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : this.roadY;
  }

  build() {
    this._buildSteppedPlaza();
    this._buildMonumentAndPlayground();
    this._buildTreesBenchesLampsAndBins();
    this._buildCasaNumero17();
    this._buildNeighborFrontPatios();
    this._buildRearBackyardPatios();
  }

  // =========================================================================
  // 1. D-SHAPED PLAZA WITH 4 CONCENTRIC STONE STEPS, SAULÓ SURFACE & EAST RAMP
  // =========================================================================
  _buildSteppedPlaza() {
    const stepTex = this._createStoneStepBlockTexture();
    stepTex.repeat.set(0.35, 0.35);
    const stepMat = new THREE.MeshStandardMaterial({
      map: stepTex,
      color: 0xb8b0a3,
      roughness: 0.88,
    });
    const riserMat = new THREE.MeshStandardMaterial({
      color: 0x8d8579,
      roughness: 0.92,
    });

    // Compute centroid of the outer plaza ring for uniform inward step insets
    const cx = this.plazaRing.reduce((s, p) => s + p[0], 0) / this.plazaRing.length;
    const cz = this.plazaRing.reduce((s, p) => s + p[1], 0) / this.plazaRing.length;

    const insetRing = (ring, metersIn) =>
      ring.map(([x, z]) => {
        const dx = x - cx;
        const dz = z - cz;
        const len = Math.hypot(dx, dz) || 1;
        const factor = Math.max(0.2, (len - metersIn) / len);
        return [cx + dx * factor, cz + dz * factor];
      });

    // Build 4 concentric stone-block stepped tiers rising from roadY to deckY (+0.18m each, 0.45m tread!)
    for (let s = 0; s < 4; s++) {
      const r = insetRing(this.plazaRing, s * 0.48);
      const tierY = this.roadY + (s + 1) * 0.18;
      const shape = new THREE.Shape();
      shape.moveTo(r[0][0], -r[0][1]);
      for (let i = 1; i < r.length; i++) shape.lineTo(r[i][0], -r[i][1]);
      shape.closePath();

      const depth = s === 0 ? 1.4 : 0.22;
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, tierY - depth, 0);

      const mesh = new THREE.Mesh(geo, [stepMat, riserMat]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Inner compacted sandy-beige sauló ground surface on top of step 4!
    const topRing = insetRing(this.plazaRing, 2.0);
    const sauloShape = new THREE.Shape();
    sauloShape.moveTo(topRing[0][0], -topRing[0][1]);
    for (let i = 1; i < topRing.length; i++) sauloShape.lineTo(topRing[i][0], -topRing[i][1]);
    sauloShape.closePath();
    const sauloGeo = new THREE.ShapeGeometry(sauloShape);
    sauloGeo.rotateX(-Math.PI / 2);
    sauloGeo.translate(0, this.deckY + 0.025, 0);

    const sauloTex = this._createSauloTexture();
    sauloTex.repeat.set(0.16, 0.16);
    const sauloMesh = new THREE.Mesh(
      sauloGeo,
      new THREE.MeshStandardMaterial({ map: sauloTex, color: 0xd6cab3, roughness: 0.94 })
    );
    sauloMesh.receiveShadow = true;
    this.scene.add(sauloMesh);

    // Paved light-grey central pedestrian walkway entering from Carrer de Mercè Rodoreda (Photo 5!)
    // East edge midpoint: between (-456.7, 113.91) and (-440.71, 152.82) -> (-448.7, 133.37)
    const eastMidX = (-456.7 + -440.71) * 0.5;
    const eastMidZ = (113.91 + 152.82) * 0.5;
    const pathDx = cx - eastMidX;
    const pathDz = cz - eastMidZ;
    const pathLen = Math.hypot(pathDx, pathDz);
    const pathAngle = Math.atan2(-pathDz, pathDx);

    const walkMat = new THREE.MeshStandardMaterial({ color: 0xcbc7be, roughness: 0.84 });
    const mainWalk = new THREE.Mesh(new THREE.BoxGeometry(pathLen + 4, 0.08, 4.4), walkMat);
    mainWalk.position.set((eastMidX + cx) * 0.5, this.deckY + 0.02, (eastMidZ + cz) * 0.5);
    mainWalk.rotation.y = pathAngle;
    mainWalk.receiveShadow = true;
    this.scene.add(mainWalk);

    // Smooth entry ramp connecting Carrer de Mercè Rodoreda sidewalk cleanly up onto the plaza (Photo 5!)
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 4.6), walkMat);
    ramp.position.set(eastMidX + 1.0, this.roadY + 0.36, eastMidZ - 0.4);
    ramp.rotation.y = pathAngle;
    ramp.rotation.z = -0.19;
    ramp.receiveShadow = true;
    this.scene.add(ramp);
  }

  // =========================================================================
  // 2. CENTRAL BLACK-GRANITE MONUMENT, SW PLAYGROUND, SWINGS & WATER FOUNTAIN
  // =========================================================================
  _buildMonumentAndPlayground() {
    // A) Iconic Center Monument: Square polished black granite pedestal + light stone sculpture (Photos 1, 2, 5!)
    const mon = new THREE.Group();
    mon.position.set(-468.5, this.deckY + 0.03, 141.5);

    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.25, metalness: 0.3 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd4cfc4, roughness: 0.78 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 2.1), graniteMat);
    plinth.position.y = 0.68;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    mon.add(plinth);

    const baseCap = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 2.25), graniteMat);
    baseCap.position.y = 1.38;
    mon.add(baseCap);

    // Sculptural commemorative bust/column atop the black pedestal
    const bustBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.35, 10), stoneMat);
    bustBody.position.y = 2.1;
    bustBody.castShadow = true;
    const bustHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), stoneMat);
    bustHead.position.y = 3.0;
    bustHead.castShadow = true;
    mon.add(bustBody, bustHead);
    this.scene.add(mon);

    // B) South-West Children's Playground: Yellow-roofed playhouse + Red slide + Swings (Photos 1 & 2!)
    const play = new THREE.Group();
    play.position.set(-476.5, this.deckY + 0.03, 152.5);
    play.rotation.y = 0.35;

    // Yellow-roofed colorful climbing tower + bright red slide (Photo 1 & 2!)
    const towerWood = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.6 });
    const roofYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });

    const tower = new THREE.Group();
    tower.position.set(-3.2, 0, -1.2);
    for (const [px, pz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6), whiteMat);
      post.position.set(px, 1.4, pz);
      tower.add(post);
    }
    const deckPlat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 1.85), towerWood);
    deckPlat.position.y = 1.45;
    deckPlat.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.95, 4), roofYellow);
    roof.position.y = 3.1;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 2.7), redMat);
    slide.position.set(0, 0.82, 1.9);
    slide.rotation.x = 0.54;
    slide.castShadow = true;
    tower.add(deckPlat, roof, slide);
    play.add(tower);

    // White/Red A-frame Swing Set on orange safety mat (Photo 2 center!)
    const swing = new THREE.Group();
    swing.position.set(3.4, 0, 1.2);
    const matPad = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.06, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xe8643a, roughness: 0.85 })
    );
    matPad.position.y = 0.03;
    swing.add(matPad);

    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), redMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.y = 2.6;
    swing.add(topBar);
    for (const sx of [-1.7, 1.7]) {
      for (const tilt of [-0.28, 0.28]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.75, 6), whiteMat);
        leg.position.set(sx, 1.32, tilt * 2.2);
        leg.rotation.x = -tilt;
        leg.castShadow = true;
        swing.add(leg);
      }
    }
    for (const seatX of [-0.65, 0.65]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.26), redMat);
      seat.position.set(seatX, 0.65, 0);
      swing.add(seat);
    }
    play.add(swing);
    this.scene.add(play);

    // C) Public Drinking Fountain (Font pública) on the SW edge (visible in Photo 1 right!)
    const font = new THREE.Group();
    font.position.set(-483.0, this.deckY + 0.03, 150.5);
    const fontMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, metalness: 0.55, roughness: 0.45 });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.05, 10), fontMat);
    col.position.y = 0.52;
    col.castShadow = true;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.16, 12), fontMat);
    basin.position.y = 0.92;
    font.add(col, basin);
    this.scene.add(font);
  }

  // =========================================================================
  // 3. TREES, HOLM OAKS, BENCHES, LAMPS & MERCÈ RODOREDA RECYCLING ROW (Photo 3!)
  // =========================================================================
  _buildTreesBenchesLampsAndBins() {
    // A) Perimeter mature shade trees around the curved stepped rim (Photos 1, 2, 4, 5!)
    const rimTrees = [
      [-486.0, 149.5], [-487.5, 141.0], [-483.5, 132.5], [-476.0, 126.0],
      [-466.5, 122.0], [-458.0, 120.0], [-452.5, 129.0], [-447.0, 143.0],
      [-453.0, 153.5], [-464.0, 159.0], [-473.5, 160.5], [-481.0, 156.5],
    ];
    for (let i = 0; i < rimTrees.length; i++) {
      const [tx, tz] = rimTrees[i];
      const tree = this._createPlazaShadeTree(0.95 + (i % 3) * 0.12);
      tree.position.set(tx, this.deckY - 0.05, tz);
      this.scene.add(tree);
    }

    // B) Dense evergreen Holm Oaks (Alzines) clustered around the central monument (Photos 1 & 2!)
    for (const [hx, hz, s] of [
      [-474.5, 137.0, 1.05],
      [-469.5, 147.0, 0.95],
      [-462.5, 138.0, 1.0],
      [-478.0, 145.0, 0.9],
    ]) {
      const oak = this._createHolmOak(s);
      oak.position.set(hx, this.deckY - 0.02, hz);
      this.scene.add(oak);
    }

    // C) Wooden park benches around the perimeter + trash bins + sleek grey lamp posts
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5033, roughness: 0.85 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.55 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.6, roughness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);

    const benchSpots = [
      [-478.0, 157.5, -0.3], [-467.0, 156.5, 0.2], [-456.0, 149.0, 1.0],
      [-456.0, 125.0, 2.2], [-470.0, 126.5, 3.0], [-482.0, 134.5, -2.0],
    ];
    for (const [bx, bz, rot] of benchSpots) {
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
      bench.position.set(bx, this.deckY + 0.03, bz);
      bench.rotation.y = rot;
      this.scene.add(bench);
    }

    for (const [lx, lz] of [
      [-482.0, 145.0], [-466.0, 149.0], [-461.0, 130.0], [-474.0, 129.0],
    ]) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.0, 8), poleMat);
      pole.position.y = 2.5;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.16, 12), poleMat);
      head.position.y = 5.05;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 10), bulbMat);
      bulb.position.y = 4.95;
      lamp.add(pole, head, bulb);
      lamp.position.set(lx, this.deckY + 0.03, lz);
      this.scene.add(lamp);
    }

    // D) Iconic Carrer de Mercè Rodoreda East-side Recycling Row + Orange Clothes Donation Bin (Photo 3!)
    const binGroup = new THREE.Group();
    binGroup.position.set(-453.2, this.roadY + 0.18, 120.5);
    binGroup.rotation.y = -0.41;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.72 });
    const lids = [0x2563eb, 0xeab308, 0x16a34a]; // Blue, Yellow, Green (exact Photo 3 order!)
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      b.position.z = i * 2.15;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 1.7), bodyMat);
      box.position.y = 0.65;
      box.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 1.66, 10, 1, false, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: lids[i], roughness: 0.55 })
      );
      lid.rotation.x = Math.PI / 2;
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 1.26;
      b.add(box, lid);
      binGroup.add(b);
    }
    // Iconic taller orange-red Roba Amiga / Caritas clothes donation box right next to the green bin (Photo 3!)
    const clothesBin = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.05, 1.35),
      new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.62 })
    );
    clothesBin.position.set(0, 1.02, -2.15);
    clothesBin.castShadow = true;
    binGroup.add(clothesBin);
    this.scene.add(binGroup);
  }

  _createPlazaShadeTree(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 4.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x625548, roughness: 0.95 })
    );
    trunk.position.y = 2.2;
    trunk.castShadow = true;
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c8942, roughness: 0.9, flatShading: true });
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.7, 1), leafMat);
    c1.position.set(0, 6.2, 0);
    c1.scale.set(1.25, 0.85, 1.25);
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), leafMat);
    c2.position.set(1.2, 5.5, 0.7);
    c2.castShadow = true;
    g.add(trunk, c1, c2);
    g.scale.setScalar(scale);
    return g;
  }

  _createHolmOak(scale = 1.0) {
    // Dense round dark-olive Mediterranean Holm oak (Alzina) seen in center of Photos 1 & 2!
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.22, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x4f4338, roughness: 0.95 })
    );
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x416036, roughness: 0.92, flatShading: true });
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), oakMat);
    crown.position.y = 4.1;
    crown.scale.set(1.18, 0.9, 1.18);
    crown.castShadow = true;
    g.add(trunk, crown);
    g.scale.setScalar(scale);
    return g;
  }

  // =========================================================================
  // 4. HERO BESPOKE MODEL OF CASA Nº 17 (6904715DG3060S — LA CASA DE LOS ABUELOS!)
  //    Exact Photo 6 recreation: salmon brick pilasters, pistachio-green curved arch,
  //    white roller garage + paneled door, curved white-railed balcony + AC unit,
  //    upper twin windows, terracotta roof, front patio with cream celosía, white gate,
  //    "17" plaque + Gual Permanent sign, and the TWO STONE STATUETTES on the pillars!
  // =========================================================================
  _buildCasaNumero17() {
    // Exact Catastro footprint front facade: (-501.37, 131.10) [North] to (-502.86, 136.23) [South]
    const nX = -501.37, nZ = 131.10;
    const sX = -502.86, sZ = 136.23;
    const midX = (nX + sX) * 0.5; // -502.115
    const midZ = (nZ + sZ) * 0.5; // 133.665
    const W = Math.hypot(sX - nX, sZ - nZ); // 5.34 m exact width!
    const D = 12.2; // exact depth back to rear wall!

    // Outward normal facing ESE straight into Plaça de Rafael Casanova
    // Tangent South->North is (nX-sX, nZ-sZ) = (+1.49, -5.13) -> unit (+0.279, -0.960)
    // Outward normal (+Z in house local coords!) = (+0.960, +0.279)
    const outX = 0.960;
    const outZ = 0.279;
    // In Three.js, rotateY(theta) maps local +Z (0,0,1) -> (sin(theta), 0, cos(theta))
    const rotY = Math.atan2(outX, outZ);

    const houseY = this._h(midX, midZ);
    const house = new THREE.Group();
    house.position.set(midX, houseY, midZ);
    house.rotation.y = rotY;

    // Authentic Photo 6 Materials
    const brickTex = this._createSalmonBrickTexture();
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 });
    const sageGreenMat = new THREE.MeshStandardMaterial({
      color: 0xa7bc95, // exact soft sage/pistachio-green stucco from Photo 6!
      roughness: 0.86,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.8 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2c4257,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.08,
      roughness: 0.18,
      metalness: 0.35,
    });
    const tileRoofMat = new THREE.MeshStandardMaterial({ color: 0xb66242, roughness: 0.86 });
    const stoneCapMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 0.84 });

    // --- Main Building Mass (extends backward from z=0 to z=-D) ---
    // Underground foundation plinth so zero gaps ever appear
    const found = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 2.0, D), stoneCapMat);
    found.position.set(0, -1.0, -D * 0.5);
    house.add(found);

    // Core sage-green stucco building box (3 stories = 9.9m tall)
    const core = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 9.9, D), sageGreenMat);
    core.position.set(0, 4.95, -D * 0.5 - 0.25);
    core.castShadow = true;
    core.receiveShadow = true;
    house.add(core);

    // Crisp salmon-terracotta brick vertical side pilasters framing the ENTIRE 3-story facade (Photo 6!)
    const pilasterW = 0.62;
    for (const sx of [-(W * 0.5 - pilasterW * 0.5), W * 0.5 - pilasterW * 0.5]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(pilasterW, 10.0, 0.55), brickMat);
      pil.position.set(sx, 5.0, -0.05);
      pil.castShadow = true;
      pil.receiveShadow = true;
      house.add(pil);
    }

    // Horizontal salmon-terracotta brick spandrel band between 1st & 2nd floor (Photo 6!)
    const midBrickBand = new THREE.Mesh(new THREE.BoxGeometry(W, 0.92, 0.45), brickMat);
    midBrickBand.position.set(0, 6.72, -0.08);
    midBrickBand.castShadow = true;
    house.add(midBrickBand);

    // --- GROUND FLOOR: Curved Sage-Green Arch + White Roller Garage Door + White Paneled Door ---
    // Curved arch lintel above garage & door (Photo 6!)
    const archShape = new THREE.Shape();
    const innerW = W - pilasterW * 2 + 0.08;
    const hw = innerW * 0.5;
    archShape.moveTo(-hw, 3.35);
    archShape.lineTo(hw, 3.35);
    archShape.lineTo(hw, 2.32);
    archShape.quadraticCurveTo(0, 2.92, -hw, 2.32);
    archShape.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.45, bevelEnabled: false });
    const archMesh = new THREE.Mesh(archGeo, sageGreenMat);
    archMesh.position.set(0, 0, -0.35);
    archMesh.castShadow = true;
    house.add(archMesh);

    // White horizontal-slatted roller garage door (left/center)
    const shutterTex = this._createWhiteShutterTexture();
    const garageDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 2.55, 0.14),
      new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.55 })
    );
    garageDoor.position.set(-0.42, 1.32, -0.26);
    house.add(garageDoor);

    // White paneled front entrance door on the right side of the arch (Photo 6!)
    const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 0.16), whiteMat);
    frontDoor.position.set(1.55, 1.18, -0.26);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.18), glassMat);
    doorGlass.position.set(1.55, 1.35, -0.25);
    house.add(frontDoor, doorGlass);

    // --- 1ST FLOOR: Bowed/Curved Balcony Slab + White Curved Tubular Railing + Sliding Doors + White AC Unit! ---
    // Bowed concrete balcony floor slab
    const balcShape = new THREE.Shape();
    balcShape.moveTo(-hw - 0.05, 0);
    balcShape.lineTo(hw + 0.05, 0);
    balcShape.lineTo(hw + 0.05, 0.85);
    balcShape.quadraticCurveTo(0, 1.22, -hw - 0.05, 0.85);
    balcShape.closePath();
    const balcGeo = new THREE.ExtrudeGeometry(balcShape, { depth: 0.18, bevelEnabled: false });
    balcGeo.rotateX(Math.PI / 2);
    const balcSlab = new THREE.Mesh(balcGeo, stoneCapMat);
    balcSlab.position.set(0, 3.56, -0.1);
    balcSlab.castShadow = true;
    balcSlab.receiveShadow = true;
    house.add(balcSlab);

    // Curved white tubular vertical railing along the bowed front edge of the balcony (Photo 6!)
    const railPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const rx = -hw + t * (hw * 2);
      const rz = 0.78 + Math.sin(t * Math.PI) * 0.28;
      railPts.push([rx, rz]);
      // Vertical white rail bar
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.96, 6), whiteMat);
      bar.position.set(rx, 4.04, rz);
      house.add(bar);
    }
    // Top & bottom curved handrail segments
    for (let i = 0; i < railPts.length - 1; i++) {
      const [x0, z0] = railPts[i];
      const [x1, z1] = railPts[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      const ang = Math.atan2(x1 - x0, z1 - z0);
      for (const ry of [4.52, 3.68]) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, segLen + 0.02), whiteMat);
        seg.position.set((x0 + x1) * 0.5, ry, (z0 + z1) * 0.5);
        seg.rotation.y = ang;
        house.add(seg);
      }
    }
    // Side railings back to the brick pilasters
    for (const sx of [-hw, hw]) {
      const sTop = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.9), whiteMat);
      sTop.position.set(sx, 4.52, 0.35);
      house.add(sTop);
    }

    // Large white-framed 1st-floor sliding balcony doors + partially lowered white roller shutter!
    const f1Frame = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.35, 0.14), whiteMat);
    f1Frame.position.set(0, 4.78, -0.25);
    const f1Glass = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.55, 0.16), glassMat);
    f1Glass.position.set(0, 4.42, -0.24);
    const f1Shutter = new THREE.Mesh(
      new THREE.BoxGeometry(3.05, 0.72, 0.17),
      new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.55 })
    );
    f1Shutter.position.set(0, 5.56, -0.24);
    house.add(f1Frame, f1Glass, f1Shutter);

    // Signature White Outdoor AC Unit sitting on the right side of House #17's balcony (exact Photo 6 detail!)
    const acUnit = new THREE.Group();
    acUnit.position.set(1.05, 3.92, 0.42);
    const acBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.34), creamMat);
    acBody.castShadow = true;
    const acGrille = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    acGrille.rotation.x = Math.PI / 2;
    acGrille.position.set(-0.14, 0, 0.17);
    acUnit.add(acBody, acGrille);
    house.add(acUnit);

    // --- 2ND FLOOR: Narrow Left Window + White Ceramic Pillar + Wide Right Window ---
    const f2Left = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.14), whiteMat);
    f2Left.position.set(-1.35, 8.0, -0.24);
    const f2LeftShut = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 1.32, 0.16),
      new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.55 })
    );
    f2LeftShut.position.set(-1.35, 8.0, -0.23);

    const f2Divider = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.22), creamMat);
    f2Divider.position.set(-0.55, 8.0, -0.2);

    const f2Right = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 0.14), whiteMat);
    f2Right.position.set(0.85, 8.0, -0.24);
    const f2RightShut = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.32, 0.16),
      new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.55 })
    );
    f2RightShut.position.set(0.85, 8.0, -0.23);
    house.add(f2Left, f2LeftShut, f2Divider, f2Right, f2RightShut);

    // --- Pitched Catalan Clay-Tile Roof + Overhang Eave ---
    const roofSlope = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, 0.28, 6.8), tileRoofMat);
    roofSlope.position.set(0, 10.65, -3.1);
    roofSlope.rotation.x = 0.24;
    roofSlope.castShadow = true;
    const roofBack = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, 0.28, 6.8), tileRoofMat);
    roofBack.position.set(0, 10.65, -9.2);
    roofBack.rotation.x = -0.24;
    house.add(roofSlope, roofBack);

    // --- FRONT PATIO (PATI DAVANTER): Salmon Brick Pillars, Cream Celosía Lattice, White Gate,
    //     "17" Plaque + Gual Permanent Sign, AND THE TWO CUTE STONE STATUETTES ON THE PILLARS! (Photo 6!) ---
    const patioD = 3.05;
    const patioFloor = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.14, patioD),
      new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.85 })
    );
    patioFloor.position.set(0, 0.07, patioD * 0.5);
    patioFloor.receiveShadow = true;
    house.add(patioFloor);

    // Ornamental cream concrete celosía (pierced floral lattice) front & side parapet walls!
    const celosiaTex = this._createCelosiaTexture();
    const celosiaMat = new THREE.MeshStandardMaterial({
      map: celosiaTex,
      roughness: 0.86,
    });

    // Side patio divider walls (left & right with brick base + cream celosía top!)
    for (const sx of [-(W * 0.5 - 0.12), W * 0.5 - 0.12]) {
      const sideBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, patioD), brickMat);
      sideBase.position.set(sx, 0.36, patioD * 0.5);
      const sideCel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, patioD - 0.3), celosiaMat);
      sideCel.position.set(sx, 1.0, patioD * 0.5);
      sideCel.castShadow = true;
      house.add(sideBase, sideCel);
    }

    // Front salmon-brick gate pillars (left pillar at x = -W/2 + 0.25, right pillar at x = +W/2 - 0.25, middle pillar at x = +0.85)
    const pillarPositions = [-(W * 0.5 - 0.28), 0.78, W * 0.5 - 0.28];
    for (let i = 0; i < pillarPositions.length; i++) {
      const px = pillarPositions[i];
      const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.55, 0.52), brickMat);
      pBody.position.set(px, 0.78, patioD);
      pBody.castShadow = true;
      pBody.receiveShadow = true;
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.62), stoneCapMat);
      pCap.position.set(px, 1.58, patioD);
      house.add(pBody, pCap);

      // THE TWO CHARMING LITTLE STONE STATUETTES perched atop the front brick pillars (exact Photo 6 detail!!)
      if (i === 0 || i === 1) {
        const statuette = this._createPillarStatuette(stoneCapMat);
        statuette.position.set(px, 1.64, patioD);
        house.add(statuette);
      }
    }

    // Front cream celosía wall between middle pillar and right pillar (next to pedestrian gate)
    const frontCel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.18), celosiaMat);
    frontCel.position.set(1.62, 1.05, patioD);
    const frontBrickLow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.22), brickMat);
    frontBrickLow.position.set(1.62, 0.36, patioD);
    house.add(frontCel, frontBrickLow);

    // White slatted garage/patio gate between left pillar & middle pillar
    const gateW = 2.68;
    const whiteGate = new THREE.Mesh(
      new THREE.BoxGeometry(gateW, 1.38, 0.08),
      new THREE.MeshStandardMaterial({ map: shutterTex, color: 0xf8fafc, roughness: 0.5 })
    );
    whiteGate.position.set(-0.82, 0.76, patioD);
    whiteGate.castShadow = true;
    house.add(whiteGate);

    // Crisp "17" ceramic number plaque + authentic blue/red "Gual Permanent" sign on the middle front brick pillar! (Photo 6!)
    const plaque17 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.24, 0.04),
      new THREE.MeshStandardMaterial({ map: this._createNumber17PlaqueTexture(), roughness: 0.4 })
    );
    plaque17.position.set(0.78, 1.32, patioD + 0.28);
    const gualSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ map: this._createGualSignTexture(), roughness: 0.4 })
    );
    gualSign.position.set(0.78, 0.96, patioD + 0.28);
    house.add(plaque17, gualSign);

    // --- REAR FACADE OF CASA Nº 17 (real rear windows, white balcony railing, green awning & brick pilasters!) ---
    for (const sx of [-(W * 0.5 - 0.28), W * 0.5 - 0.28]) {
      const rPil = new THREE.Mesh(new THREE.BoxGeometry(0.56, 10.0, 0.35), brickMat);
      rPil.position.set(sx, 5.0, -D - 0.15);
      house.add(rPil);
    }
    // Rear 2nd-floor horizontal brick band + twin windows
    const rMidBand = new THREE.Mesh(new THREE.BoxGeometry(W, 0.85, 0.35), brickMat);
    rMidBand.position.set(0, 6.72, -D - 0.14);
    const rF2L = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.16), whiteMat);
    rF2L.position.set(-1.15, 8.0, -D - 0.24);
    const rF2R = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 0.16), whiteMat);
    rF2R.position.set(0.85, 8.0, -D - 0.24);
    // Rear 1st-floor glass balcony doors + white vertical railing + emerald green awning
    const rF1Doors = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.25, 0.16), glassMat);
    rF1Doors.position.set(0, 4.72, -D - 0.24);
    const rearBalc = new THREE.Mesh(new THREE.BoxGeometry(W - 0.55, 0.18, 1.15), stoneCapMat);
    rearBalc.position.set(0, 3.55, -D - 0.72);
    rearBalc.castShadow = true;
    const rearRailTop = new THREE.Mesh(new THREE.BoxGeometry(W - 0.65, 0.045, 0.045), whiteMat);
    rearRailTop.position.set(0, 4.5, -D - 1.24);
    house.add(rMidBand, rF2L, rF2R, rF1Doors, rearBalc, rearRailTop);
    for (let rx = -(W * 0.5 - 0.45); rx <= W * 0.5 - 0.45; rx += 0.34) {
      const rBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6), whiteMat);
      rBar.position.set(rx, 4.04, -D - 1.24);
      house.add(rBar);
    }
    const rearAwning = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.65, 0.08, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 })
    );
    rearAwning.position.set(0, 5.45, -D - 0.95);
    rearAwning.rotation.x = -0.35;
    rearAwning.castShadow = true;
    // Rear ground-floor patio door & window
    const rGroundDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.16), whiteMat);
    rGroundDoor.position.set(-0.9, 1.12, -D - 0.24);
    const rGroundWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.16), glassMat);
    rGroundWin.position.set(1.1, 1.6, -D - 0.24);
    house.add(rearAwning, rGroundDoor, rGroundWin);

    // Cozy interior props inside House #17's rear patio (outer & divider walls are built seamlessly by _buildRearBackyardPatios!)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5b38, roughness: 0.82 });
    const pergTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.8), woodMat);
    pergTop.position.set(0, 2.55, -D - 2.3);
    pergTop.castShadow = true;
    for (const px of [-1.55, 1.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 0.1), woodMat);
      post.position.set(px, 1.28, -D - 3.55);
      house.add(post);
    }
    const pTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.9), whiteMat);
    pTable.position.set(0, 0.76, -D - 2.3);
    const pLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.74, 8), whiteMat);
    pLeg.position.set(0, 0.38, -D - 2.3);
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb85d3e, roughness: 0.85 });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4f843b, roughness: 0.9, flatShading: true });
    for (const [gx, gz] of [[-1.7, -D - 5.2], [1.6, -D - 5.6], [-1.5, -D - 6.1]]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 8), potMat);
      pot.position.set(gx, 0.26, gz);
      const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), bushMat);
      plant.position.set(gx, 0.8, gz);
      plant.castShadow = true;
      house.add(pot, plant);
    }
    house.add(pergTop, pTable, pLeg);

    this.scene.add(house);
  }

  _createPillarStatuette(stoneMat) {
    // Charming little garden stone figurine perched atop the front brick pillars of House #17 (Photo 6!)
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 8), stoneMat);
    base.position.y = 0.05;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 8), stoneMat);
    body.position.y = 0.26;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), stoneMat);
    head.position.y = 0.48;
    const planterAccent = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.07, 0),
      new THREE.MeshStandardMaterial({ color: 0xb94a38, roughness: 0.8 })
    );
    planterAccent.position.set(0.08, 0.16, 0.08);
    g.add(base, body, head, planterAccent);
    return g;
  }

  // =========================================================================
  // 5. NEIGHBORING FRONT PATIO WALLS (#15, #16, #18, #19) + MONTSERRAT OCULUS
  // =========================================================================
  _buildNeighborFrontPatios() {
    const brickTex = this._createSalmonBrickTexture();
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 });
    const celosiaMat = new THREE.MeshStandardMaterial({
      map: this._createCelosiaTexture(),
      roughness: 0.86,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const stoneCapMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 0.84 });

    // Neighbor front midpoints & outward normals from Catastro footprints (#15, #16, #18)
    const neighbors = [
      { midX: -503.65, midZ: 143.2, outX: 0.99, outZ: 0.12, w: 5.0 },  // #15 (6904717)
      { midX: -503.17, midZ: 138.5, outX: 0.98, outZ: 0.19, w: 4.8 },  // #16 (6904716)
      { midX: -500.22, midZ: 128.8, outX: 0.91, outZ: 0.42, w: 5.2 },  // #18 (6904714)
    ];

    for (const n of neighbors) {
      const g = new THREE.Group();
      g.position.set(n.midX, this._h(n.midX, n.midZ), n.midZ);
      g.rotation.y = Math.atan2(n.outX, n.outZ);

      const patioD = 2.95;
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(n.w, 0.12, patioD),
        new THREE.MeshStandardMaterial({ color: 0xd6d1c6, roughness: 0.85 })
      );
      floor.position.set(0, 0.06, patioD * 0.5);
      floor.receiveShadow = true;
      g.add(floor);

      for (const px of [-(n.w * 0.5 - 0.25), n.w * 0.5 - 0.25]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.48, 0.48), brickMat);
        pil.position.set(px, 0.74, patioD);
        pil.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), stoneCapMat);
        cap.position.set(px, 1.5, patioD);
        g.add(pil, cap);
      }

      const lowWall = new THREE.Mesh(new THREE.BoxGeometry(n.w - 2.6, 0.7, 0.2), brickMat);
      lowWall.position.set(1.0, 0.35, patioD);
      const cel = new THREE.Mesh(new THREE.BoxGeometry(n.w - 2.6, 0.58, 0.16), celosiaMat);
      cel.position.set(1.0, 0.98, patioD);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.32, 0.08), whiteMat);
      gate.position.set(-0.95, 0.72, patioD);
      g.add(lowWall, cel, gate);

      this.scene.add(g);
    }
  }

  // =========================================================================
  // 6. CONTINUOUS CURVED REAR PERIMETER WALL + RADIAL HOUSE-DIVIDING WALLS
  //    (Exact Google Earth aerial layout: ONE seamless continuous outer wall
  //     around all rear patios with clean straight party walls separating
  //     each house's trapezoidal backyard — ZERO gaps between patios!)
  // =========================================================================
  _buildRearBackyardPatios() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdfd8ca, roughness: 0.9 });
    const copingMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a8, roughness: 0.82 });
    const patioFloorMat = new THREE.MeshStandardMaterial({ color: 0xd1c7b6, roughness: 0.9 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x457534, roughness: 0.92, flatShading: true });
    const oliveLeafMat = new THREE.MeshStandardMaterial({ color: 0x6c8260, roughness: 0.92, flatShading: true });
    const gardenLeafMat = new THREE.MeshStandardMaterial({ color: 0x4c7e3b, roughness: 0.9, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x635547, roughness: 0.95 });
    const greenAwningMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });

    const byRef = new Map();
    for (const b of this.data.buildings || []) {
      if (!byRef.has(b.ref) || b.f > byRef.get(b.ref).f) byRef.set(b.ref, b);
    }

    // Helper: build a straight wall segment with coping cap between two world points A(x,z) and B(x,z)
    const addWallSegment = (ax, az, bx, bz, height = 2.1, thickness = 0.24, addOuterHedge = false) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const my = this._h(mx, mz);
      const ang = Math.atan2(-dz, dx);

      const seg = new THREE.Group();
      seg.position.set(mx, my, mz);
      seg.rotation.y = ang;

      const body = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, height + 0.4, thickness), wallMat);
      body.position.y = height * 0.5 - 0.2;
      body.castShadow = true;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.22, 0.1, thickness + 0.08), copingMat);
      cap.position.y = height + 0.05;
      seg.add(body, cap);

      if (addOuterHedge) {
        // Subtle green hedge strip along the outer edge bordering the school playground (Google Earth aerial!)
        const hg = new THREE.Mesh(new THREE.BoxGeometry(len, 1.35, 0.7), hedgeMat);
        hg.position.set(0, 0.68, -0.55);
        hg.castShadow = true;
        seg.add(hg);
      }
      this.scene.add(seg);
    };

    // Helper: build a continuous rear patio ribbon along an ordered arc of Catastro house refs!
    const buildContinuousArcPatios = (orderedRefs, patioDepth = 7.4, addOuterHedge = false) => {
      // Extract the exact ordered rear corners of each house along the outer edge away from plaza center!
      const houseArcs = [];
      for (const ref of orderedRefs) {
        const b = byRef.get(ref);
        if (!b) continue;
        // Pick the 2 vertices of this house farthest from Plaça Rafael Casanova center = exact rear facade corners!
        const scored = b.p.map(([x, z]) => ({
          x,
          z,
          d: Math.hypot(x - this.cx, z - this.cz),
          ang: Math.atan2(z - this.cz, x - this.cx),
        }));
        scored.sort((a, c) => c.d - a.d);
        // Take the two outer rear corners (separated by >3m along the arc)
        const pA = scored[0];
        const pB = scored.find((p) => Math.hypot(p.x - pA.x, p.z - pA.z) > 3.2) || scored[1];
        if (!pA || !pB) continue;
        houseArcs.push({ ref, pA, pB, b });
      }
      if (houseArcs.length < 2) return;

      // Chain shared rear corners P_0, P_1, ..., P_n smoothly in order!
      const P = [];
      for (let i = 0; i < houseArcs.length; i++) {
        const curr = houseArcs[i];
        const next = houseArcs[i + 1];
        let startPt = curr.pA;
        let endPt = curr.pB;
        if (next) {
          // Ensure endPt is the corner closest to the next house
          const dA = Math.min(
            Math.hypot(curr.pA.x - next.pA.x, curr.pA.z - next.pA.z),
            Math.hypot(curr.pA.x - next.pB.x, curr.pA.z - next.pB.z)
          );
          const dB = Math.min(
            Math.hypot(curr.pB.x - next.pA.x, curr.pB.z - next.pA.z),
            Math.hypot(curr.pB.x - next.pB.x, curr.pB.z - next.pB.z)
          );
          if (dA < dB) {
            startPt = curr.pB;
            endPt = curr.pA;
          }
        } else if (P.length > 0) {
          const prev = P[P.length - 1];
          if (Math.hypot(curr.pB.x - prev[0], curr.pB.z - prev[1]) < Math.hypot(curr.pA.x - prev[0], curr.pA.z - prev[1])) {
            startPt = curr.pB;
            endPt = curr.pA;
          }
        }
        if (i === 0) P.push([startPt.x, startPt.z]);
        // Average shared corner with next house for a 100% seamless joint!
        P.push([endPt.x, endPt.z]);
      }

      // Project every rear corner P_i radially outward by patioDepth to form ONE continuous smooth outer wall Q_i!
      const Q = P.map(([px, pz]) => {
        const dx = px - this.cx;
        const dz = pz - this.cz;
        const d = Math.hypot(dx, dz) || 1;
        return [px + (dx / d) * patioDepth, pz + (dz / d) * patioDepth];
      });

      // 1) ONE continuous outer perimeter wall Q_0 -> Q_1 -> ... -> Q_n (ZERO gaps!)
      for (let i = 0; i < Q.length - 1; i++) {
        addWallSegment(Q[i][0], Q[i][1], Q[i + 1][0], Q[i + 1][1], 2.15, 0.26, addOuterHedge && i >= 2);
      }

      // 2) Straight radial dividing walls P_i -> Q_i cleanly separating every individual house patio!
      for (let i = 0; i < P.length; i++) {
        addWallSegment(P[i][0], P[i][1], Q[i][0], Q[i][1], 2.05, 0.2, false);
      }

      // 3) Seamless trapezoidal paved patio floor quads (P_i, P_{i+1}, Q_{i+1}, Q_i) + backyard trees!
      const floorPositions = [];
      const floorIndices = [];
      let vOff = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const [p0x, p0z] = P[i];
        const [p1x, p1z] = P[i + 1];
        const [q1x, q1z] = Q[i + 1];
        const [q0x, q0z] = Q[i];
        const lift = 0.08;

        // Check winding so patio floor always faces +Y upward
        const crossY = (p1x - p0x) * (q0z - p0z) - (p1z - p0z) * (q0x - p0x);
        floorPositions.push(
          p0x, this._h(p0x, p0z) + lift, p0z,
          p1x, this._h(p1x, p1z) + lift, p1z,
          q1x, this._h(q1x, q1z) + lift, q1z,
          q0x, this._h(q0x, q0z) + lift, q0z
        );
        if (crossY < 0) {
          floorIndices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
        } else {
          floorIndices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
        }
        vOff += 4;

        // Add occasional olive/backyard trees inside patios (skipping #18 which has a real swimming pool & #17 which has its pergola!)
        const ref = houseArcs[i]?.ref || '';
        if (ref !== '6904715DG3060S' && ref !== '6904714DG3060S' && i % 2 === 0) {
          const cx = (p0x + p1x + q0x + q1x) * 0.25;
          const cz = (p0z + p1z + q0z + q1z) * 0.25;
          const tree = new THREE.Group();
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.9, 6), trunkMat);
          t.position.y = 0.95;
          const c = new THREE.Mesh(
            new THREE.IcosahedronGeometry(1.5, 1),
            i === 0 ? oliveLeafMat : gardenLeafMat
          );
          c.position.y = 2.55;
          c.scale.set(1.2, 0.88, 1.2);
          c.castShadow = true;
          tree.add(t, c);
          tree.position.set(cx, this._h(cx, cz) + 0.08, cz);
          this.scene.add(tree);
        }

        // Rear green balcony awning on corner houses (#15, #16, South corner)
        if (ref === '6904717DG3060S' || ref === '6904716DG3060S' || ref === '6903702DG3060S') {
          const mx = (p0x + p1x) * 0.5;
          const mz = (p0z + p1z) * 0.5;
          const rx = mx - this.cx;
          const rz = mz - this.cz;
          const rLen = Math.hypot(rx, rz) || 1;
          const awnGroup = new THREE.Group();
          awnGroup.position.set(mx + (rx / rLen) * 0.65, this._h(mx, mz) + 5.45, mz + (rz / rLen) * 0.65);
          awnGroup.rotation.y = Math.atan2(rx, rz);
          const awn = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.3), greenAwningMat);
          awn.rotation.x = 0.32;
          awnGroup.add(awn);
          this.scene.add(awnGroup);
        }
      }

      if (floorPositions.length > 0) {
        const fg = new THREE.BufferGeometry();
        fg.setAttribute('position', new THREE.Float32BufferAttribute(floorPositions, 3));
        fg.setIndex(floorIndices);
        fg.computeVertexNormals();
        const fm = new THREE.Mesh(fg, patioFloorMat);
        fm.receiveShadow = true;
        this.scene.add(fm);
      }
    };

    // Arc 1: Entire North-West curved row from #15 (6904717) through #17 (6904715) up to NE corner (6904706)!
    buildContinuousArcPatios(
      [
        '6904717DG3060S',
        '6904716DG3060S',
        '6904715DG3060S',
        '6904714DG3060S',
        '6904713DG3060S',
        '6904712DG3060S',
        '6904711DG3060S',
        '6904710DG3060S',
        '6904709DG3060S',
        '6904708DG3060S',
        '6904707DG3060S',
        '6904706DG3060S',
      ],
      7.4,
      true
    );

    // Arc 2: South curved row from Carrer Montserrat corner (6903702) around South side to 6903509!
    buildContinuousArcPatios(
      [
        '6903702DG3060S',
        '6903703DG3060S',
        '6903704DG3060S',
        '6903705DG3060S',
        '6903706DG3060S',
        '6903501DG3060S',
        '6903502DG3060S',
        '6903503DG3060S',
        '6903504DG3060S',
        '6903505DG3060S',
        '6903506DG3060S',
        '6903507DG3060S',
        '6903508DG3060S',
        '6903509DG3060S',
      ],
      6.6,
      false
    );

    // Iconic Round Oculus Attic Windows on the twin gables flanking Carrer de Montserrat entrance (Photo 1 & 7!)
    const oculusFrameMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.7 });
    const oculusGlassMat = new THREE.MeshStandardMaterial({ color: 0x263544, roughness: 0.3 });
    for (const [ox, oz, rot] of [
      [-509.5, 147.8, 0.38],
      [-506.2, 159.4, 0.38],
    ]) {
      const oc = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.1, 8, 16), oculusFrameMat);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 14), oculusGlassMat);
      oc.add(ring, disc);
      oc.position.set(ox, this._h(ox, oz) + 8.6, oz);
      oc.rotation.y = rot;
      this.scene.add(oc);
    }
  }

  // --- Procedural Textures ---
  _createSalmonBrickTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ddd4c8'; // pale mortar
    ctx.fillRect(0, 0, 128, 128);
    const tones = ['#cb8264', '#d48d6f', '#c2795c', '#d89578'];
    for (let row = 0; row < 16; row++) {
      const y = row * 8;
      const off = (row % 2) * 16;
      for (let x = -16; x < 128; x += 32) {
        ctx.fillStyle = tones[(row * 3 + x) & 3];
        ctx.fillRect(x + off + 1, y + 1, 30, 6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWhiteShutterTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2f4f7';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 128, 1.5);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createCelosiaTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cfc5b4';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#e8dfd0';
    ctx.lineWidth = 4;
    for (let y = 8; y < 64; y += 22) {
      for (let x = 12; x < 128; x += 24) {
        ctx.fillStyle = '#6f6558'; // dark shadow inside pierced holes
        ctx.beginPath();
        ctx.arc(x, y + 8, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNumber17PlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 96, 80);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 86, 70);
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 44px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('17', 48, 43);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createGualSignTexture() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 96, 128);
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(48, 46, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(48, 46, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, 28);
    ctx.lineTo(66, 64);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GUAL', 48, 98);
    ctx.fillText('PERMANENT', 48, 114);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createStoneStepBlockTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4cdc0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(70, 62, 52, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 128; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createSauloTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 650; i++) {
      const v = 215 + ((i * 29) % 38);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      ctx.fillRect((i * 43) % 128, (i * 79) % 128, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.2 + factor * 2.2;
    }
  }
}
