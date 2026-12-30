import * as THREE from 'three';

/**
 * High-detail 1:1 recreation of Montmeló's Civic Heart — Plaça de la Vila & l'Ajuntament (Origin 0, 0):
 * - HERO BESPOKE AJUNTAMENT DE MONTMELÓ (7305401DG3070N):
 *   * Central chamfered golden-ochre pavilion facing ESE onto Plaça de la Vila: grand arched entrance portal,
 *     stone crest, "AJUNTAMENT DE MONTMELÓ" marble plaque, 1st-floor iron balcony with 3 angled flags
 *     (Senyera, Spain, Montmeló), 2nd-floor semicircular lunette arch window, pediment clock face, and
 *     wrought-iron rooftop bell cage (campanario)!
 *   * SW historic ochre wing along the reflecting pool + NE historic ochre wing along Carrer del Timbaler del Bruc
 *     with terracotta pitched roofs, arched ground-floor windows, upper windows, iron balconies & wall lanterns.
 *   * Modern beige limestone & double-height glass Civic Annex along Carrer del Timbaler del Bruc (Photo 3)
 *     with tall round stone column, 4-spotlight lamp pole & tall Mediterranean palm tree!
 * - PLAÇA DE LA VILA (Photos 1, 2, 4):
 *   * Light-grey large granite tiles across the entire plaza.
 *   * Rectangular reflecting pool (estanque) with pale-grey raised granite waterfall ledge on the Ajuntament side
 *     and iconic 15m sleek dark-anthracite linear bench along the plaza side!
 *   * Towering mature plane trees (plataners) + outdoor café tables & chairs + wooden benches + MUPI poster totem.
 *   * Modern dark-charcoal inverted-L streetlamps, dark granite cube bollards, stacked No-Vehicles / No-Scooters sign,
 *     BBVA corner fascia wrap (Photo 2), and terracotta-arched south arcade facade (Photo 1 left)!
 */
export class PlacaDeLaVilaBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;
    this.lampBulbs = [];
    this.waterMeshes = [];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  build() {
    this._buildAjuntamentHero();
    this._buildModernLimestoneAnnex();
    this._buildPlazaDeckPoolAndLongBench();
    this._buildTreesCafeLampsAndSigns();
    this._buildBBVAAndArcadeDetails();
  }

  // =========================================================================
  // 1. HERO BESPOKE AJUNTAMENT DE MONTMELÓ (Photos 1, 2, 3, 4!)
  // =========================================================================
  _buildAjuntamentHero() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const ochreMat = mat(0xd2b35d, 0.84);       // authentic golden-ochre Catalan civic plaster!
    const ochreTrimMat = mat(0xc2a14c, 0.84);
    const plinthMat = mat(0xb8b5ae, 0.88);      // grey stone plinth
    const tileRoofMat = mat(0xb45d3c, 0.86);    // Catalan terracotta tile roof
    const darkWoodMat = mat(0x231d19, 0.72);
    const ironMat = mat(0x1f242a, 0.45, { metalness: 0.62 });
    const whiteMat = mat(0xf4f6f8, 0.6);
    const glassMat = mat(0x2b3e52, 0.2, { metalness: 0.42 });
    const warmGlassMat = new THREE.MeshStandardMaterial({
      color: 0x33475b,
      emissive: new THREE.Color(0xffd794),
      emissiveIntensity: 0.14,
      roughness: 0.22,
      metalness: 0.35,
    });
    this.lampBulbs.push(warmGlassMat);

    // ---------------------------------------------------------------------
    // A) CENTRAL CHAMFERED PAVILION / CLOCK TOWER (part2: front edge [-10.3,-18.4] -> [-12.5,-11.7])
    //    Center of front edge: (-11.4, -15.05); outward normal = (+0.950, +0.312) [facing ESE!]
    // ---------------------------------------------------------------------
    {
      const fx = -11.4, fz = -15.05;
      const baseY = this._h(fx, fz);
      const nx = 0.950, nz = 0.312; // outward normal (+Z local)
      const tx = -0.312, tz = 0.950; // tangent along front wall (+X local: North -> South)
      // Three.js rotateY(theta): local +X -> (cos, 0, -sin) = (tx, 0, tz) => theta = atan2(-tz, tx)
      // Check local +Z -> (sin, 0, cos) = (tz, 0, -tx)? Wait: sin(atan2(-tz, tx)) = -tz, cos = tx.
      // Let's make local +X = (-tx, -tz) = (+0.312, -0.950) [South -> North], so local +Z = (nx, nz) = (+0.950, +0.312) [OUTWARD ESE!]!
      const yaw = Math.atan2(0.950, 0.312); // cos=0.312, sin=0.950 => local +X=(0.312, -0.950), local +Z=(0.950, 0.312) OUTWARD!

      const pav = new THREE.Group();
      pav.position.set(fx, baseY, fz);
      pav.rotation.y = yaw;

      const W = 7.4;
      const D = 7.2;
      const H = 10.6;

      // Underground foundation + grey stone plinth + golden-ochre pavilion body (extending -Z into building)
      const found = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 2.2, D), plinthMat);
      found.position.set(0, -1.0, -D * 0.5);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 1.05, D + 0.12), plinthMat);
      plinth.position.set(0, 0.52, -D * 0.5);
      const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), ochreMat);
      body.position.set(0, H * 0.5, -D * 0.5);
      body.castShadow = true;
      body.receiveShadow = true;
      pav.add(found, plinth, body);

      // Corner vertical pilasters & horizontal classical stringcourses (exact Photo 1 & Photo 4!)
      for (const px of [-W * 0.5 + 0.25, W * 0.5 - 0.25]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, H, 0.22), ochreTrimMat);
        pil.position.set(px, H * 0.5, 0.06);
        pav.add(pil);
      }
      for (const cy of [4.15, 7.65, H]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.38, 0.32, 0.38), ochreTrimMat);
        band.position.set(0, cy, 0.12);
        band.castShadow = true;
        pav.add(band);
      }

      // Grand Recessed Arched Main Entrance Portal (Photos 1 & 4!)
      const archDoor = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.95, 0.2), darkWoodMat);
      archDoor.position.set(0, 1.5, 0.02);
      const archTop = new THREE.Mesh(new THREE.CircleGeometry(1.32, 20, 0, Math.PI), darkWoodMat);
      archTop.position.set(0, 2.96, 0.13);
      // Ochre arch molding surround
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.14, 8, 20, Math.PI), ochreTrimMat);
      archRing.position.set(0, 2.96, 0.12);
      // Carved stone municipal coat-of-arms plaque above the arch + white "AJUNTAMENT DE MONTMELÓ" marble plaque on left!
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 0.12), plinthMat);
      crest.position.set(0, 4.35, 0.14);
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.52, 0.06),
        new THREE.MeshStandardMaterial({ map: this._createAjuntamentPlaqueTexture(), roughness: 0.45 })
      );
      plaque.position.set(-2.35, 2.85, 0.14);
      pav.add(archDoor, archTop, archRing, crest, plaque);

      // 1st-Floor Ceremonial Balcony + Tall Glazed Doors + 3 Iconic Civic Flags (Senyera, Spain, Montmeló!)
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.85), plinthMat);
      balSlab.position.set(0, 4.55, 0.42);
      balSlab.castShadow = true;
      const balTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.06), ironMat);
      balTop.position.set(0, 5.55, 0.82);
      pav.add(balSlab, balTop);
      for (let bx = -1.6; bx <= 1.61; bx += 0.2) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.96, 0.03), ironMat);
        bar.position.set(bx, 5.05, 0.82);
        pav.add(bar);
      }
      const balDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.75, 0.14), whiteMat);
      balDoorFrame.position.set(0, 6.0, 0.04);
      const balDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.52, 0.18), warmGlassMat);
      balDoorGlass.position.set(0, 6.0, 0.05);
      pav.add(balDoorFrame, balDoorGlass);

      // 3 Angled Civic Flags mounted cleanly on the ceremonial balcony (Photos 1, 2, 4!)
      const flagSpecs = [
        [-1.15, this._createSenyeraTexture()],
        [0.0, this._createSpainFlagTexture()],
        [1.15, this._createMontmeloFlagTexture()],
      ];
      for (const [fxPos, fTex] of flagSpecs) {
        const fg = new THREE.Group();
        fg.position.set(fxPos, 5.55, 0.8);
        fg.rotation.x = 0.42; // tilted proudly outward over Plaça de la Vila!
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.3, 6), whiteMat);
        pole.position.y = 1.15;
        const cloth = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.78),
          new THREE.MeshStandardMaterial({ map: fTex, side: THREE.DoubleSide, roughness: 0.75 })
        );
        cloth.position.set(0.58, 1.82, 0);
        cloth.rotation.y = -0.35;
        fg.add(pole, cloth);
        pav.add(fg);
      }

      // 2nd-Floor Semicircular Lunette Arch Window lying 100% flush in the XY facade plane (exact Photo 4!)
      const lunWhite = new THREE.Mesh(new THREE.CircleGeometry(1.42, 22, 0, Math.PI), whiteMat);
      lunWhite.position.set(0, 8.2, 0.11);
      const lunGlass = new THREE.Mesh(new THREE.CircleGeometry(1.24, 22, 0, Math.PI), glassMat);
      lunGlass.position.set(0, 8.2, 0.13);
      const lunSill = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 0.22), whiteMat);
      lunSill.position.set(0, 8.16, 0.1);
      const lunMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.28, 0.06), whiteMat);
      lunMullionV.position.set(0, 8.84, 0.15);
      const lunMullionH = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.1, 0.06), whiteMat);
      lunMullionH.position.set(0, 8.72, 0.15);
      pav.add(lunWhite, lunGlass, lunSill, lunMullionV, lunMullionH);

      // Triangular Classical Pediment Gable + Iconic Round White Clock Face + Rooftop Iron Bell Cage (Photos 2 & 4!)
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-W * 0.5, 0);
      gableShape.lineTo(W * 0.5, 0);
      gableShape.lineTo(0, 2.85);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: D, bevelEnabled: false });
      gableGeo.translate(0, 0, -D);
      const gableMesh = new THREE.Mesh(gableGeo, ochreMat);
      gableMesh.position.set(0, H, 0);
      gableMesh.castShadow = true;
      pav.add(gableMesh);

      // Round White Town Hall Clock Face centered right in the pediment (Photo 4!)
      const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.18, 20), whiteMat);
      clockRim.rotation.x = Math.PI / 2;
      clockRim.position.set(0, H + 1.15, 0.1);
      const clockFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.21, 20),
        new THREE.MeshStandardMaterial({ map: this._createClockFaceTexture(), roughness: 0.35 })
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, H + 1.15, 0.11);
      pav.add(clockRim, clockFace);

      // Iconic Open Wrought-Iron Rooftop Bell Cage (Campanario de forja, Photos 2 & 4!)
      const bellGroup = new THREE.Group();
      bellGroup.position.set(0, H + 2.85, -0.35);
      const bellBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.25, 0.85), ochreTrimMat);
      bellBase.position.y = 0.12;
      bellGroup.add(bellBase);
      for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 12, Math.PI), ironMat);
        rib.rotation.y = ang;
        rib.position.y = 0.95;
        bellGroup.add(rib);
      }
      for (const [rx, rz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), ironMat);
        st.position.set(rx, 0.65, rz);
        bellGroup.add(st);
      }
      const bronzeBell = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.38, 10),
        mat(0x8c6d3f, 0.4, { metalness: 0.65 })
      );
      bronzeBell.position.y = 0.95;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.65, 6), ironMat);
      finial.position.y = 1.82;
      bellGroup.add(bronzeBell, finial);
      pav.add(bellGroup);

      // Ornate black wall lanterns flanking the main arched portal (Photo 4!)
      for (const lx of [-2.4, 2.4]) {
        const lg = new THREE.Group();
        lg.position.set(lx, 3.65, 0.22);
        const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), ironMat);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.34, 6), warmGlassMat);
        head.position.set(0, 0.18, 0.18);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), ironMat);
        cap.position.set(0, 0.42, 0.18);
        lg.add(brk, head, cap);
        pav.add(lg);
      }
      this.scene.add(pav);
    }

    // ---------------------------------------------------------------------
    // B) HISTORIC GOLDEN-OCHRE WINGS (SW wing facing Plaça de la Vila + NE wing facing Timbaler del Bruc!)
    // ---------------------------------------------------------------------
    const buildHistoricWing = (x0, z0, x1, z1, depth, windowsCount, withBalcony = true) => {
      const dx = x1 - x0, dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx); // local +X along wall, local +Z outward!
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const baseY = this._h(mx, mz);
      const H = 8.1;

      const wg = new THREE.Group();
      wg.position.set(mx, baseY, mz);
      wg.rotation.y = yaw;

      const found = new THREE.Mesh(new THREE.BoxGeometry(L, 2.2, depth), plinthMat);
      found.position.set(0, -1.0, -depth * 0.5);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(L + 0.08, 1.0, depth + 0.08), plinthMat);
      plinth.position.set(0, 0.5, -depth * 0.5);
      const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, depth), ochreMat);
      body.position.set(0, H * 0.5, -depth * 0.5);
      body.castShadow = true;
      body.receiveShadow = true;
      // Shallow authentic Catalan terracotta pitched roof running cleanly along the wing (exact Photo 4!)
      const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 0.35, 0.32, depth + 0.5), tileRoofMat);
      roof.position.set(0, H + 0.14, -depth * 0.5);
      const rShape = new THREE.Shape();
      rShape.moveTo(-depth * 0.52, 0);
      rShape.lineTo(depth * 0.52, 0);
      rShape.lineTo(0, 1.35);
      rShape.closePath();
      const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: L + 0.2, bevelEnabled: false });
      rGeo.rotateY(Math.PI / 2);
      rGeo.translate(-L * 0.5 - 0.1, H + 0.25, -depth * 0.5);
      const ridge = new THREE.Mesh(rGeo, tileRoofMat);
      ridge.castShadow = true;
      wg.add(found, plinth, body, roof, ridge);

      // Arched ground-floor windows + rectangular 1st-floor windows + optional balcony & wall lanterns!
      for (let i = 0; i < windowsCount; i++) {
        const wx = -L * 0.4 + (L * 0.8 * i) / Math.max(1, windowsCount - 1);
        // Ground-floor arched window
        const gFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.95, 0.14), whiteMat);
        gFrame.position.set(wx, 2.2, 0.04);
        const gGlass = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.75, 0.17), warmGlassMat);
        gGlass.position.set(wx, 2.2, 0.05);
        const gArch = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 6, 12, Math.PI), ochreTrimMat);
        gArch.position.set(wx, 3.12, 0.08);
        // 1st-floor rectangular window
        const uFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.75, 0.14), whiteMat);
        uFrame.position.set(wx, 5.85, 0.04);
        const uGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 0.17), glassMat);
        uGlass.position.set(wx, 5.85, 0.05);
        wg.add(gFrame, gGlass, gArch, uFrame, uGlass);

        if (withBalcony && i === Math.floor(windowsCount / 2)) {
          const bSlab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.65), plinthMat);
          bSlab.position.set(wx, 4.92, 0.34);
          const bTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.05), ironMat);
          bTop.position.set(wx, 5.76, 0.64);
          wg.add(bSlab, bTop);
          for (let bx = -0.8; bx <= 0.81; bx += 0.2) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.82, 0.028), ironMat);
            bar.position.set(wx + bx, 5.34, 0.64);
            wg.add(bar);
          }
        }
      }
      this.scene.add(wg);
    };

    // SW Wing facing SSE onto Plaça de la Vila ([-31.0,-4.1] -> [-12.5,-11.7]: dx=+18.5, dz=-7.6 -> local +Z = (+7.6,+18.5) SSE!)
    buildHistoricWing(-31.0, -4.1, -12.5, -11.7, 7.6, 5, true);
    // NE Wing facing ENE along Carrer del Timbaler del Bruc ([-10.3,-18.4] -> [-22.0,-34.6]: dx=-11.7, dz=-16.2 -> local +Z = (+16.2,-11.7) ENE!)
    buildHistoricWing(-10.3, -18.4, -22.0, -34.6, 7.6, 5, true);
  }

  // =========================================================================
  // 2. MODERN BEIGE LIMESTONE & GLASS CIVIC ANNEX (Photo 3 right — 2 Carrer Timbaler del Bruc!)
  // =========================================================================
  _buildModernLimestoneAnnex() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const stoneMat = mat(0xc7bea9, 0.86);
    const glassMat = mat(0x2d4356, 0.18, { metalness: 0.48 });
    const whiteMat = mat(0xf1f5f9, 0.55);

    // Positioned cleanly on Catastro part7 ([-23.9,-33.3] -> [-32.0,-41.5]) facing ENE onto Carrer Timbaler del Bruc!
    const ax = -27.5, az = -37.2;
    const baseY = this._h(ax, az);
    const yaw = Math.atan2(16.2, -11.7); // same ENE street alignment as the NE Ajuntament wing!

    const annex = new THREE.Group();
    annex.position.set(ax, baseY, az);
    annex.rotation.y = yaw;

    // Two limestone volumes flanking the recessed double-height corner glass atrium (exact Photo 3!)
    const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 8.2, 8.5), stoneMat);
    leftBlock.position.set(-4.2, 4.1, -4.25);
    leftBlock.castShadow = true;
    leftBlock.receiveShadow = true;
    const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(5.0, 8.2, 8.5), stoneMat);
    rightBlock.position.set(4.5, 4.1, -4.25);
    rightBlock.castShadow = true;
    rightBlock.receiveShadow = true;
    const atriumGlass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.6, 5.5), glassMat);
    atriumGlass.position.set(0.2, 3.8, -4.5);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.35, 3.6), stoneMat);
    canopy.position.set(0.2, 3.5, -1.6);
    // Signature tall round limestone column standing proud in the atrium corner (exact Photo 3!)
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 7.9, 14), stoneMat);
    col.position.set(0.6, 3.95, -0.35);
    col.castShadow = true;
    // Recessed glass entry doors with crisp white frames
    const door1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.35, 0.14), whiteMat);
    door1.position.set(-2.6, 1.2, 0.04);
    const door1G = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.15, 0.18), glassMat);
    door1G.position.set(-2.6, 1.2, 0.05);
    annex.add(leftBlock, rightBlock, atriumGlass, canopy, col, door1, door1G);

    // 4-Spotlight grey tubular streetlamp standing in front of the annex (Photo 3 center!)
    const poleMat = mat(0x7c8692, 0.45, { metalness: 0.6 });
    const spPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), poleMat);
    spPole.position.set(1.2, 3.1, 2.6);
    annex.add(spPole);
    for (const [sx, sy, sz] of [[-0.3, 5.8, 2.4], [0.3, 5.8, 2.8], [-0.25, 5.2, 2.9], [0.25, 5.2, 2.3]]) {
      const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.16, 10), poleMat);
      spot.position.set(1.2 + sx, sy, sz);
      spot.rotation.z = sx > 0 ? -0.45 : 0.45;
      annex.add(spot);
    }

    // Tall Mediterranean fan palm tree with arched fronds + rounded green bush right north of the annex (Photo 3 far right!)
    const palmT = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 5.8, 8), mat(0x6e5642, 0.95));
    palmT.position.set(10.5, 2.9, -0.8);
    palmT.castShadow = true;
    const frondMat = mat(0x4a7b32, 0.88, { side: THREE.DoubleSide });
    const palmHead = new THREE.Group();
    palmHead.position.set(10.5, 5.85, -0.8);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.6), frondMat);
      frond.position.set(Math.sin(ang) * 1.15, 0.25 - (i % 2) * 0.2, Math.cos(ang) * 1.15);
      frond.rotation.y = ang;
      frond.rotation.x = 0.42 + (i % 2) * 0.18;
      frond.castShadow = true;
      palmHead.add(frond);
    }
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), mat(0x3a6427, 0.92, { flatShading: true }));
    bush.position.set(8.2, 0.95, -0.8);
    bush.scale.set(1.3, 0.85, 1.1);
    annex.add(palmT, palmHead, bush);

    this.scene.add(annex);
  }

  // =========================================================================
  // 3. PLAÇA DE LA VILA LARGE FLUSH WATER MIRROR, DETACHED GRANITE WATERFALL WALL & 18m LONG BLACK BENCH!
  //    Matched 1:1 to Google Earth aerial & Street View:
  //    - Granite waterfall wall sits ~5.5m clear in front of l'Ajuntament SW wing (East corner near Timbaler del Bruc)
  //    - HUGE terrain-draped shimmering water mirror (12.6m x 10.6m) sits cleanly ABOVE the plaza tiles (never buried!)
  //    - Sleek 18m dark-anthracite linear bench runs right along Carrer del Timbaler del Bruc, hugging the terrain!
  // =========================================================================
  _buildPlazaDeckPoolAndLongBench() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // Exact aerial-verified local frame aligned with Ajuntament SW wing:
    // +X local (ux, uz) = ENE (+0.925, -0.380) parallel to Ajuntament SW wing
    // +Z local (vx, vz) = SSE (+0.380, +0.925) perpendicular outward into Plaça de la Vila (parallel to Timbaler del Bruc!)
    // Center of detached granite waterfall wall: (-12.0, -5.0)
    // -> East corner pier sits at (-5.5, -7.7), right beside Carrer del Timbaler del Bruc (exact Photo 3!)
    // -> West end sits at (-18.5, -2.3), right by the tree in front of Diputació Provincial (exact Photo 2 & 3!)
    // -> Leaves a full ~5.5m wide open pedestrian promenade between the Ajuntament facade and the waterfall wall!
    const ax = -12.0, az = -5.0;
    const ux = 0.925, uz = -0.380;
    const vx = 0.380, vz = 0.925;
    const poolYaw = Math.atan2(-uz, ux); // +0.390 rad
    const toW = (lx, lz) => [ax + ux * lx + vx * lz, az + uz * lx + vz * lz];

    const pW = 12.6; // width along Ajuntament wing (X: -6.3 .. +6.3)
    const pD = 10.6; // huge water mirror depth stretching SSE out into Plaça de la Vila (Z: +0.4 .. +11.0)!
    const graniteLightMat = mat(0xdcdad4, 0.82);
    const graniteDarkMat = mat(0x23282e, 0.4, { metalness: 0.4 });
    const slateWetMat = mat(0x63625c, 0.52);

    // Sample wall elevation at its highest point so it never sinks, with a deep skirt down into the ground
    const yW = this._h(...toW(-pW * 0.5, 0));
    const yE = this._h(...toW(pW * 0.5, 0));
    const wallBaseY = Math.max(yW, yE) + 0.14;

    const wallGroup = new THREE.Group();
    wallGroup.position.set(ax, wallBaseY, az);
    wallGroup.rotation.y = poolYaw;

    // A) Detached pale-grey raised granite waterfall wall (~1.05m tall, ~5.5m away from Ajuntament wall!)
    const wallTop = new THREE.Mesh(new THREE.BoxGeometry(pW + 1.8, 0.24, 1.4), graniteLightMat);
    wallTop.position.set(0.25, 0.98, 0);
    wallTop.castShadow = true;
    wallTop.receiveShadow = true;
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(pW + 1.8, 1.45, 0.85), graniteLightMat);
    wallBack.position.set(0.25, 0.22, -0.26);
    wallBack.castShadow = true;
    wallBack.receiveShadow = true;
    // Left & right thick granite piers framing the recessed cascade slot (Photo 2!)
    const pierW = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 1.42), graniteLightMat);
    pierW.position.set(-pW * 0.5 - 0.15, 0.28, 0);
    pierW.castShadow = true;
    const pierE = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 2.35), graniteLightMat);
    pierE.position.set(pW * 0.5 + 0.5, 0.28, 0.48);
    pierE.castShadow = true;
    // Recessed wet slate waterfall wall + shimmering cascading water curtain!
    const cascadeWall = new THREE.Mesh(new THREE.BoxGeometry(pW - 0.9, 1.2, 0.14), slateWetMat);
    cascadeWall.position.set(0.1, 0.3, 0.24);
    const waterCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(pW - 1.1, 0.86),
      new THREE.MeshStandardMaterial({
        map: this._createWaterfallCurtainTexture(),
        transparent: true,
        opacity: 0.85,
        roughness: 0.15,
      })
    );
    waterCurtain.position.set(0.1, 0.46, 0.34);
    wallGroup.add(wallTop, wallBack, pierW, pierE, cascadeWall, waterCurtain);
    this.scene.add(wallGroup);

    // B) HUGE TERRAIN-DRAPED SHIMMERING WATER MIRROR (12.6m x 10.6m) sitting cleanly at +0.20m ABOVE plaza tiles!
    //    Because it drapes over this._h(wx, wz), it is 100% visible across the entire basin and NEVER buried by tiles!
    {
      const nx = 8, nz = 8;
      const x0 = -pW * 0.5 + 0.15, x1 = pW * 0.5 + 0.05;
      const z0 = 0.32, z1 = pD + 0.32;
      const pos = [], uvs = [], idx = [];
      for (let i = 0; i <= nx; i++) {
        for (let j = 0; j <= nz; j++) {
          const lx = x0 + ((x1 - x0) * i) / nx;
          const lz = z0 + ((z1 - z0) * j) / nz;
          const [wx, wz] = toW(lx, lz);
          pos.push(wx, this._h(wx, wz) + 0.275, wz);
          uvs.push(i / nx, 1 - j / nz);
        }
      }
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          const a = i * (nz + 1) + j;
          const b = a + 1;
          const d = (i + 1) * (nz + 1) + j;
          const c = d + 1;
          // Cross((b-a), (d-a)) = (+Z) x (+X) = (+Y) upward!
          idx.push(a, b, c, a, c, d);
        }
      }
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      wGeo.setIndex(idx);
      wGeo.computeVertexNormals();
      const waterMat = new THREE.MeshStandardMaterial({
        map: this._createWaterMirrorTexture(),
        transparent: true,
        roughness: 0.1,
        metalness: 0.32,
      });
      const waterMesh = new THREE.Mesh(wGeo, waterMat);
      waterMesh.receiveShadow = true;
      this.scene.add(waterMesh);
      this.waterMeshes.push(waterMesh);
    }

    // C) ICONIC 18m SLEEK DARK-ANTHRACITE LINEAR BENCH hugging the terrain right along Carrer del Timbaler del Bruc!
    //    Starts right at the East granite pier (lz = 1.6) and runs 18m SSE to lz = 19.6 (exact Photo 2 & Photo 3!)
    {
      const benchX = pW * 0.5 + 0.72;
      const zStart = 1.65;
      const zEnd = 19.65;
      const segs = 7;
      for (let i = 0; i < segs; i++) {
        const za = zStart + ((zEnd - zStart) * i) / segs;
        const zb = zStart + ((zEnd - zStart) * (i + 1)) / segs;
        const [xa, wa] = toW(benchX, za);
        const [xb, wb] = toW(benchX, zb);
        const ya = this._h(xa, wa) + 0.15;
        const yb = this._h(xb, wb) + 0.15;
        const segLen = Math.hypot(xb - xa, wb - wa);
        const slope = Math.atan2(yb - ya, segLen);

        const bg = new THREE.Group();
        bg.position.set((xa + xb) * 0.5, (ya + yb) * 0.5, (wa + wb) * 0.5);
        bg.rotation.y = Math.atan2(-(wb - wa), xb - xa);

        const seat = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.13, 0.54), graniteDarkMat);
        seat.position.y = 0.5;
        seat.rotation.z = slope;
        seat.castShadow = true;
        seat.receiveShadow = true;
        bg.add(seat);

        // Clean vertical support leg at start & end of each span
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.44), graniteDarkMat);
        leg.position.set(-segLen * 0.46, (ya - (ya + yb) * 0.5) + 0.24, 0);
        leg.castShadow = true;
        bg.add(leg);
        if (i === segs - 1) {
          const endLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.44), graniteDarkMat);
          endLeg.position.set(segLen * 0.46, (yb - (ya + yb) * 0.5) + 0.24, 0);
          endLeg.castShadow = true;
          bg.add(endLeg);
        }
        this.scene.add(bg);
      }
    }

    // D) Short matching sleek dark bench along the West edge of the water mirror beside the young tree (exact Photo 2 left!)
    {
      const [wx, wz] = toW(-pW * 0.5 - 0.3, 4.4);
      const wy = this._h(wx, wz) + 0.15;
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = poolYaw;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 5.2), graniteDarkMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      wg.add(seat);
      for (const lz of [-2.1, 0, 2.1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.15), graniteDarkMat);
        leg.position.set(0, 0.22, lz);
        wg.add(leg);
      }
      this.scene.add(wg);
    }

    // E) Lush leafy tree in square raised planter right at the West end of the granite waterfall wall (exact Photo 2 & 3!)
    {
      const [tx, tz] = toW(-pW * 0.5 - 1.4, -0.5);
      const ty = this._h(tx, tz) + 0.15;
      const tg = new THREE.Group();
      tg.position.set(tx, ty, tz);
      tg.rotation.y = poolYaw;
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 2.4), graniteLightMat);
      planter.position.y = 0.16;
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), mat(0x4c733a, 0.92, { flatShading: true }));
      shrub.position.set(0, 0.52, 0.4);
      shrub.scale.set(1.5, 0.55, 1.3);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.8, 7), mat(0x5c4636, 0.94));
      tr.position.y = 1.5;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15, 1), mat(0x46722d, 0.92, { flatShading: true }));
      cr.position.y = 4.2;
      cr.scale.set(0.95, 1.25, 0.95);
      cr.castShadow = true;
      tg.add(planter, shrub, tr, cr);
      this.scene.add(tg);
    }
  }

  _createWaterMirrorTexture() {
    // Realistic Plaça de la Vila shallow reflecting water over warm grey-beige granite tiles,
    // with soft feathered organic wet edge on the South & West (exact Photo 2 & Photo 3!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Base shallow water pool with feathered alpha along bottom (South) & left (West) edges
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(130, 148, 152, 0.94)');
    grad.addColorStop(0.62, 'rgba(148, 154, 146, 0.88)');
    grad.addColorStop(0.86, 'rgba(162, 160, 152, 0.65)');
    grad.addColorStop(1.0, 'rgba(175, 173, 168, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle shimmer ripples + white foam line along the top waterfall splash edge (y = 0..18)
    const foam = ctx.createLinearGradient(0, 0, 0, 22);
    foam.addColorStop(0, 'rgba(240, 248, 255, 0.82)');
    foam.addColorStop(1, 'rgba(240, 248, 255, 0.0)');
    ctx.fillStyle = foam;
    ctx.fillRect(10, 0, 236, 22);

    ctx.strokeStyle = 'rgba(235, 245, 250, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 26; y < 220; y += 16) {
      ctx.beginPath();
      ctx.moveTo(18 + (y % 20), y);
      ctx.lineTo(238 - (y % 24), y + 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createWaterfallCurtainTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(185, 205, 212, 0.42)';
    ctx.fillRect(0, 0, 256, 128);
    // Vertical falling water streaks + foamy bottom splash
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(240, 248, 255, 0.65)' : 'rgba(220, 236, 242, 0.35)';
      ctx.fillRect(x, 0, 2, 128);
    }
    const splash = ctx.createLinearGradient(0, 96, 0, 128);
    splash.addColorStop(0, 'rgba(255,255,255,0)');
    splash.addColorStop(1, 'rgba(255,255,255,0.85)');
    ctx.fillStyle = splash;
    ctx.fillRect(0, 96, 256, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // =========================================================================
  // 4. MATURE PLANE TREES, CAFÉ TERRACE, INVERTED-L LAMPS, MUPI TOTEM & SIGNS (Photos 1, 2, 4!)
  // =========================================================================
  _buildTreesCafeLampsAndSigns() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const trunkMat = mat(0x7c7468, 0.94); // pale mottled plataner bark (Photo 2!)
    const leafMat = mat(0x4f7f30, 0.9, { flatShading: true });
    const darkPoleMat = mat(0x272c32, 0.45, { metalness: 0.58 });
    const cubeMat = mat(0x363c42, 0.72);
    const woodMat = mat(0x7a5032, 0.82);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.22,
    });
    this.lampBulbs.push(bulbMat);

    // A) 4 Towering Mature Plane Trees (Plataners) along the SE edge of Plaça de la Vila (Photos 1 & 2 left!)
    for (const [tx, tz, sc] of [[-2.5, 17.5, 1.15], [4.5, 14.5, 1.2], [11.5, 12.2, 1.22], [18.5, 10.2, 1.15]]) {
      const ty = this._h(tx, tz) + 0.14;
      const t = new THREE.Group();
      t.position.set(tx, ty, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * sc, 0.36 * sc, 4.2 * sc, 8), trunkMat);
      tr.position.y = 2.1 * sc;
      tr.castShadow = true;
      const cr1 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4 * sc, 1), leafMat);
      cr1.position.y = 5.8 * sc;
      cr1.scale.set(1.25, 0.75, 1.2);
      cr1.castShadow = true;
      const cr2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3 * sc, 1), leafMat);
      cr2.position.set(1.5, 5.2 * sc, -1.0);
      cr2.scale.set(1.15, 0.7, 1.15);
      t.add(tr, cr1, cr2);
      this.scene.add(t);
    }

    // 2 Neat Young Trees flanking the far West side of the reflecting pool (Photo 1 background!)
    for (const [tx, tz] of [[-23.5, 0.2], [-18.0, 9.8]]) {
      const ty = this._h(tx, tz) + 0.14;
      const t = new THREE.Group();
      t.position.set(tx, ty, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 2.8, 6), mat(0x5c4636, 0.94));
      tr.position.y = 1.4;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), mat(0x456e2b, 0.92, { flatShading: true }));
      cr.position.y = 3.8;
      cr.scale.set(0.92, 1.2, 0.92);
      cr.castShadow = true;
      t.add(tr, cr);
      this.scene.add(t);
    }

    // B) Outdoor Café Terrace (tables & dark chairs) nestled under the big plane trees (exact Photo 2 left!)
    const tableTopMat = mat(0x9a6d4b, 0.72);
    for (const [cx, cz] of [[7.5, 12.0], [10.2, 10.8], [13.2, 10.0], [15.8, 9.2], [8.8, 14.5], [12.5, 13.5]]) {
      const cy = this._h(cx, cz) + 0.15;
      const set = new THREE.Group();
      set.position.set(cx, cy, cz);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.82), tableTopMat);
      top.position.y = 0.74;
      top.castShadow = true;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.74, 6), darkPoleMat);
      leg.position.y = 0.37;
      set.add(top, leg);
      for (const [ox, oz] of [[-0.55, 0], [0.55, 0], [0, -0.55], [0, 0.55]]) {
        const ch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.38), darkPoleMat);
        ch.position.set(ox, 0.22, oz);
        set.add(ch);
      }
      this.scene.add(set);
    }

    // Wooden benches & low shrubs along the South/West plaza edge (clear of the 22m linear bench!)
    for (const [bx, bz, rot] of [[-9.5, 16.5, 0.35], [2.5, 16.8, 0.35], [7.5, 14.2, 0.35]]) {
      const by = this._h(bx, bz) + 0.15;
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      bg.rotation.y = rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.52), woodMat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.4, 0.08), woodMat);
      back.position.set(0, 0.78, -0.22);
      for (const lx of [-0.82, 0.82]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), darkPoleMat);
        leg.position.set(lx, 0.24, 0);
        bg.add(leg);
      }
      bg.add(seat, back);
      this.scene.add(bg);
    }

    // C) Tall Modern Dark-Charcoal Inverted-L Streetlamps along Carrer del Timbaler del Bruc (Photos 2, 3, 4!)
    for (const [lx, lz, rot] of [[11.0, 1.5, 0.65], [3.5, -8.5, 0.65], [-5.5, -19.5, 0.65], [-14.0, -30.5, 0.65]]) {
      const ly = this._h(lx, lz) + 0.15;
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      lamp.rotation.y = rot;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.2, 0.2), darkPoleMat);
      post.position.y = 3.1;
      post.castShadow = true;
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.18), darkPoleMat);
      arm1.position.set(1.0, 6.12, 0);
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.16), darkPoleMat);
      arm2.position.set(-0.6, 4.95, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.14), bulbMat);
      bulb.position.set(1.1, 6.02, 0);
      lamp.add(post, arm1, arm2, bulb);
      this.scene.add(lamp);
    }

    // D) Dark Glass Municipal Poster Totem (MUPI) on the East side of the promenade (exact Photo 2 & Photo 4!)
    {
      const mx = 7.8, mz = 7.8;
      const my = this._h(mx, mz) + 0.15;
      const mupi = new THREE.Group();
      mupi.position.set(mx, my, mz);
      mupi.rotation.y = 0.65;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.35, 0.18), darkPoleMat);
      frame.position.y = 1.18;
      frame.castShadow = true;
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 1.55, 0.21),
        new THREE.MeshStandardMaterial({ map: this._createMupiPosterTexture(), roughness: 0.35 })
      );
      poster.position.y = 1.38;
      mupi.add(frame, poster);
      this.scene.add(mupi);
    }

    // E) Dark Granite Cube Bollards + Stacked No-Vehicles / No-E-Scooters Sign at the Pompeu Fabra mouth (Photo 2!)
    for (const [cx, cz] of [[19.2, 2.5], [22.2, 0.8], [25.2, -0.8]]) {
      const cy = this._h(cx, cz) + 0.15;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.56), cubeMat);
      cube.position.set(cx, cy + 0.27, cz);
      cube.castShadow = true;
      this.scene.add(cube);
    }
    {
      const sx = 20.5, sz = 7.8;
      const sy = this._h(sx, sz) + 0.15;
      const sg = new THREE.Group();
      sg.position.set(sx, sy, sz);
      sg.rotation.y = 0.65;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.65, 8), mat(0x9ca3af, 0.45, { metalness: 0.6 }));
      pole.position.y = 1.32;
      const noVehMat = new THREE.MeshStandardMaterial({ map: this._createNoVehiclesSignTexture(), roughness: 0.45 });
      const noScootMat = new THREE.MeshStandardMaterial({ map: this._createNoScootersSignTexture(), roughness: 0.45 });
      const d1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16), [pole.material, noVehMat, noVehMat]);
      d1.rotation.x = Math.PI / 2;
      d1.position.y = 2.45;
      const d2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16), [pole.material, noScootMat, noScootMat]);
      d2.rotation.x = Math.PI / 2;
      d2.position.y = 1.75;
      sg.add(pole, d1, d2);
      this.scene.add(sg);
    }
  }

  // =========================================================================
  // 5. BBVA CORNER BANK FASCIA (Photo 2 right!) & SOUTH TERRACOTTA ARCADE (Photo 1 left!)
  // =========================================================================
  _buildBBVAAndArcadeDetails() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });

    // A) BBVA Corner Bank Fascia wrapping the SE corner of 7405006DG3070N_part1 ([11.3,-5.4] -> [20.1,-5.3] -> [25.5,-16.0], Photo 2 right!)
    const bbvaTex = this._createBBVAFasciaTexture();
    const bbvaMat = new THREE.MeshStandardMaterial({ map: bbvaTex, roughness: 0.4 });
    const orangeMat = mat(0xd1502e, 0.72);
    const glassMat = mat(0x28384a, 0.2, { metalness: 0.45 });

    const addBBVAEdge = (x0, z0, x1, z1) => {
      const dx = x1 - x0, dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const baseY = this._h(mx, mz);
      const g = new THREE.Group();
      g.position.set(mx, baseY, mz);
      g.rotation.y = yaw;
      // Dark blue BBVA header band + signature terracotta-orange overhang fascia above it (Photo 2!)
      const band = new THREE.Mesh(new THREE.BoxGeometry(L + 0.15, 0.68, 0.28), bbvaMat);
      band.position.set(0, 3.25, 0.15);
      const overhang = new THREE.Mesh(new THREE.BoxGeometry(L + 0.35, 0.38, 0.62), orangeMat);
      overhang.position.set(0, 3.76, 0.28);
      overhang.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(L - 0.5, 2.75, 0.18), glassMat);
      win.position.set(0, 1.48, 0.08);
      g.add(band, overhang, win);
      this.scene.add(g);
    };
    addBBVAEdge(11.3, -5.25, 20.2, -5.15);
    addBBVAEdge(20.2, -5.15, 25.6, -15.9);

    // B) Terracotta-framed Arched Arcade Ground Floor on the South side of Plaça de la Vila (7404721, Photo 1 far left!)
    {
      const x0 = -4.2, z0 = 29.6, x1 = 12.0, z1 = 22.3;
      const dx = x1 - x0, dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx) + Math.PI; // face NNW back into Plaça de la Vila!
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const baseY = this._h(mx, mz);
      const arcG = new THREE.Group();
      arcG.position.set(mx, baseY, mz);
      arcG.rotation.y = yaw;
      const terraMat = mat(0xb84a32, 0.82);
      const ochreMat = mat(0xdca856, 0.84);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(L, 4.2, 0.25), ochreMat);
      wall.position.set(0, 2.1, 0.08);
      arcG.add(wall);
      for (let i = 0; i < 4; i++) {
        const ax = -L * 0.37 + (L * 0.74 * i) / 3;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.18, 6, 14, Math.PI), terraMat);
        arch.position.set(ax, 2.15, 0.22);
        const shop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.15, 0.18), glassMat);
        shop.position.set(ax, 1.1, 0.18);
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.1, 0.32), terraMat);
        pil.position.set(ax - 1.85, 2.05, 0.18);
        arcG.add(arch, shop, pil);
      }
      this.scene.add(arcG);
    }
  }

  // --- Procedural Textures ---
  _createAjuntamentPlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 118);
    ctx.fillStyle = '#374151';
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AJUNTAMENT', 128, 48);
    ctx.font = '700 20px Outfit, sans-serif';
    ctx.fillText('DE MONTMELÓ', 128, 86);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createSenyeraTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 90;
    const ctx = c.getContext('2d');
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#dc2626';
      ctx.fillRect(0, i * 10, 128, 10);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createSpainFlagTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 84;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c81e1e';
    ctx.fillRect(0, 0, 128, 21);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 21, 128, 42);
    ctx.fillStyle = '#c81e1e';
    ctx.fillRect(0, 63, 128, 21);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(30, 30, 18, 24);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMontmeloFlagTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 84;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8f0f6';
    ctx.fillRect(0, 0, 128, 84);
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(0, 48, 128, 36);
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.arc(64, 42, 16, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createClockFaceTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Hour tick marks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
      ctx.stroke();
    }
    // Clock hands (10:10)
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(42, 46); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(94, 44); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBBVAFasciaTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#072146'; // signature BBVA deep navy
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let x = 64; x < 512; x += 128) ctx.fillText('BBVA', x, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMupiPosterTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(0, 0, 128, 192);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(10, 12, 108, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MONTMELÓ', 64, 118);
    ctx.font = '600 13px Outfit, sans-serif';
    ctx.fillText('Festa Major', 64, 146);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNoVehiclesSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 64, 42, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNoScootersSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 64, 44, 0, Math.PI * 2); ctx.fill();
    // Stylized e-scooter icon
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(40, 80); ctx.lineTo(82, 80);
    ctx.moveTo(48, 80); ctx.lineTo(54, 42); ctx.lineTo(64, 42);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(40, 84, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(82, 84, 7, 0, Math.PI * 2); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.16 + factor * 2.1;
    }
  }
}
