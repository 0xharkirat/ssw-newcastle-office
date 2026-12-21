// The area behind the office, and the open square beside the Civic Theatre. Sources: OpenStreetMap (ODbL) and Hark's review of the satellite view (2026-12-21).
// Civic Lane is one-way: in from Hunter Street beside the office, round the corner, then west behind it. North of it: open land, Wright Lane with its rows of
// parked cars and the car park; to the east Lowry Lane (walkers only), the old platform, Museum Park. The far parts are nearer than in real life, so they fit.
import { mx, my, WORLD } from "./data.js";
import { hash2 } from "./gfx.js";
import { sprite, parkedRear, slant } from "./vehicles.js";
import { LINE, laneY, HALF, PARK } from "./lane.js";
import { tree, sign, ac, arch } from "./places.js";

import { raw } from "./places.js";
const E0 = 25.5, E1 = 28.6;                                                    // the west and east edge of the lane at Hunter Street
const R = (F, x0, y0, x1, y1, c) => F.r(mx(x0), my(y0), mx(x1) - mx(x0), my(y1) - my(y0), c);
export function palm(F, x, y) {
  F.r(x - 9, y - 1, 20, 4, "grey1"); F.r(x - 2, y - 30, 4, 31, "brown"); for (let j = -28; j < 0; j += 4) F.r(x - 2, y + j, 4, 1, "timber2");
  for (const [dx, dy] of [[-1, .55], [-1, .05], [-.8, -.6], [0, -.95], [.8, -.6], [1, .05], [1, .55], [-.45, -.85], [.45, -.85]]) for (let k = 0; k < 17; k++) { const px = x + dx * k, py = y - 32 + dy * k + k * k * 0.035; F.r(px - 1, py, 3, 2, k < 6 ? "green2" : "green"); if (k % 3 === 1) F.r(px - 1, py + 2, 3, 1, "green2"); if (k > 4 && k % 4 === 0) F.r(px, py, 2, 1, "green0"); }
}
function arrow(F, x, y, d) {                                                  // a painted road arrow; d = "w", "n" or "s"
  for (let i = 0; i < 9; i++) { if (d === "w") F.r(x + i, y - i, 1, 2 * i + 1, "white"); else if (d === "s") F.r(x - i, y - i, 2 * i + 1, 1, "white"); else F.r(x - i, y + i, 2 * i + 1, 1, "white"); }
  if (d === "w") F.r(x + 9, y - 1, 26, 3, "white"); else if (d === "s") F.r(x - 1, y - 34, 3, 26, "white"); else F.r(x - 1, y + 9, 3, 26, "white");
}
function speckle(F, x0, y0, x1, y1, n, cols, salt, w = 2) { const a = mx(x0), b = my(y0), W = mx(x1) - a, H = my(y1) - b; for (let i = 0; i < n; i++) F.r(a + hash2(i, salt) * (W - w), b + hash2(i, salt + 1) * (H - 2), w, 1, cols[i % cols.length]); }
// a row of bays with cars seen from behind; every bay is 54 px wide
function bays(F, x0, x1, y, salt, full, gap = []) {
  const a = mx(x0), n = Math.floor((mx(x1) - a) / 54), t = my(y); F.r(a, t, n * 54 + 2, 2, "white");
  for (let i = 0; i <= n; i++) { F.r(a + i * 54, t, 2, 62, "white"); if (i === n || hash2(i, salt) > full || gap.includes(i)) continue; F.r(a + i * 54 + 8, t + 49, 41, 5, "char2"); const c = parkedRear(Math.floor(hash2(i, salt + 1) * 9), hash2(i, salt + 2) < 0.45); raw(F, (g) => g.drawImage(c, a + i * 54 + 6, t + 11)); }
}
// cars that stand in 1 line along a kerb, noses west
function line(F, x0, x1, y, salt, full) {
  const K = ["hatch", "sedan", "suv", "hatch", "ute", "suv"]; let x = mx(x0) + 8, i = 0;
  while (x < mx(x1) - 120) { const k = K[Math.floor(hash2(i, salt) * 6)], c = sprite(k, Math.floor(hash2(i, salt + 1) * 9)).west; if (hash2(i, salt + 2) < full) { F.r(x + 3, my(y) - 3, c.width - 6, 5, "char2"); const X = x; raw(F, (g) => g.drawImage(c, X, my(y) - c.height)); } x += 134; i++; }
}
function path(F, x0, y0, x1, y1, w, c) { const a = [mx(x0), my(y0)], b = [mx(x1), my(y1)], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), r = w >> 1; for (let i = 0; i <= n; i++) F.r(Math.round(a[0] + (b[0] - a[0]) * i / n) - r, Math.round(a[1] + (b[1] - a[1]) * i / n) - r, w, w, c); }

// big slabs with even joints of 2 px
function slabs(F, x0, y0, x1, y1, c) { const a = mx(x0), b = my(y0), W = mx(x1) - a, H = my(y1) - b; for (let y = 0, r = 0; y < H; y += 48, r++) { F.r(a, b + y, W, 2, c); for (let x = (r % 2) * 48; x < W; x += 96) F.r(a + x, b + y, 2, Math.min(48, H - y), c); } }
export async function drawNorth(F, tick) {
  const L = -32, E = 80, T = -45;
  // ---- ground
  R(F, L, T, E, -9.2, "grey0"); slabs(F, L, T, E, -9.2, "silver");
  // ---- Wright Lane (red paving), its 2 rows of cars, and the asphalt aisle south of it
  R(F, L, -33, 5.4, -20.6, "road"); R(F, L, -31.6, 8.6, -28.4, "skin2"); R(F, 5.4, T, 8.6, -28.4, "skin2"); R(F, L, -36.4, 5, -31.6, "skin2"); speckle(F, L, -31.6, 8.5, -28.4, 1500, ["brown", "skin1", "orange2"], 201, 4); speckle(F, L, -36.4, 5, -31.6, 900, ["brown", "skin1"], 203, 4); speckle(F, 5.5, T, 8.5, -31.6, 260, ["brown", "skin1", "orange2"], 205, 4);
  R(F, L, -31.65, 5.4, -31.55, "cream"); R(F, L, -28.45, 5.4, -28.35, "cream"); R(F, 8.6, T, 8.75, -28.4, "silver"); R(F, 5, T, 5.4, -31.6, "silver");
  { const e = mx(4.6), y = my(-36.6), t = my(T); F.r(0, t, e, y - t, "char"); F.r(0, t, e - 1, y - t - 78, "grey0"); for (let x = 10; x < e; x += 14) F.r(x, t, 2, y - t - 78, "silver"); F.r(0, y - 78, e - 1, 77, "red2"); F.r(0, y - 78, e - 1, 6, "cream"); for (let k = y - 66; k < y - 4; k += 6) for (let x = (k / 6 | 0) % 2 ? 2 : 8; x < e - 6; x += 12) F.r(x, k, 5, 1, "brown");       // the long building north of Wright Lane
    for (let x = 18; x < e - 50; x += 76) { F.r(x, y - 58, 46, 40, "char"); F.r(x + 2, y - 56, 42, 36, "navy"); F.r(x + 22, y - 56, 2, 36, "char"); F.r(x + 5, y - 53, 2, 10, "sky"); } F.r(0, y - 9, e - 1, 8, "grey1"); }
  bays(F, L + .1, 4.6, -34.6, 211, 0.92, [7]); bays(F, L + .1, 4.6, -28.2, 221, 0.95, [15, 16, 21]);
  for (const x of [-27, -15, -3]) arrow(F, mx(x), my(-30.1), "w"); arrow(F, mx(7), my(-38), "s"); R(F, 5.4, -28.4, 8.6, -20.6, "road"); R(F, 5.3, -28.45, 8.6, -28.3, "cream"); arrow(F, mx(7), my(-26.6), "s"); arrow(F, mx(5.4), my(-24.7), "w"); R(F, 8.6, -28.4, 8.75, -20.6, "silver"); bays(F, 5.25, 8.7, -22.7, 226, 1); for (const x of [-24, -11, 1]) arrow(F, mx(x), my(-24.7), "w");
  for (const [a, b] of [[-6, -4.4], [3.6, 5.4]]) { R(F, a, -28.3, b, -25.9, "timber0"); R(F, a + .12, -28.2, b - .12, -26, "timber2"); tree(F, mx((a + b) / 2), my(-26.1)); }
  line(F, -12.6, 4.6, -21.0, 231, 0.94);
  await tick();
  // ---- the public car park
  R(F, L, -22.6, -13.4, -9.9, "road"); speckle(F, L, -22.6, 5, -20.7, 260, ["char2"], 241); speckle(F, L, -22, -13.6, -10, 600, ["char2"], 243);
  bays(F, L + .1, -15.2, -22.2, 251, 0.93); bays(F, L + .1, -15.2, -16.6, 261, 0.8); R(F, L, -20.05, -14.8, -19.9, "timber0"); R(F, L, -14.45, -14.8, -14.3, "timber0"); for (const y of [-18.3, -12.4]) for (const x of [-29, -20]) arrow(F, mx(x), my(y), "w");
  R(F, L, -10.1, -13.4, -9.8, "timber0"); R(F, -13.6, -20.6, -13.3, -9.8, "timber0");
  // ---- open land: dry grass, a few green parts
  R(F, -13.3, -20.6, 4.2, -9.5, "paver"); speckle(F, -13.3, -20.6, 4.2, -9.5, 15000, ["skin1", "timber2", "skin1", "paver", "skin2"], 271, 5); speckle(F, -13, -20.4, 4, -17.6, 520, ["green", "green2", "green"], 273, 4); speckle(F, -13, -11.4, 4, -9.6, 260, ["green", "green2"], 275, 3);
  R(F, -13.3, -20.7, 4.2, -20.5, "timber0"); R(F, -13.3, -9.6, 4.2, -9.4, "timber0"); for (let x = mx(-13.3); x < mx(4.2); x += 26) { F.r(x, my(-9.5) - 9, 3, 10, "brown"); F.r(x, my(-20.6) - 9, 3, 10, "brown"); } F.r(mx(-13.3), my(-9.5) - 7, mx(4.2) - mx(-13.3), 1, "cream"); F.r(mx(-13.3), my(-20.6) - 7, mx(4.2) - mx(-13.3), 1, "cream");
  // ---- the belt of big trees and the planted beds between the open land and Lowry Lane
  R(F, 9.2, -20.8, 25.6, -10.2, "silver"); for (const [a, b, c, d] of [[9.4, -44.4, 13, -21.6], [10, -20, 16, -15.8], [18.4, -20, 24.4, -15.8], [10, -14.2, 16, -10.6], [18.4, -14.2, 24.4, -10.6]]) { R(F, a, b, c, d, "brown"); speckle(F, a, b, c, d, 260, ["skin2", "orange2", "green2"], 280 + a, 3); }
  R(F, 4.3, -20.4, 9, -9.6, "green2"); speckle(F, 4.3, -20.4, 9, -9.6, 420, ["green", "brown"], 291, 3);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) tree(F, mx(5.5 + i * 2.2 + (j % 2) * .5), my(-18.2 + j * 2.1), 1.35);
  for (const [x, y] of [[11, -34], [11.4, -30.8], [10.8, -27.6], [11.4, -24.2], [12, -16.4], [14.8, -17.4], [20, -16.6], [23, -17.6], [11.6, -11.2], [14.4, -12.2], [20.2, -11.4], [23.2, -12.4]]) (y < -22 ? palm : tree)(F, mx(x), my(y), 1);
  await tick();
  // ---- Museum Park: lawns, and Lowry Lane, which splits into 2 paths (a V)
  R(F, 13.4, -36.9, 61, -18.9, "green"); speckle(F, 13.4, -36.9, 61, -18.9, 5000, ["green0", "green2", "green2", "green0", "timber"], 301, 3);
  path(F, 27.9, -18.7, 14.6, -37.4, 62, "cream"); path(F, 27.9, -18.7, 60, -36, 58, "cream"); R(F, 13.4, -39.2, 63, -36.9, "cream"); slabs(F, 13.4, -39.2, 63, -36.9, "silver"); R(F, 26.8, -20, 29, -9.2, "cream"); for (let y = my(-20); y < my(-9.2); y += 16) F.r(mx(26.8), y, mx(29) - mx(26.8), 1, "silver");
  for (const [x, y, k] of [[17, -27, 1.2], [20, -22, 1.2], [27, -30, 1.4], [31, -26.4, 1.5], [34.6, -30, 1.5], [38, -21.2, 1.4], [43, -23.4, 1.5], [47.6, -21, 1.3], [41, -33.4, 1.2], [52, -25.4, 1.4], [56.6, -22, 1.3], [24, -35, 1.2], [50, -35, 1.2]]) tree(F, mx(x), my(y), k);
  for (const x of [22, 30, 38]) { const a = mx(x), b = my(-19.4); F.r(a - 16, b - 6, 32, 3, "timber2"); F.r(a - 16, b - 2, 32, 3, "timber"); }
  { const a = mx(14.9), e = mx(60.4), y = my(-38.9), t = my(T), h = 92; F.r(a, t, e - a, y - t, "char"); F.r(a + 1, t, e - a - 2, y - t - h, "grey0"); for (let x = a + 12; x < e; x += 16) F.r(x, t, 2, y - t - h, "silver"); F.r(a + 1, t + 40, e - a - 2, 3, "white");      // Newcastle Museum (OSM way 243105437): brick workshops with a pale metal roof
    for (const d of [260, 330, 700, 770, 840]) { F.r(a + d, t + 52, 60, 34, "char"); F.r(a + d + 2, t + 54, 56, 30, "blue2"); F.r(a + d + 20, t + 54, 2, 30, "blue"); F.r(a + d + 40, t + 54, 2, 30, "blue"); }
    F.r(a + 1, y - h, e - a - 2, h - 1, "red2"); F.r(a + 1, y - h, e - a - 2, 7, "cream"); for (let k = y - h + 13; k < y - 10; k += 6) for (let x = a + ((k / 6 | 0) % 2 ? 3 : 9); x < e - 7; x += 12) F.r(x, k, 5, 1, "brown"); F.r(a + 1, y - 10, e - a - 2, 9, "grey1");
    const m = (a + e) >> 1; for (let x = a + 26; x < e - 40; x += 62) if (Math.abs(x + 15 - m) > 110) arch(F, x, y - 72, 30, 56, "cream", "navy");
    F.r(m - 92, y - h - 16, 184, h + 16, "char"); F.r(m - 90, y - h - 14, 180, h + 13, "red2"); F.r(m - 94, y - h - 18, 188, 7, "cream"); F.r(m - 50, y - 50, 100, 50, "char"); for (const d of [-48, -23, 2, 27]) { F.r(m + d, y - 48, 21, 48, "sky2"); F.r(m + d + 3, y - 45, 2, 14, "white"); } F.r(m - 58, y - 56, 116, 7, "white"); sign(F, "NEWCASTLE MUSEUM", m, y - h + 2, 2, "white", "ink"); }
  line(F, 42, 60, -36.95, 236, .7);
  // ---- the old station platform. The railway is gone: it is an open paved space now, with pale stripes where the tracks were, planters and seats
  R(F, 29, -18.9, 61, -8.4, "grey0"); slabs(F, 29, -18.9, 61, -15.2, "silver"); R(F, 24.6, -14.4, 26.8, -9.4, "skin1"); speckle(F, 24.6, -14.4, 26.8, -9.4, 260, ["orange2", "red0"], 311, 5);
  R(F, 29.6, -15.2, 61, -11.4, "carpet2"); for (let x = mx(29.8); x < mx(60.8); x += 40) F.r(x, my(-15), 16, my(-11.6) - my(-15), "silver");
  R(F, 29.6, -15.3, 61, -15.2, "white"); R(F, 29.6, -11.4, 61, -11.3, "white"); R(F, 29.6, -11.3, 61, -8.4, "silver"); slabs(F, 29.6, -11.3, 61, -8.4, "grey0");
  for (const x of [46.4, 51.2, 56]) { R(F, x, -14.6, x + 3.6, -12.2, "char"); R(F, x + .1, -14.5, x + 3.5, -12.3, "green2"); speckle(F, x + .1, -14.5, x + 3.5, -12.3, 150, ["green", "green0"], 312 + x, 4); }
  for (const x of [33, 37.6, 42.2]) { const a = mx(x), y = my(-12.9); F.r(a - 22, y, 44, 4, "timber2"); F.r(a - 22, y + 5, 44, 5, "timber"); F.r(a - 18, y + 10, 4, 5, "char"); F.r(a + 14, y + 10, 4, 5, "char"); }
  { const a = mx(30.4), b = mx(45), y = my(-18.7); F.r(a + 6, my(-15.3), b - a - 12, 7, "grey1"); for (const x of [a + 20, (a + b) >> 1, b - 26]) F.r(x, y + 60, 5, my(-15.2) - y - 60, "char"); F.r(a, y, b - a, 66, "char"); F.r(a + 1, y + 1, b - a - 2, 54, "white"); for (let x = a + 14; x < b; x += 14) F.r(x, y + 1, 1, 54, "silver"); F.r(a + 1, y + 28, b - a - 2, 1, "grey0"); F.r(a + 1, y + 55, b - a - 2, 10, "red2"); }
  { const a = mx(47), y = my(-11.4); F.r(a, y, mx(60) - a, 62, "char"); F.r(a + 1, y + 1, mx(60) - a - 2, 60, "white"); for (let x = a + 8; x < mx(60) - 30; x += 38) { F.r(x, y + 8, 32, 40, "char"); F.r(x + 1, y + 9, 30, 38, "blue2"); F.r(x + 11, y + 9, 1, 38, "blue"); F.r(x + 21, y + 9, 1, 38, "blue"); F.r(x + 1, y + 22, 30, 1, "blue"); F.r(x + 1, y + 34, 30, 1, "blue"); } }       // the long roof with solar panels
  R(F, 61, T, 63, 14.6, "cream"); R(F, 60, 13.4, E, 16.5, "cream"); await tick();
  // ---- east: the museum corner and the 2-floor building on Hunter Street (OSM ways 243105438 and 571092626)
  R(F, 63, T, E, -3, "green"); speckle(F, 63, T, E, -3, 1500, ["green0", "green2"], 321, 3); for (const [x, y] of [[65, -20], [70, -17], [66, -9], [72, -8], [77, -13], [68, -31]]) tree(F, mx(x), my(y), 1.4);
  { const a = mx(72.5), y = my(-25.2), e = WORLD.w; F.r(a, 0, e - a, y, "char"); F.r(a + 1, 0, e - a, y - 70, "grey0"); for (let k = 12; k < y - 72; k += 12) F.r(a + 1, k, e - a, 1, "silver"); F.r(a + 1, y - 70, e - a, 69, "red2"); F.r(a + 1, y - 70, e - a, 5, "cream"); for (let x = a + 14; x < e; x += 40) { F.r(x, y - 54, 24, 40, "char"); F.r(x + 1, y - 53, 22, 38, "sky2"); F.r(x + 11, y - 53, 1, 38, "white"); } }
  { const a = mx(66.2), e = mx(79.2), y = my(12.5), t = my(-3); F.r(a, t, e - a, y - t, "char"); F.r(a + 1, t + 1, e - a - 2, y - t - 100, "orange2"); for (let k = t + 8, r = 0; k < y - 100; k += 7, r++) { F.r(a + 1, k, e - a - 2, 1, "brown"); for (let x = a + 1 + (r % 2) * 5; x < e - 2; x += 10) F.r(x, k - 5, 1, 5, "red2"); } F.r(a + 1, t + ((y - 100 - t) >> 1), e - a - 2, 4, "cream");
    F.r(a + 1, y - 98, e - a - 2, 97, "cream"); F.r(a + 1, y - 98, e - a - 2, 5, "white"); for (let x = a + 18; x < e - 26; x += 38) { F.r(x - 1, y - 85, 22, 32, "char"); F.r(x, y - 84, 20, 30, "navy"); F.r(x + 3, y - 81, 1, 7, "sky"); } F.r(a - 3, y - 46, e - a + 6, 11, "char"); F.r(a - 2, y - 45, e - a + 4, 8, "slate");
    for (let x = a + 8; x < e - 60; x += 82) { F.r(x, y - 34, 46, 28, "char"); F.r(x + 1, y - 33, 44, 26, "blue2"); F.r(x + 5, y - 30, 1, 8, "sky"); F.r(x + 51, y - 34, 22, 34, "char"); F.r(x + 53, y - 32, 18, 32, "sky2"); F.r(x + 67, y - 18, 2, 5, "white"); } }
  // ---- Civic Lane, on its real line (lane.js): in from Hunter Street, round the corner, along the slanted back wall of the office, then level to the west
  const wide = (k) => Math.sqrt(1 + k * k) * 32;                                              // 1 m across the road, measured straight down the screen
  R(F, L, -9.4, .2, -1.05, "silver"); slabs(F, L, -9.4, .2, -1.05, "grey0"); R(F, .2, -9.4, 29.2, 3, "silver"); slabs(F, .2, -9.4, 29.2, 3, "grey0"); R(F, 24.2, 3, 29.2, 14.5, "silver"); slabs(F, 24.2, 3, 29.2, 14.5, "grey0"); R(F, .2, 3, 24.2, 6, "silver"); F.r(0, my(-1.05), mx(.2), 2, "char");
  for (let x = 0; x < mx(23.4); x++) { const c = laneY(x), e = Math.round(c[0] - (HALF + .45) * wide(c[1])), t = my(-9.4); if (e > t) { F.r(x, t, 1, e - t, "green"); F.r(x, e - 3, 1, 3, "green2"); } }
  for (let i = 0; i < 1500; i++) { const x = Math.floor(hash2(i, 345) * mx(23.3)), c = laneY(x), e = c[0] - (HALF + .55) * wide(c[1]), t = my(-9.35); if (e > t + 6) F.r(x, t + hash2(i, 346) * (e - t - 5), 3, 1, i % 2 ? "green0" : "green2"); }
  for (const [x, y] of [[8.4, -7.2], [13, -7.6], [17.4, -5.4], [18.6, -7.7], [22, -5], [22.2, -7.8]]) tree(F, mx(x), my(y), .95);
  for (const [rad, c] of [[HALF * 32 + 3, "white"], [HALF * 32, "road"]]) for (let i = 0; i < LINE.length; i += 2) { const [x, y] = LINE[i]; if (y > my(16.6) - rad && i < 40) continue; for (let d = -rad; d <= rad; d += 1) { const w = Math.round(Math.sqrt(rad * rad - d * d)), yy = Math.round(y + d); if (yy < my(16.6)) F.r(Math.round(x) - w, yy, 2 * w + 1, 1, c); } }
  R(F, E0, 13, E1, 16.6, "road"); F.r(mx(E0) - 3, my(13), 3, my(14.5) - my(13), "white"); F.r(mx(E1), my(13), 3, my(14.5) - my(13), "white");
  const x9 = mx(19.6);                                                                                        // the parking strip on the left (south) side ends before the corner
  for (let x = 0; x < x9; x++) { const [y, k] = laneY(x), a = Math.round(y + (HALF - .1) * wide(k)), b = Math.round(y + (HALF + PARK) * wide(k)); F.r(x, a, 1, b - a, "road"); F.r(x, b, 1, 3, "white"); if (x % 26 < 13) F.r(x, Math.round(y + HALF * wide(k)), 1, 2, "white"); }
  for (let x = x9, i = 0; x > -140; x -= 138, i++) {
    const at = (q) => { const [y, k] = laneY(Math.max(0, q)); return [y, k]; }, [y, k] = at(x); F.r(x - 1, Math.round(y + (HALF + .2) * wide(k)), 2, Math.round((PARK - .2) * wide(k)), "white");
    if (hash2(i, 341) > 0.88) continue; const kind = ["hatch", "sedan", "suv", "hatch", "ute", "suv"][Math.floor(hash2(i, 342) * 6)], q = Math.round(at(x - 70)[1] * 8) / 8, c = slant(kind, Math.floor(hash2(i, 343) * 9), q), cx = x - 69, m = at(cx);
    const X = Math.round(cx - c.width / 2), Y = Math.round(m[0] + (HALF + PARK / 2) * wide(m[1]) + 15 - (c.height - 3 - Math.ceil(c.width * q)) - c.width * q / 2); raw(F, (g) => g.drawImage(c, X, Y)); }
  for (let i = 0; i < 1200; i++) { const x = Math.floor(hash2(i, 331) * mx(20)), [y, k] = laneY(x); F.p(x, Math.round(y + (hash2(i, 332) * (2 * HALF + PARK) - HALF) * wide(k) * .94), "char2"); }
  for (const x of [16, 6, -4, -14, -25]) { const [y, k] = laneY(mx(x)); for (let i = 0; i < 35; i++) { const yy = Math.round(y + k * i); if (i < 9) F.r(mx(x) + i, yy - i, 1, 2 * i + 1, "white"); else F.r(mx(x) + i, yy - 1, 1, 3, "white"); } }
  arrow(F, mx(27.05), my(7.4), "n"); arrow(F, mx(27.05), my(12), "n");
  R(F, E0, 14.7, E1, 16.3, "cream"); for (let x = mx(E0); x < mx(E1); x += 32) F.r(x, my(14.7), 2, my(16.3) - my(14.7), "silver"); F.r(mx(E0), my(14.7) - 2, mx(E1) - mx(E0), 2, "white");      // the footpath goes on across the lane
  await tick();
}

export async function drawSquare(F, tick) {                                   // the open square east of the theatre (Civic Plaza in OSM, Wheeler Place on Google Maps)
  const a = mx(58), y = my(31), W = WORLD.w, H = WORLD.h;
  F.r(a, y, W - a, H - y, "grey1"); for (let x = a; x < W; x += 48) F.r(x, y, 3, H - y, "silver"); for (let k = y; k < H; k += 48) F.r(a, k, W - a, 3, "silver"); for (let x = a + 24; x < W; x += 48) F.r(x, y, 1, H - y, "carpet2"); for (let k = y + 24; k < H; k += 48) F.r(a, k, W - a, 1, "carpet2");
  for (let i = 0; i < 40; i++) { const x = a + 3 + 48 * Math.floor(hash2(i, 401) * ((W - a) / 48)), k = y + 3 + 48 * Math.floor(hash2(i, 402) * ((H - y) / 48)); F.r(x, k, 45, 45, i % 2 ? "grey0" : "carpet3"); }
  F.r(mx(76.2), y + 40, 92, H, "green2"); F.r(mx(76.2) + 2, y + 42, 88, H, "green"); for (let i = 0; i < 420; i++) F.r(mx(76.2) + 4 + hash2(i, 405) * 82, y + 44 + hash2(i, 406) * (H - y - 46), 3, 1, i % 2 ? "green0" : "green2");
  for (const x of [59.6, 63]) for (let k = 33.6; k < 45.5; k += 2.5) { const px = mx(x), py = my(k); F.r(px - 13, py - 6, 28, 12, "brown"); F.r(px - 12, py - 5, 26, 10, "green2"); palm(F, px, py); }
  for (const [x, k] of [[67.6, 34.6], [72.4, 37.6], [67.6, 41.4]]) { const px = mx(x), py = my(k); F.r(px + 3, py + 3, 60, 32, "grey2"); F.r(px, py, 60, 30, "char"); F.r(px + 1, py + 1, 58, 28, "blue"); F.r(px + 1, py + 1, 58, 2, "white"); F.r(px + 1, py + 27, 58, 2, "white"); F.r(px + 1, py + 14, 58, 1, "white"); F.r(px + 29, py - 4, 2, 38, "white"); }      // table tennis tables
  for (const [x, k] of [[71.6, 33.2], [66.2, 38.6], [73.6, 42.8], [78.6, 36], [78, 41]]) { const px = mx(x), py = my(k); F.r(px - 20, py, 40, 3, "timber2"); F.r(px - 20, py + 4, 40, 4, "timber"); F.r(px - 17, py + 8, 3, 4, "char"); F.r(px + 14, py + 8, 3, 4, "char"); }
  for (const k of [35, 39, 43]) tree(F, mx(77.6), my(k), 1.1);
  await tick();
}
