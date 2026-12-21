// The buildings and gardens round the office. Positions, names and uses are from OpenStreetMap (ODbL, (c) OpenStreetMap contributors); the fronts of the
// Civic Theatre and NUspace follow the walkthrough video. Fronts south of the street are drawn on the street side, so a visitor can recognise them.
import { mx, my, WORLD } from "./data.js";
import { hash2 } from "./gfx.js";
import { drawText, textWidth } from "./font.js";

import { drawNorth, drawSquare } from "./north.js";
// Pictures and text wait in a list and go on in 1 step at the end: every change from pixel mode to canvas mode copies the whole floor.
export const raw = (F, fn) => { (F.later ||= []).push(fn); };
// text at 1x or larger; x = the centre
export function sign(F, s, x, y, k, col, bg) {
  const w = textWidth(s) + 1, cv = document.createElement("canvas"); cv.width = w; cv.height = 6; drawText(cv.getContext("2d"), 0, 0, s, col);
  const x0 = Math.round(x - w * k / 2); if (bg) F.r(x0 - 3 * k, y - 2 * k, (w + 5) * k, 9 * k, bg);
  raw(F, (g) => { g.imageSmoothingEnabled = false; g.drawImage(cv, x0, y, w * k, 6 * k); });
}
export function arch(F, x, y, w, h, frame, glass) {                                  // an arched window with a grid
  const r = w >> 1;
  for (let j = 0; j < h; j++) { const d = j < r ? Math.round(Math.sqrt(r * r - (r - j) * (r - j))) : r; F.r(x + r - d, y + j, 2 * d, 1, frame); if (d > 2 && j > 1 && j < h - 2) F.r(x + r - d + 2, y + j, 2 * d - 4, 1, glass); }
  F.r(x + r - 1, y + 2, 1, h - 4, frame); for (let j = r; j < h - 3; j += 7) F.r(x + 2, y + j, w - 4, 1, frame); F.r(x + 4, y + r + 2, 1, 5, "sky");
}
const win = (F, x, y, w, h, c = "navy") => { F.r(x - 1, y - 1, w + 2, h + 2, "char"); F.r(x, y, w, h, c); F.r(x + 2, y + 2, 1, Math.min(6, h - 4), "sky"); F.r(x + 4, y + 2, 1, Math.min(4, h - 4), "sky"); };
export const ac = (F, x, y) => { F.r(x + 3, y + 3, 26, 20, "grey1"); F.r(x, y, 26, 20, "char"); F.r(x + 1, y + 1, 24, 18, "grey2"); F.r(x + 1, y + 1, 24, 2, "grey0"); for (let i = 5; i < 17; i += 3) F.r(x + 4, y + i, 18, 1, "char2"); };
export function tree(F, x, y, k = 1) {
  const R = [[0, -24, 13], [-10, -16, 10], [10, -16, 10], [0, -13, 12]]; F.r(x - 11, y - 2, 24, 5, "grey1"); F.r(x - 2, y - 10, 4, 12, "brown");
  for (const [dx, dy, r0] of R) { const r = Math.round(r0 * k) + 2; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); F.r(x + dx - w, y + dy + j, 2 * w + 1, 1, "char2"); } }        // a dark outline, so a tree shows on grass
  for (const [dx, dy, r0] of R) { const r = Math.round(r0 * k); for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); F.r(x + dx - w, y + dy + j, 2 * w + 1, 1, j < -r / 3 ? "green0" : j > r / 2 ? "green2" : "green"); } }
  for (let i = 0; i < 16; i++) F.r(x - 14 + hash2(x + i, 3) * 28, y - 32 + hash2(x + i, 4) * 26, 2, 1, i % 2 ? "green2" : "green0");
}
function hedge(F, x0, y0, x1, y1) {
  F.r(x0, y0 + 3, x1 - x0, y1 - y0, "grey1"); F.r(x0, y0, x1 - x0, y1 - y0, "green2"); F.r(x0, y0, x1 - x0, y1 - y0 - 5, "green");
  for (let i = 0, n = (x1 - x0) * (y1 - y0) / 40; i < n; i++) F.r(x0 + 1 + hash2(i, x0) * (x1 - x0 - 5), y0 + 1 + hash2(i, x0 + 9) * (y1 - y0 - 8), 3, 1, i % 3 ? "green0" : "green2");
}
function garden(F, pts) {
  const P = pts.map(([x, y]) => [mx(x), my(y)]), ys = P.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let y = y0; y < y1; y++) {
    const X = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[1] <= y) !== (b[1] <= y)) X.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }); X.sort((a, b) => a - b);
    for (let i = 0; i + 1 < X.length; i += 2) {
      const a = X[i] | 0, w = (X[i + 1] | 0) - a, edge = y < y0 + 3 || y >= y1 - 3; F.r(a, y, w, 1, edge ? "green2" : "green"); F.r(a, y, 3, 1, "green2"); F.r(a + w - 3, y, 3, 1, "green2");
      if (!edge) for (let k = 0; k < w / 26; k++) { const u = hash2(k * 7 + y, a); F.r(a + 5 + hash2(k + y * 3, 8) * (w - 12), y, 2, 1, u < 0.6 ? "green0" : u < 0.93 ? "green2" : u < 0.965 ? "white" : "red0"); }
    }
  }
}

export async function drawPlaces(F, tick) {
  const W = WORLD.w, H = WORLD.h;
  // ---- gardens, the planted middle of Hunter Street, the statue, a bench, parked cars in Civic Lane
  await drawNorth(F, tick);
  garden(F, [[51.6, 11.3], [58.1, 11.4], [58.3, 2.8], [55.4, 2.8]]); garden(F, [[52.4, 2.7], [48.1, 11.4], [43.3, 11.4], [38.6, 2.8]]);
  hedge(F, 0, my(21.0), mx(-3.7), my(22.7)); hedge(F, mx(49.2), my(21.2), W, my(22.6));
  for (const [x, y] of [[43.4, 5.6], [46.2, 4.6], [49, 5.4], [54.6, 7.2], [56.6, 10.2], [56.8, 4.8]]) tree(F, mx(x), my(y));
  { const x = mx(45.7), y = my(9.6); F.r(x - 11, y - 2, 24, 5, "grey1"); F.r(x - 9, y - 13, 18, 13, "char"); F.r(x - 8, y - 12, 16, 11, "grey0"); F.r(x - 8, y - 12, 16, 2, "white"); F.r(x - 4, y - 8, 8, 3, "timber2");   // Joy Cummings, bronze
    F.r(x - 5, y - 31, 10, 19, "char"); F.r(x - 4, y - 30, 8, 17, "timber2"); F.r(x - 4, y - 30, 3, 17, "timber"); F.r(x - 4, y - 39, 8, 9, "char"); F.r(x - 3, y - 38, 6, 7, "timber2"); F.r(x - 3, y - 38, 6, 2, "brown"); }
  { const x = mx(-0.7), y = my(16.3); F.r(x - 16, y - 8, 32, 3, "timber2"); F.r(x - 16, y - 4, 32, 3, "timber"); F.r(x - 14, y - 1, 3, 4, "char"); F.r(x + 11, y - 1, 3, 4, "char"); }
  // everything behind the office is in north.js
  await tick();

  // ---- south of Hunter Street. The map looks from the south, and these buildings face the street (north). So the map shows their roofs, with the awnings and
  // entrances on the street side; their fronts point away from the viewer. Outlines are the real ones from OpenStreetMap and go on past the edge of the map.
  const y = my(32.2), x0 = mx(10.5), xs = mx(35), mid = (x0 + xs) >> 1, kerb = my(31.0);
  const awning = (l, r, d, a, b) => {                                                                       // an awning from above: it goes from the wall out over the footpath
    F.r(l + 2, y - d + 4, r - l, d, "grey1"); F.r(l, y - d, r - l, d, "char");
    for (let x = l + 1, k = 0; x < r - 1; x += 10, k++) { F.r(x, y - d + 1, Math.min(10, r - 1 - x), d - 1, k % 2 ? b : a); F.r(x, y - d + 1, Math.min(10, r - 1 - x), 2, k % 2 ? "grey0" : "char2"); }
  };
  const E = mx(58); await drawSquare(F, tick);
  F.r(x0 - 2, kerb, E - x0, y - kerb, "cream"); for (let x = x0; x < E; x += 32) F.r(x, kerb, 1, y - kerb, "silver"); F.r(x0, kerb + 14, E - x0, 1, "silver");                          // the footpath goes up to the doors
  F.r(x0, y, E - x0, H - y, "char"); F.r(x0 + 1, y + 1, xs - x0 - 2, H - y, "silver"); for (let yy = y + 12; yy < H; yy += 9) F.r(x0 + 1, yy, xs - x0 - 2, 1, "grey0");
  F.r(x0 + 1, y + 1, xs - x0 - 2, 7, "cream"); F.r(x0 + 1, y + 8, xs - x0 - 2, 1, "grey1"); F.r(x0 + 1, y + 1, 5, H - y, "cream");                                                    // the low wall round the roof
  F.r(mid - 130, y - 3, 260, 78, "char"); F.r(mid - 129, y - 2, 258, 76, "skin0"); F.r(mid - 129, y - 2, 258, 5, "cream"); F.r(mid - 129, y + 58, 258, 16, "skin1"); F.r(mid - 129, y + 58, 258, 2, "cream");       // the higher roof over the entrance hall
  sign(F, "CIVIC THEATRE", mid, y + 18, 4, "white", "green2");
  F.r(mid - 210, y + 116, 420, 230, "char"); F.r(mid - 209, y + 117, 418, 186, "grey1"); for (let x = mid - 196; x < mid + 208; x += 13) F.r(x, y + 117, 1, 186, "grey2"); F.r(mid - 209, y + 117, 418, 5, "silver"); F.r(mid - 209, y + 207, 418, 3, "silver");
  F.r(mid - 209, y + 303, 418, 42, "skin1"); F.r(mid - 209, y + 303, 418, 3, "cream"); for (let x = mid - 190; x < mid + 180; x += 46) { F.r(x, y + 316, 26, 14, "char"); for (let k = 2; k < 13; k += 3) F.r(x + 1, y + 316 + k, 24, 1, "slate"); }       // the high stage tower and its plain south wall, with vents
  for (const [dx, dy] of [[36, 40], [84, 40], [56, 110], [44, 300], [660, 44], [710, 90], [690, 320], [96, 210]]) ac(F, x0 + dx, y + dy);
  F.r(x0, y - 16, xs - x0, 17, "char"); F.r(x0 + 1, y - 15, xs - x0 - 2, 15, "silver"); F.r(x0 + 1, y - 15, xs - x0 - 2, 2, "white"); for (let x = x0 + 30; x < xs; x += 38) F.r(x, y - 15, 1, 15, "grey1");                                  // the long street awning
  F.r(mid - 96, y - 28, 192, 29, "char"); F.r(mid - 95, y - 27, 190, 27, "green2"); F.r(mid - 95, y - 27, 190, 3, "green"); for (let x = mid - 90; x < mid + 90; x += 9) F.r(x, y - 26, 4, 2, "timber0");                                   // the main entrance, with its lamps
  F.r(mid - 70, y - 38, 140, 9, "red2"); F.r(mid - 70, y - 38, 140, 1, "red0"); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { F.r(mid + s * (78 + k * 9), y - 38, 3, 10, "timber2"); F.r(mid + s * (78 + k * 9), y - 38, 3, 2, "timber0"); }      // a red mat and barrier posts
  const shops = [["LUNCH DELIGHTS", 35, 38.9, "silver", "red", "white"], ["CIVIC GROCER", 38.9, 43.6, "grey0", "green", "white"], ["FLORIST", 43.6, 48.4, "silver", "pink", "white"], ["NEWCASTLE PERMANENT", 48.4, 53, "grey0", "blue", "white"], ["THEATRE TICKETS", 53, 58, "silver", "green2", "cream"]];
  shops.forEach(([name, a, b, roof, c1, c2], i) => {
    const l = mx(a) + 1, r = Math.min(W, mx(b)), w = r - l, c = l + (w >> 1);
    F.r(l, y + 1, w - 1, H - y, roof); F.r(l, y + 1, w - 1, 7, "cream"); F.r(l, y + 8, w - 1, 1, "grey1"); F.r(l, y + 1, 4, H - y, "cream"); F.r(r - 5, y + 1, 4, H - y, "cream"); for (let yy = y + 44; yy < H; yy += 13) F.r(l + 4, yy, w - 9, 1, roof === "silver" ? "grey0" : "grey1");
    F.r(l + 7, y + 13, w - 15, 15, "ink"); sign(F, name, c, y + 18, 1, "white");
    awning(l + 3, r - 4, 20, c1, c2); F.r(c - 12, y - 28, 24, 7, "grey2"); F.r(c - 11, y - 27, 22, 5, "char2");                                                                          // the awning and the door mat
    ac(F, l + 22 + (i * 37) % 60, y + 60 + (i * 53) % 90); ac(F, l + 30 + (i * 61) % 50, y + 230 + (i * 29) % 80);
    F.r(l + 26 + (i * 23) % 40, y + 170, 44, 30, "char"); F.r(l + 28 + (i * 23) % 40, y + 172, 40, 26, "sky2"); F.r(l + 47 + (i * 23) % 40, y + 172, 2, 26, "white"); F.r(l + 28 + (i * 23) % 40, y + 184, 40, 2, "white");                       // a skylight
    const by = y - 34;                                                                                       // things on the footpath show what each shop is
    if (i === 0) for (const d of [-40, 32]) { F.r(c + d, by + 2, 12, 7, "timber"); F.r(c + d, by + 2, 12, 1, "timber0"); F.r(c + d - 5, by + 3, 4, 5, "char"); F.r(c + d + 13, by + 3, 4, 5, "char"); }
    if (i === 1) for (const d of [-60, -44, -28, 18, 34, 50]) { F.r(c + d, by + 3, 13, 9, "timber2"); for (let k = 0; k < 3; k++) F.r(c + d + 1 + k * 4, by + 1, 3, 5, ["red", "orange", "green0"][(k + d + 99) % 3]); }
    if (i === 2) for (const d of [-60, -46, -32, 20, 34, 48]) { F.r(c + d + 1, by + 6, 8, 6, "orange2"); F.r(c + d, by, 10, 7, "green"); F.r(c + d + 1, by + 1, 3, 3, "white"); F.r(c + d + 6, by + 1, 3, 3, "red0"); F.r(c + d + 3, by + 4, 3, 2, "pink"); }
  });
  await tick();

  // ---- NUspace, University of Newcastle: the roof in its real outline; its street side faces north, and the glass wall that faces south-east is the one the map can see
  const nR = my(31.6), xe = mx(0.7), yc = my(38.6), topAt = (x) => x <= mx(-6) ? nR : Math.round(nR + (x - mx(-6)) * (yc - nR) / (xe - mx(-6))), botAt = (x) => Math.min(H, Math.round(yc + (xe - x) * (my(54.5) - yc) / (xe - mx(-13.8))));
  F.r(0, kerb, mx(-6), nR - kerb, "cream"); for (let x = 0; x < mx(-6); x += 32) F.r(x, kerb, 1, nR - kerb, "silver");
  for (let x = 0; x < xe; x++) {
    const a = topAt(x), b = botAt(x); F.r(x, a, 1, b - a, "grey0"); F.r(x, a, 1, 2, "char"); F.r(x, a + 2, 1, 6, "white"); F.r(x, b - 6, 1, 6, "white");
    for (let j = 0; j < 104 && b + j < H; j++) { const fl = Math.floor(j / 24), r = j % 24, u = hash2(Math.floor(x / 14), fl + 40); let c = u < 0.4 ? "sky2" : u < 0.62 ? "blue0" : u < 0.85 ? "blue" : "blue2"; if (j < 2 || x > xe - 2) c = "char"; else if (r < 3) c = "white"; else if (x % 14 === 0) c = "char2"; if (x % 84 > 74 && j > 1) c = "orange"; F.p(x, b + j, c); }
    if (b + 104 < H) F.r(x, b + 104, 1, 2, "char");
  }
  for (let py = nR + 78; py < H - 26; py += 30) for (let px = mx(-18) + 6; px < mx(-1); px += 42) if (topAt(px + 38) + 14 < py && botAt(px + 38) - 12 > py + 24) { F.r(px, py, 36, 22, "char"); F.r(px + 1, py + 1, 34, 20, "blue2"); F.r(px + 12, py + 1, 1, 20, "blue"); F.r(px + 24, py + 1, 1, 20, "blue"); F.r(px + 1, py + 11, 34, 1, "blue"); }   // solar panels
  { const a = mx(-30.4), b = nR + 34; F.r(a, b, 330, 190, "char"); F.r(a + 1, b + 1, 328, 188, "silver"); for (let k = 0; k < 7; k++) for (let j = 0; j < 4; j++) { F.r(a + 8 + k * 45, b + 8 + j * 45, 42, 42, "char"); F.r(a + 9 + k * 45, b + 9 + j * 45, 40, 40, hash2(k, j + 501) < 0.5 ? "sky2" : "blue0"); F.r(a + 12 + k * 45, b + 12 + j * 45, 2, 14, "white"); }      // the glass roof of the inner hall
    for (const [dx, dy] of [[20, 240], [80, 240], [140, 270], [230, 236], [290, 280], [60, 330], [200, 340]]) ac(F, a + dx, b + dy); }
  sign(F, "NUSPACE", mx(-9), nR + 24, 4, "white", "char"); sign(F, "UNIVERSITY OF NEWCASTLE", mx(-9), nR + 59, 1, "ink");
  { const a = mx(-10.8); F.r(a, nR - 22, 112, 23, "char"); F.r(a + 1, nR - 21, 110, 21, "sky2"); F.r(a + 1, nR - 21, 110, 2, "white"); for (let x = a + 14; x < a + 110; x += 14) F.r(x, nR - 21, 1, 21, "white"); F.r(a + 26, nR - 30, 60, 7, "char2"); }           // the glass roof over the street entrance
  await tick();

  // ---- Civic House and its neighbour, west of the office
  const hy = my(14.4), hx0 = mx(-5.7) + 1, hx1 = mx(0.3) - 18;
  const block = (a, b, wall, trim, h) => { F.r(a, hy - h, b - a, h, "char"); F.r(a + 1, hy - h + 1, b - a - 2, h - 2, wall); F.r(a + 1, hy - h + 1, b - a - 2, 4, trim); };
  block(hx0, hx1, "cream", "white", 96);
  for (const dy of [84, 60]) { F.r(hx0 + 8, hy - dy, hx1 - hx0 - 16, 16, "char"); for (let x = hx0 + 10; x < hx1 - 26; x += 24) { F.r(x, hy - dy + 1, 21, 14, "navy"); F.r(x + 3, hy - dy + 3, 1, 6, "sky"); } }
  F.r(hx0 + 6, hy - 38, hx1 - hx0 - 12, 10, "slate"); sign(F, "CIVIC HOUSE", (hx0 + hx1) >> 1, hy - 36, 1, "white");
  win(F, hx0 + 14, hy - 24, 44, 20, "blue2"); win(F, hx1 - 60, hy - 24, 44, 20, "blue2"); F.r(((hx0 + hx1) >> 1) - 13, hy - 26, 26, 26, "char"); F.r(((hx0 + hx1) >> 1) - 11, hy - 24, 10, 24, "sky2"); F.r(((hx0 + hx1) >> 1) + 1, hy - 24, 10, 24, "sky2");
  const wx = mx(-20);
  block(wx, hx0 - 1, "red2", "cream", 84);
  for (let yy = hy - 76; yy < hy - 2; yy += 6) for (let x = wx + ((yy / 6 | 0) % 2 ? 2 : 8); x < hx0 - 6; x += 12) F.r(x, yy, 5, 1, "brown");                                    // bricks
  for (let x = wx + 16; x < hx0 - 30; x += 38) win(F, x, hy - 70, 22, 22); F.r(wx + 4, hy - 38, hx0 - wx - 9, 9, "char2"); F.r(wx + 4, hy - 30, hx0 - wx - 9, 2, "grey1"); for (let x = wx + 14; x < hx0 - 50; x += 58) win(F, x, hy - 24, 46, 21, "blue2");
  { const t = my(-1.1); F.r(0, t, wx, hy - t, "char"); F.r(0, t + 1, wx - 1, hy - t - 150, "grey0"); F.r(0, t + 1, wx - 1, 5, "white"); F.r(0, hy - 150, wx - 1, 149, "silver"); F.r(0, hy - 150, wx - 1, 5, "white");                   // the 6-floor block at the west edge
    for (let k = 0; k < 4; k++) for (let x = 12; x < wx - 28; x += 34) win(F, x, hy - 138 + k * 24, 24, 15); F.r(0, hy - 40, wx - 1, 9, "slate"); for (let x = 14; x < wx - 60; x += 66) win(F, x, hy - 26, 50, 22, "blue2"); }
  for (const [x, yy] of [[-17.6, 1.6], [-14, 1.6], [-16.4, 6], [-3.8, 2], [-4.2, 7], [-28, 2], [-24, 4.6], [-29.4, 6.6]]) ac(F, mx(x), my(yy)); { const a = mx(-11), b = my(3.6); F.r(a, b, 44, 60, "char"); F.r(a + 2, b + 2, 40, 56, "sky2"); for (let i = 0; i < 4; i++) F.r(a + 2, b + 2 + i * 14, 40, 1, "white"); }
  await tick();

  // ---- the old Civic railway station: 1930s brick, a red tile roof (OSM: a 1-floor brick station; the visitor centre is inside now)
  for (const [a, b, yb] of [[30.1, 36.5, -0.9], [36.5, 52.6, -1.4], [52.6, 60, -3.3]]) {
    const l = mx(a), r = Math.min(W, mx(b)), base = my(yb) + 2, h = 66, rt = my(-8.4);
    F.r(l, rt, r - l, base - h - rt, "orange2"); for (let yy = rt + 5; yy < base - h; yy += 7) { F.r(l, yy, r - l, 1, "brown"); for (let x = l + ((yy / 7 | 0) % 2 ? 0 : 5); x < r; x += 10) F.r(x, yy - 5, 1, 5, "red2"); }
    F.r(l, rt + ((base - h - rt) >> 1), r - l, 4, "cream"); F.r(l, rt + ((base - h - rt) >> 1) + 4, r - l, 1, "brown");
    F.r(l, base - h, r - l, h, "char"); F.r(l + 1, base - h + 1, r - l - 2, h - 2, "red2"); F.r(l + 1, base - h + 1, r - l - 2, 6, "cream"); F.r(l + 1, base - 9, r - l - 2, 8, "grey0");
    for (let yy = base - h + 12; yy < base - 10; yy += 6) for (let x = l + ((yy / 6 | 0) % 2 ? 3 : 9); x < r - 6; x += 12) F.r(x, yy, 5, 1, "brown");
    for (let x = l + 16, i = 0; x < r - 24; x += 38, i++) { if (i % 5 === 2) { F.r(x - 2, base - 42, 26, 42, "cream"); F.r(x, base - 40, 22, 40, "green2"); F.r(x + 10, base - 40, 2, 40, "char"); F.r(x + 2, base - 37, 7, 12, "sky2"); F.r(x + 13, base - 37, 7, 12, "sky2"); } else arch(F, x, base - 48, 18, 36, "cream", "navy"); }
  }
  sign(F, "CIVIC", mx(44.5), my(-1.4) - 62, 3, "cream", "brown"); sign(F, "VISITOR INFORMATION", mx(33.4), my(-0.9) - 57, 1, "white", "blue");
  F.endPix(); for (const fn of F.later || []) fn(F.g); F.later = null; F.beginPix();
}
