// Road traffic on Hunter Street. Each carriageway has 1 lane: the north one (office side) goes east, the south one goes west (Australia drives on the left).
// The cars are for the look only: they are not real traffic data.
// The traffic lights stand at the real crossing east of the Civic stop (OpenStreetMap way 1224943749, plan x 43.9).
import { WORLD, mx, my } from "./data.js";
import { hash2 } from "./gfx.js";
import { KIND, PAINT, sprite, rear, slant } from "./vehicles.js";
import { laneAt, LANE_LEN, yields } from "./lane.js";
import { GEO } from "./surround.js";
import { C } from "./palette.js";

export const CROSS_X = mx(43.9);
const V = 190, CYCLE = 60, RED_AT = 37, RED = 22, SLOT = 3, OUT = 1200;                   // px per second; seconds; a car can enter every SLOT seconds
const GAP = 16, DT = 0.1, GO = 75, SOFT = 85, HARD = 190;                    // px between waiting cars; seconds per step; px/s2: speed up, planned braking, hardest braking
const LINE = { east: CROSS_X - 44 + OUT, west: WORLD.w + OUT - (CROSS_X + 44) };   // px from the entry point to the stop line
const LANE = { east: my((GEO.roadN.y0 + GEO.roadN.y1) / 2) + 14, west: my((GEO.roadS.y0 + GEO.roadS.y1) / 2) + 16 };   // the row the wheels stand on

// ---- the timetable: how full the road is at each hour (0..1)
const busy = (h) => h >= 7 && h < 9.5 ? 0.7 : h >= 15.5 && h < 18.5 ? 0.72 : h >= 9.5 && h < 15.5 ? 0.52 : h >= 18.5 && h < 22 ? 0.3 : h >= 5.5 && h < 7 ? 0.3 : 0.1;
const pick = (u) => u < 0.27 ? "hatch" : u < 0.52 ? "sedan" : u < 0.76 ? "suv" : u < 0.88 ? "ute" : u < 0.96 ? "van" : u < 0.992 ? "bus" : u < 0.996 ? "police" : u < 0.9985 ? "ambulance" : "fire";
const phase = (t) => (((t - RED_AT) % CYCLE) + CYCLE) % CYCLE;                // 0 = the light turns red. No tram of the made-up timetable is on the crossing while it is red, so people can cross
export const isRed = (t) => phase(t) < RED;
export { CYCLE, RED_AT, RED };

// Each driver speeds up to V, keeps GAP px behind the car in front, and stops at the line when the light is red or amber.
// The road runs in fixed steps. While time moves on, it continues. After a jump it starts again 2 light cycles or more earlier, always at the same
// moment for the same time, so the same time gives the same scene.
// Sometimes a police car, ambulance or fire engine comes with its lights on (cars[].siren). Drivers in front pull over to the left kerb and wait; it passes on the
// right part of the lane. It still stops at a red light, because people may be on the crossing.
const roads = { east: { tick: null, cars: [], sirens: [] }, west: { tick: null, cars: [], sirens: [] } };
const PULL = 17, SV = 270;
// Some east-bound cars turn left into Civic Lane (one-way: north beside the office, then west behind it). They wait on Hunter Street until nobody walks over the
// lane for the next 3 seconds. After 4 to 9 s the people on the footpath stop and let the car go. If the way is still not clear after 16 s, it drives on.
const LX = mx(27.05), TURN_D = LX + 30 + OUT, LV = 95, lane = [];
let clear = () => true;
export const setCrossingCheck = (fn) => { clear = fn; };                       // fn(t) = nobody is on the footpath at the mouth of Civic Lane at time t
function stepRoad(dir, road, tick) {
  const t = tick * DT, line = LINE[dir], red = isRed(t) || isRed(t + 3), cars = road.cars;
  for (let i = 0; i < cars.length; i++) {                                     // cars[0] is the first in the line
    const c = cars[i], ahead = i ? cars[i - 1].d - cars[i - 1].w - GAP - c.d : 1e9, toLine = line - c.d;
    let room = ahead; if (red && toLine >= -1 && toLine >= c.v * c.v / (2 * HARD) - 2) room = Math.min(room, toLine);
    const near = road.sirens.some(q => q.d > c.d - 620 && q.d - q.w < c.d + 24) && toLine < LINE[dir] - 60; c.off += Math.max(-40 * DT, Math.min(40 * DT, (near ? PULL : 0) - c.off));
    if (c.turn && c.d <= TURN_D + 2) {
      const toTurn = TURN_D - c.d;
      if (toTurn < 6) { c.wait = (c.wait || 0) + DT; const tail = lane[lane.length - 1], free = !(tail && tail.s < 170);
        if (free && !c.ask && c.wait > c.patience) yields.push(c.ask = { from: t, to: t + 10 });
        if (free && tick % 4 === 0 && [0, .6, 1.2, 1.8, 2.4, 3].every(q => clear(t + q))) { if (c.ask) c.ask.to = Math.min(c.ask.to, t + 3); lane.push({ s: 0, v: 40, kind: c.kind, paint: c.paint, w: c.w, h: c.h }); cars.splice(i--, 1); continue; }
        if (c.wait > 16) c.turn = false; }
      room = Math.min(room, Math.max(0, toTurn));
    }
    const want = room <= 0.5 ? 0 : Math.min(V, Math.sqrt(2 * SOFT * room), near ? 26 : V), v0 = c.v;
    c.v = want > c.v ? Math.min(want, c.v + GO * DT) : Math.max(want, c.v - HARD * DT);
    c.d += Math.max(0, Math.min(c.v * DT, Math.max(0, room))); c.slow = c.v < v0 - 1 || c.v < 4;
  }
  if (dir === "east") { for (let i = 0; i < lane.length; i++) { const c = lane[i], ahead = i ? lane[i - 1].s - (lane[i - 1].w + c.w) / 2 - 24 - c.s : 1e9; c.v = Math.max(0, Math.min(ahead > 0 ? Math.sqrt(170 * ahead) : 0, LV, c.v + 60 * DT)); c.s += c.v * DT; } while (lane.length && lane[0].s >= LANE_LEN - 4) lane.shift(); }
  for (const q of road.sirens) {
    let room = 1e9; const toLine = line - q.d; if (red && toLine >= -1 && toLine >= q.v * q.v / (2 * HARD) - 2) room = toLine;
    for (const c of cars) if (c.off < PULL - 4 && c.d > q.d - 10) room = Math.min(room, Math.max(0, c.d - c.w - 24 - q.d));      // a driver who has not made room yet
    const want = room <= 0.5 ? 0 : Math.min(SV, Math.sqrt(2 * SOFT * room)); q.v = want > q.v ? Math.min(want, q.v + GO * 1.4 * DT) : Math.max(want, q.v - HARD * DT);
    q.d += Math.max(0, Math.min(q.v * DT, room)); q.slow = q.v < 4;
  }
  while (cars.length && cars[0].d - cars[0].w > WORLD.w + 2 * OUT) cars.shift();
  while (road.sirens.length && road.sirens[0].d - road.sirens[0].w > WORLD.w + 2 * OUT) road.sirens.shift();
  if (tick % (CYCLE / DT) === (dir === "east" ? 150 : 300)) { const n = ((Math.floor(t / CYCLE) % 99991) + 99991) % 99991, u = hash2(n, dir === "east" ? 501 : 777); if (u < 0.1) { const kind = u < 0.045 ? "police" : u < 0.08 ? "ambulance" : "fire"; road.sirens.push({ d: 0, v: SV, w: KIND[kind].w, h: KIND[kind].h, kind, paint: 0, slow: false, off: -13, siren: true }); } }
  if (tick % (SLOT / DT) === 0) {                                             // perhaps a new car comes in
    const n = (((tick / (SLOT / DT)) % 100003) + 100003) % 100003, salt = dir === "east" ? 71 : 137, hour = (((t % 86400) + 86400) % 86400) / 3600, last = cars[cars.length - 1];
    if (hash2(n, salt) <= busy(hour) && !(last && last.d - last.w < GAP * 2)) { const kind = pick(hash2(n, salt + 1)); cars.push({ d: 0, v: last ? Math.min(V, Math.sqrt(2 * SOFT * (last.d - last.w - GAP))) : V, w: KIND[kind].w, h: KIND[kind].h, kind, paint: kind in { police: 1, ambulance: 1, fire: 1 } ? 0 : Math.floor(hash2(n, salt + 2) * PAINT.length), slow: false, off: 0, turn: dir === "east" && kind !== "bus" && kind !== "fire" && kind !== "van" && hash2(n, 611) < 0.1, patience: 4 + hash2(n, 612) * 5 }); }
  }
}
// The vehicles on both roads at time t (seconds on the Newcastle clock): [{ x, y, w, h, dir, kind, paint, slow }], x = left edge, y = the row of the wheels.
export function vehicles(t) {
  const out = [], want = Math.floor(t / DT);
  for (const dir of ["east", "west"]) {
    const road = roads[dir];
    if (road.tick === null || want < road.tick || want - road.tick > 50) { road.cars = []; road.sirens = []; if (dir === "east") { lane.length = 0; yields.length = 0; } road.tick = Math.round((Math.floor(t / CYCLE) - 2) * CYCLE / DT); }
    while (road.tick < want) stepRoad(dir, road, ++road.tick);
    while (yields.length && yields[0].to < t - 180) yields.shift();
    for (const [i, c] of [...road.cars.entries(), ...road.sirens.map(q => [0, q])]) {
      const cap = i ? road.cars[i - 1].d - road.cars[i - 1].w - 6 : 1e9, d = Math.min(cap, c.d + c.v * (t - want * DT) * (c.v > 8 ? 1 : 0)), nose = dir === "east" ? d - OUT : WORLD.w + OUT - d;
      if (d - c.w > WORLD.w + OUT) continue;
      out.push({ x: Math.round(dir === "east" ? nose - c.w : nose), y: LANE[dir] + Math.round(dir === "east" ? -c.off : c.off * 0.7), siren: !!c.siren, w: c.w, h: c.h, dir, kind: c.kind, paint: c.paint, slow: c.slow, turn: !!c.turn && c.d > TURN_D - 420 && c.d <= TURN_D + 2 });
    }
  }
  const f = t - want * DT;
  for (const c of lane) {
    const s = c.s + c.v * f, [x, y, k] = laneAt(s), base = { dir: "lane", kind: c.kind, paint: c.paint, slow: c.v < 8 };
    if (Math.abs(k) > 1) out.push({ ...base, up: true, x: Math.round(x) - 22, y: Math.round(y) + 14, w: 44, h: 40 });
    else { const q = Math.max(0, Math.round(k * 8) / 8), half = c.w * q / 2; out.push({ ...base, q, x: Math.round(x - c.w / 2), y: Math.round(y + 15 + half), top: Math.round(y + 15 - half - c.h), w: c.w, h: c.h + Math.ceil(c.w * q) }); }
  }
  return out;
}
export function drawVehicle(g, v, dark, t = 0) {
  if (v.up) { g.fillStyle = C.char2; g.fillRect(v.x + 2, v.y - 2, 41, 5); g.drawImage(rear(v.paint, v.kind === "suv" || v.kind === "van" || v.kind === "ambulance"), v.x, v.y - 40); if (v.slow) { g.fillStyle = C.red0; g.fillRect(v.x + 3, v.y - 19, 7, 5); g.fillRect(v.x + 34, v.y - 19, 7, 5); } return; }
  if (v.q !== undefined) { g.drawImage(slant(v.kind, v.paint, v.q), v.x, v.top); return; }                         // on the slanted lane
  const y = v.y - v.h, east = v.dir === "east", tail = east ? v.x : v.x + v.w - 4, lamp = v.kind === "bus" ? v.h - 17 : v.kind === "fire" ? 43 : v.kind === "ambulance" ? 32 : KIND[v.kind].c[4] + 4 + (KIND[v.kind].up || 0);
  g.fillStyle = C.char2; g.fillRect(v.x + 3, v.y - 3, v.w - 6, 5);                                               // shadow
  if (dark) { g.fillStyle = C.timber0; for (let i = 0; i < 54; i += 2) { const h = 3 + (i >> 2); for (let j = i % 4 ? 0 : 2; j < h; j += 4) g.fillRect(east ? v.x + v.w + i : v.x - i - 1, y + lamp + 2 + j - (h >> 2), 1, 1); } }   // headlights
  g.drawImage(sprite(v.kind, v.paint)[east ? "east" : "west"], v.x, y);
  if (v.turn && Math.floor(t * 1.6) % 2) { g.fillStyle = C.orange; g.fillRect(v.x + v.w - 8, y + lamp, 5, 4); g.fillRect(v.x + 1, y + lamp, 5, 4); }                // the indicator
  if (v.siren) {                                                                                                 // red and blue lamps, 1.5 changes a second (well under the 3 flashes of WCAG 2.3.1)
    const on = Math.floor(t * 1.5) % 2, K = v.kind === "fire" ? [172, 30] : v.kind === "ambulance" ? [100, 18] : [46, 20], x = east ? v.x + K[0] : v.x + v.w - K[0] - K[1], ly = y + (v.kind === "fire" ? 4 : 2), hw = K[1] >> 1;
    g.fillStyle = on ? C.red0 : C.red2; g.fillRect(x, ly, hw, 4); g.fillStyle = on ? C.blue2 : C.blue0; g.fillRect(x + hw, ly, hw, 4);
    g.fillStyle = on ? C.red0 : C.blue0; const gx = on ? x : x + hw; for (const [dx, dy] of [[-4, -3], [hw >> 1, -5], [hw + 3, -3], [-6, 1], [hw + 5, 1]]) g.fillRect(gx + dx, ly + dy, 2, 2);
  }
  if (v.slow) { g.fillStyle = C.red0; g.fillRect(tail, y + lamp, 4, 5); }                                        // brake lights
}
// 1 light for each direction, beside its stop line: red for the cars from 0 to RED, amber for the last 3 s of green
export const SIGNALS = [{ x: CROSS_X - 40, y: my(GEO.roadN.y0) - 3 }, { x: CROSS_X + 38, y: my(GEO.roadS.y1) + 9 }];
export function drawSignal(g, s, t) {
  const p = phase(t), on = p < RED ? 0 : p > CYCLE - 3 ? 1 : 2;
  g.fillStyle = C.char; g.fillRect(s.x - 1, s.y - 40, 3, 41); g.fillStyle = C.ink; g.fillRect(s.x - 5, s.y - 60, 11, 25);
  ["red", "orange", "green0"].forEach((c, i) => { g.fillStyle = C[i === on ? c : "slate"]; g.fillRect(s.x - 2, s.y - 57 + i * 7, 5, 5); });
}
