// Bilinear sampling at pixel centres. Fade only the margins into the town-wide DEM.
export function sampleSurvey(survey, x, z, fallback, originAltitude) {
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
