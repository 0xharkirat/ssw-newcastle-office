import { objects } from "./objects.js";
import { C } from "./palette.js";
import { textCanvas, textWidth } from "./font.js";
import { OFFICE, PEOPLE, M, ORG, WORLD, mx, my, DAY } from "./data.js";
import { sydneyNow, absOf, splitAbs, parseTime, parseDay, dayInWeek, clockLabel, darkAt, isOpenAt, closedText } from "./day.js";
import { makeSheetAsync, PEDESTRIAN_LOOKS } from "./chars.js";
import { buildScene, drawLabels } from "./scene.js";
import { crowdSheet, warmCrowd } from "./crowd.js";
import { vehicles, setCrossingCheck, drawVehicle, drawSignal, SIGNALS } from "./traffic.js";
import { Sim, drawTram, drawTag, actOfSpot } from "./sim.js";
import { STREET } from "./world.js";
import { GEO, SQ } from "./surround.js";

const q = new URLSearchParams(location.search);
// Debug, audit and report code (check.js) and the real-plan overlay (plan.js) load only with ?check, ?dev, ?scan, ?bench or ?plan.
// The default page never fetches or runs them.
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);       // the test tools work only on this computer, never on the public site
const DEBUG = LOCAL && (q.has("check") || q.has("dev") || q.has("scan") || q.has("bench"));
const chk = DEBUG ? await import("./check.js") : null;
const PLAN = LOCAL && (q.has("plan") || q.has("dev")) ? await import("./plan.js") : null;
let selected = null, kbFocus = null;
const view = document.getElementById("view"), ctx = view.getContext("2d");
// Pixel ratio: capped at 2. A phone (DPR 2) draws the whole office at x1 in 780 device px; the map uses whole-number scales and nearest-neighbour scaling.
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let CR = DPR;                                      // canvas pixels per css pixel: DPR, or more in the phone Wide view (see wideView)
const UI = Math.max(2, Math.round(2 * DPR));      // device pixels per UI font pixel (about 2 CSS px)
// A phone (short side under 500 css px, in either orientation): the toolbar, clock and hint text are 1.5 css px per font pixel, so the toolbar fits in 1 row.
const PHONE = Math.min(screen.width, screen.height) < 500;
const UIS = PHONE ? Math.max(2, Math.round(1.5 * DPR)) : UI;
// Reduced motion: no ambient motion (plant sway, steam, LEDs, rings, screens, trams, street life, blinking) and no walk cycles.
const mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
let REDUCED = q.get("motion") === "reduce" || !!(mqReduce && mqReduce.matches);
if (mqReduce) { const onMq = (e) => { REDUCED = q.get("motion") === "reduce" || e.matches; }; mqReduce.addEventListener ? mqReduce.addEventListener("change", onMq) : mqReduce.addListener(onMq); }

// ------------------------------------------------------------------ scene
// The toolbar labels are drawn first, so the buttons have their final size before the first paint (no layout shift).
{ const lab = { zout: "-", zin: "+", reset: "FIT", wide: "WIDE", street: "STREET", labels: "LABELS", pause: "PAUSE", live: "LIVE", plan: "REAL PLAN" }; for (const id in lab) pxLabel(document.getElementById(id), lab[id]); pxLabel(document.getElementById("zlabel"), "ZOOM X2", "timber0"); }
// Boot in small slices: let the toolbar paint first, then build the scene, yielding to the browser every few milliseconds of work.
const tickCh = new MessageChannel();
const tick = () => new Promise((res) => { tickCh.port1.onmessage = () => res(); tickCh.port2.postMessage(0); });
await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
const BOOT = { t0: performance.now() };
performance.mark("boot:start");
const scene = await buildScene(tick); performance.mark("boot:scene"); BOOT.scene = performance.now() - BOOT.t0;
await tick();
const sheets = []; for (const look of [...PEOPLE.map(p => p.look), ...PEDESTRIAN_LOOKS]) sheets.push(await makeSheetAsync(look, tick));
const things = objects(scene);
let hovered = null, objectFocus = null;
const sim = new Sim(scene, sheets); performance.mark("boot:sim"); BOOT.sim = performance.now() - BOOT.t0;
// The live picture is only as big as the part of the map on the screen (BX, BY = its top left corner in the map); the check and plan tools need the whole map.
const buf = document.createElement("canvas"), WHOLE = !!(chk || PLAN); buf.width = WHOLE ? WORLD.w : 64; buf.height = WHOLE ? WORLD.h : 64; let BX = 0, BY = 0;
const g = buf.getContext("2d", { willReadFrequently: true }); g.imageSmoothingEnabled = false;
const startT = q.has("t") ? Math.max(0, Math.min(LOCAL ? 36000 : 60, parseFloat(q.get("t")) || 0)) : 30;   // a huge ?t= would freeze the tab
const frozen = q.get("shot") === "1";
const FILM = LOCAL && q.get("film") === "1";                                  // the launch film capture (this computer only): a script steps the sim, no live loop
let introPan = null;                                                         // the first pan (see startIntroPan)
let paused = false;                                                          // the PAUSE button (WCAG 2.2.2): the clock stops, the map stays live for pan, zoom and cards
if (chk) chk.init({ scene, sim, q });
if (PLAN) PLAN.init({ renderWorld, g });
await tick();
// ---- The office day (round 14). Day mode follows the Newcastle clock (or ?time=13:30 and ?day=sat for tests). The old tests (?check, ?shot=1, ?t= without ?time or ?day) run
// at a fixed work time with the day layer OFF, so the work routine is exactly the one they were written for.
const DAYPARAM = q.has("time") || q.has("day");
const FIXED = !DAYPARAM && (DEBUG || q.get("shot") === "1" || q.has("t"));
let live = !DAYPARAM;                                                         // true: the page shows the real time in Newcastle. false: a preview (?time, ?day, or the time control)
const realClock = () => { const n = sydneyNow(); return absOf(n.dayNo, n.sec); };
function startClock() {                                                       // absolute time the page opens at
  const n = sydneyNow(); let dayNo = n.dayNo, sec = n.sec;
  if (q.has("day")) { const w = parseDay(q.get("day")); if (w !== null) dayNo = dayInWeek(n.dayNo, w); }
  if (q.has("time")) { const t = parseTime(q.get("time")); if (t !== null) sec = t; }
  return absOf(dayNo, sec);
}
const FIXED_ABS = absOf(dayInWeek(sydneyNow().dayNo, DAY.fixed.weekday), parseTime(DAY.fixed.time));
if (!FIXED) {
  sim.reduced = REDUCED; sim.enableDay(startClock());
  if (q.has("t")) await sim.fastForwardAsync(startT, chk ? chk.checkWalkers : undefined, tick);                   // ?time=7:55&t=900 runs 15 minutes from 7:55 (the tests)
} else await sim.fastForwardAsync(startT, chk ? chk.checkWalkers : undefined, tick);
performance.mark("boot:ff");
if (q.has("place")) q.get("place").split(",").forEach((id, i) => { const p = sim.people[i], sp = scene.spots[+id]; if (!p || !sp) return; sim.taken.clear(); p.spot = sp.id; p.x = (sp.action === "sit" ? sp.anchor[0] : sp.x) * M + ORG.x; p.y = (sp.action === "sit" ? sp.anchor[1] : sp.y) * M + ORG.y; p.state = sp.action === "sit" ? "sit" : "idle"; p.face = sp.action === "sit" ? sp.face : "d"; p.until = 1e9; if (sp.id === 16 || sp.id === 17) p.act = "backend"; });
if (q.has("card")) { const pp = sim.people.find(p => p.def.id === q.get("card")); if (pp) { selected = pp; } }
let showLabels = q.has("labels") ? q.get("labels") !== "0" : true, showPlan = !!PLAN && q.get("plan") === "1";

// ------------------------------------------------------------------ rendering of the 1x world buffer
const SHADOW_MAP = (() => { const m = {}; const pairs = { grey1: "grey2", grey0: "grey1", grey2: "slate", silver: "grey0", cream: "grey0", white: "silver", char2: "char", slate: "char2", paver: "grey0", road: "char2", timber: "timber2" };
  for (const k in pairs) m[parseInt(C[k].slice(1), 16)] = parseInt(C[pairs[k]].slice(1), 16); return m; })();
// Foot shadows (round 13, finding 4): the ground colour under the feet comes from the STATIC floor, read once in 64 x 64 tiles and kept, not from the live
// buffer. At that moment the buffer holds only the floor, so the pixels are the same, and 10 pixel read-backs per frame are gone (4 ms of a 4x slower frame).
const FLOOR_T = new Map(), SHADOW_CV = new Map();
function floorPx(x, y) {
  if (x < 0 || y < 0 || x >= WORLD.w || y >= WORLD.h) return -1;
  const k = (y >> 6) * 64 + (x >> 6); let t = FLOOR_T.get(k);
  if (!t) { t = scene.floor.g.getImageData((x >> 6) << 6, (y >> 6) << 6, 64, 64).data; FLOOR_T.set(k, t); }
  const o = ((y & 63) * 64 + (x & 63)) * 4; return (t[o] << 16) | (t[o + 1] << 8) | t[o + 2];
}
function footShadow(x, y, rx = 5, gg = g) {
  const w = rx * 2 + 1;
  let sh = SHADOW_CV.get(rx); if (!sh) { const cv = document.createElement("canvas"); cv.width = w; cv.height = 4; const g2 = cv.getContext("2d"); sh = { cv, g2, id: g2.createImageData(w, 4) }; SHADOW_CV.set(rx, sh); }
  const d = sh.id.data;
  for (let j = 0; j < 4; j++) for (let i = 0; i < w; i++) {
    const o = (j * w + i) * 4, ex = (i - rx) / rx, ey = (j - 1.2) / 1.6;
    d[o + 3] = 0;
    if (ex * ex + ey * ey > 1) continue;
    const v = SHADOW_MAP[floorPx(x - rx + i, y - 1 + j)];
    if (v !== undefined) { d[o] = v >> 16; d[o + 1] = (v >> 8) & 255; d[o + 2] = v & 255; d[o + 3] = 255; }
  }
  sh.g2.putImageData(sh.id, 0, 0); gg.drawImage(sh.cv, x - rx, y - 1);
}
const pedDrawables = () => [];                                               // the 4 old walkers are not needed now: crowd.js fills the street
const riderDrawables = (t) => sim.riders(t).map(r => ({ key: r.y, box: { x0: r.x - 8, x1: r.x + 8, y0: r.y - 24, y1: r.y + 3 }, draw(gg) { gg.fillStyle = C.grey2; gg.fillRect(r.x - 5, r.y - 1, 11, 2); gg.drawImage(crowdSheet(r.look).walk[r.f][[0, 1, 2, 1][r.step % 4]].cv, r.x - 8, r.y - 22); } }));   // the people of the street
const walkerDrawables = (t) => sim.peds.map(p => {
  const pos = sim.pedPos(p, t);
  const y = p.y + pos.dy;                                              // the side-step on a pass
  return { key: y, draw(gg) {
    const f = pos.right ? "r" : "l", fr = REDUCED ? 1 : [0, 1, 2, 1][pos.step % 4];
    gg.drawImage(p.sheet.walk[f][fr].cv, pos.x - 8, y - 22);
  }, foot: [pos.x, y] };
});

// Night look (round 14): the closed hours show a dim blue copy of the map. It is a PALETTE REMAP, not an overlay, so the colour count stays inside the 39 colours:
// every palette colour c becomes the palette colour nearest to c * 0.42 + night blue * 0.58. The floor and every static sprite are drawn once with nobody in the
// office, remapped, and kept (night world, built on first use); at night a frame copies it and draws only the street life on top (people are away, lights off).
// While the lights fade (60 s at 8:00 and 18:00) a dark dither of the same remap colour goes over the day picture, level by level.
const NIGHT_BLUE = [20, 26, 52];
const NIGHT_LUT = (() => {
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], pal = Object.values(C).map(rgb), lut = new Map();
  for (const c of pal) {
    const t = c.map((v, i) => v * 0.42 + NIGHT_BLUE[i] * 0.58); let best = pal[0], bd = 1e9;
    for (const q of pal) { const d = 2 * (q[0] - t[0]) ** 2 + 4 * (q[1] - t[1]) ** 2 + 3 * (q[2] - t[2]) ** 2; if (d < bd) { bd = d; best = q; } }
    lut.set((c[0] << 16) | (c[1] << 8) | c[2], (best[0] << 16) | (best[1] << 8) | best[2]);
  }
  return lut;
})();
let nightCv = null;
function buildNight() {
  const cv = document.createElement("canvas"); cv.width = WORLD.w; cv.height = WORLD.h; const x = cv.getContext("2d", { willReadFrequently: true }); x.imageSmoothingEnabled = false;
  x.drawImage(scene.floor.cv, 0, 0);
  for (const d of scene.drawables.slice().sort((a, b) => a.key - b.key)) d.draw(x, 0);
  const id = x.getImageData(0, 0, WORLD.w, WORLD.h), px = id.data; let lk = -1, lv = 0;
  for (let i = 0; i < px.length; i += 4) { const k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; if (k !== lk) { lk = k; const v = NIGHT_LUT.get(k); lv = v === undefined ? k : v; } px[i] = lv >> 16; px[i + 1] = (lv >> 8) & 255; px[i + 2] = lv & 255; }
  x.putImageData(id, 0, 0); nightCv = cv;
}
const BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], NIGHT_MAX = 6, NIGHT_PAT = [];
function nightPattern(L) {
  if (!NIGHT_PAT[L]) { const cv = document.createElement("canvas"); cv.width = cv.height = 4; const x = cv.getContext("2d"); x.fillStyle = C.navy; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (BAYER4[j][i] < L) x.fillRect(i, j, 1, 1); NIGHT_PAT[L] = g.createPattern(cv, "repeat"); }
  return NIGHT_PAT[L];
}
const dayAbs = () => sim.cal ? sim.now() : FIXED_ABS + sim.t;                  // the clock the plate shows
const dayDark = () => sim.cal ? darkAt(sim.now()) : 0;
function renderWorld(t, c = g, withPeople = true) {
  const ta = REDUCED ? 0 : t;                                                // animation clock: frozen when motion is reduced
  const V = c === g ? visRect() : null;                                      // only the part of the static floor that is on screen is copied (the world is big)
  if (c === g && !WHOLE) {
    const v = visRect() || { x: 0, y: 0, w: 64, h: 64 }; BX = v.x; BY = v.y; g.setTransform(1, 0, 0, 1, 0, 0);
    if (v.w > buf.width || v.h > buf.height) { buf.width = Math.max(buf.width, v.w); buf.height = Math.max(buf.height, v.h); g.imageSmoothingEnabled = false; }
    g.setTransform(1, 0, 0, 1, -BX, -BY);
  }
  const dk = dayDark(), night = dk >= 1;                                      // fully dark: the remapped night world replaces the floor and the static sprites
  sim.prepareProps();
  if (night && !nightCv) buildNight();
  things.update(sim.t, REDUCED);
  const base = night ? nightCv : scene.floor.cv;
  if (V) { if (V.w > 0 && V.h > 0) c.drawImage(base, V.x, V.y, V.w, V.h, V.x, V.y, V.w, V.h); } else c.drawImage(base, 0, 0);
  const list = night ? [] : scene.drawables.slice();
  const peds = pedDrawables(ta);
  if (withPeople) for (const p of sim.drawables()) { if (p.person) footShadow(Math.round(p.person.x), Math.round(p.person.state === "sit" ? p.person.y + 6 : p.person.y), 5, c); list.push(p); }
  for (const p of peds) { footShadow(p.foot[0], p.foot[1], 5, c); list.push(p); }
  for (const tr of sim.trams(t)) list.push({ key: tr.y + 10, draw(gg) { drawTram(gg, tr, sim.tramSprites[tr.east ? "east" : "west"]); } });   // the tram never freezes the clock: sim.trams handles reduced motion itself
  { const tc = REDUCED ? 38400 + 55 : sim.tramClock(t);                          // the road: with reduced motion the cars wait at a red light and do not move
    for (const v of vehicles(tc)) list.push({ key: v.y, box: { x0: v.x - 56, x1: v.x + v.w + 56, y0: v.y - v.h, y1: v.y + 4 }, draw(gg) { drawVehicle(gg, v, dk > 0.5, REDUCED ? 0 : tc); } });
    list.push(...riderDrawables(t)); for (const s of SIGNALS) list.push({ key: s.y, box: { x0: s.x - 6, x1: s.x + 6, y0: s.y - 60, y1: s.y + 2 }, draw(gg) { drawSignal(gg, s, tc); } }); }
  list.sort((a, b) => a.key - b.key);
  for (const d of list) { const b = d.box; if (V && b && (b.x1 < V.x - 24 || b.x0 > V.x + V.w + 24 || b.y1 < V.y - 24 || b.y0 > V.y + V.h + 24)) continue; d.draw(c, ta); }   // off-screen sprites are skipped (box = world px, set at boot)
  if (!night) scene.overhead(c, ta);
  if (withPeople && scene.use.underBeam) sim.drawPerson(c, scene.use.underBeam, ta); // hands in front of grips
  if (dk > 0 && !night) { c.fillStyle = nightPattern(Math.max(1, Math.round(dk * NIGHT_MAX))); if (V) c.fillRect(V.x, V.y, V.w, V.h); else c.fillRect(0, 0, WORLD.w, WORLD.h); }   // the lights fade: a dark dither, palette colours only
  things.draw(c,night,objectFocus || hovered);
  const bodies = sim.people.map(p => sim.box(p, ta)), tags = layoutTags(bodies);
  lastTags = tags; lastBodies = bodies;
  if (showLabels) drawLabels(c, [...bodies, ...tags, ...uiBlockers()]);   // labels first; hidden where a person, a tag or the toolbar is
  if (withPeople) for (const tg of tags) drawTagItem(c, tg);
  if (withPeople && kbFocus) {                                               // keyboard focus ring: a 2 colour frame round the focused person
    const b = sim.box(kbFocus, t), ring = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1); c.fillRect(x, y, 1, h); c.fillRect(x + w - 1, y, 1, h); };
    ring(b.x - 3, b.y - 3, b.w + 6, b.h + 6, C.ink); ring(b.x - 2, b.y - 2, b.w + 4, b.h + 4, C.timber0);
  }
}
let lastTags = [], lastBodies = [];
function visRect() {
  if (PLAN || (chk && !chk.report.ready)) return null; // The initial palette check and plan overlay need the whole buffer.
  const o = origin(), s = cam.s, x0 = Math.max(0, Math.floor(-o.x / s) - 8), y0 = Math.max(0, Math.floor(-o.y / s) - 8);
  return { x: x0, y: y0, w: Math.min(WORLD.w - x0, Math.ceil(CW / s) + 16), h: Math.min(WORLD.h - y0, Math.ceil(CH / s) + 16) };
}
// The toolbar and the title plate, as rects in world px (a zone label never sits under them).
function uiBlockers() {
  const out = [];
  for (const id of ["bar", "title"]) {
    for (const el of document.getElementById(id).children) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      const [x0, y0] = toWorld(r.left * CR, r.top * CR), [x1, y1] = toWorld(r.right * CR, r.bottom * CR);
      out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
  }
  return out;
}
// Name tags: above the head. When another tag or a body is in the way, try the left and right of the head (a short pointer),
// then higher above (a longer pointer). The pointer never leaves the tag's own column or row, so it never crosses another person.
function layoutTags(bodies) {
  const items = sim.people.map((p, i) => { if (p.state === "away") return null; const b = bodies[i], w = textWidth(p.def.name.toUpperCase()) + 5; return { name: p.def.name, i, w, h: 8, b, x: b.cx - (w >> 1), y: b.y - 9, hx: b.cx, hy: b.y, ptr: null }; }).filter(Boolean);
  items.sort((a, b) => a.y - b.y);
  const placed = scene.decals.map(r => ({ ...r })), hit = (a, b) => a.x < b.x + b.w + 1 && a.x + a.w + 1 > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const bad = (it, r) => placed.some(o => hit(o, r)) || bodies.some((bx, k) => k !== it.i && hit(bx, r));
  for (const it of items) {
    const b = it.b, tries = [
      { x: it.x, y: b.y - 9, ptr: null },
      { x: b.cx - 8 - 3 - it.w, y: b.y + 2, ptr: [b.cx - 8 - 2, b.y + 6, b.cx - 6, b.y + 6] },                       // left of the head
      { x: b.cx + 8 + 3, y: b.y + 2, ptr: [b.cx + 6, b.y + 6, b.cx + 8 + 2, b.y + 6] },                             // right of the head
      { x: it.x, y: b.y - 18, ptr: [b.cx, b.y - 10, b.cx, b.y - 1] }, { x: it.x, y: b.y - 27, ptr: [b.cx, b.y - 19, b.cx, b.y - 1] }
    ];
    let pick = tries[tries.length - 1];
    for (const t of tries) if (!bad(it, { x: t.x, y: t.y, w: it.w, h: it.h })) { pick = t; break; }
    it.x = pick.x; it.y = pick.y; it.ptr = pick.ptr; placed.push(it);
  }
  return items;
}
function drawTagItem(g, it) {
  if (it.ptr) { const [x0, y0, x1, y1] = it.ptr; g.fillStyle = C.char2; g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1); }
  drawTag(g, it.name, it.x + (it.w >> 1), it.y + 8);
}

// ------------------------------------------------------------------ camera
const cam = { s: 1, cx: mx(12), cy: my(8) };
let CW = 0, CH = 0;
function resize() {
  CW = Math.floor(window.innerWidth * CR); CH = Math.floor(window.innerHeight * CR);
  view.width = CW; view.height = CH; ctx.imageSmoothingEnabled = false;
}
// Fit: centre on the walkable floors (x 22..680, y 40..500), not on the cores. The desktop minimum scale is round(1.5 * DPR) device px
// (x2 at DPR 1, x3 at DPR 2). Spare height goes to the south. If the window cannot show the floors and the tram rails, the top is cropped
// so the rails (down to row 556) stay in view. At DPR 2 on a laptop (rows >= 600) the whole street shows.
const FIT = { x0: mx(0.19), y0: my(0.25), x1: mx(20.75), y1: my(14.6) };   // the office, in world px
const narrow = () => window.innerWidth < 700;                              // a phone
const barBottom = () => document.getElementById("bar").getBoundingClientRect().bottom;   // css px
function setRes(r) {                                                        // r = canvas px per css px
  view.style.imageRendering = r > DPR && !Number.isInteger(r / DPR) ? "auto" : "";         // a shrink by a whole number (x2) stays crisp; by x1.2..x1.5 it is smoothed, so lines keep an even width
  if (r === CR) return; CR = r; resize();
}
function fit() {
  const W = window.innerWidth, H = window.innerHeight, w = FIT.x1 - FIT.x0, h = FIT.y1 - FIT.y0;
  const desktop = W >= 1000 && H >= 600;
  if (!desktop) {                                                            // a phone shows the whole office at x1: 1 device px per world px
    const cr = Math.max(DPR, (w + 8) / W, h / Math.max(1, H - barBottom() - 8));   // a narrow window with few pixels: draw x1 into a bigger canvas, which the browser shrinks
    setRes(cr); cam.s = cr > DPR ? 1 : Math.max(1, Math.floor(Math.min(CW / w, CH / h)));
    cam.cx = (FIT.x0 + FIT.x1) / 2;
    cam.cy = FIT.y0 - (narrow() ? (barBottom() + 8) * CR / cam.s : 4) + CH / cam.s / 2;   // the office starts below the toolbar on a phone
    cam.cy = Math.min(cam.cy, WORLD.h - CH / 2 / cam.s);                       // a tall phone: stop at the south edge of the world (no dark band)
    return;
  }
  // Desktop (round 13, finding 1): the WHOLE office, kitchen window to street glass, always shows. The scale is the first of x2 (x3 at DPR 2: 1.5 css px per
  // world px), x1.5 and x1 (css px per world px) that fits the office plus 14 spare rows for the glass. x1.5 is drawn at a whole world scale of 3 into a
  // canvas at 2 px per css px, which the browser shrinks to the window: the world pixels come out 1 or 2 device px wide in turn, all crisp (no blur).
  const pad = barBottom() + 8, e0 = Math.round(1.5 * DPR) / DPR, fits = (e) => w * e <= W - 8 && (h + 14) * e + pad <= H;   // the office starts below the toolbar
  const e = [e0, 1.5, 1].find(x => x <= e0 && fits(x)) || 1;
  const cr = Number.isInteger(e * DPR) ? DPR : 2;
  setRes(cr); cam.s = Math.round(e * cr);
  cam.cx = (FIT.x0 + FIT.x1) / 2;
  cam.cy = FIT.y0 - pad * CR / cam.s + CH / cam.s / 2;                       // top aligned below the toolbar: spare height goes to the street, south
}
// Street: slide the view south to Hunter Street and the Civic stop, at the same scale.
function streetView() { if (narrow()) setRes(DPR); cam.cx = mx(12.5); cam.cy = my(SQ(21.5)); updateZoomLabel(); }   // a phone leaves its Wide canvas; a desktop keeps its scale
// Wide: the office near the top (just under the toolbar) with Hunter Street and BOTH tram tracks below it (round 13, finding 2; the street is squeezed
// in surround.js to make this fit). The scale is the largest whole one (x1, x2, x3, ...) that shows the office and both rails; on a screen too short for x1
// the world is drawn at x1 (x2 at DPR 2) into a canvas that is bigger than the window, which the browser shrinks. A phone draws x1 into a canvas at 1.5 times
// the device ratio: 1170 world px (36 m) across the screen instead of 780.
function wideView() {
  const W = window.innerWidth, H = window.innerHeight;
  if (narrow()) {
    setRes(Math.max(DPR * 1.5, 1170 / W)); cam.s = 1;
    const top = (barBottom() + 12) * CR;                                      // device px from the top of the screen to the office top
    cam.cx = Math.max(CW / 2 / cam.s, Math.min(WORLD.w - CW / 2 / cam.s, mx(12.2)));
    cam.cy = Math.min(WORLD.h - CH / 2 / cam.s, my(-1.6) + (CH / 2 - top) / cam.s);                               // a phone toolbar is tall: the map may start below the top edge (dark band under the toolbar)
  } else {
    const pad = barBottom() + 8, R = my(GEO.island.y1 + 0.8) + 14 - my(-1.6), avail = H - pad - 4, eMax = avail / R;   // world rows: office top to the south rail bed; css rows that are free
    let e = 1; for (const c of [2, 3, 4]) if (c <= eMax) e = c;
    if (eMax < 1) { const s = DPR, cr = Math.min(3, s / eMax); setRes(cr); cam.s = s; }
    else { const cr = DPR; setRes(cr); cam.s = Math.round(e * cr); }
    const top = pad * CR;
    cam.cx = Math.max(CW / 2 / cam.s, Math.min(WORLD.w - CW / 2 / cam.s, mx(12.2)));
    cam.cy = Math.max(CH / 2 / cam.s, Math.min(WORLD.h - CH / 2 / cam.s, my(-1.6) + (CH / 2 - top) / cam.s));
  }
  updateZoomLabel();
}
// A zoom step. Out of an overview (the phone Wide view, or a desktop Fit/Wide drawn into an oversized canvas) the first step goes to the next whole
// css scale in the native canvas: x1.5 -> x2 (+) or x1 (-); the point under the pointer stays put.
function setScale(s, ax = CW / 2, ay = CH / 2) {
  if (CR !== DPR) {
    const eff = cam.s * DPR / CR, up = s > cam.s, wx = cam.cx + (ax - CW / 2) / cam.s, wy = cam.cy + (ay - CH / 2) / cam.s, k = DPR / CR;
    const target = up ? Math.floor(eff + 1e-6) + 1 : Math.ceil(eff - 1e-6) - 1;
    setRes(DPR); cam.s = Math.max(1, Math.min(10, target));
    cam.cx = wx - (ax * k - CW / 2) / cam.s; cam.cy = wy - (ay * k - CH / 2) / cam.s; updateZoomLabel(); return;
  }
  s = Math.max(1, Math.min(10, s | 0)); if (s === cam.s) return;
  const wx = cam.cx + (ax - CW / 2) / cam.s, wy = cam.cy + (ay - CH / 2) / cam.s;
  cam.s = s; cam.cx = wx - (ax - CW / 2) / s; cam.cy = wy - (ay - CH / 2) / s;
  updateZoomLabel();
}
const origin = () => ({ x: Math.round(CW / 2 - cam.cx * cam.s), y: Math.round(CH / 2 - cam.cy * cam.s) });
const toWorld = (px, py) => { const o = origin(); return [(px - o.x) / cam.s, (py - o.y) / cam.s]; };

function draw() {
  if (showPlan && PLAN) PLAN.prepare(sim.t);
  ctx.fillStyle = "#12141c"; ctx.fillRect(0, 0, CW, CH);
  ctx.imageSmoothingEnabled = false;
  const o = origin(), s = cam.s;
  const sx = Math.max(0, Math.floor(-o.x / s)), sy = Math.max(0, Math.floor(-o.y / s));
  const ex = Math.min(WORLD.w, Math.ceil((CW - o.x) / s)), ey = Math.min(WORLD.h, Math.ceil((CH - o.y) / s));
  const blit = (src) => { if (ex > sx && ey > sy) ctx.drawImage(src, sx, sy, ex - sx, ey - sy, o.x + sx * s, o.y + sy * s, (ex - sx) * s, (ey - sy) * s); };
  if (WHOLE) blit(buf); else if (ex > sx && ey > sy) ctx.drawImage(buf, sx - BX, sy - BY, ex - sx, ey - sy, o.x + sx * s, o.y + sy * s, (ex - sx) * s, (ey - sy) * s);
  if (showPlan && PLAN) PLAN.overlay(ctx, o, s, blit);
  placeCard();
}

// ------------------------------------------------------------------ UI
function pxLabel(el, text, fg = "white") { const old = el.querySelector("canvas"); if (old) old.remove(); const c = textCanvas(text, UIS, fg); c.style.width = (c.width / DPR) + "px"; c.style.height = (c.height / DPR) + "px"; c.setAttribute("aria-hidden", "true"); el.appendChild(c); }
const btn = (id, txt) => pxLabel(document.getElementById(id), txt);
btn("zout", "-"); btn("zin", "+"); btn("reset", "FIT"); btn("wide", "WIDE"); btn("street", "STREET"); btn("labels", "LABELS"); btn("pause", "PAUSE"); btn("live", "LIVE"); btn("plan", "REAL PLAN");
function updateZoomLabel() {                                                    // the label shows css px per world px (device-ratio units): x1.5 when the world is drawn at 3 into a 2x canvas
  const z = document.getElementById("zlabel"), eff = Math.round(cam.s * DPR / CR * 10) / 10, t = String(eff);
  pxLabel(z, "ZOOM X" + t, "timber0"); z.setAttribute("aria-label", "Zoom level " + t); document.documentElement.dataset.zoom = t;
}
const setOn = (id, on) => { const el = document.getElementById(id); el.classList.toggle("on", on); if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed", on ? "true" : "false"); };
setOn("labels", showLabels); setOn("plan", showPlan);
// REAL PLAN is a check tool, not a visitor control: its button shows only with ?dev=1 or ?plan=1 (the toggle itself stays in the code).
document.getElementById("plan").hidden = !PLAN;
document.getElementById("zin").onclick = () => { userMoved = true; layoutBar(); setScale(cam.s + 1); };
document.getElementById("zout").onclick = () => { userMoved = true; layoutBar(); setScale(cam.s - 1); };
document.getElementById("street").onclick = () => { userMoved = true; layoutBar(); streetView(); };
document.getElementById("wide").onclick = () => { userMoved = true; layoutBar(); wideView(); };
document.getElementById("reset").onclick = () => { userMoved = false; fit(); updateZoomLabel(); layoutBar(); };
document.getElementById("labels").onclick = () => { showLabels = !showLabels; setOn("labels", showLabels); };
// PAUSE (finding 5). To remove it: delete this line, the #pause button in index.html, btn("pause") above, "pause" in the id list below, and `paused` in loop().
document.getElementById("pause").onclick = () => { paused = !paused; setOn("pause", paused); if (paused && live) { live = false; setOn("live", false); } };   // a paused clock is no longer the real time
document.getElementById("plan").onclick = () => { if (PLAN) { showPlan = !showPlan; setOn("plan", showPlan); } };
for (const id of ["zout", "zin", "reset", "wide", "street", "labels", "pause", "live", "plan"]) document.getElementById(id).addEventListener("pointerdown", e => e.stopPropagation());

// ------------------------------------------------------------------ input: mouse, touch (1 finger pans, 2 fingers pinch, tap shows a card), keyboard
const ptrs = new Map();
let drag = null, pinch = null, wheelAcc = 0, wasPinch = false;
const clampCam = () => { cam.cx = Math.max(-40, Math.min(WORLD.w + 40, cam.cx)); cam.cy = Math.max(-40, Math.min(WORLD.h + 40, cam.cy)); };
const startDrag = (p, pt) => { drag = { x: p.x, y: p.y, cx: cam.cx, cy: cam.cy, moved: false, pt }; };
view.addEventListener("pointerdown", (e) => {
  userMoved = true; layoutBar();
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { view.setPointerCapture(e.pointerId); } catch (_) { /* a pointer that is already gone */ }
  view.classList.add("drag");
  if (ptrs.size === 1) { wasPinch = false; startDrag(ptrs.get(e.pointerId), e.pointerType); }
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: cam.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null; wasPinch = true; }
});
view.addEventListener("pointermove", (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p) {
    const [x,y] = toWorld(e.clientX*CR,e.clientY*CR);
    const person = sim.hit(x,y);
    hovered = !person && things.hit(x,y,1);
    view.classList.toggle("hot", !!(person || hovered));
    return;
  } p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mxp = (a.x + b.x) / 2, myp = (a.y + b.y) / 2;
    cam.cx -= (mxp - pinch.mx) * CR / cam.s; cam.cy -= (myp - pinch.my) * CR / cam.s; pinch.mx = mxp; pinch.my = myp;   // the midpoint pans
    setScale(Math.round(pinch.s0 * d / pinch.d0), mxp * CR, myp * CR);                                                      // the spread zooms, in whole steps
    clampCam(); return;
  }
  if (!drag) return;
  const dx = (p.x - drag.x) * CR, dy = (p.y - drag.y) * CR;
  if (Math.abs(dx) + Math.abs(dy) > (drag.pt === "touch" ? 8 : 4) * CR) drag.moved = true;
  cam.cx = drag.cx - dx / cam.s; cam.cy = drag.cy - dy / cam.s; clampCam();
});
view.addEventListener("pointerleave", () => { hovered = null; view.classList.remove("hot"); });
const endPtr = (e) => {
  if (!ptrs.delete(e.pointerId)) return;
  if (e.type === "pointerup" && drag && !drag.moved && !wasPinch) {
    const [wx, wy] = toWorld(e.clientX * CR, e.clientY * CR), p = sim.hit(wx, wy, e.pointerType === "touch" ? 6 : 0);   // a finger gets a bigger target
    selected = p; showCard(p);
    if (!p) {
      const target = things.hit(wx,wy,e.pointerType === "touch" ? 7 : 1);
      if (target) things.activate(target,sim.t);
    }
  }
  if (ptrs.size < 2) pinch = null;
  if (ptrs.size === 1) { startDrag([...ptrs.values()][0], "touch"); drag.moved = true; }
  else if (ptrs.size === 0) { drag = null; view.classList.remove("drag"); }
};
view.addEventListener("pointerup", endPtr); view.addEventListener("pointercancel", endPtr);
view.addEventListener("wheel", (e) => {
  e.preventDefault(); userMoved = true; layoutBar(); wheelAcc += e.deltaY;
  if (Math.abs(wheelAcc) >= 50) { setScale(cam.s + (wheelAcc < 0 ? 1 : -1), e.clientX * CR, e.clientY * CR); wheelAcc = 0; }
}, { passive: false });
// Keyboard: arrow keys pan, + and - zoom, 0 fits, Escape closes the card. Tab moves through the toolbar, the map, then the 6 people.
const KEY_STEP = 48;   // css px per key press
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement && e.key !== "Escape") return;     // the time slider keeps its own keys
  const k = e.key, pan = (dx, dy) => { userMoved = true; layoutBar(); cam.cx += dx * CR / cam.s; cam.cy += dy * CR / cam.s; clampCam(); };
  let used = true;
  if (k === "ArrowLeft") pan(-KEY_STEP, 0); else if (k === "ArrowRight") pan(KEY_STEP, 0); else if (k === "ArrowUp") pan(0, -KEY_STEP); else if (k === "ArrowDown") pan(0, KEY_STEP);
  else if (k === "+" || k === "=" || k === "Add") { userMoved = true; layoutBar(); setScale(cam.s + 1); }
  else if (k === "-" || k === "_" || k === "Subtract") { userMoved = true; layoutBar(); setScale(cam.s - 1); }
  else if (k === "0") { userMoved = false; fit(); updateZoomLabel(); layoutBar(); }
  else if (k === "Escape") { selected = null; showCard(null); }
  else used = false;
  if (used) e.preventDefault();
});
const card = document.getElementById("card");
function showCard(p) {
  card.replaceChildren();
  if (!p) { card.style.display = "none"; return; }
  const US = UI, add = (txt, col) => { const c = textCanvas(txt, US, col); c.style.width = c.width / DPR + "px"; c.style.height = c.height / DPR + "px"; card.appendChild(c); };
  add(p.def.full.toUpperCase().replace(/"/g, "'"), "white"); add(p.def.role.toUpperCase(), "timber0"); add("NOW: " + nowText(p), "grey0");
  card.setAttribute("aria-label", srText(p)); card.style.display = "block";
}
const NOW = { fridge: "AT THE FRIDGE", microwave: "USING THE MICROWAVE", printer: "PRINTING A PAGE", dumbbell: "LIFTING DUMBBELLS", kettlebell: "SWINGING A KETTLEBELL", rings: "ON THE RINGS", desk: "AT THEIR DESK", reception: "AT RECEPTION", coffee: "MAKING COFFEE", kitchen: "KITCHEN BREAK", egg: "IN AN EGG CHAIR", lounge: "IN THE LOUNGE", backend: "IN THE BACKEND", audience: "WATCHING THE STAGE", stage: "ON THE STAGE", foyer: "IN THE FOYER", centre: "STRETCHING LEGS", pod: "IN THE POD" };
const NOW_TO = { fridge: "THE FRIDGE", microwave: "THE MICROWAVE", printer: "THE PRINTER", dumbbell: "THE DUMBBELLS", kettlebell: "THE KETTLEBELLS", rings: "THE RINGS", desk: "THEIR DESK", reception: "RECEPTION", coffee: "THE COFFEE MACHINE", kitchen: "THE KITCHEN", egg: "AN EGG CHAIR", lounge: "THE LOUNGE", backend: "THE BACKEND", audience: "THE AUDIENCE", stage: "THE STAGE", foyer: "THE FOYER", centre: "THE MIDDLE OF THE OFFICE", pod: "THE POD" };
// The place comes from the spot the person is at (or walking to), so the card never contradicts the map; p.act is only the schedule word.
const placeAct = (p) => actOfSpot(p.spot) || p.act;
// The day state comes first (lunch, home, break); the real bathroom is never named on a card. Then the place the person is at (placeAct).
const AWAY_CARD = { pre: "NOT IN YET", gone: "GONE HOME", break: "ON A BREAK", lunchout: "OUT FOR LUNCH" };
const AWAY_SR = { pre: "not in yet", gone: "gone home", break: "on a break", lunchout: "out for lunch" };
function dayText(p) {                                                           // [CARD TEXT, sentence] or null
  if (p.carry) {
    const text = p.carry === "cup" ? "carrying a cup" : "carrying a printout";
    return [text.toUpperCase(), text];
  }
  if (p.script?.kind === "visit") {
    if (p.state !== "walk") {
      const text = ({ 20: "giving a talk", 18: "clapping", 24: "meeting in the pod", 25: "meeting in the pod" })[p.spot];
      if (text) return [text.toUpperCase(), text];
    }
    const act = placeAct(p), text = p.state === "walk" ? "WALKING TO " + NOW_TO[act] : NOW[act];
    return [text, text.toLowerCase()];
  }
  if (!sim.cal) return null;
  if (p.state === "away") return [AWAY_CARD[p.awayWhy] || "AWAY", AWAY_SR[p.awayWhy] || "away"];
  const k = p.script && p.script.kind, st = p.script && p.script.steps[p.script.i], seated = p.state !== "walk";
  if (k === "arrive") return ["ARRIVING FOR WORK", "arriving for work"];
  if (k === "leave") return ["HEADING HOME", "heading home"];
  if (k === "break") return ["ON A BREAK", "on a break"];
  if (k === "lunch") {
    if (p.lunch || (st && st.k === "stay")) return seated ? ["EATING LUNCH", "eating lunch"] : ["GOING TO LUNCH", "going to lunch"];
    if (!seated && p.script && p.script.i <= 1) return ["GOING TO LUNCH", "going to lunch"];
    return seated ? ["EATING LUNCH", "eating lunch"] : ["BACK TO THEIR DESK", "walking back to their desk"];
  }
  return null;
}
const nowText = (p) => { const d = dayText(p); if (d) return d[0]; return p.state === "walk" ? "WALKING TO " + (NOW_TO[placeAct(p)] || "A SPOT") : (NOW[placeAct(p)] || "WORKING"); };
// Text for the screen-reader list and the card: "Hark, Software Engineer I, at the desks".
const SR_AT = { desk: "at their desk", reception: "at reception", coffee: "at the coffee machine", kitchen: "in the kitchen", egg: "in an egg chair", lounge: "in the lounge", backend: "in The Backend", audience: "in the audience", stage: "on the stage", foyer: "in the foyer", centre: "in the middle of the office", pod: "in the pod" };
const SR_TO = { desk: "their desk", reception: "reception", coffee: "the coffee machine", kitchen: "the kitchen", egg: "an egg chair", lounge: "the lounge", backend: "The Backend", audience: "the audience", stage: "the stage", foyer: "the foyer", centre: "the middle of the office", pod: "the pod" };
const srText = (p) => { const d = dayText(p); return p.def.name + ", " + p.def.role + ", " + (d ? d[1] : p.state === "walk" ? "walking to " + (SR_TO[placeAct(p)] || "another place") : (SR_AT[placeAct(p)] || "working")); };
const whoList = document.getElementById("who"), whoBtns = [];
sim.people.forEach((p, i) => {
  const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.tabIndex = 0; li.appendChild(b); whoList.appendChild(li); whoBtns.push(b);
  b.addEventListener("focus", () => { selected = p; kbFocus = p; revealPerson(p); showCard(p); });                  // Tab to a person: show their card and a focus ring on the map
  b.addEventListener("blur", () => { if (kbFocus === p) kbFocus = null; });
  b.addEventListener("click", () => { selected = p; revealPerson(p); showCard(p); });
});
for (const thing of things.list) {
  const li = document.createElement("li"), button = document.createElement("button");
  button.type = "button"; button.textContent = thing.label;
  li.appendChild(button); document.getElementById("objects").appendChild(li);
  button.addEventListener("focus", () => {
    selected = null; showCard(null); hovered = null; objectFocus = thing; revealBox(thing);
  });
  button.addEventListener("blur", () => { objectFocus = null; });
  button.addEventListener("click", () => { revealBox(thing); things.activate(thing,sim.t); });
}
// Person focus (Tab to a name in the list, or click it): if the person is under the toolbar or the title, or near an edge, pan so they stand in the clear part
// of the screen, below the toolbar, with room for the card. A person already in the clear area does not move the camera.
function revealPerson(p) {
  if (p.state === "away") return;                                               // out of sight: nothing to pan to
  revealBox(sim.box(p, sim.t));
}
function revealBox(b) {
  const o = origin(), s = cam.s, W = window.innerWidth, H = window.innerHeight;
  const bx = b.x + b.w / 2, by = b.y + b.h / 2, x = (o.x + bx * s) / CR, y = (o.y + by * s) / CR;
  const top = Math.max(...["bar", "title"].map(id => document.getElementById(id).getBoundingClientRect().bottom)) + 24, m = 70;
  if (x > m && x < W - m && y > top + 50 && y < H - m) return;
  userMoved = true; layoutBar();
  cam.cx = bx - (W / 2 * CR - CW / 2) / s; cam.cy = by - (((top + H) / 2) * CR - CH / 2) / s; clampCam(); introPan = null;
}
let whoNext = 0;
function updateWho(force) {                                                                         // the live region changes at most every 4 s
  const now = performance.now(); if (!force && now < whoNext) return; whoNext = now + 4000;
  sim.people.forEach((p, i) => { const txt = srText(p); if (whoBtns[i].textContent !== txt) whoBtns[i].textContent = txt; });
}
let cardTick = 0;
// The card goes in clear space beside the person (above, below, right, left; first free spot), with a small pointer to them.
const ptr = document.getElementById("ptr");
// Pointer from the card edge to the person: a 1-pixel stem and an arrow head, drawn with fillRect. len = pointer length in pixels (2 css px each).
function pointer(dir, len) {
  const c = document.createElement("canvas"), n = 4, x = c.getContext("2d"), L = Math.max(n + 2, len);
  const vert = dir === "up" || dir === "down";
  c.width = vert ? n * 2 + 1 : L; c.height = vert ? L : n * 2 + 1;
  x.fillStyle = "#d63a2a";
  for (let j = 0; j <= n; j++) {
    const w = (n - j) * 2 + 1, o = j;                                  // head row j: width w, starting at offset o
    if (dir === "down") x.fillRect(o, L - n - 1 + j, w, 1);
    else if (dir === "up") x.fillRect(n - j, j, j * 2 + 1, 1);
    else if (dir === "right") x.fillRect(L - n - 1 + j, o, 1, w);
    else x.fillRect(n - j, o, 1, w);
  }
  if (dir === "down") x.fillRect(n, 0, 1, L - n - 1); else if (dir === "up") x.fillRect(n, n + 1, 1, L - n - 1);
  else if (dir === "right") x.fillRect(0, n, L - n - 1, 1); else x.fillRect(n + 1, n, L - n - 1, 1);
  return c;
}
function placeCard() {
  if (!selected || card.style.display === "none") { ptr.style.display = "none"; return; }
  if (selected.state === "away") { ptr.style.display = "none"; card.style.left = Math.max(6, Math.round((window.innerWidth - card.offsetWidth) / 2)) + "px"; card.style.top = Math.max(6, window.innerHeight - card.offsetHeight - 70) + "px"; if (++cardTick % 45 === 0) showCard(selected); return; }
  const o = origin(), s = cam.s, b = sim.box(selected, sim.t);
  const px0 = (o.x + b.x * s) / CR, py0 = (o.y + b.y * s) / CR, pw = b.w * s / CR, ph = b.h * s / CR;   // person, css px
  const cw = card.offsetWidth, ch = card.offsetHeight, gap = 12, W = window.innerWidth, H = window.innerHeight;
  const others = sim.people.filter(p => p !== selected).map(p => { const q = sim.box(p, sim.t); return { x: (o.x + q.x * s) / CR, y: (o.y + q.y * s) / CR, w: q.w * s / CR, h: q.h * s / CR }; });
  const ui = [...document.querySelectorAll("#title, #bar")].map(e => e.getBoundingClientRect());
  const hit = (a, r) => a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + r.h && a.y + a.h > r.y;
  const cx = px0 + pw / 2, cy = py0 + ph / 2;
  // Candidate spots in 2 rings: next to the person, and one card-size farther out (a longer pointer). The score counts furniture, walls,
  // non-floor, visible sprites, plant canopies and name tags under the card, so it lands on open floor.
  const cands = [];
  for (const ring of [0, 0.45, 1, 1.45]) for (const [dir, ex, ey] of [["down", 0, -1], ["up", 0, 1], ["left", 1, 0], ["right", -1, 0], ["down", 1, -1], ["down", -1, -1], ["up", 1, 1], ["up", -1, 1]]) {
    const gx = gap + ring * cw * 0.8, gy = gap + ring * (ch + 10);
    const x = ex === 0 ? cx - cw / 2 : ex > 0 ? px0 + pw + gx + (ey ? -cw * 0.1 : 0) : px0 - cw - gx + (ey ? cw * 0.1 : 0);
    const y = ey === 0 ? cy - ch / 2 : ey < 0 ? py0 - ch - gy : py0 + ph + gy;
    cands.push({ dir, ring, x: Math.max(6, Math.min(W - cw - 6, x)), y: Math.max(6, Math.min(H - ch - 6, y)) });
  }
  let pick = cands[0], best = 1e12;
  for (const c of cands) {
    const r = { x: c.x, y: c.y, w: cw, h: ch };
    let cost = c.ring * 8;
    const vert = c.dir === "up" || c.dir === "down";
    if (vert ? (cx < c.x + 10 || cx > c.x + cw - 10) : (cy < c.y + 10 || cy > c.y + ch - 10)) cost += 100000;     // the pointer must reach the person
    if (others.some(q => hit(r, q))) cost += 100000;
    if (ui.some(q => hit(r, { x: q.x, y: q.y, w: q.width, h: q.height }))) cost += 100000;
    if (hit(r, { x: px0, y: py0, w: pw, h: ph })) cost += 100000;
    for (let yy = r.y; yy < r.y + ch; yy += 8) for (let xx = r.x; xx < r.x + cw; xx += 8) {       // sample the world under the card
      const wx = (xx * CR - o.x) / s, wy = (yy * CR - o.y) / s;
      if (scene.nav.blocked(wx, wy) || scene.spriteRects.some(q => wx >= q.x && wx < q.x + q.w && wy >= q.y && wy < q.y + q.h)) cost += 1;
      if (lastTags.some(tg => wx >= tg.x && wx < tg.x + tg.w && wy >= tg.y && wy < tg.y + tg.h)) cost += 3;
    }
    if (cost < best) { best = cost; pick = c; }
  }
  card.style.left = Math.round(pick.x) + "px"; card.style.top = Math.round(pick.y) + "px";
  // pointer: from the card edge to the person's bounds
  const k = 2; let pw2, ph2, ax, ay;
  if (pick.dir === "down" || pick.dir === "up") {
    const len = pick.dir === "down" ? py0 - (pick.y + ch) : pick.y - (py0 + ph), pc = pointer(pick.dir, Math.round(Math.max(10, len) / k));
    ptr.width = pc.width; ptr.height = pc.height; ptr.getContext("2d").drawImage(pc, 0, 0); pw2 = pc.width * k; ph2 = pc.height * k;
    ax = Math.max(pick.x + 6, Math.min(pick.x + cw - pw2 - 6, cx - pw2 / 2)); ay = pick.dir === "down" ? pick.y + ch : py0 + ph;
  } else {
    const len = pick.dir === "left" ? pick.x - (px0 + pw) : px0 - (pick.x + cw), pc = pointer(pick.dir, Math.round(Math.max(10, len) / k));
    ptr.width = pc.width; ptr.height = pc.height; ptr.getContext("2d").drawImage(pc, 0, 0); pw2 = pc.width * k; ph2 = pc.height * k;
    ay = Math.max(pick.y + 6, Math.min(pick.y + ch - ph2 - 6, cy - ph2 / 2)); ax = pick.dir === "left" ? px0 + pw : pick.x + cw;
  }
  ptr.style.width = pw2 + "px"; ptr.style.height = ph2 + "px"; ptr.style.display = "block";
  ptr.style.left = Math.round(ax) + "px"; ptr.style.top = Math.round(ay) + "px";
  if (++cardTick % 45 === 0) showCard(selected);   // refresh the "now" line
}

// ------------------------------------------------------------------ main loop
resize(); fit();
if (q.has("zoom")) { setRes(DPR); cam.s = Math.max(1, Math.min(10, parseInt(q.get("zoom")) | 0)); }   // a debug zoom is always at the device ratio
if (q.has("focus")) { const [fx, fy] = q.get("focus").split(",").map(parseFloat); cam.cx = ORG.x + fx * M; cam.cy = ORG.y + fy * M; }
updateZoomLabel(); if (selected) showCard(selected);
let userMoved = q.has("zoom") || q.has("focus");
// ------------------------------------------------------------------ the office day: clock plate, time control, LIVE, CLOSED plate (round 14)
const clockEl = document.getElementById("clock"), todEl = document.getElementById("tod"), liveBtn = document.getElementById("live"), closedEl = document.getElementById("closed");
setOn("live", live);
let lastLabel = "", lastClosed = null, todTimer = 0;
function applyClock(abs) {                                                      // look at a time: everybody goes where they belong at that time (sim.placeAt)
  things.clear();
  sim.reduced = REDUCED; if (sim.cal) sim.placeAt(abs); else sim.enableDay(abs);
  introPan = null; lastLabel = ""; if (selected) showCard(selected); updateWho(true); updateDayUI();
}
function updateDayUI() {
  const abs = dayAbs(), label = clockLabel(abs), open = isOpenAt(abs), txt = open ? "" : closedText(abs);
  if (label !== lastLabel) {
    lastLabel = label; pxLabel(clockEl, label); clockEl.setAttribute("aria-label", "Newcastle time " + label);
    const min = Math.floor(splitAbs(abs).sec / 300) * 5; if (document.activeElement !== todEl) todEl.value = String(min); todEl.setAttribute("aria-valuetext", label);
  }
  if (txt !== lastClosed) { lastClosed = txt; closedEl.hidden = !txt; if (txt) pxLabel(closedEl, txt, "timber0"); }
  if (live && sim.cal && !paused && Math.abs(sim.now() - realClock()) > 45) applyClock(realClock());   // the page was in the background, or the loop ran slowly: catch up
}
todEl.addEventListener("input", () => {                                         // while the control is dragged the view follows about every 120 ms (each jump runs 100 s of the sim)
  live = false; setOn("live", false);
  if (!todTimer) todTimer = setTimeout(() => { todTimer = 0; const cur = splitAbs(dayAbs()); applyClock(absOf(cur.dayNo, (+todEl.value) * 60)); }, 120);
});
liveBtn.onclick = () => { live = true; setOn("live", true); paused = false; setOn("pause", false); applyClock(realClock()); };
// Toolbar: always one row on a desktop; Fit and Wide start the map below it (barBottom()).
function layoutBar() { document.getElementById("bar").style.maxWidth = ""; }   // the toolbar is one row on a desktop (round 13): Fit and Wide start the office below it
layoutBar();
window.addEventListener("resize", () => { resize(); if (!userMoved) { fit(); updateZoomLabel(); } layoutBar(); });
// The hint for a new visitor: it stays until the visitor moves or zooms the map, or for 20 s.
{ const hint = document.getElementById("hint"), touch = matchMedia("(pointer: coarse)").matches;
  if (!userMoved && !frozen && !chk && !FILM) {
    pxLabel(hint.querySelector("#hintText"), touch ? (narrow() ? "DRAG TO MOVE, PINCH TO ZOOM" : "DRAG TO LOOK AROUND, PINCH TO ZOOM") : "DRAG TO LOOK AROUND, SCROLL TO ZOOM", "white");
    const h = hint.querySelector("#hand").getContext("2d"); h.fillStyle = "#1a1b22"; h.fillRect(3, 0, 4, 7); h.fillRect(0, 5, 13, 8); h.fillRect(2, 12, 10, 3); h.fillStyle = "#f2f2ee"; h.fillRect(4, 1, 2, 8); h.fillRect(1, 6, 1, 3); h.fillRect(2, 7, 1, 4); h.fillRect(3, 8, 9, 5); h.fillRect(7, 6, 1, 3); h.fillRect(9, 6, 1, 3); h.fillRect(11, 7, 1, 3); h.fillRect(3, 12, 8, 2);
    hint.hidden = false; const t0 = performance.now(), iv = setInterval(() => { if (userMoved || performance.now() - t0 > 20000) { clearInterval(iv); hint.hidden = true; } }, 150);
  } }
let last = performance.now(), acc = 0, rafId = 0;
// One frame = one sim update, one world render, one blit. Nothing else runs here. The loop stops while the tab is hidden.
const PARTS = { sim: 0, render: 0, blit: 0 };
function frameStep() {
  sim.reduced = REDUCED;
  const a = performance.now();
  sim.step(1 / 30); if (chk) chk.checkWalkers();
  const b = performance.now(); renderWorld(sim.t); const c = performance.now(); draw();
  PARTS.sim = +(b - a).toFixed(1); PARTS.render = +(c - b).toFixed(1); PARTS.blit = +(performance.now() - c).toFixed(1);
}
// First pan (finding 8): on a desktop Fit view that cannot show the street, 1.5 s after the first frame the camera glides south to the tram stop (2.4 s), waits
// 1.4 s, and glides back to Fit. Any input cancels it. Reduced motion, ?shot, ?check and the other debug modes, ?t, ?zoom, ?focus and phones skip it.
// To remove it: delete this block, `introPan` in revealPerson() and loop(), and the startIntroPan() call before startLoop().
function startIntroPan() {
  if (REDUCED || frozen || DEBUG || narrow() || userMoved || q.has("t")) return;
  const y0 = cam.cy, y1 = my(20.9) - CH / cam.s / 2;                           // the south edge of the view lands at plan y 20.9: the north rail and the stop
  if (!(y1 > y0 + 40)) return;                                                // the street is already on screen
  introPan = { t0: performance.now() + 1500, y0, y1 };
}
function stepIntroPan(now) {
  const a = introPan, t = (now - a.t0) / 1000, D = 2.4, HOLD = 1.4, ease = (u) => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  if (t < 0) return;
  if (t >= 2 * D + HOLD) { cam.cy = a.y0; introPan = null; return; }
  const u = t < D ? ease(t / D) : t < D + HOLD ? 1 : 1 - ease((t - D - HOLD) / D);
  cam.cy = Math.round(a.y0 + (a.y1 - a.y0) * u);
}
for (const ev of ["pointerdown", "wheel", "keydown", "touchstart"]) window.addEventListener(ev, () => { if (introPan && performance.now() > introPan.t0) { userMoved = true; layoutBar(); } introPan = null; }, { capture: true, passive: true });
let lastRender = 0, lastDayUI = 0;
function loop(now) {
  rafId = 0;
  if (document.hidden) return;                                  // paused: visibilitychange restarts the loop
  if (now - lastRender < 30 && !frozen) { rafId = requestAnimationFrame(loop); return; }   // render at about 30 frames a second (the sim steps at 30 Hz): half the work on a 60 Hz screen
  lastRender = now;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const t0 = performance.now();
  try {
    sim.reduced = REDUCED; if (introPan) stepIntroPan(now);
    if (!frozen && !paused) { acc += dt; while (acc >= 1 / 30) { sim.step(1 / 30); if (chk) chk.checkWalkers(); acc -= 1 / 30; } }
    renderWorld(sim.t);
    draw(); updateWho(false); if (now - lastDayUI > 500) { lastDayUI = now; updateDayUI(); }
  } catch (e) { if (chk) chk.frameError(e); else console.error(e); }
  if (chk) chk.frameDone(performance.now() - t0);
  rafId = requestAnimationFrame(loop);
}
function startLoop() { if (!rafId && !document.hidden) { last = performance.now(); rafId = requestAnimationFrame(loop); } }
document.addEventListener("visibilitychange", () => { if (FILM) return; if (document.hidden) { if (rafId) cancelAnimationFrame(rafId); rafId = 0; } else startLoop(); });
// Once, outside the loop: first render, the screen-reader list, and (only with ?check) the palette and route report.
// A car turns into Civic Lane only when nobody is on the footpath there (street people are known ahead of time; office people too)
{ const a = mx(25.1), b = mx(29), y0 = my(14.5), y1 = my(16.7), on = (x, y) => x > a && x < b && y > y0 && y < y1;
  setCrossingCheck((t) => { const st = sim.cal ? t - sim.cal.base : t; return !sim.riders(st).some(r => on(r.x, r.y)) && !sim.people.some(p => p.outside && p.x > mx(22) && p.x < mx(31)); }); }
await warmCrowd(tick);
try { sim.reduced = REDUCED; await tick(); renderWorld(sim.t); await tick(); draw(); await tick(); updateWho(true); performance.mark("boot:first"); updateDayUI(); document.documentElement.dataset.ready = "1"; if (chk) { BOOT.first = performance.now() - BOOT.t0; chk.start({ boot: BOOT, g, frameStep, parts: () => ({ ...PARTS }), view: () => ({ cw: CW, ch: CH, dpr: DPR, scale: cam.s }) }); chk.afterFirstRender(); } }
catch (e) { if (chk) chk.initError(e); throw e; }
/* startIntroPan(); off: it hid the kitchen for 6 s on load */ if (!FILM) startLoop();
// The launch film (?film=1, this computer only): tools/film/capture.mjs calls these, then takes 1 screenshot per frame.
if (FILM) window.__film = {
  frame(steps = 1) { for (let i = 0; i < steps; i++) sim.step(1 / 30); renderWorld(sim.t); draw(); updateDayUI(); },
  view(name) { userMoved = true; if (name === "street") streetView(); else if (name === "wide") wideView(); else { userMoved = false; fit(); } updateZoomLabel(); },
  cam(xm, ym, s) { setRes(DPR); if (s) cam.s = s; cam.cx = ORG.x + xm * M; cam.cy = ORG.y + ym * M; userMoved = true; updateZoomLabel(); },
  pan(dxm, dym) { cam.cx += dxm * M; cam.cy += dym * M; },
  camNow: () => ({ x: (cam.cx - ORG.x) / M, y: (cam.cy - ORG.y) / M, s: cam.s }),
  tap(first) { selected = first ? sim.people.find(p => p.def.full.toLowerCase().startsWith(first.toLowerCase())) || null : null; showCard(selected); },
  personAt(first) { const p = sim.people.find(p => p.def.full.toLowerCase().startsWith(first.toLowerCase())); if (!p) return null; const b = sim.box(p, sim.t), o = origin(); return { x: (o.x + (b.x + b.w / 2) * cam.s) / CR, y: (o.y + (b.y + b.h / 2) * cam.s) / CR, state: p.state }; },
  people: () => sim.people.map(p => p.def.full),
  ui(on) { for (const id of ["bar", "title", "daybox", "credit", "closed", "hint"]) document.getElementById(id).style.visibility = on ? "" : "hidden"; },
  clock: () => clockLabel(dayAbs()),
  scan(from, secs, every = 1) { const out = []; for (let i = 0; i <= secs / every; i++) { const t = from + i * every, tc = sim.tramClock(t); const sir = vehicles(tc).filter(v => v.siren && v.x > mx(-5) && v.x < mx(40)); const tr = sim.trams(t).filter(r => r.standing); if (sir.length || tr.length) out.push({ dt: i * every, sir: sir.map(v => v.kind + ":" + v.dir), tr: tr.map(r => r.east ? "E" : "W") }); } return out; },
  probe() { const tc = sim.tramClock(sim.t); return { t: sim.t, trams: sim.trams(sim.t).map(tr => ({ east: tr.east, x: tr.x, standing: !!tr.standing })), sirens: vehicles(tc).filter(v => v.siren).map(v => ({ kind: v.kind, x: v.x, dir: v.dir })) }; },
};
