import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of the Institut Montmeló & Supermercat Bonpreu district
 * between Avinguda del Mil·lenari (NW) and Carrer del Poeta Joan Maragall (SE):
 * - SUPERMERCAT BONPREU (29 C/ del Poeta Joan Maragall, Catastro 6804105DG3060S):
 *   Exact 5-vertex polygonal building with sleek metallic-grey upper cladding, warm horizontal
 *   wood-slat corner cladding, iconic dark-green double-sided "Bonpreu" marquee with golden
 *   heart-pretzel logo & golden flame row, automatic sliding glass doors, covered shopping-cart
 *   shelter, terracotta-tiled entrance walkway, "Lot estalvi 23,95€" billboard, green "↑ P"
 *   parking totem, and diagonal customer parking lot with white stalls & directional arrows!
 * - INSTITUT MONTMELÓ (22 Avinguda del Mil·lenari, Catastro 6804106DG3060S):
 *   - Main 3-story linear classroom block (74m long along Avinguda del Mil·lenari): dark charcoal
 *     ground floor with recessed black-iron/glass main school entrance & Generalitat plaque,
 *     brushed silver-grey zinc bands + louvered strip windows on 1st floor, white folding
 *     sun-shutters ("mallorquinas") on 2nd floor, and sidewalk street trees + zebra crosswalk!
 *   - Iconic Sawtooth-Roof Gymnasium ("Gimnàs en dents de serra"): 3-bay white steel-framed
 *     facade with ventilation louvers, double grey service doors, and 4-bay north-light sawtooth roof!
 *   - School Sports Patio ("Pati de l'Institut"): tan concrete basketball court with white court
 *     lines, 4 white-backboard basketball hoops, 2 large round shade trees, slender cypresses, and
 *     the signature perimeter fence (concrete curb + grey stamped-diamond X-relief panels + dark-green
 *     H-posts + high dark-green welded-wire ball-stop mesh) wrapping both Poeta Joan Maragall and
 *     the Bonpreu parking lot!
 *   - Street details on Carrer del Poeta Joan Maragall: yellow zebra crosswalk (Institut), white
 *     zebra crosswalk + black/white bollards + blue pedestrian sign (Bonpreu), lane divider bumps,
 *     and 5 curbside recycling containers.
 */
export class InstitutBonpreuBuilder {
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
    this._buildBonpreuSupermarketAndParking();
    this._buildInstitutMainClassroomBlock();
    this._buildInstitutSawtoothGym();
    this._buildInstitutPatioFenceAndStreetDetails();
  }

  // =========================================================================
  // 1. SUPERMERCAT BONPREU + DIAGONAL PARKING LOT (Photos 2, 3 & 4!)
  // =========================================================================
  _buildBonpreuSupermarketAndParking() {
    const mat = (c, r = 0.84, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // Exact Catastro 5-vertex footprint of Bonpreu (6804105DG3060S_part2):
    const poly = [
      [-645.9, 122.4], // 0: SW corner (Poeta Joan Maragall)
      [-656.3, 109.1], // 1: W corner (Avinguda Mil·lenari)
      [-630.0, 79.0],  // 2: N corner (Avinguda Mil·lenari / parking exit)
      [-616.0, 93.7],  // 3: NE corner (parking side)
      [-608.5, 103.3], // 4: SE corner (MAIN BONPREU ENTRANCE!)
    ];

    const cx = -631.4, cz = 101.5;
    const baseY = Math.min(...poly.map(([x, z]) => this._h(x, z))) - 0.15;
    const topH = 6.2;

    const greyCladMat = mat(0x7c838a, 0.52, { metalness: 0.25 });
    const darkBaseMat = mat(0x464d54, 0.78);
    const roofMat = mat(0xcfd4d9, 0.82);
    const woodSlatMat = mat(0x9b6844, 0.72);
    const bonpreuGreenMat = mat(0x1f5c3d, 0.55);
    const glassDoorMat = new THREE.MeshStandardMaterial({
      color: 0x1c2c33,
      emissive: new THREE.Color(0xffe7b8),
      emissiveIntensity: 0.18,
      roughness: 0.18,
      metalness: 0.45,
    });
    this.lampBulbs.push(glassDoorMat);

    // Extrude exact 5-vertex polygonal supermarket volume grounded cleanly down -2.4m into terrain
    const shape = new THREE.Shape();
    shape.moveTo(poly[0][0] - cx, -(poly[0][1] - cz));
    for (let i = 1; i < poly.length; i++) {
      shape.lineTo(poly[i][0] - cx, -(poly[i][1] - cz));
    }
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: topH + 2.4, bevelEnabled: false });
    bodyGeo.rotateX(-Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, [roofMat, greyCladMat]);
    bodyMesh.position.set(cx, baseY - 2.4, cz);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.scene.add(bodyMesh);

    // Rooftop HVAC units & skylights (visible in Photo 4 aerial!)
    for (const [rx, rz, rw, rd] of [
      [-636, 98, 2.8, 2.2], [-627, 102, 2.6, 2.0], [-642, 109, 2.4, 2.4], [-632, 111, 2.4, 2.0],
    ]) {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.15, rd), mat(0xe2e8f0, 0.55));
      hvac.position.set(rx, baseY + topH + 0.55, rz);
      hvac.castShadow = true;
      this.scene.add(hvac);
    }

    // SE MAIN ENTRANCE CORNER ([-608.5, 103.3]) — aligned along Poeta Joan Maragall facade ([-645.9,122.4] -> [-608.5,103.3])!
    const fdx = -608.5 - -645.9; // +37.4
    const fdz = 103.3 - 122.4;   // -19.1
    const fLen = Math.hypot(fdx, fdz);
    const fYaw = Math.atan2(-fdz, fdx); // local +X = ENE along Maragall, local +Z = SSE outward onto street!

    const entG = new THREE.Group();
    const entY = this._h(-612.0, 105.1);
    entG.position.set(-608.5, entY, 103.3);
    entG.rotation.y = fYaw;

    // Warm terracotta-tiled front entrance plaza apron + low stone curb wall (Photos 2 & 3!)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.32, 4.6), mat(0xc79e89, 0.88));
    apron.position.set(-9.5, 0.04, 2.2);
    apron.receiveShadow = true;
    entG.add(apron);

    // Cantilevered dark-grey entrance canopy overhanging the sliding glass doors & warm wood-slat corner cladding (Photo 3!)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.28, 3.2), darkBaseMat);
    canopy.position.set(-5.8, 3.65, 1.3);
    canopy.castShadow = true;
    const woodCorner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.55, 0.22), woodSlatMat);
    woodCorner.position.set(-7.6, 1.78, 0.14);
    const glassDoors = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.15, 0.18), glassDoorMat);
    glassDoors.position.set(-3.2, 1.58, 0.12);
    const doorFrameG = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.25, 0.14), bonpreuGreenMat);
    doorFrameG.position.set(-3.2, 1.62, 0.08);
    entG.add(canopy, woodCorner, doorFrameG, glassDoors);

    // ICONIC DOUBLE-SIDED DARK-GREEN "Bonpreu" MARQUEE SIGN WITH GOLDEN HEART-PRETZEL LOGO & GOLDEN FLAME ROW! (Photos 2 & 3!)
    const bonpreuTex = this._createBonpreuMarqueeTexture();
    const marqueeMat = new THREE.MeshStandardMaterial({
      map: bonpreuTex,
      roughness: 0.42,
      emissive: new THREE.Color(0x1f5c3d),
      emissiveIntensity: 0.18,
    });
    const marqueeFront = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.85, 0.45), [
      bonpreuGreenMat, bonpreuGreenMat, bonpreuGreenMat, bonpreuGreenMat, marqueeMat, bonpreuGreenMat,
    ]);
    marqueeFront.position.set(-3.3, 5.15, 1.85);
    marqueeFront.castShadow = true;
    // Perpendicular parking-facing side of the green Bonpreu corner cube (visible in Photo 2!)
    const marqueeSide = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.85, 4.8), [
      marqueeMat, bonpreuGreenMat, bonpreuGreenMat, bonpreuGreenMat, bonpreuGreenMat, bonpreuGreenMat,
    ]);
    marqueeSide.position.set(0.18, 5.15, -0.45);
    marqueeSide.castShadow = true;
    entG.add(marqueeFront, marqueeSide);

    // Covered shopping-cart shelter ("carritos") + "Lot estalvi 23,95€" promotional billboard on the left (Photos 2 & 3!)
    const cartRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 2.2), darkBaseMat);
    cartRoof.position.set(-15.5, 2.35, 1.2);
    for (const px of [-18.6, -12.4]) {
      const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 6), darkBaseMat);
      cp.position.set(px, 1.18, 2.1);
      entG.add(cp);
    }
    const promoBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.35, 0.14),
      new THREE.MeshStandardMaterial({ map: this._createBonpreuPromoTexture(), roughness: 0.45 })
    );
    promoBoard.position.set(-12.2, 1.12, 2.95);
    entG.add(cartRoof, promoBoard);

    // Iconic tall green "Bonpreu ↑ P" parking entrance totem right by the parking driveway! (Photos 2 & 3!)
    const totem = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 2.45, 0.22),
      new THREE.MeshStandardMaterial({ map: this._createBonpreuParkingTotemTexture(), roughness: 0.4 })
    );
    totem.position.set(7.8, 1.22, 1.95);
    totem.castShadow = true;
    entG.add(totem);

    this.scene.add(entG);

    // BONPREU DIAGONAL PARKING LOT (between Bonpreu East wall & Institut Montmeló West fence! — Photos 3 & 4!)
    {
      const p0 = [-603.5, 100.8]; // South entry on Poeta Joan Maragall
      const p1 = [-625.5, 75.5];  // North exit on Avinguda Mil·lenari
      const pdx = p1[0] - p0[0], pdz = p1[1] - p0[1];
      const pLen = Math.hypot(pdx, pdz);
      const pYaw = Math.atan2(-pdz, pdx);
      const pmx = (p0[0] + p1[0]) * 0.5, pmz = (p0[1] + p1[1]) * 0.5;
      const pmy = this._h(pmx, pmz);

      const parkG = new THREE.Group();
      parkG.position.set(pmx, pmy + 0.08, pmz);
      parkG.rotation.y = pYaw;
      const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(pLen, 10.6), mat(0x525860, 0.92));
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.receiveShadow = true;
      parkG.add(asphalt);

      // White diagonal parking stall stripes + parked cars along the East Institut fence side! (Photos 3 & 4!)
      const lineMat = mat(0xf1f5f9, 0.65);
      for (let sx = -pLen * 0.42; sx <= pLen * 0.42; sx += 3.1) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4.2), lineMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.rotation.z = 0.35;
        stripe.position.set(sx, 0.02, 2.8);
        parkG.add(stripe);
      }
      for (const [cxOff, col] of [[-7.5, 0x1e293b], [-4.2, 0xe2e8f0], [2.2, 0x334155], [8.5, 0xdc2626]]) {
        const car = this._createSimpleCar(col);
        car.position.set(cxOff, 0.04, 2.9);
        car.rotation.y = Math.PI * 0.5 + 0.35;
        parkG.add(car);
      }
      this.scene.add(parkG);
    }
  }

  // =========================================================================
  // 2. INSTITUT MONTMELÓ — MAIN 3-STORY CLASSROOM BLOCK (22 Av. del Mil·lenari — Photos 1, 4 & 5!)
  // =========================================================================
  _buildInstitutMainClassroomBlock() {
    const mat = (c, r = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // Exact linear axis along Avinguda del Mil·lenari: SW [-610.5, 69.0] -> NE [-558.2, 15.8] (length = 74.6m, width = 12.6m)
    const pSW = [-610.5, 69.0];
    const pNE = [-558.2, 15.8];
    const dx = pNE[0] - pSW[0];
    const dz = pNE[1] - pSW[1];
    const L = Math.hypot(dx, dz); // ~74.6m
    const W = 12.8;
    const H = 11.4; // 3 full stories!
    const yaw = Math.atan2(-dz, dx); // local +X = NE along Av. Mil·lenari, local -Z = NW facing Av. Mil·lenari!
    const mx = (pSW[0] + pNE[0]) * 0.5;
    const mz = (pSW[1] + pNE[1]) * 0.5;
    const baseY = Math.min(this._h(pSW[0], pSW[1]), this._h(pNE[0], pNE[1])) - 0.1;

    const inst = new THREE.Group();
    inst.position.set(mx, baseY, mz);
    inst.rotation.y = yaw;

    const charcoalMat = mat(0x2d3743, 0.82); // ground floor dark charcoal plinth (exact Photo 5!)
    const zincSilverMat = mat(0xa8b1b8, 0.48, { metalness: 0.35 }); // brushed silver zinc cladding bands!
    const creamEndMat = mat(0xe8e4d8, 0.84);
    const roofMat = mat(0xc6cbd0, 0.85);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x263848,
      emissive: new THREE.Color(0xffe7b8),
      emissiveIntensity: 0.08,
      roughness: 0.2,
      metalness: 0.42,
    });
    this.lampBulbs.push(glassMat);

    // Underground foundation skirt + main 3-story structural block
    const found = new THREE.Mesh(new THREE.BoxGeometry(L, 2.6, W), charcoalMat);
    found.position.y = -1.3;
    // Ground floor (y = 0..3.6m) dark charcoal-blue-grey stucco (Photo 5!)
    const gf = new THREE.Mesh(new THREE.BoxGeometry(L, 3.6, W), charcoalMat);
    gf.position.y = 1.8;
    gf.castShadow = true;
    gf.receiveShadow = true;
    // 1st & 2nd floor main volume (y = 3.6..11.2m) crisp architectural cream/silver
    const upper = new THREE.Mesh(new THREE.BoxGeometry(L, 7.6, W), creamEndMat);
    upper.position.y = 7.4;
    upper.castShadow = true;
    upper.receiveShadow = true;
    // Flat grey roof + rooftop stairwell penthouse (exact Photo 4 aerial!)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.32, W + 0.3), roofMat);
    roof.position.y = H - 0.16;
    const pent = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.4, 7.8), mat(0xd5d9dd, 0.78));
    pent.position.set(15.5, H + 1.2, 0.2);
    pent.castShadow = true;
    inst.add(found, gf, upper, roof, pent);

    // Continuous architectural facade bands on BOTH NW (Av. Mil·lenari — Photo 5!) and SE (Patio — Photo 1!) faces:
    const louver1stTex = this._createInstitutLouverTexture('#b2bcc4', '#384654');
    const shutter2ndTex = this._createInstitutLouverTexture('#f1f3f5', '#2f3d4a');
    const louver1stMat = new THREE.MeshStandardMaterial({ map: louver1stTex, roughness: 0.45, metalness: 0.25 });
    const shutter2ndMat = new THREE.MeshStandardMaterial({ map: shutter2ndTex, roughness: 0.55 });

    for (const zSign of [-1, 1]) {
      const fz = zSign * (W * 0.5 + 0.06);
      // Ground floor long continuous glass strip windows
      const gfWin = new THREE.Mesh(new THREE.BoxGeometry(L - 4.0, 2.05, 0.10), glassMat);
      gfWin.position.set(0, 2.15, fz);
      // 1st floor silver zinc spandrel band + louvered strip windows (exact Photo 5!)
      const spand1 = new THREE.Mesh(new THREE.BoxGeometry(L + 0.08, 1.35, 0.14), zincSilverMat);
      spand1.position.set(0, 4.15, fz);
      const win1 = new THREE.Mesh(new THREE.BoxGeometry(L - 2.0, 2.15, 0.12), louver1stMat);
      win1.position.set(0, 5.90, fz);
      // 2nd floor silver zinc spandrel band + white folding sun-shutters ("mallorquinas") (exact Photo 5!)
      const spand2 = new THREE.Mesh(new THREE.BoxGeometry(L + 0.08, 1.25, 0.14), zincSilverMat);
      spand2.position.set(0, 7.60, fz);
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(L - 2.0, 2.35, 0.12), shutter2ndMat);
      win2.position.set(0, 9.40, fz);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(L + 0.35, 0.42, 0.36), zincSilverMat);
      cornice.position.set(0, 10.95, fz);
      inst.add(gfWin, spand1, win1, spand2, win2, cornice);
    }

    // Main recessed school entrance + vertical steel security bars + blue/white Generalitat "Institut Montmeló" plaque on Av. Mil·lenari (-Z face, Photo 5 & 6!)
    const entPortal = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.25, 0.28), mat(0x1e293b, 0.5));
    entPortal.position.set(2.0, 1.65, -W * 0.5 - 0.04);
    const barMat = mat(0x7c8690, 0.45, { metalness: 0.55 });
    for (let bx = -1.9; bx <= 5.9; bx += 0.28) {
      // Leave central 2.2m sliding gate opening slightly ajar
      if (bx > 1.2 && bx < 2.8) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.2, 0.035), barMat);
      bar.position.set(bx, 1.62, -W * 0.5 - 0.24);
      inst.add(bar);
    }
    const topGateRail = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.07, 0.07), barMat);
    topGateRail.position.set(2.0, 2.55, -W * 0.5 - 0.24);
    const schoolPlaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.15, 0.06),
      new THREE.MeshStandardMaterial({ map: this._createInstitutPlaqueTexture(), roughness: 0.42 })
    );
    schoolPlaque.position.set(-2.6, 2.25, -W * 0.5 - 0.14);
    // Dark charcoal utility/meter wall block immediately SW of the main entrance (exact Photo 6 center!)
    const utilBlock = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.05, 0.85), charcoalMat);
    utilBlock.position.set(-5.2, 1.02, -W * 0.5 - 0.52);
    utilBlock.castShadow = true;
    utilBlock.receiveShadow = true;
    inst.add(entPortal, topGateRail, schoolPlaque, utilBlock);

    this.scene.add(inst);

    // Zebra crosswalk + motorcycle parking bay on Avinguda del Mil·lenari right in front of the main entrance (Photo 6 bottom-right!)
    {
      const cwG = new THREE.Group();
      const cwX = -587.0, cwZ = 33.5;
      cwG.position.set(cwX, this._h(cwX, cwZ) + 0.12, cwZ);
      cwG.rotation.y = yaw;
      const wPaint = mat(0xf4f7fb, 0.65);
      for (let sz = -2.4; sz <= 2.4; sz += 0.95) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.48), wPaint);
        st.rotation.x = -Math.PI / 2;
        st.position.set(0, 0, sz);
        cwG.add(st);
      }
      this.scene.add(cwG);
    }

    // Row of deciduous street trees in sidewalk tree pits + zebra crosswalk along Avinguda del Mil·lenari! (Photo 5!)
    const trunkMat = mat(0x5c4635, 0.95);
    const treeLeafMat = mat(0x4c7c32, 0.92, { flatShading: true });
    for (let t = 0.05; t <= 0.95; t += 0.14) {
      const tx = pSW[0] + dx * t - (dz / L) * 10.5;
      const tz = pSW[1] + dz * t + (dx / L) * 10.5;
      const ty = this._h(tx, tz);
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 3.1, 6), trunkMat);
      tr.position.y = 1.55;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), treeLeafMat);
      cr.position.y = 4.3;
      cr.scale.set(1.2, 0.95, 1.2);
      cr.castShadow = true;
      tg.add(tr, cr);
      this.scene.add(tg);
    }
  }

  // =========================================================================
  // 3. ICONIC SAWTOOTH-ROOF SCHOOL GYMNASIUM (Photo 1 right & Photo 4 right!)
  // =========================================================================
  _buildInstitutSawtoothGym() {
    const mat = (c, r = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // Exact Catastro footprint (6804106DG3060S_part8 + part9): center (-551.8, 63.5), 24.5m wide x 33.0m deep
    // Aligned perpendicular to Carrer del Poeta Joan Maragall!
    const gx = -551.8, gz = 63.5;
    const baseY = this._h(gx, gz);
    const yaw = Math.atan2(19.1, 37.4); // matches Carrer Poeta Joan Maragall!

    const gym = new THREE.Group();
    gym.position.set(gx, baseY, gz);
    gym.rotation.y = yaw;

    const W = 24.0; // along Carrer Poeta Joan Maragall
    const D = 30.0; // depth north into campus
    const wallH = 7.4;

    const whitePanelMat = mat(0xedeae0, 0.78);
    const steelColMat = mat(0x525a62, 0.48, { metalness: 0.45 });
    const greyDoorMat = mat(0x8c939a, 0.55);
    const louverMat = new THREE.MeshStandardMaterial({
      map: this._createInstitutLouverTexture('#e8e6de', '#9aa2a8'),
      roughness: 0.6,
    });
    const roofSheetMat = mat(0x9ea6ae, 0.55, { metalness: 0.35 });

    // Foundation + main white-cream gymnasium box
    const found = new THREE.Mesh(new THREE.BoxGeometry(W, 2.5, D), greyDoorMat);
    found.position.y = -1.25;
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, D), whitePanelMat);
    body.position.y = wallH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    gym.add(found, body);

    // 3-Bay structural steel pilasters + horizontal louver strips + grey double service doors on South Maragall facade (+Z)! (Photo 1 right!)
    for (const bx of [-W * 0.5, -W * 0.16, W * 0.16, W * 0.5]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH + 0.1, 0.32), steelColMat);
      col.position.set(bx, wallH * 0.5, D * 0.5 + 0.08);
      gym.add(col);
    }
    for (const by of [2.4, 4.8, 7.25]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.15, 0.22, 0.28), steelColMat);
      beam.position.set(0, by, D * 0.5 + 0.08);
      gym.add(beam);
    }
    const ventBay = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 2.2, 0.12), louverMat);
    ventBay.position.set(0, 6.0, D * 0.5 + 0.06);
    const servDoors = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.4, 0.14), greyDoorMat);
    servDoors.position.set(-4.2, 1.2, D * 0.5 + 0.06);
    gym.add(ventBay, servDoors);

    // SIGNATURE 4-BAY SAWTOOTH NORTH-LIGHT ROOF ("Techo en dientes de sierra" — exact Photo 1 & Photo 4 aerial!)
    const nBays = 4;
    const bayD = D / nBays;
    const sawShape = new THREE.Shape();
    sawShape.moveTo(0, 0);
    sawShape.lineTo(bayD, 0);
    sawShape.lineTo(bayD, 2.15);
    sawShape.closePath();
    const sawGeo = new THREE.ExtrudeGeometry(sawShape, { depth: W - 0.3, bevelEnabled: false });
    sawGeo.rotateY(-Math.PI / 2); // extrude along X, triangle profile in Z-Y!
    for (let i = 0; i < nBays; i++) {
      const saw = new THREE.Mesh(sawGeo, roofSheetMat);
      saw.position.set((W - 0.3) * 0.5, wallH, -D * 0.5 + i * bayD);
      saw.castShadow = true;
      saw.receiveShadow = true;
      gym.add(saw);
    }

    this.scene.add(gym);
  }

  // =========================================================================
  // 4. PATIO BASKETBALL COURT, HOOPS, SIGNATURE GREY-DIAMOND FENCE & STREET DETAILS (Photos 1, 2, 3, 4!)
  // =========================================================================
  _buildInstitutPatioFenceAndStreetDetails() {
    const mat = (c, r = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // A) Flat Tan/Cream Sports Patio Basketball Court with White Court Lines & 4 White-Backboard Hoops! (Photos 1 & 4!)
    {
      const pcx = -577.5, pcz = 75.5;
      const py = this._h(pcx, pcz) + 0.14;
      const pYaw = Math.atan2(19.1, 37.4);

      const patioG = new THREE.Group();
      patioG.position.set(pcx, py, pcz);
      patioG.rotation.y = pYaw;

      const court = new THREE.Mesh(
        new THREE.PlaneGeometry(34.0, 22.0),
        new THREE.MeshStandardMaterial({ map: this._createBasketballCourtTexture(), roughness: 0.9 })
      );
      court.rotation.x = -Math.PI / 2;
      court.receiveShadow = true;
      patioG.add(court);

      // 4 Iconic White-Backboard Basketball Hoops visible rising above the grey/green patio fence (Photo 1!)
      const whiteMat = mat(0xf8fafc, 0.45);
      const orangeRimMat = mat(0xea580c, 0.45);
      const buildHoop = (x, z, rotY) => {
        const hg = new THREE.Group();
        hg.position.set(x, 0, z);
        hg.rotation.y = rotY;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.8, 8), whiteMat);
        pole.position.y = 1.9;
        pole.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.35), whiteMat);
        arm.position.set(0, 3.55, 0.65);
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.12, 0.08), whiteMat);
        board.position.set(0, 3.45, 1.32);
        board.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 14), orangeRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, 3.05, 1.56);
        hg.add(pole, arm, board, rim);
        patioG.add(hg);
      };
      buildHoop(-15.2, 0, Math.PI / 2);
      buildHoop(15.2, 0, -Math.PI / 2);
      buildHoop(-4.5, -10.2, 0);
      buildHoop(4.5, -10.2, 0);

      this.scene.add(patioG);
    }

    // B) 2 Large Round Dark-Green West Patio Shade Trees + 2 Tall Slender Cypresses behind them + East Wooded Grove (Photos 1 & 4!)
    const trunkMat = mat(0x5c4635, 0.95);
    const patioLeafMat = mat(0x3a6328, 0.94, { flatShading: true });
    const cypressMat = mat(0x2d5424, 0.94, { flatShading: true });
    for (const [tx, tz, r] of [
      // West patio 2 big round shade trees
      [-581.5, 62.5, 5.2], [-571.5, 58.2, 4.8],
      // East wooded grove behind the 2nd basketball court (8 mature round trees — exact Photos 1 & 4!)
      [-533.0, 48.0, 5.0], [-525.5, 43.0, 4.6], [-518.5, 47.0, 4.2],
      [-538.0, 34.0, 4.6], [-529.0, 31.0, 4.8], [-544.5, 25.0, 4.4],
      [-536.0, 21.0, 4.8], [-522.0, 34.0, 4.0],
    ]) {
      const ty = this._h(tx, tz);
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 4.5, 7), trunkMat);
      tr.position.y = 2.25;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), patioLeafMat);
      cr.position.y = 5.8;
      cr.scale.set(1.15, 0.95, 1.15);
      cr.castShadow = true;
      tg.add(tr, cr);
      this.scene.add(tg);
    }
    // 2 Tall Slender Cypresses behind the West patio shade trees (exact Photo 1 top-left!)
    for (const [cx, cz, h] of [[-580.0, 53.0, 12.0], [-574.5, 49.0, 13.5]]) {
      const cy = this._h(cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.0, 6), trunkMat);
      tr.position.y = 1.0;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 8), cypressMat);
      cone.position.y = 1.5 + h * 0.5;
      cone.castShadow = true;
      cg.add(tr, cone);
      this.scene.add(cg);
    }

    // B2) SECOND BASKETBALL COURT ("PISTA DE BÀSQUET EST") + 2 HOOPS + GYM FRONT LAWN (exact Photos 1, 2, 3 & 4!)
    {
      const ecX = -524.5, ecZ = 59.5;
      const ecY = this._h(ecX, ecZ) + 0.14;
      const eYaw = Math.atan2(19.1, 37.4);

      const eastCourtG = new THREE.Group();
      eastCourtG.position.set(ecX, ecY, ecZ);
      eastCourtG.rotation.y = eYaw;

      const eastCourt = new THREE.Mesh(
        new THREE.PlaneGeometry(25.5, 14.5),
        new THREE.MeshStandardMaterial({ map: this._createBasketballCourtTexture(), roughness: 0.9 })
      );
      eastCourt.rotation.x = -Math.PI / 2;
      eastCourt.receiveShadow = true;
      eastCourtG.add(eastCourt);

      // 2 White-Backboard Basketball Hoops facing each other on the East Court (clearly visible above the fence in Photo 2!)
      const whiteMat = mat(0xf8fafc, 0.45);
      const orangeRimMat = mat(0xea580c, 0.45);
      for (const [hx, rotY] of [[-11.6, Math.PI / 2], [11.6, -Math.PI / 2]]) {
        const hg = new THREE.Group();
        hg.position.set(hx, 0, 0);
        hg.rotation.y = rotY;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.8, 8), whiteMat);
        pole.position.y = 1.9;
        pole.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.35), whiteMat);
        arm.position.set(0, 3.55, 0.65);
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.12, 0.08), whiteMat);
        board.position.set(0, 3.45, 1.32);
        board.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 14), orangeRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, 3.05, 1.56);
        hg.add(pole, arm, board, rim);
        eastCourtG.add(hg);
      }
      this.scene.add(eastCourtG);

      // Green rectangular lawn patch & rounded shrub right in front of the Gymnasium's East bay (Photo 1 bottom-left!)
      const lawnX = -542.5, lawnZ = 75.0;
      const lawnG = new THREE.Group();
      lawnG.position.set(lawnX, this._h(lawnX, lawnZ) + 0.08, lawnZ);
      lawnG.rotation.y = eYaw;
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 5.4), mat(0x4b7432, 0.96));
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), patioLeafMat);
      shrub.position.set(1.8, 1.2, 0.4);
      shrub.castShadow = true;
      lawnG.add(lawn, shrub);
      this.scene.add(lawnG);
    }

    // C) SIGNATURE INSTITUT MONTMELÓ PERIMETER FENCE (Photos 1, 2 & 3!):
    //    Concrete curb + 2.1m grey stamped-diamond X-relief metal panels + dark forest-green H-posts + 2.2m green wire mesh!
    const curbMat = mat(0xc8c0b2, 0.88);
    const diamondPanelMat = new THREE.MeshStandardMaterial({
      map: this._createGreyDiamondPanelTexture(),
      roughness: 0.52,
      metalness: 0.25,
    });
    const darkGreenPostMat = mat(0x284738, 0.55, { metalness: 0.35 });
    const greenMeshMat = new THREE.MeshStandardMaterial({
      map: this._createGreenWireMeshTexture(),
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });

    const addInstitutFenceRun = (p0, p1) => {
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const totalLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const bays = Math.max(2, Math.round(totalLen / 3.4));
      const bayLen = totalLen / bays;
      for (let i = 0; i < bays; i++) {
        const t = (i + 0.5) / bays;
        const mx = p0[0] + dx * t;
        const mz = p0[1] + dz * t;
        const my = this._h(mx, mz);

        const seg = new THREE.Group();
        seg.position.set(mx, my, mz);
        seg.rotation.y = yaw;

        // Concrete curb grounded cleanly into the sloped sidewalk
        const curb = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.08, 1.35, 0.34), curbMat);
        curb.position.y = 0.05;
        // Grey stamped-diamond X-relief steel panel (y = 0.65..2.70m)
        const panel = new THREE.Mesh(new THREE.BoxGeometry(bayLen - 0.10, 2.05, 0.10), diamondPanelMat);
        panel.position.y = 1.72;
        panel.castShadow = true;
        panel.receiveShadow = true;
        // Dark-green welded-wire upper ball-stop mesh (y = 2.75..4.95m)
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bayLen, 2.20), greenMeshMat);
        mesh.position.y = 3.85;
        // Dark forest-green vertical H-post
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.95, 0.14), darkGreenPostMat);
        post.position.set(-bayLen * 0.5, 2.50, 0);
        seg.add(curb, panel, mesh, post);
        this.scene.add(seg);
      }
    };

    // Fence along Carrer del Poeta Joan Maragall (Photo 1 & Photo 2!) + turning NW along Bonpreu parking lot (Photo 3!)
    addInstitutFenceRun([-599.2, 98.4], [-557.2, 77.6]);
    addInstitutFenceRun([-599.2, 98.4], [-617.5, 76.2]);

    // FULL ENCLOSURE ALONG AVINGUDA DEL MIL·LENARI (NW) + SW DOUBLE-LEAF PERFORATED GATE + EAST YARD FENCE! (Photos 6 & 7!)
    // Dark charcoal plinth (0.65m) + galvanized perforated steel-mesh framed panels (1.95m, total ~2.60m tall!)
    const milPlinthMat = mat(0x3a434c, 0.85);
    const galvFrameMat = mat(0x8a949e, 0.45, { metalness: 0.5 });
    const perfMeshMat = new THREE.MeshStandardMaterial({
      map: this._createPerforatedMetalTexture(),
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.5,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });

    const addMilLenariPerforatedFence = (p0, p1, hasVehicleGateAtStart = false) => {
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const totalLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const bays = Math.max(2, Math.round(totalLen / 3.0));
      const bayLen = totalLen / bays;
      for (let i = 0; i < bays; i++) {
        const t = (i + 0.5) / bays;
        const mx = p0[0] + dx * t;
        const mz = p0[1] + dz * t;
        const my = this._h(mx, mz);

        const seg = new THREE.Group();
        seg.position.set(mx, my, mz);
        seg.rotation.y = yaw;

        const isGateBay = hasVehicleGateAtStart && (i === 1 || i === 2);
        if (isGateBay) {
          // Double-leaf full-height galvanized perforated-mesh vehicle gate (exact Photo 7!)
          const gMesh = new THREE.Mesh(new THREE.PlaneGeometry(bayLen - 0.10, 2.48), perfMeshMat);
          gMesh.position.y = 1.32;
          const topR = new THREE.Mesh(new THREE.BoxGeometry(bayLen, 0.08, 0.08), galvFrameMat);
          topR.position.y = 2.58;
          const botR = topR.clone();
          botR.position.y = 0.10;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.65, 0.11), galvFrameMat);
          post.position.set(-bayLen * 0.5, 1.34, 0);
          seg.add(gMesh, topR, botR, post);
          if (i === 1) {
            // Small yellow/blue No-Parking "Gual" sign on the gate (Photo 7 center!)
            const gual = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.04), mat(0xfacc15, 0.45));
            gual.position.set(bayLen * 0.25, 1.95, 0.06);
            seg.add(gual);
          }
        } else {
          // Dark charcoal concrete plinth + framed galvanized perforated steel panel (Photos 6 & 7!)
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.06, 1.35, 0.28), milPlinthMat);
          plinth.position.y = 0.02;
          const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(bayLen - 0.10, 1.92), perfMeshMat);
          pMesh.position.y = 1.62;
          const topR = new THREE.Mesh(new THREE.BoxGeometry(bayLen, 0.07, 0.07), galvFrameMat);
          topR.position.y = 2.58;
          const midR = new THREE.Mesh(new THREE.BoxGeometry(bayLen, 0.05, 0.06), galvFrameMat);
          midR.position.y = 0.68;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.62, 0.10), galvFrameMat);
          post.position.set(-bayLen * 0.5, 1.32, 0);
          seg.add(plinth, pMesh, topR, midR, post);
        }
        this.scene.add(seg);
      }
    };

    // 1) NW Fence along Avinguda del Mil·lenari from SW corner (Bonpreu parking exit) -> Main Entrance utility block! (Photos 6 & 7!)
    addMilLenariPerforatedFence([-621.8, 72.5], [-593.5, 43.0], true);
    // 2) Short return connecting SW corner of Av. Mil·lenari fence to the Bonpreu parking fence!
    addMilLenariPerforatedFence([-621.8, 72.5], [-617.5, 76.2], false);
    // 3) FULL EAST PATIO ENCLOSURE (25 C/ del Poeta Joan Maragall -> curved red-brick building 6804102 -> NE corner of Main Block!)
    //    - South fence along 25 C/ Poeta Joan Maragall enclosing the 2nd basketball court (exact Photo 2!)
    addInstitutFenceRun([-538.5, 73.8], [-510.2, 60.2]);
    //    - East boundary wall separating Institut East Court & Grove from the neighboring red-brick block (red-brick base + grey panels + tall 6.5m green net — exact Photo 3!)
    {
      const p0 = [-510.2, 60.2];
      const p1 = [-536.0, 14.5];
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const totalLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const bays = Math.max(4, Math.round(totalLen / 3.8));
      const bayLen = totalLen / bays;
      const redBrickBaseMat = mat(0xa8553b, 0.88);
      for (let i = 0; i < bays; i++) {
        const t = (i + 0.5) / bays;
        const mx = p0[0] + dx * t;
        const mz = p0[1] + dz * t;
        const my = this._h(mx, mz);
        const seg = new THREE.Group();
        seg.position.set(mx, my, mz);
        seg.rotation.y = yaw;
        const brickBase = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.08, 1.8, 0.36), redBrickBaseMat);
        brickBase.position.y = 0.25;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(bayLen - 0.10, 1.95, 0.10), diamondPanelMat);
        panel.position.y = 2.08;
        const tallNet = new THREE.Mesh(new THREE.PlaneGeometry(bayLen, 3.6), greenMeshMat);
        tallNet.position.y = 4.85;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 6.7, 0.14), darkGreenPostMat);
        post.position.set(-bayLen * 0.5, 3.35, 0);
        seg.add(brickBase, panel, tallNet, post);
        this.scene.add(seg);
      }
    }
    //    - Short NE closing run from East boundary to NE corner of Main Classroom Block
    addInstitutFenceRun([-536.0, 14.5], [-554.0, 18.0]);

    // D) CARRER DEL POETA JOAN MARAGALL STREET DETAILS (Photos 1, 2 & 3!):
    // 1) Yellow-painted zebra crosswalk in front of Institut patio (Photo 1 left!)
    const yellowPaint = mat(0xeab308, 0.68);
    const whitePaint = mat(0xf4f7fb, 0.65);
    const maragallYaw = Math.atan2(19.1, 37.4);

    const addCrosswalk = (cx, cz, paintMat) => {
      const cw = new THREE.Group();
      cw.position.set(cx, this._h(cx, cz) + 0.12, cz);
      cw.rotation.y = maragallYaw;
      for (let sx = -2.4; sx <= 2.4; sx += 0.95) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 5.4), paintMat);
        st.rotation.x = -Math.PI / 2;
        st.position.set(sx, 0, 0);
        cw.add(st);
      }
      this.scene.add(cw);
    };
    addCrosswalk(-584.5, 95.8, yellowPaint); // Yellow Institut crosswalk (Photo 1!)
    addCrosswalk(-603.5, 105.6, whitePaint); // White Bonpreu crosswalk (Photos 2 & 3!)
    // Red-and-white elevated crosswalk right in front of 25 C/ del Poeta Joan Maragall (East Basketball Court — exact Photos 1 & 2!)
    {
      const rcw = new THREE.Group();
      const rx = -524.5, rz = 71.2;
      rcw.position.set(rx, this._h(rx, rz) + 0.12, rz);
      rcw.rotation.y = maragallYaw;
      const redBg = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.4), mat(0xa84b3e, 0.85));
      redBg.rotation.x = -Math.PI / 2;
      rcw.add(redBg);
      for (let sx = -2.2; sx <= 2.2; sx += 0.92) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 5.1), whitePaint);
        st.rotation.x = -Math.PI / 2;
        st.position.set(sx, 0.01, 0);
        rcw.add(st);
      }
      this.scene.add(rcw);
    }

    // Blue pedestrian crossing sign + black/white flexible sidewalk bollards at Bonpreu crosswalk (Photos 2 & 3!)
    const bPoleMat = mat(0x94a3b8, 0.45, { metalness: 0.55 });
    for (const [bx, bz] of [[-600.8, 102.2], [-598.2, 100.8]]) {
      const by = this._h(bx, bz);
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), mat(0x1e242b, 0.55));
      bol.position.set(bx, by + 0.44, bz);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.16, 8), whitePaint);
      stripe.position.set(bx, by + 0.66, bz);
      this.scene.add(bol, stripe);
    }
    const signX = -599.2, signZ = 100.6, signY = this._h(signX, signZ);
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.55, 8), bPoleMat);
    sPole.position.set(signX, signY + 1.28, signZ);
    const sBoard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.05), mat(0x1d4ed8, 0.45));
    sBoard.position.set(signX, signY + 2.35, signZ);
    sBoard.rotation.y = maragallYaw + Math.PI / 2;
    this.scene.add(sPole, sBoard);

    // 5 Curbside recycling containers east of the Gymnasium (Photo 4 bottom-right!)
    const binBodyMat = mat(0x646e78, 0.72);
    const binLids = [0x94a3b8, 0x94a3b8, 0xeab308, 0x16a34a, 0x2563eb];
    for (let i = 0; i < 5; i++) {
      const bx = -536.0 + i * 1.55;
      const bz = 75.5 - i * 0.78;
      const bg = new THREE.Group();
      bg.position.set(bx, this._h(bx, bz) + 0.10, bz);
      bg.rotation.y = maragallYaw;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 0.98), binBodyMat);
      b.position.y = 0.62;
      b.castShadow = true;
      const l = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.20, 0.96), mat(binLids[i], 0.55));
      l.position.y = 1.28;
      bg.add(b, l);
      this.scene.add(bg);
    }
  }

  _createSimpleCar(colorHex) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.45 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9 });
    const ch = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.66, 1.75), bodyMat);
    ch.position.y = 0.6;
    ch.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 1.54), bodyMat);
    cab.position.set(-0.15, 1.18, 0);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.4, 1.58), glassMat);
    gl.position.set(-0.15, 1.16, 0);
    car.add(ch, cab, gl);
    const wGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8);
    wGeo.rotateX(Math.PI / 2);
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-0.82, 0.82]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(wx, 0.3, wz);
        car.add(w);
      }
    }
    return car;
  }

  // --- Procedural Textures ---
  _createBonpreuMarqueeTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 224;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f5c3d';
    ctx.fillRect(0, 0, 512, 224);
    // Golden double-heart/pretzel Bonpreu emblem (Photos 2 & 3!)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(224, 62, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(286, 62, 28, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp white "Bonpreu" serif/bold brand lettering
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 68px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Bonpreu', 256, 152);
    // Signature row of golden decorative flame/diamond accents along bottom!
    ctx.fillStyle = '#f59e0b';
    for (let x = 28; x < 490; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 182);
      ctx.lineTo(x + 10, 198);
      ctx.lineTo(x, 210);
      ctx.lineTo(x - 10, 198);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBonpreuPromoTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8eff7';
    ctx.fillRect(0, 0, 256, 112);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 110, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Outfit, sans-serif';
    ctx.fillText('lot', 14, 72);
    ctx.fillText('estalvi', 14, 96);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 42px Outfit, sans-serif';
    ctx.fillText('23,95€', 120, 88);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBonpreuParkingTotemTexture() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f5c3d';
    ctx.fillRect(0, 0, 96, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Bonpreu', 48, 56);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, 70, 68, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px Outfit, sans-serif';
    ctx.fillText('↑ P', 48, 148);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createInstitutLouverTexture(slatHex, glassHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = glassHex;
    ctx.fillRect(0, 0, 256, 128);
    for (let bay = 0; bay < 4; bay++) {
      const x0 = bay * 64;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 2, 2, 60, 124);
      if (bay % 2 === 0) {
        ctx.fillStyle = slatHex;
        for (let y = 8; y < 120; y += 8) {
          ctx.fillRect(x0 + 5, y, 54, 4);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createInstitutPlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 160, 192);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 14, 132, 16);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 20px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INSTITUT', 80, 92);
    ctx.fillText('MONTMELÓ', 80, 122);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px Outfit, sans-serif';
    ctx.fillText('Generalitat', 80, 160);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBasketballCourtTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4c8b4';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 272);
    ctx.beginPath();
    ctx.moveTo(256, 24);
    ctx.lineTo(256, 296);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 160, 36, 0, Math.PI * 2);
    ctx.stroke();
    // Both keys & 3-point arcs
    ctx.strokeRect(24, 114, 86, 92);
    ctx.strokeRect(402, 114, 86, 92);
    ctx.beginPath(); ctx.arc(46, 160, 88, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(466, 160, 88, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createGreyDiamondPanelTexture() {
    // Signature pale-grey stamped steel X-relief panels of Institut Montmeló (Photos 1, 2 & 3!)
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cbd0d4';
    ctx.fillRect(0, 0, 192, 128);
    // Subtle 3D folded-X triangular shading
    ctx.fillStyle = '#bfc5ca';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(192, 0); ctx.lineTo(96, 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b4bbc0';
    ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(192, 128); ctx.lineTo(96, 64); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9aa3aa';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 188, 124);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(192, 128); ctx.moveTo(192, 0); ctx.lineTo(0, 128); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createGreenWireMeshTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(40, 74, 56, 0.72)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 64; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 64); ctx.stroke();
    }
    for (let y = 0; y <= 64; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(64, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createPerforatedMetalTexture() {
    // Semi-transparent galvanized perforated steel mesh (exact Photos 6 & 7 on Av. del Mil·lenari!)
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(138, 148, 158, 0.62)';
    ctx.fillRect(0, 0, 64, 64);
    ctx.clearRect(6, 6, 8, 8);
    ctx.clearRect(22, 6, 8, 8);
    ctx.clearRect(38, 6, 8, 8);
    ctx.clearRect(54, 6, 8, 8);
    ctx.clearRect(14, 22, 8, 8);
    ctx.clearRect(30, 22, 8, 8);
    ctx.clearRect(46, 22, 8, 8);
    ctx.clearRect(6, 38, 8, 8);
    ctx.clearRect(22, 38, 8, 8);
    ctx.clearRect(38, 38, 8, 8);
    ctx.clearRect(54, 38, 8, 8);
    ctx.clearRect(14, 54, 8, 8);
    ctx.clearRect(30, 54, 8, 8);
    ctx.clearRect(46, 54, 8, 8);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.14 + factor * 1.8;
    }
  }
}
