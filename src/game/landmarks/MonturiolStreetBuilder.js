import * as THREE from 'three';
import { Apartment1o1aBuilder } from './Apartment1o1aBuilder.js';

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
  constructor(scene, terrainSystem, collisionSystem = null) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;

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
    this.streetAngle = Math.atan2(-this.uz, this.ux);

    this.lampBulbs = [];
    this.portalDoorPivot = null;
    this.portalDoorAngle = 0;
    this.portalDoorWorldPos = null;
    this.bldgOrigin = null;
    this.portalX = -2.2;
    this.apartment1o1a = null;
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
    this.bldgOrigin = { cx, cz, baseY, sMid, eFront };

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

    // Main 3-story olive-green stucco core mass CARVED HOLLOW around Portal Nº 9 & its 2-floor stairwell!
    // Shaft bounds: x = portalX - 2.65 .. portalX + 3.55 (-4.85 .. +1.35), z = 0.0 .. 10.1, y = 0.0 .. 7.6
    // Extra width on +X (+3.55) gives a generous 1.40m open landing at the foot of the 16-step staircase!
    const portalX = this.portalX;
    const shaftMinX = portalX - 2.65;
    const shaftMaxX = portalX + 3.55;
    const shaftDepth = 10.1;
    const shaftTopY = 7.6;

    const addShellBox = (x0, x1, y0, y1, z0, z1, mat = oliveGreenMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
      m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      m.castShadow = true;
      m.receiveShadow = true;
      bldg.add(m);
    };
    // North wing (-10.3 .. shaftMinX) & South wing (shaftMaxX .. +10.3):
    // Keep front half full height (0..H), and carve 1st-floor rear volume (y = 4.12..7.40, z = 10.1..20.2) open for spacious Apartment 1º 1ª!
    addShellBox(-L * 0.5, shaftMinX, 0, H, 0.1, 10.1);
    addShellBox(-L * 0.5, shaftMinX, 0, 4.12, 10.1, D);
    addShellBox(-L * 0.5, shaftMinX, 7.40, H, 10.1, D);
    addShellBox(shaftMaxX, L * 0.5, 0, H, 0.1, 10.1);
    addShellBox(shaftMaxX, L * 0.5, 0, 4.12, 10.1, D);
    addShellBox(shaftMaxX, L * 0.5, 7.40, H, 10.1, D);
    // Back wing behind stairwell: ground floor solid (0..4.12), 1st floor OPEN for spacious Apartment 1º 1ª, 2nd floor solid above (7.40..H)
    addShellBox(shaftMinX, shaftMaxX, 0, 4.12, shaftDepth, D);
    addShellBox(shaftMinX, shaftMaxX, 7.40, H, shaftDepth, D);
    addShellBox(shaftMinX, shaftMaxX, shaftTopY, H, 0.1, shaftDepth);
    // Front exterior wall around the open 1.84m x 2.38m Portal Nº 9 doorway!
    addShellBox(shaftMinX, shaftMaxX, 2.38, shaftTopY, 0.1, 0.34);
    addShellBox(shaftMinX, portalX - 0.92, 0, 2.38, 0.1, 0.34);
    addShellBox(portalX + 0.92, shaftMaxX, 0, 2.38, 0.1, 0.34);

    // --- GROUND FLOOR (y = 0 .. 3.45m): Deep Olive-Green Stucco + Portal Nº 9 + Metallic Garage Shutters! ---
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

    // --- OPEN PORTAL ENTRANCE OF Nº 9 (x = -2.2, exact Photo 1 & Photo 7!) ---
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.52, 0.36), oliveDarkMat);
    jambL.position.set(portalX - 0.98, 1.26, -0.02);
    const jambR = jambL.clone();
    jambR.position.x = portalX + 0.98;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.36), oliveDarkMat);
    lintel.position.set(portalX, 2.46, -0.02);
    const terrazzoMat = new THREE.MeshStandardMaterial({
      map: this._createTerrazzoTexture(2, 1),
      roughness: 0.55,
    });
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.12, 0.56), terrazzoMat);
    threshold.position.set(portalX, 0.04, -0.06);
    threshold.receiveShadow = true;
    bldg.add(jambL, jambR, lintel, threshold);

    // Build full 3D walkable Portal Nº 9 Interior (Auto-opening Ornate Door, Lobby, Mailboxes, Corkboard, 7 Steps,
    // Grey Meter Cabinet, 16-Step Main Staircase with Lime-Yellow X-Lattice Railing, and 1st Floor Landing 1º 1ª!)
    this._buildPortal9Interior(bldg, portalX, blackIronMat, whiteMat);

    // Crisp terracotta/white House Number Plaque "9" centered right above the portal gate!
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

  // =========================================================================
  // 1A. WALKABLE 1:1 INTERIOR OF PORTAL PASSATGE MONTURIOL Nº 9 (Photos 1–10!)
  //     Auto-opening ornate black/white iron portal door -> two-tone lime-yellow & olive-sage
  //     vestibule -> 8 black mailboxes + corkboard + glowing sconces + conduit pipes ->
  //     7 wide terrazzo lobby steps with curved stainless handrails -> grey meter cabinet ->
  //     16-step main staircase with pastel-yellow X-lattice railing & black handrail ->
  //     1st floor landing (1º 1ª door with olive frame, red ribbon cross & doormat, 1º 2ª door,
  //     glass-block pavés windows & red fire extinguisher)!
  // =========================================================================
  _buildPortal9Interior(bldg, px, blackIronMat, whiteMat) {
    const mat = (c, r = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    const limeUpperMat = mat(0xdce18f, 0.84);     // signature pastel lime-yellow stairwell walls!
    const oliveDadoMat = mat(0x8e9577, 0.86);     // olive-sage lower dado paint!
    const ceilingMat = mat(0xf3f3ef, 0.88);
    const steelMat = mat(0xcbd5e1, 0.28, { metalness: 0.78 });
    const yellowRailMat = mat(0xd9df84, 0.52, { metalness: 0.25 });
    const blackHandrailMat = mat(0x16191e, 0.28, { metalness: 0.45 });
    const woodDoorMat = mat(0x9b5a30, 0.52);      // warm varnished honey-wood apartment doors!
    const oliveFrameMat = mat(0x5f6d47, 0.65);    // olive-green painted door frames (Photos 2, 3, 4!)
    const greyCabinetMat = mat(0x8d959c, 0.68);   // grey meter cabinet (Photos 9 & 10!)
    const frostedGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdbe5ec,
      transparent: true,
      opacity: 0.34,
      roughness: 0.25,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const sconceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff9e6),
      emissiveIntensity: 1.65,
      roughness: 0.25,
    });

    const floorTex = this._createTerrazzoTexture(3, 4);
    const terrazzoFloorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.52 });
    const stepTerrazzoMat = new THREE.MeshStandardMaterial({ map: this._createTerrazzoTexture(2.5, 0.4), roughness: 0.55 });

    const g = new THREE.Group();
    g.position.set(px, 0, 0); // local x = 0 is exact center of Portal Nº 9!
    bldg.add(g);

    const addBox = (w, h, d, x, y, z, m, cast = false) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      if (cast) mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };

    // --- A) AUTO-OPENING ORNATE BLACK & WHITE IRON PORTAL DOOR (Photo 1 & Photo 7!) ---
    {
      const doorZ = -0.10;
      const whiteGrilleMat = mat(0xf4f6f8, 0.42, { metalness: 0.35 });

      const buildOrnateGrille = (parent, w, h, yCenter, xCenter = 0) => {
        const cols = Math.max(2, Math.round(w / 0.26));
        for (let i = 0; i <= cols; i++) {
          const bx = xCenter - w * 0.5 + (w * i) / cols;
          const vbar = new THREE.Mesh(new THREE.BoxGeometry(0.022, h, 0.024), whiteGrilleMat);
          vbar.position.set(bx, yCenter, 0);
          parent.add(vbar);
        }
        const rows = Math.max(1, Math.round(h / 0.38));
        for (let j = 0; j <= rows; j++) {
          const by = yCenter - h * 0.5 + (h * j) / rows;
          const hbar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.022, 0.024), whiteGrilleMat);
          hbar.position.set(xCenter, by, 0);
          parent.add(hbar);
        }
      };

      // Fixed top transom (y = 2.02..2.38)
      addBox(1.82, 0.05, 0.06, 0, 2.38, doorZ, blackIronMat);
      addBox(1.82, 0.05, 0.06, 0, 2.02, doorZ, blackIronMat);
      addBox(1.76, 0.32, 0.015, 0, 2.20, doorZ, frostedGlassMat);
      const transG = new THREE.Group();
      transG.position.set(0, 0, doorZ);
      buildOrnateGrille(transG, 1.72, 0.32, 2.20, 0);
      g.add(transG);

      // Fixed narrow left sidelight (+X side from street: x = +0.44 .. +0.90)
      addBox(0.05, 2.30, 0.06, 0.89, 1.23, doorZ, blackIronMat);
      addBox(0.05, 1.96, 0.06, 0.44, 1.06, doorZ, blackIronMat);
      addBox(0.45, 0.36, 0.05, 0.665, 0.26, doorZ, blackIronMat); // kickplate
      addBox(0.42, 1.56, 0.015, 0.665, 1.22, doorZ, frostedGlassMat);
      const sideG = new THREE.Group();
      sideG.position.set(0, 0, doorZ);
      buildOrnateGrille(sideG, 0.38, 1.54, 1.22, 0.665);
      g.add(sideG);

      // SWINGING MAIN RIGHT DOOR LEAF (hinged at x = -0.88, width = 1.30m -> x = -0.88 .. +0.42!)
      const leafW = 1.30;
      const pivot = new THREE.Group();
      pivot.position.set(-0.88, 0.08, doorZ);

      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.94, 0.055), blackIronMat);
      frameL.position.set(0.025, 0.97, 0);
      const frameR = frameL.clone();
      frameR.position.x = leafW - 0.025;
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.05, 0.055), blackIronMat);
      frameTop.position.set(leafW * 0.5, 1.92, 0);
      const kick = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.36, 0.055), blackIronMat);
      kick.position.set(leafW * 0.5, 0.18, 0);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.08, 1.52, 0.016), frostedGlassMat);
      glass.position.set(leafW * 0.5, 1.14, 0);
      pivot.add(frameL, frameR, frameTop, kick, glass);

      buildOrnateGrille(pivot, leafW - 0.12, 1.50, 1.14, leafW * 0.5);

      // Inside red "!" warning notice sign + silver hydraulic door closer (exact Photo 7!)
      const warnSign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.32),
        new THREE.MeshStandardMaterial({ map: this._createWarningSignTexture(), roughness: 0.45, side: THREE.DoubleSide })
      );
      warnSign.position.set(leafW * 0.52, 1.44, 0.032);
      const closer = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), steelMat);
      closer.position.set(0.24, 1.88, 0.055);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.07), steelMat);
      handle.position.set(leafW - 0.14, 0.96, 0.05);
      pivot.add(warnSign, closer, handle);

      g.add(pivot);
      this.portalDoorPivot = pivot;
      const [dwx, dwz] = this.toWorld(this.bldgOrigin.sMid + px, this.bldgOrigin.eFront + 0.1);
      this.portalDoorWorldPos = new THREE.Vector3(dwx, this.bldgOrigin.baseY + 0.08, dwz);
    }

    // --- B) GROUND VESTIBULE (x = -1.65 .. +1.65, z = 0.0 .. 4.30, y = 0.08 .. 2.95) (Photos 5, 6, 7, 9!) ---
    addBox(3.38, 0.12, 4.45, 0, 0.02, 2.15, terrazzoFloorMat);
    addBox(3.40, 0.12, 4.55, 0, 3.01, 2.25, ceilingMat);

    // Front inner wall flanking doorway (z = 0.28)
    addBox(0.76, 1.15, 0.08, -1.28, 0.58, 0.28, oliveDadoMat);
    addBox(0.76, 1.85, 0.08, -1.28, 2.08, 0.28, limeUpperMat);
    addBox(0.76, 1.15, 0.08, 1.28, 0.58, 0.28, oliveDadoMat);
    addBox(0.76, 1.85, 0.08, 1.28, 2.08, 0.28, limeUpperMat);
    addBox(1.86, 0.62, 0.08, 0, 2.69, 0.28, limeUpperMat);

    // Right (-X) & Left (+X) two-tone vestibule walls (olive dado 0..1.15m + lime-yellow upper 1.15..3.0m)
    for (const sx of [-1.68, 1.68]) {
      addBox(0.08, 1.15, 4.15, sx, 0.58, 2.28, oliveDadoMat);
      addBox(0.08, 1.85, 4.15, sx, 2.08, 2.28, limeUpperMat);
      // Continuing walls alongside the 7 lobby steps (z = 4.30 .. 6.45, rising up to mezzanine!)
      addBox(0.08, 2.40, 2.20, sx, 1.20, 5.40, oliveDadoMat);
      addBox(0.08, 2.10, 2.20, sx, 3.35, 5.40, limeUpperMat);
    }

    // RIGHT WALL DETAILS (x = -1.62, exact Photos 6, 7 & 9!):
    // 1) 8 Black Metal Mailboxes in 4x2 wooden-framed grid (z = 0.65 .. 1.85, y = 1.24 .. 1.68)
    {
      const mbGroup = new THREE.Group();
      mbGroup.position.set(-1.58, 1.46, 1.25);
      const oakMat = mat(0x9a6b3c, 0.72);
      const boxBlackMat = mat(0x1b1e23, 0.45, { metalness: 0.45 });
      const mbFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 1.22), oakMat);
      mbGroup.add(mbFrame);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          const cz = -0.44 + col * 0.293;
          const cy = 0.11 - row * 0.22;
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.19, 0.265), boxBlackMat);
          door.position.set(0.01, cy, cz);
          const tag = new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.04, 0.08), mat(0x60a5fa, 0.4));
          tag.position.set(0.012, cy + 0.02, cz);
          mbGroup.add(door, tag);
        }
      }
      g.add(mbGroup);
    }

    // 2) Wooden-framed Cork Noticeboard with 4 pinned white notices (z = 1.98 .. 2.84, y = 1.28 .. 1.92, exact Photo 6!)
    {
      const cb = new THREE.Group();
      cb.position.set(-1.62, 1.60, 2.41);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.66, 0.88), mat(0x8c5a32, 0.75));
      const cork = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.80), mat(0xb88656, 0.92));
      cb.add(frame, cork);
      for (const [py, pz, ph, pw] of [[0.14, -0.18, 0.22, 0.18], [0.12, 0.16, 0.26, 0.16], [-0.14, -0.22, 0.18, 0.18], [-0.14, 0.08, 0.22, 0.15]]) {
        const paper = new THREE.Mesh(new THREE.BoxGeometry(0.058, ph, pw), whiteMat);
        paper.position.set(0.005, py, pz);
        cb.add(paper);
      }
      g.add(cb);
    }

    // 3) Parallel overhead galvanized metallic conduit pipes + vertical corner pipe (Photos 6 & 9!)
    for (const py of [2.76, 2.86]) {
      const hPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 6.0, 6), steelMat);
      hPipe.rotation.x = Math.PI / 2;
      hPipe.position.set(-1.60, py, 3.30);
      g.add(hPipe);
    }
    const vPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.82, 6), steelMat);
    vPipe.position.set(-1.60, 1.45, 0.36);
    g.add(vPipe);

    // 4) Two glowing round white LED wall sconces on opposite lobby walls + warm PointLight (Photo 5 & Photo 6!)
    for (const [sx, sz] of [[-1.62, 3.30], [1.62, 2.85]]) {
      const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), sconceMat);
      sconce.rotation.z = Math.PI / 2;
      sconce.position.set(sx, 1.66, sz);
      g.add(sconce);
    }
    const lobbyLight = new THREE.PointLight(0xfff5db, 1.8, 11.5, 1.6);
    lobbyLight.position.set(0, 2.55, 3.1);
    g.add(lobbyLight);

    // --- C) 7 WIDE SPECKLED-TERRAZZO LOBBY STEPS + CORNER PILASTERS + CURVED STAINLESS HANDRAILS (Photos 5 & 9!) ---
    for (let s = 0; s < 7; s++) {
      const sy = 0.08 + (s + 1) * 0.18;
      const sz = 4.25 + s * 0.30 + 0.15;
      addBox(3.32, sy, 0.32, 0, sy * 0.5, sz, stepTerrazzoMat);
    }
    // Structural corner pilasters framing the top of the 7 lobby steps (z = 6.38)
    for (const sx of [-1.45, 1.45]) {
      addBox(0.46, 2.25, 0.36, sx, 1.12, 6.38, oliveDadoMat);
      addBox(0.46, 1.85, 0.36, sx, 3.15, 6.38, limeUpperMat);
    }
    // Curved stainless-steel wall handrails climbing along both walls beside the 7 steps!
    for (const sign of [-1, 1]) {
      const hx = sign * 1.56;
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.35, 8), steelMat);
      rail.position.set(hx, 1.58, 5.25);
      rail.rotation.x = Math.atan2(2.10, 1.26);
      const topRet = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8), steelMat);
      topRet.rotation.z = Math.PI / 2;
      topRet.position.set(hx - sign * 0.16, 2.20, 6.26);
      g.add(rail, topRet);
    }

    // --- D) ELEVATED MEZZANINE HALL + GREY METER CABINET + BACK SERVICE DOOR (z = 6.35 .. 9.85, y = 1.34) ---
    // Extended to x = +3.45 so there is a wide 1.40m open entry landing at the foot of the 16-step staircase!
    addBox(5.90, 0.14, 3.65, 0.50, 1.27, 8.10, terrazzoFloorMat);
    // Mezzanine ceiling slab / 1st floor underside (y = 4.12) over z = 6.35 .. 8.20 + top landing at x = -2.42 .. -0.95!
    addBox(5.90, 0.20, 1.90, 0.50, 4.12, 7.28, ceilingMat);
    addBox(1.50, 0.20, 1.70, -1.68, 4.12, 9.00, ceilingMat);

    // Outer stairwell shaft interior walls (full height y = 1.34 .. 7.55, lime-yellow!)
    // Back wall (z = 9.85) CARVED OPEN at x = -2.36 .. -1.28, y = 4.24 .. 6.46 for the wider walkable 1º 1ª door!
    addBox(5.96, 2.90, 0.10, 0.50, 2.79, 9.85, limeUpperMat);       // Back wall below 1st floor (1.34..4.24)
    addBox(5.96, 1.14, 0.10, 0.50, 7.03, 9.85, limeUpperMat);       // Back wall header above 1º 1ª door (6.46..7.60)
    addBox(0.14, 2.22, 0.10, -2.41, 5.35, 9.85, limeUpperMat);      // Right jamb of 1º 1ª door
    addBox(4.76, 2.22, 0.10, 1.10, 5.35, 9.85, limeUpperMat);       // Left of 1º 1ª door (-1.28..+3.48)
    addBox(0.10, 6.30, 3.60, 3.45, 4.45, 8.10, limeUpperMat);
    addBox(0.10, 6.30, 3.60, -2.42, 4.45, 8.10, limeUpperMat);
    addBox(5.96, 3.45, 0.10, 0.50, 5.85, 6.35, limeUpperMat);
    // Full stairwell ceiling at y = 7.48m
    addBox(5.98, 0.14, 3.65, 0.50, 7.48, 8.10, ceilingMat);

    // Grey wooden/metal utility meter cabinet on the right mezzanine wall (x = -2.30, z = 6.65..8.15, exact Photos 9 & 10!)
    addBox(0.16, 2.15, 1.50, -2.30, 2.45, 7.40, greyCabinetMat, true);
    // Dark-green-framed ground-floor service door tucked under the stair landing (x = -2.32, z = 8.95, Photo 10!)
    addBox(0.10, 2.05, 0.88, -2.33, 2.38, 8.95, oliveFrameMat);
    addBox(0.08, 1.94, 0.74, -2.31, 2.34, 8.95, mat(0x4b3828, 0.75));

    // --- E) 16-STEP MAIN STAIRCASE + ICONIC LIME-YELLOW X-LATTICE RAILING & BLACK HANDRAIL (Photos 3, 8 & 10!) ---
    // Climbs along back wall (z = 8.32 .. 9.75) from LEFT (x = +2.05, y = 1.34) to RIGHT (x = -1.30, y = 4.22)!
    // Leaves a 1.40m wide entry landing at x = +2.05..+3.45 AND a 1.12m deep top landing right in front of 1º 1ª & glass-block windows!
    const nSteps = 16;
    const xStart = 2.05;
    const xEnd = -1.25;
    const stepW = (xStart - xEnd) / nSteps;
    const stepRise = (4.22 - 1.34) / nSteps;
    for (let i = 0; i < nSteps; i++) {
      const sx = xStart - (i + 0.5) * stepW;
      const sy = 1.34 + (i + 1) * stepRise;
      addBox(stepW + 0.04, 0.16, 1.46, sx, sy - 0.08, 9.04, stepTerrazzoMat, true);
    }
    // Sloped lime-yellow stair stringer beam supporting the 16 steps
    {
      const strLen = Math.hypot(xStart - xEnd, 4.22 - 1.34);
      const strAng = Math.atan2(4.22 - 1.34, xStart - xEnd);
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(strLen, 0.34, 1.44), limeUpperMat);
      stringer.position.set((xStart + xEnd) * 0.5, (1.34 + 4.22) * 0.5 - 0.24, 9.04);
      stringer.rotation.z = -strAng;
      g.add(stringer);
    }

    // Helper for the iconic lime-yellow X-lattice iron railing + glossy black handrail & black newel posts!
    const buildYellowXLatticeRailing = (x0, y0, z0, x1, y1, z1) => {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      const horizLen = Math.hypot(dx, dz);
      const fullLen = Math.hypot(horizLen, dy);
      const yaw = Math.atan2(-dz, dx);
      const slopeAng = Math.atan2(dy, horizLen);
      const railH = 0.94;

      const rg = new THREE.Group();
      rg.position.set(x0, y0, z0);
      rg.rotation.y = yaw;

      // Glossy black rounded top handrail + yellow upper/lower lattice rails
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(fullLen + 0.08, 0.055, 0.065), blackHandrailMat);
      topBar.position.set(horizLen * 0.5, dy * 0.5 + railH, 0);
      topBar.rotation.z = slopeAng;
      const yTop = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.032, 0.032), yellowRailMat);
      yTop.position.set(horizLen * 0.5, dy * 0.5 + railH - 0.08, 0);
      yTop.rotation.z = slopeAng;
      const yBot = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.032, 0.032), yellowRailMat);
      yBot.position.set(horizLen * 0.5, dy * 0.5 + 0.14, 0);
      yBot.rotation.z = slopeAng;
      rg.add(topBar, yTop, yBot);

      // Black vertical newel posts at start, mid & end
      for (const t of [0, 0.5, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, railH + 0.12, 0.05), blackHandrailMat);
        post.position.set(horizLen * t, dy * t + railH * 0.5, 0);
        rg.add(post);
      }

      // Criss-crossing lime-yellow X-lattice diagonal balusters! (Exact Photos 3 & 10!)
      const bays = Math.max(2, Math.round(horizLen / 0.34));
      const bayW = horizLen / bays;
      const bayH = railH - 0.22;
      const diagLen = Math.hypot(bayW, bayH);
      const diagAng = Math.atan2(bayH, bayW);
      for (let b = 0; b < bays; b++) {
        const bx = (b + 0.5) * bayW;
        const by = ((b + 0.5) / bays) * dy + 0.14 + bayH * 0.5;
        const d1 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.024, 0.024), yellowRailMat);
        d1.position.set(bx, by, 0);
        d1.rotation.z = diagAng;
        const d2 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.024, 0.024), yellowRailMat);
        d2.position.set(bx, by, 0);
        d2.rotation.z = -diagAng;
        rg.add(d1, d2);
      }
      g.add(rg);
    };

    // Main staircase yellow X-lattice railing along z = 8.32
    buildYellowXLatticeRailing(xStart, 1.34, 8.32, xEnd, 4.22, 8.32);

    // --- F) 1ST FLOOR LANDING (PLANTA 1, y = 4.22m — exact Photos 2, 3 & 4!) ---
    // Terrazzo floor top finish on 1st floor landing (gallery z = 6.38..8.22 + top landing at x = -2.40..-1.10, z = 8.22..9.80)
    addBox(5.82, 0.04, 1.86, 0.50, 4.22, 7.30, terrazzoFloorMat);
    addBox(1.38, 0.04, 1.62, -1.72, 4.22, 9.00, terrazzoFloorMat);
    // Grey terrazzo skirting baseboard along the 1st-floor landing walls
    addBox(5.82, 0.14, 0.04, 0.50, 4.29, 6.41, mat(0x9a9c95, 0.72));
    addBox(0.04, 0.14, 3.45, -2.35, 4.29, 8.10, mat(0x9a9c95, 0.72));
    addBox(1.45, 0.14, 0.04, -1.70, 4.29, 9.79, mat(0x9a9c95, 0.72));

    // Yellow X-lattice guardrail along the 1st-floor gallery edge overlooking the stairwell (x = -1.25 .. +3.20, z = 8.22)!
    buildYellowXLatticeRailing(-1.25, 4.22, 8.22, 3.20, 4.22, 8.22);

    // 1) FULL WALKABLE 1:1 INTERIOR OF USER'S HOME "1º 1ª" (auto-opening wood/white red-ribbon door at x = -1.82, z = 9.80!)
    this.apartment1o1a = new Apartment1o1aBuilder(
      g,
      this.bldgOrigin,
      px,
      (s, e) => this.toWorld(s, e),
      this.collision
    );
    this.apartment1o1a.build();

    // 2) NEIGHBOR DOORS ALONG THE 1ST-FLOOR GALLERY WALL (z = 6.42 — exact Photo 3!)
    {
      for (const [dx, isDarkKnob, hasHalfMoon] of [[-0.65, true, true], [1.15, false, false]]) {
        const dn = new THREE.Group();
        dn.position.set(dx, 4.24, 6.42);
        const fL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.12, 0.10), oliveFrameMat);
        fL.position.set(-0.48, 1.06, 0);
        const fR = fL.clone();
        fR.position.x = 0.48;
        const fT = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.11, 0.10), oliveFrameMat);
        fT.position.set(0, 2.12, 0);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.06, 0.06), isDarkKnob ? woodDoorMat : mat(0x7d4528, 0.55));
        leaf.position.set(0, 1.03, -0.01);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), isDarkKnob ? blackHandrailMat : steelMat);
        knob.position.set(0, 1.02, 0.055);
        dn.add(fL, fR, fT, leaf, knob);
        if (hasHalfMoon) {
          const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 16, 1, false, 0, Math.PI), mat(0x7c5333, 0.96));
          hm.rotation.y = -Math.PI / 2;
          hm.position.set(0, 0.01, 0.10);
          dn.add(hm);
        }
        g.add(dn);
      }
      // White light switch ("interruptor") between the two gallery doors (Photo 3!)
      addBox(0.09, 0.09, 0.025, 0.25, 5.42, 6.42, whiteMat);
    }

    // 3) TWO TALL TRANSLUCENT GLASS-BLOCK WINDOWS ("PAVÉS DE VIDRIO") ON THE 1ST-FLOOR END WALL (x = -2.35 — Photo 4!)
    {
      const pavesMat = new THREE.MeshStandardMaterial({
        map: this._createGlassBlockTexture(),
        emissive: new THREE.Color(0xcbdcf0),
        emissiveIntensity: 0.42,
        roughness: 0.25,
      });
      for (const pz of [7.15, 8.35]) {
        addBox(0.06, 1.65, 0.78, -2.35, 5.75, pz, pavesMat);
      }
    }

    // 4) RED FIRE EXTINGUISHER ("EXTINTOR ROJO") AT THE 1ST-FLOOR RAILING CORNER (x = -1.28, z = 8.18 — Photo 4 right!)
    {
      const extG = new THREE.Group();
      extG.position.set(-1.32, 5.05, 8.18);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.46, 12), mat(0xdc2626, 0.35, { metalness: 0.25 }));
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8), blackHandrailMat);
      head.position.y = 0.26;
      extG.add(cyl, head);
      g.add(extG);
    }

    // 5) 1st-floor glowing round wall sconce + warm PointLight (Photo 3!)
    const f1Sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), sconceMat);
    f1Sconce.rotation.x = Math.PI / 2;
    f1Sconce.position.set(0.25, 6.42, 6.42);
    g.add(f1Sconce);
    const f1Light = new THREE.PointLight(0xfff6dd, 1.9, 12.0, 1.5);
    f1Light.position.set(-0.5, 6.45, 8.0);
    g.add(f1Light);

    // --- G) REPLACE SOLID CATASTRO COLLIDER 6802802DG3060S WITH PRECISION HOLLOW PORTAL WALL COLLIDERS! ---
    if (this.collision) {
      this.collision.removeBuildingsByRef('6802802DG3060S');
      const addLocalRectCol = (id, lx0, lx1, lz0, lz1) => {
        const s0 = this.bldgOrigin.sMid + lx0;
        const s1 = this.bldgOrigin.sMid + lx1;
        const e0 = this.bldgOrigin.eFront - lz0;
        const e1 = this.bldgOrigin.eFront - lz1;
        this.collision.addPolyCollider(id, [
          this.toWorld(s0, e0),
          this.toWorld(s1, e0),
          this.toWorld(s1, e1),
          this.toWorld(s0, e1),
        ]);
      };
      // Outer solid building wings leaving BOTH the stairwell shaft AND the expanded spacious 1º 1ª apartment & terrace 100% open & walkable!
      addLocalRectCol('monturiol9_wing_n_front', -10.3, px - 2.38, 0.0, 9.85);
      addLocalRectCol('monturiol9_wing_s_front', px + 3.40, 10.3, 0.0, 9.85);
      addLocalRectCol('monturiol9_wing_s_far', px + 3.20, 10.3, 9.85, 20.2);
      // Back wall of stairwell at lz = 9.76 split around the wider open 1º 1ª doorway (rx = -2.34 .. -1.30)!
      addLocalRectCol('monturiol9_back_r', px - 2.44, px - 2.34, 9.65, 9.92);
      addLocalRectCol('monturiol9_back_l', px - 1.30, px + 3.40, 9.65, 9.92);
      // Front facade wall flanking the 1.76m open portal doorway
      addLocalRectCol('monturiol9_front_n', px - 2.38, px - 0.88, -0.12, 0.30);
      addLocalRectCol('monturiol9_front_s', px + 0.88, px + 3.40, -0.12, 0.30);
      // Inner vestibule walls (z = 0.30 .. 6.42)
      addLocalRectCol('monturiol9_vest_n', px - 2.38, px - 1.66, 0.30, 6.42);
      addLocalRectCol('monturiol9_vest_s', px + 1.66, px + 3.40, 0.30, 6.42);
    }
  }

  _worldToBldgLocal(wx, wz) {
    if (!this.bldgOrigin) return null;
    const dx = wx - this.bldgOrigin.cx;
    const dz = wz - this.bldgOrigin.cz;
    const lx = dx * this.ux + dz * this.uz;
    const lz = -(dx * this.ex + dz * this.ez);
    return { rx: lx - this.portalX, lz };
  }

  isInsidePortal(wx, wz) {
    const loc = this._worldToBldgLocal(wx, wz);
    if (!loc) return false;
    if (loc.rx >= -2.5 && loc.rx <= 3.5 && loc.lz >= 0.05 && loc.lz <= 9.85) return true;
    // Keep indoor scale & tight camera inside Apartment 1º 1ª (except open outdoor terrace!)
    const ax = loc.rx + 1.82;
    const az = loc.lz - 9.80;
    if (ax >= -12.10 && ax <= 4.70 && az >= 0.0 && az <= 19.35) {
      const onTerrace = ax >= -6.85 && ax <= -0.75 && az >= 13.85 && az <= 19.35;
      return !onTerrace;
    }
    return false;
  }

  /**
   * Returns exact walkable interior floor/stair Y inside Portal Passatge Monturiol nº 9 AND Apartment 1º 1ª,
   * or null if the player is outside the building.
   */
  getInteriorFloorY(wx, wz, curY) {
    const loc = this._worldToBldgLocal(wx, wz);
    if (!loc) return null;
    const { rx, lz } = loc;
    const baseY = this.bldgOrigin.baseY;

    // 0) Walkable Apartment 1º 1ª & Outdoor Terrace (lz >= 9.75 when on 1st floor!)
    if (this.apartment1o1a && this.apartment1o1a.isInsideApartment(rx, lz, curY)) {
      return baseY + 4.24;
    }

    if (rx < -2.55 || rx > 3.55 || lz < -0.35 || lz > 9.9) return null;

    // 1) Main 16-step staircase flight (z = 8.20 .. 9.85, climbs from rx=+2.05 to rx=-1.25; flat landings beyond!)
    if (lz >= 8.20) {
      const t = Math.max(0, Math.min(1, (2.05 - rx) / 3.30));
      return baseY + 1.34 + t * 2.88;
    }
    // 2) 1st-Floor Landing (Planta 1, 1º 1ª) vs Ground Mezzanine (z = 6.35 .. 8.20)
    if (lz >= 6.35) {
      return curY > baseY + 2.85 ? baseY + 4.24 : baseY + 1.34;
    }
    // 3) 7 wide lobby terrazzo steps (z = 4.25 .. 6.35)
    if (lz >= 4.25) {
      const t = Math.max(0, Math.min(1, (lz - 4.25) / 2.10));
      return baseY + 0.08 + t * 1.26;
    }
    // 4) Ground vestibule & threshold (z = -0.35 .. 4.25)
    return baseY + 0.08;
  }

  /**
   * Smoothly swings the ornate iron portal door of nº 9 AND the 1º 1ª apartment doors open when the player approaches!
   */
  update(_time, playerPos) {
    if (this.portalDoorPivot && this.portalDoorWorldPos) {
      let targetAngle = 0;
      if (playerPos) {
        const dist = Math.hypot(
          playerPos.x - this.portalDoorWorldPos.x,
          playerPos.z - this.portalDoorWorldPos.z
        );
        if (dist < 2.35 && Math.abs(playerPos.y - this.portalDoorWorldPos.y) < 1.6) {
          targetAngle = -1.52;
        }
      }
      this.portalDoorAngle += (targetAngle - this.portalDoorAngle) * 0.14;
      this.portalDoorPivot.rotation.y = this.portalDoorAngle;
    }
    if (this.apartment1o1a) {
      this.apartment1o1a.update(playerPos);
    }
  }

  _createTerrazzoTexture(repX = 3, repY = 3) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c5bfb5';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle 30x30cm Catalan terrazzo tile grout lines
    ctx.strokeStyle = 'rgba(90, 86, 78, 0.25)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 256; g += 64) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(256, g); ctx.stroke();
    }
    // Dense classic speckled grey/dark-brown/cream marble chips (exact Photos 3, 5, 6, 9!)
    const chips = ['#57534e', '#78716c', '#e7e5e4', '#3f3b37', '#a8a29e', '#8c7d6b'];
    for (let i = 0; i < 620; i++) {
      ctx.fillStyle = chips[i % chips.length];
      const x = (i * 47) % 256;
      const y = (i * 83) % 256;
      ctx.fillRect(x, y, 2 + (i % 4), 2 + ((i * 3) % 3));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWarningSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 170;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 170);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(64, 68, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 64, 70);
    ctx.fillStyle = '#334155';
    ctx.fillRect(22, 124, 84, 8);
    ctx.fillRect(30, 138, 68, 6);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createGlassBlockTexture() {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d8dee4';
    ctx.fillRect(0, 0, 192, 384);
    for (let r = 0; r < 6; r++) {
      for (let col = 0; col < 3; col++) {
        const x = col * 64 + 4;
        const y = r * 64 + 4;
        const grad = ctx.createLinearGradient(x, y, x + 56, y + 56);
        grad.addColorStop(0, '#9eb0c2');
        grad.addColorStop(0.5, '#cbd8e6');
        grad.addColorStop(1, '#7c8fa3');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, 56, 56);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, 48, 48);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
