import survey from './padel-mdt2.json' with { type: 'json' };

// Local UTM metres. Four OSM footprints plus the western court located on the PNOA orthophoto.
export const POOLS = [
  { name: 'infantil', x: 148.96, z: 357.3, width: 4.7, length: 8.65, depth: 0.3 },
  { name: 'principal', x: 180.97, z: 362.07, width: 24.44, length: 16.46, depth: 1.65 },
  { name: 'natació', x: 214.1, z: 371.37, width: 9.54, length: 19.5, depth: 1.4 },
];

export const PADEL_COURTS = [
  [165.7, 426.8], [177.99, 426.38], [189.94, 424.28],
  [200.72, 420.04], [211.59, 418.12],
];

export const POOL_TERRACE_Y = 76.50 - 85.6;
export const COURT_TERRACE_Y = 78.00 - 85.6;
export const POOL_ANGLE = Math.atan2(0.566, 0.824);
export const COURT_ANGLE = Math.atan2(0.18, 0.984);
export const FACILITY_BOUNDARY = [
  [142.13, 402.05], [127.82, 321.47], [141.91, 309.67],
  [165.6, 300.64], [248.11, 351.74], [236.0, 400.0],
  [222, 425], [209, 434], [188, 442], [161, 444], [148, 432], [142, 417],
];

export function poolTerraceWeight(x, z) {
  let weight = 0;
  for (const pool of POOLS) {
    const dx = x - pool.x, dz = z - pool.z;
    const u = dx * Math.cos(POOL_ANGLE) - dz * Math.sin(POOL_ANGLE);
    const v = dx * Math.sin(POOL_ANGLE) + dz * Math.cos(POOL_ANGLE);
    const w = pool.width / 2 + 2, d = pool.length / 2 + 2;
    weight = Math.max(weight, terraceWeight(u, v, -w, w, -d, d, 2));
  }
  return weight;
}

export function courtTerraceWeight(x, z) {
  let weight = 0;
  for (const [cx, cz] of PADEL_COURTS) {
    const dx = x - cx, dz = z - cz;
    const u = dx * Math.cos(COURT_ANGLE) - dz * Math.sin(COURT_ANGLE);
    const v = dx * Math.sin(COURT_ANGLE) + dz * Math.cos(COURT_ANGLE);
    weight = Math.max(weight, terraceWeight(u, v, -5.6, 5.6, -10.6, 10.6, 1.5));
  }
  return weight;
}

// Bilinear sampling at pixel centres. Fade only the margins into the town-wide DEM.
export function surveyedHeight(x, z, fallback, originAltitude) {
  const u = (x - survey.x0) / survey.step, v = (z - survey.z0) / survey.step;
  const margin = Math.min(u, v, survey.cols - 1 - u, survey.rows - 1 - v);
  if (margin <= 0) return fallback;
  const ix = Math.floor(u), iz = Math.floor(v);
  const k = iz * survey.cols + ix, tx = u - ix, tz = v - iz;
  const h = survey.heightsCm;
  const north = h[k] * (1 - tx) + h[k + 1] * tx;
  const south = h[k + survey.cols] * (1 - tx) + h[k + survey.cols + 1] * tx;
  const measured = (north * (1 - tz) + south * tz) / 100 - originAltitude;
  const t = Math.min(1, margin / 8);
  return fallback + (measured - fallback) * t * t * (3 - 2 * t);
}

function terraceWeight(u, v, u0, u1, v0, v1, blend) {
  const distance = Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));
  const t = Math.max(0, 1 - distance / blend);
  return t * t * (3 - 2 * t);
}

export function insideFacility(x, z) {
  let inside = false;
  for (let i = 0, j = FACILITY_BOUNDARY.length - 1; i < FACILITY_BOUNDARY.length; j = i++) {
    const [ax, az] = FACILITY_BOUNDARY[i];
    const [bx, bz] = FACILITY_BOUNDARY[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
