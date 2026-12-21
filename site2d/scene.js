// Assembles the static world and the sorted drawables from the layout data.
import { C } from "./palette.js";
import { Pen } from "./gfx.js";
import { OFFICE, BACK, T, M, ORG, WORLD, mx, my } from "./data.js";
import { expandProps, buildSpots, inProp } from "./layout.js";
import { Nav } from "./nav.js";
import { buildProp, shear, PROPS } from "./props.js";
import { bakeFloor, bakeWalls, glassV, glassH, streetGlass, STREET } from "./world.js";
import { SQ, GEO } from "./surround.js";
import { appliance, drawScreen, drawLed, drawSteam } from "./fx.js";
import { drawText, drawPlate, textWidth } from "./font.js";

const SLICED = { "kitchen-bench": 14, "kitchen-island": 12, "merch-rack": 10, desk: 9, drawer: 9 };     // prop -> height used to slice for sorting

export async function buildScene(tick = async () => {}) {
  const T0 = performance.now(), marks = [], mark = (n) => { marks.push([n, Math.round(performance.now() - T0)]); performance.mark("scene:" + n); };
  const props = expandProps();
  for (const p of props) { p.px = mx(p.x); p.py = my(p.y); p.pw = mx(p.x + p.w) - p.px; p.pd = my(p.y + p.d) - p.py; }
  // coffee machine and sink are baked into the bench they stand on
  const bench = props.find(p => p.type === "kitchen-bench");
  bench.items = props.filter(p => p.type === "coffee" || p.type === "sink").map(p => ({ type: p.type, dx: p.px - bench.px, dy: p.py - bench.py, w: p.pw, d: p.pd }));
  bench.ex = { items: bench.items };
  const draw = props.filter(p => p.type !== "coffee" && p.type !== "sink");
  const spots = buildSpots(props);
  mark("props+spots");
  const nav = await Nav.create(props, tick); mark("nav");
  for (const s of spots) if (s.prop && s.prop.type === "booth-pod") s.own = nav.solids.find(o => o.part && o.part.startsWith("bench") && inProp(o, s.x, s.y)) || null;   // the bench cushion a pod seat sits on
  await tick();
  const floor = await bakeFloor(draw, tick); mark("floor");
  await tick();
  await bakeWalls(floor, tick); mark("walls");
  await tick();

  const drawables = [], stats = { sprites: 0, byType: {} };
  const decals = [];                               // lettering on glass: name tags keep clear of it
  const spriteRects = [];                          // visible sprite bounds of props (plant canopies, tall units), for the card placement
  const door = { open: 0 };                       // entrance door state, set by the sim (0 closed .. 1 open)
  const add = (d) => { drawables.push(d); stats.sprites++; };   // d.dyn: animated or moving, never baked; d.rect: its screen box (for dyn items)

  const use = {};
  let propN = 0;
  for (const p of draw) {
    if (++propN % 8 === 0) await tick();                              // build the prop sprites in slices
    stats.byType[p.type] = (stats.byType[p.type] || 0) + 1;
    if (!PROPS[p.type] || ["exit-sign", "monkey-rings", "stage-platform"].includes(p.type)) continue;
    let b, sx, sy;
    if (p.rot) { // the angled worktop unit: 4 flat segments that step down along the back wall (no column shear)
      const rad = p.rot * Math.PI / 180, N = 4, total = p.w * M * Math.cos(rad), segW = Math.round(total / N), drop = Math.round(segW * Math.tan(rad));
      const cx = mx(p.x + p.w / 2), cy = my(p.y + p.d / 2);
      for (let i = 0; i < N; i++) {
        const top = cy + Math.round((i - (N - 1) / 2) * drop) - (p.pd >> 1), left = Math.round(cx - total / 2 + i * segW);
        const q = { ...p, rot: 0, pw: segW + (i < N - 1 ? 1 : 0), pd: p.pd, n: (p.n || 0) * 4 + i };
        const f = buildProp(q), px0 = left - f.ox, py0 = top - f.oy, kk = top + p.pd;
        stats.sprites++;
        drawables.push({ key: kk, dyn: f.O.screens.length > 0, rect: { x: px0, y: py0, w: f.sw, h: f.sh }, draw(g, t) { g.drawImage(f.frames[0].cv, px0, py0); for (const sc of f.O.screens) drawScreen(g, px0 + sc.x, py0 + sc.y, sc, t); } });
      }
      p.pw = Math.round(total); p.py = cy - (p.pd >> 1); p.px = Math.round(cx - total / 2);
      continue;
    } else { b = buildProp(p); if (b) { sx = p.px - b.ox; sy = p.py - b.oy; } }
    if (!b) continue;
    spriteRects.push({ x: sx, y: sy, w: b.sw, h: b.sh });
    const key = PROPS[p.type].keyTop ? p.py + 2 : p.py + p.pd;      // the pod base sorts by its top edge, its near wall by its bottom
    const fr = b.frames;
    const O = b.O;
    const dynamic = (g, t) => {
      for (const s of O.screens) drawScreen(g, sx + s.x, sy + s.y, s, t);
      for (const l of O.leds) drawLed(g, sx, sy, l, t);
      if (hasAppliance) appliance(g, p, use);
      if (O.steam) drawSteam(g, sx + O.steam.x, sy + O.steam.y, t);
    };
    const hasAppliance = ["fridge", "oven-tower", "drawer", "kitchen-bench"].includes(p.type);
    const hasDyn = O.screens.length || O.leds.length || O.steam || hasAppliance;
    const sliceH = SLICED[p.type];
    if (sliceH && p.pd > 20) {
      const topRows = b.oy - sliceH;                  // sprite row of the top-face start
      const n = Math.ceil(p.pd / 16);
      for (let k = 0; k < n; k++) {
        const a = k * 16, e = Math.min(p.pd, a + 16);
        const r0 = k === 0 ? 0 : topRows + a, r1 = k === n - 1 ? b.sh : topRows + e;
        add({ key: p.py + e, y: p.py + e, dyn: k === n - 1 && !!hasDyn, rect: { x: sx, y: hasDyn ? sy : sy + r0, w: b.sw, h: hasDyn ? b.sh : r1 - r0 }, draw(g, t) { g.drawImage(fr[0].cv, 0, r0, b.sw, r1 - r0, sx, sy + r0, b.sw, r1 - r0); if (k === n - 1 && hasDyn) dynamic(g, t); } });
      }
      continue;
    }
    const weight = (p.type === "dumbbell" && p.n < 2) || (p.type === "kettlebell" && p.n === 0);
    add({ key, dyn: weight || fr.length > 1 || !!hasDyn, rect: { x: sx, y: sy, w: b.sw, h: b.sh }, draw(g, t) {
      if (weight && use[p.type]) return;
      const f = fr.length > 1 ? fr[[0, 1, 2, 1][Math.floor(t * 1.3 + p.x * 3.1) % 4]] : fr[0];
      if (p.type === "plant" && p.y === 9.55 && use.shake) {
        const h = b.oy;
        g.drawImage(f.cv,0,0,b.sw,h,sx+use.shake,sy,b.sw,h);
        g.drawImage(f.cv,0,h,b.sw,b.sh-h,sx,sy+h,b.sw,b.sh-h);
      } else g.drawImage(f.cv, sx, sy);
      if (hasDyn) dynamic(g, t);
    } });
    if (b.front) add({ key: p.py + p.pd + 0.5, draw(g) { g.drawImage(b.front.cv, sx, sy); } });
    p.sprite = { sx, sy, b };
  }
  mark("props");
  // pillars (centres in the data)
  const pil = buildProp({ type: "pillar", pw: 13, pd: 13 });
  for (const [x, y, s] of OFFICE.pillars) {
    const w = Math.round(s * M), px = mx(x) - (w >> 1), py = my(y) - (w >> 1);
    const pp = buildProp({ type: "pillar", pw: w, pd: w });
    add({ key: py + w, draw(g) { g.drawImage(pp.frames[0].cv, px - pp.ox, py - pp.oy); } });
  }
  // glass walls: The Backend and the entrance, street glass
  for (const [x1, y1, x2, y2, kind] of OFFICE.walls) {
    if (kind !== "glass") continue;
    if (y1 === y2 && y1 === 14.5) { const sg = streetGlass(); add({ key: sg.key, draw(g) { g.drawImage(sg.cv, sg.x, sg.y); } }); }
    else if (x1 === x2) { const lettered = x1 === 12.25 && y1 < 4, gv = glassV(x1, y1, y2, lettered ? { label: "THE BACKEND" } : {}); add({ key: gv.key, draw(g) { g.drawImage(gv.cv, gv.x, gv.y); } }); if (lettered) decals.push({ x: gv.x, y: gv.y, w: gv.cv.width, h: gv.cv.height }); }   // the glass lettering blocks name tags too (round 13)
    else { const isBackend = y1 === 7.4; const gh = glassH(x1, x2, y1, isBackend ? { tv: { x: 42, w: 42 } } : {}); add({ key: gh.key, draw(g) { g.drawImage(gh.cv, gh.x, gh.y); } }); if (isBackend) decals.push({ x: gh.x, y: gh.y, w: gh.cv.width, h: gh.cv.height }); }
  }
  // entrance doors: two glass leaves in the 8.6..10.2 gap
  {
    // 2 sliding leaves: the north leaf slides north and the south leaf slides south while a walker is near (sim.updateDoor)
    const x = mx(16.3) - 4, topY = my(8.6), midY = my(9.4), botY = my(10.2), lh = midY - topY;
    const leaf = (h, handleLow) => { const Q = new Pen(8, h + 8); Q.r(1, 0, 6, h + 8, "char"); Q.r(2, 1, 4, h + 6 - 3, "sky2"); Q.vl(2, 1, h + 3, "white"); Q.vl(5, 1, h + 3, "blue0"); Q.hl(1, 0, 6, "slate"); Q.hl(2, h + 3, 4, "char"); Q.r(2, handleLow ? h - 4 : 5, 1, 3, "red"); return Q; };
    const north = leaf(lh, false), south = leaf(botY - midY, true), slide = lh - 2;
    add({ key: botY + 1, dyn: true, rect: { x, y: topY - 8 - slide, w: 8, h: botY - topY + 16 + 2 * slide }, draw(g) { const o = Math.round(door.open * slide); g.drawImage(north.cv, x, topY - 8 - o); g.drawImage(south.cv, x, midY - 8 + o); } });
    // The Backend door frame
    const D = new Pen(8, 22); D.r(2, 0, 4, 22, "char"); D.r(3, 1, 2, 18, "grey0"); D.vl(3, 1, 18, "white");
    add({ key: my(5.2) - 1, draw(g) { g.drawImage(D.cv, mx(12.25) - 4, my(5.2) - 8); } });
    // street doors on the foyer east wall: handles
  }
  // overhead: monkey rings in the lounge
  const mr = props.find(p => p.type === "monkey-rings");
  // Monkey rings (walkthrough, Hark 2026-12-21 14:00): the line runs NORTH to SOUTH on a white ceiling beam at plan x 7.3, from the interior pillar
  // (7.3, 7.45) to the street pillar (7.3, 14.25), parallel to the front of the stage. 8 rings with wide black straps and a thin dark rail on the beam,
  // in the uneven spacing of the footage, counted from the street end: a close pair, 1, 1, a pair, a close pair beside the pillar.
  const RING_T = [0.06, 0.11, 0.30, 0.46, 0.62, 0.67, 0.88, 0.93];          // fraction of the beam, from the street end (south) toward the interior pillar (north)
  const bx = mx(mr.x + mr.w/2), yN = my(mr.y)-26, yS = my(mr.y+mr.d)-26;
  const rings = RING_T.map((f,index) => {
    const north = index >= 6, side = index%2 ? 1 : -1;
    const rx = bx + side*(north ? 10 : index === 2 || index === 3 ? 0 : 4);
    const top = yS - Math.round(f*(yS-yN)) - (index === 6 ? 7 : 0);
    const len = north ? my(spots[36].y)-31-top : 8+index%3;
    return { index, rx, top, len, x:rx-5, y:top+len, w:11, h:11 };
  });
  const hoop = new Pen(9,9);
  for (let dy=-4;dy<=4;dy++) for (let dx=-4;dx<=4;dx++) {
    const d = Math.hypot(dx,dy);
    if (d >= 2.6 && d <= 4.6) hoop.p(4+dx,4+dy,dx+dy < -2 ? "timber0" : dx+dy > 2 ? "timber2" : "timber");
  }
  let beamPat = null;
  const overhead = (g, t) => {
    if (!mr) return;
        // the beam, seen at ceiling height (26 px above the floor line)
    if (!beamPat) { const c = document.createElement("canvas"); c.width = c.height = 2; const q = c.getContext("2d"); q.fillStyle = C.white; q.fillRect(0, 0, 1, 1); q.fillRect(1, 1, 1, 1); beamPat = g.createPattern(c, "repeat"); }
    g.fillStyle = beamPat; g.fillRect(bx - 6, yN, 12, yS - yN); g.fillStyle = C.silver; g.fillRect(bx + 5, yN, 1, yS - yN);                  // a 50% checker of white, not alpha: people and chairs under it still show, and no new colour appears
    g.fillStyle = C.char2; g.fillRect(bx, yN, 1, yS - yN);                                                                                                   // the thin dark rail on the beam
    rings.forEach(({index:k, rx, top:y, len}) => {
      // The north pair fans out to shoulder width. The grips line up at
      // the same height, even though the two brackets are staggered.
      const north = k >= 6, held = north && use.rings;
      const sw = held ? 0 : use.swing?.index === k ? use.swing.dx : (north && use.release) || Math.round(Math.sin(t * 0.9 + k * 1.7) * (k % 2 ? 1 : 0.6) * 1.2);
      if (north) { g.fillStyle = C.slate; g.fillRect(Math.min(rx,bx),y,11,2); }
      g.fillStyle = C.ink; g.fillRect(rx - 1, y, 3, 1);                                      // bracket on the rail
      const ry = y + 1 + len, cxr = rx + sw;
      for (let i = 0; i <= len; i++) { g.fillStyle = C.char; g.fillRect(rx - 1 + Math.round(sw * i / len), y + 1 + i, 2, 1); }   // a wide black strap, 2 px
      g.drawImage(hoop.cv,cxr-4,ry);
    });
  };
  mark("glass+doors");
  const kept = bakeStatic(drawables, floor, nav, stats, spots); mark("bake"); stats.boot = marks;
  return { rings, use, props, draw, spots, nav, floor, drawables: kept, overhead, stats, door, spriteRects, decals };
}

// Zone labels, drawn at 1x in the pixel font. [text, plan x, plan y]
export const LABELS = [
  ["SSW TV STAGE", 1.75, 10.65], ["AUDIENCE", 5.9, 10.45], ["KITCHEN", 5.1, 2.5], ["DESKS", 8.9, 7.7],
  ["POD & EGG CHAIRS", 12.3, 10.4], ["RECEPTION", 14.2, 9.3], ["THE BACKEND", 13.35, 4.5], ["FOYER", 18.4, 9.0],
  ["LIFTS", 18.6, 6.0], ["FIRE STAIRS", 22.45, 7.8], ["FIRE STAIRS|& AMENITIES", 1.75, 4.5],
  ["CIVIC LANE", -9.5, -7.6], ["LOWRY LANE", 27.9, -10.4], ["WRIGHT LANE", -9, -29.0], ["WRIGHT LANE CAR PARK", -22.6, -11.3], ["MUSEUM PARK", 30, -33.6], ["OLD STATION PLATFORM", 37.6, -14.2], ["WHEELER PLACE", 69.6, 32.2], ["HUNTER STREET", 60.0, GEO.roadN.y0 + 0.3], ["HUNTER STREET", -18, GEO.roadN.y0 + 0.3], ["HUNTER STREET", 24.0, GEO.roadN.y0 + 0.3], ["TO NEWCASTLE BEACH >", 32.0, GEO.island.y0 + 0.25], ["< TO NEWCASTLE INTERCHANGE", 32.0, GEO.island.y1 - 0.25], ["CIVIC LIGHT RAIL", 23.4, GEO.island.y1 - 0.25], ["CIVIC HOUSE", -3.0, 6.0], ["OLD CIVIC STATION", 43.0, -2.2], ["JOY CUMMINGS STATUE", 45.7, 10.3]
];
// Zone labels: white text with a full 1 px ink outline (all 8 offsets), so they read on dark and on light floors. "|" starts a new row.
// Rows are 7 px apart (5 px glyph + 1 px outline above and below).
export function labelRects() {
  return LABELS.map(([s, x, y]) => {
    const rows = s.split("|"), w = Math.max(...rows.map(textWidth)) + 2, h = rows.length * 7;
    return { s, rows, x: mx(x) - (w >> 1), y: my(y) - (h >> 1), w, h };
  });
}
const OUT8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
// A label is not drawn when a person, a name tag or the toolbar is under it (blockers = rects in world px).
// Rasterise each outlined label once. Only its visibility changes during play.
let labels;
export function drawLabels(g, blockers = []) {
  labels ||= labelRects().map(r => {
    const pen = new Pen(r.w,r.h);
    r.rows.forEach((row,i) => {
      const tx = 1 + ((r.w-2-textWidth(row)) >> 1), ty = 1 + i*7;
      for (const [dx,dy] of OUT8) drawText(pen.g,tx+dx,ty+dy,row,"ink");
      drawText(pen.g,tx,ty,row,"white");
    });
    return { ...r, cv:pen.cv };
  });
  for (const r of labels) {
    if (blockers.some(b => b.x < r.x + r.w + 2 && b.x + b.w > r.x - 2 && b.y < r.y + r.h + 2 && b.y + b.h > r.y - 2)) continue;
    g.drawImage(r.cv,r.x,r.y);
  }
}

// ---- Static furniture goes into the floor layer (an offscreen canvas) when no moving thing can ever be drawn BEHIND it where they overlap.
// A person is drawn before an item when the person's feet are above the item's sort key (key = base row). So an item may be baked when no
// person-cell (a free walkable cell, or a seat or stand spot) with feet above the item's key has a sprite box (18 x 34 px) that meets the item's box.
// A pedestrian walks rows 497..515 and 560; a tram is always drawn last. An item also stays live when an earlier live item overlaps it,
// so the draw order never changes. Everything baked is drawn once, here, in key order.
function bakeStatic(drawables, floor, nav, stats, spots) {
  const SUBW = nav.SW, SUBH = nav.SH, SUB = 4;
  const freeCell = (sx, sy) => sx >= 0 && sy >= 0 && sx < SUBW && sy < SUBH && nav.sTerr[sy * SUBW + sx] && !nav.sOwn[sy * SUBW + sx];
  const anchors = spots.map(sp => sp.action === "sit" ? { x: mx(sp.anchor[0]), y: my(sp.anchor[1]) } : { x: mx(sp.x), y: my(sp.y) });
  for (let x = 0; x < WORLD.w; x += 6) anchors.push({ x, y: STREET.pathTop + 1 });                  // the top pedestrian lane (feet at row 497)
  const personMeets = (b, key) => {
    const x0 = Math.max(0, Math.floor((b.x0 - 9) / SUB)), x1 = Math.floor((b.x1 + 9) / SUB), y0 = Math.max(0, Math.floor((b.y0 - 8) / SUB)), y1 = Math.floor((b.y1 + 26) / SUB);
    for (let sy = y0; sy <= y1; sy++) { if (sy * SUB + 2 >= key + 0.5) break; for (let sx = x0; sx <= x1; sx++) if (freeCell(sx, sy)) return true; }
    for (const a of anchors) if (a.y < key + 0.5 && a.x + 9 > b.x0 && a.x - 9 < b.x1 && a.y + 8 > b.y0 && a.y - 26 < b.y1) return true;
    return false;
  };
  const boxOf = (d) => {
    if (d.dyn && d.rect) return { x0: d.rect.x, y0: d.rect.y, x1: d.rect.x + d.rect.w, y1: d.rect.y + d.rect.h };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const note = (x, y, w, h) => { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x + w > x1) x1 = x + w; if (y + h > y1) y1 = y + h; };
    const rec = { imageSmoothingEnabled: false, fillStyle: "", drawImage(img, ...a) { if (a.length >= 8) note(a[4], a[5], a[6], a[7]); else if (a.length >= 4) note(a[0], a[1], a[2], a[3]); else note(a[0], a[1], img.width, img.height); }, fillRect: note };
    d.draw(rec, 0);
    return x0 > x1 ? null : { x0, y0, x1, y1 };
  };
  const sorted = drawables.map((d, i) => ({ d, i })).sort((a, b) => a.d.key - b.d.key || a.i - b.i);
  const live = [], liveBoxes = [], baked = [], why_ = {};
  const meet = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  for (const { d } of sorted) {
    const b = boxOf(d);
    const why = !b ? "nobox" : d.dyn ? "dyn" : personMeets(b, d.key) ? "person" : liveBoxes.some(o => meet(o, b)) ? "meet" : "";
    if (why) { why_[why] = (why_[why] || 0) + 1; live.push(d); liveBoxes.push(b || { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 }); if (b) d.box = b; }
    else baked.push(d);
  }
  for (const d of baked) d.draw(floor.g, 0);
  stats.baked = baked.length; stats.live = live.length; stats.bakeWhy = why_;
  return live;
}
