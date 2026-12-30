import fs from 'node:fs';
import path from 'node:path';

// Exact WGS84 / ETRS89 Lat/Lon -> UTM Zone 31N (EPSG:25831) in meters
function latLonToUTM31N(latDeg, lonDeg) {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);

  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const lon0 = (3.0 * Math.PI) / 180; // UTM Zone 31 central meridian = 3° E

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);

  const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ep2 * cosLat * cosLat;
  const A = cosLat * (lon - lon0);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * lat -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) * Math.sin(2 * lat) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) * Math.sin(4 * lat) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * lat));

  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * A * A * A) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5)) / 120) +
    500000.0;

  const northing =
    k0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6)) / 720));

  return [easting, northing];
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

function polygonArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    area += x1 * z2 - x2 * z1;
  }
  return Math.abs(area) * 0.5;
}

function polygonCentroid(ring) {
  let cx = 0;
  let cz = 0;
  for (const [x, z] of ring) {
    cx += x;
    cz += z;
  }
  return [cx / ring.length, cz / ring.length];
}

function pointInRing(px, pz, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Parse posList string "x1 y1 x2 y2 ..." into [[x, z], ...]
function parsePosList(posListText, originE, originN) {
  const nums = posListText
    .trim()
    .split(/\s+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const e = nums[i];
    const n = nums[i + 1];
    const x = round2(e - originE);
    const z = round2(-(n - originN));
    // Skip duplicate consecutive points
    if (pts.length > 0 && Math.abs(pts[pts.length - 1][0] - x) < 0.05 && Math.abs(pts[pts.length - 1][1] - z) < 0.05) {
      continue;
    }
    pts.push([x, z]);
  }
  // Remove closing duplicate point if identical to first
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) {
      pts.pop();
    }
  }
  return pts;
}

// --- 1. Load OSM ---
const osmRaw = JSON.parse(fs.readFileSync(path.resolve('data/montmelo-osm-raw.json'), 'utf8'));
const osmNodes = new Map();
const osmWays = [];
const osmNamedNodes = [];

for (const el of osmRaw.elements) {
  if (el.type === 'node') {
    osmNodes.set(el.id, el);
    if (el.tags) osmNamedNodes.push(el);
  } else if (el.type === 'way') {
    osmWays.push(el);
  }
}

// Find Plaça de la Vila to set exact world origin (0, 0)
let originLat = 41.55152;
let originLon = 2.24808;
for (const w of osmWays) {
  if (w.tags?.name && /plaça de la vila/i.test(w.tags.name)) {
    const pts = (w.nodes || []).map((id) => osmNodes.get(id)).filter(Boolean);
    if (pts.length > 0) {
      originLat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
      originLon = pts.reduce((s, p) => s + p.lon, 0) / pts.length;
      console.log(`Found Plaça de la Vila origin: ${originLat.toFixed(6)}, ${originLon.toFixed(6)}`);
      break;
    }
  }
}

const [originE, originN] = latLonToUTM31N(originLat, originLon);
console.log(`Origin UTM31N: E=${originE.toFixed(2)}, N=${originN.toFixed(2)}`);

function toLocalFromLatLon(lat, lon) {
  const [e, n] = latLonToUTM31N(lat, lon);
  return [round2(e - originE), round2(-(n - originN))];
}

// World playable bounds in meters around Plaça de la Vila
// Covers the full urban core of Montmeló (~1.5km x 1.6km)
const [minE, minN] = latLonToUTM31N(41.5465, 2.2400);
const [maxE, maxN] = latLonToUTM31N(41.5615, 2.2585);
const WORLD_BOUNDS = {
  minX: round2(minE - originE),
  maxX: round2(maxE - originE),
  minZ: round2(-(maxN - originN)),
  maxZ: round2(-(minN - originN)),
};
console.log('World bounds (m):', WORLD_BOUNDS);

// --- 2. Extract OSM named buildings (for landmark tagging & cross-checking) ---
const osmLandmarks = [];
for (const w of osmWays) {
  if (w.tags?.building && w.tags?.name) {
    const pts = (w.nodes || [])
      .map((id) => osmNodes.get(id))
      .filter(Boolean)
      .map((n) => toLocalFromLatLon(n.lat, n.lon));
    if (pts.length >= 3) {
      const [cx, cz] = polygonCentroid(pts);
      osmLandmarks.push({
        name: w.tags.name,
        buildingType: w.tags.building,
        x: round2(cx),
        z: round2(cz),
      });
    }
  }
}

// --- 3. Parse Catastro Buildings (metadata: use, year) ---
const catastroBldgXml = fs.readFileSync(
  path.resolve('data/catastro/A.ES.SDGC.BU.08134.building.gml'),
  'utf8'
);
const bldgMeta = new Map();
for (const chunk of catastroBldgXml.split('<gml:featureMember>').slice(1)) {
  const idMatch = chunk.match(/<base:localId>([^<]+)<\/base:localId>/);
  if (!idMatch) continue;
  const refcat = idMatch[1].trim();
  const useMatch = chunk.match(/<bu-ext2d:currentUse>([^<]+)<\/bu-ext2d:currentUse>/);
  const yearMatch = chunk.match(/<bu-core2d:beginning>(\d{4})-/);
  bldgMeta.set(refcat, {
    use: useMatch ? useMatch[1].trim() : '1_residential',
    year: yearMatch ? parseInt(yearMatch[1], 10) : 1980,
  });
}
console.log(`Loaded Catastro building metadata: ${bldgMeta.size} buildings`);

// --- 4. Parse Catastro BuildingParts (exact 3D footprints + real floor counts!) ---
const catastroPartsXml = fs.readFileSync(
  path.resolve('data/catastro/A.ES.SDGC.BU.08134.buildingpart.gml'),
  'utf8'
);

const buildings = [];
let skippedOutOfBounds = 0;
let skippedZeroFloor = 0;

for (const chunk of catastroPartsXml.split('<gml:featureMember>').slice(1)) {
  const idMatch = chunk.match(/<base:localId>([^<]+)<\/base:localId>/);
  if (!idMatch) continue;
  const localId = idMatch[1].trim();
  const refcat = localId.split('_')[0];

  const floorsMatch = chunk.match(/<bu-ext2d:numberOfFloorsAboveGround>(\d+)<\/bu-ext2d:numberOfFloorsAboveGround>/);
  const floors = floorsMatch ? parseInt(floorsMatch[1], 10) : 0;
  if (floors <= 0) {
    skippedZeroFloor++;
    continue; // underground-only parts (garages/basements)
  }

  // Extract exterior ring and optional interior holes
  const extMatch = chunk.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([\s\S]*?)<\/gml:posList>/);
  if (!extMatch) continue;
  const exterior = parsePosList(extMatch[1], originE, originN);
  if (exterior.length < 3) continue;

  const area = polygonArea(exterior);
  if (area < 4.0) continue; // ignore tiny 1-2m² artifacts

  const [cx, cz] = polygonCentroid(exterior);
  if (
    cx < WORLD_BOUNDS.minX - 40 ||
    cx > WORLD_BOUNDS.maxX + 40 ||
    cz < WORLD_BOUNDS.minZ - 40 ||
    cz > WORLD_BOUNDS.maxZ + 40
  ) {
    skippedOutOfBounds++;
    continue;
  }

  const holes = [];
  for (const intMatch of chunk.matchAll(/<gml:interior>[\s\S]*?<gml:posList[^>]*>([\s\S]*?)<\/gml:posList>/g)) {
    const hole = parsePosList(intMatch[1], originE, originN);
    if (hole.length >= 3 && polygonArea(hole) >= 2.0) {
      holes.push(hole);
    }
  }

  const meta = bldgMeta.get(refcat) || { use: '1_residential', year: 1980 };

  // Check if this building part matches a known OSM landmark
  let landmarkName = null;
  let specialType = null;
  for (const lm of osmLandmarks) {
    if (Math.hypot(cx - lm.x, cz - lm.z) < 28 && pointInRing(lm.x, lm.z, exterior)) {
      landmarkName = lm.name;
      specialType = lm.buildingType;
      break;
    }
  }
  if (!landmarkName) {
    for (const lm of osmLandmarks) {
      if (Math.hypot(cx - lm.x, cz - lm.z) < 12) {
        landmarkName = lm.name;
        specialType = lm.buildingType;
        break;
      }
    }
  }

  // Real-world Catalan floor height estimation (meters)
  let floorHeight = 3.05;
  let groundBonus = 0.7;
  if (meta.use === '3_industrial') {
    floorHeight = 4.5;
    groundBonus = 1.5;
  } else if (meta.use === '4_3_publicServices' || specialType === 'government') {
    floorHeight = 3.5;
    groundBonus = 1.0;
  } else if (specialType === 'church') {
    floorHeight = 5.5;
    groundBonus = 4.5;
  } else if (floors === 1 && area < 35) {
    // Porch / terrace / shed
    floorHeight = 2.6;
    groundBonus = 0.2;
  }

  const height = round2(floors * floorHeight + groundBonus);

  // Bounding box for fast collision spatial hashing
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [px, pz] of exterior) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }

  buildings.push({
    id: localId,
    ref: refcat,
    f: floors,
    h: height,
    u: meta.use,
    y: meta.year,
    name: landmarkName || undefined,
    st: specialType || undefined,
    p: exterior,
    holes: holes.length > 0 ? holes : undefined,
    bb: [round2(minX), round2(minZ), round2(maxX), round2(maxZ)],
  });
}

console.log(
  `Compiled ${buildings.length} real Catastro 3D building parts (skipped ${skippedZeroFloor} underground, ${skippedOutOfBounds} outside urban core)`
);

// --- 5. Parse Catastro Swimming Pools ---
const poolsXml = fs.readFileSync(
  path.resolve('data/catastro/A.ES.SDGC.BU.08134.otherconstruction.gml'),
  'utf8'
);
const pools = [];
for (const chunk of poolsXml.split('<gml:featureMember>').slice(1)) {
  const extMatch = chunk.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([\s\S]*?)<\/gml:posList>/);
  if (!extMatch) continue;
  const ring = parsePosList(extMatch[1], originE, originN);
  if (ring.length < 3 || polygonArea(ring) < 4) continue;
  const [cx, cz] = polygonCentroid(ring);
  if (cx < WORLD_BOUNDS.minX || cx > WORLD_BOUNDS.maxX || cz < WORLD_BOUNDS.minZ || cz > WORLD_BOUNDS.maxZ) continue;
  pools.push(ring);
}
console.log(`Compiled ${pools.length} real swimming pools`);

// --- 6. Parse OSM Roads, Plazas, Footways, Railways, Rivers, Parks ---
const ROAD_SPECS = {
  motorway: { width: 12, drivable: true, speedLimit: 120, lanes: 3, category: 'highway' },
  motorway_link: { width: 7.5, drivable: true, speedLimit: 60, lanes: 1, category: 'highway' },
  trunk: { width: 10.5, drivable: true, speedLimit: 90, lanes: 2, category: 'highway' },
  trunk_link: { width: 7, drivable: true, speedLimit: 50, lanes: 1, category: 'highway' },
  primary: { width: 9.5, drivable: true, speedLimit: 50, lanes: 2, category: 'major' },
  primary_link: { width: 7, drivable: true, speedLimit: 40, lanes: 1, category: 'major' },
  secondary: { width: 8.5, drivable: true, speedLimit: 50, lanes: 2, category: 'major' },
  secondary_link: { width: 6.5, drivable: true, speedLimit: 40, lanes: 1, category: 'major' },
  tertiary: { width: 7.5, drivable: true, speedLimit: 40, lanes: 2, category: 'collector' },
  tertiary_link: { width: 6, drivable: true, speedLimit: 30, lanes: 1, category: 'collector' },
  residential: { width: 6.2, drivable: true, speedLimit: 30, lanes: 1, category: 'street' },
  unclassified: { width: 6.2, drivable: true, speedLimit: 30, lanes: 1, category: 'street' },
  living_street: { width: 5.5, drivable: true, speedLimit: 20, lanes: 1, category: 'street' },
  service: { width: 4.2, drivable: true, speedLimit: 20, lanes: 1, category: 'service' },
  pedestrian: { width: 5.0, drivable: false, speedLimit: 0, lanes: 0, category: 'pedestrian' },
  footway: { width: 2.2, drivable: false, speedLimit: 0, lanes: 0, category: 'footway' },
  path: { width: 2.0, drivable: false, speedLimit: 0, lanes: 0, category: 'footway' },
  cycleway: { width: 2.4, drivable: false, speedLimit: 0, lanes: 0, category: 'cycleway' },
  steps: { width: 2.4, drivable: false, speedLimit: 0, lanes: 0, category: 'footway' },
  track: { width: 3.4, drivable: false, speedLimit: 0, lanes: 0, category: 'track' },
};

const roads = [];
const plazas = [];
const railways = [];
const waterways = [];
const greenAreas = [];
const sportsAreas = [];
const roadGraphNodes = new Map(); // osmNodeId -> { id, x, z }
const roadGraphEdges = []; // for Phase 2 vehicle AI & car spawning!

for (const w of osmWays) {
  const tags = w.tags || {};
  const rawNodes = (w.nodes || []).map((id) => osmNodes.get(id)).filter(Boolean);
  if (rawNodes.length < 2) continue;

  const pts = rawNodes.map((n) => toLocalFromLatLon(n.lat, n.lon));
  const isClosed = w.nodes[0] === w.nodes[w.nodes.length - 1] && pts.length >= 4;

  // Plazas / Squares
  if (
    isClosed &&
    (tags.place === 'square' ||
      (tags.highway === 'pedestrian' && tags.area === 'yes') ||
      (tags.name && /^plaça/i.test(tags.name) && !tags.building && tags.highway !== 'residential'))
  ) {
    const ring = pts.slice(0, -1);
    if (polygonArea(ring) > 15) {
      plazas.push({
        name: tags.name || 'Plaça',
        p: ring,
      });
      continue;
    }
  }

  // Highways / Streets / Footways
  if (tags.highway && ROAD_SPECS[tags.highway]) {
    // Ignore underground tunnels for surface rendering
    if (tags.tunnel === 'yes' || tags.layer === '-1' || tags.layer === '-2') {
      continue;
    }
    const spec = ROAD_SPECS[tags.highway];
    const oneway = tags.oneway === 'yes' || tags.junction === 'roundabout' ? 1 : tags.oneway === '-1' ? -1 : 0;
    const width = tags.width ? Math.min(18, Math.max(2, parseFloat(tags.width) || spec.width)) : spec.width;

    roads.push({
      id: w.id,
      name: tags.name || undefined,
      type: tags.highway,
      cat: spec.category,
      w: round2(width),
      drivable: spec.drivable,
      oneway,
      speed: spec.speedLimit,
      bridge: tags.bridge === 'yes' ? 1 : undefined,
      pts,
    });

    // Build Phase 2 drivable road graph
    if (spec.drivable) {
      for (let i = 0; i < rawNodes.length; i++) {
        const nid = rawNodes[i].id;
        if (!roadGraphNodes.has(nid)) {
          roadGraphNodes.set(nid, [pts[i][0], pts[i][1]]);
        }
        if (i > 0) {
          roadGraphEdges.push([
            rawNodes[i - 1].id,
            nid,
            spec.speedLimit,
            oneway,
            round2(width),
            tags.name || '',
          ]);
        }
      }
    }
    continue;
  }

  // Railways (Rodalies R2 / R8 line running through Montmeló!)
  if (tags.railway && (tags.railway === 'rail' || tags.railway === 'platform')) {
    if (tags.tunnel === 'yes' || tags.layer === '-1' || tags.layer === '-2') continue;
    railways.push({
      type: tags.railway,
      name: tags.name || undefined,
      pts,
    });
    continue;
  }

  // Waterways (Riu Besòs / Riu Congost / Riera!)
  if (tags.waterway && ['river', 'stream', 'canal'].includes(tags.waterway)) {
    waterways.push({
      name: tags.name || 'Riu Congost',
      type: tags.waterway,
      w: tags.waterway === 'river' ? 18 : 7,
      pts,
    });
    continue;
  }

  // Parks, green zones, sports pitches
  if (isClosed) {
    const ring = pts.slice(0, -1);
    if (polygonArea(ring) < 20) continue;
    if (tags.leisure && ['pitch', 'sports_centre', 'track', 'playground'].includes(tags.leisure)) {
      sportsAreas.push({
        name: tags.name || undefined,
        sport: tags.sport || tags.leisure,
        p: ring,
      });
    } else if (
      (tags.leisure && ['park', 'garden'].includes(tags.leisure)) ||
      (tags.landuse && ['grass', 'forest', 'recreation_ground', 'village_green', 'meadow'].includes(tags.landuse)) ||
      (tags.natural && ['wood', 'scrub', 'grassland', 'park'].includes(tags.natural))
    ) {
      greenAreas.push({
        name: tags.name || undefined,
        kind: tags.leisure || tags.landuse || tags.natural,
        p: ring,
      });
    }
  }
}

// --- 7. Extract real OSM Trees + POIs / Landmarks ---
const trees = [];
const pois = [];
const busStops = [];
const crossings = [];
const trafficSignals = [];
const seenPoiNames = new Set();

function addPoi(name, category, x, z, desc) {
  const key = name.toLowerCase();
  if (seenPoiNames.has(key)) return;
  seenPoiNames.add(key);
  pois.push({ name, category, x: round2(x), z: round2(z), desc });
}

// Add curated iconic Montmeló POIs anchored directly to their exact real coordinates from OSM!
addPoi('Plaça de la Vila', 'plaza', 0, 0, 'Cor del poble i punt de partida de Montmeló');

for (const lm of osmLandmarks) {
  if (/ajuntament/i.test(lm.name)) {
    addPoi('Ajuntament de Montmeló', 'civic', lm.x, lm.z, 'Casa de la Vila de Montmeló');
  } else if (/santa maria/i.test(lm.name)) {
    addPoi('Església de Santa Maria', 'historic', lm.x, lm.z, 'Església parroquial al centre històric');
  } else if (/estació de montmeló/i.test(lm.name)) {
    addPoi('Estació Rodalies Montmeló', 'transport', lm.x, lm.z, 'Línies R2 Nord i R8 de Rodalies');
  } else if (/museu/i.test(lm.name)) {
    addPoi('Museu Municipal', 'culture', lm.x, lm.z, 'Museu i patrimoni històric de Montmeló');
  } else if (/pavelló/i.test(lm.name)) {
    addPoi('Pavelló Esportiu Municipal', 'sport', lm.x, lm.z, 'Zona esportiva municipal');
  } else if (/sala polivalent/i.test(lm.name)) {
    addPoi('Sala Polivalent', 'culture', lm.x, lm.z, 'Equipament cultural i d\'actes');
  } else if (/hotel montmeló/i.test(lm.name)) {
    addPoi('Hotel Montmeló', 'landmark', lm.x, lm.z, 'Hotel al centre del poble');
  }
}

for (const p of plazas) {
  if (p.name && p.name !== 'Plaça') {
    const [cx, cz] = polygonCentroid(p.p);
    addPoi(p.name, 'plaza', cx, cz, 'Plaça pública de Montmeló');
  }
}

for (const n of osmNamedNodes) {
  const tags = n.tags || {};
  const [x, z] = toLocalFromLatLon(n.lat, n.lon);
  if (tags.natural === 'tree') {
    trees.push([x, z]);
  }
  if (tags.highway === 'bus_stop' && tags.name) {
    busStops.push({ name: tags.name, x, z });
  }
  if (tags.highway === 'crossing') {
    crossings.push([x, z]);
  }
  if (tags.highway === 'traffic_signals') {
    trafficSignals.push([x, z]);
  }
  if (tags.railway === 'station' && tags.name) {
    addPoi('Estació Rodalies Montmeló', 'transport', x, z, 'Estació de tren de Montmeló');
  }
  if (tags.amenity === 'clinic' && tags.name) {
    addPoi(tags.name, 'civic', x, z, 'CAP de Montmeló');
  }
  if (tags.amenity === 'police' && tags.name) {
    addPoi(tags.name, 'civic', x, z, 'Policia Local');
  }
}

// Compute alignment sanity check
const ajuntament = pois.find((p) => /ajuntament/i.test(p.name));
const estacio = pois.find((p) => /estació/i.test(p.name));
console.log('Key POIs:', pois.slice(0, 14).map((p) => `${p.name} @ (${p.x}, ${p.z})`));
if (ajuntament && estacio) {
  console.log(`Real distance Ajuntament <-> Estació: ${Math.hypot(ajuntament.x - estacio.x, ajuntament.z - estacio.z).toFixed(1)} m`);
}

// --- 8. Extract street sign locations at major named street intersections ---
const streetSigns = [];
const usedSignCells = new Set();
for (const road of roads) {
  if (!road.name || !road.drivable) continue;
  if (!['major', 'collector', 'street'].includes(road.cat)) continue;
  const pts = road.pts;
  if (pts.length < 2) continue;
  const midIdx = Math.floor(pts.length / 2);
  const [sx, sz] = pts[midIdx];
  const cellKey = `${Math.round(sx / 85)},${Math.round(sz / 85)}`;
  if (usedSignCells.has(cellKey)) continue;
  usedSignCells.add(cellKey);
  const nextPt = pts[Math.min(pts.length - 1, midIdx + 1)];
  const prevPt = pts[Math.max(0, midIdx - 1)];
  const dx = nextPt[0] - prevPt[0];
  const dz = nextPt[1] - prevPt[1];
  const len = Math.hypot(dx, dz) || 1;
  // Place sign slightly on sidewalk to the right of road
  const off = (road.w || 6) * 0.5 + 1.15;
  streetSigns.push({
    name: road.name,
    x: round2(sx + (-dz / len) * off),
    z: round2(sz + (dx / len) * off),
    angle: round2(Math.atan2(dx, dz)),
  });
}

// --- 9. Load real DEM elevation grid if available ---
let elevation = null;
const elevPath = path.resolve('data/montmelo-elevation.json');
if (fs.existsSync(elevPath)) {
  elevation = JSON.parse(fs.readFileSync(elevPath, 'utf8'));
  console.log(
    `Loaded real elevation DEM (${elevation.cols}x${elevation.rows}, ` +
      `${elevation.minAltitude}m..${elevation.maxAltitude}m ASL)`
  );
}

// Export compact world JSON
const worldData = {
  meta: {
    name: 'Montmeló',
    scale: '1:1 (1 unit = 1 meter)',
    origin: { name: 'Plaça de la Vila', lat: round2(originLat * 10000) / 10000, lon: round2(originLon * 10000) / 10000, utmE: round2(originE), utmN: round2(originN) },
    bounds: WORLD_BOUNDS,
    sources: [
      'OpenStreetMap (Calles, Plazas, Ferrocarril, Ríos, POIs)',
      'Catastro INSPIRE España 08134-MONTMELO (Edificios 3D y alturas)',
      'AWS Terrarium DEM z15 (Relieve topográfico real)',
    ],
  },
  elevation,
  buildings,
  roads,
  plazas,
  railways,
  waterways,
  greenAreas,
  sportsAreas,
  pools,
  trees,
  busStops,
  crossings,
  trafficSignals,
  streetSigns,
  pois,
  // Phase 2 vehicle infrastructure (drivable road graph!)
  roadGraph: {
    nodeCount: roadGraphNodes.size,
    edgeCount: roadGraphEdges.length,
    nodes: Object.fromEntries(roadGraphNodes),
    edges: roadGraphEdges,
  },
};

const outDir = path.resolve('public', 'data');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'montmelo-world.json');
fs.writeFileSync(outPath, JSON.stringify(worldData));
console.log(
  `Wrote ${outPath} (${(fs.statSync(outPath).size / 1024 / 1024).toFixed(2)} MB) — ` +
    `${buildings.length} building parts, ${roads.length} roads, ${plazas.length} plazas, ` +
    `${crossings.length} crossings, ${trafficSignals.length} traffic lights, ${busStops.length} bus stops, ` +
    `${streetSigns.length} street signs, ${pois.length} POIs`
);
