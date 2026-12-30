import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of the entire La Torreta · Sala Polivalent · Camp de Futbol Municipal
 * district in Montmeló (matched to Google Earth aerial & 6 real Street View photos):
 * - LA TORRETA ENTRANCE (17 Carrer de Santiago Rusiñol):
 *   Iconic octagonal ochre 2-story gatehouse with clay-tile roof & white eaves, curved Catalan river-stone
 *   retaining wall with red-brick cap, sloped entrance ramp, ochre stone gate pillars, "JARDINS DE LA TORRETA"
 *   stone wall sign, giant leafy entrance tree, vine pergola, 5 recycling bins + bright orange clothes bin,
 *   crosswalk, and towering slender Italian cypresses!
 * - JARDINS DE LA TORRETA & SEMICIRCULAR AMPHITHEATER:
 *   Terraced green lawns, winding tan park paths, umbrella stone pines, 5-tier semicircular stone amphitheater
 *   wrapped by the iconic rustic woven-branch/reed privacy fence at the Vial de Ronda roundabout + yellow
 *   "Vial de Ronda" street sign!
 * - SALA POLIVALENT DE LA TORRETA:
 *   Signature faceted origami white metallic roof overhanging sleek dark-grey concrete walls & double-height
 *   corner glass entrance windows overlooking Vial de Ronda and the gardens.
 * - CAMP DE FUTBOL MUNICIPAL DE MONTMELÓ (104.6m x 62.8m flat pad at y = -4.85m):
 *   Artificial turf with crisp white 11-a-side + yellow 7-a-side markings, 2 white goals with nets,
 *   4 tall stadium floodlight towers, high ball-stop perimeter netting, NE red-trimmed sideline wall,
 *   massive cyclopaean grey boulder retaining wall ("muro de escollera") along Vial de Ronda, NW sandy
 *   warm-up pitch + white perimeter wall, and the iconic ivy-draped arched clubhouse on Carrer Folch i Torres!
 */
export class TorretaFootballBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;

    // Exact football pitch orthogonal frame (from OSM pitch polygon):
    // Center: (218.3, 290.4), length = 104.6m along +U (SE), width = 62.8m along +V (SW)
    this.fcx = 218.3;
    this.fcz = 290.4;
    this.fux = 0.8495;
    this.fuz = 0.5276;
    this.fvx = -0.5276;
    this.fvz = 0.8495;
    this.pitchAngle = Math.atan2(-this.fuz, this.fux); // local +X = +U (SE), local +Z = +V (SW)
    this.padY = terrainSystem && terrainSystem.footballPadY !== undefined ? terrainSystem.footballPadY : -4.85;

    this.lampBulbs = [];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  toPitchWorld(u, v) {
    return [
      this.fcx + this.fux * u + this.fvx * v,
      this.fcz + this.fuz * u + this.fvz * v,
    ];
  }

  _addPolyCollider(id, pts) {
    if (!this.collision) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const c = { id, p: pts, bb: [minX, minZ, maxX, maxZ] };
    this.collision.buildings.push(c);
    const cs = this.collision.cellSize;
    for (let gx = Math.floor(minX / cs); gx <= Math.floor(maxX / cs); gx++) {
      for (let gz = Math.floor(minZ / cs); gz <= Math.floor(maxZ / cs); gz++) {
        const key = `${gx},${gz}`;
        let bucket = this.collision.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.collision.grid.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }

  build() {
    this._buildLaTorretaGatehouseAndEntrance();
    this._buildJardinsAndAmphitheater();
    this._buildSalaPolivalentHero();
    this._buildCampDeFutbolAndBoulderWall();
    this._buildFolchITorresIvyClubhouseAndParking();
  }

  // =========================================================================
  // 1. LA TORRETA OCTAGONAL GATEHOUSE, RIVER-STONE WALL, RAMP & BINS (Photos 2 & 3!)
  // =========================================================================
  _buildLaTorretaGatehouseAndEntrance() {
    const mat = (c, r = 0.86, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const ochreMat = mat(0xcfb47b, 0.85);
    const ochreTrimMat = mat(0xe3d6b8, 0.82);
    const roofTileMat = mat(0xab5539, 0.86);
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: this._createRiverStoneTexture(),
      roughness: 0.94,
    });
    const brickCapMat = mat(0xa8553b, 0.88);
    const concreteMat = mat(0xb8b5ae, 0.88);
    const darkBlueMat = mat(0x1e2c3e, 0.55);
    const whiteMat = mat(0xf4f6f8, 0.6);
    const ironMat = mat(0x1f2429, 0.5, { metalness: 0.55 });
    const trunkMat = mat(0x5c4635, 0.95);
    const leafMat = mat(0x45732e, 0.92, { flatShading: true });

    // A) Iconic Octagonal Yellow-Ochre 2-Story Gatehouse perched above the curved river-stone wall!
    //    Positioned snug to the left (-V) against the river-stone wall & vine pergola (u = -82.2, v = -45.0)
    //    so there is a wide, open walkable entrance through the black iron gate between the gatehouse & planter island!
    {
      const [gx, gz] = this.toPitchWorld(-82.2, -45.0);
      const baseY = this._h(gx, gz);
      const house = new THREE.Group();
      house.position.set(gx, baseY + 1.45, gz);
      house.rotation.y = this.pitchAngle; // local +X = +U (SE), local +Z = +V (SW)

      // Rotate octagons by PI/8 so flat walls face exact -U (street door), +V (La Torreta black gate), +U, -V!
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.62, 4.82, 3.4, 8), stoneWallMat);
      plinth.rotation.y = Math.PI / 8;
      plinth.position.y = -1.7;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.42, 6.3, 8), ochreMat);
      body.rotation.y = Math.PI / 8;
      body.position.y = 3.15;
      body.castShadow = true;
      body.receiveShadow = true;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(4.52, 4.52, 0.22, 8), ochreTrimMat);
      belt.rotation.y = Math.PI / 8;
      belt.position.y = 3.2;
      const eave = new THREE.Mesh(new THREE.CylinderGeometry(4.88, 4.58, 0.36, 8), ochreTrimMat);
      eave.rotation.y = Math.PI / 8;
      eave.position.y = 6.35;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.12, 2.25, 8), roofTileMat);
      roof.rotation.y = Math.PI / 8;
      roof.position.y = 7.62;
      roof.castShadow = true;
      house.add(plinth, body, belt, eave, roof);

      // Street-facing (-X / WNW) dark-blue glazed double door + stainless handrail + white-framed upper windows!
      const apothem = 4.05;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 2.1), darkBlueMat);
      door.position.set(-apothem, 1.15, 0);
      const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 8), mat(0xd1d5db, 0.35, { metalness: 0.7 }));
      railBar.rotation.x = Math.PI / 2;
      railBar.position.set(-apothem - 0.55, 0.95, 0);
      const swLowWinF = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.18), whiteMat);
      swLowWinF.position.set(-1.3, 1.55, apothem - 0.12);
      const swLowWinG = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.88, 0.22), darkBlueMat);
      swLowWinG.position.set(-1.3, 1.55, apothem - 0.1);
      house.add(door, railBar, swLowWinF, swLowWinG);

      for (const faceAng of [Math.PI, Math.PI * 0.75, Math.PI * 1.25]) {
        const wg = new THREE.Group();
        wg.rotation.y = faceAng;
        const uFrame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.52, 1.05), whiteMat);
        uFrame.position.set(apothem, 4.72, 0);
        const uGlass = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.3, 0.84), darkBlueMat);
        uGlass.position.set(apothem + 0.01, 4.72, 0);
        wg.add(uFrame, uGlass);
        house.add(wg);
      }

      // 6 grey granite steps + low brick-capped cheek wall climbing directly up to the WNW dark-blue door!
      const stepMat = mat(0xaeb0a8, 0.86);
      for (let s = 0; s < 6; s++) {
        const stH = (s + 1) * 0.23;
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.46, stH + 0.6, 2.45), stepMat);
        st.position.set(-apothem - 2.65 + s * 0.44, -1.45 + (stH - 0.6) * 0.5 + 0.3, 0);
        st.castShadow = true;
        st.receiveShadow = true;
        house.add(st);
      }
      const cheekWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.1, 0.38), stoneWallMat);
      cheekWall.position.set(-apothem - 1.8, -0.85, -1.4);
      const cheekCap = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 0.46), brickCapMat);
      cheekCap.position.set(-apothem - 1.8, 0.24, -1.4);
      house.add(cheekWall, cheekCap);

      // Lush vine-covered pergola hugging the North-East (-Z) terrace behind the octagonal gatehouse
      const pergola = new THREE.Group();
      pergola.position.set(2.0, 0.1, -6.2);
      for (const pz of [-3.2, 0, 3.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.8, 8), ochreMat);
        p.position.set(0, 1.4, pz);
        pergola.add(p);
      }
      const vineCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 9.0), mat(0x3a6427, 0.94, { flatShading: true }));
      vineCanopy.position.set(0, 3.2, 0);
      vineCanopy.castShadow = true;
      pergola.add(vineCanopy);
      house.add(pergola);

      this.scene.add(house);

      // Collider tightly wrapping the moved octagonal gatehouse (leaving v = -40.5..-34.0 completely walkable!)
      this._addPolyCollider('torreta_octagonal_gatehouse', [
        this.toPitchWorld(-86.4, -49.2),
        this.toPitchWorld(-78.0, -49.2),
        this.toPitchWorld(-78.0, -40.85),
        this.toPitchWorld(-86.4, -40.85),
      ]);
    }

    // B) Curved Catalan River-Stone Retaining Wall with Red-Brick Cap along Carrer de Santiago Rusiñol (Photos 2, 3 & 6!)
    {
      const pts = [
        this.toPitchWorld(-91.8, -46.5),
        this.toPitchWorld(-87.0, -49.4),
        [174.5, 203.2],
        [183.5, 198.5],
        [193.5, 193.5],
      ];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const len = Math.hypot(x1 - x0, z1 - z0);
        const yaw = Math.atan2(-(z1 - z0), x1 - x0);
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const my = this._h(mx, mz);
        const wH = i === 0 ? 1.15 : 2.25;
        const wg = new THREE.Group();
        wg.position.set(mx, my, mz);
        wg.rotation.y = yaw;
        const w = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, wH + 0.8, 0.52), stoneWallMat);
        w.position.y = wH * 0.5 - 0.35;
        w.castShadow = true;
        w.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.24, 0.15, 0.62), brickCapMat);
        cap.position.y = wH + 0.08;
        wg.add(w, cap);
        this.scene.add(wg);
      }
    }

    // C) UNIFIED, GAP-FREE SHARED ENTRANCE AT 2 CARRER FOLCH I TORRAS + CONTINUOUS SEPARATION WALL + OPEN WHITE STADIUM GATE!
    //    All built in the exact (u, v) pitch frame so every wall, gate, ramp, and island locks together with 0.00m gaps:
    //    - v = -37.7 .. -33.7: La Torreta pedestrian ramp + black iron vertical-bar gate FLUSH against octagonal gatehouse!
    //    - v = -33.7 .. -29.3: Grey concrete planter island (2 white meter doors, "LA TORRETA" signboard, spreading cedar tree)!
    //    - v = -36.8 (u = -83.4 -> -54.3): CONTINUOUS WHITE SEPARATION WALL separating La Torreta from Camp de Futbol!
    //    - v = -29.3 .. -23.1: OPEN WHITE DOUBLE-LEAF STADIUM GATE ("portón blanco abierto") onto the reddish concourse!
    //    - v = -23.1 -> +6.2: Continuous gap-free white perimeter wall + mesh fence along Carrer Folch i Torres to clubhouse!
    {
      const helperDrapedPatch = (u0, u1, v0, v1, nu, nv, material, yOff = 0.08) => {
        const positions = [];
        const uvs = [];
        const indices = [];
        for (let j = 0; j <= nv; j++) {
          const tv = j / nv;
          const v = v0 + (v1 - v0) * tv;
          for (let i = 0; i <= nu; i++) {
            const tu = i / nu;
            const u = u0 + (u1 - u0) * tu;
            const [wx, wz] = this.toPitchWorld(u, v);
            const wy = this._h(wx, wz) + yOff;
            positions.push(wx, wy, wz);
            uvs.push(tu, tv);
          }
        }
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i;
            const b = a + 1;
            const c = a + (nu + 1);
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, material);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      };

      const cobbleRampMat = mat(0x6b7075, 0.92);
      const terracottaPaverMat = mat(0xb87e6d, 0.9); // warm reddish-terracotta pavers (exact Photos 6, 8 & 9!)

      // 1) Ground-hugging cobble strip to gatehouse steps (v = -46.4..-43.4) + wide reddish pedestrian ramp through black iron gate (v = -43.4..-33.7)
      helperDrapedPatch(-93.8, -88.2, -46.4, -43.4, 6, 3, cobbleRampMat, 0.085);
      helperDrapedPatch(-93.8, -70.0, -43.4, -33.7, 16, 6, terracottaPaverMat, 0.08);

      // 2) Ground-hugging reddish-terracotta Camp de Futbol entrance driveway & full North/West stadium concourse! (Images 6, 8 & 9!)
      helperDrapedPatch(-93.2, -52.3, -36.8, -21.8, 22, 8, terracottaPaverMat, 0.09);
      helperDrapedPatch(-58.5, -52.3, -21.8, 7.2, 5, 14, terracottaPaverMat, 0.09);

      // Build entrance group in exact pitch frame at (fcx, padY, fcz) so (lx, lz) === (u, v)!
      const entG = new THREE.Group();
      entG.position.set(this.fcx, this.padY, this.fcz);
      entG.rotation.y = this.pitchAngle;

      const streetSurfaceY = (() => {
        const [sx, sz] = this.toPitchWorld(-92.0, -31.5);
        return this._h(sx, sz) - this.padY; // ~ +0.70m above padY (-4.85m)
      })();

      // 3) LA TORRETA WIDE-OPEN BLACK IRON VERTICAL-BAR GATE + TWIN OCHRE STONE PILLARS (u = -85.8, v = -40.5 .. -33.95!)
      //    Matches real photo: left ochre pillar flush against the moved yellow gatehouse, right ochre pillar against the planter island,
      //    and BOTH black iron gate leaves swung wide open inward so you can walk straight into Jardins de La Torreta!
      {
        const gateGroundY = (() => {
          const [gx, gz] = this.toPitchWorld(-85.8, -37.2);
          return this._h(gx, gz) - this.padY;
        })();
        const pilH = 3.85;
        // Left ochre stone gate pillar attached flush to SW corner of the yellow octagonal gatehouse (v = -40.45)
        const pilL = new THREE.Mesh(new THREE.BoxGeometry(0.76, pilH + 0.8, 0.76), ochreMat);
        pilL.position.set(-85.8, gateGroundY + pilH * 0.5 - 0.4, -40.45);
        pilL.castShadow = true;
        pilL.receiveShadow = true;
        const pCapL = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.22, 0.94), ochreTrimMat);
        pCapL.position.set(-85.8, gateGroundY + pilH + 0.08, -40.45);
        // Right ochre stone gate pillar flush against planter island & separation wall (v = -33.95)
        const pilR = pilL.clone();
        pilR.position.z = -33.95;
        const pCapR = pCapL.clone();
        pCapR.position.z = -33.95;
        // Glass notice vitrine + blue house number "2" plaque on front (-U) face of right ochre pillar
        const vitrine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.52), whiteMat);
        vitrine.position.set(-86.21, gateGroundY + 1.55, -33.95);
        const numTile = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.22), mat(0x1d4ed8, 0.45));
        numTile.position.set(-86.21, gateGroundY + 2.22, -33.95);
        entG.add(pilL, pCapL, pilR, pCapR, vitrine, numTile);

        // BOTH black iron vertical-bar gate leaves SWUNG WIDE OPEN INWARD (+U) leaving a ~5.2m walkable entrance!
        const buildBlackIronLeaf = (leafW) => {
          const lf = new THREE.Group();
          const kick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, leafW), ironMat);
          kick.position.set(0, 0.34, leafW * 0.5);
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, leafW), ironMat);
          topBar.position.set(0, 2.42, leafW * 0.5);
          const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, leafW), ironMat);
          midBar.position.set(0, 1.88, leafW * 0.5);
          lf.add(kick, topBar, midBar);
          for (let bz = 0.08; bz <= leafW - 0.06; bz += 0.16) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 2.48, 0.032), ironMat);
            bar.position.set(0, 1.26, bz);
            lf.add(bar);
          }
          return lf;
        };
        const blackLeafL = buildBlackIronLeaf(2.35);
        blackLeafL.position.set(-85.8, gateGroundY + 0.02, -40.05);
        blackLeafL.rotation.y = -1.42; // swung open ~81 deg inward (+U) alongside the yellow gatehouse!
        const blackLeafR = buildBlackIronLeaf(2.35);
        blackLeafR.position.set(-85.8, gateGroundY + 0.02, -34.35);
        blackLeafR.rotation.y = Math.PI - 1.42; // swung open ~81 deg inward (+U) alongside the right ochre pillar!
        entG.add(blackLeafL, blackLeafR);
      }

      // 4) CENTER GREY CONCRETE PLANTER ISLAND (u = -92.4 .. -83.4, v = -33.7 .. -29.3 — exact Photo 6!)
      {
        const uC = -87.9, vC = -31.5, lenU = 9.0, widV = 4.4;
        const topY = streetSurfaceY + 1.82; // ~ +2.52m above padY (1.82m tall at street nose, zero floating!)
        const botY = -0.9;
        const islandH = topY - botY;
        const island = new THREE.Mesh(new THREE.BoxGeometry(lenU, islandH, widV), concreteMat);
        island.position.set(uC, (topY + botY) * 0.5, vC);
        island.castShadow = true;
        island.receiveShadow = true;
        const islandCap = new THREE.Mesh(new THREE.BoxGeometry(lenU + 0.22, 0.14, widV + 0.22), mat(0xd4d1ca, 0.82));
        islandCap.position.set(uC, topY + 0.07, vC);
        entG.add(island, islandCap);

        // 2 white utility meter doors + blue "e' entorn sense fum" sign on street-facing WNW face (u = -92.42)
        for (const mv of [-31.55, -30.75]) {
          const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.66, 0.44), whiteMat);
          mBox.position.set(-92.42, streetSurfaceY + 0.78, mv);
          entG.add(mBox);
        }
        const blueSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.38), mat(0x2563eb, 0.48));
        blueSign.position.set(-92.42, streetSurfaceY + 1.32, -32.55);
        entG.add(blueSign);

        // Clipped dark-green bushes crowning the planter island + "LA TORRETA · centre cultural de montmeló" signboard!
        for (let bu = -91.4; bu <= -84.4; bu += 1.4) {
          for (const bv of [-32.6, -30.4]) {
            const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), mat(0x2f5422, 0.94, { flatShading: true }));
            b.position.set(bu, topY + 0.36, bv);
            b.scale.set(1.15, 0.62, 1.15);
            entG.add(b);
          }
        }
        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.76, 3.35),
          new THREE.MeshStandardMaterial({ map: this._createTorretaSignTexture(), roughness: 0.45 })
        );
        signBoard.position.set(-91.1, topY + 1.15, vC);
        const signLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), ironMat);
        signLegL.position.set(-91.1, topY + 0.52, vC - 1.15);
        const signLegR = signLegL.clone();
        signLegR.position.z = vC + 1.15;
        entG.add(signBoard, signLegL, signLegR);

        // Massive spreading cedar/shade tree rising cleanly out of the planter island
        const bigTr = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 5.2, 8), trunkMat);
        bigTr.position.set(-87.6, topY + 2.5, vC);
        bigTr.castShadow = true;
        const bigC1 = new THREE.Mesh(new THREE.IcosahedronGeometry(5.2, 1), leafMat);
        bigC1.position.set(-87.6, topY + 6.9, vC);
        bigC1.scale.set(1.25, 0.88, 1.25);
        bigC1.castShadow = true;
        const bigC2 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 1), leafMat);
        bigC2.position.set(-84.8, topY + 5.7, vC - 1.5);
        entG.add(bigTr, bigC1, bigC2);

        this._addPolyCollider('torreta_planter_island', [
          this.toPitchWorld(-92.5, -33.75),
          this.toPitchWorld(-83.3, -33.75),
          this.toPitchWorld(-83.3, -29.25),
          this.toPitchWorld(-92.5, -29.25),
        ]);
      }

      // Helper to build a solid terrain-grounded white masonry wall segment (with coping cap + optional top mesh fence & collider!)
      const sepWallMat = mat(0xf1efe8, 0.82);
      const sepCapMat = mat(0xd8cfc2, 0.8);
      const catchNetMat = new THREE.MeshStandardMaterial({
        map: this._createCatchNetTexture(),
        transparent: true,
        alphaTest: 0.1,
        roughness: 0.7,
        side: THREE.DoubleSide,
      });
      const fencePostMat = mat(0xe2e8f0, 0.45, { metalness: 0.4 });

      const addGroundedWhiteWallSeg = (id, u0, v0, u1, v1, topAboveGround = 2.45, fenceH = 0, addCol = true) => {
        const segLen = Math.hypot(u1 - u0, v1 - v0);
        const yaw = Math.atan2(-(v1 - v0), u1 - u0);
        const [wx0, wz0] = this.toPitchWorld(u0, v0);
        const [wx1, wz1] = this.toPitchWorld(u1, v1);
        const g0 = this._h(wx0, wz0) - this.padY;
        const g1 = this._h(wx1, wz1) - this.padY;
        const topY = Math.max(g0, g1) + topAboveGround;
        const botY = Math.min(g0, g1) - 1.1;
        const h = topY - botY;

        const wg = new THREE.Group();
        wg.position.set((u0 + u1) * 0.5, 0, (v0 + v1) * 0.5);
        wg.rotation.y = yaw;

        const body = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.36, h, 0.38), sepWallMat);
        body.position.y = (topY + botY) * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.44, 0.13, 0.48), sepCapMat);
        cap.position.y = topY + 0.065;
        wg.add(body, cap);

        if (fenceH > 0) {
          const fMesh = new THREE.Mesh(new THREE.PlaneGeometry(segLen, fenceH), catchNetMat);
          fMesh.position.y = topY + 0.13 + fenceH * 0.5;
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.045, 0.045), fencePostMat);
          topRail.position.y = topY + 0.13 + fenceH;
          wg.add(fMesh, topRail);
          const nPosts = Math.max(2, Math.round(segLen / 3.2));
          for (let p = 0; p <= nPosts; p++) {
            const px = -segLen * 0.5 + (segLen * p) / nPosts;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, fenceH + 0.15, 6), fencePostMat);
            post.position.set(px, topY + 0.13 + fenceH * 0.5, 0);
            wg.add(post);
          }
        }
        entG.add(wg);

        if (addCol) {
          const nx = -(v1 - v0) / segLen * 0.32;
          const nz = (u1 - u0) / segLen * 0.32;
          this._addPolyCollider(id, [
            this.toPitchWorld(u0 - nx, v0 - nz),
            this.toPitchWorld(u1 - nx, v1 - nz),
            this.toPitchWorld(u1 + nx, v1 + nz),
            this.toPitchWorld(u0 + nx, v0 + nz),
          ]);
        }
        return topY;
      };

      // 5) CONTINUOUS WHITE SEPARATION WALL BETWEEN LA TORRETA & CAMP DE FUTBOL (exact Images 8 & 9 + Photo 3!)
      //    Runs unbroken from inside the planter island / ochre gate pillar (-83.6, -31.5 -> -83.6, -33.85 -> -75.0, -36.8)
      //    leaving a generous ~5m wide walkable path through the open black iron gate into Jardins de La Torreta,
      //    then straight SE along v = -36.8 right into the NW corner of the 4-tier red grandstand (-54.3, -36.8)!
      addGroundedWhiteWallSeg('sep_torreta_futbol_1', -83.6, -31.5, -83.6, -33.85, 2.35, 0, true);
      addGroundedWhiteWallSeg('sep_torreta_futbol_2', -83.6, -33.85, -75.0, -36.8, 2.55, 0, true);
      addGroundedWhiteWallSeg('sep_torreta_futbol_3', -75.0, -36.8, -54.3, -36.8, 2.65, 0, true);

      // 6) OPEN WHITE DOUBLE-LEAF STADIUM GATE ("PORTÓN BLANCO ABIERTO") AT v = -29.3 .. -23.1, u = -89.4!
      //    Both 3.0m white metal leaves swung wide open (~80 deg inward +U) so you can see & walk straight into Camp de Futbol!
      {
        const whiteGateMat = mat(0xf3f4f1, 0.48, { metalness: 0.22 });
        const gateFrameMat = mat(0xe2e5e9, 0.42, { metalness: 0.35 });
        const goldTagMat = mat(0xd4b46a, 0.45, { metalness: 0.3 });
        const gateBaseY = (() => {
          const [gx, gz] = this.toPitchWorld(-89.4, -26.2);
          return this._h(gx, gz) - this.padY;
        })();

        const buildOpenWhiteGateLeaf = (leafW, isRight) => {
          const pivot = new THREE.Group();
          const zDir = isRight ? -1 : 1; // leaf extends from hinge toward center when closed
          const zMid = zDir * leafW * 0.5;
          const leafH = 2.28;
          // Main white steel sheet panel
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, leafH, leafW), whiteGateMat);
          panel.position.set(0, leafH * 0.5 + 0.08, zMid);
          panel.castShadow = true;
          panel.receiveShadow = true;
          // Crisp outer tubular steel frame + horizontal mid rail
          const topF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, leafW + 0.04), gateFrameMat);
          topF.position.set(0, leafH + 0.08, zMid);
          const botF = topF.clone();
          botF.position.y = 0.11;
          const midF = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, leafW), gateFrameMat);
          midF.position.set(0, leafH * 0.52, zMid);
          const leadPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, leafH + 0.06, 0.07), gateFrameMat);
          leadPost.position.set(0, leafH * 0.5 + 0.08, zDir * leafW);
          const hingePost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, leafH + 0.2, 8), gateFrameMat);
          hingePost.position.set(0, leafH * 0.5 + 0.05, 0);
          pivot.add(panel, topF, botF, midF, leadPost, hingePost);
          // Small rectangular brass/gold notice plate on right leaf (exact Photo 6!)
          if (isRight) {
            const tag = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.42), goldTagMat);
            tag.position.set(0, 1.58, zMid);
            pivot.add(tag);
          }
          return pivot;
        };

        // Left white gate leaf hinged flush against planter island SW wall (-89.4, -29.22) & swung open +82 deg inward (+U)!
        const openLeafL = buildOpenWhiteGateLeaf(2.98, false);
        openLeafL.position.set(-89.4, gateBaseY, -29.22);
        openLeafL.rotation.y = -1.43; // swings +Z leaf inward toward +X (+U)!

        // Right white gate leaf hinged flush against stadium corner pier (-89.4, -23.18) & swung open -78 deg inward (+U)!
        const openLeafR = buildOpenWhiteGateLeaf(2.98, true);
        openLeafR.position.set(-89.4, gateBaseY, -23.18);
        openLeafR.rotation.y = 1.36; // swings -Z leaf inward toward +X (+U)!

        entG.add(openLeafL, openLeafR);
      }

      // 7) CONTINUOUS GAP-FREE WHITE PERIMETER WALL + MESH FENCE ALONG CARRER FOLCH I TORRES (v = -23.1 -> +6.2 -> clubhouse!)
      {
        // Recessed entrance return wall from right gate hinge (-89.4, -23.1) out to sidewalk corner (-91.6, -23.1)
        const cornerTopY = addGroundedWhiteWallSeg('futbol_wall_return_n', -89.4, -23.1, -91.6, -23.1, 2.32, 1.35, true);
        // Main 30.5m white stadium perimeter wall along East sidewalk of Carrer Folch i Torres (broken into 3 smooth terrain-following spans!)
        addGroundedWhiteWallSeg('futbol_wall_folch_1', -91.6, -23.1, -88.8, -13.3, 2.32, 1.45, true);
        addGroundedWhiteWallSeg('futbol_wall_folch_2', -88.8, -13.3, -86.0, -3.5, 2.32, 1.45, true);
        addGroundedWhiteWallSeg('futbol_wall_folch_3', -86.0, -3.5, -83.2, 6.2, 2.32, 1.45, true);
        // South inward return wall (-83.2, +6.2 -> -71.8, +6.2) connecting 100% FLUSH into NW corner of ivy clubhouse terrace!
        addGroundedWhiteWallSeg('futbol_wall_return_s', -83.2, 6.2, -71.8, 6.2, 2.25, 1.35, true);

        // Street-facing "CAMP DE FUTBOL MUNICIPAL" plaque + "No Vehicles" sign + "No Parking" sign at (-91.6, -23.1..-17.5)! (Photos 2 & 6!)
        const plaqueY = cornerTopY - 0.85;
        const fbPlaque = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.54, 0.86),
          new THREE.MeshStandardMaterial({ map: this._createCampFutbolPlaqueTexture(), roughness: 0.45 })
        );
        fbPlaque.position.set(-91.84, plaqueY, -22.15);
        fbPlaque.rotation.y = -0.28; // parallel to Carrer Folch i Torres sidewalk!

        const poleMat = mat(0x9ca3af, 0.48, { metalness: 0.5 });
        const noVehPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.65, 8), poleMat);
        noVehPole.position.set(-92.05, cornerTopY - 1.0, -22.85);
        const noVehDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16), mat(0xdc2626, 0.45));
        noVehDisc.rotation.z = Math.PI / 2;
        noVehDisc.position.set(-92.05, cornerTopY + 0.12, -22.85);
        const noVehIn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), whiteMat);
        noVehIn.rotation.z = Math.PI / 2;
        noVehIn.position.set(-92.05, cornerTopY + 0.12, -22.85);

        // Blue & red "No Parking" street sign further right along the white wall (Photo 2 & Photo 6 right!)
        const noParkPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.65, 8), poleMat);
        noParkPole.position.set(-90.45, cornerTopY - 1.0, -17.6);
        const noParkRim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), mat(0xdc2626, 0.45));
        noParkRim.rotation.z = Math.PI / 2;
        noParkRim.position.set(-90.45, cornerTopY + 0.1, -17.6);
        const noParkBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), mat(0x1d4ed8, 0.45));
        noParkBlue.rotation.z = Math.PI / 2;
        noParkBlue.position.set(-90.45, cornerTopY + 0.1, -17.6);

        entG.add(fbPlaque, noVehPole, noVehDisc, noVehIn, noParkPole, noParkRim, noParkBlue);
      }

      this.scene.add(entG);

      // Zebra crosswalk across Carrer Folch i Torres right in front of the stadium wall (exact Photo 2 foreground!)
      const cwPaint = mat(0xf4f7fb, 0.65);
      for (let s = -2.4; s <= 2.4; s += 0.95) {
        const [cx, cz] = this.toPitchWorld(-97.5 + s * 0.95, -24.5 + s * 0.18);
        const st = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.4), cwPaint);
        st.rotation.x = -Math.PI / 2;
        st.rotation.z = this.pitchAngle - 0.28;
        st.position.set(cx, this._h(cx, cz) + 0.12, cz);
        this.scene.add(st);
      }
    }

    // Little rooftop Modernista turret on top of the historic salmon-pink Torreta villa (207, 227 — Photo 2 top-left!)
    {
      const vx = 213.5, vz = 223.0;
      const vy = this._h(vx, vz) + 6.8;
      const tur = new THREE.Group();
      tur.position.set(vx, vy, vz);
      tur.rotation.y = this.pitchAngle;
      const tb = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 3.4), mat(0xdc937c, 0.85));
      tb.position.y = 1.6;
      tb.castShadow = true;
      const tr = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.6, 4), roofTileMat);
      tr.rotation.y = Math.PI / 4;
      tr.position.y = 3.95;
      tur.add(tb, tr);
      this.scene.add(tur);
    }

    // D) 5 Curbside Recycling Containers + Bright ORANGE Clothes Bin ("Roba Amiga") + Zebra Crosswalk on Santiago Rusiñol (Photos 2 & 3!)
    {
      const binBodyMat = mat(0x646e78, 0.72);
      const lids = [0x94a3b8, 0x94a3b8, 0xeab308, 0x16a34a, 0x2563eb];
      for (let i = 0; i < 5; i++) {
        const bx = 171.0 + i * 1.65;
        const bz = 202.2 - i * 0.85;
        const bg = new THREE.Group();
        bg.position.set(bx, this._h(bx, bz) + 0.16, bz);
        bg.rotation.y = 0.48;
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 1.02), binBodyMat);
        b.position.y = 0.62;
        b.castShadow = true;
        const l = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 1.0), mat(lids[i], 0.6));
        l.position.y = 1.3;
        bg.add(b, l);
        this.scene.add(bg);
      }
      // Bright ORANGE clothes recycling container right in front (exact Photos 2 & 3!)
      const ox = 169.0, oz = 203.2;
      const og = new THREE.Group();
      og.position.set(ox, this._h(ox, oz) + 0.16, oz);
      og.rotation.y = 0.48;
      const ob = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.05, 1.15), mat(0xea580c, 0.55));
      ob.position.y = 1.02;
      ob.castShadow = true;
      og.add(ob);
      this.scene.add(og);

      // Zebra crosswalk across Carrer de Santiago Rusiñol right in front of the bins (Photo 3 foreground!)
      const whitePaint = mat(0xf4f7fb, 0.65);
      const cwG = new THREE.Group();
      cwG.position.set(162.0, this._h(162.0, 204.0) + 0.24, 204.0);
      cwG.rotation.y = 0.48;
      for (let z = -2.8; z <= 2.8; z += 1.05) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.52), whitePaint);
        st.rotation.x = -Math.PI / 2;
        st.position.set(0, 0, z);
        cwG.add(st);
      }
      this.scene.add(cwG);
    }

    // E) Iconic Tall Slender Italian Cypresses piercing the skyline behind La Torreta (Photos 2, 3, 4, 7!)
    const cypressMat = mat(0x284d22, 0.94, { flatShading: true });
    for (const [cx, cz, h] of [[186, 214, 15.5], [193, 222, 13.5], [228, 225, 14.5], [242, 216, 13.0]]) {
      const cy = this._h(cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6), trunkMat);
      tr.position.y = 1.1;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, h, 8), cypressMat);
      cone.position.y = 1.6 + h * 0.5;
      cone.castShadow = true;
      cg.add(tr, cone);
      this.scene.add(cg);
    }
  }

  // =========================================================================
  // 2. JARDINS DE LA TORRETA, SEMICIRCULAR AMPHITHEATER, REED FENCE & ROUNDABOUT (Photos 4 & 6!)
  // =========================================================================
  _buildJardinsAndAmphitheater() {
    const mat = (c, r = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const lawnMat = mat(0x528238, 0.96);
    const pathMat = mat(0xcab698, 0.94);
    const stoneStepMat = mat(0xa8a69e, 0.88);
    const reedFenceMat = new THREE.MeshStandardMaterial({
      map: this._createReedFenceTexture(),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const trunkMat = mat(0x634b38, 0.95);
    const pineLeafMat = mat(0x3f6b2c, 0.92, { flatShading: true });

    // A) Terraced green park lawns across Jardins de La Torreta (between Santiago Rusiñol, football field & amphitheater!)
    const lawnPoly = [
      [182, 198], [268, 174], [292, 190], [280, 232], [255, 256], [202, 224],
    ];
    const shape = new THREE.Shape();
    shape.moveTo(lawnPoly[0][0], -lawnPoly[0][1]);
    for (let i = 1; i < lawnPoly.length; i++) shape.lineTo(lawnPoly[i][0], -lawnPoly[i][1]);
    shape.closePath();
    const lGeo = new THREE.ShapeGeometry(shape);
    lGeo.rotateX(-Math.PI / 2);
    const lPos = lGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      lPos.setY(i, this._h(lPos.getX(i), lPos.getZ(i)) + 0.1);
    }
    lGeo.computeVertexNormals();
    const lawnMesh = new THREE.Mesh(lGeo, lawnMat);
    lawnMesh.receiveShadow = true;
    this.scene.add(lawnMesh);

    // Lush Mediterranean umbrella pines & shade trees across Jardins de La Torreta (Photo 4 & Photo 6!)
    for (const [tx, tz, sc, isPine] of [
      [218, 206, 1.35, true], [234, 212, 1.45, true], [244, 228, 1.5, true], [254, 240, 1.35, true],
      [196, 196, 1.25, false], [212, 190, 1.25, false], [228, 185, 1.2, false], [246, 180, 1.2, false],
      [262, 178, 1.15, false],
    ]) {
      const ty = this._h(tx, tz);
      const t = new THREE.Group();
      t.position.set(tx, ty, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * sc, 0.34 * sc, 5.2 * sc, 7), trunkMat);
      tr.position.y = 2.6 * sc;
      tr.castShadow = true;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4 * sc, 1), pineLeafMat);
      cr.position.y = 6.2 * sc;
      cr.scale.set(isPine ? 1.45 : 1.15, isPine ? 0.58 : 0.9, isPine ? 1.4 : 1.15);
      cr.castShadow = true;
      t.add(tr, cr);
      this.scene.add(t);
    }

    // B) Iconic Semicircular Stone Amphitheater & Rustic Woven-Branch Fence at the NE Corner (exact Photos 4 & 6!)
    {
      const ax = 281.0, az = 197.0;
      const ay = this._h(ax, az) + 0.14;
      const amp = new THREE.Group();
      amp.position.set(ax, ay, az);
      amp.rotation.y = 0.72; // faces NE toward the Vial de Ronda roundabout!

      // Circular tan paved amphitheater stage floor
      const stage = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 12.2, 0.32, 24), pathMat);
      stage.position.y = 0.16;
      stage.receiveShadow = true;
      amp.add(stage);

      // 5 Semicircular stepped stone amphitheater seating tiers rising on the South/West arc (Photo 4 & Photo 6!)
      for (let tier = 0; tier < 5; tier++) {
        const rIn = 10.6 + tier * 1.15;
        const rOut = rIn + 1.15;
        const h = (tier + 1) * 0.42;
        const arcShape = new THREE.Shape();
        const a0 = Math.PI * 0.15, a1 = Math.PI * 1.05;
        arcShape.absarc(0, 0, rOut, a0, a1, false);
        arcShape.absarc(0, 0, rIn, a1, a0, true);
        arcShape.closePath();
        const tGeo = new THREE.ExtrudeGeometry(arcShape, { depth: h, bevelEnabled: false });
        tGeo.rotateX(-Math.PI / 2);
        const tMesh = new THREE.Mesh(tGeo, stoneStepMat);
        tMesh.castShadow = true;
        tMesh.receiveShadow = true;
        amp.add(tMesh);
      }

      // Signature Rustic Woven-Branch / Reed Privacy Fence curving along the Vial de Ronda roundabout sidewalk (Photo 4!)
      const fencePts = 18;
      const fR = 13.8;
      for (let i = 0; i < fencePts; i++) {
        const a0 = -Math.PI * 0.92 + (Math.PI * 1.05 * i) / fencePts;
        const a1 = -Math.PI * 0.92 + (Math.PI * 1.05 * (i + 1)) / fencePts;
        const x0 = Math.cos(a0) * fR, z0 = Math.sin(a0) * fR;
        const x1 = Math.cos(a1) * fR, z1 = Math.sin(a1) * fR;
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const fSeg = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 1.55, 0.12), reedFenceMat);
        fSeg.position.set((x0 + x1) * 0.5, 0.78, (z0 + z1) * 0.5);
        fSeg.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
        fSeg.castShadow = true;
        amp.add(fSeg);
      }

      // Yellow/purple "Vial de Ronda" street sign & tall double-floodlight pole (exact Photo 4 left & center!)
      const poleMat = mat(0x6e7680, 0.45, { metalness: 0.6 });
      const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.5, 8), poleMat);
      signPole.position.set(13.2, 1.25, -8.8);
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.92, 0.06),
        new THREE.MeshStandardMaterial({ map: this._createVialDeRondaSignTexture(), roughness: 0.45 })
      );
      signBoard.position.set(13.2, 2.15, -8.8);
      signBoard.rotation.y = 0.5;
      const tallLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 11.5, 8), poleMat);
      tallLamp.position.set(11.5, 5.75, -2.5);
      const lampBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.35), poleMat);
      lampBar.position.set(11.5, 11.5, -2.5);
      amp.add(signPole, signBoard, tallLamp, lampBar);

      this.scene.add(amp);
    }

    // C) Vial de Ronda Roundabout Center Island (298, 174 — Photo 6 top-right!)
    {
      const rx = 298.5, rz = 173.5;
      const ry = this._h(rx, rz) + 0.18;
      const rb = new THREE.Group();
      rb.position.set(rx, ry, rz);
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.35, 24), mat(0xc4c0b8, 0.85));
      curb.position.y = 0.18;
      const center = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.4, 24), mat(0x9b8266, 0.95));
      center.position.y = 0.2;
      rb.add(curb, center);
      this.scene.add(rb);
    }
  }

  // =========================================================================
  // 3. HERO SALA POLIVALENT DE LA TORRETA (Faceted Origami White Roof — Photos 4, 5, 6!)
  // =========================================================================
  _buildSalaPolivalentHero() {
    const mat = (c, r = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // Exact aerial position: (279.0, 260.0), length 45m x width 22m, aligned along Vial de Ronda!
    const sx = 279.0, sz = 260.0;
    const baseY = this._h(sx, sz);
    const yaw = Math.atan2(44.0, -18.0); // aligns local +X along Vial de Ronda (NNE->SSW)!

    const hall = new THREE.Group();
    hall.position.set(sx, baseY, sz);
    hall.rotation.y = yaw;

    const L = 44.0;
    const W = 21.5;
    const wallH = 6.2;

    const wallMat = mat(0x7c828a, 0.86);     // sleek architectural grey concrete walls
    const darkTrimMat = mat(0x3a4048, 0.55, { metalness: 0.35 });
    const whiteRoofMat = mat(0xf2f1ec, 0.44, { metalness: 0.1, side: THREE.DoubleSide }); // unmistakable bright white faceted roof!
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2a3c4e,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.42,
    });
    this.lampBulbs.push(glassMat);

    // Underground foundation skirt + sleek concrete main body
    const found = new THREE.Mesh(new THREE.BoxGeometry(L, 3.0, W), darkTrimMat);
    found.position.y = -1.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(L - 1.2, wallH, W - 1.2), wallMat);
    body.position.y = wallH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    // Upper cantilevered dark-grey steel roof fascia overhang (exact Photos 4 & 5!)
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(L + 1.8, 0.65, W + 1.8), darkTrimMat);
    fascia.position.y = wallH + 0.28;
    fascia.castShadow = true;
    // Corner double-height glass foyer windows facing North toward the amphitheater (Photo 4!)
    const foyerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.25, wallH - 0.8, 12.0), glassMat);
    foyerGlass.position.set(L * 0.5 - 0.55, wallH * 0.5, 0);
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(10.0, wallH - 1.4, 0.25), glassMat);
    sideGlass.position.set(L * 0.5 - 6.0, wallH * 0.5 + 0.3, W * 0.5 - 0.55);
    hall.add(found, body, fascia, foyerGlass, sideGlass);

    // SIGNATURE FACETED ORIGAMI WHITE METALLIC ROOF (Photo 5 & Photo 6 aerial!)
    // Custom hipped diamond-ridge geometry peaking smoothly along the center spine!
    const hl = (L + 1.6) * 0.5;
    const hw = (W + 1.6) * 0.5;
    const rBase = wallH + 0.6;
    const rPeak = wallH + 4.4;
    const rMid = wallH + 3.2;
    const verts = [
      // Ridge spine (0=N peak, 1=center peak, 2=S peak)
      hl * 0.55, rMid, 0,
      0, rPeak, 0,
      -hl * 0.55, rMid, 0,
      // 4 eaves corners (3=NE, 4=SE, 5=SW, 6=NW) + 2 mid eaves (7=East mid, 8=West mid)
      hl, rBase, hw,
      -hl, rBase, hw,
      -hl, rBase, -hw,
      hl, rBase, -hw,
      0, rBase, hw,
      0, rBase, -hw,
    ];
    const rIdx = [
      // North gable facet (outward +Y/+X)
      0, 3, 6,
      // East slope facets (faceted origami triangulation, outward +Y/+Z!)
      0, 7, 3,  0, 1, 7,  1, 2, 7,  2, 4, 7,
      // South gable facet (outward +Y/-X)
      2, 5, 4,
      // West slope facets (outward +Y/-Z!)
      0, 6, 8,  0, 8, 1,  1, 8, 2,  2, 8, 5,
    ];
    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    roofGeo.setIndex(rIdx);
    roofGeo.computeVertexNormals();
    const roofMesh = new THREE.Mesh(roofGeo, whiteRoofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    hall.add(roofMesh);

    this.scene.add(hall);

    // Register Sala Polivalent footprint collider
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const rotPt = (lx, lz) => [sx + lx * c + lz * s, sz - lx * s + lz * c];
    this._addPolyCollider('sala_polivalent_montmelo', [
      rotPt(-L * 0.5, -W * 0.5),
      rotPt(L * 0.5, -W * 0.5),
      rotPt(L * 0.5, W * 0.5),
      rotPt(-L * 0.5, W * 0.5),
    ]);
  }

  // =========================================================================
  // 4. CAMP DE FUTBOL MUNICIPAL + BOULDER RETAINING WALL ("MURO DE ESCOLLERA") (Photos 5 & 6!)
  // =========================================================================
  _buildCampDeFutbolAndBoulderWall() {
    const mat = (c, r = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const pitchGroup = new THREE.Group();
    pitchGroup.position.set(this.fcx, this.padY, this.fcz);
    pitchGroup.rotation.y = this.pitchAngle;
    // Note: local +X = +U (SE along length 104.6m), local +Z = +V (SW along width 62.8m)

    const L = 104.6;
    const W = 62.8;

    // A) Flat concrete surround apron + Crisp FIFA Artificial Turf Football Pitch (white 11-a-side + yellow 7-a-side!)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(L + 8.0, 0.35, W + 8.0), mat(0x9ca09e, 0.9));
    apron.position.y = -0.05;
    apron.receiveShadow = true;
    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(L, W),
      new THREE.MeshStandardMaterial({ map: this._createFootballPitchTexture(), roughness: 0.9 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = 0.16;
    turf.receiveShadow = true;
    pitchGroup.add(apron, turf);

    // B) 2 White Full-Size Football Goals with Nets at both ends (x = ±49.0m!)
    const whiteMat = mat(0xf8fafc, 0.45);
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      transparent: true,
      opacity: 0.42,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    for (const dir of [-1, 1]) {
      const goal = new THREE.Group();
      goal.position.set(dir * 49.2, 0.16, 0);
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8), whiteMat);
      postL.position.set(0, 1.25, -3.66);
      const postR = postL.clone();
      postR.position.z = 3.66;
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.45, 8), whiteMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(0, 2.48, 0);
      const backNet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.45, 7.3), netMat);
      backNet.position.set(dir * 1.05, 1.24, 0);
      goal.add(postL, postR, crossbar, backNet);
      pitchGroup.add(goal);
    }

    // C) 4 Tall Stadium Floodlight Towers ("Torres de Focos") with Bright LED Banks! (Photos 2, 5, 6!)
    const towerMat = mat(0x94a3b8, 0.45, { metalness: 0.65 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfff5d6),
      emissiveIntensity: 0.35,
    });
    this.lampBulbs.push(ledMat);
    for (const [tx, tz] of [[-46, -34.2], [46, -34.2], [-46, 34.2], [46, 34.2]]) {
      const tg = new THREE.Group();
      tg.position.set(tx, 0.14, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 16.5, 8), towerMat);
      pole.position.y = 8.25;
      pole.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 0.45), towerMat);
      head.position.y = 16.6;
      head.rotation.x = tz > 0 ? -0.35 : 0.35;
      const lamps = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.05, 0.5), ledMat);
      lamps.position.y = 16.6;
      lamps.rotation.x = head.rotation.x;
      tg.add(pole, head, lamps);
      pitchGroup.add(tg);
    }

    // D) REAL STEPPED RED-TERRACOTTA GRANDSTAND ("Gradería Roja") + BLUE SEATS + CANTILEVERED CANOPY + STEEL RAILING! (Photos 1 & 2!)
    {
      const redTierMat = mat(0xcc5847, 0.84);
      const blueSeatMat = mat(0x2563eb, 0.55);
      const railMat = mat(0xcbd5e1, 0.35, { metalness: 0.72 });
      const canopyMat = mat(0x5c4b42, 0.65, { metalness: 0.35 });
      const lowConcMat = mat(0xbcbab2, 0.86);

      // 4 stepped red-terracotta concrete grandstand tiers running the full 106m NE sideline (exact Photo 2 top!)
      for (let tier = 0; tier < 4; tier++) {
        const tMesh = new THREE.Mesh(new THREE.BoxGeometry(L + 4.0, (tier + 1) * 0.48, 1.15), redTierMat);
        tMesh.position.set(0, (tier + 1) * 0.24 + 0.14, -W * 0.5 - 2.6 - tier * 1.1);
        tMesh.castShadow = true;
        tMesh.receiveShadow = true;
        pitchGroup.add(tMesh);
      }
      // Continuous white stadium back separation wall + stepped red cheek end-wall along the entire red grandstand (exact Images 8 & 9!)
      const grandBackWall = new THREE.Mesh(new THREE.BoxGeometry(L + 4.4, 3.4, 0.38), mat(0xf1efe8, 0.82));
      grandBackWall.position.set(0, 1.45, -W * 0.5 - 6.35);
      grandBackWall.castShadow = true;
      grandBackWall.receiveShadow = true;
      const grandNWEnd = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.75, 4.9), mat(0xf1efe8, 0.82));
      grandNWEnd.position.set(-L * 0.5 - 2.0, 1.45, -W * 0.5 - 4.1);
      const grandSEEnd = grandNWEnd.clone();
      grandSEEnd.position.x = L * 0.5 + 2.0;
      pitchGroup.add(grandBackWall, grandNWEnd, grandSEEnd);
      this._addPolyCollider('futbol_grandstand_back_sep_wall', [
        this.toPitchWorld(-L * 0.5 - 2.3, -W * 0.5 - 6.6),
        this.toPitchWorld(L * 0.5 + 2.3, -W * 0.5 - 6.6),
        this.toPitchWorld(L * 0.5 + 2.3, -W * 0.5 - 5.9),
        this.toPitchWorld(-L * 0.5 - 2.3, -W * 0.5 - 5.9),
      ]);
      // Rows of blue plastic stadium seats across the middle 50m of the red grandstand (Photo 2!)
      for (let tier = 1; tier <= 3; tier++) {
        const seatStrip = new THREE.Mesh(new THREE.BoxGeometry(48.0, 0.24, 0.42), blueSeatMat);
        seatStrip.position.set(0, tier * 0.48 + 0.3, -W * 0.5 - 2.6 - tier * 1.1);
        pitchGroup.add(seatStrip);
      }
      // Cantilevered corrugated metal grandstand roof canopy over the central 36m spectator section (Photo 1 top-left!)
      const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.22, 6.2), canopyMat);
      canopyRoof.position.set(0, 5.2, -W * 0.5 - 4.5);
      canopyRoof.rotation.x = -0.14;
      canopyRoof.castShadow = true;
      pitchGroup.add(canopyRoof);
      for (let px = -16; px <= 16; px += 8) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 5.2, 8), towerMat);
        col.position.set(px, 2.6, -W * 0.5 - 6.8);
        col.castShadow = true;
        pitchGroup.add(col);
      }
      // Iconic stainless-steel tubular spectator handrail along the entire NE sideline facing the pitch (Photo 1 foreground!)
      const topHandrail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, L + 2.0, 8), railMat);
      topHandrail.rotation.z = Math.PI / 2;
      topHandrail.position.set(0, 1.12, -W * 0.5 - 1.9);
      pitchGroup.add(topHandrail);
      for (let rx = -L * 0.5; rx <= L * 0.5; rx += 3.5) {
        const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6), railMat);
        rp.position.set(rx, 0.62, -W * 0.5 - 1.9);
        pitchGroup.add(rp);
      }

      // Low pale-grey concrete perimeter wall (~1.2m tall) enclosing the SE & SW ends behind the goals (exact Photo 1 background!)
      const seLowWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.25, W + 6.0), lowConcMat);
      seLowWall.position.set(L * 0.5 + 2.8, 0.72, 0);
      const swLowWall = new THREE.Mesh(new THREE.BoxGeometry(L + 6.0, 1.25, 0.35), lowConcMat);
      swLowWall.position.set(0, 0.72, W * 0.5 + 2.8);
      pitchGroup.add(seLowWall, swLowWall);

      // Team benches / glass dugouts along the SW sideline (Photo 2 bottom center!)
      for (const dx of [-10.0, 10.0]) {
        const dug = new THREE.Group();
        dug.position.set(dx, 0.16, W * 0.5 + 1.8);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 1.6), mat(0xe2e8f0, 0.45));
        roof.position.y = 2.15;
        const back = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.0, 0.12), mat(0x94a3b8, 0.35, { transparent: true, opacity: 0.55 }));
        back.position.set(0, 1.1, 0.75);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.42, 0.45), blueSeatMat);
        seat.position.set(0, 0.38, 0.3);
        dug.add(roof, back, seat);
        pitchGroup.add(dug);
      }

      // 2 white tubular 7-a-side mini goals tucked on the SW sideline (Photo 1 background & Photo 2!)
      for (const gx of [-22, 22]) {
        const mg = this._createTubularMiniGoal(4.8, 1.95, 1.25, whiteMat, netMat);
        mg.position.set(gx, 0.16, W * 0.5 + 1.3);
        mg.rotation.y = Math.PI; // open front facing the pitch (-Z)
        pitchGroup.add(mg);
      }

      // Lush wall of mature green trees lining the entire SW sideline bordering Piscines Municipals (Photo 1 right & Photo 2 bottom!)
      const swTreeMat = mat(0x3e6b2b, 0.92, { flatShading: true });
      const swTrunkMat = mat(0x5c4635, 0.95);
      for (let tx = -46; tx <= 46; tx += 9.5) {
        const tg = new THREE.Group();
        tg.position.set(tx, -0.4, W * 0.5 + 7.5 + ((Math.abs(tx) * 3) % 3));
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 5.5, 7), swTrunkMat);
        tr.position.y = 2.75;
        const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(4.6, 1), swTreeMat);
        cr.position.y = 7.4;
        cr.scale.set(1.2, 1.0, 1.1);
        cr.castShadow = true;
        tg.add(tr, cr);
        pitchGroup.add(tg);
      }
    }

    // Tall galvanized ball-stop mesh netting along the SE (Vial de Ronda) & SW & NW sides (exact Photo 5!)
    const catchNetMat = new THREE.MeshStandardMaterial({
      map: this._createCatchNetTexture(),
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const addCatchFence = (x0, z0, x1, z1, h = 6.5) => {
      const fLen = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      const fg = new THREE.Group();
      fg.position.set((x0 + x1) * 0.5, 0.14, (z0 + z1) * 0.5);
      fg.rotation.y = yaw;
      const net = new THREE.Mesh(new THREE.PlaneGeometry(fLen, h), catchNetMat);
      net.position.y = h * 0.5;
      fg.add(net);
      const posts = Math.max(2, Math.round(fLen / 6.5));
      for (let i = 0; i <= posts; i++) {
        const px = -fLen * 0.5 + (fLen * i) / posts;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h + 0.3, 6), towerMat);
        p.position.set(px, h * 0.5, 0);
        fg.add(p);
      }
      pitchGroup.add(fg);
    };
    addCatchFence(L * 0.5 + 2.8, -W * 0.5 - 2.6, L * 0.5 + 2.8, W * 0.5 + 2.8, 7.2); // SE facing Vial de Ronda (Photo 5!)
    addCatchFence(-L * 0.5 - 2.8, W * 0.5 + 2.8, L * 0.5 + 2.8, W * 0.5 + 2.8, 5.5); // SW facing Piscines
    addCatchFence(-L * 0.5 - 2.2, -W * 0.5 - 6.35, L * 0.5 + 2.2, -W * 0.5 - 6.35, 6.4); // NE behind red grandstand separating La Torreta! (Images 8 & 9!)

    // E) MASSIVE CYCLOPAEAN GREY STONE BOULDER RETAINING WALL ("Muro de Escollera") along Vial de Ronda! (exact Photo 5!)
    //    Holds the flat football pad (-4.85m) ~4.5m ABOVE Vial de Ronda (-9.4m) on the SE edge!
    {
      const boulderMat = new THREE.MeshStandardMaterial({
        map: this._createCyclopaeanBoulderTexture(),
        roughness: 0.96,
      });
      const bWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.4, W + 10.0), boulderMat);
      bWall.position.set(L * 0.5 + 4.4, -2.55, 0.5);
      bWall.castShadow = true;
      bWall.receiveShadow = true;
      // Stepped secondary south corner boulder return
      const bReturn = new THREE.Mesh(new THREE.BoxGeometry(36.0, 4.4, 2.2), boulderMat);
      bReturn.position.set(L * 0.5 - 12.0, -2.05, W * 0.5 + 4.2);
      bReturn.castShadow = true;
      bReturn.receiveShadow = true;
      pitchGroup.add(bWall, bReturn);
    }

    // F) NW Warm-Up Sports Court (Grey 3-Lane Oval Running Track + Central Sand Pit + 2 Crisp Tubular White Mini-Goals)
    //    + Green Grass Verge beside Folch i Torres Wall + Clubhouse Bar Terrace Umbrellas! (exact Google Earth Images 8 & 9!)
    {
      // Green grass verge between the diagonal Carrer Folch i Torres white wall (u = -91.6 -> -83.2) and the warm-up court (u = -82.0)
      const vergeShape = new THREE.Shape();
      vergeShape.moveTo(-91.2, 22.8);
      vergeShape.lineTo(-83.0, -6.0);
      vergeShape.lineTo(-82.0, -6.0);
      vergeShape.lineTo(-82.0, 22.8);
      vergeShape.closePath();
      const vergeGeo = new THREE.ShapeGeometry(vergeShape);
      vergeGeo.rotateX(-Math.PI / 2);
      const vergeMesh = new THREE.Mesh(vergeGeo, mat(0x6d8748, 0.96));
      vergeMesh.position.y = 0.09;
      vergeMesh.receiveShadow = true;
      pitchGroup.add(vergeMesh);

      // Grey concrete court with white painted 3-lane oval running track + golden central sand pit (u = -82.2..-58.5, v = -21.8..+5.8)
      const trackCourt = new THREE.Mesh(
        new THREE.PlaneGeometry(23.7, 27.6),
        new THREE.MeshStandardMaterial({ map: this._createWarmupTrackCourtTexture(), roughness: 0.92 })
      );
      trackCourt.rotation.x = -Math.PI / 2;
      trackCourt.position.set(-70.35, 0.12, -8.0);
      trackCourt.receiveShadow = true;
      pitchGroup.add(trackCourt);

      // 2 crisp tubular white mini-goals at both ends of the central sand pit (NO solid grey boxes! — exact Images 8 & 9!)
      const northMiniGoal = this._createTubularMiniGoal(3.2, 1.65, 1.0, whiteMat, netMat);
      northMiniGoal.position.set(-70.35, 0.13, -16.8);
      northMiniGoal.rotation.y = 0; // open front faces +Z (toward south goal)
      const southMiniGoal = this._createTubularMiniGoal(3.2, 1.65, 1.0, whiteMat, netMat);
      southMiniGoal.position.set(-70.35, 0.13, 0.8);
      southMiniGoal.rotation.y = Math.PI; // open front faces -Z (toward north goal)
      pitchGroup.add(northMiniGoal, southMiniGoal);

      // 5 White Bar Terrace Umbrellas right between the ivy clubhouse & the NW football goal (Images 5, 8 & 9!)
      const umbMat = mat(0xf8fafc, 0.7, { side: THREE.DoubleSide });
      for (let uz = 11.5; uz <= 25.5; uz += 3.5) {
        const umb = new THREE.Group();
        umb.position.set(-L * 0.5 - 5.2, 0.16, uz);
        const up = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), towerMat);
        up.position.y = 1.2;
        const uc = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.45, 6), umbMat);
        uc.position.y = 2.45;
        uc.castShadow = true;
        umb.add(up, uc);
        pitchGroup.add(umb);
      }
    }

    this.scene.add(pitchGroup);
  }

  // =========================================================================
  // 5. IVY-DRAPED ARCHED FOOTBALL CLUBHOUSE & CARRER FOLCH I TORRES PARKING (Photo 7!)
  // =========================================================================
  _buildFolchITorresIvyClubhouseAndParking() {
    const mat = (c, r = 0.86, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const whiteWallMat = mat(0xf0eee8, 0.82);
    const beigeMat = mat(0xd5c5ab, 0.86);
    const ivyMat = mat(0x355c25, 0.95, { flatShading: true });
    const whiteMat = mat(0xf8fafc, 0.55);
    const glassMat = mat(0x2d4052, 0.2, { metalness: 0.4 });
    const yellowMat = mat(0xeab308, 0.65);

    // Exact Catastro footprint of 7601303DG3070S_part3: center (152.9, 272.2), 24m x 10m facing Carrer Folch i Torres (WNW)!
    const cx = 152.9, cz = 272.2;
    const baseY = this._h(cx, cz);
    const club = new THREE.Group();
    club.position.set(cx, baseY, cz);
    club.rotation.y = this.pitchAngle; // local -X faces WNW straight onto Carrer Folch i Torres!

    // Elevated white concrete retaining terrace wall facing Carrer Folch i Torres (exact Photo 7 foreground!)
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(14.5, 2.2, 26.5), whiteWallMat);
    terrace.position.set(0.5, 0.85, 0);
    terrace.castShadow = true;
    terrace.receiveShadow = true;
    // Crisp white coping cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.14, 26.8), whiteMat);
    cap.position.set(0.5, 1.98, 0);
    club.add(terrace, cap);

    // Yellow-railed exterior staircase climbing up the left (North) end of the white wall (Photo 7 center-left!)
    for (let s = 0; s < 8; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, (s + 1) * 0.25, 0.52), whiteWallMat);
      step.position.set(-7.6, (s + 1) * 0.125, -13.6 + s * 0.48);
      club.add(step);
    }
    const yRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 4.2), yellowMat);
    yRail.position.set(-8.4, 1.9, -11.8);
    yRail.rotation.x = 0.45;
    club.add(yRail);

    // Beige plastered changing-room wing on the North half (Photo 7 center-left!)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.6, 10.5), beigeMat);
    wing.position.set(1.5, 3.7, -6.5);
    wing.castShadow = true;
    wing.receiveShadow = true;
    club.add(wing);

    // ICONIC LUSH DARK-GREEN IVY-DRAPED ARCHED CLUBHOUSE BLOCK on the South half (exact Photo 7 center!)
    const ivyBox = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.2, 13.0), ivyMat);
    ivyBox.position.set(1.2, 4.0, 5.2);
    ivyBox.castShadow = true;
    // Lush organic ivy canopy bumps crowning the roof & sides
    for (let iz = -5.5; iz <= 5.5; iz += 2.2) {
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), ivyMat);
      lump.position.set(-2.6, 5.8 + (iz % 2) * 0.2, 5.2 + iz);
      lump.scale.set(1.1, 0.85, 1.3);
      lump.castShadow = true;
      club.add(lump);
    }
    // Unmistakable wide semicircular white-framed glass arched doorway carved right into the ivy facade! (Photo 7!)
    const archFrame = new THREE.Mesh(new THREE.CircleGeometry(2.15, 22, 0, Math.PI), whiteMat);
    archFrame.rotation.y = -Math.PI / 2;
    archFrame.position.set(-3.45, 2.1, 5.2);
    const archGlass = new THREE.Mesh(new THREE.CircleGeometry(1.92, 22, 0, Math.PI), glassMat);
    archGlass.rotation.y = -Math.PI / 2;
    archGlass.position.set(-3.48, 2.1, 5.2);
    // Crisp white vertical door mullions inside the semicircle
    for (const mz of [-0.7, 0.7]) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.08), whiteMat);
      mul.position.set(-3.5, 3.0, 5.2 + mz);
      club.add(mul);
    }
    club.add(ivyBox, archFrame, archGlass);

    // Purple-leaf ornamental trees right beside the South end of the white wall (Photo 7 far right!)
    const purpleMat = mat(0x4c2838, 0.92, { flatShading: true });
    for (const [px, pz] of [[-1.5, 15.8], [2.5, 17.5]]) {
      const pt = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), purpleMat);
      pt.position.set(px, 4.2, pz);
      pt.castShadow = true;
      club.add(pt);
    }

    // 2 Dark Granite Cube Bollards & Stainless Trash Bin on the Carrer Folch i Torres sidewalk (Photo 7 foreground!)
    const cubeMat = mat(0x32373d, 0.72);
    for (const czOff of [-6.0, 1.5]) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.56), cubeMat);
      cube.position.set(-14.5, 0.35, czOff);
      cube.castShadow = true;
      club.add(cube);
    }
    const sBin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.85, 10), mat(0xa8b2bd, 0.4, { metalness: 0.6 }));
    sBin.position.set(-13.8, 0.5, -3.5);
    club.add(sBin);

    // Parked 3D cars aligned cleanly OUTSIDE the white stadium perimeter wall in the real Carrer Folch i Torres bays! (Image 8 & Photo 2!)
    for (const [vCar, col] of [[-16.5, 0x334155], [-11.5, 0xf1f5f9], [-6.5, 0xd1d5db], [-1.5, 0x1e293b], [3.5, 0xe2e8f0]]) {
      const uWall = -91.6 + (vCar + 23.1) * 0.286;
      const [carX, carZ] = this.toPitchWorld(uWall - 3.1, vCar);
      const car = this._createSimpleCar(col);
      car.position.set(carX, this._h(carX, carZ) + 0.04, carZ);
      car.rotation.y = this.pitchAngle + 0.32;
      this.scene.add(car);
    }

    this.scene.add(club);
  }

  _createTubularMiniGoal(width, height, depth, postMat, netMat) {
    // Open-front tubular steel mini-goal (posts Along ±X, open mouth facing +Z, back net at -Z)
    const g = new THREE.Group();
    const hw = width * 0.5;
    const r = 0.045;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 8), postMat);
    postL.position.set(-hw, height * 0.5, 0);
    postL.castShadow = true;
    const postR = postL.clone();
    postR.position.x = hw;
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width + r * 2, 8), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, height, 0);
    crossbar.castShadow = true;
    const backBar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, width, 8), postMat);
    backBar.rotation.z = Math.PI / 2;
    backBar.position.set(0, 0.04, -depth);
    g.add(postL, postR, crossbar, backBar);

    for (const sx of [-hw, hw]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, depth, 6), postMat);
      base.rotation.x = Math.PI / 2;
      base.position.set(sx, 0.04, -depth * 0.5);
      const diagLen = Math.hypot(height, depth);
      const diag = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, diagLen, 6), postMat);
      diag.rotation.x = Math.atan2(depth, height);
      diag.position.set(sx, height * 0.5, -depth * 0.5);
      g.add(base, diag);
    }

    // Sloped back net plane ONLY (never blocking the open front mouth!)
    const netLen = Math.hypot(height, depth);
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.06, netLen), netMat);
    backNet.rotation.x = -Math.atan2(depth, height);
    backNet.position.set(0, height * 0.5, -depth * 0.5);
    g.add(backNet);
    return g;
  }

  _createWarmupTrackCourtTexture() {
    // Exact Google Earth aerial recreation (Images 8 & 9): grey concrete court with white 3-lane oval
    // running track painted around the central rectangular golden-tan sand training pit!
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext('2d');

    // Outer grey concrete sport court
    ctx.fillStyle = '#aba9a3';
    ctx.fillRect(0, 0, 512, 640);

    // 3 concentric white painted oval running-track lane lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 4;
    for (let lane = 0; lane < 4; lane++) {
      const pad = 22 + lane * 26;
      const w = 512 - pad * 2;
      const h = 640 - pad * 2;
      const rad = Math.min(w * 0.48, 155 - lane * 22);
      ctx.beginPath();
      ctx.roundRect(pad, pad, w, h, rad);
      ctx.stroke();
    }

    // Sprint start hash lines on the East straight
    for (let lane = 0; lane < 3; lane++) {
      const x0 = 512 - 22 - (lane + 1) * 26;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
      ctx.fillRect(x0 + 3, 210, 20, 4);
      ctx.fillRect(x0 + 3, 425, 20, 4);
    }

    // Central rectangular golden-tan sand pit inside the track oval!
    const sx = 112, sy = 126, sw = 288, sh = 388;
    ctx.fillStyle = '#d4c2a3';
    ctx.fillRect(sx, sy, sw, sh);
    // Subtle raked sand texture noise
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(188, 168, 136, 0.35)' : 'rgba(232, 218, 192, 0.35)';
      ctx.fillRect(sx + ((i * 73) % (sw - 8)), sy + ((i * 97) % (sh - 4)), 8, 3);
    }
    ctx.strokeStyle = '#c2b8a8';
    ctx.lineWidth = 5;
    ctx.strokeRect(sx, sy, sw, sh);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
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
  _createFootballPitchTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 640;
    const ctx = c.getContext('2d');
    // Striped mowed artificial football turf (exact Photo 6 aerial!)
    const stripes = 16;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#31592c' : '#3a6633';
      ctx.fillRect((i * 1024) / stripes, 0, 1024 / stripes + 1, 640);
    }
    // Crisp white FIFA 11-a-side lines
    const m = 34;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.strokeRect(m, m, 1024 - 2 * m, 640 - 2 * m);
    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(512, m);
    ctx.lineTo(512, 640 - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 320, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(512, 320, 6, 0, Math.PI * 2); ctx.fill();
    // Both 18-yard penalty boxes & 6-yard goal boxes + penalty arcs
    ctx.strokeRect(m, 146, 152, 348);
    ctx.strokeRect(m, 234, 52, 172);
    ctx.strokeRect(1024 - m - 152, 146, 152, 348);
    ctx.strokeRect(1024 - m - 52, 234, 52, 172);
    ctx.beginPath(); ctx.arc(m + 104, 320, 78, -0.65, 0.65); ctx.stroke();
    ctx.beginPath(); ctx.arc(1024 - m - 104, 320, 78, Math.PI - 0.65, Math.PI + 0.65); ctx.stroke();
    // Subtle yellow 7-a-side cross-pitch markings (exact Photo 6 aerial!)
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(m + 20, m + 16, 456, 640 - 2 * m - 32);
    ctx.strokeRect(512 + 12, m + 16, 456, 640 - 2 * m - 32);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createCyclopaeanBoulderTexture() {
    // Huge stacked grey Catalan granite boulders ("muro de escollera" — exact Photo 5!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#333638';
    ctx.fillRect(0, 0, 256, 256);
    const tones = ['#85898b', '#989a96', '#72787c', '#a39d8e', '#7d807c', '#8c8a82'];
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      let x = (row % 2) * -28;
      let col = 0;
      while (x < 260) {
        const bw = 62 + ((row * 17 + col * 29) % 36);
        const bh = 56 + ((row * 11 + col * 7) % 6);
        ctx.fillStyle = tones[(row * 5 + col * 3) % tones.length];
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 6);
        ctx.lineTo(x + bw - 5, y + 3);
        ctx.lineTo(x + bw - 2, y + bh - 4);
        ctx.lineTo(x + 2, y + bh);
        ctx.closePath();
        ctx.fill();
        x += bw + 4;
        col++;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 1.4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createRiverStoneTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9c9282';
    ctx.fillRect(0, 0, 128, 128);
    const tones = ['#7d7468', '#a89680', '#69625a', '#b59d82', '#8a7a6a'];
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = tones[i % tones.length];
      ctx.beginPath();
      ctx.ellipse((i * 37) % 128, (i * 53) % 128, 7 + (i % 6), 5 + (i % 4), (i % 3) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createCatchNetTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(200, 210, 218, 0.52)';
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
    tex.repeat.set(16, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createReedFenceTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b2e23';
    ctx.fillRect(0, 0, 128, 128);
    const tones = ['#6e5641', '#5a4433', '#7c644c', '#4d3b2c'];
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = tones[(x * 7) % tones.length];
      ctx.fillRect(x, 0, 3, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createTorretaSignTexture() {
    // Exact curved/angled white cultural signboard from Photo 3: "LA TORRETA · centre cultural de montmeló"
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5e2da';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 104);
    ctx.fillStyle = '#374151';
    ctx.font = '800 42px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LA TORRETA', 256, 54);
    ctx.font = '600 22px Outfit, sans-serif';
    ctx.fillStyle = '#57534e';
    ctx.fillText('centre cultural de montmeló', 256, 88);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createCampFutbolPlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4f4f0';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 148);
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAMP DE FUTBOL', 128, 66);
    ctx.fillText('MUNICIPAL', 128, 106);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createVialDeRondaSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8df9e';
    ctx.fillRect(0, 0, 128, 160);
    ctx.fillStyle = '#7a3b52';
    ctx.fillRect(0, 0, 128, 18);
    ctx.fillStyle = '#292524';
    ctx.font = '700 28px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Vial', 64, 60);
    ctx.fillText('de', 64, 96);
    ctx.fillText('Ronda', 64, 134);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.2 + factor * 2.5;
    }
  }
}
