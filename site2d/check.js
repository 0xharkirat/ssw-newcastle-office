// Debug, audit and report code. Loaded only with ?check, ?dev, ?scan or ?bench: the default page never fetches or runs it.
// It collects console errors, audits every walking person on every sim step, builds the route and colour report (window.__report and
// data-report on <html>), and runs the ?scan and ?bench tools.
import { C, PALETTE_HEX } from "./palette.js";
import { OVERRIDES, M, ORG, WORLD } from "./data.js";
import { Sim, ownOf } from "./sim.js";
import { inProp, floorAt } from "./layout.js";
import { segSegDist } from "./nav.js";

export const report = window.__report = { errors: [], warnings: [], ready: false };
export const sync = () => { document.documentElement.dataset.report = JSON.stringify(report); };
window.addEventListener("error", (e) => { report.errors.push(String(e.message || e.error) + " @" + String(e.filename).split("/").pop() + ":" + e.lineno + ":" + e.colno); sync(); });
window.addEventListener("unhandledrejection", (e) => { report.errors.push("promise: " + String(e.reason && e.reason.stack || e.reason)); sync(); });
const oerr = console.error; console.error = (...a) => { report.errors.push(a.map(String).join(" ")); sync(); oerr.apply(console, a); };

let scene, sim, q, g, view = () => ({}), frameStep = () => {}, env_parts = () => null;
import { clockLabel } from "./day.js";
export function init(env) { ({ scene, sim, q } = env); sim.auditOn = true; window.__dbg = { scene, sim }; }   // __dbg: for the debug scripts only (this file loads only with ?check)
export function start(env) { ({ g, view, frameStep } = env); report.boot = Object.fromEntries(Object.entries(env.boot).filter(([k]) => k !== 't0').map(([k, v]) => [k + 'Ms', +v.toFixed(0)])); env_parts = env.parts || (() => null); }
let walkViolations = 0, walkChecks = 0, liveWallHits = 0, liveSolidHits = 0, liveOutside = 0; const violSamples = [];
// Live audit of every walking person, every sim step: feet inside a footprint (other than the seat they leave or enter),
// a step that crosses a wall segment, or feet outside the floor.
export function checkWalkers() {
  const nav = scene.nav;
  for (const p of sim.people) {
    if (p.state === "walk" && p.path) {
      walkChecks++;
      const ownIds = new Set([scene.spots[p.spot], scene.spots[p.prevSpot]].map(s => s ? nav.idOf(ownOf(s)) : 0).filter(Boolean));
      const xm = (p.x - ORG.x) / M, ym = (p.y - ORG.y) / M;
      let hit = null;
      for (const s of nav.solids) { if (ownIds.has(s._id) || (s.owner && ownIds.has(s.owner._id))) continue; if (inProp(s, xm, ym)) { hit = s; break; } }
      let cross = false;
      if (p.lx !== undefined) for (const w of nav.walls) if (segSegDist(p.lx, p.ly, p.x, p.y, w.x1, w.y1, w.x2, w.y2) < 0.01) { cross = true; break; }
      const outside = !p.outside && !floorAt(xm, ym);                    // the legs outside the street door and into the amenities door are off the grid on purpose
      if (hit) liveSolidHits++; if (cross) liveWallHits++; if (outside) liveOutside++;
      if (hit || cross || outside) { walkViolations++; if (violSamples.length < 8) violSamples.push([p.def.name, p.act, +xm.toFixed(2), +ym.toFixed(2), hit ? hit.type : cross ? "wall" : "outside floor", "t=" + sim.t.toFixed(1), "retreat=" + !!p.retreating, "hold=" + (p.hold || 0).toFixed(1), "pi=" + p.pi + "/" + (p.path ? p.path.length : 0), "trail=" + (p.trail ? p.trail.length : 0),  violSamples.length === 0 ? JSON.stringify((p.path || []).map(q => [+((q.x - ORG.x) / M).toFixed(2), +((q.y - ORG.y) / M).toFixed(2)])) + " replans=" + sim.replans : ""]); }
    }
    p.lx = p.x; p.ly = p.y;
  }
}
// ------------------------------------------------------------------ report
function buildReport() {
  const nav = scene.nav, W = nav.W;
  report.sprites = scene.stats.sprites; report.drawables = scene.drawables.length; report.props = scene.props.length; report.byType = scene.stats.byType;
  report.palette = Object.keys(C).length;
  let free = 0, hard = 0; for (let i = 0; i < nav.free.length; i++) { free += nav.free[i]; hard += nav.hard[i]; }
  report.nav = { cells: nav.free.length, free, blockedByFurniture: hard };
  const hubs = [23, 12, 14], bad = [], badWalls = [], badFurn = [];
  let pairs = 0, ok = 0, wallCross = 0, furnCross = 0;
  const spots = scene.spots, full = q.get("check") === "full";
  const targets = () => full ? spots.map((_, j) => j) : hubs;
  const toPx = (s) => s.action === "sit" ? { x: s.anchor[0] * M + ORG.x, y: s.anchor[1] * M + ORG.y } : { x: s.x * M + ORG.x, y: s.y * M + ORG.y };
  const t0 = performance.now();
  for (const a of spots) for (const bi of targets()) {
    if (bi === a.id) continue; const b = spots[bi]; pairs++;
    const own = [ownOf(a), ownOf(b)], path = nav.path(toPx(a), toPx(b), own);
    if (!path) { bad.push([a.id, bi]); continue; }
    ok++;
    const wc = nav.wallCrossings(path); if (wc) { wallCross++; badWalls.push([a.id, bi]); }
    const fh = nav.throughFurniture(path, own); if (fh) { furnCross++; badFurn.push([a.id, bi, fh.type]); }
  }
  report.pathCheck = { mode: full ? "all pairs" : "every spot to 3 hubs", pairs, found: ok, unreachable: bad, wallCrossings: wallCross, throughFurnitureRoutes: furnCross, wallSamples: badWalls.slice(0, 5), furnitureSamples: badFurn.slice(0, 5), ms: Math.round(performance.now() - t0) };
  report.spots = spots.map(s => ({ id: s.id, zone: s.zone, action: s.action, face: s.face, prop: s.prop ? s.prop.type : null, added: s.added }));
  report.overrides = { addSpots: OVERRIDES.addSpots.length, moveSpots: OVERRIDES.moveSpots, addPlants: OVERRIDES.addPlants.length, addProps: OVERRIDES.addProps.map(p => p[0]), walkThrough: OVERRIDES.walkThrough, podParts: OVERRIDES.podParts.map(p => p[0]), wallClearancePx: 3, seatsBlock: "full footprint (round items are ellipses)" };
  report.day = { mode: sim.cal ? "day layer on" : "fixed work time, day layer off", clockAtEnd: sim.cal ? clockLabel(sim.now()) : null };
  report.people = sim.people.map(p => ({ name: p.def.name, act: p.act, state: p.state, why: p.awayWhy || null, script: p.script ? p.script.kind : null, x: +((p.x - ORG.x) / M).toFixed(2), y: +((p.y - ORG.y) / M).toFixed(2) }));
  report.walkViolations = walkViolations; report.walkChecks = walkChecks; report.liveAudit = { solidHits: liveSolidHits, wallHits: liveWallHits, outsideFloor: liveOutside }; report.violSamples = violSamples; report.activities = Object.fromEntries(sim.people.map(p => [p.def.name, p.acts || {}]));
  const A = sim.stats;
  report.overlap = { metric: "hypot(dx, dy * 0.66)", limitPx: 14, simSteps: A.steps, minWalkerGapPx: +(A.minWalker > 1e8 ? -1 : A.minWalker).toFixed(1), walkerFramesUnder14px: A.walkerFramesUnder14, minGapAnyWalkingOrStandingPx: +(A.minAny > 1e8 ? -1 : A.minAny).toFixed(1), anyFramesUnder14px: A.anyFramesUnder14, minWalkerRawDistancePx: +(A.minRaw > 1e8 ? -1 : A.minRaw).toFixed(1), holds: sim.holds, replans: sim.replans, retreats: sim.retreats, forcedPasses: sim.forced, forcedLog: sim.forcedLog, longestHoldS: +A.maxHold.toFixed(1), longestHoldWho: A.maxHoldWho, longestOverdueS: +A.maxOverdue.toFixed(1), longestOverdueWho: A.maxOverdueWho, longestEventS: +A.maxScript.toFixed(1), longestEventWho: A.maxScriptWho, longestWalkLegS: +A.maxLeg.toFixed(1), longestWalkLegWho: A.maxLegWho, under14Log: A.under14Log, narrowPassages: scene.nav.narrowSizes.length };
  report.doorOpen = +scene.door.open.toFixed(2); report.t = +sim.t.toFixed(1); report.view = { cw: view().cw, ch: view().ch, dpr: view().dpr, inner: [window.innerWidth, window.innerHeight], scale: view().scale };
  report.params = Object.fromEntries(q.entries());
}
function liveReport() { report.t = +sim.t.toFixed(1); report.walkViolations = walkViolations; report.walkChecks = walkChecks; }
function countColours() {
  const id = g.getImageData(0, 0, WORLD.w, WORLD.h).data, seen = new Set(), outside = new Set();
  for (let i = 0; i < id.length; i += 4) {
    const k = ((id[i] << 16) | (id[i + 1] << 8) | id[i + 2]); if (seen.has(k)) continue; seen.add(k);
    const hex = "#" + k.toString(16).padStart(6, "0"); if (!PALETTE_HEX.has(hex)) outside.add(hex);
  }
  report.colours = { used: seen.size, offPalette: [...outside].slice(0, 8), offPaletteCount: outside.size };
}


// Called once after the first render: palette check, route report, then the optional ?scan and ?bench tools.
export function afterFirstRender() {
  countColours(); buildReport(); report.ready = true; sync();
  if (q.has("scan")) { // find times when the door is open and when somebody walks into the pod (a second sim with the same seed)
    const s2 = new Sim(scene), door = [], pod = []; let ld = -99, lp = -99;
    for (let t = 0; t < 1800; t += 0.05) {
      s2.step(0.05);
      if (scene.door.open > 0.9 && t - ld > 25) { door.push(+t.toFixed(1)); ld = t; }
      for (const p of s2.people) { const xm = (p.x - ORG.x) / M, ym = (p.y - ORG.y) / M; if (p.state === "walk" && xm > 9.3 && xm < 11.4 && ym > 10.85 && ym < 11.7 && t - lp > 25) { pod.push([+t.toFixed(1), p.def.name]); lp = t; } }
    }
    scene.door.open = 0; report.scan = { doorOpen: door.slice(0, 10), podEntering: pod.slice(0, 10) }; sync();
  }
  if (q.has("bench")) { // run N frames back to back (no waiting for the display) to measure cost and catch errors in live mode
    const N = parseInt(q.get("bench")) || 300, ts = [], tb = performance.now(); const slow = [], js = [], simSlow = []; let simMax = 0;
    for (let i = 0; i < N; i++) { const a = performance.now(); frameStep(); const ms = performance.now() - a; ts.push(ms); const pr = env_parts(); if (pr) { js.push(pr.sim + pr.render); if (pr.sim > simMax) simMax = pr.sim; if (pr.sim > 5) simSlow.push([i, pr.sim]); } if (ms > 12 && i > 30 && slow.length < 3) slow.push([i, +ms.toFixed(1), pr]); }
    const warm = ts.slice(Math.min(30, N >> 2)).sort((a, b) => a - b), pick = (p) => +warm[Math.min(warm.length - 1, Math.floor(warm.length * p))].toFixed(1);
    report.benchSlow = slow; report.benchSim = { simMaxMs: simMax, simOver5ms: simSlow.length, samples: simSlow.slice(0, 8) }; report.bench = { frames: N, avgMs: +((performance.now() - tb) / N).toFixed(2), p95Ms: pick(0.95), p99Ms: pick(0.99), worstMs: +warm[warm.length - 1].toFixed(1), jsAvgMs: +(js.reduce((a, b) => a + b, 0) / Math.max(1, js.length)).toFixed(2), jsWorstMs: +Math.max(...js.slice(30)).toFixed(1), firstFrameMs: +ts[0].toFixed(1), framesOver16ms: ts.filter(x => x > 16).length, simSeconds: +(N / 30).toFixed(0), boot: scene.stats.boot, baked: scene.stats.baked, live: scene.stats.live, bakeWhy: scene.stats.bakeWhy };
    buildReport(); sync();
  }
}
// Per-frame timing from the live loop.
let frameSum = 0, frameMax = 0, frameN = 0, frames = 0;
export function frameDone(ms) {
  frameSum += ms; frameN++; if (ms > frameMax) frameMax = ms;
  if (++frames % 120 === 0) { report.frameMs = { avg: +(frameSum / frameN).toFixed(2), max: +frameMax.toFixed(1), frames: frameN }; liveReport(); sync(); }
}
export function frameError(e) { report.errors.push("frame: " + (e && e.stack || e)); sync(); }
export function initError(e) { report.errors.push("init: " + (e && e.stack || e)); sync(); }
