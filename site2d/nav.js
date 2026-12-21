// Walking: terrain + furniture masks, and A* path finding on the tile grid, split into 4 x 4 sub-cells (4 px).
// A tile is 16 px. Sub-cells let a route use the 6 px gaps between audience chairs and keep 1 px clear of every outline.
// A route never crosses a wall segment and never crosses a footprint, except the footprint of the seat it starts or ends in.
import { OFFICE, OVERRIDES, T, M, ORG, WORLD, NAVBOX } from "./data.js";
import { floorAt, inProp } from "./layout.js";

const SUB = 4;                                // px per sub-cell
const WALL_R = 3;                             // walls keep walkers 3 px away (about 0.1 m)

export function segSegDist(ax, ay, bx, by, cx, cy, dx, dy) {
  const ps = (px, py, x1, y1, x2, y2) => { const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / l2)); return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy)); };
  const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  if (o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) < 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) < 0) return 0;
  return Math.min(ps(ax, ay, cx, cy, dx, dy), ps(bx, by, cx, cy, dx, dy), ps(cx, cy, ax, ay, bx, by), ps(dx, dy, ax, ay, bx, by));
}

export class Nav {
  // Built in slices so the page can paint and respond while it loads: use Nav.create(props, tick), where tick() yields to the browser.
  static async create(props, tick = async () => {}) { const nav = Object.create(Nav.prototype); await nav.build(props, tick); return nav; }
  async build(props, tick) {
    const W = this.PW = WORLD.w, H = this.PH = WORLD.h;
    this.W = Math.ceil(W / T); this.H = Math.ceil(H / T);                  // tile grid size (for the report)
    this.SW = Math.ceil(W / SUB); this.SH = Math.ceil(H / SUB);
    this.walls = OFFICE.walls.filter(w => w[4] !== "windows").map(([x1, y1, x2, y2, kind]) => ({ x1: ORG.x + x1 * M, y1: ORG.y + y1 * M, x2: ORG.x + x2 * M, y2: ORG.y + y2 * M, kind }));
    for (const w of this.walls) { w.bx0 = Math.min(w.x1, w.x2) - WALL_R; w.bx1 = Math.max(w.x1, w.x2) + WALL_R; w.by0 = Math.min(w.y1, w.y2) - WALL_R; w.by1 = Math.max(w.y1, w.y2) + WALL_R; }
    // ---- terrain at 2 px: inside a floor and at least WALL_R px from a wall
    this.TW = W >> 1; this.TH = H >> 1; this.terr = new Uint8Array(this.TW * this.TH);
    const bj0 = NAVBOX.y0 >> 1, bj1 = NAVBOX.y1 >> 1, bi0 = NAVBOX.x0 >> 1, bi1 = NAVBOX.x1 >> 1;   // only the office and its forecourt are walkable
    for (let j = bj0; j < bj1; j++) { if (j % 40 === 0) await tick(); for (let i = bi0; i < bi1; i++) {
      const x = i * 2 + 1, y = j * 2 + 1;
      if (!floorAt((x - ORG.x) / M, (y - ORG.y) / M)) continue;
      let ok = true;
      for (const w of this.walls) if (x >= w.bx0 && x <= w.bx1 && y >= w.by0 && y <= w.by1 && segSegDist(x, y, x, y, w.x1, w.y1, w.x2, w.y2) < WALL_R) { ok = false; break; }   // bounding box first: most cells are far from every wall
      this.terr[j * this.TW + i] = ok ? 1 : 0;
    } }
    // ---- footprints: one id per solid prop, painted into a pixel mask. margin 1 px (0 for audience chairs).
    await tick();
    this.solids = [];
    for (const p of props) {
      if (OVERRIDES.walkThrough.includes(p.type) || ["coffee", "sink", "exit-sign"].includes(p.type)) continue;
      if (p.type === "booth-pod") { for (const r of OVERRIDES.podParts) this.solids.push({ type: "pod-part", part: r[0], x: r[1], y: r[2], w: r[3], d: r[4], rot: 0 }); continue; }
      this.solids.push(p);
    }
    for (const [px, py, s] of OFFICE.pillars) this.solids.push({ type: "pillar", x: px - s / 2, y: py - s / 2, w: s, d: s, rot: 0 });
    this.ids = new Int16Array(W * H);
    this.solids.forEach((p, k) => { p._id = k + 1; });
    let pn = 0; for (const p of this.solids) { if (++pn % 24 === 0) await tick(); this.paint(p, p.type === "aud-chair" ? 0.6 : 1); }
    await tick();
    // ---- tile grid for the report: a tile is free when its centre pixel is
    this.free = new Uint8Array(this.W * this.H); this.hard = new Uint8Array(this.W * this.H);
    for (let ty = 0; ty < this.H; ty++) for (let tx = 0; tx < this.W; tx++) {
      const x = Math.min(W - 1, tx * T + 8), y = Math.min(H - 1, ty * T + 8), t = this.terr[(y >> 1) * this.TW + (x >> 1)], id = this.ids[y * W + x];
      this.free[ty * this.W + tx] = t && !id ? 1 : 0; this.hard[ty * this.W + tx] = id ? 1 : 0;
    }
    // ---- sub-cells: centre pixel terrain and owner
    this.sTerr = new Uint8Array(this.SW * this.SH); this.sOwn = new Int16Array(this.SW * this.SH);
    for (let sy = 0; sy < this.SH; sy++) { if (sy % 80 === 0) await tick(); for (let sx = 0; sx < this.SW; sx++) {
      const x = Math.min(W - 1, sx * SUB + SUB / 2), y = Math.min(H - 1, sy * SUB + SUB / 2);
      this.sTerr[sy * this.SW + sx] = this.terr[(y >> 1) * this.TW + (x >> 1)]; this.sOwn[sy * this.SW + sx] = this.ids[y * W + x];
    } }
    await tick();
    await this.buildNarrow(11, tick);
  }
  // Narrow passages: free sub-cells with a wall or footprint close on 2 opposite sides. Connected ones form 1 passage id.
  // A walker reserves the passage before it enters; the next walker waits at the last clear tile.
  async buildNarrow(R = 11, tick = async () => {}) {
    const SW = this.SW, SH = this.SH, flag = new Uint8Array(SW * SH); this.narrow = new Int16Array(SW * SH);
    const pairs = [[R, 0], [0, R], [R * 0.7, R * 0.7], [R * 0.7, -R * 0.7]];
    for (let sy = 0; sy < SH; sy++) { if (sy % 60 === 0) await tick(); for (let sx = 0; sx < SW; sx++) {
      const i = sy * SW + sx; if (!this.sTerr[i] || this.sOwn[i]) continue;
      const cx = sx * SUB + 2, cy = sy * SUB + 2;
      flag[i] = pairs.some(([dx, dy]) => this.blocked(cx + dx, cy + dy) && this.blocked(cx - dx, cy - dy)) ? 1 : 0;
    } }
    let id = 0; this.narrowSizes = [];
    for (let s = 0; s < SW * SH; s++) if (flag[s] && !this.narrow[s]) {
      id++; let size = 0; const stack = [s]; this.narrow[s] = id;
      while (stack.length) { const c = stack.pop(); size++; const cx = c % SW, cy = (c / SW) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy, ni = ny * SW + nx; if (nx >= 0 && ny >= 0 && nx < SW && ny < SH && flag[ni] && !this.narrow[ni]) { this.narrow[ni] = id; stack.push(ni); } } }
      this.narrowSizes.push(size);
    }
  }
  narrowAt(x, y) { const sx = Math.floor(x / SUB), sy = Math.floor(y / SUB); return sx < 0 || sy < 0 || sx >= this.SW || sy >= this.SH ? 0 : this.narrow[sy * this.SW + sx]; }
  paint(p, margin) {
    const m = margin / M, q = { type: p.type, x: p.x - m, y: p.y - m, w: p.w + 2 * m, d: p.d + 2 * m, rot: p.rot || 0 };
    const rad = Math.max(p.w, p.d) * M + 6, cx = ORG.x + (p.x + p.w / 2) * M, cy = ORG.y + (p.y + p.d / 2) * M;
    const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(this.PW - 1, Math.ceil(cx + rad)), y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(this.PH - 1, Math.ceil(cy + rad));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inProp(q, (x + 0.5 - ORG.x) / M, (y + 0.5 - ORG.y) / M)) this.ids[y * this.PW + x] = p._id;
  }
  idOf(prop) { return prop && prop._id ? prop._id : (prop && prop.owner && prop.owner._id) || 0; }
  // Is the pixel blocked? sa, sb = ids of the seats the walker is entering or leaving.
  blocked(x, y, sa = 0, sb = 0, discs = null) {
    if (discs) for (const d of discs) { const ky = d.ky || 1; if ((x - d.x) * (x - d.x) + (y - d.y) * ky * (y - d.y) * ky < d.r * d.r) return true; }
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.PW || y >= this.PH || !this.terr[(y >> 1) * this.TW + (x >> 1)]) return true;
    const id = this.ids[y * this.PW + x];
    return id !== 0 && id !== sa && id !== sb;
  }
  segFree(ax, ay, bx, by, sa = 0, sb = 0, discs = null) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 1.5));
    for (let i = 0; i <= n; i++) if (this.blocked(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, sa, sb, discs)) return false;
    return true;
  }
  // tile-level helpers kept for the report and old callers
  isFree(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.W && ty < this.H && this.free[ty * this.W + tx] === 1; }
  cellOf(px, py) { return [Math.floor(px / T), Math.floor(py / T)]; }
  clear(px, py) { return !this.blocked(px, py); }

  // A* from a start point to a goal point (world px). `own` = seat props at the two ends (they may be crossed at the ends).
  // extra = optional discs {x, y, r} to keep clear (other people); they do not apply at the two end points.
  path(from, to, own = [], extra = null) {
    const SW = this.SW, SH = this.SH, sa = this.idOf(own[0]), sb = this.idOf(own[1]);
    const inDisc = (sx, sy) => { if (!extra) return false; const x = sx * SUB + SUB / 2, y = sy * SUB + SUB / 2; for (const d of extra) { const ky = d.ky || 1; if ((x - d.x) * (x - d.x) + (y - d.y) * ky * (y - d.y) * ky < d.r * d.r) return true; } return false; };
    const free = (sx, sy) => sx >= 0 && sy >= 0 && sx < SW && sy < SH && this.sTerr[sy * SW + sx] === 1 && (this.sOwn[sy * SW + sx] === 0 || this.sOwn[sy * SW + sx] === sa || this.sOwn[sy * SW + sx] === sb) && !inDisc(sx, sy);
    const cx = (sx) => sx * SUB + SUB / 2;
    const near = (p) => {   // free sub-cells around a point that the point can see
      const res = [], sx0 = Math.floor(p.x / SUB), sy0 = Math.floor(p.y / SUB);
      for (let r = 0; r <= 6 && res.length < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const sx = sx0 + dx, sy = sy0 + dy;
        if (free(sx, sy) && this.segFree(p.x, p.y, cx(sx), cx(sy), sa, sb)) res.push([sx, sy]);
      }
      return res;
    };
    const starts = near(from), goals = near(to);
    if (!starts.length || !goals.length) return null;
    const goalSet = new Set(goals.map(([x, y]) => y * SW + x));
    // Work arrays are reused between calls (a generation stamp marks the cells used by this search), and the open list is a binary heap in
    // 2 parallel arrays of numbers: no allocation per search or per push, which keeps cold-start and GC cost low.
    const N = SW * SH;
    if (!this._g || this._g.length !== N) { this._g = new Float32Array(N); this._prev = new Int32Array(N); this._seen = new Uint32Array(N); this._closed = new Uint32Array(N); this._gen = 0; this._hk = []; this._hi = []; }
    const gen = ++this._gen, g = this._g, prev = this._prev, seen = this._seen, closed = this._closed, hk = this._hk, hi = this._hi;
    hk.length = 0; hi.length = 0;
    const G = (i) => (seen[i] === gen ? g[i] : 1e9);
    const push = (f, i) => { let k = hk.length; hk.push(f); hi.push(i); while (k > 0) { const p = (k - 1) >> 1; if (hk[p] <= f) break; hk[k] = hk[p]; hi[k] = hi[p]; k = p; } hk[k] = f; hi[k] = i; };
    const pop = () => { const top = hi[0], lf = hk.pop(), li = hi.pop(), n = hk.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= lf) break; hk[k] = hk[c]; hi[k] = hi[c]; k = c; } hk[k] = lf; hi[k] = li; } return top; };
    const gx = to.x / SUB, gy = to.y / SUB;
    const hf = (sx, sy) => { const dx = Math.abs(sx - gx), dy = Math.abs(sy - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    for (const [sx, sy] of starts) { const i = sy * SW + sx; seen[i] = gen; g[i] = Math.hypot(cx(sx) - from.x, cx(sy) - from.y) / SUB; prev[i] = -1; push(g[i] + hf(sx, sy), i); }
    let found = -1;
    while (hk.length) {
      const cur = pop(); if (closed[cur] === gen) continue; closed[cur] = gen;
      if (goalSet.has(cur)) { found = cur; break; }
      const sx = cur % SW, sy = (cur / SW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = sx + dx, ny = sy + dy;
        if (!free(nx, ny)) continue;
        if (dx && dy && !(free(sx + dx, sy) && free(sx, sy + dy))) continue;
        const ni = ny * SW + nx;
        if (closed[ni] === gen) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng >= G(ni)) continue;
        // the edge itself must be clear: midpoint test catches thin walls between two free centres
        if (this.blocked((cx(sx) + cx(nx)) / 2, (cx(sy) + cx(ny)) / 2, sa, sb, extra)) continue;
        seen[ni] = gen; g[ni] = ng; prev[ni] = cur; push(ng + hf(nx, ny), ni);
      }
    }
    if (found < 0) return null;
    const cells = []; for (let i = found; i >= 0; i = prev[i]) cells.push(i);
    cells.reverse();
    // drop collinear sub-cells, then string-pull with exact visibility
    let pts = cells.map(i => ({ x: cx(i % SW), y: cx((i / SW) | 0) }));
    const thin = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1]; if ((b.x - a.x) * (c.y - b.y) !== (b.y - a.y) * (c.x - b.x)) thin.push(b); }
    thin.push(pts[pts.length - 1]); pts = thin;
    const out = [{ x: from.x, y: from.y }];
    let a = out[0], k = 0;
    while (k < pts.length) {
      let far = k;
      for (let j = pts.length - 1; j > k; j--) if (this.segFree(a.x, a.y, pts[j].x, pts[j].y, sa, sb, extra)) { far = j; break; }
      a = pts[far]; out.push(a); k = far + 1;
    }
    out.push({ x: to.x, y: to.y });
    return out;
  }
  // ---- audits (exact geometry, no margins) -------------------------------------------------------------------------
  // Does the polyline cross a wall segment? Returns the number of wall crossings.
  wallCrossings(path) {
    let n = 0;
    for (let k = 1; k < path.length; k++) for (const w of this.walls)
      if (segSegDist(path[k - 1].x, path[k - 1].y, path[k].x, path[k].y, w.x1, w.y1, w.x2, w.y2) < 0.01) n++;
    return n;
  }
  // Does the polyline pass through a footprint other than the two seats it starts and ends in? Returns the first hit.
  throughFurniture(path, own = []) {
    const skip = new Set(own.map(p => this.idOf(p)).filter(Boolean));
    for (let k = 1; k < path.length; k++) {
      const A = path[k - 1], B = path[k], n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / 0.5));
      for (let i = 0; i <= n; i++) {
        const xm = (A.x + (B.x - A.x) * i / n - ORG.x) / M, ym = (A.y + (B.y - A.y) * i / n - ORG.y) / M;
        for (const s of this.solids) if (!skip.has(s._id) && !(s.owner && skip.has(s.owner._id)) && inProp(s, xm, ym)) return s;
      }
    }
    return null;
  }
}
