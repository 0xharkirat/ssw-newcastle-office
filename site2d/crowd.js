// The people of Hunter Street: walkers on both footpaths, people who cross at the lights, and tram passengers.
// Every place is a function of the time only. The numbers are an estimate for a normal day, not a count of real people.
import { WORLD, M, mx, my } from "./data.js";
import { hash2 } from "./gfx.js";
import { makeWalkSheet } from "./chars.js";
import { GEO, trackY } from "./surround.js";
import { getNextArrivals } from "./tramtimes.js";
import { CROSS_X, CYCLE, RED_AT } from "./traffic.js";
import { yields, MOUTH } from "./lane.js";

const SK = [["skin0", "skin1"], ["skin1", "skin2"], ["skin2", "brown"]];
const LOOKS = [
  ["short", "brown", "timber2", 0, "blue", "blue0", "char", "bag:orange2"], ["long", "ink", "char2", 1, "pink", "white", "blue2", ""], ["curly", "ink", "brown", 2, "timber", "timber0", "slate", "bag:green2"],
  ["short", "ink", "char2", 0, "orange2", "orange", "navy", "cap:blue2"], ["bun", "timber2", "timber", 0, "green", "green0", "char", "bag:red2"], ["spiky", "ink", "char2", 1, "white", "silver", "blue2", ""],
  ["long", "timber", "timber0", 0, "purple", "pink", "char2", "glasses"], ["short", "grey1", "silver", 0, "navy", "blue", "grey2", "glasses"], ["curly", "brown", "timber2", 1, "red", "red0", "char", ""],
  ["straight", "ink", "char2", 2, "sky2", "sky", "navy", "bag:timber2"], ["short", "timber2", "timber", 1, "grey2", "grey0", "ink", "beard"], ["bald", "brown", "brown", 2, "green2", "green", "slate", "beard"],
  ["long", "red2", "orange2", 0, "cream", "white", "green2", "bag:blue"], ["bun", "silver", "white", 0, "blue2", "blue", "grey1", ""], ["short", "ink", "char2", 2, "orange", "orange0", "blue2", "cap:white"], ["straight", "brown", "timber2", 1, "slate", "grey1", "char", "bag:pink"]
].map(([hair, hairCol, hairHi, s, shirt, shirtHi, pants, acc]) => ({ hair, hairCol, hairHi, skin: SK[s], shirt, shirtHi, pants, shoes: "ink", acc: acc ? [acc] : [], stripe: null }));
const sheets = [];
export const crowdSheet = (i) => sheets[i] || (sheets[i] = makeWalkSheet(LOOKS[i]));
export async function warmCrowd(tick) { for (let i = 0; i < LOOKS.length; i++) { crowdSheet(i); await tick(); } }

const W0 = -16, W1 = WORLD.w + 16, KN = my(16.4), KS = my(28.6);              // the edges of the map; the 2 kerbs where people wait
const hourOf = (t) => (((t % 86400) + 86400) % 86400) / 3600;
const busy = (h) => h >= 7 && h < 9.5 ? 0.62 : h >= 9.5 && h < 11.5 ? 0.45 : h >= 11.5 && h < 14 ? 0.72 : h >= 14 && h < 16 ? 0.45 : h >= 16 && h < 18.5 ? 0.66 : h >= 18.5 && h < 22 ? 0.3 : h >= 5.5 && h < 7 ? 0.22 : 0.05;
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// legs: [{ t0, v, pts, f }]. A person walks each leg from its own start time and waits at the end of it, looking to f, until the next leg starts.
function person(legs, t, look) {
  if (t < legs[0].t0) return null;
  let k = 0; while (k + 1 < legs.length && t >= legs[k + 1].t0) k++;
  const L = legs[k]; let d = (t - L.t0) * L.v, all = 0;
  if (L.west) {                                                               // this leg goes west over the mouth of Civic Lane: perhaps stop for a car
    const n = plen(L.pts) - (MOUTH.b + L.west * 13 - L.pts[L.pts.length - 1][0]), at = L.t0 + n / L.v, e = yields.find(y => at >= y.from && at < y.to);
    if (e && t > at) d = t < e.to ? n : n + (t - e.to) * L.v;
    if (e && t > at && t < e.to) { const z = L.pts[L.pts.length - 1]; return { x: Math.round(MOUTH.b + L.west * 13), y: Math.round(z[1]), f: "l", step: 1, look }; }
  }
  for (let i = 1; i < L.pts.length; i++) {
    const a = L.pts[i - 1], b = L.pts[i], n = len(a, b);
    if (d <= n) { const u = n ? d / n : 0, dx = b[0] - a[0], dy = b[1] - a[1]; return { x: Math.round(a[0] + dx * u), y: Math.round(a[1] + dy * u), f: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u", step: Math.floor((all + d) / 6), look }; }
    d -= n; all += n;
  }
  if (k === legs.length - 1) return null;                                       // out of the map, or inside the tram
  const e = L.pts[L.pts.length - 1]; return { x: Math.round(e[0]), y: Math.round(e[1]), f: L.f || "d", step: 1, look };
}
const plen = (p) => { let n = 0; for (let i = 1; i < p.length; i++) n += len(p[i - 1], p[i]); return n; };

export function crowd(t, tramLeft, doorsOf, still) {
  const out = [], NL = LOOKS.length, push = (p) => { if (p && p.x > W0 && p.x < W1) out.push(p); };
  // 1. walkers on the footpaths. Everybody in 1 lane has the same speed, so nobody runs into another.
  const lanes = [[my(15.2), 1, 31], [my(15.95), -1, 33], [my(28.95), 1, 30], [my(29.55), -1, 34], [my(30.25), 1, 27], [my(30.95), -1, 29]];
  lanes.forEach(([y, dir, v], li) => {
    const SL = 2.6, span = (W1 - W0) / v;
    const here = (i) => hash2(((i % 100003) + 100003) % 100003, 900 + li) <= busy(hourOf(i * SL)) * 0.62, stopAt = (dir > 0 ? MOUTH.a - W0 : W1 - MOUTH.b), arrive = (i) => i * SL + stopAt / v;
    for (let i = Math.ceil((t - span - 12) / SL); i * SL <= t; i++) {
      const s = i * SL, n = ((i % 100003) + 100003) % 100003; if (!here(i)) continue;
      let d = (t - s) * v, wait = false;
      if (li < 2) for (const e of yields) {                                    // the 2 lanes past the office: stop in a line before the mouth of Civic Lane while a car turns
        const at = arrive(i); if (at < e.from || at - 60 / v >= e.to) continue;
        let rank = 0; for (let q = i - 1; arrive(q) >= e.from; q--) if (here(q)) rank++;
        const place = Math.max(stopAt - rank * 14, v * (e.from - s)), t1 = s + place / v; if (t1 >= e.to || t < t1) continue;
        if (t < e.to) { d = place; wait = true; } else d = place + (t - e.to) * v; break;
      }
      push({ x: Math.round(dir > 0 ? W0 + d : W1 - d), y: y + Math.round((hash2(n, 950 + li) - 0.5) * 5), f: dir > 0 ? "r" : "l", step: still || wait ? 1 : Math.floor(d / 6), look: Math.floor(hash2(n, 970 + li) * NL) });
    }
  });
  // 1b. walkers on Lowry Lane (up to Museum Park and back), and in the square beside the theatre
  const P2 = (a) => a.map(([x, y]) => [mx(x), my(y)]), routes = [
    [P2([[29.72, 14.9], [29.72, -9.8], [27.5, -11], [27.5, -18.7], [14.6, -38]]), 30, 7, 0.8], [P2([[61, -36.4], [28.5, -18.9], [28.5, -11], [29.92, -9.8], [29.92, 14.9]]), 32, 8, 0.8],
    [P2([[65.2, 30.6], [65.6, 45.6]]), 26, 6, 0.9], [P2([[74.8, 45.6], [70.4, 36.2], [74.6, 30.6]]), 28, 6, 0.9], [P2([[61.4, 45.6], [61.2, 30.6]]), 27, 9, 0.8], [P2([[61.6, 14.8], [61.6, -37.6]]), 31, 11, 0.7], [P2([[62.4, -37.6], [62.4, 14.8]]), 29, 11, 0.7]];
  routes.forEach(([pts, v, SL, full], ri) => { const L = plen(pts); for (let i = Math.ceil((t - L / v) / SL); i * SL <= t; i++) { const n = ((i % 100003) + 100003) % 100003; if (hash2(n, 1200 + ri) < busy(hourOf(i * SL)) * full) push(person([{ t0: i * SL, v, pts }], t, Math.floor(hash2(n, 1250 + ri) * NL))); } });
  // 2. people who cross while the cars stand at the red light. They come before it, wait at the kerb, and cross from 4.2 s after red.
  const c0 = Math.floor((t - RED_AT) / CYCLE);
  for (let c = c0 - 2; c <= c0 + 1; c++) for (const south of [true, false]) {
    const red = c * CYCLE + RED_AT, h = busy(hourOf(red)), m = ((c % 99991) + 99991) % 99991, sd = south ? 11 : 23, n = Math.round(h * 9 * (0.6 + 0.8 * hash2(m, sd)));
    for (let j = 0; j < n; j++) {
      const u = (q) => hash2(m * 13 + j, sd * 7 + q), east = u(1) < 0.5, k0 = south ? KN : KS, k1 = south ? KS : KN, away = south ? -1 : 1, v = 36 + (j % 3);
      const wait = [CROSS_X + (south ? -30 : 8) + (j % 3) * 11, k0 + away * Math.floor(j / 3) * 9], lx = CROSS_X + (south ? -18 : 6) + (j % 3) * 6;
      const from = [W1, k0 + away * (14 + (j % 2) * 8)], a = [from, [wait[0], from[1]], wait], walkIn = plen(a) / v, t0 = red - 1 - u(3) * 26 - walkIn;
      const go = red + 4.2 + Math.floor(j / 3) * 0.55, b = [wait, [lx, k0], [lx, k1], [lx, k1 - away * 12], [u(4) < 0.5 ? W1 : W0, k1 - away * (12 + (j % 3) * 7)]];
      push(person([{ t0: Math.max(t0, red - 58), v: Math.max(v, plen(a) / Math.max(1, red - 1 - Math.max(t0, red - 58))), pts: a, f: south ? "d" : "u" }, { t0: go, v: 37, pts: b, west: !south && u(4) >= 0.5 ? 1 + j % 3 : 0 }], t, Math.floor(u(5) * NL)));
    }
  }
  // 3. tram passengers. They use the same crossing: before the tram they come over with the red light before it, after it they wait for the next red light.
  for (const sv of getNextArrivals(t, 110, 150)) {
    const east = sv.dir === "east", A = sv.arriveAt, rail = my(trackY(east ? GEO.north : GEO.south, GEO.stopX)), doorY = east ? rail + 14 : rail + 6, y0 = my(GEO.island.y0), ih = my(GEO.island.y1) - y0;
    const doors = doorsOf(sv.dir), m = Math.round(A / 60) % 99991, h = busy(hourOf(A)), waitY = Math.round(y0 + ih * (east ? 0.36 : 0.66)), xi = CROSS_X, nOn = Math.max(1, Math.round(h * 11)), nOff = Math.max(1, Math.round(h * 11 * (0.5 + hash2(m, 5)))), mid = Math.round(y0 + ih * 0.5);
    const red = Math.floor((A - 30 - RED_AT) / CYCLE) * CYCLE + RED_AT, red2 = Math.ceil((A + 12 - RED_AT) / CYCLE) * CYCLE + RED_AT;
    for (let j = 0; j < nOn; j++) {
      const u = (q) => hash2(m * 17 + j, 300 + q), dx = tramLeft + doors[j % doors.length], row = Math.floor(j / doors.length), wx = dx + (row % 2 ? -1 : 1) * (18 + (row >> 1) * 16), north = u(1) < 0.6, k = north ? KN : KS, s = north ? -1 : 1, px = xi - 14 + (j % 5) * 7;
      const kerb = [px, k + s * (4 + Math.floor(j / 5) * 9)], e = W1, a = [[e, kerb[1] + s * 8], [px, kerb[1] + s * 8], kerb], go = red + 4.3 + (j % 4) * 0.6 + Math.floor(j / 5) * 0.4;
      push(person([{ t0: red - 1 - plen(a) / 36 - u(2) * 8, v: 36, pts: a, f: north ? "d" : "u" }, { t0: go, v: 38, pts: [kerb, [px, mid + (j % 3) * 7 - 7], [wx, mid + (j % 3) * 7 - 7], [wx, waitY]], f: east ? "u" : "d" }, { t0: A + 7 + j * 0.8, v: 38, pts: [[wx, waitY], [dx, waitY], [dx, doorY]] }], t, Math.floor(u(3) * NL)));
    }
    for (let j = 0; j < nOff; j++) {
      const u = (q) => hash2(m * 19 + j, 400 + q), dx = tramLeft + doors[(j + 1) % doors.length], lane = mid + (j % 4) * 6 - 9, hold = [xi - 16 - Math.floor(j / 4) * 11 - (j % 4) * 3, lane], north = u(1) < 0.6, k = north ? KN : KS, s = north ? -1 : 1, px = xi - 16 + (j % 5) * 7;
      push(person([{ t0: A + 1.4 + j * 0.8, v: 36, pts: [[dx, doorY], [dx, lane], hold], f: north ? "u" : "d" }, { t0: Math.max(red2 + 4.2 + j * 0.35, A + 1.6 + j * 0.8 + plen([[dx, doorY], [dx, lane], hold]) / 36), v: 37, pts: [hold, [px, lane], [px, k], [px, k + s * 10], [u(2) < 0.55 ? W1 : W0, k + s * (12 + (j % 3) * 7)]], west: north && u(2) >= 0.55 ? 1 + j % 3 : 0 }], t, Math.floor(u(3) * NL)));
    }
  }
  return out;
}
