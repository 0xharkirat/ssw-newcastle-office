// Civic Lane: the real centre line (OSM ways 1111640469 and 243108215), in plan metres. One-way: north from Hunter Street, round the corner, then along the
// slanted back wall of the office, and level again in the west. The road, the parked cars and the moving cars all use this 1 line.
import { mx, my } from "./data.js";
const bez = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
const E = 27.05, A = [21.4, -0.3], B = [-5.4, -6.7], K = (A[1] - B[1]) / (A[0] - B[0]);                       // K = the slant: 0.239
const pts = [[E, 17.9], ...bez([E, 7], [E, A[1] + (E - A[0]) * K], [20.4, A[1] - K], 40), ...bez([-2, B[1] + 3.4 * K], B, [-9, B[1]], 14), [-40, B[1]]];
export const HALF = 1.55, PARK = 1.9;                                         // half the width of the lane; the width of the parking strip on its left (south) side
// the line as points 2 px apart: [x, y, slope], in map px, from Hunter Street to the west
export const LINE = (() => { const out = []; for (let i = 1; i < pts.length; i++) { const a = [mx(pts[i - 1][0]), my(pts[i - 1][1])], b = [mx(pts[i][0]), my(pts[i][1])], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Math.abs(b[0] - a[0]) < 0.01 ? 99 : (b[1] - a[1]) / (b[0] - a[0])]); } return out; })();
export const laneAt = (s) => LINE[Math.max(0, Math.min(LINE.length - 1, Math.round(s / 2)))];                    // s = px along the line
export const LANE_LEN = LINE.length * 2;
const col = new Map(); for (const [x, y, k] of LINE) if (Math.abs(k) < 1.2) col.set(Math.round(x), [y, k]);
export const laneY = (xpx) => { for (let d = 0; d < 6; d++) { const v = col.get(Math.round(xpx) - d) || col.get(Math.round(xpx) + d); if (v) return v; } return null; };   // [y, slope] of the line at a map column
// Times when people on the Hunter Street footpath stop and let a waiting car turn into the lane: [{ from, to }] on the Newcastle clock (traffic.js adds them, crowd.js obeys).
export const yields = [];
export const MOUTH = { a: mx(25.1) - 10, b: mx(29) + 10 };                    // where they stop: west and east of the mouth of the lane
