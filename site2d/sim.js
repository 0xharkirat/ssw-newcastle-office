// People, routines, the tram and pedestrians. Everything is a function of the simulation time, with a seeded RNG,
// so ?t=SECONDS fast-forwards to the same state every time.
import { PEOPLE, T, M, ORG, WORLD, mx, my, DAY } from "./data.js";
import { buildDay, addVisits } from "./day.js";
import { mulberry, Pen, hash2 } from "./gfx.js";
import { carrying, clapping, exercise, makeSheet, PEDESTRIAN_LOOKS } from "./chars.js";
import { STREET } from "./world.js";
import { GEO, trackY } from "./surround.js";
import { getNextArrivals, DWELL } from "./tramtimes.js";
import { C } from "./palette.js";
import { drawText, drawPlate, textWidth } from "./font.js";

const BREAK_WALK = 30;   // seconds from the seat to the break door; the end of a break is a fixed clock time, so every way to reach a time agrees

// Spot groups (indices into scene.spots; the first 24 come from office-real.js, the rest are the added pod seats).
const ACT = {
  fridge: { spots: [37] }, microwave: { spots: [38] }, printer: { spots: [39] },
  dumbbell: { spots: [34] }, kettlebell: { spots: [35] }, rings: { spots: [36] },
  coffee: { spots: [6, 7], dur: [6, 12], face: "l" },
  kitchen: { spots: [8, 9], dur: [10, 20] },
  egg: { spots: [10, 11], dur: [12, 24] },
  lounge: { spots: [12, 13], dur: [8, 16], face: "d" },
  reception: { spots: [14, 15], dur: [25, 50] },
  backend: { spots: [16, 17], dur: [18, 40] },
  audience: { spots: [18, 19], dur: [10, 20] },
  stage: { spots: [20], dur: [8, 16], face: "r" },
  foyer: { spots: [21, 22], dur: [6, 12], face: "d" },
  centre: { spots: [23], dur: [5, 9], face: "d" },
  pod: { spots: [24, 25], dur: [14, 30] }
};
// The activity (place) a spot belongs to: spots 0..5 are the 6 desks, the others come from the ACT groups.
export const actOfSpot = (id) => id >= 0 && id < 6 ? "desk" : Object.keys(ACT).find(k => ACT[k].spots.includes(id)) || null;
const SPEED = 40, VF = 0.66, SEP = 15.2, DISC = 15.6;   // people keep >= 14 px apart, measured as hypot(dx, dy * 0.66) (a sprite is wider than it is tall on screen)
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * VF);
// Seated pose placement per seat type: side = px toward the desk, lift = px the sprite sits above the seat centre line.
const SIT_OFFSET = { default: { side: 0, lift: 4, liftSide: 7 }, chair: { side: 4, lift: 4, liftSide: 7 }, "office-chair": { side: 4, lift: 4, liftSide: 7 }, "egg-chair": { side: 0, lift: 3, liftSide: 2 } };
export const ownOf = (sp) => (sp && (sp.own || sp.prop)) || null;   // the seat footprint a walker may cross at the ends of its route
const DIRMAP = { n: "u", s: "d", e: "r", w: "l", u: "u", d: "d", r: "r", l: "l" };   // sit faces are compass letters, walk faces are screen directions

export class Sim {
  constructor(scene, sheets = null) {   // sheets: optional pre-built sprite sheets (people first, then pedestrians)
    this.scene = scene; this.t = 0; this.rng = mulberry(20261221); this.taken = new Map();
    this.res = new Map(); this.holds = 0; this.replans = 0; this.forced = 0; this.retreats = 0; this.forcedLog = [];
    this.stats = { steps: 0, minWalker: 1e9, walkerFramesUnder14: 0, minAny: 1e9, anyFramesUnder14: 0, minRaw: 1e9, maxHold: 0, maxHoldWho: "", maxOverdue: 0, maxOverdueWho: "", maxScript: 0, maxScriptWho: "", maxLeg: 0, maxLegWho: "", under14Log: [] };
    this.people = PEOPLE.map((def, i) => ({
      def, i, sheet: sheets ? sheets[i] : makeSheet(def.look), x: 0, y: 0, face: "d", state: "idle", path: null, pi: 0, walked: 0, act: "desk", spot: null, until: 0,
      speed: SPEED * (0.92 + 0.04 * i), last: null, anchor: null, events: [], ei: 0, script: null, outside: false, lunch: false, awayWhy: null
    }));
    this.cal = null; this.evDay = null; this.dayRng = mulberry(20261222);   // the office day (round 14): off unless enableDay() is called
    const homeOf = (p) => p.def.desk >= 0 ? p.def.desk : 14;                // Marina: reception chair
    for (const p of this.people) {
      const s = scene.spots[homeOf(p)]; p.spot = s.id; this.taken.set(s.id, p.i);
      p.x = s.anchor[0] * M + ORG.x; p.y = s.anchor[1] * M + ORG.y; p.state = "sit"; p.face = s.face; p.act = p.def.desk >= 0 ? "desk" : "reception";
      p.until = 4 + this.rng() * 18 + i0(p.i) * 3;
    }
    // Fixed work previews share the visits but have no commute or lunch.
    addVisits(this.people.map(p => p.events), -10 * 3600);
    for (const p of this.people) p.events = p.events.filter(e => e.t0 >= 0);
    // pedestrians
    this.peds = PEDESTRIAN_LOOKS.map((look, i) => ({ sheet: sheets ? sheets[PEOPLE.length + i] : makeSheet(look), dir: i % 2 ? -1 : 1, speed: 13 + i * 3, y: [STREET.pedY - 6, STREET.pedY, STREET.pedY + 6, STREET.islandPedY][i], phase: i * 241 + 90 }));   // lanes 6 px apart on the north footpath; the 4th walks on the Civic island platform
    this.tramSprites = { east: makeTram(true, "To Newcastle Beach"), west: makeTram(false, "To Newcastle Interchange") }; this.tramLen = TRAM_L; this.tram = this.tramSprites;
  }
  homeSpot(p) { return p.def.desk >= 0 ? p.def.desk : 14; }
  pickAct(p) {
    const r = p.def.routine, home = p.def.desk >= 0 ? "desk" : "reception";
    if (p.act !== home) return home;                       // after a break, go back to work
    const now = this.now() ?? this.t;
    const conflicts = (spot, key) => actOfSpot(spot) === key || ((spot === 34 || spot === 35) && key === "stage");
    const keys = Object.keys(r).filter(k => k !== home && !this.people.some(o => {
      const e = o.events[o.ei];
      return (e?.kind === "visit" && e.t0 < now + 75 && conflicts(e.spot, k)) ||
        (o.script?.kind === "visit" && conflicts(o.script.event.spot, k));
    }));
    const total = keys.reduce((s, k) => s + r[k], 0); let x = this.rng() * total;
    for (const k of keys) { x -= r[k]; if (x <= 0) return k; }
    return keys[0];
  }
  spotsFor(p, act) {
    if (act === "desk") return [this.homeSpot(p)];
    if (act === "coffee") return [6];
    if (act === "backend") return ACT.backend.spots.filter(s => s !== 17);         // the printer corner has room for 1: only the printer visit (spot 39) uses it
    if (act === "reception") return [14];                                        // Marina always takes the left chair (Hark, 2026-12-21)
    return ACT[act].spots;
  }
  durFor(p, act) {
    if (act === "desk") return 15 + this.rng() * 30;
    const [a, b] = ACT[act].dur; return a + this.rng() * (b - a);
  }
  assign(p) {
    // Leave time to walk back before a scheduled visit. Keep the aisles clear
    // during a group activity, and let two people take ordinary trips at once.
    if (p.spot === this.homeSpot(p)) {
      const now = this.now() ?? this.t, next = p.events[p.ei];
      if ((next && next.t0 < now + 60) ||
          (this.cal && this.people.filter(o => o.state !== "away" && (o.script || o.spot !== this.homeSpot(o))).length >= 2)) {
        p.until = this.t + 5;
        return;
      }
    }
    let act = this.pickAct(p), tries = 0;
    for (; tries < 6; tries++) {
      const free = this.spotsFor(p, act).filter(s => !this.taken.has(s) || this.taken.get(s) === p.i);
      if (free.length) {
        const sid = free[Math.floor(this.rng() * free.length)], sp = this.scene.spots[sid];
        if (p.spot != null && this.taken.get(p.spot) === p.i) this.taken.delete(p.spot);
        p.prevSpot = p.spot;
        this.taken.set(sid, p.i);
        const from = { x: p.x, y: p.y }, to = { x: sp.anchor[0] * M + ORG.x, y: sp.anchor[1] * M + ORG.y };
        if (sp.action !== "sit") { to.x = sp.x * M + ORG.x; to.y = sp.y * M + ORG.y; }
        const path = this.scene.nav.path(from, to, [p.spot != null ? ownOf(this.scene.spots[p.spot]) : null, ownOf(sp)]);
        if (!path) { this.taken.delete(sid); act = "desk"; if (p.def.desk < 0) act = "reception"; continue; }
        p.acts = p.acts || {}; p.acts[act] = (p.acts[act] || 0) + 1;
        p.carry = p.spot === 6 && sid === this.homeSpot(p) ? "cup" : null;
        p.legT0 = this.t; p.act = act; p.prevSpot = p.spot; p.spot = sid; p.path = path; p.pi = 1; p.state = "walk"; p.walked = 0; p.trail = []; p.hold = 0; p.replanned = false; p.retreat = 0; p.retreating = false; p.dur = this.durFor(p, act);
        return;
      }
      act = p.act === "desk" || p.act === "reception" ? "coffee" : (p.def.desk >= 0 ? "desk" : "reception");
    }
    p.until = this.t + 4;
  }
  // ---- walking with personal space. Rules, in order:
  //  1. A narrow passage is reserved before a walker enters it; the next walker waits at the last clear tile.
  //  2. A walker never closes in on a standing person, or on a walker with priority (lower index) or a walker that is waiting.
  //  3. After 0.7 s of waiting it plans a new route around that person. After 5 s it passes anyway (counted in the report).
  step(dt) {
    this.t += dt;
    this.dayStep();
    for (const p of this.people) {
      if (p.state === "walk") this.walk(p, dt);
      else if (p.state !== "away" && !p.script && this.t >= p.until && !this.nearWalker(p)) this.assign(p);      // a seated or standing person does not set off while a walker is close
      if (this.auditOn && p.state !== "walk" && p.state !== "away" && !p.script && this.t - p.until > this.stats.maxOverdue) { this.stats.maxOverdue = this.t - p.until; this.stats.maxOverdueWho = p.def.name + "@" + this.t.toFixed(0); }   // a person who should have set off long ago
    }
    this.updateDoor(dt);
    if (this.auditOn) this.audit();
  }
  // A walker that is waiting only because of p (o.blockedBy === p) does not keep p in place: without this, a standing person (the "centre" spot) and a walker
  // stopped 15.3 px from them each waited for the other for 100 s (seen after the desk change of 2026-12-21).
  nearWalker(p) { return this.people.some(o => o !== p && o.state === "walk" && o.blockedBy !== p && gap(o, p) < SEP + 2); }
  ownedHere(p) { for (const c of [...p.owned || []]) if (c !== this.scene.nav.narrowAt(p.x, p.y) && c !== p.lookComp) { p.owned.delete(c); if (this.res.get(c) === p.i) this.res.delete(c); } }
  // Does a move to (nx, ny) bring the person closer than SEP to someone who is standing or walking? Returns that person.
  tooClose(p, nx, ny) {
    for (const o of this.people) {
      if (o === p || o.state === "sit" || o.state === "away") continue;
      const d0 = gap(o, p), d1 = Math.hypot(o.x - nx, (o.y - ny) * VF);
      if (d1 < SEP && d1 < d0 - 1e-4) return o;
    }
    return null;
  }
  blockerFor(p, nx, ny) {
    const nav = this.scene.nav;
    if (p.force > 0) return null;
    const o = this.tooClose(p, nx, ny);
    if (o) return { type: o.state === "idle" ? "stand" : "walker", o };
    // passage reservation: look 16 px ahead along the path
    let comp = 0, px = p.x, py = p.y, left = 16, k = p.pi;
    const cur = nav.narrowAt(p.x, p.y);
    while (left > 0 && p.path && k < p.path.length) {
      const q = p.path[k], d = Math.hypot(q.x - px, q.y - py);
      for (let s = 3; s <= d && s <= left; s += 3) { const c = nav.narrowAt(px + (q.x - px) * s / d, py + (q.y - py) * s / d); if (c && c !== cur) { comp = c; break; } }
      if (comp) break;
      left -= d; px = q.x; py = q.y; k++;
    }
    p.lookComp = comp;
    if (comp) {
      const owner = this.res.get(comp);
      if (owner !== undefined && owner !== p.i) return { type: "passage", o: this.people[owner] };
      this.res.set(comp, p.i); (p.owned = p.owned || new Set()).add(comp);
    }
    if (cur) { const owner = this.res.get(cur); if (owner === undefined) { this.res.set(cur, p.i); (p.owned = p.owned || new Set()).add(cur); } }
    return null;
  }
  // Plan a new route from the walker's position to its seat or spot, keeping clear of people (ellipses, same 0.66 factor).
  replanAround(p, others) {
    const nav = this.scene.nav, sp = this.scene.spots[p.spot], discs = [];
    for (const o of others) {
      discs.push({ x: o.x, y: o.y, r: DISC, ky: VF });
      if (o.state === "walk" && o.path) { const w = o.path[Math.min(o.pi, o.path.length - 1)], hd = Math.atan2(w.y - o.y, w.x - o.x); discs.push({ x: o.x + Math.cos(hd) * 16, y: o.y + Math.sin(hd) * 16, r: DISC, ky: VF }); }
    }
    const goal = sp.action === "sit" ? { x: sp.anchor[0] * M + ORG.x, y: sp.anchor[1] * M + ORG.y } : { x: sp.x * M + ORG.x, y: sp.y * M + ORG.y };
    const np = nav.path({ x: p.x, y: p.y }, goal, [ownOf(this.scene.spots[p.prevSpot]), ownOf(sp)], discs);
    if (np) { p.path = np; p.pi = 1; this.replans++; }
    return !!np;
  }
  startRetreat(p, from) { p.retreating = true; p.retreat = 4; p.retreatFrom = from; p.retreatedPx = 0; p.lookComp = 0; this.retreats++; }
  // A walker backs up along its own trail, out of the narrow passage, and then plans a new route. It never backs into someone.
  retreat(p, dt) {
    const nav = this.scene.nav, o = p.retreatFrom, tp = p.trail[p.trail.length - 1];
    if (!tp || p.retreat <= 0 || (nav.narrowAt(p.x, p.y) === 0 && o && gap(p, o) >= 24 && p.retreatedPx > 10)) {
      p.retreating = false; p.retreat = 0; p.hold = 0; p.replanned = false; p.blockedBy = null;
      if (!this.replanAround(p, o ? [o] : []) && !this.replanAround(p, [])) { /* no route at all: the walker keeps its old route and waits */ }      // the old route no longer starts here: always make a new one
      return;
    }
    const dx = tp.x - p.x, dy = tp.y - p.y, d = Math.hypot(dx, dy), m = Math.min(p.speed * dt, d);
    const nx = p.x + dx / d * m, ny = p.y + dy / d * m;
    if (d > 0.001 && this.tooClose(p, nx, ny)) { p.retreat -= dt * 0.25; return; }   // someone is behind: wait a moment
    if (d > 0.001) { p.x = nx; p.y = ny; p.retreatedPx += m; p.walked += m; }
    if (m >= d - 1e-6) p.trail.pop();
    p.retreat -= dt;
  }
  // Where a walker stands after moving `dist` px along its route (it may pass corners).
  endAfter(p, dist) {
    let x = p.x, y = p.y, k = p.pi;
    while (dist > 1e-6 && p.path && k < p.path.length) { const q = p.path[k], dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy); if (d < 0.001) { k++; continue; } const m = Math.min(dist, d); x += dx / d * m; y += dy / d * m; dist -= m; if (m >= d - 1e-6) k++; }
    return { x, y };
  }
  walk(p, dt) {
    const nav = this.scene.nav;
    this.ownedHere(p);
    if (p.force > 0) p.force -= dt;
    if (p.retreating) { this.retreat(p, dt); return; }
    if (this.reduced && p.path && p.pi < p.path.length) { const e = p.path[p.path.length - 1]; p.x = e.x; p.y = e.y; p.pi = p.path.length; }   // reduced motion: nobody walks, the person is at the place
    while (p.path && p.pi < p.path.length && Math.hypot(p.path[p.pi].x - p.x, p.path[p.pi].y - p.y) < 0.001) p.pi++;
    if (p.path && p.pi < p.path.length) {
      const q = p.path[p.pi], d = Math.hypot(q.x - p.x, q.y - p.y), sl = Math.min(p.speed * dt, d);
      let nx = p.x + (q.x - p.x) / d * sl, ny = p.y + (q.y - p.y) / d * sl;
      { const e = this.endAfter(p, p.speed * dt); nx = e.x; ny = e.y; }   // day mode: test the place the step really ends at (it can turn a corner), not the straight line to the next point
      const why = this.blockerFor(p, nx, ny);
      if (why) {
        p.hold = (p.hold || 0) + dt; this.holds++; p.blockedBy = why.o || null; if (p.hold > this.stats.maxHold) { this.stats.maxHold = p.hold; this.stats.maxHoldWho = p.def.name + "@" + this.t.toFixed(0); }
        const o = why.o;
        if (o && why.type !== "passage" && !p.replanned && (p.hold > 0.7 || o.i > p.i)) { p.replanned = true; this.replanAround(p, [o]); }   // go round the person in the way
        // 2 walkers wait for each other for 1.5 s: the higher index retreats (the other one, if that one has no trail), then replans
        if (o && o.state === "walk" && why.type === "walker" && p.hold >= 1.5 && o.blockedBy === p && !o.retreating) {
          const [lo, hi] = p.i > o.i ? [o, p] : [p, o];
          if (hi.trail && hi.trail.length) this.startRetreat(hi, lo); else if (lo.trail && lo.trail.length) this.startRetreat(lo, hi);
        } else if (o && o.state === "walk" && p.hold >= 3.5 && p.trail && p.trail.length && !p.retreating) this.startRetreat(p, o);   // a longer chain of waits
        if (p.hold > 20 && why.type !== "stand") { p.force = 1.2; p.hold = 0; this.forced++; if (this.forcedLog.length < 40) this.forcedLog.push([+this.t.toFixed(1), p.def.name, why.type, o ? o.def.name + "/" + o.state + (o.hold > 0 ? "/held" : "") : "-", Math.round((p.x - ORG.x) / M * 100) / 100, Math.round((p.y - ORG.y) / M * 100) / 100, p.act]); }
        return;
      }
      p.hold = 0; p.replanned = false; p.blockedBy = null;
    }
    let left = p.speed * dt;
    while (left > 0 && p.path && p.pi < p.path.length) {
      const q = p.path[p.pi], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d < 0.001) { p.pi++; continue; }
      p.face = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? "r" : "l") : (dy > 0 ? "d" : "u");
      const m = Math.min(left, d); p.x += dx / d * m; p.y += dy / d * m; left -= m; p.walked += m;
      if (m >= d - 1e-6) p.pi++;
    }
    const tl = p.trail || (p.trail = []), lt = tl[tl.length - 1];
    if (!lt || Math.hypot(p.x - lt.x, p.y - lt.y) >= 5) { tl.push({ x: p.x, y: p.y }); if (tl.length > 40) tl.shift(); }
    if (!p.path || p.pi >= p.path.length) {
      p.carry = null; p.path = null; const sp = this.scene.spots[p.spot];
      p.state = sp.action === "sit" ? "sit" : "idle"; p.hold = 0; p.trail = []; p.blockedBy = null; p.retreating = false;
      p.face = sp.action === "sit" ? sp.face : DIRMAP[sp.face] || ACT[actOfSpot(p.spot)]?.face || "d";
      if (p.legT0 !== undefined) { const L = this.t - p.legT0; if (L > this.stats.maxLeg) { this.stats.maxLeg = L; this.stats.maxLegWho = p.def.name + "@" + this.t.toFixed(0); } p.legT0 = undefined; }
      p.until = this.t + p.dur;
      const here = nav.narrowAt(p.x, p.y);
      for (const c of [...p.owned || []]) if (p.state === "sit" || c !== here) { p.owned.delete(c); if (this.res.get(c) === p.i) this.res.delete(c); }
    }
  }

  // ================================================================== the office day (round 14)
  // The day layer sits on top of the work routine. It is off (this.cal === null) for ?check, ?shot=1 and ?t= without ?time, so those tests run the work routine as before.
  // this.cal.base: absolute time (day.js) at sim.t = 0. Every person has a timetable (day.js buildDay) and, while an event runs, a script of steps:
  //   go (walk on the grid to a spot) | leg / inleg (walk a fixed leg off the grid: out of the street door, or into the amenities door) | away (out of sight) | show | stay.
  // "away" persons are out of every loop that needs a body: no sprite, no tag, no collision, no audit, no click.
  enableDay(abs, settle = DAY.settleSec) { this.cal = { base: 0 }; this.placeAt(abs, settle); }
  now() { return this.cal ? this.cal.base + this.t : null; }
  loadDay(dayNo) { this.evDay = dayNo; const ev = buildDay(dayNo, this.people.length); this.people.forEach((p, i) => { p.events = ev[i]; }); }
  spotPx(id) { const sp = this.scene.spots[id]; return sp.action === "sit" ? { x: sp.anchor[0] * M + ORG.x, y: sp.anchor[1] * M + ORG.y } : { x: sp.x * M + ORG.x, y: sp.y * M + ORG.y }; }
  // Put everybody where they belong at absolute time `abs`, then run `settle` seconds so walkers are on their way: nobody has to wait for anyone to walk in.
  // Used when the page opens, by the time control, and by LIVE. It clears every claim and route first.
  placeAt(abs, settle = DAY.settleSec) {
    this.t = 0;
    this.scene.door.open = 0;
    const now0 = abs - settle; this.cal.base = now0 - this.t;
    const seed = Math.floor(abs / 60); this.rng = mulberry(seed); this.dayRng = mulberry(seed + 7);   // the same time always gives the same scene, and another time gives another scene
    this.taken.clear(); this.res.clear(); this.loadDay(Math.floor(now0 / 86400));
    for (const p of this.people) {
      Object.assign(p, { carry: null, script: null, path: null, pi: 0, hold: 0, trail: [], owned: null, blockedBy: null, retreating: false, retreat: 0, replanned: false, force: 0, lunch: false, outside: false, lx: undefined, walked: 0 });
      let k = 0; while (k < p.events.length && (p.events[k].t1 <= now0 || (p.events[k].back || p.events[k].t0 + BREAK_WALK + p.events[k].away) <= now0)) k++;   // a break or a lunch that is over does not start again
      p.ei = k;
      const last = k > 0 ? p.events[k - 1] : null, home = this.homeSpot(p);
      if (last && last.kind !== "leave") {                                         // at the seat
        const s = this.scene.spots[home]; p.spot = home; this.taken.set(home, p.i); p.x = s.anchor[0] * M + ORG.x; p.y = s.anchor[1] * M + ORG.y; p.state = "sit"; p.face = s.face;
        p.act = p.def.desk >= 0 ? "desk" : "reception"; p.until = this.t + 3 + this.dayRng() * 20;
      } else {                                                                     // not in yet (before the first arrival) or gone home
        const o = this.spotPx(DAY.outsideDoor); p.spot = DAY.outsideDoor; p.x = o.x; p.y = o.y; p.state = "away"; p.awayWhy = last || p.events.length === 0 ? "gone" : "pre"; p.until = 1e12;
      }
    }
    for (let s = 0; s < settle - 1e-9; s += 0.1) this.step(0.1);
  }
  dayStep() {
    const abs = this.now() ?? this.t, dn = Math.floor(abs / 86400);
    if (this.cal && dn !== this.evDay) { this.loadDay(dn); for (const p of this.people) p.ei = 0; }
    for (const p of this.people) {
      if (p.script) this.scriptStep(p, abs);
      else if (p.ei < p.events.length && abs >= p.events[p.ei].t0 && p.state !== "walk") this.startEvent(p, p.events[p.ei++]);
    }
  }
  lunchSpot(p, where) {
    const pools = { stool: [28, 29, 30, 31, 32, 33], egg: [10, 11], pod: [24, 25] }, free = (list) => list.filter(s => !this.taken.has(s) || this.taken.get(s) === p.i);
    const rot = (a) => a.slice(p.i % a.length).concat(a.slice(0, p.i % a.length));
    for (const list of [pools[where] || pools.stool, pools.stool]) { const f = free(rot(list)); if (f.length) return f[0]; }
    return null;
  }
  startEvent(p, ev) {
    const home = this.homeSpot(p), door = DAY.outsideDoor, S = [];
    if (ev.kind === "visit") {
      S.push({ k: "go", spot: ev.spot }, { k: "stay", until: ev.back }, { k: "go", spot: home });
    } else if (ev.kind === "arrive") S.push({ k: "inleg", pts: DAY.outside, spot: door }, { k: "go", spot: home });
    else if (ev.kind === "break") S.push({ k: "go", spot: DAY.bathroom.door }, { k: "leg", pts: DAY.bathroomLeg }, { k: "away", until: ev.t0 + BREAK_WALK + ev.away, why: "break" }, { k: "inleg", pts: DAY.bathroomLeg, spot: DAY.bathroom.door }, { k: "go", spot: home });
    else if (ev.kind === "lunch") {
      if (ev.where === "out") S.push({ k: "go", spot: door }, { k: "leg", pts: DAY.outside }, { k: "away", until: ev.back - 45, why: "lunchout" }, { k: "inleg", pts: DAY.outside, spot: door }, { k: "go", spot: home });
      else { const sp = this.lunchSpot(p, ev.where); if (sp == null) return; S.push({ k: "go", spot: sp, lunch: true }, { k: "stay", until: ev.back }, { k: "go", spot: home }); }
    } else if (ev.kind === "leave") S.push({ k: "go", spot: door }, { k: "leg", pts: DAY.outside }, { k: "away", why: "gone", forever: true });
    p.script = { kind: ev.kind, event: ev, steps: S, i: 0, started: false, t0: this.t };
  }
  // Walk a fixed leg that is not on the grid (the street door to the footpath, or the amenities door). pts: plan metres; `rev` walks it backwards.
  startLeg(p, pts, rev) {
    const q = (rev ? [...pts].reverse() : pts).map(([x, y]) => ({ x: ORG.x + x * M, y: ORG.y + y * M }));
    p.legT0 = this.t; p.x = q[0].x; p.y = q[0].y; p.path = q; p.pi = 1; p.state = "walk"; p.walked = 0; p.trail = []; p.hold = 0; p.replanned = false; p.retreat = 0; p.retreating = false; p.dur = 10; p.outside = true; p.blockedBy = null;
  }
  startGo(p, spotId) {
    const sp = this.scene.spots[spotId], to = this.spotPx(spotId), shared = spotId === DAY.outsideDoor || spotId === DAY.bathroom.door;
    const old = p.spot != null ? this.scene.spots[p.spot] : null;
    if (p.spot === spotId && Math.hypot(p.x - to.x, p.y - to.y) < 1.5) { p.state = sp.action === "sit" ? "sit" : "idle"; return true; }
    const path = this.scene.nav.path({ x: p.x, y: p.y }, to, [ownOf(old), ownOf(sp)]);
    if (!path) return false;
    if (spotId === this.homeSpot(p) && p.script?.kind === "visit")
      p.carry = ({ 6: "cup", 38: "cup", 39: "sheet" })[p.spot] || null;
    if (p.spot != null && this.taken.get(p.spot) === p.i) this.taken.delete(p.spot);
    if (!shared) this.taken.set(spotId, p.i);
    p.legT0 = this.t; p.prevSpot = p.spot; p.spot = spotId; p.path = path; p.pi = 1; p.state = "walk"; p.walked = 0; p.trail = []; p.hold = 0; p.replanned = false; p.retreat = 0; p.retreating = false; p.dur = 10; p.blockedBy = null;
    return true;
  }
  scriptStep(p, abs) {
    const sc = p.script, st = sc.steps[sc.i];
    if (!st) { this.endScript(p); return; }
    const next = () => { sc.i++; sc.started = false; };
    switch (st.k) {
      case "go": if (!sc.started) {
        if (p.state === "sit" && this.nearWalker(p)) break;
        sc.started = true; p.lunch = !!st.lunch; if (!this.startGo(p, st.spot)) next(); } else if (p.state !== "walk") next(); break;
      case "leg": if (!sc.started) { sc.started = true; this.startLeg(p, st.pts, false); } else if (p.state !== "walk") { p.outside = false; next(); } break;
      case "inleg": if (!sc.started) { sc.started = true; p.spot = st.spot; this.startLeg(p, st.pts, true); } else if (p.state !== "walk") { p.outside = false; p.x = this.spotPx(st.spot).x; p.y = this.spotPx(st.spot).y; next(); } break;
      case "away":
        if (!sc.started) { sc.started = true; p.state = "away"; p.awayWhy = st.why; p.outside = false; p.path = null; p.lunch = false; st.until = st.dur != null ? abs + st.dur : st.until; if (st.forever) { sc.i++; sc.started = false; } }
        else if (abs >= st.until) next(); break;
      case "stay": if (!sc.started) sc.started = true; else if (abs >= st.until) next(); break;
      default: next();
    }
  }
  endScript(p) {
    const dur = this.t - p.script.t0; if (dur > this.stats.maxScript) { this.stats.maxScript = dur; this.stats.maxScriptWho = p.def.name + "/" + p.script.kind + "@" + this.t.toFixed(0); }
    const kind = p.script.kind; p.script = null; p.lunch = false; p.outside = false;
    if (p.state !== "away") { p.act = p.def.desk >= 0 ? "desk" : "reception"; p.until = this.t + (kind === "arrive" ? 90 + this.dayRng() * 150 : 3 + this.dayRng() * 12); }   // a person who has just come in works for a while first
  }
  // sliding entrance doors: open while a walker is within 36 px of the doorway, close after
  updateDoor(dt) {
    const dx = ORG.x + 16.3 * M, dy = ORG.y + 9.4 * M, door = this.scene.door;
    const near = this.people.some(p => p.state === "walk" && Math.hypot(p.x - dx, p.y - dy) < 40);
    door.open = near ? Math.min(1, door.open + dt * 3.2) : Math.max(0, door.open - dt * 1.6);
  }
  // overlap audit, every step: the smallest gap = hypot(dx, dy * 0.66) between 2 walkers, and between any 2 people who are walking or standing.
  // A step counts once when some pair is closer than 14 px.
  audit() {
    const P = this.people; let m = 1e9, mp = 1e9, under = false, underP = false, raw = 1e9;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (a.state === "sit" || b.state === "sit" || a.state === "away" || b.state === "away") continue;
      const d = gap(a, b);
      if (a.state === "walk" && b.state === "walk") { if (d < m) m = d; if (d < 14) { under = true; const L = this.stats.under14Log; if (L.length < 12) L.push([+this.t.toFixed(1), a.def.name + (a.outside ? "/out" : "") + (a.script ? "/" + a.script.kind : ""), b.def.name + (b.outside ? "/out" : "") + (b.script ? "/" + b.script.kind : ""), +d.toFixed(2), Math.round((a.x - ORG.x) / M * 100) / 100, Math.round((a.y - ORG.y) / M * 100) / 100]); } raw = Math.min(raw, Math.hypot(a.x - b.x, a.y - b.y)); }
      if (d < mp) mp = d; if (d < 14) underP = true;
    }
    const A = this.stats; A.steps++;
    if (m < A.minWalker) A.minWalker = m; if (under) A.walkerFramesUnder14++;
    if (mp < A.minAny) A.minAny = mp; if (underP) A.anyFramesUnder14++;
    if (raw < A.minRaw) A.minRaw = raw;
  }
  fastForward(sec, cb) { for (let s = 0; s < sec; s += 1 / 20) { this.step(1 / 20); if (cb) cb(); } }
  async fastForwardAsync(sec, cb, tick) { let n = 0; for (let s = 0; s < sec; s += 1 / 20) { this.step(1 / 20); if (cb) cb(); if (++n % 25 === 0) await tick(); } }
  // Both the person and the equipment use this frame. Keep hands and props
  // in sync when seeking, pausing, or changing the motion preference.
  activity(p) {
    if (p.state !== "idle" || p.script?.kind !== "visit" || p.spot !== p.script.event.spot) return null;
    const act = actOfSpot(p.spot), sec = (this.now() ?? this.t) - p.script.event.at;
    if (p.spot < 34 || p.spot > 36) return null;
    const phase = this.reduced ? 0.5 : (sec + 10) / 22;
    if (phase < 0 || phase >= 1) {
      if (act !== "rings" && sec >= -10.7 && sec < 12.7) return { act, step: -1 };
      return null;
    }
    const reps = act === "rings" ? 5 : 8;
    const step = this.reduced ? 6 : Math.round(3 - 3 * Math.cos(phase * reps * Math.PI * 2));
    return { act, step };
  }
  prepareProps() {
    const use = this.scene.use;
    use.dumbbell = use.kettlebell = use.rings = false;
    use.underBeam = null;
    use.release = 0;
    use.fridge = use.microwave = use.coffee = use.printer = 0;
    for (const p of this.people) {
      if (p.state === "idle") {
        const sec = (this.now() ?? this.t) - (p.script?.event.at ?? 0);
        if (p.spot === 6) use.coffee = 1;
        if (p.spot === 37 && sec >= -9 && sec < 12)
          use.fridge = this.reduced ? 1 : Math.min(1, (sec+9)*2, (12-sec)*2);
        if (p.spot === 38 && sec < 12) use.microwave = 1;
        if (p.spot === 39) use.printer = this.reduced ? 1 : Math.max(0, Math.min(1, (sec+6)/7));
      }
      const a = this.activity(p);
      if (a && a.step >= 0) use[a.act] = true;
      if (p.spot === 36 && p.state === "idle") use.underBeam = p;
      if (p.spot === 36 && p.script && !this.reduced) {
        const age = (this.now() ?? this.t) - p.script.event.at - 12;
        if (age >= 0 && age < 2) use.release = Math.round(6 * (1-age/2) * Math.sin(age*9));
      }
    }
  }
  // ---- drawables
  drawables() {
    const out = [], sim = this;
    const sc = this.scene;
    for (const p of this.people) if (p.state !== "away") out.push({ person: p, get key() { if (p.state === "idle" && p.spot === 20 && p.script?.kind === "visit") return my(13.5);
      if (p.state !== "sit") return p.y; const sp = sc.spots[p.spot]; return (sp.prop && sp.prop.type !== "booth-pod" ? sp.prop.py + sp.prop.pd : p.y) + 0.25; }, draw: (g, t) => { if (sc.use.underBeam !== p) this.drawPerson(g,p,t); } });
    for (const p of this.people) if (p.lunch && p.state !== "away" && p.state !== "walk") out.push({ get key() { const sp = sc.spots[p.spot], isl = sp.prop && sp.prop.type === "stool" ? sc.props.find(q => q.type === "kitchen-island") : null; return isl ? isl.py + isl.pd + 0.3 : (p.state === "sit" ? sim.sitKey(p) : p.y) + 0.1; }, draw: (g, t) => this.drawFood(g, p, t) });   // lunch: a plate, a bowl or a cup
    return out;
  }
  sitKey(p) { const sp = this.scene.spots[p.spot]; return (sp.prop && sp.prop.type !== "booth-pod" ? sp.prop.py + sp.prop.pd : p.y) + 0.25; }
  // Simple food, 3 kinds by person: a plate with a sandwich, a bowl of soup, a cup. On the island it lies on the table in front of the stool; in a chair it is held.
  drawFood(g, p, t) {
    const q = this.place(p, t), f = DIRMAP[p.face] || "d", kind = p.i % 3, side = f === "r" || f === "l", cx = q.x + 8, sp = this.scene.spots[p.spot], onIsland = side && sp.prop && sp.prop.type === "stool";
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (onIsland) {
      const x = cx + (f === "r" ? 9 : -16), y = q.y + 12;                                  // on the island top, within reach
      if (kind === 0) { px(x, y + 1, 8, 4, C.char); px(x + 1, y, 6, 4, C.white); px(x + 2, y + 1, 4, 2, C.timber0); px(x + 2, y + 1, 4, 1, C.green); }          // plate + sandwich
      else if (kind === 1) { px(x + 1, y + 1, 6, 4, C.char); px(x + 2, y + 1, 4, 3, C.white); px(x + 2, y + 1, 4, 1, C.orange); }                                 // bowl of soup
      else { px(x + 2, y, 4, 5, C.char); px(x + 3, y + 1, 2, 3, C.white); px(x + 3, y + 1, 2, 1, C.timber); px(x + 6, y + 2, 1, 2, C.white); }                    // cup
    } else {
      const x = cx + (side ? (f === "r" ? 4 : -7) : 3), y = q.y + 13;                      // held in the lap
      if (kind === 1) { px(x, y + 1, 5, 3, C.char); px(x + 1, y + 1, 3, 2, C.white); px(x + 1, y + 1, 3, 1, C.orange); }
      else { px(x + 1, y, 3, 4, C.char); px(x + 2, y + 1, 1, 2, C.white); px(x + 2, y + 1, 1, 1, C.timber); }
    }
  }
  // Which sprite and where (top-left, world px). drawPerson, tags and click tests all use this.
  place(p, t) {
    if (p.state === "away") return { img: p.sheet.idle.d[0].cv, x: -9999, y: -9999 };   // out of sight: nobody draws, tags or hits this
    const sp = this.scene.spots[p.spot], type = sp.prop && sp.prop.type;
    const x = Math.round(p.x), y = Math.round(p.y);
    const blink = ((t + p.i * 1.37) % 4.3) < 0.14 ? 1 : 0;                  // blink every 4.3 s
    if (p.state === "sit") {
      let f = DIRMAP[p.face] || "d";
      if (type === "egg-chair" && f === "u") f = "d";                      // the egg chair opens toward the viewer: show the face
      const side = f === "r" || f === "l";
      const working = p.act === "desk" || p.act === "reception" || p.act === "backend";
      const alt = working && hash2(Math.floor(t * 5) + p.i * 31, p.i) > 0.45 ? 1 : 0;      // 2-frame typing, uneven rhythm
      const off = SIT_OFFSET[type] || SIT_OFFSET.default;
      const dx = side ? (f === "r" ? 1 : -1) * off.side : 0;
      return { img: p.sheet.sit[f][alt * 2 + blink].cv, x: x - 8 + dx, y: y - 24 + (side ? off.liftSide : off.lift) + 1 };
    }
    const f = DIRMAP[p.face] || "d";
    if (p.state === "walk") {
      const fr = this.reduced ? 1 : [0, 1, 2, 1][Math.floor(p.walked / 4.5) % 4];       // reduced motion: people glide with the neutral frame, no walk cycle
      return { img: p.sheet.walk[f][fr].cv, x: x - 8, y: y - 22 - (fr === 1 && !this.reduced ? 1 : 0) };   // 1 px bob
    }
    const breath = (((t * 0.42 + p.i * 0.37) % 1) > 0.5) ? 1 : 0;                          // slow breath, about 2.4 s
    return { img: p.sheet.idle[f][breath * 2 + blink].cv, x: x - 8, y: y - 22 };
  }
  drawPerson(g, p, t) {
    const a = this.activity(p);
    if (a) {
      g.drawImage(exercise(p, a.act, a.step), Math.round(p.x)-20, Math.round(p.y)-40);
      return;
    }
    const q = this.place(p, t);
    if (p.state === "walk" && p.carry) {
      const step = this.reduced ? 1 : [0,1,2,1][Math.floor(p.walked / 4.5) % 4];
      g.drawImage(carrying(p, p.face, step), q.x-8, q.y);
      return;
    }
    const visit = p.script?.kind === "visit" && p.state !== "walk";
    if (visit && p.spot === 18) {
      g.drawImage(clapping(p, this.reduced ? 1 : Math.floor(t*4)%2), q.x-10, q.y);
      return;
    }
    g.drawImage(q.img, q.x, q.y);
    if (visit && (p.spot === 20 || p.spot === 24 || p.spot === 25)) {
      const talk = p.spot === 20;
      if (!talk && !this.reduced && Math.floor(t/1.8)%2 !== p.spot%2) return;
      const x = q.x+17, y = q.y+1;
      const r = (dx,dy,w,h,c) => { g.fillStyle = C[c]; g.fillRect(x+dx,y+dy,w,h); };
      r(0,1,13,7,"ink"); r(1,0,11,9,"ink"); r(1,8,4,2,"ink");
      r(1,1,11,6,"white"); r(2,7,2,2,"white");
      for (let i=0;i<3;i++) r(3+i*3,3,2,2,i === Math.floor(t*3)%3 ? "red" : "char");
    }
  }
  box(p, t) {
    const a = this.activity(p);
    if ((a && a.step >= 0) || (p.spot === 36 && p.state === "idle")) {
      const h = p.spot === 36 ? 47 : 24, cx = Math.round(p.x);
      return { x: cx-19, y: Math.round(p.y)-h, w: 38, h: h+2, cx };
    }
    const q = this.place(p, t); return { x: q.x, y: q.y, w: 16, h: 24, cx: q.x + 8 }; }
  hit(wx, wy, pad = 0) {   // pad: extra world px around each person (a bigger tap target for a finger)
    let best = null;
    for (const p of this.people) { if (p.state === "away") continue; const b = this.box(p, this.t); if (wx >= b.x - pad && wx <= b.x + b.w + pad && wy >= b.y - pad && wy <= b.y + b.h + pad) best = p; }
    return best;
  }
  // ---- street life
  // Trams follow the timetable (tramtimes.js): each service comes along its OSM track, slows to a stop at the Civic platform, stands there
  // for DWELL seconds, then leaves. East-bound (toward Newcastle Beach) uses the north track, west-bound (toward Newcastle Interchange) the south track.
  // With reduced motion one east-bound tram simply stands at the platform.
  trams(t) {
    const D = 1500, TIN = 16, TOUT = 16, L = this.tramLen, stopLeft = mx(GEO.stopX) - (L >> 1), out = [];
    if (this.reduced) return [{ x: stopLeft, east: true, lane: 1, k: "still", y: my(trackY(GEO.north, GEO.stopX)), dest: "Newcastle Beach" }];
    t = this.tramClock(t);
    for (const sv of getNextArrivals(t, 40, TOUT + 4)) {
      const east = sv.dir === "east";
      let off;                                                    // distance from the stop, in px, along the direction of travel
      if (t < sv.arriveAt) { if (sv.arriveAt - t > TIN) continue; off = -D * Math.pow((sv.arriveAt - t) / TIN, 2); }
      else if (t <= sv.departAt) off = 0;
      else { if (t - sv.departAt > TOUT) continue; off = D * Math.pow((t - sv.departAt) / TOUT, 2); }
      const x = Math.round(stopLeft + (east ? off : -off)), line = east ? GEO.north : GEO.south;
      out.push({ x, east, lane: east ? 1 : 0, k: sv.id, y: my(trackY(line, (x + (L >> 1) - mx(0)) / M)), dest: sv.destination, standing: t >= sv.arriveAt && t <= sv.departAt });
    }
    return out;
  }
  // The trams run on the Newcastle clock, not on the time since the page opened: otherwise every visit starts at the same moment of the timetable.
  tramClock(t) { return this.cal ? this.cal.base + t : t; }
  // Passengers. Each service has RIDERS people who wait on the platform and get on, and RIDERS who get off and walk away to the east.
  // Every place is a function of the time only, so any time can be shown at once. The west door is beside the shelter, so they use the 2 other doors.
  // Returns [{ x, y, f, step, look }], x and y = the feet.
  riders(t) {
    const out = [], L = this.tramLen, left = mx(GEO.stopX) - (L >> 1), y0 = my(GEO.island.y0), h = my(GEO.island.y1) - y0, edge = Math.min(WORLD.w + 14, mx(GEO.island.x1) + 40), V = 34;
    const at = (path, d, look) => {                                         // d = px walked along the path; null after its end
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1], [bx, by] = path[i], n = Math.hypot(bx - ax, by - ay);
        if (d <= n) { const u = n ? d / n : 0, dx = bx - ax, dy = by - ay; return { x: Math.round(ax + dx * u), y: Math.round(ay + dy * u), f: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u", step: Math.floor(d / 6), look }; }
        d -= n;
      }
      return null;
    };
    const still = this.reduced; t = still ? 0 : this.tramClock(t);
    for (const sv of still ? [{ dir: "east", arriveAt: 5 }] : getNextArrivals(t, 40, 45)) {
      const east = sv.dir === "east", doors = east ? [186, 292] : [186, 312], rail = my(trackY(east ? GEO.north : GEO.south, GEO.stopX));
      const doorY = east ? rail + 14 : rail + 6, waitY = Math.round(y0 + h * (east ? 0.36 : 0.62)), n0 = Math.round(sv.arriveAt / 60);
      for (let j = 0; j < RIDERS; j++) {
        const look = (n0 * 3 + j) % PEDESTRIAN_LOOKS.length, dx = left + doors[j % 2], wx = dx + 22 + j * 17, on = sv.arriveAt + 8 + j * 1.7;
        const wait = [[edge, waitY], [wx, waitY]], walkIn = (edge - wx) / V, start = sv.arriveAt - 4 - j * 3 - walkIn;
        let r = null;
        if (t >= start && t < on) r = still ? { x: wx, y: waitY, f: "u", step: 1, look } : at(wait, (t - start) * V, look) || { x: wx, y: waitY, f: east ? "u" : "d", step: 1, look };
        else if (t >= on) r = at([[wx, waitY], [dx, waitY], [dx, doorY]], (t - on) * V, look);
        if (r) out.push(r);
        const off = sv.arriveAt + 1.5 + j * 1.6, lane = Math.round(y0 + h * (east ? 0.52 : 0.46)) + j * 3;
        if (!still && t >= off) { const q = at([[dx, doorY], [dx, lane], [edge, lane]], (t - off) * V, (look + 2) % PEDESTRIAN_LOOKS.length); if (q) out.push(q); }
      }
    }
    return out;
  }
  pedX(p, t) { const span = WORLD.w + 60, u = (p.phase + t * p.speed) % span; return Math.round(p.dir > 0 ? u - 30 : WORLD.w + 30 - u); }
  // A west-bound walker side-steps up to 4 px away from an east-bound walker on the same footpath when they are within 16 px, then steps back.
  // It steps toward the kerb when the other walker is on the street side of it (north); when the other walker is nearer the kerb it steps the other way.
  pedPos(p, t) {
    const x = this.pedX(p, t); let dy = 0;
    if (p.dir < 0) for (const q of this.peds) {
      if (q === p || q.dir < 0 || Math.abs(q.y - p.y) > 20) continue;
      const d = Math.abs(x - this.pedX(q, t)), w = d <= 16 ? 1 : d >= 30 ? 0 : (30 - d) / 14, k = w * w * (3 - 2 * w);
      if (k > 0) { const v = Math.round(4 * k) * (q.y > p.y ? -1 : 1); if (Math.abs(v) > Math.abs(dy)) dy = v; }
    }
    return { x, dy, right: p.dir > 0, step: Math.floor((t * p.speed) / 4.5) };
  }
}
const i0 = (i) => i;

// The Newcastle Light Rail tram (reference: source/reference-2d/ref5-newcastle-light-rail.png): a red body AND red roof with grey air-conditioning
// pods, tall dark windows (10 px), dark double doors, white panels beside the 2 joints, a black skirt, and a sloped cab at both ends. A clear red strip
// runs above the windows; the destination display sits on it, in front of the windscreen. 3 articulated modules, 30 px tall, drawn from the side.
const TRAM_L = 372, CABW = 30, RIDERS = 4;
function makeTram(east, dest) {
  const W = TRAM_L, H = 30, P = new Pen(W, H), B = new Pen(W, H);
  const mods = [[0, 120], [126, 120], [252, 120]];
  const glass = (g, x, y, w, h) => { g.r(x, y, w, h, "ink"); g.r(x + 1, y + 1, w - 2, h - 2, "navy"); g.hl(x + 1, y + 1, w - 2, "blue2"); g.p(x + 3, y + 2, "sky"); g.p(x + 4, y + 3, "sky"); };
  const shell = (g, x, w) => {
    g.r(x, 0, w, 7, "char"); g.r(x + 1, 1, w - 2, 5, "red"); g.hl(x + 1, 1, w - 2, "red0"); g.hl(x + 1, 5, w - 2, "red2");                  // red roof
    g.r(x, 6, w, 22, "char"); g.r(x + 1, 7, w - 2, 18, "red"); g.hl(x + 1, 7, w - 2, "red0"); g.hl(x + 1, 24, w - 2, "red2");             // red body
    g.r(x, 25, w, 3, "char"); g.hl(x, 28, w, "ink");                                                                                      // black skirt
  };
  mods.forEach(([x, mw], m) => {
    shell(B, x, mw);
    for (const ax of [x + 24, x + 64, x + 92]) { B.r(ax, 1, 14, 4, "grey2"); B.r(ax + 1, 2, 12, 2, "grey0"); B.hl(ax + 1, 2, 12, "silver"); }   // grey pods on the roof
    for (const wx of [x + 18, x + mw - 34]) { B.r(wx, 27, 16, 2, "ink"); B.r(wx + 2, 28, 12, 2, "char"); }                                 // bogies
    // between the 2 end pieces: a white panel (beside a joint) or the cab; the rest holds 5 openings: window, window, door, window, window
    const left = m === 0 ? CABW : 10, right = m === 2 ? mw - CABW : mw - 10;
    for (const px of [m === 0 ? null : x + 2, m === 2 ? null : x + mw - 10]) if (px !== null) { B.r(px, 8, 8, 17, "white"); B.frame(px, 8, 8, 17, "grey1"); B.hl(px + 1, 9, 6, "silver"); B.vl(px + 3, 11, 12, "silver"); }
    const kinds = m === 0 || m === 2 ? ["w", "d", "w", "w"] : ["w", "w", "d", "w", "w"], n = kinds.length, ow = Math.floor((right - left - 2 * (n - 1)) / n);
    kinds.forEach((k, i) => {
      const ox = x + left + 1 + i * (ow + 2);
      if (k === "w") glass(B, ox, 14, ow, 10);
      else { B.r(ox, 13, ow, 13, "white"); B.frame(ox, 13, ow, 13, "grey1"); const lw = (ow - 5) >> 1; for (const lx of [ox + 2, ox + 3 + lw]) { B.r(lx, 15, lw, 9, "ink"); B.r(lx, 15, lw, 2, "navy"); } }
    });
  });
  for (const gx of [120, 246]) { B.r(gx, 6, 6, 22, "ink"); for (let y = 8; y < 26; y += 3) B.hl(gx, y, 6, "slate"); }                  // articulation bellows
  // the cab, drawn once with its nose on the right: a raked windscreen (the glass slopes from the roof line forward to the bumper), a red nose that is
  // cut away above and below, 2 headlights. Used mirrored at the west end of the sprite.
  const cab = new Pen(CABW, H); shell(cab, 0, CABW);
  for (let r = 14; r <= 23; r++) { const x1 = 17 + (r - 14), x0 = 4; cab.r(x0 - 1, r, x1 - x0 + 2, 1, "ink"); cab.r(x0, r, x1 - x0, 1, "navy"); if (r === 14) cab.r(x0, r, x1 - x0, 1, "blue2"); }
  cab.r(3, 13, 17, 1, "ink"); cab.r(11, 16, 3, 1, "sky"); cab.p(12, 17, "sky"); cab.p(13, 18, "sky");
  cab.r(CABW - 5, 21, 4, 3, "timber0"); cab.p(CABW - 4, 22, "white");                                                                       // headlight
  cab.r(CABW - 5, 25, 4, 1, "slate");                                                                                                    // bumper
  for (let r = 0; r < H; r++) { const lim = r < 6 ? CABW - 14 + r * 2 : r < 10 ? CABW - 7 + (r - 6) : r < 24 ? CABW - 2 : CABW - 1 - (r > 25 ? 2 : 0); if (r < 6) cab.g.clearRect(lim, r, CABW - lim, 1); else cab.g.clearRect(lim, r, CABW - lim, 1); }
  B.g.clearRect(W - CABW, 0, CABW, H); B.g.drawImage(cab.cv, W - CABW, 0);
  B.g.clearRect(0, 0, CABW, H); B.g.save(); B.g.translate(CABW, 0); B.g.scale(-1, 1); B.g.drawImage(cab.cv, 0, 0); B.g.restore();
  if (east) P.blit(B, 0, 0); else { P.g.save(); P.g.translate(W, 0); P.g.scale(-1, 1); P.g.drawImage(B.cv, 0, 0); P.g.restore(); }
  // destination display: a black strip with the destination in orange, on the clear red strip above the windows, in front of the windscreen
  const txt = dest.toUpperCase(), tw = textWidth(txt), sx = east ? W - CABW - tw - 8 : CABW + 4;
  P.r(sx, 7, tw + 4, 7, "ink"); P.hl(sx, 7, tw + 4, "slate"); drawText(P.g, sx + 2, 8, txt, "orange0");
  return P;
}
export function drawTram(g, tr, pen) {
  const y = tr.y - pen.h + 12;           // the wheels stand on the rails
  g.drawImage(pen.cv, tr.x, y);
  if (tr.standing) for (const d of tr.east ? [60, 186, 292] : [80, 186, 312]) { g.fillStyle = C.char; g.fillRect(tr.x + d - 8, y + 14, 16, 12); g.fillStyle = C.cream; g.fillRect(tr.x + d - 7, y + 15, 14, 10); }   // the doors are open: a lit inside
}
export function drawTag(g, name, x, y) {
  const s = name.toUpperCase(), w = textWidth(s) + 5, px = x - (w >> 1), py = y - 8;
  g.fillStyle = C.ink; g.fillRect(px + 1, py, w - 2, 8); g.fillRect(px, py + 1, w, 6);
  g.fillStyle = C.char2; g.fillRect(px + 1, py + 1, w - 2, 1);
  drawText(g, px + 3, py + 1, s, "white");
}
