// The vehicle sprites: cars, utes, vans, buses, police, ambulance and fire engine. Drawn once, on first use.
import { Pen } from "./gfx.js";

// ---- sprites, nose on the right; the west-bound copy is mirrored
export const PAINT = [["white", "silver", "grey1"], ["silver", "grey0", "grey2"], ["slate", "char2", "char"], ["blue", "blue2", "navy"], ["red", "red2", "red2"], ["cream", "grey0", "grey1"], ["green2", "green2", "char"], ["grey1", "grey2", "slate"], ["white", "silver", "grey1"]];
//            w, h, cabin: left, right, slope left, slope right, height
export const KIND = {
  hatch: { w: 98, h: 32, c: [6, 74, 5, 15, 13] }, sedan: { w: 118, h: 31, c: [20, 88, 13, 15, 12] }, suv: { w: 116, h: 37, c: [3, 86, 4, 12, 16] },
  ute: { w: 126, h: 36, c: [44, 96, 4, 12, 15] }, van: { w: 126, h: 46, c: [1, 112, 1, 14, 23] }, bus: { w: 300, h: 58, c: [0, 0, 0, 0, 0] },
  police: { w: 118, h: 36, c: [20, 88, 13, 15, 12], up: 5 }, ambulance: { w: 150, h: 56, c: [2, 136, 1, 16, 30], up: 5 }, fire: { w: 226, h: 62, c: [0, 0, 0, 0, 0], up: 6 }
};
function wheel(P, x, y) { for (let j = -6; j <= 6; j++) { const w = Math.round(Math.sqrt(42 - j * j)); P.r(x - w, y + j, 2 * w + 1, 1, "ink"); } P.r(x - 2, y - 3, 5, 7, "grey1"); P.r(x - 3, y - 2, 7, 5, "grey1"); P.r(x - 1, y - 1, 3, 3, "silver"); }
function make(kind, paint) {
  const { w, h, c } = KIND[kind], [hi, mid, lo] = PAINT[paint], P = new Pen(w, h), b = h - 5;                  // b = the bottom of the body
  if (kind === "police") {                                                                                   // a white sedan with the blue check band
    P.g.drawImage(make("sedan", 0).east, 0, 5); for (let x = 4; x < w - 10; x += 8) { P.r(x, 20, 4, 3, "blue"); P.r(x + 4, 23, 4, 3, "blue"); P.r(x + 4, 20, 4, 3, "white"); P.r(x, 23, 4, 3, "white"); } P.r(46, 2, 20, 4, "ink");
    wheel(P, Math.round(w * 0.2), h - 7); wheel(P, Math.round(w * 0.79), h - 7);
  } else if (kind === "ambulance") {                                                                           // a high white van, a red band, a blue star and a chequered edge
    for (let r = 5; r < b; r++) { const x1 = r < 20 ? w - 30 + Math.round((r - 5) * 0.9) : r < 30 ? w - 16 + Math.round((r - 20) * 1.2) : w - 2; P.r(0, r, x1 + 1, 1, "char"); if (r > 5 && r < b - 1) P.r(1, r, x1 - 1, 1, r < 8 ? "white" : "silver"); }
    P.r(1, 8, 108, 22, "white"); P.r(1, 31, w - 5, 6, "red"); for (let x = 2; x < w - 8; x += 8) { P.r(x, 38, 4, 4, "red"); P.r(x + 4, 38, 4, 4, "timber0"); } P.r(112, 11, 22, 15, "navy"); P.r(128, 13, 2, 6, "sky"); P.r(109, 8, 1, 38, "grey1");
    P.r(25, 12, 3, 15, "blue"); for (let i = -6; i <= 6; i++) { P.r(26 + i - 1, 19 + Math.round(i / 2), 3, 2, "blue"); P.r(26 + i - 1, 19 - Math.round(i / 2), 3, 2, "blue"); } P.r(48, 14, 26, 10, "navy"); P.r(51, 16, 2, 4, "sky"); P.r(w - 7, 32, 5, 5, "timber0"); P.r(1, 32, 3, 5, "red2"); P.r(100, 2, 18, 4, "ink"); P.r(6, 2, 12, 4, "ink");
    wheel(P, 30, h - 7); wheel(P, w - 30, h - 7);
  } else if (kind === "fire") {                                                                                // a red fire engine: lockers, a ladder on the roof, a yellow stripe
    P.r(0, 12, 158, b - 12, "char"); P.r(1, 13, 156, b - 14, "red"); P.r(1, 13, 156, 3, "red0"); P.r(158, 8, w - 160, b - 8, "char"); P.r(159, 9, w - 162, b - 10, "red"); P.r(159, 9, w - 162, 3, "red0");
    P.r(1, 41, w - 5, 5, "timber0"); for (let x = 2; x < w - 8; x += 10) P.r(x, 41, 5, 5, "white"); P.r(1, b - 4, w - 4, 3, "red2");
    for (const x of [8, 45, 118]) { P.r(x, 20, 32, 19, "char"); P.r(x + 1, 21, 30, 17, "grey0"); for (let y = 23; y < 37; y += 3) P.r(x + 1, y, 30, 1, "grey1"); } P.r(82, 20, 32, 19, "char"); P.r(84, 22, 28, 15, "slate"); for (let i = 0; i < 4; i++) P.r(87 + i * 6, 25, 3, 3, i % 2 ? "timber0" : "silver");
    P.r(6, 6, 146, 2, "silver"); P.r(6, 10, 146, 2, "silver"); for (let x = 8; x < 150; x += 8) P.r(x, 7, 2, 4, "grey1");
    for (const x of [164, 188]) { P.r(x, 14, 20, 18, "ink"); P.r(x + 1, 15, 18, 16, "navy"); P.r(x + 4, 17, 2, 6, "sky"); } P.r(w - 10, 13, 8, 20, "navy"); P.r(w - 7, 43, 4, 5, "white"); P.r(1, 34, 3, 5, "red2"); P.r(186, 34, 1, b - 38, "red2"); P.r(172, 4, 30, 5, "ink");
    wheel(P, 40, h - 7); wheel(P, 66, h - 7); wheel(P, w - 36, h - 7);
  } else if (kind === "bus") {
    P.r(0, 0, w, b, "char"); P.r(1, 1, w - 2, b - 2, "white"); P.r(1, 1, w - 2, 4, "silver"); P.r(1, b - 13, w - 2, 9, "blue"); P.r(1, b - 4, w - 2, 3, "slate");
    for (let x = 8; x < w - 40; x += 33) if (x !== 140 && x !== 107) { P.r(x, 9, 30, 20, "ink"); P.r(x + 1, 10, 28, 18, "navy"); P.r(x + 1, 10, 28, 1, "blue2"); P.r(x + 5, 13, 2, 6, "sky"); }
    for (const x of [112, w - 34]) { P.r(x, 9, 20, b - 12, "ink"); P.r(x + 1, 10, 8, b - 14, "sky2"); P.r(x + 11, 10, 8, b - 14, "sky2"); }
    P.r(w - 11, 8, 10, 24, "navy"); P.r(w - 4, b - 10, 3, 4, "timber0"); P.r(1, b - 12, 3, 5, "red");
    wheel(P, 56, h - 7); wheel(P, w - 58, h - 7);
  } else {
    const top = c[4], bed = kind === "ute";
    for (let r = 0; r <= top; r++) {                                                                          // the cabin: a sloped shape with glass
      const k = 1 - r / top, x0 = Math.round(c[0] + c[2] * k), x1 = Math.round(c[1] - c[3] * k); P.r(x0, r, x1 - x0, 1, r === 0 ? "char" : hi); P.r(x0, r, 1, 1, "char"); P.r(x1 - 1, r, 1, 1, "char");
      if (r > 2 && r < top - 1) { if (kind === "van") P.r(x1 - 30, r, 27, 1, "navy"); else P.r(x0 + 4, r, x1 - x0 - 8, 1, "navy"); if (r === 3) P.r(x1 - 24, r, 16, 1, "blue2"); }
    }
    if (kind !== "van") { const m = (c[0] + c[1]) >> 1; P.r(m - 1, 2, 3, top - 2, hi); if (kind === "suv") P.r(c[0] + 22, 2, 3, top - 2, hi); P.r(m + 7, 4, 2, 5, "sky"); }
    P.r(0, top, w, b - top, "char"); P.r(1, top + 1, w - 2, b - top - 2, mid); P.r(1, top + 1, w - 2, 2, hi); P.r(1, b - 5, w - 2, 4, lo);
    P.g.clearRect(0, top, 2, 2); P.g.clearRect(w - 5, top, 5, 1); P.g.clearRect(w - 3, top + 1, 3, 1);
    if (bed) { P.r(3, top + 2, 38, 3, "char2"); P.r(42, top + 1, 1, b - top - 3, lo); }
    for (const x of [Math.round(w * 0.38), Math.round(w * 0.62)]) { P.r(x, top + 3, 1, b - top - 8, lo); P.r(x + 3, top + 5, 5, 1, lo); }     // doors and handles
    P.r(w - 6, top + 4, 5, 4, "timber0"); P.r(w - 3, top + 5, 2, 2, "white"); P.r(1, top + 4, 3, 5, "red");
    wheel(P, Math.round(w * 0.2), h - 7); wheel(P, Math.round(w * 0.79), h - 7);
  }
  const Q = new Pen(w, h); Q.g.translate(w, 0); Q.g.scale(-1, 1); Q.g.drawImage(P.cv, 0, 0);
  return { east: P.cv, west: Q.cv };
}
const cache = new Map();
export const sprite = (kind, paint) => { const k = kind + paint; if (!cache.has(k)) cache.set(k, make(kind, paint)); return cache.get(k); };
export const parkedCar = (kind, paint) => sprite(kind, paint).east;

// A parked car seen from behind (44 x 40), for the parking bays: it stands straight in a bay on any slope.
export function parkedRear(paint, tall) {
  const [hi, mid, lo] = PAINT[paint], P = new Pen(44, 40), top = tall ? 0 : 5;
  for (let r = top; r < 18; r++) { const k = Math.max(0, 5 - Math.floor((r - top) / 3)); P.r(4 + k, r, 36 - 2 * k, 1, "char"); if (r > top) P.r(5 + k, r, 34 - 2 * k, 1, hi); }
  P.r(9, top + 4, 26, 11 - (tall ? 0 : 3), "ink"); P.r(10, top + 5, 24, 9 - (tall ? 0 : 3), "navy"); P.r(13, top + 6, 2, 4, "sky"); P.r(16, top + 6, 1, 3, "sky");
  P.r(3, 32, 9, 7, "ink"); P.r(32, 32, 9, 7, "ink"); P.r(1, 17, 42, 17, "char"); P.r(2, 18, 40, 15, mid); P.r(2, 18, 40, 2, hi); P.r(2, 28, 40, 5, lo);
  P.r(3, 21, 7, 5, "red"); P.r(34, 21, 7, 5, "red"); P.r(3, 21, 7, 1, "red0"); P.r(34, 21, 7, 1, "red0"); P.r(16, 23, 12, 4, "timber0"); P.r(18, 24, 8, 1, "char");
  return P.cv;
}
const rearCache = new Map();
export const rear = (paint, tall) => { const k = paint * 2 + (tall ? 1 : 0); if (!rearCache.has(k)) rearCache.set(k, parkedRear(paint, tall)); return rearCache.get(k); };
// The same side view on a slope: every column moves down by q px for each px to the right, so the car stands parallel to a slanted road. Noses west.
const slantCache = new Map();
export function slant(kind, paint, q) {
  const k = kind + paint + "/" + q; if (slantCache.has(k)) return slantCache.get(k);
  const src = sprite(kind, paint).west, w = src.width, h = src.height, up = Math.ceil(w * q), P = new Pen(w, h + up + 3);
  for (let x = 0; x < w; x++) { const y = Math.round(x * q); if (x > 3 && x < w - 3) P.r(x, y + h - 3, 1, 5, "char2"); P.g.drawImage(src, x, 0, 1, h, x, y, 1, h); }
  slantCache.set(k, P.cv); return P.cv;
}
