/**
 * Renders the sleek wide GTA-style real-time HUD radar minimap.
 * Pre-bakes the static town vector layer to an offscreen canvas for 60 FPS drawing.
 */
export class Minimap {
  constructor(worldData, miniCanvas) {
    this.data = worldData;
    this.bounds = worldData.meta.bounds;
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas.getContext('2d');

    this.showRoadGraph = false;
    this.worldWidth = this.bounds.maxX - this.bounds.minX;
    this.worldDepth = this.bounds.maxZ - this.bounds.minZ;

    // High-contrast offscreen pre-baked dark vector map
    this.mapScale = 1.25;
    this.pad = 45;
    this.bakeW = Math.ceil((this.worldWidth + this.pad * 2) * this.mapScale);
    this.bakeH = Math.ceil((this.worldDepth + this.pad * 2) * this.mapScale);
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.bakeW;
    this.offscreen.height = this.bakeH;

    this._bakeStaticMap();
  }

  _worldToBake(x, z) {
    return [
      (x - (this.bounds.minX - this.pad)) * this.mapScale,
      (z - (this.bounds.minZ - this.pad)) * this.mapScale,
    ];
  }

  _bakeStaticMap() {
    const ctx = this.offscreen.getContext('2d');
    ctx.fillStyle = '#0e1520';
    ctx.fillRect(0, 0, this.bakeW, this.bakeH);

    // Subtle topographic elevation shading
    if (this.data.elevation) {
      const e = this.data.elevation;
      const cellW = (e.maxX - e.minX) / (e.cols - 1);
      const cellH = (e.maxZ - e.minZ) / (e.rows - 1);
      for (let r = 0; r < e.rows - 1; r++) {
        for (let c = 0; c < e.cols - 1; c++) {
          const relY = e.heights[r * e.cols + c];
          const wx = e.minX + c * cellW;
          const wz = e.minZ + r * cellH;
          const [bx, by] = this._worldToBake(wx, wz);
          const bw = cellW * this.mapScale + 1;
          const bh = cellH * this.mapScale + 1;
          const band = Math.floor((relY + 25) / 5);
          const t = Math.max(0, Math.min(1, band / 14));
          const rr = Math.round(13 + t * 24);
          const gg = Math.round(20 + t * 22);
          const bb = Math.round(31 + t * 6);
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          ctx.fillRect(bx, by, bw, bh);
        }
      }
    }

    // Parks & green areas
    for (const area of this.data.greenAreas || []) {
      const acx = area.p.reduce((s, q) => s + q[0], 0) / area.p.length;
      const acz = area.p.reduce((s, q) => s + q[1], 0) / area.p.length;
      const qv = (acx - -257.7) * 0.419 + (acz - 98.2) * 0.908;
      if (area.kind === 'village_green' && qv > -58 && qv < -38) {
        ctx.fillStyle = 'rgba(176, 134, 122, 0.42)';
      } else {
        ctx.fillStyle = 'rgba(52, 138, 82, 0.34)';
      }
      this._drawPoly(ctx, area.p, true);
    }

    // Bespoke Parc de Corts Catalanes
    {
      const cx = -257.7, cz = 98.2, ux = 0.908, uz = -0.419, vx = 0.419, vz = 0.908;
      const toW = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
      ctx.fillStyle = 'rgba(52, 138, 82, 0.42)';
      this._drawPoly(
        ctx,
        [toW(-30.2, -128.5), toW(25.0, -128.5), toW(25.0, -63.2), toW(-30.2, -63.2)],
        true
      );
    }

    // Sports areas (Camp de Futbol, etc.)
    ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
    for (const area of this.data.sportsAreas || []) {
      this._drawPoly(ctx, area.p, true);
    }

    // Waterways
    ctx.strokeStyle = '#38bdf8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const w of this.data.waterways || []) {
      ctx.lineWidth = Math.max(3, (w.w || 12) * this.mapScale * 0.7);
      this._drawPolyline(ctx, w.pts);
    }

    // Plazas
    ctx.fillStyle = 'rgba(218, 204, 184, 0.28)';
    for (const p of this.data.plazas || []) {
      if (p.name && /mil·lenari/i.test(p.name)) continue;
      this._drawPoly(ctx, p.p, true);
    }

    // Roads (crisp GTA dark-radar road contrast)
    for (const r of this.data.roads || []) {
      if (r.cat === 'pedestrian' || r.cat === 'footway') {
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
        ctx.lineWidth = Math.max(1.2, (r.w || 2) * this.mapScale * 0.52);
      } else if (r.cat === 'highway' || r.cat === 'major') {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(3.6, (r.w || 8) * this.mapScale * 0.72);
      } else {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = Math.max(2.1, (r.w || 6) * this.mapScale * 0.66);
      }
      this._drawPolyline(ctx, r.pts);
    }

    // Railways
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 5]);
    for (const rw of this.data.railways || []) {
      if (rw.type === 'rail') this._drawPolyline(ctx, rw.pts);
    }
    ctx.setLineDash([]);

    // Buildings (Catastro exact footprints)
    for (const b of this.data.buildings || []) {
      if (b.st === 'church' || b.st === 'government') {
        ctx.fillStyle = '#e07a5f';
      } else if (b.u === '3_industrial') {
        ctx.fillStyle = '#4c5b6e';
      } else {
        ctx.fillStyle = '#748399';
      }
      this._drawPoly(ctx, b.p, true);
    }

    // Pools
    ctx.fillStyle = '#38bdf8';
    for (const ring of this.data.pools || []) {
      this._drawPoly(ctx, ring, true);
    }
  }

  _drawPoly(ctx, ring, fill = true) {
    if (!ring || ring.length < 3) return;
    ctx.beginPath();
    const [x0, y0] = this._worldToBake(ring[0][0], ring[0][1]);
    ctx.moveTo(x0, y0);
    for (let i = 1; i < ring.length; i++) {
      const [xi, yi] = this._worldToBake(ring[i][0], ring[i][1]);
      ctx.lineTo(xi, yi);
    }
    ctx.closePath();
    if (fill) ctx.fill();
  }

  _drawPolyline(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    const [x0, y0] = this._worldToBake(pts[0][0], pts[0][1]);
    ctx.moveTo(x0, y0);
    for (let i = 1; i < pts.length; i++) {
      const [xi, yi] = this._worldToBake(pts[i][0], pts[i][1]);
      ctx.lineTo(xi, yi);
    }
    ctx.stroke();
  }

  setShowRoadGraph(flag) {
    this.showRoadGraph = flag;
  }

  /**
   * Renders the sleek wide GTA-style north-up radar centered on the player.
   */
  renderMinimap(playerX, playerZ, compassDeg, target) {
    const ctx = this.miniCtx;
    const W = this.miniCanvas.width;
    const H = this.miniCanvas.height;

    ctx.fillStyle = '#0e1520';
    ctx.fillRect(0, 0, W, H);

    const viewMetersX = 255;
    const viewMetersZ = viewMetersX * (H / W);
    const srcW = viewMetersX * this.mapScale;
    const srcH = viewMetersZ * this.mapScale;
    const [bx, by] = this._worldToBake(playerX, playerZ);

    ctx.drawImage(
      this.offscreen,
      bx - srcW * 0.5,
      by - srcH * 0.5,
      srcW,
      srcH,
      0,
      0,
      W,
      H
    );

    const pxPerMeter = W / viewMetersX;

    // Optional Phase 2 car road graph overlay right on the radar
    if (this.showRoadGraph && this.data.roadGraph) {
      const nodes = this.data.roadGraph.nodes;
      ctx.lineWidth = 1.4;
      for (const edge of this.data.roadGraph.edges) {
        const a = nodes[edge[0]];
        const b = nodes[edge[1]];
        if (!a || !b) continue;
        const ax = W * 0.5 + (a[0] - playerX) * pxPerMeter;
        const ay = H * 0.5 + (a[1] - playerZ) * pxPerMeter;
        const bx2 = W * 0.5 + (b[0] - playerX) * pxPerMeter;
        const by2 = H * 0.5 + (b[1] - playerZ) * pxPerMeter;
        if (
          (ax < -10 && bx2 < -10) || (ax > W + 10 && bx2 > W + 10) ||
          (ay < -10 && by2 < -10) || (ay > H + 10 && by2 > H + 10)
        ) continue;
        ctx.strokeStyle = edge[3] !== 0 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(56, 189, 248, 0.78)';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx2, by2);
        ctx.stroke();
      }
    }

    // Subtle nearby POI dots
    for (const poi of this.data.pois || []) {
      const dx = (poi.x - playerX) * pxPerMeter;
      const dz = (poi.z - playerZ) * pxPerMeter;
      if (Math.abs(dx) > W * 0.48 || Math.abs(dz) > H * 0.48) continue;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(W * 0.5 + dx, H * 0.5 + dz, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (target) {
      const dx = (target.x - playerX) * pxPerMeter;
      const dz = (target.z - playerZ) * pxPerMeter;
      const scale = Math.min(1, (W / 2 - 14) / Math.max(1, Math.abs(dx)), (H / 2 - 14) / Math.max(1, Math.abs(dz)));
      ctx.save();
      ctx.translate(W / 2 + dx * scale, H / 2 + dz * scale);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#55ffe0';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // Player view cone & directional GTA arrow
    const rad = ((compassDeg - 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.rotate(rad);

    ctx.fillStyle = 'rgba(255, 90, 54, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 30, -0.42, 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff5a36';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(8.5, 0);
    ctx.lineTo(-5.5, -5.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
