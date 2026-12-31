import * as THREE from 'three';
import streetTags from './street-tags.json' with { type: 'json' };
import { hillBounds, onHill } from './TerrainSystem.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { StationPaseoBuilder } from './landmarks/StationPaseoBuilder.js';
import { QuintanaPlazaBuilder } from './landmarks/QuintanaPlazaBuilder.js';
import { CortsCatalanesParkBuilder } from './landmarks/CortsCatalanesParkBuilder.js';
import { CortsCatalanesRamblaBuilder } from './landmarks/CortsCatalanesRamblaBuilder.js';
import { RafaelCasanovaPlazaBuilder } from './landmarks/RafaelCasanovaPlazaBuilder.js';
import { MontserratStreetBuilder } from './landmarks/MontserratStreetBuilder.js';
import { MonturiolStreetBuilder } from './landmarks/MonturiolStreetBuilder.js';
import { PlacaGranBuilder } from './landmarks/PlacaGranBuilder.js';
import { PlacaDeLaVilaBuilder } from './landmarks/PlacaDeLaVilaBuilder.js';
import { TorretaFootballBuilder } from './landmarks/TorretaFootballBuilder.js';
import { PoolsPadelBuilder } from './landmarks/PoolsPadelBuilder.js';
import { InstitutBonpreuBuilder } from './landmarks/InstitutBonpreuBuilder.js';
import { campsaBuildingIds, ErnestLluchPlazaBuilder } from './landmarks/ErnestLluchPlazaBuilder.js';
import { insideFacility } from './landmarks/PoolsPadelLayout.js';
import { CarrerVicBuilder } from './landmarks/CarrerVicBuilder.js';

/**
 * Builds the 1:1 real-scale 3D town of Montmeló draped over real DEM terrain elevation,
 * with high-contrast asphalt roads, raised sidewalks, zebra crosswalks, real street name signs,
 * bus shelters, pitched Catalan terracotta roofs, and unmistakable hero landmarks
 * (Església de Santa Maria bell tower, Ajuntament + Senyera, Plaça de la Vila fountain,
 * and Estació Rodalies with canopy & R2/R8 train).
 */
export class WorldBuilder {
  constructor(scene, worldData, collisionSystem, terrainSystem) {
    this.scene = scene;
    this.data = worldData;
    this.collision = collisionSystem;
    this.terrain = terrainSystem;
    this.carrerVic = new CarrerVicBuilder(this);
    if (this.terrain) this.terrain.vicStreetGrade = this.carrerVic.streetGrade.bind(this.carrerVic);

    this.nightMaterials = [];
    this.lampBulbMat = null;
    this.waterMeshes = [];
    this.landmarkSprites = [];
    this.stationPaseo = null;
    this.quintanaPlaza = null;
    this.cortsPark = null;
    this.cortsRambla = null;
    this.rafaelPlaza = null;
    this.montserratStreet = null;
    this.monturiolStreet = null;
    this.placaGran = null;
    this.placaVila = null;
    this.torretaFootball = null;
  }

  async build(onProgress = () => {}) {
    onProgress(0.14, 'Esculpiendo el relieve real de Montmeló (65m – 137m)...');
    this._buildTerrain();
    this._buildGreenAndSports();
    this._buildWaterAndPools();
    this._buildPlazas();

    await this._yield();
    onProgress(0.38, 'Trazando 430 calles, aceras, pasos de cebra y Rodalies...');
    await this._buildRoadsAndSidewalks();
    this._buildCrosswalks();
    this._buildRailways();

    await this._yield();
    onProgress(0.66, 'Levantando 3.622 edificios con zócalos y tejados catalanes...');
    this._buildBuildings();

    await this._yield();
    onProgress(0.84, 'Añadiendo Santa Maria, Ajuntament, Estació, señales y árboles...');
    this._buildHeroLandmarks();
    this._buildTreesAndStreetlamps();
    this.carrerVic.build();
    this._buildBusStopsAndStreetSigns();
    this._buildLandmarkMarkers();

    onProgress(1.0, '¡Montmeló 3D con relieve real listo!');
  }

  _yield() {
    return new Promise((r) => setTimeout(r, 12));
  }

  _h(x, z) {
    return this.terrain ? this.terrain.getHeightAt(x, z) : 0;
  }

  // --- 1. Real 3D Displaced Terrain Mesh ---
  _buildTerrain() {
    const elev = this.data.elevation;
    const b = this.data.meta.bounds;
    const minX = elev ? elev.minX : b.minX - 120;
    const maxX = elev ? elev.maxX : b.maxX + 120;
    const minZ = elev ? elev.minZ : b.minZ - 120;
    const maxZ = elev ? elev.maxZ : b.maxZ + 120;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    // Wide surrounding Vallès landscape plane far beneath/outside
    const outerGeo = new THREE.PlaneGeometry(8000, 8000);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMesh = new THREE.Mesh(
      outerGeo,
      new THREE.MeshStandardMaterial({ color: 0xa4b58f, roughness: 0.96 })
    );
    outerMesh.position.set(cx, -22, cz);
    outerMesh.receiveShadow = true;
    this.scene.add(outerMesh);

    // High-resolution displaced real Montmeló terrain mesh
    const segs = 136;
    const terrainGeo = new THREE.PlaneGeometry(w, d, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(0x9fb28e);   // lush valley near Riu Congost
    const cMid = new THREE.Color(0xd2ccbf);   // warm urban ground base
    const cHigh = new THREE.Color(0x8fa879);  // Mediterranean hillside pine-green
    const cSteep = new THREE.Color(0xb89c7c); // warm Catalan earth on steeper hillsides
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = this._h(wx, wz) - 0.04;
      pos.setY(i, wy);

      // Subtle elevation & slope coloring so hills and valleys read visually at a glance!
      const slope = this.terrain ? this.terrain.getSlopePercent(wx, wz) : 0;
      const inUrban =
        wx > b.minX + 60 && wx < b.maxX - 60 && wz > b.minZ + 80 && wz < b.maxZ - 60;

      if (wy > 14) {
        const t = Math.min(1, (wy - 14) / 22);
        tmpColor.copy(cMid).lerp(cHigh, 0.45 + t * 0.55);
      } else if (wy < -11) {
        const t = Math.min(1, (-11 - wy) / 10);
        tmpColor.copy(cMid).lerp(cLow, 0.45 + t * 0.5);
      } else if (!inUrban) {
        tmpColor.copy(cMid).lerp(cLow, 0.5);
      } else {
        tmpColor.copy(cMid);
      }

      if (slope > 11) {
        tmpColor.lerp(cSteep, Math.min(0.45, (slope - 11) / 22));
      }

      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainTex = this._createTerrainSubtleTexture();
    terrainTex.repeat.set(w / 24, d / 24);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(cx, 0, cz);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // --- High-resolution terrain patches (1.5m grid) for sunken Estació Jove & sunken Plaça Gran ---
    if (this.terrain && (this.terrain.pit || this.terrain.placaGranBounds)) {
      const patchBoxes = [{ aMinX: hillBounds.minX, aMaxX: hillBounds.maxX,
        aMinZ: hillBounds.minZ, aMaxZ: hillBounds.maxZ, step: hillBounds.step }];
      if (this.terrain.pit) {
        const pb = this.terrain.pitBounds || this.terrain.pit;
        let aMinX = Infinity, aMaxX = -Infinity, aMinZ = Infinity, aMaxZ = -Infinity;
        for (const [lu, lv] of [
          [pb.u0, pb.v0], [pb.u1, pb.v0], [pb.u0, pb.v1], [pb.u1, pb.v1],
        ]) {
          const wx = -224.84 + 0.9158 * lu + 0.4016 * lv;
          const wz = 199.0 - 0.4016 * lu + 0.9158 * lv;
          aMinX = Math.min(aMinX, wx); aMaxX = Math.max(aMaxX, wx);
          aMinZ = Math.min(aMinZ, wz); aMaxZ = Math.max(aMaxZ, wz);
        }
        patchBoxes.push({ aMinX, aMaxX, aMinZ, aMaxZ });
      }
      if (this.terrain.placaGranBounds) {
        const pg = this.terrain.civicCentreBounds;
        patchBoxes.push({ aMinX: pg.minX, aMaxX: pg.maxX, aMinZ: pg.minZ, aMaxZ: pg.maxZ, step: 1.5 });
      }
      if (this.terrain.torretaBounds) {
        const tb = this.terrain.torretaBounds;
        patchBoxes.push({ aMinX: tb.minX, aMaxX: tb.maxX, aMinZ: tb.minZ, aMaxZ: tb.maxZ, step: 1.25 });
      }

      const lawnColor = new THREE.Color(0x578044);
      const cw = w / segs;
      const cd = d / segs;
      const alignedHoles = patchBoxes.map(({ aMinX, aMaxX, aMinZ, aMaxZ, step }) => ({
        hx0: minX + Math.floor((aMinX - minX) / cw) * cw,
        hx1: minX + Math.ceil((aMaxX - minX) / cw) * cw,
        hz0: minZ + Math.floor((aMinZ - minZ) / cd) * cd,
        hz1: minZ + Math.ceil((aMaxZ - minZ) / cd) * cd,
        step: step || 1.5,
      }));

      // The extended survey meets Plaça Gran. Keep the finer plaza mesh in the overlap.
      if (this.terrain.placaGranBounds) {
        const survey = alignedHoles[0];
        const plaza = alignedHoles[this.terrain.pit ? 2 : 1];
        const x0 = Math.max(survey.hx0, plaza.hx0);
        const x1 = Math.min(survey.hx1, plaza.hx1);
        const z0 = Math.max(survey.hz0, plaza.hz0);
        const z1 = Math.min(survey.hz1, plaza.hz1);
        if (x0 < x1 && z0 < z1) {
          alignedHoles.splice(0, 1, ...[
            { ...survey, hz1: z0 },
            { ...survey, hz0: z1 },
            { ...survey, hx1: x0, hz0: z0, hz1: z1 },
            { ...survey, hx0: x1, hz0: z0, hz1: z1 },
          ].filter(h => h.hx0 < h.hx1 && h.hz0 < h.hz1));
        }
      }

      // Remove coarse triangles inside every high-res hole
      const oldIdx = terrainGeo.index.array;
      const keep = [];
      const px = terrainGeo.attributes.position;
      for (let i = 0; i < oldIdx.length; i += 3) {
        const a = oldIdx[i], b = oldIdx[i + 1], c = oldIdx[i + 2];
        const tx = (px.getX(a) + px.getX(b) + px.getX(c)) / 3 + cx;
        const tz = (px.getZ(a) + px.getZ(b) + px.getZ(c)) / 3 + cz;
        if (alignedHoles.some((h) => tx > h.hx0 && tx < h.hx1 && tz > h.hz0 && tz < h.hz1)) continue;
        keep.push(a, b, c);
      }
      terrainGeo.setIndex(keep);

      // Build a fine terrain patch for each engineered landmark area
      for (const { hx0, hx1, hz0, hz1, step } of alignedHoles) {
        const nx = Math.ceil((hx1 - hx0) / step);
        const nz = Math.ceil((hz1 - hz0) / step);
        const pPos = [];
        const pUv = [];
        const pCol = [];
        for (let iz = 0; iz <= nz; iz++) {
          for (let ix = 0; ix <= nx; ix++) {
            const x = hx0 + ((hx1 - hx0) * ix) / nx;
            const z = hz0 + ((hz1 - hz0) * iz) / nz;
            pPos.push(x, this._h(x, z) - 0.04, z);
            pUv.push((x - minX) / w, 1 - (z - minZ) / d);
            const onIsland = Math.hypot(x - 144.7, z - 456.9) < 8;
            const color = onIsland || insideFacility(x, z) ? lawnColor : cMid;
            pCol.push(color.r, color.g, color.b);
          }
        }
        const pIdx = [];
        for (let iz = 0; iz < nz; iz++) {
          for (let ix = 0; ix < nx; ix++) {
            const a = iz * (nx + 1) + ix;
            const b = a + 1;
            const c = a + nx + 1;
            const e = c + 1;
            pIdx.push(a, c, b, b, c, e);
          }
        }
        const patchGeo = new THREE.BufferGeometry();
        patchGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
        patchGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
        patchGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
        patchGeo.setIndex(pIdx);
        patchGeo.computeVertexNormals();
        const patch = new THREE.Mesh(patchGeo, terrainMat);
        patch.receiveShadow = true;
        this.scene.add(patch);
      }
    }

    // Distant Serralada Litoral / Vallès mountain range silhouette
    const ridgeGroup = new THREE.Group();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x7f968a,
      roughness: 1.0,
      flatShading: true,
    });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2;
      const dist = 2300 + (i % 3) * 380;
      const radius = 420 + ((i * 73) % 260);
      const height = 140 + ((i * 47) % 160);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), ridgeMat);
      cone.position.set(cx + Math.cos(ang) * dist, height * 0.42 - 15, cz + Math.sin(ang) * dist);
      cone.scale.set(1.9, 1, 1.3);
      cone.rotation.y = ang;
      ridgeGroup.add(cone);
    }
    this.scene.add(ridgeGroup);
  }

  // --- 2. Parks & Sports Areas (draped onto terrain!) ---
  _buildGreenAndSports() {
    const parkGeos = [];
    for (const area of this.data.greenAreas || []) {
      const pcx = area.p.reduce((s, q) => s + q[0], 0) / area.p.length;
      const pcz = area.p.reduce((s, q) => s + q[1], 0) / area.p.length;
      if (insideFacility(pcx, pcz)) continue;
      // Skip generic park overlay at Plaça de la Quintana (-260, 99) where our bespoke elevated plaza stands
      if (Math.hypot(pcx - -260, pcz - 99) < 28) continue;
      // Skip giant un-subdivided OSM "La Llosa" green polygon (cuts through sunken Estació Jove courtyard & rainbow stair;
      // StationPaseoBuilder already builds the entire La Llosa promenade, grass slope & east pergola plaza!)
      if (area.name && /la llosa/i.test(area.name)) continue;
      // Skip the 3 Passeig de les Corts Catalanes median islands (tagged village_green in OSM, actually reddish paved ramblas!)
      if (area.kind === 'village_green') {
        const qv = (pcx - -257.7) * 0.419 + (pcz - 98.2) * 0.908;
        if (qv > -58 && qv < -38) continue;
      }
      const g = this._polygonDrapedGeo(area.p, 0.08);
      if (g) parkGeos.push(g);
    }
    if (parkGeos.length > 0) {
      const tex = this._createGrassTexture();
      tex.repeat.set(0.08, 0.08);
      const mesh = new THREE.Mesh(
        this._merge(parkGeos),
        new THREE.MeshStandardMaterial({ map: tex, color: 0x6ca459, roughness: 0.95 })
      );
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    const sportGeos = [];
    for (const area of this.data.sportsAreas || []) {
      // Skip generic green football pitch overlay at Camp de Futbol (218, 290) rendered bespoke by TorretaFootballBuilder
      const scx = area.p.reduce((s, q) => s + q[0], 0) / area.p.length;
      const scz = area.p.reduce((s, q) => s + q[1], 0) / area.p.length;
      if (insideFacility(scx, scz)) continue;
      if (Math.hypot(scx - 218.3, scz - 290.4) < 35) continue;
      const g = this._polygonDrapedGeo(area.p, 0.11);
      if (g) sportGeos.push(g);
    }
    if (sportGeos.length > 0) {
      const mesh = new THREE.Mesh(
        this._merge(sportGeos),
        new THREE.MeshStandardMaterial({ color: 0x3b8a57, roughness: 0.85 })
      );
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  // --- 3. Riu Congost & Swimming Pools ---
  _buildWaterAndPools() {
    const riverGeos = [];
    const bankGeos = [];
    for (const w of this.data.waterways || []) {
      const sub = this._subdividePolyline(w.pts, 10);
      // Green/stone embankments on both sides
      const bank = this._polylineDrapedRibbonGeo(sub, (w.w || 16) + 8, 0.02);
      if (bank) bankGeos.push(bank);
      // River channel water
      const water = this._polylineDrapedRibbonGeo(sub, w.w || 15, 0.12);
      if (water) riverGeos.push(water);
    }

    if (bankGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(bankGeos),
        new THREE.MeshStandardMaterial({ color: 0x6c8c5b, roughness: 0.95 })
      );
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Swimming pools (flat at their local terrain height + tiled deck rim)
    const poolWaterGeos = [];
    const poolDeckGeos = [];
    for (const ring of this.data.pools || []) {
      const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const cz = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      if (insideFacility(cx, cz)) continue;
      const avgY = this._ringAvgHeight(ring);
      const deck = this._polygonFlatAtY(ring, avgY + 0.1, 1.12);
      const water = this._polygonFlatAtY(ring, avgY + 0.15, 1.0);
      if (deck) poolDeckGeos.push(deck);
      if (water) poolWaterGeos.push(water);
    }

    if (poolDeckGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(poolDeckGeos),
        new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.85 })
      );
      m.receiveShadow = true;
      this.scene.add(m);
    }

    const allWater = [...riverGeos, ...poolWaterGeos];
    if (allWater.length > 0) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x2ea0d6,
        roughness: 0.18,
        metalness: 0.22,
      });
      const waterMesh = new THREE.Mesh(this._merge(allWater), mat);
      waterMesh.receiveShadow = true;
      this.scene.add(waterMesh);
      this.waterMeshes.push(waterMesh);
    }
  }

  // --- 4. Plazas (warm Catalan stone tiles draped cleanly!) ---
  _buildPlazas() {
    const plazaGeos = [];
    for (const plaza of this.data.plazas || []) {
      // Skip oversized OSM Plaça del Mil·lenari polygon that spans 300m south across Parc Corts Catalanes
      if (plaza.name && /mil·lenari/i.test(plaza.name)) continue;
      // Skip generic flat Plaça de Rafael Casanova rendered as a 4-step amphitheater by RafaelCasanovaPlazaBuilder
      if (plaza.name && /rafael casanova/i.test(plaza.name)) continue;
      // Skip generic flat Plaça Gran rendered as a real two-level sunken plaza by PlacaGranBuilder
      if (plaza.name && /plaça gran/i.test(plaza.name)) continue;
      const subdivision = plaza.name === 'Plaça de la Vila' ? 5 : 0;
      const g = this._polygonDrapedGeo(plaza.p, 0.14, subdivision);
      if (g) plazaGeos.push(g);
    }
    if (plazaGeos.length > 0) {
      const tex = this._createPlazaStoneTexture();
      tex.repeat.set(0.28, 0.28);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xede2cf,
        roughness: 0.84,
      });
      const mesh = new THREE.Mesh(this._merge(plazaGeos), mat);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  // --- 5. High-Contrast Asphalt Roads, Raised Sidewalks, Cycleways & Dashed Markings ---
  // These footprints already have authored paving, markings or entrances.
  _hasCustomStreet(x, z) {
    return (x > -726 && x < -442 && z > 116 && z < 288) || // Montserrat, Monturiol and Rafael Casanova
      (x > -355 && x < -202 && z > 21 && z < 142) || // Corts Catalanes and Quintana
      (x > -275 && x < 82 && z > 81 && z < 253) || // Station and La Llosa
      (x > -30 && x < 145 && z > -76 && z < 48) || // Town hall and Plaça Gran
      Math.hypot(x - 64, z + 78) < 25 || // Continuous asphalt across the Dr. Ferran junctions
      (x > 118 && x < 314 && z > 175 && z < 483); // La Torreta and sports facilities
  }

  async _buildRoadsAndSidewalks() {
    // PNOA máxima actualidad, IGN. EPSG:25831, extent 436190,4599606 to 438790,4601910.
    // Both resolutions cover precisely the same ground.
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    try {
      const file = mobile ? 'montmelo-streets-mobile.webp' : 'montmelo-streets.webp';
      this.streetPhoto = await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'data/' + file);
      this.streetPhoto.colorSpace = THREE.SRGBColorSpace;
      this.streetPhoto.anisotropy = 4;
    } catch (error) {
      console.warn('Ortofoto no disponible. Se usarán los pavimentos del juego.', error);
    }
    const photoGeometries = [];
    const origin = this.data.meta.origin;
    const addPhotoStrip = (points, width, offset, road) => {
      const geo = this._polylineDrapedRibbonGeo(points, width, offset);
      if (!geo) return;
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      const referenceUv = uv.clone();
      const colors = [];
      const paved = road.drivable || road.cat === 'cycleway';
      const mappedColors = {
        asphalt: 0x535456, paving_stones: 0xb8a99c, concrete: 0xb6b5b0,
        compacted: 0xa59577, dirt: 0x967758, ground: 0x998770, wood: 0x957c61,
      };
      const base = new THREE.Color(mappedColors[streetTags[road.id]?.surface] ??
        (paved ? 0x535456 : road.cat === 'track' ? 0x998770 : 0xb9b1a3));
      for (let i = 0; i < pos.count; i++) {
        colors.push(base.r, base.g, base.b);
        referenceUv.setXY(i, (origin.utmE + pos.getX(i) - 436190) / 2600,
          (origin.utmN - pos.getZ(i) - 4599606) / 2304);
      }
      geo.setAttribute('referenceUv', referenceUv);
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      photoGeometries.push(geo);
    };
    const buckets = {
      sidewalk: [],
      asphaltMajor: [],
      asphaltStreet: [],
      pedestrian: [],
      cycleway: [],
      markings: [],
    };

    for (const road of this.data.roads || []) {
      const rawPts = road.pts;
      if (!rawPts || rawPts.length < 2) continue;
      // Skip the crooked OSM street segment of Passeig de Miquel Biada beside Estació Jove —
      // StationPaseoBuilder renders it perfectly straight, parallel to Estació Jove, ending at the sandy amphitheater!
      if (road.name === 'Passeig de Miquel Biada' && road.cat === 'street' && rawPts[0][0] < -100) continue;
      const pts = this._subdividePolyline(rawPts, /biada/i.test(road.name || '') ? 3 : 8);
      const w = road.w || 6;

      // Split at transitions so a long street can enter and leave a hand-built plaza.
      let first = 0;
      for (let i = 1; i < pts.length; i++) {
        const usePhoto = this.streetPhoto && !this._hasCustomStreet(
          (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2);
        if (i < pts.length - 1) {
          const next = this.streetPhoto && !this._hasCustomStreet(
            (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
          if (next === usePhoto) continue;
        }
        const section = pts.slice(first, i + 1);
        first = i;
        if (usePhoto) {
          // Include the curb and pavement in the same image as the carriageway.
          const sidewalk = streetTags[road.id]?.sidewalk;
          const verge = road.drivable && road.cat !== 'highway' && sidewalk !== 'no' ? 2.8 : 0;
          if (verge) {
            let pavementPoints = section;
            let pavementWidth = w + verge;
            if (sidewalk === 'left' || sidewalk === 'right') {
              pavementWidth = verge / 2;
              const offset = (w + pavementWidth) / 2 * (sidewalk === 'right' ? 1 : -1);
              pavementPoints = section.map(([x, z], j) => {
                const prev = section[Math.max(0, j - 1)];
                const next = section[Math.min(section.length - 1, j + 1)];
                const dx = next[0] - prev[0], dz = next[1] - prev[1];
                const length = Math.hypot(dx, dz) || 1;
                return [x - dz / length * offset, z + dx / length * offset];
              });
            }
            const pavement = this._polylineDrapedRibbonGeo(pavementPoints, pavementWidth, 0.15);
            if (pavement) buckets.sidewalk.push(pavement);
          }
          addPhotoStrip(section, w, road.drivable ? 0.21 : 0.16, road);
          const lanes = Number(streetTags[road.id]?.lanes);
          if (road.drivable && lanes >= 2 && !road.oneway) {
            const stripes = this._polylineDrapedDashedGeo(section, 0.14, 2.8, 3.2, 0.245);
            if (stripes) buckets.markings.push(stripes);
          }
          continue;
        }
        if (road.cat === 'pedestrian' || road.cat === 'footway' || road.cat === 'track') {
          const g = this._polylineDrapedRibbonGeo(section, w, 0.16);
          if (g) buckets.pedestrian.push(g);
        } else if (road.cat === 'cycleway') {
          const g = this._polylineDrapedRibbonGeo(section, w, 0.18);
          if (g) buckets.cycleway.push(g);
        } else {
          // Raised warm-stone sidewalk ribbon flanking both sides of the asphalt
          const sw = this._polylineDrapedRibbonGeo(section, w + 2.8, 0.15);
          if (sw) buckets.sidewalk.push(sw);

          const isMajor = road.cat === 'highway' || road.cat === 'major' || road.cat === 'collector';
          const yOff = isMajor ? 0.22 : road.cat === 'service' ? 0.18 : 0.20;
          const g = this._polylineDrapedRibbonGeo(section, w, yOff);
          if (g) {
            if (isMajor) buckets.asphaltMajor.push(g);
            else buckets.asphaltStreet.push(g);
          }

          // Crisp white dashed centerline on major/collector/wider streets
          if ((isMajor && w >= 6.4) || w >= 7.0) {
            const dashes = this._polylineDrapedDashedGeo(section, 0.18, 2.8, 3.2, yOff + 0.025);
            if (dashes) buckets.markings.push(dashes);
          }
        }
      }
    }

    const addLayer = (geos, material) => {
      if (geos.length === 0) return;
      const mesh = new THREE.Mesh(this._merge(geos), material);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    if (photoGeometries.length) {
      const grain = this._createAsphaltTexture();
      grain.repeat.set(0.55, 0.55);
      const surface = new THREE.MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.95 });
      surface.onBeforeCompile = shader => {
        shader.uniforms.streetReference = { value: this.streetPhoto };
        shader.vertexShader = 'attribute vec2 referenceUv; varying vec2 streetUv;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
          '#include <uv_vertex>\n streetUv = referenceUv;');
        shader.fragmentShader = 'uniform sampler2D streetReference; varying vec2 streetUv;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 photo = texture2D(streetReference, streetUv).rgb;
          float lum = dot(photo, vec3(0.2126, 0.7152, 0.0722));
          float chroma = max(max(photo.r, photo.g), photo.b) - min(min(photo.r, photo.g), photo.b);
          float neutral = 1.0 - smoothstep(0.025, 0.12, chroma);
          diffuseColor.rgb *= mix(0.9, 1.35, smoothstep(0.04, 0.35, lum));
          diffuseColor.rgb += vec3(0.22 * neutral * smoothstep(0.32, 0.70, lum));
        `);
      };
      addLayer(photoGeometries, surface);
    }

    const sidewalkTex = this._createSidewalkTexture();
    sidewalkTex.repeat.set(0.3, 0.3);
    addLayer(
      buckets.sidewalk,
      new THREE.MeshStandardMaterial({ map: sidewalkTex, color: 0xe2dcd0, roughness: 0.88 })
    );
    addLayer(
      buckets.pedestrian,
      new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.86 })
    );
    addLayer(
      buckets.cycleway,
      new THREE.MeshStandardMaterial({ color: 0xc2523e, roughness: 0.82 })
    );

    const asphaltTex = this._createAsphaltTexture();
    asphaltTex.repeat.set(0.18, 0.18);
    addLayer(
      buckets.asphaltStreet,
      new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0x353b45, roughness: 0.88 })
    );
    addLayer(
      buckets.asphaltMajor,
      new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0x2b3038, roughness: 0.84 })
    );
    addLayer(
      buckets.markings,
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
  }

  // --- 5b. Real OSM Zebra Crosswalks (Pasos de Cebra) ---
  _buildCrosswalks() {
    const crossings = this.data.crossings || [];
    if (crossings.length === 0) return;

    const stripeGeos = [];
    const drivableRoads = (this.data.roads || []).filter((r) => r.drivable);

    for (const [cx, cz] of crossings) {
      // Align crosswalk perpendicular to the nearest drivable road
      let bestDistSq = 18 * 18;
      let roadDir = [1, 0];
      let roadWidth = 6.2;

      for (const r of drivableRoads) {
        const pts = r.pts;
        for (let i = 0; i < pts.length - 1; i++) {
          const ax = pts[i][0], az = pts[i][1];
          const bx = pts[i + 1][0], bz = pts[i + 1][1];
          const abx = bx - ax, abz = bz - az;
          const lenSq = abx * abx + abz * abz;
          if (lenSq < 0.1) continue;
          const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cz - az) * abz) / lenSq));
          const px = ax + t * abx, pz = az + t * abz;
          const dSq = (cx - px) * (cx - px) + (cz - pz) * (cz - pz);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            const len = Math.sqrt(lenSq);
            roadDir = [abx / len, abz / len];
            roadWidth = r.w || 6.2;
          }
        }
      }

      const [ux, uz] = roadDir;
      const nx = -uz;
      const nz = ux;
      const stripeCount = Math.max(4, Math.floor(roadWidth / 0.95));
      const span = roadWidth * 0.82;

      for (let s = 0; s < stripeCount; s++) {
        const off = -span * 0.5 + (s / Math.max(1, stripeCount - 1)) * span;
        const sx = cx + nx * off;
        const sz = cz + nz * off;
        const bar = this._polylineDrapedRibbonGeo(
          [
            [sx - ux * 1.4, sz - uz * 1.4],
            [sx + ux * 1.4, sz + uz * 1.4],
          ],
          0.42,
          0.255
        );
        if (bar) stripeGeos.push(bar);
      }
    }

    if (stripeGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(stripeGeos),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
      );
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  // --- 6. Rodalies R2/R8 Railways & Platforms ---
  _buildRailways() {
    const ballastGeos = [];
    const railGeos = [];
    const sleeperGeos = [];
    const platformGeos = [];

    for (const rw of this.data.railways || []) {
      const pts = this._subdividePolyline(rw.pts, 8);
      if (rw.type === 'platform') {
        const g = this._polylineDrapedRibbonGeo(pts, 4.2, 0.72);
        if (g) platformGeos.push(g);
        continue;
      }

      const bal = this._polylineDrapedRibbonGeo(pts, 4.8, 0.12);
      if (bal) ballastGeos.push(bal);

      // Wooden/concrete railway sleepers (traviesas)
      const sleepers = this._polylineDrapedDashedGeo(pts, 2.6, 0.25, 0.75, 0.17);
      if (sleepers) sleeperGeos.push(sleepers);

      // Twin Iberian-gauge steel rails (±0.83m)
      const left = this._offsetPolyline(pts, 0.83);
      const right = this._offsetPolyline(pts, -0.83);
      const gL = this._polylineDrapedRibbonGeo(left, 0.15, 0.23);
      const gR = this._polylineDrapedRibbonGeo(right, 0.15, 0.23);
      if (gL) railGeos.push(gL);
      if (gR) railGeos.push(gR);
    }

    if (ballastGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(ballastGeos),
        new THREE.MeshStandardMaterial({ color: 0x7a736a, roughness: 0.96 })
      );
      m.receiveShadow = true;
      this.scene.add(m);
    }
    if (sleeperGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(sleeperGeos),
        new THREE.MeshStandardMaterial({ color: 0x52453b, roughness: 0.92 })
      );
      this.scene.add(m);
    }
    if (railGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(railGeos),
        new THREE.MeshStandardMaterial({ color: 0xaab4c2, roughness: 0.35, metalness: 0.78 })
      );
      this.scene.add(m);
    }
    if (platformGeos.length > 0) {
      const m = new THREE.Mesh(
        this._merge(platformGeos),
        new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.82 })
      );
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  // --- 7. 3,622 Real Catastro 3D Buildings with Sloped Foundations + Catalan Pitched Roofs! ---
  _buildBuildings() {
    const palettes = {
      resWarmOchre: { base: '#e5c493', trim: '#b88f5a', roof: 0xb85e3e, style: 'residential' },
      resTerracotta: { base: '#dc9f7d', trim: '#a96b4d', roof: 0xa84f34, style: 'residential' },
      resCream: { base: '#eee6d6', trim: '#c7bba3', roof: 0xb56445, style: 'residential' },
      resBrick: { base: '#cf8c6c', trim: '#9c5d41', roof: 0x994c34, style: 'residential' },
      resModern: { base: '#e4e8ee', trim: '#aeb8c6', roof: 0x7c8591, style: 'modern' },
      stationBrickGreen: { base: '#c55b3e', trim: '#e6e2d8', roof: 0x9b4932, style: 'brickGreen' },
      quintanaWestShops: { base: '#e6e2d6', trim: '#d5d0c3', roof: 0xa66246, style: 'quintanaShops' },
      rafaelSalmonGreen: { base: '#a8bd96', trim: '#cf8465', roof: 0xb66242, style: 'rafaelGreen' },
      rafaelCreamBrick: { base: '#f0ece2', trim: '#d8c5b2', roof: 0xb86646, style: 'rafaelCream' },
      santoCristoYellow: { base: '#f1d691', trim: '#cf8d67', roof: 0xb05d40, style: 'santoYellow' },
      santoCristoCoral: { base: '#e29880', trim: '#f2ece4', roof: 0xa8553b, style: 'santoCoral' },
      santoCristoBalconyGreen: { base: '#a5715c', trim: '#e6dcc8', roof: 0x9b533b, style: 'santoGreen' },
      riverStone: { base: '#a69582', trim: '#f2eee4', roof: 0xb45b3a, style: 'residential' },
      civic: { base: '#ebe0cc', trim: '#b3956b', roof: 0x9e5038, style: 'civic' },
      church: { base: '#e2d5bd', trim: '#b3a07e', roof: 0x9b4d32, style: 'church' },
      industrial: { base: '#c7d0d9', trim: '#8e9aa8', roof: 0x6f7c8a, style: 'industrial' },
    };

    const wallBuckets = {};
    const roofBuckets = {};
    const pitchedRoofGeos = [];
    const plinthGeos = [];
    for (const key of Object.keys(palettes)) {
      wallBuckets[key] = [];
      roofBuckets[key] = [];
    }
    const resKeys = ['resWarmOchre', 'resTerracotta', 'resCream', 'resBrick', 'resModern'];

    for (const b of this.data.buildings || []) {
      // Skip generic box at Estació Vella (-104, 136) where our hero historic station stands
      const bcx = (b.bb[0] + b.bb[2]) * 0.5;
      const bcz = (b.bb[1] + b.bb[3]) * 0.5;
      if (campsaBuildingIds.has(b.id)) continue;
      if (Math.hypot(bcx - -104.3, bcz - 135.8) < 12) continue;
      // Skip generic Catastro box for Can Quintana Masia (7104501) rendered by QuintanaPlazaBuilder
      if (b.ref === '7104501DG3070S') continue;
      // Skip generic Catastro box for Casa nº 17 (6904715) — bespoke grandparents' house in RafaelCasanovaPlazaBuilder!
      if (b.ref === '6904715DG3060S') continue;
      // Skip generic Catastro box for "El Bloque Verde" nº 9 Passatge Monturiol (6802802) — user's bespoke home building!
      if (b.ref === '6802802DG3060S') continue;
      // Skip generic Catastro boxes for Supermercat Bonpreu (6804105) & Institut Montmeló (6804106) rendered bespoke by InstitutBonpreuBuilder!
      if (b.ref === '6804105DG3060S' || b.ref === '6804106DG3060S') continue;
      // Skip generic boxes for CAP Montmeló (7607404) & Hotel Montmeló / El Tapeo (7607802) rendered bespoke by ErnestLluchPlazaBuilder!
      if (b.ref === '7607404DG3070N' || b.ref === '7607802DG3070N') continue;
      // Skip generic Catastro boxes for l'Ajuntament de Montmeló & modern limestone annex rendered bespoke by PlacaDeLaVilaBuilder!
      if (/^7305401DG3070N_part[12567]$/.test(b.id)) continue;
      // Skip generic Catastro boxes for La Torreta octagonal gatehouse & ivy-draped football clubhouse rendered bespoke by TorretaFootballBuilder!
      if (b.id === '7601302DG3070S_part1' || b.id === '7601302DG3070S_part3' || b.id === '7601303DG3070S_part3') continue;
      if (b.id === '7601303DG3070S_part1' || b.id === '7601303DG3070S_part2') continue;
      // Skip generic shop-style boxes of walled house lot across Carrer Saragossa (bespoke in MontserratStreetBuilder)
      if (b.id === '6903717DG3060S_part1' || b.id === '6903717DG3060S_part4') continue;
      // Skip East side Passatge Monturiol yard & stone/brick garage footprints rendered bespoke by MonturiolStreetBuilder!
      if (b.id === '6802209DG3060S_part1' || b.id === '6802209DG3060S_part2') continue;

      const key = this._pickPaletteKey(b, resKeys);

      // Sample real terrain across footprint corners so buildings NEVER float on hillsides!
      let minG = Infinity;
      let maxG = -Infinity;
      for (const [px, pz] of b.p) {
        const y = this._h(px, pz);
        if (y < minG) minG = y;
        if (y > maxG) maxG = y;
      }

      const foundationY = minG - 2.6;
      const baseFloorY = maxG;
      const topY = baseFloorY + b.h;
      this.carrerVic.addFacade(b, baseFloorY);

      // Stone plinth / hillside foundation from foundationY to baseFloorY + 0.45m
      const plinth = this._buildWallsBandGeo(b.p, null, foundationY, baseFloorY + 0.42);
      if (plinth) plinthGeos.push(plinth);

      // Main architectural facade from baseFloorY + 0.42m to topY
      const wallGeo = this._buildWallsBandGeo(b.p, b.holes, baseFloorY + 0.42, topY);
      if (wallGeo) wallBuckets[key].push(wallGeo);

      // Pitched Catalan terracotta roof on 1–3 story residential houses & church!
      const isPitchedCandidate =
        !b.holes &&
        b.p.length >= 3 &&
        b.p.length <= 8 &&
        b.u !== '3_industrial' &&
        (b.f <= 3 || b.st === 'church');

      if (isPitchedCandidate) {
        const pitched = this._buildPitchedRoofGeo(b.p, topY, b.st === 'church' ? 3.2 : 1.85);
        if (pitched) {
          pitchedRoofGeos.push(pitched);
          continue;
        }
      }

      // Flat Mediterranean terrace roof with slight raised parapet rim
      const roofGeo = this._polygonFlatAtY(b.p, topY + 0.02, 1.0, b.holes);
      if (roofGeo) roofBuckets[key].push(roofGeo);
      const parapet = this._buildWallsBandGeo(b.p, null, topY, topY + 0.55);
      if (parapet) wallBuckets[key].push(parapet);
    }

    // Hillside stone plinth mesh (grounds every building crisply onto slopes & sidewalks!)
    if (plinthGeos.length > 0) {
      const plinthMesh = new THREE.Mesh(
        this._merge(plinthGeos),
        new THREE.MeshStandardMaterial({ color: 0x6f6c66, roughness: 0.94 })
      );
      plinthMesh.castShadow = true;
      plinthMesh.receiveShadow = true;
      this.scene.add(plinthMesh);
    }

    // Pitched Catalan clay-tile roofs (warm terracotta color + roof tile stripes!)
    if (pitchedRoofGeos.length > 0) {
      const tileTex = this._createRoofTileTexture();
      tileTex.repeat.set(0.35, 0.35);
      const pitchedMesh = new THREE.Mesh(
        this._merge(pitchedRoofGeos),
        new THREE.MeshStandardMaterial({
          map: tileTex,
          color: 0xc25f3f,
          roughness: 0.86,
        })
      );
      pitchedMesh.castShadow = true;
      pitchedMesh.receiveShadow = true;
      this.scene.add(pitchedMesh);
    }

    // Merged facade walls & flat roofs by palette
    for (const [key, cfg] of Object.entries(palettes)) {
      if (wallBuckets[key].length > 0) {
        const { map, emissiveMap } = this._createFacadeTextures(cfg.base, cfg.trim, cfg.style);
        const mat = new THREE.MeshStandardMaterial({
          map,
          emissive: new THREE.Color(0xffcf82),
          emissiveMap,
          emissiveIntensity: 0.0,
          roughness: cfg.style === 'industrial' ? 0.72 : 0.84,
          metalness: cfg.style === 'industrial' ? 0.16 : 0.04,
        });
        this.nightMaterials.push(mat);

        const wallMesh = new THREE.Mesh(this._merge(wallBuckets[key]), mat);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        this.scene.add(wallMesh);
      }

      if (roofBuckets[key].length > 0) {
        const roofMat = new THREE.MeshStandardMaterial({
          color: cfg.roof,
          roughness: 0.9,
          metalness: 0.05,
        });
        const roofMesh = new THREE.Mesh(this._merge(roofBuckets[key]), roofMat);
        roofMesh.receiveShadow = true;
        this.scene.add(roofMesh);
      }
    }
  }

  _buildPitchedRoofGeo(ring, baseY, peakHeight) {
    // Pyramid / hipped Catalan terracotta roof toward footprint centroid
    let cx = 0, cz = 0;
    for (const [x, z] of ring) {
      cx += x;
      cz += z;
    }
    cx /= ring.length;
    cz /= ring.length;

    // Ensure consistent outward orientation
    const r = this._ensureCCW(ring, true);
    const positions = [];
    const uvs = [];

    for (let i = 0; i < r.length; i++) {
      const [x0, z0] = r[i];
      const [x1, z1] = r[(i + 1) % r.length];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 0.1) continue;
      // Slightly overhanging eave (1.03x)
      const ex0 = cx + (x0 - cx) * 1.03;
      const ez0 = cz + (z0 - cz) * 1.03;
      const ex1 = cx + (x1 - cx) * 1.03;
      const ez1 = cz + (z1 - cz) * 1.03;

      // Upward-facing triangle: (ex0, ex1, peak)
      positions.push(
        ex0, baseY, ez0,
        cx, baseY + peakHeight, cz,
        ex1, baseY, ez1
      );
      uvs.push(0, 0, segLen * 0.25, 1.5, segLen * 0.5, 0);
    }

    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  _pickPaletteKey(b, resKeys) {
    if (b.st === 'church') return 'church';
    if (b.u === '4_3_publicServices' || b.st === 'government' || b.st === 'train_station') return 'civic';
    if (b.u === '3_industrial') return 'industrial';
    // Historic salmon-pink Modernista Torreta villa nestled inside Jardins de La Torreta (Photo 2 top-left!)
    if (b.ref === '7601302DG3070S') return 'santoCristoCoral';
    // BBVA corner block & West cream-yellow building framing Plaça de la Vila (Photos 1, 2, 4!)
    if (b.ref === '7405006DG3070N') return 'resTerracotta';
    if (b.ref === '7305402DG3070N' || b.ref === '7305403DG3070N') return 'resCream';
    // Iconic tall 10–11 story towers framing the NE edge of Plaça Gran (Photos 2, 3, 4!)
    if (b.ref === '7505509DG3070N') return 'resBrick'; // brown-brick narrow tower with white balconies
    if (b.ref === '7505506DG3070N' || b.ref === '7505507DG3070N' || b.ref === '7505508DG3070N') return 'resCream';
    // Cream-yellow 5-story corner block north of the Lluís Companys dirt parking lot (Photos 3 & 4!)
    if (b.ref === '7002101DG3070S') return 'santoCristoYellow';
    // Iconic 5-story red-brick blocks with green awnings behind Estació de Montmeló (Photos 1 & 2!)
    if (b.ref && b.ref.startsWith('700210') && b.f >= 4) return 'stationBrickGreen';
    // Pale-cream 3-story row houses with grey/red rolling shutters & white balconies on West side of Plaça de la Quintana!
    if (b.ref === '7104502DG3070S' && b.f >= 2) return 'quintanaWestShops';
    // Real Plaça de Rafael Casanova terraced townhouses!
    if (b.ref) {
      // NE cream-white townhouses (Photo 3 right)
      if (/^690470[678]DG3060S$/.test(b.ref)) return 'rafaelCreamBrick';
      // All salmon-terracotta brick + sage-green stucco townhouses around Plaça de Rafael Casanova (Photos 1, 2, 4, 6!)
      if (
        /^69047(09|10|11|12|13|14|15|16|17)DG3060S$/.test(b.ref) ||
        /^690350[1-9]DG3060S$/.test(b.ref) ||
        /^690370[2-6]DG3060S$/.test(b.ref)
      ) {
        return 'rafaelSalmonGreen';
      }
      // Carrer de Montserrat -> Barrio de Santo Cristo authentic building facades (Photos 3, 4, 5, 6!)
      if (b.ref === '6802801DG3060S' || b.ref === '6802812DG3060S') return 'santoCristoYellow';
      if (b.ref === '6803501DG3060S' || b.ref === '6803502DG3060S') return 'santoCristoCoral';
      // Passatge de Monturiol authentic building facades (Photos 1, 2, 3, 4!)
      if (b.ref === '7604307DG3070S' || b.ref === '7604306DG3070S') return 'riverStone'; // stone houses by Pompeu Fabra
      if (b.ref === '6802803DG3060S') return 'resModern'; // crisp white building south of Bloque Verde nº 9
      if (b.id === '6802804DG3060S_part3') return 'santoCristoCoral'; // salmon-pink 2-story house (#7)
      if (b.ref === '6802804DG3060S') return 'resModern'; // white Catalan gabled house behind the giant pine
      if (b.ref === '6802210DG3060S') return 'resTerracotta'; // warm peach-apricot & ochre East corner houses
      if (b.ref === '6802207DG3060S' || b.ref === '6802208DG3060S') return 'resCream'; // cream/ochre 59 Carrer Sant Crist corner
      if (
        /^68028(09|10|11)DG3060S$/.test(b.ref) ||
        /^67020(01|12|13)DG3060S$/.test(b.ref)
      ) {
        return 'santoCristoBalconyGreen';
      }
      if (/^670210[1-4]DG3060S$/.test(b.ref) || /^680350[3-5]DG3060S$/.test(b.ref)) {
        return 'resCream';
      }
    }
    // Red-brick (obra vista) 3–4 story blocks flanking Passeig de les Corts Catalanes toward Plaça Rafael Casanova!
    if (b.f >= 3 && b.bb) {
      const bx = (b.bb[0] + b.bb[2]) * 0.5;
      const bz = (b.bb[1] + b.bb[3]) * 0.5;
      const qu = (bx - -257.7) * 0.908 + (bz - 98.2) * -0.419;
      const qv = (bx - -257.7) * 0.419 + (bz - 98.2) * 0.908;
      if (qu >= -196 && qu <= -60 && ((qv >= -82 && qv <= -55) || (qv >= -40 && qv <= -12))) {
        return 'stationBrickGreen';
      }
    }

    let hash = 0;
    const ref = b.ref || b.id;
    for (let i = 0; i < ref.length; i++) {
      hash = (hash * 31 + ref.charCodeAt(i)) | 0;
    }
    hash = Math.abs(hash);

    if (b.y && b.y >= 2000) {
      return hash % 3 === 0 ? 'resModern' : resKeys[hash % resKeys.length];
    }
    if (b.y && b.y < 1965) {
      return hash % 2 === 0 ? 'resWarmOchre' : 'resCream';
    }
    return resKeys[hash % 4];
  }

  _buildWallsBandGeo(exterior, holes, yBottom, yTop) {
    const height = yTop - yBottom;
    if (height <= 0.05) return null;

    const rings = [this._ensureCCW(exterior, true)];
    if (holes) {
      for (const h of holes) rings.push(this._ensureCCW(h, false));
    }

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    let vOffset = 0;

    for (const ring of rings) {
      let uDist = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x0, z0] = ring[i];
        const [x1, z1] = ring[(i + 1) % ring.length];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;

        const nx = dz / len;
        const nz = -dx / len;

        positions.push(
          x0, yBottom, z0,
          x1, yBottom, z1,
          x1, yTop, z1,
          x0, yTop, z0
        );
        normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);

        const u0 = uDist / 12.0;
        const u1 = (uDist + len) / 12.0;
        const vTop = height / 12.2;
        uvs.push(u0, 0, u1, 0, u1, vTop, u0, vTop);

        indices.push(vOffset, vOffset + 2, vOffset + 1, vOffset, vOffset + 3, vOffset + 2);
        vOffset += 4;
        uDist += len;
      }
    }

    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  // --- 8. Iconic Recognizable Hero Landmarks of Montmeló! ---
  _buildHeroLandmarks() {
    const pois = this.data.pois || [];
    const findPoi = (re) => pois.find((p) => re.test(p.name));

    // A) PLAÇA DE LA VILA & L'AJUNTAMENT DE MONTMELÓ (0, 0): Hero bespoke Town Hall, reflecting pool, long bench, trees & BBVA!
    this.placaVila = new PlacaDeLaVilaBuilder(this.scene, this.terrain, this.collision);
    this.placaVila.build();
    this.waterMeshes.push(...this.placaVila.waterMeshes);

    // B) ESGLÉSIA DE SANTA MARIA: Iconic tall stone bell tower (Campanar) + Cross
    const church = findPoi(/santa maria/i);
    if (church) {
      this._buildChurchBellTower(church.x, church.z);
    }

    // D) ESTACIÓ DE MONTMELÓ + CAFETERIA TERRACE + CARRER LLUÍS COMPANYS + EL PASEO PEATONAL!
    this.stationPaseo = new StationPaseoBuilder(this.scene, this.terrain, this.collision);
    this.stationPaseo.build();

    // E) PLAÇA DE LA QUINTANA (Stone retaining wall, White tensile canopy, Palms, Topiaries, Can Quintana & Churrería!)
    this.quintanaPlaza = new QuintanaPlazaBuilder(this.scene, this.terrain, this.collision);
    this.quintanaPlaza.build();

    // F) PARC DE CORTS CATALANES (Lush park directly North of Plaça de la Quintana!)
    this.cortsPark = new CortsCatalanesParkBuilder(this.scene, this.terrain);
    this.cortsPark.build();

    // G) PASSEIG DE LES CORTS CATALANES RAMBLA (3 reddish-brown paved tree-lined islands to Plaça Rafael Casanova!)
    this.cortsRambla = new CortsCatalanesRamblaBuilder(this.scene, this.terrain);
    this.cortsRambla.build();

    // H) PLAÇA DE RAFAEL CASANOVA + HERO BESPOKE CASA Nº 17 (6904715DG3060S)!
    this.rafaelPlaza = new RafaelCasanovaPlazaBuilder(this.scene, this.terrain, this.data);
    this.rafaelPlaza.build();

    // I) CARRER DE MONTSERRAT -> BARRIO DE SANTO CRISTO (Raised speed bump, Magnolias, Benches & Signs!)
    this.montserratStreet = new MontserratStreetBuilder(this.scene, this.terrain);
    this.montserratStreet.build();

    // J) PASSATGE DE MONTURIOL + HERO BESPOKE "BLOQUE VERDE Nº 9" (6802802DG3060S) + WALKABLE PORTAL INTERIOR!
    this.monturiolStreet = new MonturiolStreetBuilder(this.scene, this.terrain, this.collision);
    this.monturiolStreet.build();

    // K) PLAÇA GRAN (Two-level sunken plaza: upper Pompeu Fabra ONCE terrace + lower playground & Josep Llimona!)
    this.placaGran = new PlacaGranBuilder(this.scene, this.terrain, this.collision);
    this.placaGran.build();

    // L) LA TORRETA, SALA POLIVALENT & CAMP DE FUTBOL MUNICIPAL (Gatehouse, Amphitheater, Faceted Hall, Pitch & Boulder Wall!)
    this.torretaFootball = new TorretaFootballBuilder(this.scene, this.terrain, this.collision);
    this.torretaFootball.build();
    this.poolsPadel = new PoolsPadelBuilder(this.scene, this.terrain, this.collision);
    this.poolsPadel.build();

    // M) INSTITUT MONTMELÓ & SUPERMERCAT BONPREU (Av. del Mil·lenari & C/ Poeta Joan Maragall!)
    this.institutBonpreu = new InstitutBonpreuBuilder(this.scene, this.terrain, this.collision);
    this.institutBonpreu.build();

    // N) PLAÇA ERNEST LLUCH: CAP Montmeló, Hotel + El Tapeo, gasolinera Campsa & parc infantil
    this.ernestLluch = new ErnestLluchPlazaBuilder(this.scene, this.terrain, this.collision);
    this.ernestLluch.build();
  }

  _buildPlacaDeLaVilaProps(x, z) {
    const y = this._h(x, z);
    const group = new THREE.Group();
    group.position.set(x, y + 0.14, z);

    // Circular Catalan stone fountain basin
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.85 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 20), stoneMat);
    rim.position.y = 0.35;
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(rim);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.2,
    });
    const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.12, 20), waterMat);
    waterDisc.position.y = 0.62;
    group.add(waterDisc);
    this.waterMeshes.push(waterDisc);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.8, 12), stoneMat);
    pedestal.position.y = 1.0;
    pedestal.castShadow = true;
    group.add(pedestal);

    const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.45, 0.35, 14), stoneMat);
    topBowl.position.y = 1.9;
    topBowl.castShadow = true;
    group.add(topBowl);

    // 6 wooden benches around the fountain
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c333d, roughness: 0.6, metalness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const bx = Math.cos(ang) * 7.2;
      const bz = Math.sin(ang) * 7.2;
      if (this.collision.isInsideAnyBuilding(x + bx, z + bz, 1.2)) continue;
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      bench.rotation.y = -ang + Math.PI * 0.5;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.52), woodMat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.08), woodMat);
      back.position.set(0, 0.76, -0.22);
      back.castShadow = true;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.48), ironMat);
      legL.position.set(-0.75, 0.24, 0);
      const legR = legL.clone();
      legR.position.x = 0.75;
      bench.add(seat, back, legL, legR);
      group.add(bench);
    }

    this.scene.add(group);
  }

  _buildChurchBellTower(x, z) {
    const y = this._h(x, z);
    const tower = new THREE.Group();
    tower.position.set(x + 4.5, y, z - 2.0);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdfd1b8, roughness: 0.88 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a323e, roughness: 0.8 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xb85234, roughness: 0.82 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x222831, metalness: 0.7, roughness: 0.4 });

    // Square stone bell tower shaft (24m tall — iconic landmark!)
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(5.2, 23, 5.2), stoneMat);
    shaft.position.y = 11.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tower.add(shaft);

    // Belfry arches on all 4 sides near top
    for (let i = 0; i < 4; i++) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.0, 0.35), darkMat);
      const ang = (i * Math.PI) / 2;
      arch.position.set(Math.sin(ang) * 2.55, 19.6, Math.cos(ang) * 2.55);
      arch.rotation.y = ang;
      tower.add(arch);
    }

    // Terracotta pyramidal spire
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.0, 5.5, 4), tileMat);
    spire.position.y = 25.7;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    tower.add(spire);

    // Cross at peak
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 0.22), metalMat);
    crossV.position.y = 29.4;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.22), metalMat);
    crossH.position.y = 29.9;
    tower.add(crossV, crossH);

    this.scene.add(tower);
  }

  _buildAjuntamentFlagAndClock(x, z) {
    // Place Senyera flagpole right on the open plaza side of the Ajuntament
    const safe = this.collision.findSafePoint(x + 6, z + 8, 1.5);
    const y = this._h(safe.x, safe.z);
    const group = new THREE.Group();
    group.position.set(safe.x, y, safe.z);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 10.5, 8), poleMat);
    pole.position.y = 5.25;
    pole.castShadow = true;
    group.add(pole);

    // Senyera (Catalan red & yellow stripes flag!)
    const fc = document.createElement('canvas');
    fc.width = 128;
    fc.height = 84;
    const fctx = fc.getContext('2d');
    for (let i = 0; i < 9; i++) {
      fctx.fillStyle = i % 2 === 0 ? '#facc15' : '#dc2626';
      fctx.fillRect(0, (i * 84) / 9, 128, 84 / 9 + 1);
    }
    const flagTex = new THREE.CanvasTexture(fc);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.55),
      new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.75 })
    );
    flag.position.set(1.22, 9.55, 0);
    group.add(flag);

    this.scene.add(group);
  }

  _buildRodaliesStationProps(x, z) {
    // Find nearest railway segment to place a stylized Rodalies R2/R8 commuter train & station canopy!
    let bestPt = [x, z];
    let bestDir = [1, 0];
    let bestDist = Infinity;

    for (const rw of this.data.railways || []) {
      if (rw.type !== 'rail') continue;
      for (let i = 0; i < rw.pts.length - 1; i++) {
        const ax = rw.pts[i][0], az = rw.pts[i][1];
        const bx = rw.pts[i + 1][0], bz = rw.pts[i + 1][1];
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const d = Math.hypot(mx - x, mz - z);
        if (d < bestDist) {
          bestDist = d;
          bestPt = [mx, mz];
          const len = Math.hypot(bx - ax, bz - az) || 1;
          bestDir = [(bx - ax) / len, (bz - az) / len];
        }
      }
    }

    const [tx, tz] = bestPt;
    const ty = this._h(tx, tz);
    const angle = Math.atan2(bestDir[0], bestDir[1]);

    // Stylized 3-car Rodalies R2/R8 train on the real tracks!
    const train = new THREE.Group();
    train.position.set(tx, ty + 0.35, tz);
    train.rotation.y = angle;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.15 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }); // Rodalies orange!
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.4 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65 });

    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Group();
      car.position.z = c * 17.5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.3, 16.4), bodyMat);
      body.position.y = 2.05;
      body.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.58, 16.42), orangeMat);
      stripe.position.y = 1.1;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.05, 14.6), glassMat);
      win.position.y = 2.45;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 16.0), roofMat);
      roof.position.y = 3.85;
      car.add(body, stripe, win, roof);
      train.add(car);
    }
    this.scene.add(train);

    // Orange Rodalies "R2 · R8 MONTMELÓ" station totem near the station entrance
    const safe = this.collision.findSafePoint(x, z, 2.0);
    const sy = this._h(safe.x, safe.z);
    const totem = this._createStationSignMesh();
    totem.position.set(safe.x, sy, safe.z);
    this.scene.add(totem);
  }

  _createStationSignMesh() {
    const group = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.4, 8), poleMat);
    p1.position.set(-1.7, 2.2, 0);
    const p2 = p1.clone();
    p2.position.x = 1.7;
    group.add(p1, p2);

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ea580c'; // Rodalies Catalunya iconic orange
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px Outfit, sans-serif';
    ctx.fillText('R2 · R8', 24, 66);
    ctx.font = '700 44px Outfit, sans-serif';
    ctx.fillText('ESTACIÓ MONTMELÓ', 24, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 1.25, 0.18),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
    );
    board.position.y = 3.85;
    board.castShadow = true;
    group.add(board);
    return group;
  }

  // --- 9. Bus Stops (Marquesinas) & Real Catalan Street Name Signs ---
  _buildBusStopsAndStreetSigns() {
    // A) 14 Real OSM Bus Stops
    const busFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.45 });
    const busGlassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.45,
      roughness: 0.2,
    });
    const busAccentMat = new THREE.MeshStandardMaterial({ color: 0xe85d3f, roughness: 0.5 });

    for (const stop of this.data.busStops || []) {
      const safe = this.collision.findSafePoint(stop.x, stop.z, 1.4);
      const y = this._h(safe.x, safe.z);
      const shelter = new THREE.Group();
      shelter.position.set(safe.x, y + 0.12, safe.z);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.5), busFrameMat);
      roof.position.y = 2.45;
      roof.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 0.08), busGlassMat);
      back.position.set(0, 1.25, -0.65);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.42), busAccentMat);
      bench.position.set(0, 0.52, -0.32);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6), busFrameMat);
      pole.position.set(1.85, 1.4, 0.4);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.08), busAccentMat);
      sign.position.set(1.85, 2.55, 0.4);

      shelter.add(roof, back, bench, pole, sign);
      this.scene.add(shelter);
    }

    // B) Real Montmeló Street Name Plaques at intersections (capped cleanly at ~65 for crispness)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, metalness: 0.5, roughness: 0.5 });
    const signs = (this.data.streetSigns || []).slice(0, 65);
    for (const s of signs) {
      if (this.collision.isInsideAnyBuilding(s.x, s.z, 0.9)) continue;
      const y = this._h(s.x, s.z);
      const g = new THREE.Group();
      g.position.set(s.x, y + 0.12, s.z);
      g.rotation.y = s.angle;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.1, 6), poleMat);
      pole.position.y = 1.55;
      g.add(pole);

      const tex = this._createStreetPlaqueTexture(s.name);
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.36, 0.05),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })
      );
      plaque.position.y = 2.95;
      g.add(plaque);
      this.scene.add(g);
    }
  }

  _createStreetPlaqueTexture(streetName) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    // Classic Catalan street plaque: off-white background with deep blue border & text
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 54);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '700 20px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = streetName.length > 22 ? streetName.slice(0, 21) + '…' : streetName;
    ctx.fillText(text, 128, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- 10. Instanced Mediterranean Trees (Parks + Avenue Plataners!) & Terrain-Following Streetlamps ---
  _buildTreesAndStreetlamps() {
    const treePositions = [];
    for (const [x, z] of this.data.trees || []) {
      if (insideFacility(x, z)) continue;
      if (this.carrerVic.covers(x, z)) continue;
      if (!this.collision.isInsideAnyBuilding(x, z, 1.5)) {
        treePositions.push([x, z, 1.0]);
      }
    }

    // Trees in parks & green zones
    for (const pt of this._sampleParkTrees(300)) treePositions.push(pt);

    // Street-lining Mediterranean plataners along major avenues & boulevards!
    let treeAcc = 0;
    for (const road of this.data.roads || []) {
      if (!['major', 'collector'].includes(road.cat)) continue;
      const spacing = 26;
      const offset = (road.w || 8) * 0.5 + 1.85;
      for (let i = 0; i < road.pts.length - 1; i++) {
        const dx = road.pts[i + 1][0] - road.pts[i][0];
        const dz = road.pts[i + 1][1] - road.pts[i][1];
        const segLen = Math.hypot(dx, dz);
        if (segLen < 1) continue;
        let d = spacing - (treeAcc % spacing);
        while (d < segLen && treePositions.length < 560) {
          const t = d / segLen;
          const nx = -dz / segLen;
          const nz = dx / segLen;
          const tx = road.pts[i][0] + dx * t - nx * offset;
          const tz = road.pts[i][1] + dz * t - nz * offset;
          if (Math.hypot(tx - 144.7, tz - 456.9) > 20 && !this.carrerVic.covers(tx, tz) && !this.collision.isInsideAnyBuilding(tx, tz, 2.0)) {
            treePositions.push([tx, tz, 0.92]);
          }
          d += spacing;
        }
        treeAcc += segLen;
      }
    }

    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.0, 6);
      trunkGeo.translate(0, 1.5, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4b38, roughness: 0.95 });

      const crownGeo = new THREE.IcosahedronGeometry(2.2, 1);
      crownGeo.translate(0, 4.3, 0);
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0x57924d,
        roughness: 0.88,
        flatShading: true,
      });

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
      trunkInst.castShadow = true;
      crownInst.castShadow = true;
      crownInst.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      const greens = [0x4c8644, 0x5c9b52, 0x6ba656, 0x3f7844];

      for (let i = 0; i < treePositions.length; i++) {
        const [x, z, scale] = treePositions[i];
        dummy.position.set(x, this._h(x, z), z);
        dummy.rotation.y = (i * 1.73) % (Math.PI * 2);
        dummy.scale.set(scale, scale * (0.92 + (i % 4) * 0.08), scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        crownInst.setMatrixAt(i, dummy.matrix);
        color.setHex(greens[i % greens.length]);
        crownInst.setColorAt(i, color);
      }

      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      this.scene.add(trunkInst, crownInst);
    }

    // Streetlamps on terrain height
    const lampPositions = [];
    let acc = 0;
    for (const road of this.data.roads || []) {
      if (!['major', 'collector', 'street'].includes(road.cat)) continue;
      const spacing = road.cat === 'street' ? 36 : 26;
      const offset = (road.w || 6) * 0.5 + 0.85;
      const pts = road.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dz = pts[i + 1][1] - pts[i][1];
        const segLen = Math.hypot(dx, dz);
        if (segLen < 1) continue;
        let d = spacing - (acc % spacing);
        while (d < segLen && lampPositions.length < 520) {
          const t = d / segLen;
          const nx = -dz / segLen;
          const nz = dx / segLen;
          const lx = pts[i][0] + dx * t + nx * offset;
          const lz = pts[i][1] + dz * t + nz * offset;
          if (!this.collision.isInsideAnyBuilding(lx, lz, 0.9) &&
              !this.carrerVic.onCarriageway(lx, lz, 0.35)) {
            lampPositions.push([lx, lz]);
          }
          d += spacing;
        }
        acc += segLen;
      }
    }

    if (lampPositions.length > 0) {
      const poleGeo = new THREE.CylinderGeometry(0.06, 0.1, 5.6, 6);
      poleGeo.translate(0, 2.8, 0);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d343e, roughness: 0.6, metalness: 0.5 });

      const bulbGeo = new THREE.SphereGeometry(0.24, 8, 8);
      bulbGeo.translate(0, 5.65, 0);
      this.lampBulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff3d1,
        emissive: new THREE.Color(0xffbe55),
        emissiveIntensity: 0.15,
        roughness: 0.3,
      });

      const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
      const bulbs = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, lampPositions.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < lampPositions.length; i++) {
        const [lx, lz] = lampPositions[i];
        dummy.position.set(lx, this._h(lx, lz) + 0.12, lz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(i, dummy.matrix);
        bulbs.setMatrixAt(i, dummy.matrix);
      }
      poles.instanceMatrix.needsUpdate = true;
      bulbs.instanceMatrix.needsUpdate = true;
      this.scene.add(poles, bulbs);
    }
  }

  _sampleParkTrees(maxTrees) {
    const out = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (const area of this.data.greenAreas || []) {
      const ring = area.p;
      // Skip generic random park trees inside Plaça de la Quintana (-260, 99) where bespoke palms/topiaries live
      const acx = ring.reduce((s, q) => s + q[0], 0) / ring.length;
      const acz = ring.reduce((s, q) => s + q[1], 0) / ring.length;
      if (insideFacility(acx, acz)) continue;
      if (Math.hypot(acx - -260, acz - 99) < 28) continue;
      if (area.kind === 'village_green') {
        const qv = (acx - -257.7) * 0.419 + (acz - 98.2) * 0.908;
        if (qv > -58 && qv < -38) continue;
      }
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      const approxArea = (maxX - minX) * (maxZ - minZ);
      const attempts = Math.min(44, Math.max(5, Math.floor(approxArea / 190)));
      for (let k = 0; k < attempts && out.length < maxTrees; k++) {
        const tx = minX + rand() * (maxX - minX);
        const tz = minZ + rand() * (maxZ - minZ);
        if (this._pointInPolygon(tx, tz, ring) && !this.collision.isInsideAnyBuilding(tx, tz, 3.0)) {
          out.push([tx, tz, 0.85 + rand() * 0.48]);
        }
      }
    }
    return out;
  }

  // --- 11. Floating Landmark Labels anchored to real terrain altitude ---
  _buildLandmarkMarkers() {
    const keyPois = (this.data.pois || []).slice(0, 12);
    for (const poi of keyPois) {
      const groundY = this._h(poi.x, poi.z);
      const sprite = this._createLabelSprite(poi.name, poi.category);
      sprite.position.set(poi.x, groundY + 34, poi.z);
      sprite.scale.set(22, 5.5, 1);
      this.scene.add(sprite);
      this.landmarkSprites.push(sprite);

      // Subtle vertical beacon line connecting label down toward landmark roof
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(poi.x, groundY + 14, poi.z),
        new THREE.Vector3(poi.x, groundY + 31, poi.z),
      ]);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42 })
      );
      this.scene.add(line);
    }
  }

  _createLabelSprite(text, category) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const badgeColors = {
      plaza: '#e85d3f',
      civic: '#38bdf8',
      transport: '#f97316',
      historic: '#a78bfa',
      sport: '#34d399',
      culture: '#fb7185',
      landmark: '#fbbf24',
    };
    const dotColor = badgeColors[category] || '#e85d3f';

    ctx.fillStyle = 'rgba(13, 19, 30, 0.86)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 4;
    this._roundRect(ctx, 18, 22, 476, 84, 42);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(58, 64, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px Outfit, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const clipped = text.length > 26 ? text.slice(0, 25) + '…' : text;
    ctx.fillText(clipped, 86, 65);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0.92 })
    );
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // --- Procedural Textures ---
  _createFacadeTextures(baseHex, trimHex, style) {
    const w = 256;
    const h = 256;
    const cDay = document.createElement('canvas');
    cDay.width = w;
    cDay.height = h;
    const ctx = cDay.getContext('2d');

    const cNight = document.createElement('canvas');
    cNight.width = w;
    cNight.height = h;
    const nctx = cNight.getContext('2d');
    nctx.fillStyle = '#000000';
    nctx.fillRect(0, 0, w, h);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let i = 0; i < 200; i++) {
      ctx.fillRect((i * 37) % w, (i * 53) % h, 10, 4);
    }

    const floors = 4;
    const floorH = h / floors;
    const awningColors = ['#b91c1c', '#15803d', '#1d4ed8', '#c2410c'];

    for (let f = 0; f < floors; f++) {
      const yTop = h - (f + 1) * floorH;
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, yTop + floorH - 4, w, 4);

      if (style === 'industrial') {
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        for (let x = 0; x < w; x += 16) ctx.fillRect(x, yTop, 2, floorH);
        if (f >= 1) {
          for (let col = 0; col < 4; col++) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(col * 64 + 10, yTop + 14, 44, 18);
          }
        }
        continue;
      }

      if (style === 'church') {
        for (let col = 0; col < 3; col++) {
          const wx = col * 85 + 26;
          ctx.fillStyle = '#2d3748';
          ctx.fillRect(wx, yTop + 14, 30, 38);
          ctx.beginPath();
          ctx.arc(wx + 15, yTop + 14, 15, Math.PI, 0);
          ctx.fill();
        }
        continue;
      }

      if (style === 'brickGreen') {
        // Authentic red-brick Montmeló apartment blocks with white balconies & bright green awnings (Photos 1 & 2!)
        ctx.fillStyle = '#c35b3d';
        ctx.fillRect(0, yTop, w, floorH);
        // White concrete balcony slab band
        ctx.fillStyle = '#ece9e2';
        ctx.fillRect(0, yTop + floorH - 9, w, 9);
        // Dark brick horizontal mortar lines
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        for (let my = yTop + 6; my < yTop + floorH - 10; my += 7) ctx.fillRect(0, my, w, 1);

        // Two wide recessed balcony bays with bright green roller awnings + side square windows
        for (const bx of [54, 152]) {
          ctx.fillStyle = '#e2e6ea'; // recessed white gallery interior
          ctx.fillRect(bx, yTop + 8, 66, 46);
          ctx.fillStyle = '#2d3b4d'; // balcony doorway
          ctx.fillRect(bx + 14, yTop + 16, 38, 36);
          // Bright emerald-green Catalan roller awning (toldo verde!)
          ctx.fillStyle = '#15803d';
          ctx.fillRect(bx - 2, yTop + 6, 70, 15);
          ctx.fillStyle = '#166534';
          ctx.fillRect(bx - 2, yTop + 18, 70, 3);
          // Balcony railing bars
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(bx, yTop + 38, 66, 4);
          if (((f + bx) % 3) === 0) {
            nctx.fillStyle = '#ffd58a';
            nctx.fillRect(bx + 16, yTop + 20, 34, 28);
          }
        }
        // Flanking brick-wall square windows
        for (const wx of [12, 226]) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(wx - 2, yTop + 14, 22, 22);
          ctx.fillStyle = '#2b3a4a';
          ctx.fillRect(wx, yTop + 16, 18, 18);
        }
        continue;
      }

      if (style === 'santoYellow' || style === 'santoCoral') {
        // Authentic Passatge Monturiol corner blocks: butter-yellow & coral-peach stucco + barred ground windows (Photo 5!)
        const bg = style === 'santoYellow' ? '#f2d792' : '#e0967c';
        ctx.fillStyle = bg;
        ctx.fillRect(0, yTop, w, floorH);
        if (f === 0) {
          // Warm terracotta tile lower plinth + white barred security windows
          ctx.fillStyle = '#c57d5d';
          ctx.fillRect(0, yTop + floorH - 18, w, 18);
          for (let col = 0; col < 3; col++) {
            const wx = col * 84 + 14;
            ctx.fillStyle = '#2d3b4d';
            ctx.fillRect(wx, yTop + 14, 54, 34);
            // Crisp white decorative iron security grille (reja blanca!)
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 2;
            ctx.strokeRect(wx, yTop + 14, 54, 34);
            for (let gx = wx + 9; gx < wx + 52; gx += 9) {
              ctx.beginPath(); ctx.moveTo(gx, yTop + 14); ctx.lineTo(gx, yTop + 48); ctx.stroke();
            }
          }
        } else {
          for (let col = 0; col < 4; col++) {
            const wx = col * 64 + 14;
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(wx - 2, yTop + 12, 34, 34);
            ctx.fillStyle = '#36495c';
            ctx.fillRect(wx, yTop + 26, 30, 18);
            ctx.fillStyle = '#edf1f5'; // white roller shutter half down
            ctx.fillRect(wx, yTop + 14, 30, 14);
            if (((f + col) % 3) === 0) {
              nctx.fillStyle = '#ffd58a';
              nctx.fillRect(wx + 2, yTop + 26, 26, 16);
            }
          }
        }
        continue;
      }

      if (style === 'santoGreen') {
        // Authentic Barrio de Santo Cristo blocks (Photos 3, 4, 6): cream/terracotta ground + brown upper + white balconies & green awnings!
        if (f === 0) {
          ctx.fillStyle = '#eae2cf';
          ctx.fillRect(0, yTop, w, floorH);
          ctx.fillStyle = '#c47a58'; // warm tiled lower wall plinth (Photo 6!)
          ctx.fillRect(0, yTop + floorH - 26, w, 26);
          for (let col = 0; col < 3; col++) {
            const sx = col * 84 + 16;
            ctx.fillStyle = col === 1 ? '#f8fafc' : '#323f4d';
            ctx.fillRect(sx, yTop + 12, 46, 50);
          }
        } else {
          ctx.fillStyle = '#9f6c58'; // warm terracotta-brown upper wall (Photo 6 left!)
          ctx.fillRect(0, yTop, w, floorH);
          ctx.fillStyle = '#ece8df';
          ctx.fillRect(0, yTop + floorH - 6, w, 6);
          // Wide continuous balcony gallery with bright green awnings & white railings!
          for (const bx of [16, 138]) {
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(bx, yTop + 8, 102, 48);
            ctx.fillStyle = '#2d3b4e';
            ctx.fillRect(bx + 12, yTop + 16, 78, 36);
            // Bright emerald green vertical/slanted roller awnings (Photo 6!)
            ctx.fillStyle = '#15803d';
            ctx.fillRect(bx + 4, yTop + 8, 94, 24);
            // White vertical balcony railing bars
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx, yTop + 34, 102, 3);
            for (let rx = bx + 4; rx <= bx + 98; rx += 6) ctx.fillRect(rx, yTop + 34, 2, 22);
          }
        }
        continue;
      }

      if (style === 'rafaelGreen' || style === 'rafaelCream') {
        // Authentic Plaça de Rafael Casanova 3-story Catalan townhouses (Photos 1, 2, 3, 4, 6!)
        // 2 house bays per 12m horizontal UV repeat (each house ~5.5m wide!)
        const isCream = style === 'rafaelCream';
        const stucco = isCream ? '#f0ece1' : '#a7bc95';
        const brick = isCream ? '#d9c2ab' : '#ce8466';
        ctx.fillStyle = stucco;
        ctx.fillRect(0, yTop, w, floorH);

        // Vertical brick pilasters separating each townhouse bay (2 bays across 256px)
        ctx.fillStyle = brick;
        for (const px of [0, 118, 244]) ctx.fillRect(px, yTop, 16, floorH);
        // Subtle horizontal brick mortar texture on pilasters
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (let my = yTop + 4; my < yTop + floorH; my += 6) {
          for (const px of [0, 118, 244]) ctx.fillRect(px, my, 16, 1);
        }

        for (const bx of [16, 134]) {
          const bw = 102;
          if (f === 0) {
            // Ground floor: curved segmental arch + white roller garage door + white front door!
            ctx.fillStyle = '#f1f4f7';
            ctx.fillRect(bx + 8, yTop + 16, 62, 46); // white garage door
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            for (let sy = yTop + 20; sy < yTop + 60; sy += 5) ctx.fillRect(bx + 8, sy, 62, 1);
            // White front door beside garage
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx + 76, yTop + 18, 20, 44);
            ctx.fillStyle = '#364b60';
            ctx.fillRect(bx + 81, yTop + 22, 10, 22);
            // Curved stucco arch top
            ctx.fillStyle = stucco;
            ctx.fillRect(bx, yTop, bw, 15);
            ctx.beginPath();
            ctx.moveTo(bx, yTop + 22);
            ctx.quadraticCurveTo(bx + bw * 0.5, yTop + 6, bx + bw, yTop + 22);
            ctx.lineTo(bx + bw, yTop);
            ctx.lineTo(bx, yTop);
            ctx.closePath();
            ctx.fill();
          } else if (f === 1) {
            // 1st floor: wide white sliding balcony doors + white vertical tubular railing!
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx + 12, yTop + 8, 78, 44);
            ctx.fillStyle = '#32485c';
            ctx.fillRect(bx + 15, yTop + 18, 72, 32);
            ctx.fillStyle = '#eef2f6'; // partly lowered white shutter
            ctx.fillRect(bx + 15, yTop + 10, 72, 12);
            // Curved/bowed white balcony slab & railing
            ctx.fillStyle = '#d4cec2';
            ctx.fillRect(bx + 4, yTop + 52, 94, 6);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx + 4, yTop + 34, 94, 3);
            for (let rx = bx + 6; rx <= bx + 96; rx += 7) ctx.fillRect(rx, yTop + 34, 2, 18);
            if (((f + bx) % 2) === 0) {
              nctx.fillStyle = '#ffd58a';
              nctx.fillRect(bx + 18, yTop + 22, 64, 24);
            }
          } else {
            // 2nd floor: horizontal brick spandrel band + twin white-shuttered windows!
            ctx.fillStyle = brick;
            ctx.fillRect(bx, yTop + floorH - 18, bw, 18);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(bx + 8, yTop + 10, 26, 30);
            ctx.fillRect(bx + 44, yTop + 10, 50, 30);
            ctx.fillStyle = '#e6ebf0';
            ctx.fillRect(bx + 11, yTop + 13, 20, 24);
            ctx.fillRect(bx + 47, yTop + 13, 44, 24);
          }
        }
        continue;
      }

      if (style === 'quintanaShops') {
        // Pale cream 3-story Plaça de la Quintana West row shops: metal shutters + brick piers + white balconies!
        ctx.fillStyle = '#e4e0d3';
        ctx.fillRect(0, yTop, w, floorH);
        ctx.fillStyle = '#cec8b8';
        ctx.fillRect(0, yTop + floorH - 4, w, 4);

        if (f === 0) {
          // Ground floor: terracotta-brick pillars + rolling metal shop shutters (grey, blue-grey, red, open cafe)
          ctx.fillStyle = '#c46a4b';
          ctx.fillRect(0, yTop, w, floorH);
          const shutters = ['#7b848e', '#c8524a', '#6c7a89'];
          for (let col = 0; col < 3; col++) {
            const sx = col * 85 + 8;
            ctx.fillStyle = shutters[col % shutters.length];
            ctx.fillRect(sx, yTop + 10, 68, 52);
            // Horizontal rolling-shutter slats
            ctx.fillStyle = 'rgba(0,0,0,0.14)';
            for (let sy = yTop + 14; sy < yTop + 60; sy += 5) ctx.fillRect(sx, sy, 68, 1);
            // White lintel fascia above shutter
            ctx.fillStyle = '#f1eee6';
            ctx.fillRect(sx - 2, yTop + 2, 72, 8);
          }
        } else if (f === 1) {
          // 1st floor: tall glass doors with crisp WHITE vertical balcony railings!
          for (let col = 0; col < 3; col++) {
            const wx = col * 85 + 16;
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(wx - 2, yTop + 8, 52, 46);
            ctx.fillStyle = '#3b4e60';
            ctx.fillRect(wx, yTop + 10, 48, 42);
            // White balcony slab & vertical railing
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(wx - 10, yTop + 50, 68, 6);
            ctx.fillRect(wx - 10, yTop + 32, 68, 3);
            for (let rx = wx - 8; rx <= wx + 56; rx += 6) ctx.fillRect(rx, yTop + 32, 2, 20);
          }
        } else {
          // 2nd floor: neat pale-framed windows
          for (let col = 0; col < 4; col++) {
            const wx = col * 64 + 16;
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(wx - 2, yTop + 14, 32, 32);
            ctx.fillStyle = '#3b4e60';
            ctx.fillRect(wx, yTop + 16, 28, 28);
          }
        }
        continue;
      }

      if (f === 0) {
        // Ground floor storefronts with Catalan awnings for instant street readability!
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.fillRect(0, yTop, w, floorH);
        for (let col = 0; col < 3; col++) {
          const sx = col * 84 + 10;
          ctx.fillStyle = '#263140';
          ctx.fillRect(sx, yTop + 16, 62, 44);
          // Colorful Catalan shop awning
          ctx.fillStyle = awningColors[(col + baseHex.charCodeAt(2)) % awningColors.length];
          ctx.fillRect(sx - 3, yTop + 9, 68, 9);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(sx + 4, yTop + 20, 24, 34);
          nctx.fillStyle = col % 2 === 0 ? '#ffd79a' : '#805a2e';
          nctx.fillRect(sx + 3, yTop + 18, 56, 38);
        }
      } else {
        for (let col = 0; col < 4; col++) {
          const wx = col * 64 + 16;
          const wy = yTop + 13;
          const ww = 30;
          const wh = 34;

          // Window outer white frame
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
          ctx.fillStyle = style === 'modern' ? '#3d5673' : '#2d3e52';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(wx + 3, wy + 3, ww * 0.45, wh - 6);
          // Balcony railing
          ctx.fillStyle = '#232b36';
          ctx.fillRect(wx - 4, wy + wh - 9, ww + 8, 3);
          ctx.fillRect(wx - 4, wy + wh, ww + 8, 4);

          const lit = ((f * 7 + col * 13 + baseHex.charCodeAt(1)) % 5) < 2;
          if (lit) {
            nctx.fillStyle = '#ffd58a';
            nctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
          }
        }
      }
    }

    const map = new THREE.CanvasTexture(cDay);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;

    const emissiveMap = new THREE.CanvasTexture(cNight);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.colorSpace = THREE.SRGBColorSpace;

    return { map, emissiveMap };
  }

  _createRoofTileTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4603f';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    for (let x = 0; x < 128; x += 12) ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 2);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 450; i++) {
      const v = 215 + ((i * 29) % 40);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 47) % 128, (i * 83) % 128, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createSidewalkTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createTerrainSubtleTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      const v = 238 + ((i * 19) % 17);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 61) % 256, (i * 97) % 256, 4, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,40,0,0.08)' : 'rgba(255,255,220,0.07)';
      ctx.fillRect((i * 37) % 128, (i * 71) % 128, 3, 6);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  _createPlazaStoneTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ece3d4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(110, 92, 72, 0.2)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 16;
      for (let x = -16; x < 256; x += 32) {
        ctx.strokeRect(x + offset, y, 32, 32);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- Terrain-Conforming Geometry Helpers ---
  _merge(geos) {
    const normalized = geos.map((raw) => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      return g;
    });
    const merged = mergeGeometries(normalized, false);
    if (!merged) throw new Error('Failed to merge geometries batch');
    return merged;
  }

  _subdividePolyline(pts, maxStep = 8) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(1, Math.ceil(len / maxStep));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
      }
    }
    return out;
  }

  _ringAvgHeight(ring) {
    let sum = 0;
    for (const [x, z] of ring) sum += this._h(x, z);
    return sum / ring.length;
  }

  _polygonFlatAtY(ring, y, scale = 1.0, holes = null) {
    if (!ring || ring.length < 3) return null;
    let pts = ring;
    if (scale !== 1.0) {
      let cx = 0, cz = 0;
      for (const [x, z] of ring) { cx += x; cz += z; }
      cx /= ring.length;
      cz /= ring.length;
      pts = ring.map(([x, z]) => [cx + (x - cx) * scale, cz + (z - cz) * scale]);
    }
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
    shape.closePath();

    if (holes) {
      for (const h of holes) {
        if (h.length < 3) continue;
        const path = new THREE.Path();
        path.moveTo(h[0][0], -h[0][1]);
        for (let i = 1; i < h.length; i++) path.lineTo(h[i][0], -h[i][1]);
        path.closePath();
        shape.holes.push(path);
      }
    }

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, y, 0);
    return geo;
  }

  _polygonDrapedGeo(ring, yOffset, subdivision = 0) {
    if (!ring || ring.length < 3) return null;
    const shape = new THREE.Shape();
    shape.moveTo(ring[0][0], -ring[0][1]);
    for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
    shape.closePath();

    let geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    if (subdivision > 0) {
      const vertices = geo.attributes.position;
      const faces = geo.index.array;
      const positions = [], uv = [];
      const midpoint = ([x, z], [u, v]) => [(x + u) / 2, (z + v) / 2];
      const append = (a, b, c, depth) => {
        if (depth === 0) {
          for (const [x, z] of [a, b, c]) {
            positions.push(x, 0, z);
            uv.push(x, -z);
          }
          return;
        }
        const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
        append(a, ab, ca, depth - 1);
        append(ab, b, bc, depth - 1);
        append(ca, bc, c, depth - 1);
        append(ab, bc, ca, depth - 1);
      };
      for (let i = 0; i < faces.length; i += 3) {
        const points = [faces[i], faces[i + 1], faces[i + 2]].map(j => [vertices.getX(j), vertices.getZ(j)]);
        append(...points, subdivision);
      }
      geo.dispose();
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      // Geometry merging requires all plazas to use indexed buffers.
      geo.setIndex(Array.from({ length: positions.length / 3 }, (_, i) => i));
    }
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, this._h(vx, vz) + yOffset);
    }
    geo.computeVertexNormals();
    return geo;
  }

  _polylineDrapedRibbonGeo(pts, width, yOffset) {
    if (!pts || pts.length < 2) return null;
    const hw = width * 0.5;
    const positions = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;
    let dist = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = (-dz / len) * hw;
      const nz = (dx / len) * hw;

      const ex = (dx / len) * Math.min(hw * 0.3, 0.7);
      const ez = (dz / len) * Math.min(hw * 0.3, 0.7);

      const ax = x0 - ex, az = z0 - ez;
      const bx = x1 + ex, bz = z1 + ez;

      const p0x = ax + nx, p0z = az + nz;
      const p1x = ax - nx, p1z = az - nz;
      const p2x = bx - nx, p2z = bz - nz;
      const p3x = bx + nx, p3z = bz + nz;

      // In the surveyed enclosure the road curves across a steep bank. Sample
      // both dimensions so the wider pavement cannot cut through the asphalt.
      const nearPadel = ax > 95 && ax < 295 && az > 295 && az < 490;
      const nearFerran = Math.hypot((ax + bx) / 2 - 62, (az + bz) / 2 + 77) < 27;
      if (nearPadel || nearFerran || onHill(ax, az) || onHill(bx, bz)) {
        const step = nearFerran ? 0.6 : nearPadel ? 0.9 : hillBounds.step / 2;
        const across = Math.ceil(width / step);
        const along = Math.ceil((len + 1.4) / step);
        for (let row = 0; row <= along; row++) {
          const t = row / along;
          for (let col = 0; col <= across; col++) {
            const side = 1 - 2 * col / across;
            const x = ax + (bx - ax) * t + nx * side;
            const z = az + (bz - az) * t + nz * side;
            positions.push(x, this._h(x, z) + yOffset, z);
            uvs.push(width * col / across, dist + len * t);
            if (row < along && col < across) {
              const a = vOff + row * (across + 1) + col;
              const b = a + across + 1;
              indices.push(a, b + 1, a + 1, a, b, b + 1);
            }
          }
        }
        vOff += (along + 1) * (across + 1);
        dist += len;
        continue;
      }

      positions.push(
        p0x, this._h(p0x, p0z) + yOffset, p0z,
        p1x, this._h(p1x, p1z) + yOffset, p1z,
        p2x, this._h(p2x, p2z) + yOffset, p2z,
        p3x, this._h(p3x, p3z) + yOffset, p3z
      );
      uvs.push(0, dist, width, dist, width, dist + len, 0, dist + len);
      indices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
      vOff += 4;
      dist += len;
    }

    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _polylineDrapedDashedGeo(pts, width, dashLen, gapLen, yOffset) {
    const hw = width * 0.5;
    const positions = [];
    const indices = [];
    let vOff = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < dashLen) continue;
      const ux = dx / segLen;
      const uz = dz / segLen;
      const nx = -uz * hw;
      const nz = ux * hw;

      for (let d = 0.6; d + dashLen < segLen - 0.3; d += dashLen + gapLen) {
        const ax = x0 + ux * d, az = z0 + uz * d;
        const bx = x0 + ux * (d + dashLen), bz = z0 + uz * (d + dashLen);
        const p0x = ax + nx, p0z = az + nz;
        const p1x = ax - nx, p1z = az - nz;
        const p2x = bx - nx, p2z = bz - nz;
        const p3x = bx + nx, p3z = bz + nz;
        positions.push(
          p0x, this._h(p0x, p0z) + yOffset, p0z,
          p1x, this._h(p1x, p1z) + yOffset, p1z,
          p2x, this._h(p2x, p2z) + yOffset, p2z,
          p3x, this._h(p3x, p3z) + yOffset, p3z
        );
        indices.push(vOff, vOff + 2, vOff + 1, vOff, vOff + 3, vOff + 2);
        vOff += 4;
      }
    }

    if (positions.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _offsetPolyline(pts, offset) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1;
      out.push([pts[i][0] + (-dz / len) * offset, pts[i][1] + (dx / len) * offset]);
    }
    return out;
  }

  _ensureCCW(ring, wantPositiveArea) {
    let signedArea = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i];
      const [x1, z1] = ring[(i + 1) % ring.length];
      signedArea += x0 * z1 - x1 * z0;
    }
    if ((signedArea > 0) === wantPositiveArea) return ring;
    return [...ring].reverse();
  }

  _pointInPolygon(px, pz, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], zi = ring[i][1];
      const xj = ring[j][0], zj = ring[j][1];
      const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  setNightGlow(factor) {
    this.poolsPadel?.setNightGlow(factor);
    for (const mat of this.nightMaterials) {
      mat.emissiveIntensity = factor * 0.95;
    }
    if (this.lampBulbMat) {
      this.lampBulbMat.emissiveIntensity = 0.15 + factor * 2.2;
    }
    if (this.stationPaseo) {
      this.stationPaseo.setNightGlow(factor);
    }
    if (this.quintanaPlaza) {
      this.quintanaPlaza.setNightGlow(factor);
    }
    if (this.cortsPark) {
      this.cortsPark.setNightGlow(factor);
    }
    if (this.cortsRambla) {
      this.cortsRambla.setNightGlow(factor);
    }
    if (this.rafaelPlaza) {
      this.rafaelPlaza.setNightGlow(factor);
    }
    if (this.montserratStreet) {
      this.montserratStreet.setNightGlow(factor);
    }
    if (this.monturiolStreet) {
      this.monturiolStreet.setNightGlow(factor);
    }
    if (this.placaGran) {
      this.placaGran.setNightGlow(factor);
    }
    if (this.placaVila) {
      this.placaVila.setNightGlow(factor);
    }
    if (this.torretaFootball) {
      this.torretaFootball.setNightGlow(factor);
    }
    if (this.institutBonpreu) {
      this.institutBonpreu.setNightGlow(factor);
    }
    if (this.ernestLluch) {
      this.ernestLluch.setNightGlow(factor);
    }
  }

  update(time, playerPos = null) {
    this.poolsPadel?.update(time);
    this.monturiolStreet?.update(time, playerPos);
    const r = 0.18 + Math.sin(time * 1.8) * 0.04;
    for (const m of this.waterMeshes) {
      m.material.roughness = r;
    }
  }
}
