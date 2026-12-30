import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of Passatge de Monturiol (connecting Carrer de Montserrat
 * down to Carrer Sant Crist de la Grua), featuring:
 * - Hero bespoke 3D model of the user's home building: "El Bloque Verde" (9 Passatge Monturiol,
 *   Catastro 6802802DG3060S) — deep olive/moss-green ground floor + olive-green & salmon-brick
 *   upper floors, recessed entrance portal with black iron frame & white ornate vertical/geometric
 *   bars, terracotta/white "9" plaque, bronze metallic roller garage shutters, electrical boxes,
 *   conduit pipe, pale-blue shop sign, and hanging balcony greenery (with vestibule ready for
 *   future interior entry!).
 * - Iconic salmon-pink 2-story house (#7) with clay-tile roof & low pink/wire street fence.
 * - SW corner garden (59 Carrer Sant Crist): giant umbrella Mediterranean stone pine, palm tree,
 *   salmon garden wall with pillars, black iron gate, cypress hedge & basketball hoop.
 * - East side fenced white yard, concrete/mesh wall, rustic stone & red-brick garage + blue P sign.
 * - South entrance at Carrer Sant Crist: red No-Entry sign, street plaques, zebra crosswalk,
 *   yield triangle, motorcycle bay, yellow curb line, and parallel parking markings.
 */
export class MonturiolStreetBuilder {
  constructor(scene, terrainSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;

    // Exact linear axis along Passatge de Monturiol: North (-605.44, 192.89) -> South (-558.82, 274.75)
    this.ox = -605.44;
    this.oz = 192.89;
    const dx = -558.82 - this.ox;
    const dz = 274.75 - this.oz;
    this.length = Math.hypot(dx, dz); // 94.2m
    this.ux = dx / this.length;       // ~ +0.495 (SSE along street)
    this.uz = dz / this.length;       // ~ +0.869
    // East (Left walking South) = (+uz, -ux) = (+0.869, -0.495)
    // West (Right walking South, where Bloque Verde #9 sits!) = (-uz, +ux) = (-0.869, +0.495)
    this.ex = this.uz;
    this.ez = -this.ux;

    // Rotation around Y so local +X aligns with +S (SSE) and local +Z aligns with -E (West / Right)!
    // Check: rotateY(theta) maps local +X -> (cos, 0, -sin) = (ux, 0, uz) => theta = atan2(-uz, ux)
    // And local +Z -> (sin, 0, cos) = (-uz, 0, ux) = (-ex, 0, -ez) = WEST!
    // And local -Z -> (+ex, 0, +ez) = EAST!
    this.streetAngle = Math.atan2(-this.uz, this.ux);

    this.lampBulbs = [];
  }

  toWorld(s, e) {
    return [
      this.ox + this.ux * s + this.ex * e,
      this.oz + this.uz * s + this.ez * e,
    ];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  _place(obj, s, e, yOffset = 0, extraYaw = 0) {
    const [wx, wz] = this.toWorld(s, e);
    obj.position.set(wx, this._h(wx, wz) + yOffset, wz);
    obj.rotation.y = this.streetAngle + extraYaw;
    this.scene.add(obj);
  }

  build() {
    this._buildBloqueVerdeNumero9();
    this._buildNorthEntranceFacadeDetails();
    this._buildSalmonHouseAndSWPineGarden();
    this._buildEastSideYardsAndGarage();
    this._buildSouthCornerSantCristDetails();
    this._buildRoadMarkingsSignsAndLamps();
  }

  // =========================================================================
  // 1. HERO BESPOKE MODEL OF "EL BLOQUE VERDE" — 9 PASSATGE MONTURIOL (6802802DG3060S)
  //    Exact Photo 2 & Photo 4 recreation, with recessed portal vestibule ready for interiors!
  // =========================================================================
  _buildBloqueVerdeNumero9() {
    // Exact Catastro footprint: s = 25.7..46.3 (20.6m long), front wall at e = -3.05, depth ~20.5m West (+Z local)
    const sMid = 36.0;
    const eFront = -3.05;
    const L = 20.6;
    const D = 20.2;
    const H = 9.95; // 3 full stories

    const [cx, cz] = this.toWorld(sMid, eFront);
    const baseY = this._h(cx, cz);

    const bldg = new THREE.Group();
    bldg.position.set(cx, baseY, cz);
    bldg.rotation.y = this.streetAngle;
    // Note: in local coords:
    // +X = South (s increases from -10.3 to +10.3)
    // -Z = East (outward onto Passatge de Monturiol sidewalk!)
    // +Z = West (into the building depth 0..+D)

    const oliveGreenMat = new THREE.MeshStandardMaterial({
      color: 0x5d7057, // authentic olive/moss green stucco (reads clearly even in East-facade shade!)
      roughness: 0.86,
    });
    const oliveDarkMat = new THREE.MeshStandardMaterial({
      color: 0x495a44,
      roughness: 0.88,
    });
    const brickTex = this._createExposedBrickTexture();
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.84,
    });
    const shutterBronzeMat = new THREE.MeshStandardMaterial({
      map: this._createRollerShutterTexture('#7d7263'),
      roughness: 0.55,
      metalness: 0.3,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.55 });
    const blackIronMat = new THREE.MeshStandardMaterial({ color: 0x1e242a, roughness: 0.45, metalness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2a3b4c,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.08,
      roughness: 0.2,
      metalness: 0.35,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8e5641, roughness: 0.88 });

    // Underground foundation plinth so building sits 100% solid on the gentle street slope
    const found = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 2.5, D), oliveDarkMat);
    found.position.set(0, -1.25, D * 0.5);
    bldg.add(found);

    // Main 3-story olive-green stucco core mass (recessed slightly at z = +0.25 so upper brick bays & bands protrude cleanly!)
    const core = new THREE.Mesh(new THREE.BoxGeometry(L, H, D - 0.2), oliveGreenMat);
    core.position.set(0, H * 0.5, D * 0.5 + 0.1);
    core.castShadow = true;
    core.receiveShadow = true;
    bldg.add(core);

    // --- GROUND FLOOR (y = 0 .. 3.45m): Deep Olive-Green Stucco + Portal Nº 9 + Metallic Garage Shutters! ---
    // Projecting olive-green 1st-floor overhang slab cornice (exact Photo 2 shadow line!)
    const gCornice = new THREE.Mesh(new THREE.BoxGeometry(L + 0.12, 0.36, 0.52), oliveGreenMat);
    gCornice.position.set(0, 3.5, -0.18);
    gCornice.castShadow = true;
    bldg.add(gCornice);

    // Upper floor horizontal olive-green cornice bands at y = 6.7m and y = 9.85m
    const f1Band = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 0.55, 0.42), oliveGreenMat);
    f1Band.position.set(0, 6.75, -0.15);
    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(L + 0.14, 0.42, 0.48), oliveDarkMat);
    roofBand.position.set(0, 9.85, -0.16);
    bldg.add(f1Band, roofBand);

    // --- PORTAL ENTRANCE OF Nº 9 (x = -2.2, exact Photo 2 center-right!) ---
    // Open 3-piece portal surround (left jamb + right jamb + lintel) so the ornate gate is 100% unobstructed!
    const portalX = -2.2;
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.34), oliveDarkMat);
    jambL.position.set(portalX - 0.98, 1.28, -0.05);
    const jambR = jambL.clone();
    jambR.position.x = portalX + 0.98;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.2, 0.34), oliveDarkMat);
    lintel.position.set(portalX, 2.48, -0.05);
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.14, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.82 })
    );
    threshold.position.set(portalX, 0.07, -0.1);
    const portalVestibule = new THREE.Mesh(
      new THREE.BoxGeometry(1.76, 2.34, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x262e36,
        emissive: new THREE.Color(0xffe9b5),
        emissiveIntensity: 0.22,
        roughness: 0.55,
      })
    );
    portalVestibule.position.set(portalX, 1.24, -0.06);
    bldg.add(jambL, jambR, lintel, threshold, portalVestibule);

    // Iconic Black Iron Portal Door with Ornate White Geometric/Vertical Security Bars (proud at z = -0.18!)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(portalX, 1.26, -0.18);
    const gateTex = this._createOrnatePortalGateTexture();
    const gateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 2.36, 0.06),
      new THREE.MeshStandardMaterial({ map: gateTex, roughness: 0.38, metalness: 0.42 })
    );
    gateGroup.add(gateMesh);
    bldg.add(gateGroup);

    // Crisp terracotta/white House Number Plaque "9" centered right above the portal gate! (exact Photo 2!)
    const plaque9 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ map: this._createNumber9PlaqueTexture(), roughness: 0.4 })
    );
    plaque9.position.set(portalX, 2.82, -0.2);
    bldg.add(plaque9);

    // Small white recessed utility meter door low on the wall to the North of Portal #9 (Photo 2 bottom right!)
    const whiteMeter = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.08), whiteMat);
    whiteMeter.position.set(portalX - 2.15, 0.55, -0.14);
    // Vertical grey conduit pipe + top white junction box (Photo 2!)
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 3.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x7c8692, roughness: 0.5 })
    );
    pipe.position.set(portalX - 3.1, 1.65, -0.18);
    const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.16), whiteMat);
    jBox.position.set(portalX - 3.1, 3.15, -0.2);
    bldg.add(whiteMeter, pipe, jBox);

    // 3 Small White Electrical Boxes mounted high on the green wall south of Portal #9 (exact Photo 2!)
    for (let i = 0; i < 3; i++) {
      const eb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.14), whiteMat);
      eb.position.set(portalX + 2.3 + i * 0.32, 3.05, -0.18);
      bldg.add(eb);
    }

    // Bronze/dark-grey horizontal-slatted metallic roller garage shutters flanking Portal #9!
    for (const [gx, gw] of [[-7.2, 3.3], [2.4, 3.2], [7.2, 2.8]]) {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(gw, 2.65, 0.14), shutterBronzeMat);
      shutter.position.set(gx, 1.35, -0.06);
      bldg.add(shutter);
    }

    // Pale blue-and-white horizontal shop/office sign further south on the green ground floor (Photo 2!)
    const shopSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.45 })
    );
    shopSign.position.set(7.2, 3.05, -0.16);
    bldg.add(shopSign);

    // --- 1ST & 2ND FLOORS: Signature Salmon-Orange Exposed Brick Bays + Olive-Green Framing + Windows! ---
    // Brick vertical piers between recessed white-shuttered windows on floors 1 & 2 (exact Photo 2!)
    const windowXs = [-7.6, -4.0, -0.4, 3.2, 6.8];
    const pierXs = [-9.6, -5.8, -2.2, 1.4, 5.0, 9.2];

    for (const floorBaseY of [3.7, 7.0]) {
      // Exposed salmon-brick vertical cladding piers protruding slightly forward
      for (const px of pierXs) {
        const pw = (px === -9.6 || px === 9.2) ? 1.4 : 1.55;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(pw, 2.82, 0.24), brickMat);
        pier.position.set(px, floorBaseY + 1.41, -0.12);
        pier.castShadow = true;
        bldg.add(pier);
      }

      // Crisp recessed white-framed windows with light roller shutters & hanging greenery on upper sills!
      for (let i = 0; i < windowXs.length; i++) {
        const wx = windowXs[i];
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.72, 0.14), whiteMat);
        wFrame.position.set(wx, floorBaseY + 1.52, -0.08);
        const wGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 0.16), glassMat);
        wGlass.position.set(wx, floorBaseY + 1.18, -0.09);
        const wShut = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.65, 0.17),
          new THREE.MeshStandardMaterial({ map: this._createRollerShutterTexture('#e8ecf0'), roughness: 0.55 })
        );
        wShut.position.set(wx, floorBaseY + 1.98, -0.09);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.26), oliveDarkMat);
        sill.position.set(wx, floorBaseY + 0.64, -0.14);
        bldg.add(wFrame, wGlass, wShut, sill);

        // Occasional lush green window-box plants visible in Photos 2 & 4!
        if ((i + floorBaseY) % 2 === 0) {
          const plant = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.32, 0),
            new THREE.MeshStandardMaterial({ color: 0x488234, roughness: 0.9, flatShading: true })
          );
          plant.position.set(wx + 0.35, floorBaseY + 0.82, -0.25);
          plant.scale.set(1.3, 0.85, 0.9);
          bldg.add(plant);
        }
      }
    }

    // Flat Mediterranean terrace roof with low parapet
    const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 0.05, 0.3, D), roofMat);
    roof.position.set(0, H + 0.15, D * 0.5);
    roof.receiveShadow = true;
    bldg.add(roof);

    this.scene.add(bldg);
  }

  // =========================================================================
  // 1B. NORTH ENTRANCE FACADE DETAILS (Photo 4 — 64 Passatge Monturiol!)
  //     West butter-yellow block dado + white barred windows;
  //     East peach-apricot mottled stone mosaic dado + ochre V-pattern white balcony!
  // =========================================================================
  _buildNorthEntranceFacadeDetails() {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.55 });
    const brownDadoMat = new THREE.MeshStandardMaterial({ color: 0x9b6b56, roughness: 0.82 });
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x488234, roughness: 0.9, flatShading: true });

    // A) West butter-yellow corner block (#6802801): brown tile dado + 4 crisp white metal barred windows (Photo 4 right!)
    const westTrim = new THREE.Group();
    const wDado = new THREE.Mesh(new THREE.BoxGeometry(16.6, 1.35, 0.12), brownDadoMat);
    wDado.position.set(0, 0.68, 0.06);
    westTrim.add(wDado);
    for (const gx of [-6.0, -2.0, 2.0, 6.0]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 0.12), whiteMat);
      frame.position.set(gx, 1.92, -0.02);
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(1.68, 1.18, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
      );
      back.position.set(gx, 1.92, 0.03);
      westTrim.add(frame, back);
      for (let bx = -0.7; bx <= 0.72; bx += 0.24) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.25, 0.04), whiteMat);
        bar.position.set(gx + bx, 1.92, -0.08);
        westTrim.add(bar);
      }
      const pot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), plantMat);
      pot.position.set(gx + 0.2, 1.48, -0.09);
      westTrim.add(pot);
    }
    this._place(westTrim, 14.5, -3.26, 0.14);

    // B) East peach-apricot house (#6802210_part1): mottled stone mosaic dado tile wall + brown garage shutter (Photo 4 left!)
    const mosaicMat = new THREE.MeshStandardMaterial({
      map: this._createStoneMosaicTexture(),
      roughness: 0.85,
    });
    const eastMosaic = new THREE.Group();
    const dado = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.65, 0.14), mosaicMat);
    dado.position.set(0, 0.82, 0);
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 2.55, 0.18),
      new THREE.MeshStandardMaterial({
        map: this._createRollerShutterTexture('#7e685c'),
        roughness: 0.55,
      })
    );
    shutter.position.set(-3.1, 1.28, 0.06);
    eastMosaic.add(dado, shutter);
    this._place(eastMosaic, 11.4, 4.32, 0.14);

    // C) East ochre 2-story house (#6802210_part3): white V-pattern balcony railing + terracotta curtain (Photo 4 left!)
    const eastBalcony = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 0.95), whiteMat);
    slab.position.set(0, 3.65, 0.45);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.06, 0.06), whiteMat);
    railTop.position.set(0, 4.65, 0.88);
    eastBalcony.add(slab, railTop);
    for (let rx = -2.6; rx <= 2.6; rx += 0.45) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.98, 0.04), whiteMat);
      post.position.set(rx, 4.16, 0.88);
      eastBalcony.add(post);
    }
    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.9, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x8f2d38, roughness: 0.9 })
    );
    curtain.position.set(-1.8, 4.85, 0.35);
    eastBalcony.add(curtain);
    this._place(eastBalcony, 21.0, 4.38, 0.14);
  }

  // =========================================================================
  // 2. SALMON-PINK HOUSE (#7) & SW CORNER GARDEN WITH GIANT UMBRELLA PINE (Photos 1 & 3!)
  // =========================================================================
  _buildSalmonHouseAndSWPineGarden() {
    // A) Low salmon-pink parapet wall with wire fence along #7 Passatge Monturiol (s = 52..64.5m, Photo 1 right!)
    const salmonMat = new THREE.MeshStandardMaterial({ color: 0xd9927c, roughness: 0.88 });
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.7,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const fence = new THREE.Group();
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 0.22), salmonMat);
    lowWall.position.y = 0.28;
    const wireTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.65, 0.05), wireMat);
    wireTop.position.y = 0.86;
    fence.add(lowWall, wireTop);
    this._place(fence, 58.2, -3.55, 0.14);

    // B) South-West Corner Garden (59 Carrer Sant Crist, s = 64.5..91.5m, exact Photo 3 left!)
    //    Salmon-terracotta garden wall + brick pillars + trimmed dark-green cypress hedge + black iron gate
    //    + GIANT ICONIC MEDITERRANEAN UMBRELLA PINE TREE + palm tree + basketball hoop!
    const garden = new THREE.Group();
    const gLen = 25.0;
    // Deep foundation skirt (-0.85m) so the salmon garden wall NEVER shows any gap on the street slope!
    const gWall = new THREE.Mesh(new THREE.BoxGeometry(gLen, 2.2, 0.28), salmonMat);
    gWall.position.set(0, 0.25, 0);
    gWall.castShadow = true;
    garden.add(gWall);

    // Trimmed lush dark-green cypress hedge rising cleanly above the salmon wall (Photo 3 left!)
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x355c2b, roughness: 0.92, flatShading: true });
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(gLen - 4.5, 1.55, 0.85), hedgeMat);
    hedge.position.set(-2.0, 1.45, 0.45);
    hedge.castShadow = true;
    garden.add(hedge);

    // Stone-capped salmon brick corner pillars + open black-iron barred entry gate on the South corner (Photo 3!)
    const capMat = new THREE.MeshStandardMaterial({ color: 0xc8c0b4, roughness: 0.84 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.6, roughness: 0.45 });
    for (const px of [-gLen * 0.5, gLen * 0.5 - 4.5, gLen * 0.5]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.7, 0.58), salmonMat);
      pil.position.set(px, 0.5, 0);
      pil.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), capMat);
      cap.position.set(px, 1.88, 0);
      garden.add(pil, cap);
    }
    // Open vertical-bar black iron driveway gate along the South edge facing Carrer Sant Crist (exact Photo 3!)
    const gateTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.4), ironMat);
    gateTop.position.set(gLen * 0.5, 1.48, 2.3);
    const gateBot = gateTop.clone();
    gateBot.position.y = 0.25;
    garden.add(gateTop, gateBot);
    for (let gz = 0.35; gz <= 4.3; gz += 0.24) {
      const gBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.25, 0.035), ironMat);
      gBar.position.set(gLen * 0.5, 0.86, gz);
      garden.add(gBar);
    }

    // THE GIANT ICONIC MEDITERRANEAN UMBRELLA STONE PINE (Pi Pinyoner gegant — star of Photo 3!)
    const pine = new THREE.Group();
    pine.position.set(7.5, 0, 4.2);
    const pTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.46, 6.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x6e4f3b, roughness: 0.95 })
    );
    pTrunk.position.y = 3.4;
    pTrunk.rotation.z = -0.14;
    pTrunk.castShadow = true;
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x456e32, roughness: 0.9, flatShading: true });
    const pDome1 = new THREE.Mesh(new THREE.IcosahedronGeometry(4.6, 1), pineLeafMat);
    pDome1.position.set(0.5, 7.9, 0);
    pDome1.scale.set(1.45, 0.62, 1.38);
    pDome1.castShadow = true;
    const pDome2 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), pineLeafMat);
    pDome2.position.set(-2.2, 7.2, 1.2);
    pDome2.scale.set(1.25, 0.55, 1.25);
    pDome2.castShadow = true;
    pine.add(pTrunk, pDome1, pDome2);
    garden.add(pine);

    // Palm tree tucked beside the white gabled house inside the garden (visible in Photo 3!)
    const palm = new THREE.Group();
    palm.position.set(-2.5, 0, 4.8);
    const palmT = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 5.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x7a6856, roughness: 0.95 })
    );
    palmT.position.y = 2.6;
    const palmCrown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.75, 1),
      new THREE.MeshStandardMaterial({ color: 0x4c7c38, roughness: 0.88, flatShading: true })
    );
    palmCrown.position.y = 5.4;
    palmCrown.scale.set(1.25, 0.65, 1.25);
    palm.add(palmT, palmCrown);
    garden.add(palm);

    // Green garden floor inside the corner plot
    const gFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(gLen, 16.0),
      new THREE.MeshStandardMaterial({ color: 0x5d8d43, roughness: 0.95 })
    );
    gFloor.rotation.x = -Math.PI / 2;
    gFloor.position.set(0, 0.08, 8.0);
    garden.add(gFloor);

    this._place(garden, 77.2, -3.75, 0.14);
  }

  // =========================================================================
  // 3. EAST SIDE WHITE FENCED YARD, BLOCK WALL & STONE/BRICK GARAGE (Photos 1 & 2 left!)
  // =========================================================================
  _buildEastSideYardsAndGarage() {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeaece8, roughness: 0.65 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.92 });
    const redBrickMat = new THREE.MeshStandardMaterial({ color: 0xb25f45, roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.92 });
    const shutterMat = new THREE.MeshStandardMaterial({
      map: this._createRollerShutterTexture('#9aa0a8'),
      roughness: 0.55,
      metalness: 0.35,
    });

    // A) White metal fenced front yard & concrete block wall (s = 26..52m, Photo 2 left!)
    const yard = new THREE.Group();
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(25.0, 0.95, 0.24), concreteMat);
    lowWall.position.y = 0.48;
    lowWall.castShadow = true;
    yard.add(lowWall);
    // White vertical iron fence bars on north half + mesh on south half
    for (let x = -12.0; x <= 2.0; x += 0.45) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), whiteMat);
      bar.position.set(x, 1.45, 0);
      yard.add(bar);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.06, 0.06), whiteMat);
    topRail.position.set(-5.0, 1.96, 0);
    yard.add(topRail);
    // Warm red-brick inner garden wall behind the white fenced yard (Photo 2 left!)
    const innerBrick = new THREE.Mesh(new THREE.BoxGeometry(24.0, 2.3, 0.25), redBrickMat);
    innerBrick.position.set(0, 1.15, -5.8);
    yard.add(innerBrick);
    this._place(yard, 38.5, 4.35, 0.14);

    // B) Rustic grey-stone & red-brick garage building (s = 53..68m, Photo 1 left!)
    const garage = new THREE.Group();
    const gBase = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.75, 6.2), stoneMat);
    gBase.position.set(0, 1.38, -3.1); // -Z local = EAST into the lot!
    gBase.castShadow = true;
    const gTopBrick = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.85, 6.3), redBrickMat);
    gTopBrick.position.set(0, 3.15, -3.1);
    const gShutter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 0.16), shutterMat);
    gShutter.position.set(-1.5, 1.2, 0.04);
    garage.add(gBase, gTopBrick, gShutter);
    this._place(garage, 60.5, 4.45, 0.14);
  }

  // =========================================================================
  // 3B. SOUTH-EAST CORNER BUILDING AT 59 CARRER SANT CRIST (Photo 3 right!)
  //     Classic stone dado, dark-barred ground windows & Catalan street name plaques!
  // =========================================================================
  _buildSouthCornerSantCristDetails() {
    const dadoMat = new THREE.MeshStandardMaterial({ color: 0xc9beae, roughness: 0.92 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x24292f, roughness: 0.5, metalness: 0.55 });

    const corner = new THREE.Group();
    const dado = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.95, 0.12), dadoMat);
    dado.position.set(0, 0.48, 0.02);
    corner.add(dado);

    // Ground-floor dark-barred windows on Passatge Monturiol side
    for (const wx of [-2.4, 0.8]) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.35, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x2b3642, roughness: 0.35 })
      );
      win.position.set(wx, 1.85, 0.05);
      const barFrame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.42, 0.04), ironMat);
      barFrame.position.set(wx, 1.85, 0.1);
      corner.add(win, barFrame);
    }

    // Classic Catalan ceramic wall plaque "Passatge de Monturiol" mounted flush on the corner (Photo 3!)
    const plaqueMonturiol = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.05),
      new THREE.MeshStandardMaterial({
        map: this._createWallPlaqueTexture('Passatge de', 'Monturiol'),
        roughness: 0.45,
      })
    );
    plaqueMonturiol.position.set(3.2, 2.55, 0.12);
    corner.add(plaqueMonturiol);

    // Classic corner plaque "CARRER SANT CRIST DE LA GRUA" on the South face (Photo 3 right!)
    const plaqueSantCrist = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.46, 1.25),
      new THREE.MeshStandardMaterial({
        map: this._createWallPlaqueTexture('CARRER SANT CRIST', 'DE LA GRUA'),
        roughness: 0.45,
      })
    );
    plaqueSantCrist.position.set(4.92, 2.55, -1.2);
    corner.add(plaqueSantCrist);

    this._place(corner, 86.2, 5.26, 0.14);
  }

  // =========================================================================
  // 4. ROAD MARKINGS, ZEBRA CROSSWALK, NO-ENTRY & STREET PLAQUES (Photo 3!)
  // =========================================================================
  _buildRoadMarkingsSignsAndLamps() {
    const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.65 });
    const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.68 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4 });

    // A) Parallel parking white line along the East (left) curb (s = 12..80m, Photos 2 & 4!)
    this._buildDrapedQuadSE(12.0, 66.0, 1.05, 1.2, 0.235, whitePaint);
    // Yellow no-parking curb stripe approaching Carrer Sant Crist (Photo 1!)
    this._buildDrapedQuadSE(66.5, 86.0, 2.85, 3.05, 0.235, yellowPaint);

    // B) South intersection at Carrer Sant Crist de la Grua (s = 90.5m, Photo 3!)
    //    Zebra crosswalk across Passatge de Monturiol mouth
    for (let i = 0; i < 6; i++) {
      const eOff = -2.3 + i * 0.92;
      this._buildDrapedQuadSE(89.5, 92.2, eOff - 0.22, eOff + 0.22, 0.24, whitePaint);
    }
    // White motorcycle parking bay outline on the East side right before the crosswalk (Photo 3!)
    this._buildDrapedQuadSE(80.0, 87.5, 1.1, 2.9, 0.235, new THREE.MeshStandardMaterial({
      map: this._createMotoBayTexture(),
      transparent: true,
      roughness: 0.7,
    }));

    // Iconic Red No-Entry (Dirección prohibida) sign facing Carrer Sant Crist (Photo 3 right foreground!)
    const noEntryGroup = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.65, 8), poleMat);
    pole.position.y = 1.32;
    const neTex = this._createNoEntryTexture();
    const neMat = new THREE.MeshStandardMaterial({ map: neTex, roughness: 0.45 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 18), [poleMat, neMat, neMat]);
    disc.rotation.z = Math.PI / 2;
    disc.position.y = 2.38;
    noEntryGroup.add(pole, disc);
    this._place(noEntryGroup, 90.0, 4.1, 0.15);

    // Blue P sign near the East garage & South corner (Photos 1 & 3!)
    for (const ps of [68.0, 83.5]) {
      const pg = new THREE.Group();
      const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.4, 8), poleMat);
      pp.position.y = 1.2;
      const pb = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.52, 0.42),
        new THREE.MeshStandardMaterial({ map: this._createBluePTexture(), roughness: 0.45 })
      );
      pb.position.y = 2.25;
      pg.add(pp, pb);
      this._place(pg, ps, 4.05, 0.15);
    }

    // Streetlamps along Passatge de Monturiol
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.2,
    });
    this.lampBulbs.push(bulbMat);
    for (const [ls, le] of [[20, 3.6], [46, 3.6], [72, 3.6]]) {
      const lamp = new THREE.Group();
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.8, 8), poleMat);
      lp.position.y = 2.4;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.14, 10), poleMat);
      head.position.y = 4.85;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8), bulbMat);
      bulb.position.y = 4.76;
      lamp.add(lp, head, bulb);
      this._place(lamp, ls, le, 0.14);
    }
  }

  _buildDrapedQuadSE(s0, s1, e0, e1, lift, mat) {
    const [x00, z00] = this.toWorld(s0, e0);
    const [x01, z01] = this.toWorld(s0, e1);
    const [x11, z11] = this.toWorld(s1, e1);
    const [x10, z10] = this.toWorld(s1, e0);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          x00, this._h(x00, z00) + lift, z00,
          x01, this._h(x01, z01) + lift, z01,
          x11, this._h(x11, z11) + lift, z11,
          x10, this._h(x10, z10) + lift, z10,
        ],
        3
      )
    );
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
    // Check cross product: (+E) x (+S) = (uz,0,-ux) x (ux,0,uz) = (0, -1, 0) -> reverse indices for +Y upward!
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  // --- Procedural Textures ---
  _createExposedBrickTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d6cfc4';
    ctx.fillRect(0, 0, 128, 128);
    const tones = ['#cb8264', '#d48d6f', '#bf7659', '#d9967a'];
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
    tex.repeat.set(1, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createRollerShutterTexture(hex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 128; y += 6) ctx.fillRect(0, y, 128, 1.5);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createOrnatePortalGateTexture() {
    // Iconic Photo 2 portal gate of 9 Passatge Monturiol: black metal frame + crisp white ornate vertical bars!
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181e24';
    ctx.fillRect(0, 0, 128, 192);
    // Solid black lower kickplates
    ctx.fillStyle = '#11161b';
    ctx.fillRect(8, 146, 112, 40);
    // White ornate grille bars & geometric transom pattern
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 3;
    // Transom window top section
    ctx.strokeRect(8, 8, 112, 26);
    for (let x = 18; x < 118; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 34); ctx.stroke();
    }
    // Left narrow sidelight + right main door leaf
    ctx.strokeRect(8, 40, 34, 102);
    ctx.strokeRect(48, 40, 72, 102);
    for (let x = 16; x < 40; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 142); ctx.stroke();
    }
    for (let x = 58; x < 118; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 142); ctx.stroke();
    }
    // Horizontal crossbars
    for (const y of [66, 92, 118]) {
      ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(120, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNumber9PlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b45a46'; // small terracotta ceramic tile from Photo 2!
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 56, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('9', 32, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNoEntryTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 52, 92, 24);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBluePTexture() {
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

  _createMotoBayTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 96);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 80);
    for (let x = 56; x < 230; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 88); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createStoneMosaicTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const tones = ['#2c2a29', '#d6cfc4', '#8b735b', '#e7dfd4', '#5c534b', '#b59d82'];
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = tones[((x * 7 + y * 13) >> 3) % tones.length];
        ctx.fillRect(x, y, 7, 7);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWallPlaqueTexture(line1, line2) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(0, 0, 256, 112);
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 5;
    ctx.strokeRect(5, 5, 246, 102);
    ctx.fillStyle = '#1f2937';
    ctx.font = '700 22px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 128, 38);
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.fillText(line2, 128, 76);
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
