import { poolTerraceWeight, courtTerraceWeight, POOL_TERRACE_Y, COURT_TERRACE_Y } from './landmarks/PoolsPadelLayout.js';

import { sampleSurvey } from './ElevationSurvey.js';
import padelSurvey from './landmarks/padel-mdt2.json' with { type: 'json' };
import hillSurvey from './turo-mdt2.json' with { type: 'json' };
import centreSurvey from './centre-mdt2.json' with { type: 'json' };

export const hillBounds = {
  minX: hillSurvey.x0, maxX: hillSurvey.x0 + (hillSurvey.cols - 1) * hillSurvey.step,
  minZ: hillSurvey.z0, maxZ: hillSurvey.z0 + (hillSurvey.rows - 1) * hillSurvey.step,
  step: hillSurvey.step,
};

export function onHill(x, z) {
  return x >= hillBounds.minX && x <= hillBounds.maxX && z >= hillBounds.minZ && z <= hillBounds.maxZ;
}

/**
 * Continuous 1:1 terrain elevation query engine backed by real Montmeló DEM data (AWS Terrarium z15).
 * Provides exact ground height Y (relative to Plaça de la Vila = 0m) and real altitude ASL.
 */
export class TerrainSystem {
  constructor(elevationData) {
    this.data = elevationData;
    if (!elevationData) {
      this.enabled = false;
      this.originAltitude = 85.6;
      return;
    }
    this.enabled = true;
    this.cols = elevationData.cols;
    this.rows = elevationData.rows;
    this.minX = elevationData.minX;
    this.maxX = elevationData.maxX;
    this.minZ = elevationData.minZ;
    this.maxZ = elevationData.maxZ;
    this.originAltitude = elevationData.originAltitude || 85.6;
    this.minAltitude = elevationData.minAltitude || 65;
    this.maxAltitude = elevationData.maxAltitude || 135;
    this.heights = elevationData.heights;
    this.invSpanX = (this.cols - 1) / (this.maxX - this.minX);
    this.invSpanZ = (this.rows - 1) / (this.maxZ - this.minZ);

    // Sunken courtyard of Estació Jove + descending Passeig de Miquel Biada road ramp (below La Llosa)
    // Corridor frame (u, v):
    // - Ramp descends smoothly along Passeig de Miquel Biada from u=88 down to u=121 (v=-35.8..-14.8)
    // - Flat lower level around Estació Jove + amphitheater plaza: u=121..175, v=-35.8..-1.8
    // - Road runs straight & ends cleanly at u=152.2 right where the sandy amphitheater earth begins!
    this.pit = { u0: 121, u1: 175, v0: -35.8, v1: -1.8, rampU0: 88, rampV1: -14.8, blend: 1.6, depth: 2.25 };
    this.pitBounds = { u0: 83, u1: 185, v0: -39.5, v1: 0.5 };
    this.jovePitFloor = this._raw(-104.3, 135.8) - this.pit.depth;

    // Sunken lower bowl of Plaça Gran (sits ~2.0–2.6m below upper Rambla de Pompeu Fabra terrace,
    // while opening completely flush onto Carrer de l'Escultor Josep Llimona on the SE AND
    // The lower plaza floor is based on the MDT02 samples around the playground.
    this.placaGranFloor = 78.95 - this.originAltitude;
    this.placaGranBounds = { minX: 28, maxX: 142, minZ: -74, maxZ: 56 };
    this.civicCentreBounds = { minX: -44, maxX: 142, minZ: -74, maxZ: 56 };

    // Flat engineered terrace pad for Camp de Futbol Municipal de Montmeló (y = -4.85m),
    // sitting level with Carrer Folch i Torres on the NW and held ~4.5m ABOVE Vial de Ronda (-9.4m)
    // by the massive cyclopaean boulder retaining wall (muro de escollera)!
    this.footballPadY = -4.85;
    this.torretaBounds = { minX: 118, maxX: 312, minZ: 175, maxZ: 482 };
  }

  _raw(x, z) {
    const u = Math.max(0, Math.min(this.cols - 1.0001, (x - this.minX) * this.invSpanX));
    const v = Math.max(0, Math.min(this.rows - 1.0001, (z - this.minZ) * this.invSpanZ));
    const c0 = Math.floor(u);
    const r0 = Math.floor(v);
    const tx = u - c0;
    const tz = v - r0;
    const row0 = r0 * this.cols;
    const row1 = (r0 + 1) * this.cols;
    return (
      (this.heights[row0 + c0] * (1 - tx) + this.heights[row0 + c0 + 1] * tx) * (1 - tz) +
      (this.heights[row1 + c0] * (1 - tx) + this.heights[row1 + c0 + 1] * tx) * tz
    );
  }

  /** Carve weight (0..1) of Estació Jove sunken courtyard + Passeig de Miquel Biada ramp at (lu, lv). */
  pitWeight(lu, lv) {
    const p = this.pit;
    if (lu < p.rampU0 - p.blend || lu > p.u1 + 7.5 || lv < p.v0 - 2.2 || lv > p.v1 + p.blend) return 0;

    const smooth01 = (t) => {
      const c = Math.max(0, Math.min(1, t));
      return c * c * (3 - 2 * c);
    };

    // North sidewalk edge fade (smoothly rises from v0=-32.5 to building line v=-34.5)
    const northFade = lv < p.v0 ? smooth01(1 - (p.v0 - lv) / 2.0) : 1;

    // 1) Main sunken courtyard & flat Estació Jove street level (u = 121..175, v = -32.5..-1.8)
    let wCourt = 0;
    if (lu >= p.u0 - p.blend && lu <= p.u1 + 7.0 && lv <= p.v1 + p.blend) {
      const westFade = lu < p.u0 ? smooth01(1 - (p.u0 - lu) / p.blend) : 1;
      const eastFade = lu > p.u1 ? smooth01(1 - (lu - p.u1) / 6.5) : 1;
      const southFade = lv > p.v1 ? smooth01(1 - (lv - p.v1) / p.blend) : 1;
      wCourt = northFade * westFade * eastFade * southFade;
    }

    // 2) West descending road ramp along Passeig de Miquel Biada (u = 88..121, v = -32.5..-14.8)
    let wRamp = 0;
    if (lu >= p.rampU0 && lu <= p.u0 + p.blend && lv <= p.rampV1 + p.blend) {
      const rampAlong = smooth01((lu - p.rampU0) / (p.u0 - p.rampU0));
      const southWallFade = lv > p.rampV1 ? smooth01(1 - (lv - p.rampV1) / p.blend) : 1;
      wRamp = northFade * rampAlong * southWallFade;
    }

    return Math.max(wCourt, wRamp);
  }

  /**
   * Carve weight (0..1) of the sunken lower bowl of Plaça Gran + flat NE access street from 5 Carrer Dr. Ferran
   * + smooth downhill slope along Carrer Dr. Ferran coming down from Carrer de Vic!
   */
  placaGranWeight(x, z) {
    if (x < 46 || x > 140 || z < -72 || z > 48) return 0;
    const smooth01 = (t) => {
      const c = Math.max(0, Math.min(1, t));
      return c * c * (3 - 2 * c);
    };

    // 1) Main sunken Plaça Gran bowl (west wall along Pompeu Fabra, flat all the way under the
    //    7505506/7505507 shopfronts along [56.3,-28.3]->[81.9,-12.7], and open SE to Josep Llimona!)
    let wBowl = 0;
    if (x <= 106 && z >= -40 && z <= 48) {
      let xWest = 50.0;
      if (z < 12) {
        xWest = 50.0 - (12 - z) * 0.08;
      } else if (z > 24) {
        xWest = 50.0 + (z - 24) * 1.15;
      }
      const wWest = smooth01((x - xWest) / 2.2);
      // Pushed ~4.5m inside solid buildings 7505506 & 7505507 so the terrain transition stays 100% hidden behind shopfronts!
      const zNorth = x < 55 ? -34.0 : -34.0 + (x - 55.0) * 0.609;
      const wNorth = smooth01((z - zNorth) / 2.2);
      const xEast = 102.0 - Math.max(0, z - 20) * 0.35;
      const wEast = smooth01((xEast - x) / 6.0);
      const zSouth = 44.0 - Math.max(0, 74 - x) * 0.25;
      const wSouth = smooth01((zSouth - z) / 4.5);
      wBowl = wWest * wNorth * wEast * wSouth;
    }

    // 2) Flat level access street from 5 Carrer Dr. Ferran (105.5, -37.5) straight SW into Plaça Gran (85.0, -4.5)
    //    Unit axis u = (-0.525, +0.851), perp r = (-0.851, -0.525), length ~39m
    let wAccess = 0;
    {
      const dx = x - 105.5;
      const dz = z - -37.5;
      const s = dx * -0.525 + dz * 0.851;   // 0 at Dr. Ferran -> 39 at Plaça Gran
      const p = dx * -0.851 + dz * -0.525;  // lateral distance from street centerline
      if (s >= -12 && s <= 44 && Math.abs(p) <= 18) {
        const wAlong = smooth01((s + 10) / 8.0) * smooth01((44 - s) / 6.0);
        const wLat = smooth01((16.0 - Math.abs(p)) / 6.0);
        wAccess = wAlong * wLat;
      }
    }

    // 3) Smooth downhill slope along Carrer del Doctor Ferran coming from Carrer de Vic (65, -70) down to 5 Carrer Dr. Ferran (105.5, -37.5)
    //    and continuing level east toward Josep Llimona (137, -28)
    let wFerran = 0;
    {
      const fx = x - 65.0;
      const fz = z - -70.0;
      // Axis from (65, -70) -> (137, -28): dx=72, dz=42, L=83.35, u=(0.864, 0.504), perp=(-0.504, 0.864)
      const fs = fx * 0.864 + fz * 0.504;   // 0 at Carrer de Vic -> ~51 at 5 Carrer Dr. Ferran -> 83 at Llimona
      const fp = fx * -0.504 + fz * 0.864;
      if (fs >= 5 && fs <= 88 && Math.abs(fp) <= 18) {
        // Ramps smoothly from 0 (high at Carrer de Vic) to 1.0 (down at 5 Carrer Dr. Ferran, fs >= 48)
        const slopeDown = smooth01((fs - 6.0) / 40.0);
        const eastFade = fs > 72 ? smooth01((88 - fs) / 16.0) : 1.0;
        const latFade = smooth01((16.0 - Math.abs(fp)) / 7.0);
        wFerran = slopeDown * eastFade * latFade;
      }
    }

    return Math.max(wBowl, wAccess, wFerran);
  }

  /**
   * Flat engineered terrace weight (0..1) for Camp de Futbol Municipal + NW warm-up court & entrance concourse.
   * Pitch center: (218.3, 290.4), +U = (+0.8495, +0.5276) [length 104.6m], +V = (-0.5276, +0.8495) [width 62.8m].
   * Keeps Carrer Folch i Torres (outside the white perimeter wall) at natural street grade while gliding smoothly
   * through the open white stadium gate onto the flat -4.85m concourse, warm-up track court, and pitch!
   */
  footballPadWeight(x, z) {
    if (x < 128 || x > 305 || z < 204 || z > 365) return 0;
    const dx = x - 218.3;
    const dz = z - 290.4;
    const u = dx * 0.8495 + dz * 0.5276;  // -52.3 .. +52.3 (pitch), -89 .. -52 (concourse, warm-up court & clubhouse)
    const v = dx * -0.5276 + dz * 0.8495; // -36.8 (separation wall) .. +31.4 (SW pitch)
    // Follow the diagonal East sidewalk wall of Carrer Folch i Torres (-91.6 at v=-23.1 -> -83.2 at v=+6.2)
    const vClamped = Math.max(-23.1, Math.min(6.2, v));
    const uStreetWall = v <= 6.2 ? -91.6 + (vClamped + 23.1) * 0.286 : -73.0;
    const uMin = uStreetWall + 6.5;
    const uMax = 54.5;
    const vMin = -36.2; // right up to the continuous white separation wall with La Torreta (v = -36.8)!
    const vMax = 33.5;
    const blendNW = 6.5;
    const blendSE = 6.0; // crisp boulder-wall drop down to Vial de Ronda!
    const smooth01 = (t) => {
      const c = Math.max(0, Math.min(1, t));
      return c * c * (3 - 2 * c);
    };
    const wU =
      (u < uMin ? smooth01(1 - (uMin - u) / blendNW) : 1) *
      (u > uMax ? smooth01(1 - (u - uMax) / blendSE) : 1);
    const wV =
      (v < vMin ? smooth01(1 - (vMin - v) / 3.0) : 1) *
      (v > vMax ? smooth01(1 - (v - vMax) / blendSE) : 1);
    return wU * wV;
  }

  /**
   * Bilinear terrain height Y in meters at world (x, z).
   * Plaça de la Vila (0, 0) is at y = 0.0m.
   */
  getSurveyHeightAt(x, z) {
    if (!this.enabled) return 0;
    const u = Math.max(0, Math.min(this.cols - 1.0001, (x - this.minX) * this.invSpanX));
    const v = Math.max(0, Math.min(this.rows - 1.0001, (z - this.minZ) * this.invSpanZ));
    const c0 = Math.floor(u);
    const r0 = Math.floor(v);
    const tx = u - c0;
    const tz = v - r0;

    const row0 = r0 * this.cols;
    const row1 = (r0 + 1) * this.cols;
    const h00 = this.heights[row0 + c0];
    const h10 = this.heights[row0 + c0 + 1];
    const h01 = this.heights[row1 + c0];
    const h11 = this.heights[row1 + c0 + 1];

    const coarse =
      (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;

    const hill = onHill(x, z)
      ? sampleSurvey(hillSurvey, x, z, coarse, this.originAltitude)
      : coarse;
    return sampleSurvey(centreSurvey, x, z, hill, this.originAltitude);
  }

  getHeightAt(x, z) {
    if (!this.enabled) return 0;
    const surveyed = this.getSurveyHeightAt(x, z);
    const raw = this.vicStreetGrade ? this.vicStreetGrade(x, z, surveyed) : surveyed;

    // Smooth engineered level pad for the Estació de Montmeló concrete deck (la losa)
    // Removes satellite DEM roof/tree noise so Carrer Navarra, the West Plaza, the Station,
    // Cafeteria terrace, Carrer Primer de Maig, and Carrer Lluís Companys sit 100% flush!
    const dx = x - -224.84;
    const dz = z - 199.0;
    const lu = dx * 0.9158 + dz * -0.4016;
    const lv = dx * 0.4016 + dz * 0.9158;

    const pw = this.pitWeight(lu, lv);
    if (pw > 0) return this.jovePitFloor * pw + raw * (1 - pw);

    const pgw = this.placaGranWeight(x, z);
    if (pgw > 0) return this.placaGranFloor * pgw + raw * (1 - pgw);

    const fbw = this.footballPadWeight(x, z);
    if (fbw > 0) return this.footballPadY * fbw + raw * (1 - fbw);

    if (x > 93 && x < 292 && z > 293 && z < 492) {
      const measured = sampleSurvey(padelSurvey, x, z, raw, this.originAltitude);
      if (x < 140 || x > 228 || z < 345 || z > 441) return measured;
      const court = courtTerraceWeight(x, z);
      if (court > 0) return measured + (COURT_TERRACE_Y - measured) * court;
      const pool = poolTerraceWeight(x, z);
      return measured + (POOL_TERRACE_Y - measured) * pool;
    }

    const uMin = -58;
    const uMax = 54;
    const vMin = -15;
    const vMax = 48;
    const blend = 26;

    const distU = lu < uMin ? uMin - lu : lu > uMax ? lu - uMax : 0;
    const distV = lv < vMin ? vMin - lv : lv > vMax ? lv - vMax : 0;
    const dist = Math.hypot(distU, distV);

    if (dist < blend) {
      // Gentle real architectural grade: -8.0m at Carrer Navarra rising subtly to -7.2m at Carrer Lluís Companys
      const tGrade = Math.max(0, Math.min(1, (lu - uMin) / (uMax - uMin)));
      const padY = -8.0 + tGrade * 0.8;
      // Smoothstep blend (0 inside pad -> 1 outside blend margin)
      const s = dist / blend;
      const smooth = s * s * (3 - 2 * s);
      return padY * (1 - smooth) + raw * smooth;
    }

    // Smoothly grade Passeig de les Corts Catalanes along the North edge of Plaça de la Quintana
    // so the herringbone parking bay & Churrería kiosk sit flush with the plaza terrace (-3.65m),
    // while keeping Carrer Sant Crist (South) and Carrer Lluís Companys (East) lower below the stone wall!
    const qdx = x - -257.7;
    const qdz = z - 98.2;
    const qu = qdx * 0.908 + qdz * -0.419;
    const qv = qdx * 0.419 + qdz * 0.908;
    const qDistU = qu < -46 ? -46 - qu : qu > 34 ? qu - 34 : 0;
    const qDistV = qv < -44 ? -44 - qv : qv > -26 ? qv - -26 : 0;
    const qDist = Math.hypot(qDistU, qDistV);
    if (qDist < 18) {
      const s = qDist / 18;
      const smooth = s * s * (3 - 2 * s);
      return -3.72 * (1 - smooth) + raw * smooth;
    }

    // Smoothly level Plaça de Rafael Casanova & its surrounding semicircular townhouse ring (-5.65m)
    // so the 4 amphitheater stone steps and all front patios (including House #17!) sit 100% flush!
    const rcDist = Math.hypot(x - -476.0, z - 144.0);
    if (rcDist < 66) {
      if (rcDist <= 46) return -5.65;
      const s = (rcDist - 46) / 20;
      const smooth = s * s * (3 - 2 * s);
      return -5.65 * (1 - smooth) + raw * smooth;
    }

    return raw;
  }

  /**
   * Real altitude in meters above sea level (m s.n.m.) at (x, z).
   */
  getAltitudeASL(x, z) {
    return this.originAltitude + this.getHeightAt(x, z);
  }

  /**
   * Approximate terrain slope percentage (0% flat, 10% steep street).
   */
  getSlopePercent(x, z) {
    if (!this.enabled) return 0;
    const d = 2.0;
    const hx = (this.getHeightAt(x + d, z) - this.getHeightAt(x - d, z)) / (2 * d);
    const hz = (this.getHeightAt(x, z + d) - this.getHeightAt(x, z - d)) / (2 * d);
    return Math.hypot(hx, hz) * 100;
  }
}
