import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of Carrer de Montserrat connecting Plaça de Rafael Casanova
 * through Carrer Saragossa, Passatge de Monturiol, and Carrer de Carles Linde all the way
 * to Carrer Blas Infante & Barrio de Santo Cristo.
 *
 * Faithfully matches all 8 real Street View photos:
 * - Entrance zebra crosswalk, twin gable oculus windows, celosía side garden walls & round citrus trees
 * - Residential chalet zone near Carrer Saragossa: modern bright-red porch frame + dark horizontal
 *   slat fence + stone-base hedge wall + terracotta slatted garage + 3 recycling bins
 * - Passatge de Monturiol crossing: zebra crosswalks + yellow disabled parking bay (♿) + blue P sign
 * - Carrer de Carles Linde crossing: raised speed-bump zebra crosswalk with red/white chevron ramp
 *   triangles + painted Yield triangle + stacked STOP & pedestrian signs
 * - Barrio de Santo Cristo corridor: signature row of narrow upright glossy dark-green Magnolias
 *   along the South sidewalk with wooden street benches tucked between them, white-dashed parallel
 *   parking markings on the North curb, modern curved-arm streetlamps, and open green park + mature
 *   Holm oaks across Carrer Blas Infante at the West end!
 */
export class MontserratStreetBuilder {
  constructor(scene, terrainSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;

    // Exact linear axis along Carrer de Montserrat from Plaça Rafael Casanova (-498.05, 148.06)
    // to Carrer Blas Infante (-715.56, 238.74) — 235.7 meters straight WSW!
    this.ox = -498.05;
    this.oz = 148.06;
    const dx = -715.56 - this.ox;
    const dz = 238.74 - this.oz;
    this.length = Math.hypot(dx, dz); // 235.7m
    this.ux = dx / this.length;       // ~ -0.923 (WSW along street)
    this.uz = dz / this.length;       // ~ +0.384
    // Left = South/SE side (+l), Right = North/NW side (-l)
    this.lx = this.uz;                // ~ +0.384
    this.lz = -this.ux;               // ~ +0.923

    // Rotation around Y so local +X aligns with +S (WSW) and local +Z aligns with +L (South/Left)
    this.streetAngle = Math.atan2(-this.uz, this.ux);

    this.lampBulbs = [];
  }

  toWorld(s, l) {
    return [
      this.ox + this.ux * s + this.lx * l,
      this.oz + this.uz * s + this.lz * l,
    ];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  _place(obj, s, l, yOffset = 0, extraYaw = 0) {
    const [wx, wz] = this.toWorld(s, l);
    obj.position.set(wx, this._h(wx, wz) + yOffset, wz);
    obj.rotation.y = this.streetAngle + extraYaw;
    this.scene.add(obj);
  }

  build() {
    this._buildCrossingsMarkingsAndSpeedBump();
    this._buildEntranceAndSaragossaDetails();
    this._buildSaragossaWalledHouseLot();
    this._buildSaragossaEastGardenWalls();
    this._buildSaragossaWestSolarWall();
    this._buildSantoCristoMagnoliasBenchesAndLamps();
    this._buildBlasInfanteEndPark();
  }

  // =========================================================================
  // 1. ZEBRA CROSSWALKS, DISABLED BAY, RAISED RED/WHITE SPEED BUMP & SIGNS
  // =========================================================================
  _buildCrossingsMarkingsAndSpeedBump() {
    const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.65 });
    const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4 });

    const drawZebra = (sCenter, lCenter, widthL, stripeLenS = 2.6, lift = 0.24) => {
      const count = Math.max(4, Math.floor(widthL / 0.92));
      for (let i = 0; i < count; i++) {
        const lOff = -widthL * 0.5 + (i / (count - 1)) * widthL;
        this._buildDrapedQuadSL(
          sCenter - stripeLenS * 0.5,
          sCenter + stripeLenS * 0.5,
          lCenter + lOff - 0.22,
          lCenter + lOff + 0.22,
          lift,
          whitePaint
        );
      }
    };

    // A) Plaça Rafael Casanova entrance zebra crosswalk (Photo 7: s = 6m!)
    drawZebra(6.0, 0, 4.8, 2.5);

    // B) Passatge de Monturiol crossing (s = 116m, Photo 5!)
    drawZebra(112.0, 0, 5.2, 2.6);
    // Side zebra across Passatge de Monturiol mouth (l = +5.2)
    for (let i = 0; i < 5; i++) {
      const sOff = 113.8 + i * 0.95;
      this._buildDrapedQuadSL(sOff - 0.22, sOff + 0.22, 4.0, 6.6, 0.24, whitePaint);
    }
    // Yellow painted disabled parking bay (♿) on right curb approaching Passatge Monturiol (Photo 5 right!)
    const disTex = this._createDisabledBayTexture();
    this._buildDrapedQuadSL(
      103.5,
      109.5,
      -3.15,
      -1.15,
      0.24,
      new THREE.MeshStandardMaterial({ map: disTex, roughness: 0.72 })
    );
    // Blue P sign beside the disabled bay
    this._placeSignPost(107.0, -3.7, this._createBluePSignTexture(), 0.44, 0.55);

    // C) Carrer de Carles Linde RAISED SPEED-BUMP ZEBRA CROSSWALK (s = 170m, exact Photo 4!)
    const bumpMat = new THREE.MeshStandardMaterial({
      map: this._createRaisedCrosswalkTexture(),
      roughness: 0.78,
    });
    // Slightly raised speed-bump table (s = 166.5..171.0) with red/white chevron ramp + zebra bars!
    this._buildDrapedQuadSL(166.5, 171.0, -3.1, 3.1, 0.27, bumpMat);
    // White painted Yield/Ceda triangle right before the raised bump (Photo 4 bottom right!)
    this._buildDrapedQuadSL(163.5, 165.4, -2.5, -0.7, 0.24, new THREE.MeshStandardMaterial({
      map: this._createYieldTriangleTexture(),
      transparent: true,
      roughness: 0.7,
    }));

    // Stacked iconic blue Pedestrian Crossing + red octagonal STOP sign on the right corner (Photo 4!)
    const stopGroup = new THREE.Group();
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.95, 8), poleMat);
    sPole.position.y = 1.48;
    const pedSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.55, 0.55),
      new THREE.MeshStandardMaterial({ map: this._createPedCrossingSignTexture(), roughness: 0.45 })
    );
    pedSign.position.set(0, 2.65, 0);
    const stopSign = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8),
      [
        poleMat,
        new THREE.MeshStandardMaterial({ map: this._createStopSignTexture(), roughness: 0.45 }),
        new THREE.MeshStandardMaterial({ map: this._createStopSignTexture(), roughness: 0.45 }),
      ]
    );
    stopSign.rotation.z = Math.PI / 2;
    stopSign.rotation.x = Math.PI / 8;
    stopSign.position.set(0, 2.02, 0);
    stopGroup.add(sPole, pedSign, stopSign);
    this._place(stopGroup, 167.2, -3.7, 0.16);

    // D) Continuous white-dashed parallel parking line on the North (right) curb from s = 122..228m (Photos 3 & 6!)
    for (let s = 124; s <= 228; s += 5.2) {
      this._buildDrapedQuadSL(s, s + 2.6, -1.35, -1.2, 0.235, whitePaint);
    }

    // E) Carrer Blas Infante end-of-street STOP line & crosswalk (s = 232m, Photo 3!)
    drawZebra(232.0, 0, 5.2, 2.4);
    void yellowPaint;
  }

  // =========================================================================
  // 2. ENTRANCE PORTAL, CELOSÍA WALLS, RED CHALET & SARAGOSSA TREES (Photos 2, 7, 8!)
  // =========================================================================
  _buildEntranceAndSaragossaDetails() {
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xcc8364, roughness: 0.85 });
    const celosiaMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.85 });
    const stoneWallMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.88 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x35393e, roughness: 0.55, metalness: 0.4 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3f6f30, roughness: 0.92, flatShading: true });

    // A) Side walls & enclosed yards leaving Plaça de Rafael Casanova along Carrer Montserrat (Photos 1 & 2!)
    //    - North (right, s = 13..26m): concrete block base + cream celosía + salmon brick pillars + dark privacy mesh + olive tree (Photo 1!)
    const northYardWall = new THREE.Group();
    const blockBaseMat = new THREE.MeshStandardMaterial({ color: 0xc2b8a3, roughness: 0.9 });
    const darkMeshMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.85 });
    const nBase = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.95, 0.24), blockBaseMat);
    nBase.position.y = 0.48;
    const nCel = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.56, 0.2), celosiaMat);
    nCel.position.y = 1.22;
    const nMeshBack = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.45, 0.12), darkMeshMat);
    nMeshBack.position.set(3.2, 1.5, 0.45);
    northYardWall.add(nBase, nCel, nMeshBack);
    for (const px of [-6.2, -1.8, 2.6, 6.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.62, 0.42), brickMat);
      pil.position.set(px, 0.81, 0);
      pil.castShadow = true;
      northYardWall.add(pil);
    }
    // Silvery-green olive tree peeking right over Casa #15's rear patio wall (Photo 1!)
    const oliveT = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 2.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x625548, roughness: 0.95 })
    );
    oliveT.position.set(2.0, 1.05, 2.1);
    const oliveC = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.85, 1),
      new THREE.MeshStandardMaterial({ color: 0x738866, roughness: 0.92, flatShading: true })
    );
    oliveC.position.set(2.0, 2.75, 2.1);
    oliveC.scale.set(1.25, 0.88, 1.25);
    oliveC.castShadow = true;
    northYardWall.add(oliveT, oliveC);
    // Grey metallic electrical utility cabinet right on the sidewalk corner (Photo 1 foreground!)
    const elecBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.55, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.55, metalness: 0.35 })
    );
    elecBox.position.set(7.4, 0.78, -0.25);
    elecBox.castShadow = true;
    northYardWall.add(elecBox);
    this._place(northYardWall, 20.5, -4.6, 0.15);

    //    - Sandy unpaved earthen parking lot right past #15's rear fence (Photo 1 far left: s = 27..46m, North side!)
    const dirtLotMat = new THREE.MeshStandardMaterial({ color: 0xc9a882, roughness: 0.96 });
    this._buildDrapedQuadSL(27.0, 44.5, -22.0, -4.5, 0.14, dirtLotMat);
    // Big leafy shade trees growing along the edge of the dirt lot (Photo 1 left!)
    for (const [ds, dl, sc] of [[31.5, -8.5, 1.4], [38.0, -13.5, 1.55]]) {
      this._place(this._createRoundStreetTree(sc), ds, dl, 0.06);
    }

    //    - South (left) celosía & white privacy wall leaving Plaça Rafael Casanova (s = 17..38m)
    const southWall = new THREE.Group();
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.85, 0.24), stoneWallMat);
    sBase.position.y = 0.42;
    const sCel = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.55, 0.18), celosiaMat);
    sCel.position.y = 1.12;
    southWall.add(sBase, sCel);
    for (let px = -10.2; px <= 10.2; px += 4.2) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.45, 0.42), brickMat);
      pil.position.set(px, 0.72, 0);
      southWall.add(pil);
    }
    this._place(southWall, 27.5, 4.6, 0.15);

    // E) WALLED ENCLOSED LOT ("SOLAR CERRADO") past Carrer de Saragossa on the South/Left side (Photo 5: s = 76..101m!)
    //    Weathered beige concrete-pilaster perimeter wall (~2.15m tall) + exposed red-brick party wall + weeds inside!
    const solarLot = new THREE.Group();
    const weatheredWallMat = new THREE.MeshStandardMaterial({ color: 0xc2b79e, roughness: 0.94 });
    const lotLen = 25.0;
    const lotFront = new THREE.Mesh(new THREE.BoxGeometry(lotLen, 2.15, 0.28), weatheredWallMat);
    lotFront.position.set(0, 1.08, 0);
    lotFront.castShadow = true;
    lotFront.receiveShadow = true;
    solarLot.add(lotFront);
    // Concrete vertical wall pilasters every 3.5m (exact Photo 5 wall rhythm!)
    for (let px = -lotLen * 0.5; px <= lotLen * 0.5; px += 3.5) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.34), weatheredWallMat);
      rib.position.set(px, 1.1, 0);
      solarLot.add(rib);
    }
    // Side walls extending SOUTHWARD (-Z local) enclosing the solar lot cleanly behind the South sidewalk!
    for (const sx of [-lotLen * 0.5, lotLen * 0.5]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.15, 14.0), weatheredWallMat);
      sideW.position.set(sx, 1.08, -7.0);
      solarLot.add(sideW);
    }
    // Unpaved overgrown soil & wild grass inside the enclosed lot + old parked caravan silhouette (Photo 5!)
    const lotSoil = new THREE.Mesh(
      new THREE.PlaneGeometry(lotLen - 0.5, 13.5),
      new THREE.MeshStandardMaterial({ color: 0x8a8c62, roughness: 0.96 })
    );
    lotSoil.rotation.x = -Math.PI / 2;
    lotSoil.position.set(0, 0.08, -7.0);
    const caravan = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 2.1, 2.1),
      new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.8 })
    );
    caravan.position.set(6.5, 1.15, -6.2);
    caravan.castShadow = true;
    solarLot.add(lotSoil, caravan);
    this._place(solarLot, 88.5, 4.65, 0.14);

    // F) ENCLOSED PRIVATE HOUSE PATIO WALL on the North/Right side before Passatge Monturiol (Photo 4: s = 88..119m!)
    //    Warm reddish-terracotta plastered wall (~2.15m tall) with grey coping & mature trees peeking over it!
    const northPatio = new THREE.Group();
    const terraWallMat = new THREE.MeshStandardMaterial({ color: 0xb96c5b, roughness: 0.9 }); // exact Photo 4 warm terracotta-red patio wall!
    const copingMat = new THREE.MeshStandardMaterial({ color: 0xb0b5bc, roughness: 0.82 });
    const npLen = 28.0;
    const npWall = new THREE.Mesh(new THREE.BoxGeometry(npLen, 2.15, 0.28), terraWallMat);
    npWall.position.set(0, 1.08, 0);
    npWall.castShadow = true;
    npWall.receiveShadow = true;
    const npCap = new THREE.Mesh(new THREE.BoxGeometry(npLen + 0.1, 0.12, 0.36), copingMat);
    npCap.position.set(0, 2.18, 0);
    // White utility meter boxes embedded facing South onto the sidewalk (visible in Photo 4!)
    const meterMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.65 });
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 0.32), meterMat);
    m1.position.set(-4.0, 0.9, -0.05);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 0.32), meterMat);
    m2.position.set(-3.2, 0.9, -0.05);
    northPatio.add(npWall, npCap, m1, m2);

    // Lush private garden trees peeking above the terracotta patio wall on the North (+Z local) interior side!
    const backyardTree = this._createRoundStreetTree(1.55);
    backyardTree.position.set(-2.5, 0, 3.8);
    const backyardTree2 = this._createRoundStreetTree(1.35);
    backyardTree2.position.set(6.5, 0, 4.2);
    northPatio.add(backyardTree, backyardTree2);
    this._place(northPatio, 102.0, -4.75, 0.14);

    // B) Distinctive Modern Bright-Red Architectural Porch + Dark Horizontal Slat Fence + Hedge (Photo 2 left!)
    const chaletFront = new THREE.Group();
    const redArchMat = new THREE.MeshStandardMaterial({ color: 0xc63d35, roughness: 0.7 });
    // Bold red rectangular modern carport frame (Photo 2 far left!)
    const redTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.65, 0.45), redArchMat);
    redTop.position.set(-2.5, 2.75, 0.6);
    const redPillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.0, 0.45), redArchMat);
    redPillar.position.set(0.0, 1.5, 0.6);
    redTop.castShadow = true;
    redPillar.castShadow = true;
    chaletFront.add(redTop, redPillar);

    // Dark-grey architectural slat gate + pale stone garden wall topped with lush green hedge (Photo 2!)
    const slatGate = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.35, 0.14), darkMetalMat);
    slatGate.position.set(-2.4, 0.68, -0.35);
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.15, 0.28), stoneWallMat);
    stoneBase.position.set(5.8, 0.58, -0.35);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.85, 0.75), hedgeMat);
    hedge.position.set(5.8, 1.52, -0.15);
    hedge.castShadow = true;
    chaletFront.add(slatGate, stoneBase, hedge);
    this._place(chaletFront, 54.0, 4.9, 0.16);

    // C) Small globular ornamental citrus/street trees in the chalet section (s = 14..98m, Photos 2 & 7!)
    for (const [ts, tl] of [
      [15, 3.9], [28, 3.9], [46, 3.9], [60, 3.9], [79, 3.9], [93, 3.9],
      [48, -3.9], [64, -3.9], [88, -3.9],
    ]) {
      this._place(this._createRoundStreetTree(0.95), ts, tl, 0.05);
    }

    // D) 3 Grey Curbside Recycling Containers on the right past Carrer Saragossa (Photo 2 background!)
    const binMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 });
    const binLids = [0x94a3b8, 0xeab308, 0x2563eb];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.05), binMat);
      box.position.y = 0.6;
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.22, 1.02),
        new THREE.MeshStandardMaterial({ color: binLids[i], roughness: 0.6 })
      );
      lid.position.y = 1.25;
      b.add(box, lid);
      this._place(b, 80.0 + i * 1.9, -3.4, 0.16);
    }
  }

  // =========================================================================
  // 2B. WALLED HOUSE LOT NORTH OF MONTSERRAT, ACROSS FROM CARRER SARAGOSSA (user photo!)
  //     Salmon wall + teal mesh, oleanders, peach house with tile roof, white gabled house, white garage block
  // =========================================================================
  _buildSaragossaWalledHouseLot() {
    const g = new THREE.Group(); // local +X = +s (WSW, photo-left), +Z = North (into the lot)
    const mat = (c, r = 0.88) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const salmon = mat(0xc9705a);
    const white = mat(0xf1eee6);
    const peach = mat(0xe9b891);
    const tile = mat(0xc4622f, 0.85);
    const add = (geo, m, x, y, z) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    const hip = (w, d, h, x, y, z) => {
      const geo = new THREE.CylinderGeometry(0, 0.7071, 1, 4, 1);
      geo.rotateY(Math.PI / 4);
      const m = add(geo, tile, x, y + h / 2, z);
      m.scale.set(w * 1.06, h, d * 1.06);
    };

    // Continuous salmon perimeter wall along the sidewalk + teal shade-mesh above it
    add(new THREE.BoxGeometry(30, 1.9, 0.3), salmon, 0, 0.8, 0);
    add(new THREE.BoxGeometry(30, 0.2, 0.4), mat(0xd9d2c4), 0, 1.85, 0);
    const mesh = add(
      new THREE.BoxGeometry(18, 0.95, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x3c8f86, roughness: 0.8, transparent: true, opacity: 0.85 }),
      3.5, 2.4, 0
    );
    mesh.castShadow = false;
    // Grey garage shutter in the wall (right of photo = smaller s)
    add(
      new THREE.BoxGeometry(5.0, 2.3, 0.18),
      new THREE.MeshStandardMaterial({ map: this._garageShutterTex(), roughness: 0.6 }),
      -9.5, 1.0, -0.05
    );
    add(new THREE.BoxGeometry(0.5, 2.7, 0.5), salmon, -12.6, 1.15, 0);
    add(new THREE.BoxGeometry(0.5, 2.7, 0.5), salmon, 14.6, 1.15, 0);

    // Garden floor
    const floor = add(new THREE.BoxGeometry(29, 0.1, 13), mat(0xb7a98a, 0.95), 0, 0.02, 6.6);
    floor.castShadow = false;

    // Peach 2-storey house with terracotta tile roof (centre)
    add(new THREE.BoxGeometry(17, 6.4, 7), peach, 1.5, 3.2, 8.5);
    add(new THREE.BoxGeometry(17.4, 0.3, 7.4), mat(0xd9a27d), 1.5, 3.3, 8.5);
    hip(17, 7, 2.6, 1.5, 6.4, 8.5);
    for (const wx of [-3.5, 1.5, 6.5]) {
      add(new THREE.BoxGeometry(1.5, 1.5, 0.12), mat(0x3a4650, 0.4), wx, 1.9, 4.97);
      add(new THREE.BoxGeometry(1.4, 1.4, 0.12), white, wx, 4.7, 4.97);
    }
    // Small white upper louvre windows + balcony hint
    add(new THREE.BoxGeometry(3.4, 1.3, 0.2), mat(0xe8e2d4), 1.5, 4.6, 4.9);

    // White gabled house (left of photo = larger s)
    add(new THREE.BoxGeometry(9, 5.6, 7.5), white, 18.5, 2.8, 9.5);
    hip(9, 7.5, 3.0, 18.5, 5.6, 9.5);

    // White modern block with open garage entrance (right of photo = smaller s)
    add(new THREE.BoxGeometry(7.5, 7.2, 8.5), white, -9.5, 3.6, 9.3);
    add(new THREE.BoxGeometry(4.2, 2.8, 0.2), mat(0x2a211d), -9.5, 1.4, 5.0);
    add(new THREE.BoxGeometry(7.9, 0.35, 8.9), mat(0xd9d4c8), -9.5, 7.3, 9.3);

    // Oleanders / street trees peeking over the wall
    for (const [tx, sc, tz] of [[-5.2, 1.7, 1.8], [-0.2, 1.4, 1.5], [4.5, 1.9, 1.8], [10.2, 1.5, 1.6]]) {
      const t = this._createRoundStreetTree(sc);
      t.position.set(tx, 0, tz);
      g.add(t);
    }

    this._place(g, 77.5, -5.0, 0.15);
  }

  // =========================================================================
  // 2C. EAST SIDE OF CARRER SARAGOSSA near Montserrat: hedge on concrete wall, fig tree,
  //     dark-grey vehicle gate + dark wall, orange sheds inside (user photo!)
  // =========================================================================
  _buildSaragossaEastGardenWalls() {
    const ox = -564.6, oz = 175.9;
    const ux = 0.423, uz = 0.906; // Saragossa axis, south-bound
    const ex = 0.906, ez = -0.423; // east
    const sC = 14.0, eC = 4.7;
    const wx = ox + ux * sC + ex * eC;
    const wz = oz + uz * sC + ez * eC;
    const g = new THREE.Group(); // local +X = south, -Z = east (into the garden)
    const mat = (c, r = 0.88) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, m, x, y, z) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    const concrete = mat(0xb9b2a4);
    const dark = mat(0x45494d, 0.55);
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3f6e32, roughness: 0.95, flatShading: true });

    // Low board-formed concrete wall + clipped hedge (s 4..14)
    add(new THREE.BoxGeometry(10, 1.0, 0.32), concrete, -5, 0.35, 0);
    add(new THREE.BoxGeometry(10, 1.5, 0.85), hedgeMat, -5, 1.6, -0.1);
    // Dark grey vehicle gate with slots (s 14.5..20)
    add(new THREE.BoxGeometry(5.5, 2.3, 0.18), dark, 3.25, 0.95, 0);
    for (const [gx, gy, gw, gh] of [[1.6, 1.6, 0.35, 0.9], [3.2, 1.2, 0.35, 1.2], [4.8, 1.7, 0.35, 0.8]]) {
      add(new THREE.BoxGeometry(gw, gh, 0.22), mat(0x2a2d30, 0.5), gx + 0.3, gy, 0);
    }
    add(new THREE.BoxGeometry(0.4, 2.5, 0.4), dark, 0.2, 1.05, 0);
    add(new THREE.BoxGeometry(0.4, 2.5, 0.4), dark, 6.3, 1.05, 0);
    // Dark wall panel with beige base (s 20..24)
    add(new THREE.BoxGeometry(4.0, 0.6, 0.34), mat(0xcfc3ab), 8.3, 0.15, 0);
    add(new THREE.BoxGeometry(4.0, 1.8, 0.22), dark, 8.3, 1.4, 0);

    // Enclosing side walls of the garden: north (Montserrat side) and back
    add(new THREE.BoxGeometry(0.3, 1.9, 9.2), mat(0xd9a38a), -10.0, 0.8, -4.6);
    add(new THREE.BoxGeometry(10, 1.9, 0.3), mat(0xd9a38a), -5, 0.8, -9.2);

    // Garden ground
    const floor = add(new THREE.BoxGeometry(10, 0.1, 9.2), mat(0x96a070, 0.97), -5, 0.0, -4.6);
    floor.castShadow = false;

    // Big fig tree + orange/yellow sheds and house peeking inside
    const fig = this._createRoundStreetTree(3.4);
    fig.position.set(-4, 0, -3.5);
    g.add(fig);
    add(new THREE.BoxGeometry(3.4, 2.6, 3.0), mat(0xd9582f), -2.5, 1.3, -7.4);
    add(new THREE.BoxGeometry(5.2, 3.4, 4.2), mat(0xe9c27c), -7.5, 1.7, -6.8);
    add(new THREE.BoxGeometry(5.6, 0.3, 4.6), mat(0xc4622f), -7.5, 3.5, -6.8);

    g.position.set(wx, this._h(wx, wz) + 0.15, wz);
    g.rotation.y = Math.atan2(-uz, ux);
    this.scene.add(g);
  }

  // =========================================================================
  // 2D. WEST SIDE OF CARRER SARAGOSSA: long weathered concrete wall of the empty solar,
  //     "PROPERA PROMOCIÓ" billboard, street plaque, utility box, brick party walls (user photo!)
  // =========================================================================
  _buildSaragossaWestSolarWall() {
    const ox = -564.6, oz = 175.9;
    const ux = 0.423, uz = 0.906; // south
    const ex = 0.906, ez = -0.423; // east
    const sC = 18.0, eC = -4.7; // west of the axis
    const wx = ox + ux * sC + ex * eC;
    const wz = oz + uz * sC + ez * eC;
    const g = new THREE.Group(); // local +X = south, +Z = west (into the lot), -Z = street
    const mat = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, m, x, y, z) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    const wall = mat(0x9b9078, 0.97);
    const block = mat(0xbbb3a1);
    const brick = mat(0xa8553c);

    // Long weathered concrete wall (s 6..30) + capped block pilasters
    add(new THREE.BoxGeometry(24, 2.5, 0.32), wall, 0, 1.15, 0);
    add(new THREE.BoxGeometry(24.2, 0.14, 0.42), mat(0xaaa396), 0, 2.45, 0);
    for (const px of [-12, 12]) add(new THREE.BoxGeometry(0.9, 3.0, 0.7), block, px, 1.4, 0);
    // Utility meter cabinet (white) on the pavement
    add(new THREE.BoxGeometry(0.9, 1.5, 0.45), mat(0xe9eaea, 0.6), 3.0, 0.8, -0.38);
    // Street plaque "Carrer Saragossa" at the north corner
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.7),
      new THREE.MeshStandardMaterial({ map: this._wallPlaqueTex('Carrer', 'Saragossa'), roughness: 0.5 })
    );
    plaque.rotation.y = Math.PI;
    plaque.position.set(-10.2, 2.0, -0.2);
    g.add(plaque);

    // "PROPERA PROMOCIÓ" billboard on two posts above the wall
    const poleMat = mat(0x596066, 0.5);
    for (const px of [-1.8, 6.8]) add(new THREE.BoxGeometry(0.18, 5.4, 0.18), poleMat, px, 2.9, 0.5);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 3.5),
      new THREE.MeshStandardMaterial({ map: this._billboardTex(), roughness: 0.5 })
    );
    board.rotation.y = Math.PI;
    board.position.set(2.5, 4.3, 0.28);
    g.add(board);
    add(new THREE.BoxGeometry(9.4, 3.7, 0.1), poleMat, 2.5, 4.3, 0.42);

    // Dirt floor + brick party walls (medianeras) + old caravan behind the wall
    const floor = add(new THREE.BoxGeometry(24, 0.1, 14), mat(0x8e8564, 0.97), 0, 0.0, 7.2);
    floor.castShadow = false;
    add(new THREE.BoxGeometry(0.4, 6.5, 14), brick, -12, 3.2, 7.2);
    add(new THREE.BoxGeometry(24, 7.5, 0.4), brick, 0, 3.7, 14.2);
    add(new THREE.BoxGeometry(0.4, 4.5, 8), brick, 12, 2.2, 6.0);
    add(new THREE.BoxGeometry(4.2, 2.0, 2.0), mat(0xe9e6de, 0.7), 5.5, 1.1, 6.0);

    g.position.set(wx, this._h(wx, wz) + 0.15, wz);
    g.rotation.y = Math.atan2(-uz, ux);
    this.scene.add(g);
  }

  _wallPlaqueTex(l1, l2) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 104;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(0, 0, 256, 104);
    ctx.strokeStyle = '#b4472f';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 96);
    ctx.fillStyle = '#7f2a1c';
    ctx.font = '700 30px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(l1, 128, 44);
    ctx.fillText(l2, 128, 80);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _billboardTex() {
    // Plane rotated by PI around Y: mirror horizontally so text reads correctly from the street
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 400;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#23262b';
    ctx.fillRect(0, 0, 1024, 400);
    ctx.fillStyle = '#58606a';
    ctx.fillRect(0, 0, 330, 400);
    ctx.fillStyle = '#9aa4ae';
    ctx.fillRect(40, 120, 250, 150);
    ctx.fillStyle = '#d9d9d2';
    ctx.fillRect(40, 270, 250, 40);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '800 56px Outfit, sans-serif';
    ctx.fillText('PROPERA PROMOCIÓ', 350, 80);
    ctx.font = '600 36px Outfit, sans-serif';
    ctx.fillText('18 habitatges 2, 3 i 4 habitacions', 350, 135);
    ctx.font = '800 54px Outfit, sans-serif';
    ctx.fillText('Des de 180.000€', 350, 200);
    ctx.font = '600 34px Outfit, sans-serif';
    ctx.fillText('Parking i traster opcional', 350, 250);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(330, 330, 694, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px Outfit, sans-serif';
    ctx.fillText('BANTRY HABITAT · bantryhabitat@gmail.com', 350, 372);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _garageShutterTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa29a';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 64; y += 5) ctx.fillRect(0, y, 64, 1.5);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // =========================================================================
  // 3. SANTO CRISTO SIGNATURE UPRIGHT MAGNOLIAS, WOODEN BENCHES & LAMPS (Photos 3, 4, 6!)
  // =========================================================================
  _buildSantoCristoMagnoliasBenchesAndLamps() {
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x706150, roughness: 0.96 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x825536, roughness: 0.84 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.55 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8c96a3, metalness: 0.6, roughness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);

    // Signature straight row of narrow upright glossy dark-green Magnolias along the South (left) sidewalk!
    // (Skip intersection openings at Carles Linde s = 170..177)
    const magPositions = [126, 138, 150, 162, 182, 194, 206, 218, 228];
    for (let i = 0; i < magPositions.length; i++) {
      const ms = magPositions[i];
      // Square earth tree pit flush in the South sidewalk
      const pit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 1.15), pitMat);
      this._place(pit, ms, 3.85, 0.17);

      // Narrow upright glossy Magnolia tree (exact Photos 3, 4, 6!)
      const mag = this._createUprightMagnolia(0.95 + (i % 3) * 0.1);
      this._place(mag, ms, 3.85, 0.08, i * 0.7);

      // Wooden slatted street bench tucked right between magnolias on the South sidewalk (Photos 3 & 6!)
      if (i % 2 === 0 && ms !== 162 && ms < 224) {
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.48), woodMat);
        seat.position.y = 0.45;
        seat.castShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.38, 0.07), woodMat);
        back.position.set(0, 0.72, 0.22);
        const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.45), ironMat);
        l1.position.set(-0.72, 0.22, 0);
        const l2 = l1.clone();
        l2.position.x = 0.72;
        bench.add(seat, back, l1, l2);
        this._place(bench, ms + 5.6, 4.15, 0.17);
      }
    }

    // Modern curved-arm grey LED streetlamps lining Carrer de Montserrat (Photos 2, 5, 6, 8!)
    for (let s = 22; s <= 225; s += 26) {
      const side = (Math.floor(s / 26) % 2 === 0) ? -3.85 : 3.85;
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.4, 8), poleMat);
      pole.position.y = 2.7;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.12, 12), poleMat);
      head.position.set(0, 5.42, side > 0 ? -0.35 : 0.35);
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10), bulbMat);
      bulb.position.set(0, 5.34, side > 0 ? -0.35 : 0.35);
      lamp.add(pole, head, bulb);
      this._place(lamp, s, side, 0.14);
    }
  }

  // =========================================================================
  // 4. OPEN GREEN PARKLAND & MATURE HOLM OAKS ACROSS CARRER BLAS INFANTE (Photo 3!)
  // =========================================================================
  _buildBlasInfanteEndPark() {
    // Open green meadow & mature round dark-olive oaks right past s = 240m across Carrer Blas Infante!
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x679e47, roughness: 0.94 });
    this._buildDrapedQuadSL(240.0, 286.0, -34.0, 34.0, 0.12, grassMat);

    const oakMat = new THREE.MeshStandardMaterial({ color: 0x456338, roughness: 0.92, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x56483c, roughness: 0.95 });
    for (const [os, ol, sc] of [
      [252, -7.5, 1.35],
      [256, 3.0, 1.15],
      [262, -16.0, 1.25],
      [264, 14.0, 1.2],
      [272, -3.5, 1.4],
    ]) {
      const oak = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 7), trunkMat);
      t.position.y = 1.7;
      t.castShadow = true;
      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), oakMat);
      c1.position.y = 5.0;
      c1.scale.set(1.25, 0.88, 1.25);
      c1.castShadow = true;
      oak.add(t, c1);
      oak.scale.setScalar(sc);
      this._place(oak, os, ol, 0.08);
    }
  }

  _createRoundStreetTree(scale = 1.0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x685442, roughness: 0.95 })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55, 1),
      new THREE.MeshStandardMaterial({ color: 0x588c3a, roughness: 0.88, flatShading: true })
    );
    crown.position.y = 3.1;
    crown.scale.set(1.15, 0.85, 1.15);
    crown.castShadow = true;
    g.add(trunk, crown);
    g.scale.setScalar(scale);
    return g;
  }

  _createUprightMagnolia(scale = 1.0) {
    // Tall, slender upright pyramidal Magnolia grandiflora with glossy dark-green leaves (exact Photos 3, 4, 6!)
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.14, 2.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x69594b, roughness: 0.94 })
    );
    trunk.position.y = 1.15;
    trunk.castShadow = true;

    const magMat = new THREE.MeshStandardMaterial({
      color: 0x2c4f28, // deep glossy magnolia evergreen!
      roughness: 0.62,
      flatShading: true,
    });
    const lower = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.2, 7), magMat);
    lower.position.y = 3.45;
    lower.castShadow = true;
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.4, 7), magMat);
    upper.position.y = 5.05;
    upper.castShadow = true;
    g.add(trunk, lower, upper);
    g.scale.setScalar(scale);
    return g;
  }

  _placeSignPost(s, l, tex, w, h) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4 });
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.5, 8), poleMat);
    p.position.y = 1.25;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, w), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
    b.position.y = 2.35;
    g.add(p, b);
    this._place(g, s, l, 0.15);
  }

  _buildDrapedQuadSL(s0, s1, l0, l1, lift, mat) {
    const segS = Math.max(1, Math.ceil((s1 - s0) / 8));
    const segL = Math.max(1, Math.ceil((l1 - l0) / 8));
    const positions = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;

    for (let is = 0; is < segS; is++) {
      const sa = s0 + (is / segS) * (s1 - s0);
      const sb = s0 + ((is + 1) / segS) * (s1 - s0);
      for (let il = 0; il < segL; il++) {
        const la = l0 + (il / segL) * (l1 - l0);
        const lb = l0 + ((il + 1) / segL) * (l1 - l0);
        const [x00, z00] = this.toWorld(sa, la);
        const [x01, z01] = this.toWorld(sa, lb);
        const [x11, z11] = this.toWorld(sb, lb);
        const [x10, z10] = this.toWorld(sb, la);

        positions.push(
          x00, this._h(x00, z00) + lift, z00,
          x01, this._h(x01, z01) + lift, z01,
          x11, this._h(x11, z11) + lift, z11,
          x10, this._h(x10, z10) + lift, z10
        );
        const u0 = is / segS, u1 = (is + 1) / segS;
        const v0 = il / segL, v1 = (il + 1) / segL;
        uvs.push(u0, v0, u0, v1, u1, v1, u1, v0);
        // Check winding: (+L) x (+S) = (uz,0,-ux) x (ux,0,uz) = (0, -ux^2 - uz^2, 0) = -Y!
        // So reverse indices to get +Y upward normal!
        indices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
        vOff += 4;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  // --- Procedural Road & Sign Textures ---
  _createRaisedCrosswalkTexture() {
    // Iconic Spanish raised speed-bump crosswalk: red/white ramp chevrons + crisp white zebra bars (Photo 4!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b414b';
    ctx.fillRect(0, 0, 256, 256);

    // Ramp chevron triangles on approach (x = 0..56) and exit (x = 200..256)
    for (let i = 0; i < 6; i++) {
      const y = i * 42 + 4;
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.lineTo(54, y + 18);
      ctx.lineTo(4, y + 36);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(252, y);
      ctx.lineTo(202, y + 18);
      ctx.lineTo(252, y + 36);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp white zebra crosswalk stripes across the raised center table (x = 64..192)
    ctx.fillStyle = '#f8fafc';
    for (let y = 10; y < 248; y += 40) {
      ctx.fillRect(64, y, 128, 22);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createYieldTriangleTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(114, 64);
    ctx.lineTo(18, 18);
    ctx.lineTo(18, 110);
    ctx.closePath();
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createDisabledBayTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b414b';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);
    // Stylized yellow wheelchair icon
    ctx.fillStyle = '#eab308';
    ctx.beginPath(); ctx.arc(128, 36, 10, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(124, 78, 22, 0.3, Math.PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(126, 48); ctx.lineTo(126, 74); ctx.lineTo(148, 74); ctx.lineTo(156, 98); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createStopSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 104, 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', 64, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createPedCrossingSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 16); ctx.lineTo(112, 108); ctx.lineTo(16, 108); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(64, 48, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(59, 57, 10, 24);
    for (let x = 30; x <= 90; x += 15) ctx.fillRect(x, 94, 9, 8);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBluePSignTexture() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 96, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 86, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 68px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 48, 66);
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
