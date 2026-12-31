import * as THREE from 'three';
import { DECK_ROWS, DECK_Z_MAX, DECK_Z_MIN, deckEast, deckHeight, deckWest, northLanding } from './PlacaGranLayout.js';

/**
 * High-detail 1:1 two-level recreation of Plaça Gran (Montmeló):
 * - UPPER RAMBLA TERRACE (flush with Avinguda de Pompeu Fabra, ~2.0–2.6m ABOVE the lower plaza):
 *   grey granite tiles, iconic green-and-yellow ONCE kiosk, 4 dark granite cube bollards,
 *   tall dark-charcoal inverted-L streetlamps, clipped rectangular hedge planters + plane trees + benches,
 *   brick-pier & black iron railing parapet overlooking the sunken bowl, vine-covered wooden bus-stop pergola,
 *   angular grey concrete South balcony retaining wall + wide descending granite staircase, and North staircase.
 * - SUNKEN LOWER PLAZA (opening onto Carrer de l'Escultor Josep Llimona):
 *   warm compacted sauló sandy ground, wood-fenced children's playground (slide tower + swings),
 *   white concrete ping-pong table, 2 towering rounded dark-green cypresses, shade trees, benches,
 *   park streetlamps, perpendicular parking row with 3D parked cars + no-parking sign, and east wire fence.
 */
export class PlacaGranBuilder {
  constructor(scene, terrainSystem, collisionSystem) {
    this.scene = scene;
    this.terrain = terrainSystem;
    this.collision = collisionSystem;
    this.floorY = terrainSystem.placaGranFloor;
    this.lampBulbs = [];
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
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
    this._buildUpperPompeuFabraTerrace();
    this._buildRetainingWallsAndStaircases();
    this._buildSunkenLowerPlaza();
    this._buildDrFerranFlatAccessStreet();
    this._buildJosepLlimonaParkingAndFence();
  }

  // =========================================================================
  // 1. UPPER RAMBLA TERRACE ALONG AVINGUDA DE POMPEU FABRA (Photos 1, 2, 5!)
  // =========================================================================
  _buildUpperPompeuFabraTerrace() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const tileTex = this._createGraniteTileTexture();
    const upperDeckMat = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xcfd2d4, roughness: 0.84 });
    const darkPoleMat = mat(0x262b30, 0.45, { metalness: 0.55 });
    const cubeMat = mat(0x30363b, 0.72);
    const hedgeMat = mat(0x385e2c, 0.94, { flatShading: true });
    const woodMat = mat(0x6e472c, 0.82);
    const trunkMat = mat(0x5c4738, 0.95);
    const leafMat = mat(0x4f7d32, 0.92, { flatShading: true });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.22,
    });
    this.lampBulbs.push(bulbMat);

    // A) Continuous grey granite upper terrace deck hugging Avinguda de Pompeu Fabra's West curve
    //    and extending East to the brick-and-iron parapet & South angular concrete balcony!
    //    West curve xW(z) follows Pompeu Fabra east curb; East edge xE(z) follows the retaining wall!
    const zSteps = DECK_ROWS;
    const zMin = DECK_Z_MIN;
    const zMax = DECK_Z_MAX;
    const pos = [], uvs = [], idx = [];

    for (let i = 0; i <= zSteps; i++) {
      const z = zMin + ((zMax - zMin) * i) / zSteps;
      const xW = deckWest(z);
      const xE = deckEast(z);
      // Sample deck height cleanly from the upper street side so it stays crisp and level across the balcony!
      const yDeck = deckHeight(this.terrain, z);
      for (let j = 0; j <= 4; j++) {
        const x = xW + ((xE - xW) * j) / 4;
        pos.push(x, yDeck, z);
        uvs.push(x * 0.22, z * 0.22);
      }
    }
    for (let i = 0; i < zSteps; i++) {
      for (let j = 0; j < 4; j++) {
        const a = i * 5 + j;
        const b = a + 1;
        const d = (i + 1) * 5 + j;
        const c = d + 1;
        // Cross((d-a), (b-a)) = (+Z) x (+X) = (+Y) upward!
        idx.push(a, d, c, a, c, b);
      }
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(idx);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, upperDeckMat);
    deckMesh.receiveShadow = true;
    this.scene.add(deckMesh);

    // Close the exposed bank beside the north steps with a paved landing and
    // retaining faces down to the existing terrain.
    const landingY = deckHeight(this.terrain, -32);
    const outline = new THREE.Shape(northLanding.map(([x, z]) => new THREE.Vector2(x, -z)));
    const landingGeo = new THREE.ShapeGeometry(outline);
    landingGeo.rotateX(-Math.PI / 2);
    const landing = new THREE.Mesh(landingGeo, upperDeckMat);
    landing.position.y = landingY;
    landing.receiveShadow = true;
    this.scene.add(landing);

    const faces = [];
    for (let i = 1; i < northLanding.length - 1; i++) {
      const [x0, z0] = northLanding[i];
      const [x1, z1] = northLanding[i + 1];
      const y0 = Math.min(landingY - 0.06, this._h(x0, z0) - 0.25);
      const y1 = Math.min(landingY - 0.06, this._h(x1, z1) - 0.25);
      faces.push(x0, y0, z0, x1, y1, z1, x1, landingY, z1,
        x0, y0, z0, x1, landingY, z1, x0, landingY, z0);
    }
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
    edgeGeo.computeVertexNormals();
    const edge = new THREE.Mesh(edgeGeo, mat(0xa6a5a0, 0.9, { side: THREE.DoubleSide }));
    edge.receiveShadow = true;
    this.scene.add(edge);

    // B) Iconic Green-and-Yellow ONCE Kiosk on the upper terrace (exact Photo 1 center-left!)
    {
      const kx = 44.2, kz = 14.2;
      const ky = deckHeight(this.terrain, kz);
      const kiosk = new THREE.Group();
      kiosk.position.set(kx, ky, kz);
      kiosk.rotation.y = -0.18;

      const greyMetal = mat(0x6c757d, 0.55, { metalness: 0.35 });
      const glassMat = mat(0x3a5066, 0.15, { metalness: 0.45, transparent: true, opacity: 0.72 });
      const onceGreen = mat(0x1e6b3a, 0.5);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 1.85), greyMetal);
      base.position.y = 0.48;
      base.castShadow = true;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.45, 1.72), glassMat);
      glass.position.y = 1.65;
      // Corner mullions
      for (const mx of [-0.98, 0.98]) {
        for (const mz of [-0.86, 0.86]) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), greyMetal);
          m.position.set(mx, 1.65, mz);
          kiosk.add(m);
        }
      }
      // Roof fascia with crisp ONCE green-and-yellow signage on all 4 sides
      const onceMat = new THREE.MeshStandardMaterial({ map: this._createOnceBannerTexture(), roughness: 0.45 });
      const roofFascia = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.45, 2.15),
        [onceMat, onceMat, onceGreen, greyMetal, onceMat, onceMat]
      );
      roofFascia.position.y = 2.6;
      roofFascia.castShadow = true;
      // Small cylindrical metal bin right beside the kiosk (Photo 1!)
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.65, 10), greyMetal);
      bin.position.set(1.22, 0.32, 0.4);
      kiosk.add(base, glass, roofFascia, bin);
      this.scene.add(kiosk);
      this._addPolyCollider('once_kiosk', [
        [kx - 1.2, kz - 1.1], [kx + 1.2, kz - 1.1], [kx + 1.2, kz + 1.1], [kx - 1.2, kz + 1.1],
      ]);
    }

    // C) 4 Dark Granite Cube Bollards along the Pompeu Fabra curb in front of the ONCE kiosk (exact Photo 1!)
    for (const [cx, cz] of [[34.2, 6.2], [34.5, 10.6], [35.2, 15.0], [36.2, 19.4]]) {
      const cy = deckHeight(this.terrain, cz);
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.56), cubeMat);
      cube.position.set(cx, cy + 0.27, cz);
      cube.castShadow = true;
      cube.receiveShadow = true;
      this.scene.add(cube);
    }

    // D) Tall Modern Dark-Charcoal Inverted-L Streetlamps (exact Photos 1, 2, 5!)
    for (const [lx, lz, armDir] of [
      [35.2, -10.0, 0.0],
      [34.5, 2.5, 0.0],
      [37.2, 22.5, -0.25],
      [41.2, 36.5, -0.35],
    ]) {
      const ly = deckHeight(this.terrain, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      lamp.rotation.y = armDir;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.4, 0.22), darkPoleMat);
      post.position.y = 3.2;
      post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.22), darkPoleMat);
      arm.position.set(-1.1, 6.32, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.16), bulbMat);
      bulb.position.set(-1.3, 6.22, 0);
      lamp.add(post, arm, bulb);
      this.scene.add(lamp);
    }

    // E) Clipped Rectangular Green Hedge Planters + Lush Plane Trees + Wooden Benches (Photos 1, 2, 5!)
    const addUpperPlanterTree = (px, pz, withBench = true) => {
      const py = deckHeight(this.terrain, pz);
      const g = new THREE.Group();
      g.position.set(px, py, pz);
      g.rotation.y = pz > 12 ? -0.28 : 0.08;
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 3.8), hedgeMat);
      hedge.position.y = 0.48;
      hedge.castShadow = true;
      hedge.receiveShadow = true;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.8, 7), trunkMat);
      trunk.position.y = 2.1;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.7, 1), leafMat);
      crown.position.y = 5.3;
      crown.scale.set(1.15, 0.85, 1.15);
      crown.castShadow = true;
      g.add(hedge, trunk, crown);
      if (withBench) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.2), woodMat);
        seat.position.set(-1.35, 0.48, 0);
        seat.castShadow = true;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.44, 1.8), darkPoleMat);
        base.position.set(-1.35, 0.22, 0);
        g.add(seat, base);
      }
      this.scene.add(g);
    };

    for (const [px, pz, wb] of [
      [37.8, -14.0, false],
      [36.5, -6.5, true],
      [36.2, 1.0, true],
      [43.8, 4.5, false],
      [38.2, 23.5, true],
      [39.8, 29.0, true],
      [43.2, 40.5, false],
    ]) {
      addUpperPlanterTree(px, pz, wb);
    }

    // F) Iconic Bus Stop Shelter + Wooden Slatted Back + Lush Green Vine-Covered Pergola (exact Photo 2!)
    {
      const bx = 42.2, bz = 34.8;
      const by = deckHeight(this.terrain, bz);
      const shelter = new THREE.Group();
      shelter.position.set(bx, by, bz);
      shelter.rotation.y = -0.32;

      // Dark steel posts supporting 8.5m-long pergola (half bus shelter, half vine canopy!)
      for (const px of [-1.2, 1.2]) {
        for (const pz of [-4.2, -1.4, 1.4, 4.2]) {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.65, 8), darkPoleMat);
          p.position.set(px, 1.32, pz);
          p.castShadow = true;
          shelter.add(p);
        }
      }
      // Roof frame beams
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 8.8), darkPoleMat);
      roof.position.y = 2.66;
      roof.castShadow = true;
      shelter.add(roof);

      // Wooden horizontal slatted backrest & bench in the North half of the bus shelter (Photo 2 left!)
      for (let sy = 0.55; sy <= 1.85; sy += 0.22) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 4.6), woodMat);
        slat.position.set(1.15, sy, -1.8);
        shelter.add(slat);
      }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 4.5), woodMat);
      bench.position.set(0.82, 0.48, -1.8);
      shelter.add(bench);

      // Lush trailing green vine canopy blanketing the South half of the pergola roof (exact Photo 2!)
      const vineMat = mat(0x3f6b29, 0.94, { flatShading: true });
      for (let vz = -1.0; vz <= 4.4; vz += 1.1) {
        const v1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), vineMat);
        v1.position.set(0, 2.85, vz);
        v1.scale.set(1.45, 0.58, 1.05);
        v1.castShadow = true;
        shelter.add(v1);
      }
      this.scene.add(shelter);
    }
  }

  // =========================================================================
  // 2. RETAINING WALLS, BRICK-PIER IRON RAILING & TWO WALKABLE STAIRCASES!
  // =========================================================================
  _buildRetainingWallsAndStaircases() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const concreteWallMat = mat(0x9d9990, 0.9);
    const copingMat = mat(0xc7c3b8, 0.84);
    const brickPierMat = mat(0x9c553d, 0.86);
    const ironMat = mat(0x1f2429, 0.48, { metalness: 0.58 });
    const stoneStepMat = mat(0xb8b5ac, 0.86);
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.25,
    });
    this.lampBulbs.push(lanternGlassMat);

    const floorY = this.floorY;

    // Helper: solid retaining wall segment from (x0,z0) to (x1,z1) rising from floorY up to upper deck + parapetH
    const buildRetainingSegment = (x0, z0, x1, z1, parapetH, withBrickIronRailing = false) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      // Sample upper deck Y on the West/terrace side
      const yTop = Math.max(deckHeight(this.terrain, z0), deckHeight(this.terrain, z1));
      const totalH = (yTop - floorY) + parapetH;

      const g = new THREE.Group();
      g.position.set(mx, floorY, mz);
      g.rotation.y = yaw;

      // Solid concrete retaining wall rising from below floorY up to yTop (+ parapet if solid)
      const wallH = withBrickIronRailing ? (yTop - floorY) + 0.28 : totalH;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, wallH + 0.5, 0.48), concreteWallMat);
      wall.position.y = wallH * 0.5 - 0.25;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.25, 0.12, 0.58), copingMat);
      cap.position.y = wallH + 0.04;
      g.add(wall, cap);

      if (withBrickIronRailing) {
        // Classic Plaça Gran red-brick piers + black iron vertical-bar fence + dark lanterns (Photo 1!)
        const railH = 1.05;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), ironMat);
        topRail.position.y = wallH + railH;
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), ironMat);
        botRail.position.y = wallH + 0.14;
        g.add(topRail, botRail);
        for (let rx = -len * 0.48; rx <= len * 0.48; rx += 0.28) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, railH - 0.1, 0.03), ironMat);
          bar.position.set(rx, wallH + 0.12 + railH * 0.5, 0);
          g.add(bar);
        }
        // Brick piers with stone cap & heritage dark lantern every ~6.5m!
        const piers = Math.max(2, Math.round(len / 6.5));
        for (let i = 0; i <= piers; i++) {
          const px = -len * 0.5 + (len * i) / piers;
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.18, 0.62), brickPierMat);
          pier.position.set(px, wallH + 0.58, 0);
          pier.castShadow = true;
          const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.74), copingMat);
          pCap.position.set(px, wallH + 1.2, 0);
          const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.85, 8), ironMat);
          lPost.position.set(px, wallH + 1.68, 0);
          const lBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.28, 8), lanternGlassMat);
          lBulb.position.set(px, wallH + 2.2, 0);
          const lTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.18, 8), ironMat);
          lTop.position.set(px, wallH + 2.42, 0);
          g.add(pier, pCap, lPost, lBulb, lTop);
        }
      }
      this.scene.add(g);

      // Register wall collider along the segment
      const nx = -(z1 - z0) / len * 0.35;
      const nz = (x1 - x0) / len * 0.35;
      this._addPolyCollider(`pg_wall_${Math.round(mx)}_${Math.round(mz)}`, [
        [x0 - nx, z0 - nz], [x1 - nx, z1 - nz], [x1 + nx, z1 + nz], [x0 + nx, z0 + nz],
      ]);
    };

    // A) West Brick-Pier & Black Iron Railing Parapet overlooking the sunken plaza (Photo 1!)
    //    Runs from South of North Staircase (47.3, -21.5) -> (50.0, 12.0) -> (50.0, 24.0)
    buildRetainingSegment(47.3, -21.5, 50.0, 12.0, 1.05, true);
    buildRetainingSegment(50.0, 12.0, 50.0, 24.0, 1.05, true);

    // B) Iconic Angular Solid Grey Concrete Retaining Wall wrapping the South upper balcony (exact Photo 3 left!)
    //    Runs from (50.0, 24.0) -> (58.5, 32.0) [leaves opening for South staircase!] -> and south flank (44.0, 42.5) -> (60.5, 37.2)
    buildRetainingSegment(50.0, 24.0, 57.5, 31.2, 1.0, false);
    buildRetainingSegment(44.5, 42.6, 61.5, 37.5, 1.0, false);

    // C) Wide Walkable Grey Granite South Staircase (descending from upper balcony (58.5, 32.5) down to (66.5, 36.5) — Photo 3!)
    {
      const topY = deckHeight(this.terrain, 32.5);
      const botY = floorY + 0.06;
      const stairLen = 8.0;
      const stairW = 5.4;
      const steps = 11;
      const stGroup = new THREE.Group();
      stGroup.position.set(58.5, botY, 32.5);
      stGroup.rotation.y = -Math.atan2(4.0, 8.0); // aligns local +X with (0.894, 0.447)

      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const h = (topY - botY) * (1 - t);
        if (h < 0.08) continue;
        const run = stairLen / steps;
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(run + 0.04, h, stairW), stoneStepMat);
        stepMesh.position.set(t * stairLen + run * 0.5, h * 0.5, 0);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        stGroup.add(stepMesh);
      }
      // Side concrete cheek wall along the south edge of the staircase (Photo 3!)
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(stairLen + 0.4, (topY - botY) + 0.85, 0.42), concreteWallMat);
      cheek.position.set(stairLen * 0.5, ((topY - botY) + 0.85) * 0.35, stairW * 0.5 + 0.2);
      cheek.castShadow = true;
      stGroup.add(cheek);
      this.scene.add(stGroup);
    }

    // D) Wide Walkable North Granite Staircase with Black Iron Handrails right beside 7505506 (exact Photo 2 center-left!)
    {
      const topY = deckHeight(this.terrain, -26.5);
      const botY = floorY + 0.08;
      const stairLen = 8.5;
      const stairW = 5.8;
      const steps = 15;
      const stGroup = new THREE.Group();
      stGroup.position.set(45.8, botY, -26.5);
      stGroup.rotation.y = -Math.atan2(4.93, 8.70); // aligns local +X with (0.87, 0.493) down into the open plaza!

      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const h = (topY - botY) * (1 - t);
        if (h < 0.08) continue;
        const run = stairLen / steps;
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(run + 0.04, h, stairW), stoneStepMat);
        stepMesh.position.set(t * stairLen + run * 0.5, h * 0.5, 0);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        stGroup.add(stepMesh);
      }
      // Side retaining cheek walls flanking the staircase
      const cheekS = new THREE.Mesh(new THREE.BoxGeometry(stairLen + 0.4, (topY - botY) + 0.3, 0.36), concreteWallMat);
      cheekS.position.set(stairLen * 0.5, (topY - botY) * 0.45, stairW * 0.5 + 0.18);
      const cheekN = cheekS.clone();
      cheekN.position.z = -stairW * 0.5 - 0.18;
      stGroup.add(cheekS, cheekN);

      // Black iron handrails on both sides & center (exact Photo 5 & Photo 2!)
      const slopeAng = Math.atan2(topY - botY, stairLen);
      const railLen = Math.hypot(stairLen, topY - botY);
      for (const rz of [-stairW * 0.48, 0, stairW * 0.48]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.06, 0.06), ironMat);
        rail.position.set(stairLen * 0.5, (topY - botY) * 0.5 + 0.92, rz);
        rail.rotation.z = -slopeAng;
        stGroup.add(rail);
        for (const t of [0.05, 0.5, 0.95]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), ironMat);
          post.position.set(t * stairLen, (topY - botY) * (1 - t) + 0.45, rz);
          stGroup.add(post);
        }
      }
      this.scene.add(stGroup);
    }
  }

  // =========================================================================
  // 3. SUNKEN LOWER BOWL OF PLAÇA GRAN (Photos 1, 3, 4!)
  //    Warm sauló earth, wood-fenced playground, ping-pong table, 2 giant cypresses, shade trees & lamps!
  // =========================================================================
  _buildSunkenLowerPlaza() {
    const mat = (c, r = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const floorY = this.floorY;

    // A) Warm light-beige compacted sauló ground across the sunken lower plaza!
    const sauloMat = new THREE.MeshStandardMaterial({
      map: this._createSauloTexture(),
      roughness: 0.96,
    });
    const sauloPoly = [
      [47.5, -22.5],
      [56.2, -28.0],
      [82.5, -12.4],
      [91.5, -2.5],
      [96.0, 17.0],
      [88.0, 29.0],
      [71.0, 38.0],
      [63.0, 36.0],
      [50.2, 24.0],
    ];
    const shape = new THREE.Shape();
    shape.moveTo(sauloPoly[0][0], -sauloPoly[0][1]);
    for (let i = 1; i < sauloPoly.length; i++) {
      shape.lineTo(sauloPoly[i][0], -sauloPoly[i][1]);
    }
    shape.closePath();
    const sGeo = new THREE.ShapeGeometry(shape);
    sGeo.rotateX(-Math.PI / 2);
    const sMesh = new THREE.Mesh(sGeo, sauloMat);
    sMesh.position.y = floorY + 0.08;
    sMesh.receiveShadow = true;
    this.scene.add(sMesh);

    // Paved shopfront sidewalk promenade + ground-floor shop shutters & benches along the North facade of 7505506/7505507 (exact Photo 2!)
    {
      const sx0 = 56.4, sz0 = -27.8, sx1 = 81.8, sz1 = -12.4;
      const sdx = sx1 - sx0, sdz = sz1 - sz0;
      const sLen = Math.hypot(sdx, sdz); // ~29.7m
      const sYaw = Math.atan2(-sdz, sdx);
      const shopStrip = new THREE.Group();
      shopStrip.position.set((sx0 + sx1) * 0.5, floorY + 0.12, (sz0 + sz1) * 0.5);
      shopStrip.rotation.y = sYaw;

      // Pale grey concrete shopfront sidewalk & curb facing South (+Z local)
      const sw = new THREE.Mesh(new THREE.BoxGeometry(sLen, 0.14, 3.2), mat(0xd0cec6, 0.86));
      sw.position.set(0, 0.07, 1.5);
      sw.receiveShadow = true;
      shopStrip.add(sw);

      // Ground-floor light cream shopfront fascia + metallic rolling shutters & glass doors flush on the plinth (Photo 2!)
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(sLen - 0.5, 3.3, 0.35), mat(0xefe6d5, 0.82));
      fascia.position.set(0, 1.65, 0.05);
      fascia.receiveShadow = true;
      shopStrip.add(fascia);
      const shutterMat = mat(0x888f96, 0.55, { metalness: 0.35 });
      const doorGlassMat = mat(0x3a4d5c, 0.25, { metalness: 0.35 });
      for (let x = -sLen * 0.42; x <= sLen * 0.42; x += 4.2) {
        const isGlass = Math.abs(Math.round(x)) % 2 === 0;
        const door = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.45, 0.12), isGlass ? doorGlassMat : shutterMat);
        door.position.set(x, 1.28, 0.24);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.2), mat(0xf8fafc, 0.7));
        lintel.position.set(x, 2.62, 0.26);
        shopStrip.add(door, lintel);
      }

      // Wooden benches & grey trash bin along the shopfront sidewalk (exact Photo 2!)
      const benchWood = mat(0x6b442a, 0.82);
      const benchIron = mat(0x252b31, 0.5, { metalness: 0.5 });
      for (const bx of [-6.5, 4.5]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.5), benchWood);
        seat.position.set(bx, 0.55, 2.1);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.08), benchWood);
        back.position.set(bx, 0.84, 1.88);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), benchIron);
        legL.position.set(bx - 0.75, 0.32, 2.1);
        const legR = legL.clone();
        legR.position.x = bx + 0.75;
        shopStrip.add(seat, back, legL, legR);
      }
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.78, 10), mat(0x9ca3af, 0.5, { metalness: 0.5 }));
      bin.position.set(11.5, 0.5, 2.4);
      shopStrip.add(bin);
      this.scene.add(shopStrip);
    }

    // B) Wood-Fenced Children's Playground in the center of the sunken plaza (exact Photo 4 center!)
    {
      const px = 69.5, pz = 9.5;
      const pg = new THREE.Group();
      pg.position.set(px, floorY + 0.1, pz);
      pg.rotation.y = 0.25;

      const pW = 14.5, pD = 10.5;
      const woodFenceMat = mat(0x9b744d, 0.9);
      const softMat = mat(0xcbb38e, 0.95);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(pW, pD), softMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.02;
      pad.receiveShadow = true;
      pg.add(pad);

      // Low rustic wooden vertical-picket fence around the playground (with open entrance gap on South!)
      const buildWoodFenceEdge = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const ang = Math.atan2(-(z1 - z0), x1 - x0);
        const eg = new THREE.Group();
        eg.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
        eg.rotation.y = ang;
        const rail1 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), woodFenceMat);
        rail1.position.y = 0.72;
        const rail2 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), woodFenceMat);
        rail2.position.y = 0.28;
        eg.add(rail1, rail2);
        for (let x = -len * 0.48; x <= len * 0.48; x += 0.24) {
          const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.04), woodFenceMat);
          picket.position.set(x, 0.46, 0);
          picket.castShadow = true;
          eg.add(picket);
        }
        pg.add(eg);
      };
      buildWoodFenceEdge(-pW * 0.5, -pD * 0.5, pW * 0.5, -pD * 0.5);
      buildWoodFenceEdge(-pW * 0.5, -pD * 0.5, -pW * 0.5, pD * 0.5);
      buildWoodFenceEdge(pW * 0.5, -pD * 0.5, pW * 0.5, pD * 0.5);
      buildWoodFenceEdge(-pW * 0.5, pD * 0.5, -1.6, pD * 0.5);
      buildWoodFenceEdge(1.6, pD * 0.5, pW * 0.5, pD * 0.5);

      // Colorful Multi-Tower Slide Play Structure (red, yellow, blue, green — Photo 4!)
      const redMat = mat(0xdc2626, 0.55);
      const blueMat = mat(0x2563eb, 0.55);
      const yellowMat = mat(0xeab308, 0.55);
      const greenMat = mat(0x16a34a, 0.6);

      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 2.1), woodFenceMat);
      deck1.position.set(-2.5, 1.45, -1.0);
      const roof1 = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.2, 4), redMat);
      roof1.rotation.y = Math.PI / 4;
      roof1.position.set(-2.5, 3.45, -1.0);
      roof1.castShadow = true;
      for (const sx of [-3.4, -1.6]) {
        for (const sz of [-1.9, -0.1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.0, 0.14), woodFenceMat);
          post.position.set(sx, 1.5, sz);
          post.castShadow = true;
          pg.add(post);
        }
      }
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 2.9), yellowMat);
      slide.position.set(-2.5, 0.8, 1.35);
      slide.rotation.x = 0.52;
      slide.castShadow = true;
      // Second tower connected by a bridge
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 1.8), woodFenceMat);
      deck2.position.set(1.2, 1.35, -1.0);
      const roof2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 4), greenMat);
      roof2.rotation.y = Math.PI / 4;
      roof2.position.set(1.2, 3.1, -1.0);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.1), blueMat);
      bridge.position.set(-0.6, 1.4, -1.0);
      pg.add(deck1, roof1, slide, deck2, roof2, bridge);

      // Swing Set A-frame (Photo 4 left inside playground!)
      const swGroup = new THREE.Group();
      swGroup.position.set(4.5, 0, 1.4);
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), redMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.y = 2.45;
      swGroup.add(topBar);
      for (const lx of [-1.6, 1.6]) {
        for (const tilt of [-0.28, 0.28]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.65, 6), woodFenceMat);
          leg.position.set(lx, 1.25, Math.sin(tilt) * 1.1);
          leg.rotation.x = -tilt;
          swGroup.add(leg);
        }
      }
      for (const sx of [-0.65, 0.65]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.26), blueMat);
        seat.position.set(sx, 0.65, 0);
        swGroup.add(seat);
      }
      pg.add(swGroup);
      this.scene.add(pg);
    }

    // C) Iconic White Concrete Ping-Pong Table right in front of the playground (exact Photo 4 center foreground!)
    {
      const pp = new THREE.Group();
      pp.position.set(74.8, floorY + 0.1, 19.8);
      pp.rotation.y = 0.52;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.09, 1.52), mat(0xf1f5f9, 0.55));
      top.position.y = 0.78;
      top.castShadow = true;
      top.receiveShadow = true;
      const net = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 1.54), mat(0xd1d5db, 0.6));
      net.position.y = 0.89;
      for (const lx of [-0.9, 0.9]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 1.05), mat(0xd6d3cb, 0.82));
        leg.position.set(lx, 0.38, 0);
        leg.castShadow = true;
        pp.add(leg);
      }
      pp.add(top, net);
      this.scene.add(pp);
    }

    // D) Two Iconic Towering Rounded Dark-Green Cypresses / Conifers flanking the SE entrance (exact Photos 3 & 4!)
    const trunkMat = mat(0x5a4332, 0.95);
    const addBigCypress = (cx, cz, scale = 1.0) => {
      const g = new THREE.Group();
      g.position.set(cx, floorY + 0.08, cz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.34 * scale, 2.2 * scale, 8), trunkMat);
      tr.position.y = 1.1 * scale;
      const foliageMat = mat(0x3b6e24, 0.93, { flatShading: true });
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(2.65 * scale, 1), foliageMat);
      body.position.y = 4.5 * scale;
      body.scale.set(0.95, 1.48, 0.95);
      body.castShadow = true;
      g.add(tr, body);
      this.scene.add(g);
    };
    addBigCypress(72.0, 26.8, 1.05); // Left giant rounded cypress (Photos 3 & 4 left!)
    addBigCypress(87.2, 18.8, 1.0);  // Right giant rounded cypress (Photos 3 & 4 right!)

    // E) Lush Shade Trees, Wooden Park Benches & Slim Park Lamps inside the sunken lower bowl!
    const leafMat = mat(0x528238, 0.92, { flatShading: true });
    const autumnLeafMat = mat(0x6e8c3c, 0.92, { flatShading: true });
    for (const [tx, tz, sc, alt] of [
      [56.5, -17.0, 1.05, false],
      [63.5, -15.5, 1.05, true],
      [71.5, -11.5, 1.1, false],
      [56.5, -5.0, 1.15, false],
      [64.0, -6.5, 1.1, true],
      [73.5, -5.5, 1.25, false],
      [83.0, 1.5, 1.15, true],
      [57.0, 8.0, 1.2, false],
      [58.5, 19.0, 1.1, true],
      [81.5, 11.5, 1.05, false],
    ]) {
      const t = new THREE.Group();
      t.position.set(tx, floorY + 0.08, tz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.26 * sc, 3.8 * sc, 7), trunkMat);
      tr.position.y = 1.9 * sc;
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6 * sc, 1), alt ? autumnLeafMat : leafMat);
      cr.position.y = 5.2 * sc;
      cr.scale.set(1.15, 0.9, 1.15);
      cr.castShadow = true;
      t.add(tr, cr);
      this.scene.add(t);
    }

    const woodMat = mat(0x8a5b38, 0.82);
    const ironMat = mat(0x272d34, 0.5, { metalness: 0.5 });
    for (const [bx, bz, rot] of [
      [66.5, 22.5, 0.4],
      [78.5, 23.0, -0.5],
      [58.0, 13.5, 1.5],
      [68.0, -2.5, 0.1],
      [79.5, 6.5, -1.1],
    ]) {
      const b = new THREE.Group();
      b.position.set(bx, floorY + 0.1, bz);
      b.rotation.y = rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.52), woodMat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 0.08), woodMat);
      back.position.set(0, 0.78, -0.22);
      for (const lx of [-0.78, 0.78]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.46), ironMat);
        leg.position.set(lx, 0.24, 0);
        b.add(leg);
      }
      b.add(seat, back);
      this.scene.add(b);
    }

    // Slim modern park streetlamps inside the lower bowl (Photo 4!)
    const poleMat = mat(0x8b95a1, 0.45, { metalness: 0.6 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: new THREE.Color(0xffd07a),
      emissiveIntensity: 0.22,
    });
    this.lampBulbs.push(bulbMat);
    for (const [lx, lz] of [[65.5, 18.0], [78.0, 17.5], [89.0, 16.0], [63.5, 2.5], [76.5, 3.0]]) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, floorY + 0.08, lz);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 4.8, 8), poleMat);
      p.position.y = 2.4;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 10), poleMat);
      head.position.y = 4.85;
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 8), bulbMat);
      bulb.position.y = 4.77;
      lamp.add(p, head, bulb);
      this.scene.add(lamp);
    }
  }

  // =========================================================================
  // 3B. FLAT ACCESS STREET FROM 5 CARRER DR. FERRAN STRAIGHT INTO PLAÇA GRAN (Photos 1 & 2!)
  //     Level with the lower plaza between towers 7505507 & 7505508, with zebra crosswalk,
  //     parked cars on both sides, bollards at the park mouth, and recycling bins on Carrer Dr. Ferran!
  // =========================================================================
  _buildDrFerranFlatAccessStreet() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const floorY = this.floorY;

    // Exact straight axis from 5 Carrer Dr. Ferran (105.5, -37.5) -> Plaça Gran edge (86.6, -6.9)
    const ox = 105.5, oz = -37.5;
    const ux = -0.525, uz = 0.851;   // SW straight into Plaça Gran
    const rx = -0.851, rz = -0.525;  // NW (Right looking into Plaça Gran)
    const len = 34.5;
    const streetYaw = Math.atan2(-uz, ux); // local +X aligns with +U (SW into park)

    const g = new THREE.Group();
    g.position.set(ox, floorY + 0.14, oz);
    g.rotation.y = streetYaw;

    // Wide grey paved sidewalks (13.0m total canyon width) + crisp 7.2m flat asphalt street
    const swMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 13.0), mat(0xcfd1d3, 0.88));
    swMesh.rotation.x = -Math.PI / 2;
    swMesh.position.set(len * 0.5, 0.0, 0);
    swMesh.receiveShadow = true;
    const aspMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 7.2), mat(0x3a4048, 0.9));
    aspMesh.rotation.x = -Math.PI / 2;
    aspMesh.position.set(len * 0.5, 0.04, 0);
    aspMesh.receiveShadow = true;
    g.add(swMesh, aspMesh);

    // Zebra crosswalk right across the mouth at 5 Carrer Dr. Ferran (exact Photo 1 foreground!)
    const whiteMat = mat(0xf4f7fb, 0.65);
    for (let z = -3.0; z <= 3.0; z += 1.0) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.48), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(2.0, 0.06, z);
      g.add(stripe);
    }

    // Yellow loading/disabled bay outline on the Left (SE) side right past the crosswalk (Photo 1!)
    const yellowMat = mat(0xeab308, 0.68);
    const yBay = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 0.12), yellowMat);
    yBay.rotation.x = -Math.PI / 2;
    yBay.position.set(7.5, 0.06, -1.65);
    g.add(yBay);

    // Dark bollards along the left corner + 3 bollards at the Plaça Gran park mouth (Photo 1!)
    const bolMat = mat(0x282d33, 0.5, { metalness: 0.45 });
    for (const [bx, bz] of [[4.2, -4.1], [6.4, -4.1], [len - 0.5, -2.5], [len - 0.5, 0.0], [len - 0.5, 2.5]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 8), bolMat);
      b.position.set(bx, 0.36, bz);
      b.castShadow = true;
      g.add(b);
    }

    // Blue-and-red no-parking sign on the Left curb (Photo 1!)
    const poleMat = mat(0x8e98a4, 0.45, { metalness: 0.6 });
    const signG = new THREE.Group();
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 2.45, 8), poleMat);
    sPole.position.y = 1.22;
    const sMat = new THREE.MeshStandardMaterial({ map: this._createNoParkingSignTexture(), roughness: 0.45 });
    const sDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), [poleMat, sMat, sMat]);
    sDisc.rotation.z = Math.PI / 2;
    sDisc.position.y = 2.25;
    signG.add(sPole, sDisc);
    signG.position.set(7.5, 0, -4.0);
    g.add(signG);

    // Parallel parked 3D cars lining BOTH sides of the flat access street (exact Photo 1!)
    const leftCars = [[8.0, -2.5, 0x3b424c], [13.5, -2.5, 0x262b31], [19.2, -2.5, 0x7f1d1d], [25.0, -2.5, 0xe2e8f0]];
    const rightCars = [[9.5, 2.5, 0xdc2626], [15.2, 2.5, 0xf1f5f9], [20.8, 2.5, 0x1e3a5f], [26.8, 2.5, 0xd1d5db]];
    for (const [cx, cz, col] of leftCars) {
      const car = this._createParkedCar(col);
      car.position.set(cx, 0.04, cz);
      car.rotation.y = Math.PI;
      g.add(car);
    }
    for (const [cx, cz, col] of rightCars) {
      const car = this._createParkedCar(col);
      car.position.set(cx, 0.04, cz);
      g.add(car);
    }

    this.scene.add(g);

    // Row of 4 curbside recycling containers (blue, yellow, green, brown) on Carrer Dr. Ferran right by the corner (Photo 2 left!)
    const binBodyMat = mat(0x707882, 0.72);
    const binLids = [0x2563eb, 0xeab308, 0x16a34a, 0x7c5c43];
    for (let i = 0; i < 4; i++) {
      const fx = 100.2 - i * 1.65;
      const fz = -41.2 - i * 0.96;
      const fy = this._h(fx, fz) + 0.16;
      const bg = new THREE.Group();
      bg.position.set(fx, fy, fz);
      bg.rotation.y = -Math.atan2(0.504, 0.864);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.22, 1.02), binBodyMat);
      box.position.y = 0.61;
      box.castShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.0), mat(binLids[i], 0.6));
      lid.position.y = 1.28;
      bg.add(box, lid);
      this.scene.add(bg);
    }
  }

  // =========================================================================
  // 4. CARRER DE L'ESCULTOR JOSEP LLIMONA PERPENDICULAR PARKING & WIRE FENCE (Photos 3 & 4!)
  // =========================================================================
  _buildJosepLlimonaParkingAndFence() {
    const mat = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const floorY = this.floorY;

    // Perpendicular parking bay row along the SE edge of Plaça Gran facing Carrer de l'Escultor Josep Llimona (Photos 3 & 4!)
    // Runs along vector from (75.5, 33.8) -> (94.0, 21.8)
    const x0 = 75.5, z0 = 33.8, x1 = 94.0, z1 = 21.8;
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz); // ~22m
    const ux = dx / len, uz = dz / len;
    const nx = -uz, nz = ux; // outward toward Josep Llimona street (SE)
    const rowYaw = Math.atan2(-uz, ux);

    // Asphalt parking apron + white bay lines
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(len + 1.5, 5.2), mat(0x4b5159, 0.9));
    apron.rotation.x = -Math.PI / 2;
    apron.rotation.z = rowYaw;
    apron.position.set((x0 + x1) * 0.5 + nx * 2.5, floorY + 0.14, (z0 + z1) * 0.5 + nz * 2.5);
    apron.receiveShadow = true;
    this.scene.add(apron);

    const whitePaint = mat(0xf4f7fb, 0.65);
    const carColors = [0x1f2429, 0x30363e, 0xf1f5f9, 0x1e293b, 0x94a3b8, 0xe2e8f0, 0x334155];
    const bays = 7;
    for (let i = 0; i <= bays; i++) {
      const s = (len * i) / bays;
      const bx = x0 + ux * s + nx * 2.5;
      const bz = z0 + uz * s + nz * 2.5;
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 4.8), whitePaint);
      line.position.set(bx, floorY + 0.16, bz);
      line.rotation.y = rowYaw;
      this.scene.add(line);

      if (i < bays) {
        const ms = (len * (i + 0.5)) / bays;
        const cx = x0 + ux * ms + nx * 2.6;
        const cz = z0 + uz * ms + nz * 2.6;
        const car = this._createParkedCar(carColors[i % carColors.length]);
        car.position.set(cx, floorY + 0.16, cz);
        car.rotation.y = rowYaw + (i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        this.scene.add(car);
      }
    }

    // Blue-and-red circular No-Parking sign at the SW end of the bay row (exact Photo 4 left!)
    {
      const sg = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.04, 2.5, 8),
        mat(0x9ca3af, 0.45, { metalness: 0.6 })
      );
      pole.position.y = 1.25;
      const signTex = this._createNoParkingSignTexture();
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16),
        [mat(0x9ca3af, 0.5), signMat, signMat]
      );
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 2.3;
      sg.add(pole, disc);
      sg.position.set(x0 - ux * 0.6, floorY + 0.12, z0 - uz * 0.6);
      sg.rotation.y = rowYaw;
      this.scene.add(sg);
    }

    // Galvanized wire-mesh fence lining the East side of Carrer de l'Escultor Josep Llimona (Photo 3 right!)
    {
      const fMat = new THREE.MeshStandardMaterial({
        color: 0x6b7280,
        transparent: true,
        opacity: 0.55,
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      const fx0 = 100.5, fz0 = 40.5, fx1 = 132.0, fz1 = -12.0;
      const fLen = Math.hypot(fx1 - fx0, fz1 - fz0);
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const ax = fx0 + (fx1 - fx0) * t0, az = fz0 + (fz1 - fz0) * t0;
        const bx = fx0 + (fx1 - fx0) * t1, bz = fz0 + (fz1 - fz0) * t1;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const my = this._h(mx, mz) + 0.16;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(fLen / segs, 1.35, 0.05), fMat);
        seg.position.set(mx, my + 0.68, mz);
        seg.rotation.y = Math.atan2(-(bz - az), bx - ax);
        this.scene.add(seg);
      }
    }
  }

  _createParkedCar(colorHex) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.45 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.66, 1.75), bodyMat);
    chassis.position.y = 0.6;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 1.54), bodyMat);
    cabin.position.set(-0.15, 1.18, 0);
    cabin.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.4, 1.58), glassMat);
    glass.position.set(-0.15, 1.16, 0);
    car.add(chassis, cabin, glass);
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
  _createGraniteTileTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c8cccf';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(70,76,82,0.22)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 128; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createSauloTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d7c6a8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(155,130,96,0.25)' : 'rgba(255,248,232,0.22)';
      ctx.fillRect((i * 67) % 256, (i * 113) % 256, 3 + (i % 4), 2 + (i % 3));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.14, 0.14);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createOnceBannerTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f7a3e';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(46, 12, 164, 40);
    ctx.fillStyle = '#166534';
    ctx.font = '900 32px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ONCE', 128, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createNoParkingSignTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath(); ctx.arc(64, 64, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(28, 28); ctx.lineTo(100, 100); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setNightGlow(factor) {
    for (const m of this.lampBulbs) {
      m.emissiveIntensity = 0.22 + factor * 2.2;
    }
  }
}
