// The area around the office, drawn once into the static floor layer (round 12). Data: surround-data.js (OpenStreetMap, rotated so Hunter Street
// is level and fitted to the office plan). Keep it simple: ground, 2 carriageways, the tram corridor and the Civic island platform, a few buildings.
import { SURROUND } from "./surround-data.js";
import { mx, my, WORLD } from "./data.js";
import { hash2 } from "./gfx.js";
import { drawText } from "./font.js";

// Round 13 (finding 2): the street is squeezed so the office and BOTH tram tracks fit one screen at x1 (1600 x 1000 and 1440 x 900). Everything south of the
// footpath (plan y > 16.6) is moved north by this piecewise map: Hunter Street 4.4 m -> 2.6 m, the island platform 5.2 m -> 2.6 m, the south track
// 28.4 -> 24.0. The OSM data below is transformed once here, so the roads, tracks, buildings and the tram all agree. Delete SQ and the loop to undo.
const SQ_PTS = [[16.6, 16.6], [21.0, 19.2], [21.7, 19.9], [22.4, 20.6], [27.6, 23.2], [28.4, 24.0], [29.9, 25.4], [34.4, 28.0], [39.2, 31.8]];
export function SQ(y) {
  if (y <= SQ_PTS[0][0]) return y;
  for (let i = 1; i < SQ_PTS.length; i++) if (y <= SQ_PTS[i][0]) { const [a, b] = SQ_PTS[i - 1], [c, d] = SQ_PTS[i]; return b + (d - b) * (y - a) / (c - a); }
  return y - 7.4;
}
for (const b of SURROUND.buildings) b.shelter = !b.levels && !b.name && b.poly.every(p => p[1] > 21.5 && p[1] < 28.5);      // the unnamed island building is the stop shelter (drawn by hand below)
for (const list of [SURROUND.buildings.map(b => b.poly), SURROUND.roads.map(r => r.line), SURROUND.tram.map(t => t.line)]) for (const pts of list) for (const pt of pts) pt[1] = +SQ(pt[1]).toFixed(2);
for (const st of SURROUND.stops) st.xy[1] = +SQ(st.xy[1]).toFixed(2);

// Geometry in plan metres. The tracks are the OSM lines; the stop is the OSM Civic node. Everything else is derived from them.
export const GEO = (() => {
  const north = SURROUND.tram.find(t => t.id === 630403508).line;
  // the south track is 2 OSM ways: 630403509 (east end, 110 -> 54.5) and 630403511 (54.5 -> west); join them at (54.5, 28.4)
  const southE = SURROUND.tram.find(t => t.id === 630403509).line, southW = SURROUND.tram.find(t => t.id === 630403511).line;
  const south = [...southE.slice(0, -1), ...southW];
  const stopN = SURROUND.stops.find(s => s.xy[1] < 22.5).xy, stopS = SURROUND.stops.find(s => s.xy[1] > 22.5).xy;
  return { north, south, stopX: (stopN[0] + stopS[0]) / 2,
    // island platform between the tracks, a footway down its middle, and the walls of the carriageways
    island: { x0: 3.5, x1: 38, y0: 20.6, y1: 23.2 }, footpathN: { y0: 14.5, y1: 16.6 }, roadN: { y0: 16.6, y1: 19.2 }, roadS: { y0: 25.4, y1: 28.0 }, footpathS: { y0: 28.0, y1: 31.8 } };
})();
// y (plan metres) of a track at plan x, from the OSM polyline
export function trackY(line, x) {
  const pts = line.slice().sort((p, q) => p[0] - q[0]);                  // west to east first (an OSM way can run either way), then clamp, then interpolate
  if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}

// scanline polygon fill, pixel coordinates
function fillPoly(F, pts, col) {
  let y0 = Infinity, y1 = -Infinity; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(WORLD.h - 1, Math.ceil(y1));
  for (let y = y0; y <= y1; y++) {
    const xs = [], yy = y + 0.5;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) F.r(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]), 1, col);
  }
}
// a thick polyline made of bars (the roads here are nearly level, so vertical bars for shallow segments and horizontal bars for steep ones)
function thick(F, line, wPx, col) {
  const S = 3;                                                     // bar width: 3 px steps are enough for a background road
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay;
    if (Math.abs(dx) >= Math.abs(dy)) { const n = Math.abs(Math.round(dx)), sx = dx >= 0 ? 1 : -1; for (let k = 0; k <= n; k += S) { const x = ax + sx * k, y = ay + dy * (k / (n || 1)); F.r(Math.round(sx > 0 ? x : x - S + 1), Math.round(y - wPx / 2), S, wPx, col); } }
    else { const n = Math.abs(Math.round(dy)), sy = dy >= 0 ? 1 : -1; for (let k = 0; k <= n; k += S) { const y = ay + sy * k, x = ax + dx * (k / (n || 1)); F.r(Math.round(x - wPx / 2), Math.round(sy > 0 ? y : y - S + 1), wPx, S, col); } }
  }
}
const pxLine = (line) => line.map(([x, y]) => [mx(x), my(y)]);

export async function drawSurround(F, tick = async () => {}) {
  const mk = (n) => performance.mark("surround:" + n);
  const W = WORLD.w, H = WORLD.h;
  // ground: light paving with a faint grid, a few lighter slabs
  F.r(0, 0, W, H, "paver");
  for (let x = 0; x < W; x += 16) F.r(x, 0, 1, H, "grey0");
  for (let y = 0; y < H; y += 16) F.r(0, y, W, 1, "grey0");
  for (let i = 0; i < 2400; i++) { const x = (hash2(i, 7) * W) | 0, y = (hash2(i, 8) * H) | 0; F.p(x, y, "cream"); }
  mk("ground"); await tick();
  // footways from the data (2 m wide), then the carriageways (4.4 m) and the service lane
  for (const r of SURROUND.roads) if (r.type === "footway" || r.type === "pedestrian") thick(F, pxLine(r.line), 64, "cream");
  const road = (a, b) => { F.r(0, my(a), W, my(b) - my(a), "road"); };
  // Hunter Street: north carriageway (OSM way y ~ 18.8) and south carriageway (y ~ 32)
  road(GEO.roadN.y0, GEO.roadN.y1); road(GEO.roadS.y0, GEO.roadS.y1);
  for (const r of SURROUND.roads) if (r.type === "service") {
    thick(F, pxLine(r.line), 96, "road");
    const [ex, ey] = pxLine(r.line)[0], [nx, ny] = pxLine(r.line)[1], L = Math.hypot(nx - ex, ny - ey) || 1, ux = (nx - ex) / L, uy = (ny - ey) / L;     // the east end of the lane fades into paving over 56 px
    for (let k = 0; k < 56; k++) { const p = 1 - k / 56, cx = ex + ux * k, cy = ey + uy * k; for (let j = -48; j <= 48; j++) if (hash2(k * 31 + j, 5) < p) F.p(Math.round(cx - uy * j), Math.round(cy + ux * j), "paver"); }
  }
  for (let i = 0; i < 2500; i++) { const x = (hash2(i, 21) * W) | 0; const yy = hash2(i, 22) < 0.5 ? GEO.roadN.y0 + hash2(i, 23) * (GEO.roadN.y1 - GEO.roadN.y0) : GEO.roadS.y0 + hash2(i, 24) * (GEO.roadS.y1 - GEO.roadS.y0); F.p(x, my(yy) | 0, "char2"); }
  // kerbs and lane lines
  for (const [a, b] of [[GEO.roadN.y0, GEO.roadN.y1], [GEO.roadS.y0, GEO.roadS.y1]]) { F.r(0, my(a) - 2, W, 2, "silver"); F.r(0, my(a), W, 1, "grey1"); F.r(0, my(b), W, 1, "grey1"); F.r(0, my(b), W, 2, "silver"); }
  for (const yc of [SQ(18.8), SQ(32.1)]) for (let x = 0; x < W; x += 36) F.r(x, my(yc), 18, 2, "cream");
  mk("roads"); await tick();
  // tram corridor: ballast, sleepers, 2 rails per track, following the OSM lines
  for (const line of [GEO.north, GEO.south]) {
    for (let x = 0; x < W; x += 8) {                                              // 8 px groups: the OSM lines are nearly level
      if (x % 320 === 0) await tick();
      const y = my(trackY(line, (x + 4 - mx(0)) / 32));
      F.r(x, y - 11, 8, 24, "grey0"); F.r(x, y - 11, 8, 1, "grey1"); F.r(x, y + 12, 8, 1, "grey1");   // light concrete, flush with the paving (walkthrough w_004, w_035)
      F.r(x, y - 7, 8, 1, "slate"); F.r(x, y - 6, 8, 1, "grey2"); F.r(x, y + 5, 8, 1, "slate"); F.r(x, y + 6, 8, 1, "grey2");   // 2 steel rails, no sleepers
    }
  }
  // island platform with tactile yellow edges, a footway line down the middle, and the shelter
  const I = GEO.island, ix0 = mx(I.x0), ix1 = mx(I.x1), iy0 = my(I.y0), iy1 = my(I.y1);
  F.r(ix0, iy0, ix1 - ix0, iy1 - iy0, "grey0");                                                                                       // grey stone paving
  for (let y = iy0, r = 0; y < iy1; y += 12, r++) { F.r(ix0, y, ix1 - ix0, 1, "silver"); for (let x = ix0 + (r % 2) * 12; x < ix1; x += 24) F.r(x, y, 1, 12, "silver"); }
  for (const [y, k] of [[iy0, 1], [iy1 - 6, -1]]) {                                                                                   // the raised kerb: dark stone, a white line and a row of tactile studs
    F.r(ix0, y, ix1 - ix0, 6, "grey2"); F.r(ix0, k > 0 ? y + 4 : y, ix1 - ix0, 2, "white");
    for (let x = ix0 + 2; x < ix1; x += 4) F.r(x, k > 0 ? y + 8 : y - 4, 2, 2, "grey2");
  }
  F.r(ix0 - 1, iy0, 1, iy1 - iy0, "grey2"); F.r(ix1, iy0, 1, iy1 - iy0, "grey2");
  // The Civic stop as in Hark's walkthrough (0:03..0:05 and 0:33, civic-stop-frames.jpg): a thin wide roof on slim posts, open below; from west to east
  // 1 post, an open part, 1 glass screen with a seat, 1 pillar with a timetable screen, and a concrete wall with the sign band and 2 posters.
  // The roof is the OSM shelter (way 1004182190): plan x 4.9..20.4.
  const sx0 = mx(4.9), sx1 = mx(20.4), yb = iy1 - 13, top = yb - 50;
  F.r(sx0 + 6, yb - 3, sx1 - sx0 - 8, 7, "grey1");                                                                                    // shade under the roof
  const post = (x) => { F.r(x, top + 8, 9, yb - top - 6, "char"); F.r(x + 1, top + 8, 5, yb - top - 7, "silver"); F.r(x + 6, top + 8, 2, yb - top - 7, "red"); F.r(x, yb - 1, 9, 3, "ink"); };
  post(sx0 + 14); F.r(sx0 + 15, yb - 28, 5, 14, "char"); for (let y = yb - 26; y < yb - 15; y += 3) F.r(sx0 + 17, y, 2, 1, "white");   // the west post with its sign
  const gx = mx(10.6), gw = 78;                                                                                                       // the glass screen and the seat behind it
  F.r(gx + 26, yb - 11, 46, 3, "cream"); F.r(gx + 26, yb - 8, 46, 1, "grey2"); F.r(gx + 30, yb - 7, 3, 6, "char"); F.r(gx + 65, yb - 7, 3, 6, "char");
  F.r(gx, yb - 38, gw, 2, "slate"); F.r(gx, yb - 38, 2, 38, "slate"); F.r(gx + gw - 2, yb - 38, 2, 38, "slate"); F.r(gx, yb - 2, gw, 2, "slate");
  for (const [dx, n] of [[8, 14], [14, 14], [48, 10]]) for (let i = 0; i < n; i++) F.r(gx + dx + n - i, yb - 34 + i * 2, 2, 2, "white");      // shine on the glass
  const wx = mx(14.0), ww = mx(19.8) - wx;                                                                                            // the concrete wall
  post(wx - 16);
  F.r(wx, yb - 40, ww, 42, "char"); F.r(wx + 1, yb - 28, ww - 2, 28, "cream"); F.r(wx + 1, yb - 3, ww - 2, 3, "grey0");
  for (let x = wx + 30; x < wx + ww - 6; x += 30) F.r(x, yb - 28, 1, 26, "grey0");
  F.r(wx + 1, yb - 39, ww - 2, 10, "red"); F.r(wx + 1, yb - 39, ww - 2, 1, "red0"); F.r(wx + 1, yb - 38, 106, 9, "ink");                // the band: direction on black, the name on red
  drawTextOn(F, wx + 5, yb - 36, "TOWARDS NEWCASTLE BEACH"); drawTextOn(F, wx + ww - 42, yb - 36, "CIVIC");
  F.r(wx + 98, yb - 25, 45, 20, "ink"); F.r(wx + 100, yb - 23, 20, 16, "white"); F.r(wx + 122, yb - 23, 19, 16, "white");               // 2 posters in 1 black frame
  F.r(wx + 102, yb - 21, 10, 2, "red"); for (let y = yb - 17; y < yb - 8; y += 3) F.r(wx + 102, y, 15, 1, "grey1"); F.r(wx + 123, yb - 22, 17, 9, "red0"); F.r(wx + 127, yb - 20, 6, 6, "skin1"); F.r(wx + 124, yb - 11, 13, 1, "grey1");
  F.r(wx - 31, top + 9, 32, 12, "ink"); F.r(wx - 29, top + 11, 28, 8, "navy"); F.r(wx - 27, top + 12, 18, 1, "sky"); F.r(wx - 27, top + 14, 22, 1, "sky"); F.r(wx - 27, top + 16, 14, 1, "sky");   // the timetable screen
  F.r(sx0 - 3, top - 1, sx1 - sx0 + 6, 10, "char"); F.r(sx0 - 2, top, sx1 - sx0 + 4, 5, "white"); F.r(sx0 - 2, top + 5, sx1 - sx0 + 4, 3, "silver");   // the roof: a white edge and a pale underside
  for (let x = sx0 + 60; x < sx1 - 10; x += 62) { F.r(x, top, 1, 8, "grey0"); F.r(x + 28, top + 6, 5, 2, "timber0"); }                 // joints and lamps
  // east of the roof: the light rail sign on its pole, and a stone seat
  const px = mx(28.2), pb = iy0 + 52;
  F.r(px - 5, pb, 11, 2, "grey1"); F.r(px - 1, pb - 40, 3, 41, "grey2"); F.r(px - 17, pb - 28, 35, 9, "char"); F.r(px - 16, pb - 27, 33, 7, "red"); drawTextOn(F, px - 9, pb - 26, "CIVIC");
  for (let i = 0; i < 9; i++) { F.r(px - 11 + i, pb - 39 + i, 4, 2, "ink"); F.r(px + 9 - i, pb - 39 + i, 4, 2, "ink"); }
  for (let i = 0; i < 8; i++) { F.r(px - 10 + i, pb - 39 + i, 3, 1, "white"); F.r(px + 9 - i, pb - 39 + i, 3, 1, "white"); }
  F.r(px - 60, iy1 - 21, 40, 8, "char"); F.r(px - 59, iy1 - 20, 38, 4, "silver"); F.r(px - 59, iy1 - 16, 38, 3, "grey1");
  mk("platform"); await tick();
  // buildings: flat roofs for the ones across the street (so they never hide the street), extruded for the rest
  // the unnamed building on the island (levels unknown, y 23..27) is the stop shelter drawn above, so it is skipped here
  const isShelter = (b) => b.shelter;
  const blds = SURROUND.buildings.filter(b => !isShelter(b)).map(b => ({ b, y: Math.max(...b.poly.map(p => p[1])) })).sort((p, q) => p.y - q.y);
  for (const { b } of blds) {
    await tick();
    const poly = b.poly.map(([x, y]) => [mx(x), my(y)]), cy = b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length;
    const flat = cy > 25.5, h = flat ? 0 : Math.min(40, Math.max(2, b.levels || 2) * 5);
    const k = (Math.abs((b.poly[0][0] * 7 + b.poly[0][1] * 13) | 0)) % 3, wall = ["grey2", "slate", "grey1"][k], roof = ["silver", "grey0", "cream"][k];
    if (h) {
      // south-facing walls: for each edge, the quad between the base edge and the same edge raised by h
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], c = poly[(i + 1) % poly.length];
        if (c[0] > a[0]) continue;                                    // edges run east to west on the south side of a clockwise polygon in screen space
        fillPoly(F, [[a[0], a[1]], [c[0], c[1]], [c[0], c[1] - h], [a[0], a[1] - h]], wall);
        for (let wy = 6; wy < h - 2; wy += 7) for (let wx = c[0] + 5; wx < a[0] - 4; wx += 9) { const yy = Math.round(a[1] + (c[1] - a[1]) * ((wx - a[0]) / (c[0] - a[0] || 1))); F.r(wx, yy - wy, 5, 3, "navy"); F.p(wx, yy - wy, "sky"); }   // windows
      }
    }
    fillPoly(F, poly.map(([x, y]) => [x, y - h]), roof);
    for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length]; const n = Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1])) | 0; for (let t = 0; t <= n; t++) F.p(Math.round(a[0] + (c[0] - a[0]) * t / (n || 1)), Math.round(a[1] + (c[1] - a[1]) * t / (n || 1)) - h, "char"); }   // roof outline
    cue(F, b, poly, h);                                              // after the outline: the front, its sign and the windows are never cut by the roof edge
  }
  mk("buildings"); await tick();
  // a few street trees on the footpaths
  for (const [tx, ty] of [[-6, 15.8], [29, 15.8], [33.5, 15.8], [-6, SQ(36.8)], [8, SQ(36.8)], [30, SQ(36.8)], [-9, 15.8]]) {
    const x = mx(tx), y = my(ty);
    F.r(x - 5, y + 2, 10, 4, "grey1"); F.r(x - 1, y - 6, 2, 9, "timber2");
    for (const [dx, dy, r] of [[0, -14, 8], [-6, -9, 6], [6, -9, 6], [0, -8, 7]]) for (let j = -r; j <= r; j++) { const hw = Math.round(Math.sqrt(r * r - j * j)); F.r(x + dx - hw, y + dy + j, hw * 2 + 1, 1, j < -r / 2 ? "green0" : j > r / 2 ? "green2" : "green"); }
  }
}
function drawTextOn(F, x, y, s) {   // drawText writes with fillRect on the canvas: leave pixel mode for it
  F.endPix(); drawText(F.g, x, y, s, "white"); F.beginPix();
}

// One cue per building: a roof edge for all; the Civic Theatre gets a cream front with arched windows and a green sign (the far side of the street is
// drawn as a front elevation, so it shows its face); the old station gets a ridge roof and arched windows; Civic House gets window bands.
function arch(F, x, y, w, h, col) { F.r(x, y + (w >> 1), w, h - (w >> 1), col); for (let j = 0; j < (w >> 1); j++) { const hw = Math.round(Math.sqrt((w / 2) ** 2 - (w / 2 - j - 0.5) ** 2)); F.r(x + (w >> 1) - hw, y + j, hw * 2, 1, col); } }
function cue(F, b, poly, h) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), yN = Math.min(...ys), yS = Math.max(...ys), name = b.name || "";
  for (let x = x0 + 2; x < x1 - 1; x += 1) if ((x & 1) === 0) { /* roof edge dots */ }
  if (/Theatre/.test(name)) {
    const fy = yN, fh = 44;
    F.r(x0, fy, x1 - x0, fh, "char"); F.r(x0 + 1, fy + 1, x1 - x0 - 2, fh - 2, "cream"); F.r(x0 + 1, fy + fh - 8, x1 - x0 - 2, 7, "grey1");          // the cream front and its plinth
    F.r(x0, fy + 2, x1 - x0, 11, "green2"); F.r(x0 + 1, fy + 3, x1 - x0 - 2, 9, "green"); drawTextOn(F, ((x0 + x1) >> 1) - 26, fy + 5, "CIVIC THEATRE");   // the sign
    for (let x = x0 + 14; x < x1 - 14; x += 24) { const mid = Math.abs(x + 5 - ((x0 + x1) >> 1)) < 12; if (mid) { arch(F, x - 3, fy + 16, 16, 28, "char"); arch(F, x - 2, fy + 17, 14, 26, "timber2"); F.r(x + 4, fy + 24, 1, 20, "char"); } else { arch(F, x, fy + 16, 10, 20, "char"); arch(F, x + 1, fy + 17, 8, 18, "navy"); F.r(x + 4, fy + 22, 1, 13, "char"); } }
  } else if (/Station/.test(name)) {
    const cx = (x0 + x1) >> 1;
    for (let x = x0 + 3; x < x1 - 3; x += 6) F.r(x, yN - h + 3, 2, 3, "grey2");                                                                   // roof ridge tiles
    F.r(x0 + 4, yN - h + 8, x1 - x0 - 8, 2, "char2");
    for (let x = x0 + 8; x < x1 - 8; x += 20) { arch(F, x, yS - 15, 7, 12, "char"); arch(F, x + 1, yS - 14, 5, 10, "navy"); }                          // arched windows on the south face
  } else if (/House/.test(name)) {
    for (let y = yS - 11; y > yN - h + 6; y -= 6) F.r(x0 + 3, y, x1 - x0 - 6, 1, "grey2");                                                         // window bands
  }
}
