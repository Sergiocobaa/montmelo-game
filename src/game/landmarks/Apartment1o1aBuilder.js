import * as THREE from 'three';

/**
 * Spacious, true-topology 1:1 walkable interior recreation of the user's home:
 * Passatge de Monturiol nº 9, 1º 1ª ("El Bloque Verde"), Montmeló.
 * Rebuilt from the 7 high-resolution photos (IMG_5465..IMG_5471.HEIC) + IMG_5464.mov:
 * - Spacious Entry Hall (2.20m x 5.20m): full-length mirror, floating white console + flower vase + wall sconce +
 *   heart garland + feather lamp, shoe cabinet + lit Christmas house on LEFT; intercom, WIDE POCKET DOORWAY DIRECTLY
 *   INTO KITCHEN, radiator & hanging coats on RIGHT; open 3-pane frosted-glass door straight ahead into the Study!
 * - Spacious Turquoise-Tiled Bathroom (3.50m x 3.00m): 3-drawer white vanity, diamond-lattice LED mirror, WC, bidet,
 *   frosted shower enclosure & slatted white shelf.
 * - Spacious Study Room (5.70m x 6.40m): tall white folding wall-bed behind the open glass door, round white ceiling
 *   fan/light, corner white dresser + cream lamp + small TV, white study desk & chair by sheer-curtained window,
 *   white 5-drawer chest against dividing partition wall, and 2.90m white-framed archway with hanging 3D red star!
 * - Expansive Open-Plan Kitchen + Dining + Living Room (52+ m²):
 *   - Kitchen (connected to Entry Hall via pocket door & to Dining via granite peninsula bar): tall sand-beige oven
 *     tower, granite sink counter under white window + red 3D star, L-shaped induction cooktop counter + coffee maker +
 *     horizontal-grain upper beige cabinets + linear LED bar.
 *   - Dining: leaf-tablecloth dining table & white chairs right in front of the kitchen peninsula with wide walkways.
 *   - Living Room: warm-oak low TV console + 65" TV + wire wall star AGAINST the dividing partition wall (opposite the
 *     Study's 5-drawer chest!), plush dog bed + toy basket + metal water bowl, 4.6m of wide open dark-oak parquet
 *     across to the cream 3-seater sofa (pink cushions, sloped brown dog ramp, 2 oak photo shelves), brown armchair +
 *     round oak table, split AC unit, decorated Christmas tree, and wide sliding balcony door with beaded curtain!
 * - 35 m² Red-Tile Outdoor Terrace projecting into the real open-air Catastro block courtyard!
 * - Bedroom Distributor (pocket door between Kitchen & Christmas tree) -> Laundry Gallery (right), User's Spacious
 *   Bedroom (straight ahead: louvered oak wardrobe + Santa hat, black clothes rack, corner black-duvet bed +
 *   clapperboard shelf, wide black gaming desk + glowing monitor + candle + palm + gaming chair + 3 square mirrors),
 *   and Double Bedroom (left: white door with red Christmas stocking, double bed, 3 framed prints, floor mirror).
 */
export class Apartment1o1aBuilder {
  constructor(parentGroup, bldgOrigin, portalX, toWorldFn, collision) {
    this.parentGroup = parentGroup;
    this.bldgOrigin = bldgOrigin;
    this.portalX = portalX;
    this.toWorld = toWorldFn;
    this.collision = collision;

    // Anchor at threshold of door 1º 1ª (rx = -1.82, lz = 9.80, y = 4.24m)
    // +ax = LEFT (+X in bldg), -ax = RIGHT (-X in bldg), +az = FORWARD (+Z into apartment)
    this.anchorRx = -1.82;
    this.anchorLz = 9.80;
    this.floorY = 4.24;
    this.ceilH = 3.02; // airy game-interior ceiling height so rooms feel genuinely spacious!

    this.entryDoorPivot = null;
    this.entryDoorAngle = 0;
    this.entryDoorWorldPos = null;
    this.laundryDoorPivot = null;
    this.laundryDoorAngle = 0;
    this.laundryDoorWorldPos = null;
  }

  _aptToWorld(ax, az) {
    const lx = this.portalX + this.anchorRx + ax;
    const lz = this.anchorLz + az;
    return this.toWorld(this.bldgOrigin.sMid + lx, this.bldgOrigin.eFront - lz);
  }

  build() {
    const g = new THREE.Group();
    g.position.set(this.anchorRx, this.floorY, this.anchorLz);
    this.parentGroup.add(g);
    this.group = g;

    const mat = (c, r = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const wallWarmMat = mat(0xe8e1d3, 0.86);      // warm beige entry hall walls (IMG_5465)
    const wallLightMat = mat(0xe9ecee, 0.86);     // crisp soft off-white living/study walls (IMG_5467..5470)
    const ceilWhiteMat = mat(0xf6f6f4, 0.88);
    const whiteGlossMat = mat(0xf8f9fb, 0.34);
    const whiteMatteMat = mat(0xf1f2ef, 0.64);
    const woodDarkMat = mat(0x5b402c, 0.62);
    const oakLightMat = mat(0xc89f68, 0.65);
    const oliveFrameMat = mat(0x5f6d47, 0.65);
    const woodDoorMat = mat(0x9b5a30, 0.52);
    const blackMat = mat(0x1a1d22, 0.45);
    const steelMat = mat(0xcbd5e1, 0.28, { metalness: 0.75 });
    const redMat = mat(0xdc2626, 0.42);
    const turquoiseTileMat = new THREE.MeshStandardMaterial({
      map: this._createTileTexture('#96cad9', '#7db5c6', 10, 6),
      roughness: 0.3,
    });
    const parquetMat = new THREE.MeshStandardMaterial({
      map: this._createParquetTexture(),
      roughness: 0.52,
    });
    const redTileMat = new THREE.MeshStandardMaterial({
      map: this._createTileTexture('#b85c44', '#8f4431', 14, 14),
      roughness: 0.72,
    });
    const frostedMat = new THREE.MeshStandardMaterial({
      color: 0xe6eff5,
      transparent: true,
      opacity: 0.42,
      roughness: 0.22,
      side: THREE.DoubleSide,
    });
    const mirrorMat = mat(0xdbe7f2, 0.06, { metalness: 0.9 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff9eb),
      emissiveIntensity: 1.8,
    });

    const H = this.ceilH;
    const addBox = (w, h, d, x, y, z, m, cast = false) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      if (cast) mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };

    const addWall = (x0, x1, z0, z1, m = wallLightMat, h = H, y0 = 0) => {
      return addBox(Math.abs(x1 - x0), h, Math.abs(z1 - z0), (x0 + x1) * 0.5, y0 + h * 0.5, (z0 + z1) * 0.5, m);
    };

    // =========================================================================
    // 1. SPACIOUS FLOORS & CEILINGS
    // =========================================================================
    addBox(2.26, 0.08, 5.25, 0.0, -0.04, 2.60, parquetMat);         // Entry Hall (2.2m x 5.2m)
    addBox(3.55, 0.08, 3.05, 2.85, -0.04, 3.70, parquetMat);        // Turquoise Bathroom (3.5m x 3.0m)
    addBox(5.75, 0.08, 8.65, 1.75, -0.04, 9.50, parquetMat);        // Study Room (5.7m x 8.6m)
    addBox(4.65, 0.08, 6.05, -3.40, -0.04, 4.20, parquetMat);       // Kitchen + Dining North half
    addBox(5.75, 0.08, 6.65, -3.95, -0.04, 10.50, parquetMat);      // Grand Living Room (5.7m x 6.6m)
    addBox(1.45, 0.08, 4.10, -7.45, -0.04, 11.55, parquetMat);      // Bedroom Distributor (100% clear of 6802812!)
    addBox(4.65, 0.08, 2.50, -9.10, -0.04, 8.30, redTileMat);       // Laundry Gallery Patio (RIGHT of distributor!)
    addBox(3.95, 0.08, 4.05, -10.05, -0.04, 11.52, parquetMat);     // User's Spacious Bedroom (STRAIGHT AHEAD!)
    addBox(5.20, 0.08, 3.75, -9.42, -0.04, 15.42, parquetMat);      // Double Bedroom (LEFT of distributor!)
    addBox(6.05, 0.14, 5.45, -3.80, -0.07, 16.52, redTileMat);      // 33 m² Outdoor Red-Tile Terrace!

    // Ceilings (outdoor terrace & laundry gallery open to real Montmeló sky!)
    addBox(2.26, 0.10, 5.25, 0.0, H + 0.05, 2.60, ceilWhiteMat);
    addBox(3.55, 0.10, 3.05, 2.85, H + 0.05, 3.70, ceilWhiteMat);
    addBox(5.75, 0.10, 8.65, 1.75, H + 0.05, 9.50, ceilWhiteMat);
    addBox(4.65, 0.10, 6.05, -3.40, H + 0.05, 4.20, ceilWhiteMat);
    addBox(5.75, 0.10, 6.65, -3.95, H + 0.05, 10.50, ceilWhiteMat);
    addBox(1.45, 0.10, 4.10, -7.45, H + 0.05, 11.55, ceilWhiteMat);
    addBox(3.95, 0.10, 4.05, -10.05, H + 0.05, 11.52, ceilWhiteMat);
    addBox(5.20, 0.10, 3.75, -9.42, H + 0.05, 15.42, ceilWhiteMat);

    // =========================================================================
    // 2. AUTO-OPENING ENTRY DOOR "1º 1ª" (Wood outside + White inside + Red Ribbon Cross)
    // =========================================================================
    {
      addBox(0.11, 2.22, 0.14, -0.54, 1.11, 0.0, oliveFrameMat);
      addBox(0.11, 2.22, 0.14, 0.54, 1.11, 0.0, oliveFrameMat);
      addBox(1.19, 0.11, 0.14, 0.0, 2.22, 0.0, oliveFrameMat);
      addBox(0.84, 0.02, 0.48, 0.0, 0.01, -0.34, mat(0x5c3d28, 0.96)); // doormat on landing

      const pivot = new THREE.Group();
      pivot.position.set(-0.48, 0, 0.02);
      const leafOut = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.16, 0.03), woodDoorMat);
      leafOut.position.set(0.48, 1.08, -0.015);
      const leafIn = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.16, 0.03), whiteMatteMat);
      leafIn.position.set(0.48, 1.08, 0.015);
      for (const rz of [-0.033, 0.033]) {
        const rv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.12, 0.01), redMat);
        rv.position.set(0.48, 1.08, rz);
        const rh = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.07, 0.01), redMat);
        rh.position.set(0.48, 1.15, rz);
        pivot.add(rv, rh);
      }
      const knobOut = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), whiteMatteMat);
      knobOut.position.set(0.65, 1.05, -0.055);
      const handleIn = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, 0.06), steelMat);
      handleIn.position.set(0.82, 1.05, 0.05);
      pivot.add(leafOut, leafIn, knobOut, handleIn);
      g.add(pivot);

      this.entryDoorPivot = pivot;
      const [ewx, ewz] = this._aptToWorld(0, 0);
      this.entryDoorWorldPos = new THREE.Vector3(ewx, this.bldgOrigin.baseY + this.floorY, ewz);
    }

    // =========================================================================
    // 3. SPACIOUS ENTRY HALL / RECIBIDOR (2.20m x 5.20m — exact IMG_5465!)
    // =========================================================================
    {
      // Front wall flanking 1º 1ª entry door
      addWall(-1.14, -0.52, -0.04, 0.08, wallWarmMat);
      addWall(0.52, 1.14, -0.04, 0.08, wallWarmMat);
      addWall(-1.14, 1.14, -0.04, 0.08, wallWarmMat, H - 2.22, 2.22);

      // RIGHT WALL (ax = -1.10) WITH WIDE SLIDING POCKET DOORWAY INTO KITCHEN (az = 1.35 .. 2.75 — exact IMG_5465 & IMG_5466!)
      addWall(-1.14, -1.04, 0.0, 1.35, wallWarmMat);
      addWall(-1.14, -1.04, 2.75, 5.22, wallWarmMat);
      addWall(-1.14, -1.04, 1.35, 2.75, wallWarmMat, H - 2.28, 2.28);
      // White pocket-door jamb frame + visible recessed sliding door edge (IMG_5466 left!)
      addBox(0.14, 2.28, 0.08, -1.09, 1.14, 1.35, whiteMatteMat);
      addBox(0.14, 2.28, 0.08, -1.09, 1.14, 2.75, whiteMatteMat);
      addBox(0.05, 2.24, 0.18, -1.09, 1.12, 2.66, whiteGlossMat);

      // LEFT WALL (ax = +1.10) WITH BATHROOM DOORWAY AT az = 3.85 .. 4.95
      addWall(1.04, 1.14, 0.0, 3.85, wallWarmMat);
      addWall(1.04, 1.14, 4.95, 5.22, wallWarmMat);
      addWall(1.04, 1.14, 3.85, 4.95, wallWarmMat, H - 2.25, 2.25);

      // LEFT WALL PROPS (exact IMG_5465 order!):
      // 1) Full-length white-framed standing mirror (az = 0.72)
      addBox(0.05, 1.92, 0.74, 1.01, 0.96, 0.72, whiteGlossMat);
      addBox(0.06, 1.76, 0.60, 1.00, 0.96, 0.72, mirrorMat);
      // 2) Floating white console drawer + glass vase with purple/red bouquet + wall lampshade sconce + feather lamp (az = 1.92)
      addBox(0.36, 0.16, 1.08, 0.85, 0.88, 1.92, whiteGlossMat, true);
      addBox(0.13, 0.30, 0.13, 0.85, 1.10, 1.66, mat(0x94a3b8, 0.2, { transparent: true, opacity: 0.68 }));
      for (const [fx, fy, fz, col] of [[0.82, 1.36, 1.60, 0xbe123c], [0.88, 1.42, 1.70, 0x7e22ce], [0.78, 1.32, 1.76, 0x9f1239]]) {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), mat(col, 0.85, { flatShading: true }));
        fl.position.set(fx, fy, fz);
        g.add(fl);
      }
      // Cream wall-mounted lampshade above console (IMG_5465 top-left!)
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 14, 1, true), mat(0xf5ebd6, 0.7, { side: THREE.DoubleSide, emissive: new THREE.Color(0xffdfa0), emissiveIntensity: 0.45 }));
      shade.position.set(0.84, 2.02, 2.05);
      const feather = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), whiteMatteMat);
      feather.position.set(0.85, 1.38, 2.22);
      g.add(shade, feather);
      // 3) Taller white shoe cabinet ("zapatero") + lit miniature Christmas house (az = 3.12 — IMG_5465!)
      addBox(0.36, 1.14, 1.02, 0.85, 0.57, 3.12, whiteGlossMat, true);
      addBox(0.26, 0.30, 0.34, 0.86, 1.29, 3.14, mat(0xfff4d6, 0.5, { emissive: new THREE.Color(0xffd27d), emissiveIntensity: 0.65 }));

      // RIGHT WALL PROPS: Intercom near front door + White radiator & hanging coats past kitchen doorway (IMG_5465 right!)
      addBox(0.05, 0.22, 0.09, -1.01, 1.48, 0.36, whiteMatteMat);
      addBox(0.12, 0.66, 0.92, -0.96, 0.44, 3.78, whiteGlossMat); // white radiator
      for (const [cz, col] of [[3.45, 0x1e3a5f], [3.75, 0x1f242b], [4.05, 0xa39382]]) {
        addBox(0.11, 0.82, 0.22, -0.96, 1.52, cz, mat(col, 0.86));
      }

      // END OF ENTRY HALL (az = 5.20): Wide doorway + White 3-pane frosted-glass door SWUNG OPEN into Study (IMG_5465 & IMG_5469!)
      addWall(-1.14, -0.66, 5.16, 5.26, wallWarmMat);
      addWall(0.66, 1.14, 5.16, 5.26, wallWarmMat);
      addWall(-1.14, 1.14, 5.16, 5.26, wallWarmMat, H - 2.28, 2.28);
      // Open 3-pane frosted-glass door leaf swung cleanly +82 deg into Study on the left (exact IMG_5469 left!)
      const gp = new THREE.Group();
      gp.position.set(0.62, 0, 5.26);
      gp.rotation.y = 1.42; // swung wide open into Study so walkway is 100% clear!
      const stL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.24, 0.045), whiteMatteMat);
      stL.position.set(-0.05, 1.12, 0);
      const stR = stL.clone();
      stR.position.x = -1.15;
      const gPane = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.06, 0.016), frostedMat);
      gPane.position.set(-0.60, 1.12, 0);
      gp.add(stL, stR, gPane);
      for (const ry of [0.06, 0.76, 1.48, 2.18]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.10, 0.045), whiteMatteMat);
        rail.position.set(-0.60, ry, 0);
        gp.add(rail);
      }
      g.add(gp);

      const hallLight = new THREE.PointLight(0xfff2d6, 1.7, 8.5, 1.5);
      hallLight.position.set(0, 2.75, 2.6);
      g.add(hallLight);
    }

    // =========================================================================
    // 4. SPACIOUS TURQUOISE-TILED BATHROOM (3.50m x 3.00m — ax = 1.10..4.60, az = 2.20..5.20)
    // =========================================================================
    {
      addWall(1.10, 4.62, 2.16, 2.24, turquoiseTileMat, 2.25);
      addWall(1.10, 4.62, 2.16, 2.24, ceilWhiteMat, H - 2.25, 2.25);
      addWall(1.10, 4.62, 5.16, 5.24, turquoiseTileMat, 2.25);
      addWall(1.10, 4.62, 5.16, 5.24, ceilWhiteMat, H - 2.25, 2.25);
      addWall(4.54, 4.64, 2.16, 5.24, turquoiseTileMat, 2.25);
      addWall(4.54, 4.64, 2.16, 5.24, ceilWhiteMat, H - 2.25, 2.25);

      // White 3-drawer vanity + sink + white diamond-lattice mirror + LED bar (well spaced!)
      addBox(1.05, 0.86, 0.52, 2.00, 0.43, 4.86, whiteGlossMat, true);
      addBox(1.10, 0.05, 0.54, 2.00, 0.88, 4.86, whiteGlossMat);
      addBox(0.92, 0.72, 0.04, 2.00, 1.66, 5.12, whiteGlossMat);
      addBox(0.74, 0.54, 0.05, 2.00, 1.66, 5.10, mirrorMat);
      addBox(0.96, 0.04, 0.06, 2.00, 2.08, 5.08, ledMat);

      // White WC & bidet spaced cleanly along turquoise wall
      addBox(0.40, 0.44, 0.54, 2.95, 0.22, 4.84, whiteGlossMat);
      addBox(0.40, 0.42, 0.18, 2.95, 0.64, 5.02, whiteGlossMat);
      addBox(0.38, 0.40, 0.50, 3.62, 0.20, 4.86, whiteGlossMat);

      // Walk-in frosted-glass shower enclosure at far end (ax = 4.05..4.54)
      addBox(0.04, 2.12, 1.65, 3.98, 1.06, 3.05, frostedMat);
      addBox(0.55, 2.12, 0.04, 4.26, 1.06, 3.86, frostedMat);

      // White slatted shelf + plant on front wall (az = 2.48)
      addBox(0.78, 0.98, 0.38, 2.35, 0.49, 2.46, whiteMatteMat);
      const bPlant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat(0x3a7d34, 0.9));
      bPlant.position.set(2.50, 1.12, 2.46);
      g.add(bPlant);

      const bathLight = new THREE.PointLight(0xeef9ff, 1.7, 7.5, 1.4);
      bathLight.position.set(2.7, 2.75, 3.7);
      g.add(bathLight);
    }

    // =========================================================================
    // 5. SPACIOUS STUDY ROOM (5.70m x 6.40m — ax = -1.10..+4.60, az = 5.20..11.60 — exact IMG_5469!)
    // =========================================================================
    {
      addWall(1.10, 4.62, 5.16, 5.24, wallLightMat);
      addWall(4.54, 4.64, 5.16, 13.84, wallLightMat);
      addWall(-1.10, 4.64, 13.76, 13.86, wallLightMat);

      // DIVIDING PARTITION WALL BETWEEN STUDY & LIVING ROOM (ax = -1.10, az = 5.20..13.80 — exact IMG_5469!)
      // Wide 2.90m white-framed archway at az = 5.45..8.35 + solid TV/chest partition wall at az = 8.35..13.80!
      addWall(-1.16, -1.02, 5.20, 5.45, whiteMatteMat);
      addWall(-1.16, -1.02, 8.35, 13.82, wallLightMat);
      addWall(-1.16, -1.02, 5.45, 8.35, whiteMatteMat, H - 2.48, 2.48); // archway header beam
      // Beige pleated accordion curtain tucked on right post + hanging 3D RED PAPER STAR in archway! (IMG_5469!)
      addBox(0.16, 2.46, 0.28, -1.09, 1.23, 5.62, mat(0xc8bfb0, 0.9));
      const archStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), redMat);
      archStar.position.set(-1.09, 2.22, 6.90);
      archStar.scale.set(0.35, 1.15, 1.15);
      g.add(archStar);

      // Modern round white ceiling fan/lamp in center of Study ceiling (IMG_5469 top!)
      const cFan = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 20), ledMat);
      cFan.position.set(1.85, H - 0.12, 8.40);
      g.add(cFan);

      // Tall white folding wall-bed ("cama abatible blanca" with oak handle bar) along left wall behind open glass door! (IMG_5469 left!)
      addBox(0.48, 2.28, 2.25, 4.28, 1.14, 6.75, whiteMatteMat, true);
      addBox(0.06, 0.05, 0.65, 4.02, 1.92, 6.75, oakLightMat);
      // Small white side drawer stand next to folding bed (IMG_5469 far left!)
      addBox(0.38, 0.68, 0.48, 4.32, 0.34, 8.35, whiteGlossMat);

      // White 5-drawer chest ("cómoda blanca") against the Study side of the dividing partition wall + grey round pet cushion! (IMG_5469 center!)
      addBox(0.52, 1.22, 0.78, -0.74, 0.61, 9.35, whiteGlossMat, true);
      const greyPad = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 16), mat(0x9ca3af, 0.95));
      greyPad.position.set(-0.15, 0.06, 8.85);
      g.add(greyPad);

      // Back corner white dresser + warm glowing cream table lamp + white study desk + monitor + chair + sheer curtains! (IMG_5469 background!)
      addBox(0.86, 1.10, 0.50, 3.65, 0.55, 11.20, whiteGlossMat, true);
      const cLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 14), mat(0xfef3c7, 0.5, { emissive: new THREE.Color(0xffd27d), emissiveIntensity: 0.7 }));
      cLamp.position.set(3.80, 1.38, 11.18);
      g.add(cLamp);
      addBox(1.28, 0.05, 0.72, 1.95, 0.76, 10.55, whiteGlossMat, true);
      for (const [lx, lz] of [[1.36, 10.24], [2.54, 10.24], [1.36, 10.86], [2.54, 10.86]]) {
        addBox(0.05, 0.75, 0.05, lx, 0.375, lz, whiteMatteMat);
      }
      addBox(0.58, 0.36, 0.04, 1.95, 1.00, 10.75, blackMat); // study PC monitor
      addBox(0.48, 0.46, 0.48, 1.95, 0.45, 9.90, mat(0x3b4048, 0.82));
      addBox(1.90, 2.65, 0.12, 1.95, 1.38, 11.46, mat(0xf8f8f5, 0.9, { transparent: true, opacity: 0.85 }));

      const studyLight = new THREE.PointLight(0xfff8eb, 1.8, 11.0, 1.4);
      studyLight.position.set(1.85, 2.72, 8.40);
      g.add(studyLight);
    }

    // =========================================================================
    // 6. EXPANSIVE OPEN-PLAN KITCHEN + DINING + GRAND LIVING ROOM (IMG_5466, 5467, 5468, 5470, 5471!)
    // =========================================================================
    {
      // Kitchen North wall (az = 1.25), Kitchen West wall (ax = -5.70, az = 1.20..7.10), step-out to ax = -6.80 at az = 7.10,
      // Bedroom pocket doorway at ax = -6.80, az = 9.55..10.75 (100% clear of neighboring yellow building 6802812!),
      // Living Sofa Wall at ax = -6.80, az = 10.75..13.80, and South Terrace Wall at az = 13.80!
      addWall(-5.74, -1.10, 1.20, 1.30, wallLightMat);
      addWall(-5.74, -5.64, 1.20, 7.12, wallLightMat);
      addWall(-6.84, -5.64, 7.05, 7.18, wallLightMat);
      addWall(-6.84, -6.74, 7.12, 9.55, wallLightMat);                 // wall right of pocket doorway (backs Laundry)
      addWall(-6.84, -6.74, 9.55, 10.75, wallLightMat, H - 2.30, 2.30); // header over bedroom pocket doorway!
      addWall(-6.84, -6.74, 10.75, 13.84, wallLightMat);               // LONG CLEAN SOFA WALL (IMG_5467 & IMG_5468!)
      // South Terrace Wall (az = 13.80) with WIDE 2.40m BALCONY SLIDING DOOR at ax = -3.95..-1.55!
      addWall(-1.55, -1.05, 13.76, 13.86, wallLightMat);
      addWall(-6.84, -3.95, 13.76, 13.86, wallLightMat);
      addWall(-3.95, -1.55, 13.76, 13.86, wallLightMat, H - 2.38, 2.38);
      addBox(1.20, 2.34, 0.05, -3.35, 1.17, 13.78, frostedMat);
      addBox(2.44, 0.09, 0.12, -2.75, 2.36, 13.76, whiteGlossMat);
      addBox(1.65, 2.75, 0.16, -4.68, 1.42, 13.62, mat(0xf7f6f1, 0.92));

      // --- A) AMERICAN KITCHEN (ax = -5.64..-1.10, az = 1.30..5.00 — entered via pocket door at ax=-1.10, az=1.35..2.75!) ---
      const kCabMat = mat(0xdfd5be, 0.45); // warm sand-beige wood-grain cabinets (IMG_5466, 5468, 5471!)
      const kTopMat = mat(0xb2b0a9, 0.40); // speckled grey granite countertop
      // North wall (on RIGHT when entering from Entry Hall in IMG_5466!): Tall oven column + sink + square window + red 3D star!
      addBox(0.86, 2.36, 0.66, -1.85, 1.18, 1.66, kCabMat, true);     // tall oven column
      addBox(0.68, 0.60, 0.06, -1.85, 1.22, 2.00, blackMat);          // built-in stainless/black oven
      addBox(2.75, 0.90, 0.66, -3.65, 0.45, 1.66, kCabMat, true);     // sink lower cabinets
      addBox(2.78, 0.05, 0.68, -3.65, 0.92, 1.66, kTopMat);
      addBox(0.72, 0.04, 0.44, -3.45, 0.95, 1.66, steelMat);          // stainless sink
      addBox(1.02, 1.05, 0.08, -3.45, 1.72, 1.34, whiteGlossMat);     // white kitchen window frame
      addBox(0.84, 0.88, 0.10, -3.45, 1.72, 1.34, frostedMat);
      const kStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), redMat);
      kStar.position.set(-3.45, 2.48, 1.38);                          // red 3D star above kitchen window! (IMG_5468 & 5471!)
      kStar.scale.set(1.1, 1.1, 0.3);
      g.add(kStar);

      // West wall (straight ahead in IMG_5466 & IMG_5471!): L-shaped granite counter + induction cooktop + coffee maker + upper beige cabinets!
      addBox(0.66, 0.90, 3.35, -5.30, 0.45, 3.65, kCabMat, true);
      addBox(0.68, 0.05, 3.38, -5.30, 0.92, 3.65, kTopMat);
      addBox(0.52, 0.03, 0.72, -5.28, 0.95, 4.15, blackMat);          // black glass induction cooktop
      addBox(0.28, 0.32, 0.26, -5.34, 1.10, 2.75, blackMat);          // espresso coffee machine
      addBox(0.40, 0.92, 3.25, -5.43, 2.02, 3.65, kCabMat, true);     // upper horizontal-grain beige cabinets
      // Bright linear LED ceiling light bar over kitchen (IMG_5466 & IMG_5468!)
      addBox(0.20, 0.05, 1.85, -3.35, H - 0.04, 3.10, ledMat);

      // Kitchen Peninsula Breakfast Bar separating Kitchen from Dining Table (az = 4.85, ax = -3.65..-1.25 — IMG_5468!)
      // Leaves a generous 2.0m wide open walkway on the right (ax = -5.65..-3.65)!
      addBox(2.36, 0.90, 0.72, -2.45, 0.45, 4.85, kCabMat, true);
      addBox(2.42, 0.05, 0.78, -2.45, 0.92, 4.85, kTopMat);
      addBox(0.30, 0.22, 0.20, -1.65, 1.05, 4.82, blackMat);          // black/stainless toaster (IMG_5468 right!)
      addBox(0.20, 0.26, 0.20, -2.05, 1.07, 4.85, whiteGlossMat);     // white kettle
      addBox(0.12, 0.30, 0.12, -3.20, 1.09, 4.85, whiteMatteMat);     // paper towel roll

      // --- B) DINING AREA RIGHT IN FRONT OF PENINSULA (ax = -2.55, az = 6.25 — exact IMG_5468!) ---
      // Plenty of breathing room (~1.8m+ clear walkways on all sides!)
      addBox(1.80, 0.06, 1.02, -2.55, 0.76, 6.28, whiteMatteMat, true);
      addBox(1.86, 0.26, 1.08, -2.55, 0.65, 6.28, mat(0xf3f4ef, 0.88)); // white leaf-patterned tablecloth drape
      for (const [lx, lz] of [[-3.32, 5.86], [-1.78, 5.86], [-3.32, 6.70], [-1.78, 6.70]]) {
        addBox(0.06, 0.74, 0.06, lx, 0.37, lz, whiteGlossMat);
      }
      for (const cx of [-3.00, -2.10]) {
        addBox(0.46, 0.46, 0.44, cx, 0.23, 5.62, whiteGlossMat);      // white chairs tucked between table & peninsula (IMG_5468!)
      }

      // --- C) GRAND LIVING ROOM (ax = -6.80..-1.10, az = 7.20..13.80 — exact IMG_5467, 5469, 5470!) ---
      // 1) TV AGAINST DIVIDING PARTITION WALL (ax = -1.52, az = 12.10, facing -ax toward the sofa across 4.6m of open floor!)
      addBox(0.54, 0.46, 1.75, -1.46, 0.23, 12.10, oakLightMat, true);
      addBox(0.06, 0.86, 1.54, -1.46, 0.94, 12.10, blackMat, true);
      addBox(0.07, 0.80, 1.48, -1.47, 0.94, 12.10, mat(0x2563eb, 0.22, { emissive: new THREE.Color(0x1d4ed8), emissiveIntensity: 0.38 }));
      const wireStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), mat(0x52525b, 0.4, { wireframe: true }));
      wireStar.position.set(-1.22, 1.88, 11.95);
      g.add(wireStar);

      // Plush beige dog bed + stainless dog bowl near TV console
      const dogBed = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.20, 18), mat(0xd8cbb8, 0.95));
      dogBed.position.set(-1.95, 0.10, 10.45);
      const dogBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.07, 14), steelMat);
      dogBowl.position.set(-2.75, 0.035, 10.95);
      g.add(dogBed, dogBowl);

      // 2) SOFA WALL ON OPPOSITE SIDE (ax = -6.74, az = 10.85..13.80, facing +ax directly at the TV!)
      const creamFabricMat = mat(0xf0e9dc, 0.92);
      const pinkCushMat = mat(0xd68a98, 0.9);
      const brownFabricMat = mat(0x583e33, 0.9);

      // Brown plush armchair near sheer balcony curtains + round oak coffee table
      addBox(0.92, 0.44, 0.88, -6.12, 0.22, 13.18, brownFabricMat, true);
      addBox(0.24, 0.94, 0.88, -6.48, 0.47, 13.18, brownFabricMat);
      const cTable = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 18), oakLightMat);
      cTable.position.set(-5.32, 0.48, 12.90);
      g.add(cTable);
      addBox(0.05, 0.46, 0.05, -5.32, 0.23, 12.90, oakLightMat);

      // White split AC unit high above brown armchair on back wall
      addBox(0.98, 0.28, 0.24, -6.05, 2.66, 13.60, whiteGlossMat);

      // Long 2.10m cream-covered 3-seater sofa along ax = -6.22 (az = 10.95..12.85) + pink cushions + grey blanket + brown dog ramp!
      addBox(0.96, 0.44, 2.05, -6.22, 0.22, 11.95, creamFabricMat, true);
      addBox(0.24, 0.92, 2.05, -6.58, 0.46, 11.95, creamFabricMat);
      addBox(0.96, 0.62, 0.22, -6.22, 0.31, 10.98, mat(0x7c858e, 0.92));
      addBox(0.96, 0.62, 0.22, -6.22, 0.31, 12.90, creamFabricMat);
      for (const cz of [11.35, 11.95, 12.55]) {
        addBox(0.16, 0.38, 0.40, -6.02, 0.60, cz, pinkCushMat);
      }
      const dRamp = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.42), brownFabricMat);
      dRamp.position.set(-5.36, 0.22, 12.55);
      dRamp.rotation.z = 0.38;
      g.add(dRamp);

      // Two long oak photo shelves above sofa with framed photos & trailing green ivy
      addBox(0.20, 0.05, 1.05, -6.62, 1.78, 12.48, oakLightMat);
      addBox(0.20, 0.05, 1.08, -6.62, 1.72, 11.35, oakLightMat);
      addBox(0.14, 0.46, 0.14, -6.60, 1.62, 13.00, mat(0x2f6829, 0.92));
      for (const fz of [11.15, 11.55, 12.30, 12.68]) {
        addBox(0.04, 0.26, 0.22, -6.60, 1.90, fz, whiteGlossMat);
      }

      // 3) DECORATED CHRISTMAS TREE cleanly tucked beside the sofa & bedroom pocket door (zero clipping!)
      {
        const treeG = new THREE.Group();
        treeG.position.set(-6.15, 0, 11.08);
        const pineMat = mat(0x1e5b2d, 0.92, { flatShading: true });
        for (const [ty, r, h] of [[0.52, 0.46, 0.70], [0.94, 0.35, 0.62], [1.30, 0.23, 0.50]]) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), pineMat);
          cone.position.y = ty;
          treeG.add(cone);
        }
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.12, 0),
          mat(0xfacc15, 0.3, { emissive: new THREE.Color(0xfde047), emissiveIntensity: 0.95 })
        );
        star.position.y = 1.64;
        treeG.add(star);
        for (let b = 0; b < 12; b++) {
          const ang = b * 1.85;
          const by = 0.42 + (b / 12) * 0.92;
          const br = 0.38 - (b / 12) * 0.22;
          const bauble = new THREE.Mesh(
            new THREE.SphereGeometry(0.04, 8, 8),
            mat(b % 2 === 0 ? 0xdc2626 : 0xfacc15, 0.25, { emissive: new THREE.Color(b % 2 === 0 ? 0xef4444 : 0xfde047), emissiveIntensity: 0.5 })
          );
          bauble.position.set(Math.cos(ang) * br, by, Math.sin(ang) * br);
          treeG.add(bauble);
        }
        g.add(treeG);
      }

      const livLight = new THREE.PointLight(0xfff7e8, 2.3, 15.0, 1.35);
      livLight.position.set(-3.8, 2.80, 11.2);
      const kitLight = new THREE.PointLight(0xffffff, 1.9, 11.0, 1.4);
      kitLight.position.set(-3.4, 2.80, 3.2);
      g.add(livLight, kitLight);
    }

    // =========================================================================
    // 7. 33 m² OUTDOOR RED-TILE TERRACE IN REAL BLOCK COURTYARD (ax = -6.80..-0.80, az = 13.80..19.25)
    // =========================================================================
    {
      const parapetMat = mat(0xf0eee9, 0.86);
      const plantGreenMat = mat(0x3f7331, 0.92, { flatShading: true });
      addWall(-6.84, -0.76, 19.16, 19.28, parapetMat, 1.18);
      addWall(-0.88, -0.76, 13.80, 19.28, parapetMat, 1.18);
      addWall(-6.84, -6.72, 13.80, 19.28, parapetMat, 1.18);

      for (const px of [-5.40, -3.80, -2.20]) {
        addBox(1.10, 0.44, 0.44, px, 0.22, 18.84, mat(0xc2beb6, 0.88));
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), plantGreenMat);
        bush.position.set(px, 0.68, 18.84);
        bush.scale.set(1.25, 1.1, 0.9);
        g.add(bush);
      }
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.42, 10), mat(0xa8553b, 0.88));
      pot.position.set(-1.55, 0.21, 16.50);
      const oTr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 6), woodDarkMat);
      oTr.position.set(-1.55, 0.82, 16.50);
      const oCr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.50, 1), mat(0x5b7a4a, 0.92, { flatShading: true }));
      oCr.position.set(-1.55, 1.42, 16.50);
      g.add(pot, oTr, oCr);

      const patioMat = mat(0x7c8288, 0.65);
      addBox(1.75, 0.06, 1.02, -3.45, 0.75, 16.35, patioMat, true);
      for (const [cx, cz] of [[-4.00, 15.65], [-2.90, 15.65], [-4.00, 17.05], [-2.90, 17.05]]) {
        addBox(0.48, 0.45, 0.48, cx, 0.225, cz, patioMat);
      }
      addBox(0.95, 1.02, 0.62, -5.85, 0.51, 18.40, mat(0x3a4046, 0.75));
      addBox(0.74, 0.36, 1.85, -5.95, 0.18, 15.80, mat(0x475569, 0.82));
    }

    // =========================================================================
    // 8. NIGHT ZONE (100% CLEAR OF YELLOW BUILDING 6802812!):
    //    Step straight through pocket door (ax = -6.80, az = 9.55..10.75, facing -ax WEST):
    //    - STRAIGHT AHEAD (-ax): TU HABITACIÓN (ax = -12.00..-8.10, az = 9.50..13.55 — louvered oak wardrobe straight ahead!)
    //    - RIGHT (-az): Auto-opening frosted-glass door -> LAVADERO / GALERÍA (ax = -11.40..-6.80, az = 7.08..9.50!)
    //    - LEFT (+az): White door with pink/red Christmas stocking -> DORMITORIO DOBLE (ax = -12.00..-6.85, az = 13.55..17.30!)
    // =========================================================================
    {
      // White sliding pocket door frame at ax = -6.78, az = 9.55..10.75 (IMG_5474!)
      addBox(0.14, 2.30, 0.08, -6.78, 1.15, 9.55, whiteMatteMat);
      addBox(0.14, 2.30, 0.08, -6.78, 1.15, 10.75, whiteMatteMat);
      addBox(0.05, 2.26, 0.16, -6.78, 1.13, 9.64, whiteGlossMat);
      // Little white plastic tray in the corner next to the frosted laundry door (IMG_5475!)
      addBox(0.42, 0.04, 0.42, -7.85, 0.02, 9.75, whiteMatteMat);

      // AUTO-OPENING FULL-HEIGHT WHITE FROSTED-GLASS LAUNDRY DOOR ON THE RIGHT (az = 9.52, ax = -7.95..-6.88 — IMG_5475 & 5478!)
      {
        const lPivot = new THREE.Group();
        lPivot.position.set(-7.92, 0, 9.52);
        const lFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.10, 0.05), whiteGlossMat);
        lFrameTop.position.set(0.52, 2.20, 0);
        const lFrameBot = lFrameTop.clone();
        lFrameBot.position.y = 0.08;
        const lFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.22, 0.05), whiteGlossMat);
        lFrameL.position.set(0.05, 1.11, 0);
        const lFrameR = lFrameL.clone();
        lFrameR.position.x = 0.99;
        const lGlass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.04, 0.02), frostedMat);
        lGlass.position.set(0.52, 1.14, 0);
        const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), whiteGlossMat);
        lHandle.position.set(0.90, 1.06, 0.04);
        lPivot.add(lFrameTop, lFrameBot, lFrameL, lFrameR, lGlass, lHandle);
        g.add(lPivot);
        this.laundryDoorPivot = lPivot;
        const [lwx, lwz] = this._aptToWorld(-7.40, 9.52);
        this.laundryDoorWorldPos = new THREE.Vector3(lwx, this.bldgOrigin.baseY + this.floorY, lwz);
      }

      // OPEN WHITE PANELED DOOR STRAIGHT AHEAD INTO USER'S BEDROOM (ax = -8.10, az = 9.65..10.72, green stocking on handle — IMG_5474..5476!)
      {
        const uDoor = new THREE.Group();
        uDoor.position.set(-8.10, 0, 10.70);
        uDoor.rotation.y = -0.22; // swung wide open inward into Tu Habitación!
        const dLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.00, 2.22, 0.045), whiteGlossMat);
        dLeaf.position.set(-0.50, 1.11, 0);
        const dHandle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.08), steelMat);
        dHandle.position.set(-0.88, 1.06, -0.04);
        const greenSock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.06), mat(0x166534, 0.85));
        greenSock.position.set(-0.88, 0.86, -0.05);
        uDoor.add(dLeaf, dHandle, greenSock);
        g.add(uDoor);
      }

      // --- A) LAUNDRY GALLERY PATIO ON THE RIGHT (ax = -11.40..-6.80, az = 7.08..9.52 — exact IMG_5478 & IMG_5479!) ---
      addWall(-11.44, -6.78, 7.06, 7.16, wallLightMat);
      addWall(-11.44, -11.34, 7.06, 9.54, wallLightMat);
      addWall(-11.44, -8.00, 9.48, 9.58, wallLightMat);
      // Hanging geometric white ironing board + backpack on right entry wall (ax = -6.88, az = 8.45 — IMG_5478!)
      addBox(0.05, 0.38, 0.95, -6.88, 1.48, 8.45, mat(0xf4f4f0, 0.78));
      addBox(0.14, 0.44, 0.32, -6.92, 1.72, 7.65, mat(0x1e293b, 0.85));
      // Mint-green woven laundry hamper + small white folding stool (IMG_5478!)
      addBox(0.46, 0.62, 0.36, -8.55, 0.31, 7.60, mat(0x88b8ad, 0.75), true);
      addBox(0.34, 0.40, 0.34, -8.00, 0.20, 7.48, whiteMatteMat);
      // Long row of white plastic storage cabinets with grey horizontal handles along wall (IMG_5478 & IMG_5479!)
      addBox(2.45, 1.28, 0.48, -9.65, 0.64, 9.22, whiteMatteMat, true);
      for (const hx of [-10.45, -9.65, -8.85]) {
        addBox(0.32, 0.04, 0.04, hx, 1.04, 8.96, mat(0x94a3b8, 0.5));
      }
      // Large grey wall-mounted boiler ("caldera") + red hanging apron/bag beneath + mop bucket! (IMG_5479 right!)
      addBox(0.56, 0.86, 0.36, -9.35, 1.92, 7.36, mat(0xcbd5e1, 0.45));
      addBox(0.28, 0.65, 0.06, -9.35, 1.08, 7.26, redMat);
      const mopBkt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 10), whiteMatteMat);
      mopBkt.position.set(-9.95, 0.12, 7.55);
      g.add(mopBkt);
      // Far end: White fridge/freezer + stacked white washing machine & dryer! (IMG_5479 background!)
      addBox(0.68, 1.62, 0.68, -10.95, 0.81, 8.80, whiteGlossMat, true);
      addBox(0.68, 0.88, 0.68, -10.95, 0.44, 7.85, whiteGlossMat, true);
      addBox(0.68, 0.88, 0.68, -10.95, 1.32, 7.85, whiteGlossMat, true);
      for (const dy of [0.46, 1.34]) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), blackMat);
        drum.rotation.z = Math.PI / 2;
        drum.position.set(-10.59, dy, 7.85);
        g.add(drum);
      }
      const launLight = new THREE.PointLight(0xfff1dc, 1.5, 7.5, 1.5);
      launLight.position.set(-9.2, 2.55, 8.3);
      g.add(launLight);

      // --- B) USER'S SPACIOUS BEDROOM STRAIGHT AHEAD (3.95m x 4.05m — ax = -12.00..-8.10, az = 9.50..13.55 — exact IMG_5477!) ---
      addWall(-12.04, -11.94, 9.50, 13.58, wallLightMat);
      addWall(-8.16, -8.06, 10.75, 13.55, wallLightMat);
      addWall(-12.04, -8.06, 13.50, 13.60, wallLightMat);

      // Modern black/chrome circular LED ceiling fan-lamp (IMG_5477 top!)
      const fanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), blackMat);
      fanRod.position.set(-10.05, H - 0.18, 11.55);
      const fanBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 20), blackMat);
      fanBody.position.set(-10.05, H - 0.40, 11.55);
      const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 20), ledMat);
      fanRing.position.set(-10.05, H - 0.44, 11.55);
      g.add(fanRod, fanBody, fanRing);

      // Floor-to-ceiling 3-door light-oak LOUVERED wardrobe on LEFT wall (az = 13.20, facing -az, visible straight from pocket door!) + RED SANTA HAT!
      const louverMat = new THREE.MeshStandardMaterial({
        map: this._createLouveredOakTexture(),
        roughness: 0.62,
      });
      addBox(1.72, 2.52, 0.60, -9.15, 1.26, 13.18, louverMat, true);
      const sHat = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), redMat);
      sHat.position.set(-10.00, 2.30, 12.88);
      g.add(sHat);
      // Framed turquoise Barça jersey + FC Barcelona scarf + white 5-drawer chest with oak top!
      addBox(0.46, 0.62, 0.04, -10.22, 1.98, 13.45, mat(0x2dd4bf, 0.7));
      addBox(0.14, 0.78, 0.05, -10.18, 1.56, 13.44, mat(0x1d4ed8, 0.8));
      addBox(0.14, 0.38, 0.06, -10.18, 1.56, 13.43, redMat);
      addBox(0.62, 0.96, 0.46, -10.35, 0.48, 13.24, whiteGlossMat, true);
      addBox(0.64, 0.04, 0.48, -10.35, 0.98, 13.24, oakLightMat);

      // Black metal open clothes rack ("burro negro") + upper shelf with 2 B&W portraits & orange sports car + black/white/blue hoodies + corner TV!
      addBox(1.18, 1.68, 0.46, -11.25, 0.84, 13.16, blackMat);
      addBox(1.18, 0.04, 0.32, -11.25, 1.72, 13.26, blackMat);
      addBox(0.24, 0.09, 0.12, -11.25, 1.79, 13.26, mat(0xf97316, 0.35));
      for (const px of [-11.55, -10.95]) {
        addBox(0.24, 0.30, 0.03, px, 1.94, 13.46, blackMat);
      }
      for (const [hx, col] of [[-11.66, 0x18181b], [-11.46, 0xf8fafc], [-11.26, 0x1e293b], [-11.06, 0x2563eb], [-10.86, 0x0f172a]]) {
        addBox(0.13, 0.82, 0.36, hx, 1.15, 13.16, mat(col, 0.85));
      }
      addBox(0.05, 0.42, 0.66, -11.88, 1.56, 12.65, blackMat);

      // Spacious low bed along far back wall (ax = -11.15, az = 11.15) with white fitted sheet, bunched black duvet & black laptop + CLAPPERBOARD shelf!
      addBox(1.48, 0.42, 2.08, -11.15, 0.21, 11.25, whiteMatteMat, true);
      addBox(1.38, 0.24, 1.55, -11.20, 0.48, 11.45, mat(0x1b1e24, 0.92));
      addBox(0.24, 0.03, 0.32, -10.95, 0.45, 10.95, blackMat);
      addBox(0.22, 0.05, 1.32, -11.82, 1.72, 11.25, blackMat);
      addBox(0.04, 0.24, 0.28, -11.82, 1.86, 11.62, new THREE.MeshStandardMaterial({ map: this._createClapperboardTexture(), roughness: 0.45 }));
      addBox(0.04, 0.30, 0.24, -11.82, 1.89, 11.18, mat(0xd6cfc4, 0.7));
      addBox(0.14, 0.42, 0.14, -11.80, 1.62, 10.72, mat(0x2f6829, 0.92));

      // White-framed bedroom window looking onto the laundry patio (az = 9.58, ax = -11.35 — IMG_5477 right!)
      addBox(0.86, 1.35, 0.08, -11.35, 1.62, 9.58, whiteGlossMat);
      addBox(0.72, 1.18, 0.10, -11.35, 1.62, 9.58, frostedMat);

      // WIDE BLACK GAMING / PC DESK on RIGHT wall (az = 9.95) + lush Kentia palm + glowing candle + red can + ultrawide monitor + black ergonomic mesh chair + CROSS-SHAPED 5 MIRRORS!
      addBox(1.68, 0.05, 0.74, -9.85, 0.76, 9.96, blackMat, true);
      addBox(0.68, 0.75, 0.06, -9.06, 0.375, 9.96, blackMat);
      addBox(0.68, 0.75, 0.06, -10.64, 0.375, 9.96, blackMat);
      addBox(0.78, 0.42, 0.05, -10.02, 1.05, 9.74, blackMat);
      addBox(0.74, 0.38, 0.06, -10.02, 1.05, 9.75, mat(0x38bdf8, 0.2, { emissive: new THREE.Color(0x0284c7), emissiveIntensity: 0.5 }));
      addBox(0.08, 0.12, 0.08, -10.48, 0.84, 9.98, mat(0xfffbeb, 0.4, { emissive: new THREE.Color(0xfbbf24), emissiveIntensity: 1.6 }));
      const redCan = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 10), redMat);
      redCan.position.set(-9.18, 0.88, 10.18);
      const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mat(0x2f7a32, 0.9, { flatShading: true }));
      palm.position.set(-9.25, 0.98, 9.88);
      palm.scale.set(1.3, 0.88, 1.3);
      g.add(redCan, palm);
      addBox(0.56, 0.10, 0.56, -9.78, 0.48, 10.68, blackMat, true);
      addBox(0.54, 0.84, 0.10, -9.78, 0.92, 10.92, blackMat);
      addBox(0.08, 0.46, 0.08, -9.78, 0.23, 10.68, blackMat);
      // Iconic CROSS-SHAPED 5 square decorative mirrors above the gaming desk! (IMG_5477 right!)
      for (const [mx, my] of [[-9.82, 1.62], [-9.36, 1.62], [-10.28, 1.62], [-9.82, 2.08], [-9.82, 1.16]]) {
        addBox(0.42, 0.42, 0.03, mx, my, 9.60, mirrorMat);
      }
      const bedLight = new THREE.PointLight(0xfff6e8, 2.0, 10.5, 1.35);
      bedLight.position.set(-10.05, 2.52, 11.55);
      g.add(bedLight);

      // --- C) SPACIOUS DOUBLE BEDROOM ON THE LEFT (ax = -12.00..-6.85, az = 13.55..17.30 — IMG_5474 & IMG_5476!) ---
      addWall(-6.88, -6.78, 13.55, 17.34, wallLightMat);
      addWall(-12.04, -11.94, 13.55, 17.34, wallLightMat);
      addWall(-12.04, -6.78, 17.24, 17.34, wallLightMat);
      // Pink/red Christmas stocking hanging on the Double Bedroom doorway!
      addBox(0.06, 0.36, 0.18, -8.04, 1.08, 13.40, mat(0xbe185d, 0.78));
      addBox(1.85, 0.50, 2.10, -9.75, 0.25, 16.00, whiteMatteMat, true);
      for (const px of [-10.35, -9.75, -9.15]) {
        addBox(0.40, 0.52, 0.03, px, 1.66, 17.20, whiteGlossMat);
        addBox(0.32, 0.44, 0.04, px, 1.66, 17.19, mat(0x334155, 0.6));
      }
      addBox(0.50, 0.54, 0.46, -8.55, 0.27, 16.70, whiteGlossMat);
      addBox(0.54, 1.72, 0.06, -7.80, 0.86, 17.10, mirrorMat);
      addBox(0.52, 0.88, 1.35, -11.62, 0.44, 15.05, whiteGlossMat);
      const dblLight = new THREE.PointLight(0xffeed8, 1.5, 9.0, 1.5);
      dblLight.position.set(-9.5, 2.72, 15.4);
      g.add(dblLight);
    }

    // =========================================================================
    // 9. SPACIOUS, SNAG-FREE PERIMETER COLLIDERS (all interior doorways wide open!)
    // =========================================================================
    if (this.collision) {
      const addAptCol = (id, ax0, ax1, az0, az1) => {
        this.collision.addPolyCollider(id, [
          this._aptToWorld(ax0, az0),
          this._aptToWorld(ax1, az0),
          this._aptToWorld(ax1, az1),
          this._aptToWorld(ax0, az1),
        ]);
      };
      addAptCol('apt_left_bath_study', 4.54, 4.85, 2.15, 13.88);
      addAptCol('apt_front_bath', 1.10, 4.65, 1.95, 2.24);
      addAptCol('apt_back_study', -1.55, 4.65, 13.76, 14.06);
      addAptCol('apt_terrace_east', -0.88, -0.58, 13.80, 19.32);
      addAptCol('apt_terrace_south', -6.88, -0.65, 19.16, 19.48);
      addAptCol('apt_front_kit', -5.78, -1.10, 0.98, 1.30);
      addAptCol('apt_west_kit', -5.95, -5.64, 1.15, 7.12);
      addAptCol('apt_north_laundry', -11.50, -6.78, 6.82, 7.16);
      addAptCol('apt_west_laundry', -11.68, -11.34, 7.06, 9.55);
      addAptCol('apt_west_bedrooms', -12.28, -11.94, 9.50, 17.38);
      addAptCol('apt_south_dbl', -12.08, -6.78, 17.24, 17.56);
      // Key interior partition walls (leaving wide 1.2m–2.9m doorways & archways!):
      addAptCol('apt_study_living_tv_wall', -1.20, -1.00, 8.35, 13.80);
      addAptCol('apt_balcony_right_wall', -6.80, -3.95, 13.74, 13.90);
      addAptCol('apt_living_sofa_wall', -6.86, -6.72, 10.75, 13.82);
      addAptCol('apt_living_laundry_wall', -6.86, -6.72, 7.12, 9.55);
    }
  }

  /**
   * Auto-opens the 1º 1ª front door AND the frosted-glass laundry gallery door smoothly when you approach!
   */
  update(playerPos) {
    if (!playerPos) return;
    if (this.entryDoorPivot && this.entryDoorWorldPos) {
      const d = Math.hypot(playerPos.x - this.entryDoorWorldPos.x, playerPos.z - this.entryDoorWorldPos.z);
      const target = d < 2.1 && Math.abs(playerPos.y - this.entryDoorWorldPos.y) < 1.5 ? -1.52 : 0;
      this.entryDoorAngle += (target - this.entryDoorAngle) * 0.14;
      this.entryDoorPivot.rotation.y = this.entryDoorAngle;
    }
    if (this.laundryDoorPivot && this.laundryDoorWorldPos) {
      const d = Math.hypot(playerPos.x - this.laundryDoorWorldPos.x, playerPos.z - this.laundryDoorWorldPos.z);
      const target = d < 2.0 && Math.abs(playerPos.y - this.laundryDoorWorldPos.y) < 1.5 ? 1.48 : 0;
      this.laundryDoorAngle += (target - this.laundryDoorAngle) * 0.14;
      this.laundryDoorPivot.rotation.y = this.laundryDoorAngle;
    }
  }

  isInsideApartment(rx, lz, curY) {
    if (curY < this.bldgOrigin.baseY + 2.85) return false;
    const ax = rx - this.anchorRx;
    const az = lz - this.anchorLz;
    return ax >= -12.10 && ax <= 4.70 && az >= -0.25 && az <= 19.35;
  }

  _createParquetTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const tones = ['#6a523e', '#5d4736', '#745b46', '#564131', '#674e3b'];
    const plankH = 32;
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 64;
      for (let col = -1; col < 3; col++) {
        ctx.fillStyle = tones[(r * 3 + col + 5) % tones.length];
        ctx.fillRect(col * 128 + off, r * plankH, 126, plankH - 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createTileTexture(baseHex, groutHex, repX, repY) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = groutHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = baseHex;
    for (let y = 0; y < 128; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createLouveredOakTexture() {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c89e64';
    ctx.fillRect(0, 0, 192, 256);
    // 3 vertical wardrobe doors with crisp horizontal wooden louver slats (exact IMG_5475 & IMG_5477!)
    for (let d = 0; d < 3; d++) {
      const x0 = d * 64;
      ctx.strokeStyle = '#8b6536';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 2, 2, 60, 252);
      ctx.fillStyle = '#9c733e';
      for (let y = 10; y < 248; y += 7) {
        ctx.fillRect(x0 + 8, y, 48, 2);
      }
      // Mid horizontal split + small round oak door knob
      ctx.fillStyle = '#8b6536';
      ctx.fillRect(x0 + 2, 74, 60, 4);
      ctx.fillStyle = '#a87d44';
      ctx.beginPath();
      ctx.arc(x0 + 52, 146, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createClapperboardTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 128, 112);
    // White diagonal clapper stripes on top bar
    ctx.fillStyle = '#f8fafc';
    for (let x = 0; x < 128; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 12, 0);
      ctx.lineTo(x + 4, 24); ctx.lineTo(x - 8, 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 32, 116, 72);
    ctx.fillRect(14, 48, 100, 3);
    ctx.fillRect(14, 68, 100, 3);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
