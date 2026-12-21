// Builds the static floor, walls, cores, street, and the sorted list of furniture drawables.
import { C } from "./palette.js";
import { Pen, hash2 } from "./gfx.js";
import { drawText, drawPlate, textWidth } from "./font.js";
import { OFFICE, BACK, T, M, ORG, WORLD, mx, my, OVERRIDES } from "./data.js";
import { backRow } from "./layout.js";
import { drawSurround, SQ } from "./surround.js";
import { buildProp, shear, PROPS } from "./props.js";

const WALL_H = 24;           // wall face height: 1.5 tiles
export const FOOT = { y: 0 };
// Street rows (world px). The street is the OSM geometry (surround.js): footpath, north carriageway, the tram corridor with the island platform,
// the south carriageway and the south footpath. The pedestrians walk on the north footpath and on the island platform.
const GLASS_Y = my(14.5);
export const STREET = { glassY: GLASS_Y, pathTop: GLASS_Y, pathBot: my(16.6), pedY: my(15.55), farPedY: my(SQ(36.6)), islandPedY: my(SQ(27.6)) - 6, trackN: my(SQ(21.6)), trackS: my(SQ(28.4)) };

const baseY = (xpx) => ORG.y + backRow((xpx - ORG.x) / M) * T;     // stepped back-wall base for a world x pixel

function carpet(x, y, a = "grey1", b = "carpet2", c = "grey2") {
  const tx = (x - ORG.x) >> 4, ty = (y - ORG.y) >> 4, h = hash2(x, y);
  return h > 0.995 ? c : a;
}
function tileFloor(x, y, a, line, spk) {
  if (((x - ORG.x) & 15) === 0 || ((y - ORG.y) & 15) === 0) return line;
  return hash2(((x - ORG.x) >> 4) + 7, ((y - ORG.y) >> 4) + 3) > 0.84 ? spk : a;
}
const SHADOW = { carpet2: "grey1", carpet3: "grey2", grey1: "grey2", grey0: "grey1", grey2: "slate", silver: "grey0", cream: "grey0", white: "silver", char2: "char", slate: "char2", paver: "grey0", timber: "timber2", orange: "orange2", road: "char2" };

function fillRegion(F, x0, y0, x1, y1, fn) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) F.p(x, y, fn(x, y));
}

// The office and its forecourt, in world px: the part of the floor that is built pixel by pixel (see Pen.beginPix).
const OFFICE_WIN = { x: mx(-0.5), y: my(-0.5), w: mx(25.5) - mx(-0.5), h: my(15.8) - my(-0.5) };
export async function bakeFloor(props, tick = async () => {}) {
  const F = new Pen(WORLD.w, WORLD.h);
  await drawSurround(F, tick);                        // ground, Hunter Street, the tram stop and the buildings around (OpenStreetMap): big rectangles, plain fillRect
  F.beginPix(OFFICE_WIN.x, OFFICE_WIN.y, OFFICE_WIN.w, OFFICE_WIN.h);   // pixel mode for the office: it is built pixel by pixel

  await tick();
  // ---------- office carpet: stepped back wall
  const x0 = mx(3.35), x1 = mx(16.3), yb = my(14.5);
  for (let x = x0; x < x1; x++) {
    const top = baseY(x);
    for (let y = top; y < yb; y++) {
      const xm = (x - ORG.x) / M, ym = (y - ORG.y) / M;
      let col;
      if (xm >= 7.0 && xm < 10.0 && ym >= 2.4 && ym < 7.9) col = carpet(x, y, "carpet3", "grey2", "slate"); // darker tiles under the desks
      else col = carpet(x, y);
      F.p(x, y, col);
    }
  }
  await tick();
  // kitchen floor: pale tile, to the tile edge at 6.5 m, south to 8.5 m
  const kx1 = mx(6.5), ky1 = my(8.5);
  for (let x = x0; x < kx1; x++) for (let y = baseY(x); y < ky1; y++) F.p(x, y, tileFloor(x, y, "silver", "grey0", "white"));
  F.vl(kx1 - 1, baseY(kx1 - 1), ky1 - baseY(kx1 - 1), "grey1"); F.hl(x0, ky1 - 1, kx1 - x0, "grey1");
  // The Backend: carpet in a bluer-grey
  for (let x = mx(12.25); x < x1; x++) for (let y = Math.max(baseY(x), my(3.0)); y < my(7.4); y++) F.p(x, y, carpet(x, y, "carpet2", "grey0", "grey1"));
  await tick();
  // stage room carpet and platform
  fillRegion(F, mx(0.2), my(10.3), mx(3.35), my(14.5), (x, y) => carpet(x, y, "carpet3", "grey2", "slate"));
  // foyer tile
  fillRegion(F, mx(16.3), my(7.6), mx(20.65), my(14.5), (x, y) => tileFloor(x, y, "cream", "silver", "white"));
  // foyer entrance mat and reception mat
  F.r(mx(17.0), my(11.0), 16, 30, "char2");
  await tick();
  // lounge rug under the egg chairs
  const rx = mx(12.3), ry = my(10.6), rw = mx(15.95) - rx, rh = my(13.95) - ry;
  fillRegion(F, rx, ry, rx + rw, ry + rh, (x, y) => hash2(x, y) > 0.9 ? "slate" : "char2");
  F.frame(rx, ry, rw, rh, "red2"); F.frame(rx + 2, ry + 2, rw - 4, rh - 4, "char");
  for (let k = 0; k < rw; k += 4) { F.p(rx + k, ry + 1, "red"); F.p(rx + k, ry + rh - 2, "red"); }
  // stage platform (flat; people walk on it)
  {
    const [px, py, pw, pd] = [mx(0.3), my(10.5), mx(3.0) - mx(0.3), my(14.35) - my(10.5)];
    fillRegion(F, px, py, px + pw, py + pd, (x, y) => ((x - px) % 18 === 0 ? "slate" : hash2(x, y) > 0.95 ? "slate" : "char2"));
    F.hl(px, py, pw, "grey2"); F.vl(px, py, pd, "grey2"); F.vl(px + pw - 1, py, pd, "slate"); F.hl(px, py + pd - 1, pw, "slate"); F.hl(px + 1, py + 1, pw - 2, "slate");
    F.vl(px + pw - 1, py, pd, "grey1"); F.vl(px + pw - 2, py + 1, pd - 2, "grey2"); for (let k = 2; k < pd; k += 6) F.p(px + pw - 1, py + k, "white");   // lit audience edge
    F.r(px, py + pd, pw, 5, "ink"); F.hl(px, py + pd - 1, pw, "grey1");
    for (let k = 1; k < pw; k += 3) F.vl(px + k, py + pd + 1, 3, "char");           // black pleated skirt
    F.hl(px, py + pd, pw, "red2");
    F.r(px + pw, py + 1, 3, pd + 4, "ink"); for (let k = 2; k < pd + 4; k += 3) F.hl(px + pw, py + k, 3, "char"); F.vl(px + pw + 3, py + 1, pd + 4, "char2");   // the skirt runs round the east edge too
  }

  await tick();
  F.endPix();
  await tick();
  // ---------- shadows (remap the pixels under a prop to the next darker floor colour)
  const map = {}; for (const k in SHADOW) map[hexRGB(C[k])] = hexRGB(C[SHADOW[k]]);
  // a shadow takes the shape of its base (ellipse for round bases), offset down and right (light from the top-left)
  const shadow = (x, y, w, h, inside) => {
    const id = F.g.getImageData(x, y, w, h), dat = id.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!inside(i, j)) continue;
      const o = (j * w + i) * 4, key = (dat[o] << 16) | (dat[o + 1] << 8) | dat[o + 2];
      if (map[key] !== undefined) { const v = map[key]; dat[o] = v >> 16; dat[o + 1] = (v >> 8) & 255; dat[o + 2] = v & 255; }
    }
    F.g.putImageData(id, x, y);
  };
  const ROUND = ["egg-chair", "bean-bag", "stool", "plant", "bin"];
  let shadowN = 0;
  for (const p of props) {
    if (++shadowN % 12 === 0) await tick();
    const def = PROPS[p.type]; if (!def || !def.rise) continue;
    if (["exit-sign", "monkey-rings", "stage-platform", "coffee", "sink"].includes(p.type)) continue;
    const off = 2 + Math.min(4, (def.rise / 9) | 0), sx = p.px + 1, sy = p.py + 1;
    if (p.type === "dumbbell" || p.type === "kettlebell") continue; // attached shadows, drawn only while the weight is on the floor
    if (ROUND.includes(p.type)) {
      const rx = p.pw / 2 + 1, ry = p.pd / 2, sw = p.pw + off + 2, sh = p.pd + off;
      if (sx >= 0 && sy >= 0 && sx + sw < WORLD.w && sy + sh < WORLD.h) shadow(sx, sy, sw, sh, (i, j) => { const dx = (i - (p.pw / 2 + off - 1)) / rx, dy = (j - (p.pd / 2 + off - 1)) / ry; return dx * dx + dy * dy <= 1; });
    } else {
      const sw = p.pw + off - 1, sh = p.pd + 2;
      if (sx >= 0 && sy >= 0 && sx + sw < WORLD.w && sy + sh < WORLD.h) shadow(sx, sy, sw, sh, () => true);
    }
  }
  return F;
}
const hexRGB = (h) => parseInt(h.slice(1), 16);

// ------------------------------------------------------------------ walls and cores (static, drawn into the floor layer)
function wallFace(F, x0, x1, base, cols = {}) {   // horizontal wall face: top cap + face, base row = base (exclusive)
  const top = cols.top || "slate", face = cols.face || "char2", hi = cols.hi || "slate", lo = cols.lo || "char";
  for (let x = x0; x < x1; x++) {
    F.r(x, base - WALL_H, 1, WALL_H, face);
    F.p(x, base - WALL_H, lo); F.p(x, base - WALL_H + 1, top); F.p(x, base - WALL_H + 2, hi); F.p(x, base - WALL_H + 3, lo);
    F.p(x, base - 1, lo); F.p(x, base - 2, lo === "char" ? "ink" : lo);
  }
  F.vl(x0, base - WALL_H, WALL_H, lo); F.vl(x1 - 1, base - WALL_H, WALL_H, lo);
}
function sideBand(F, x, y0, y1, w, cols = {}) {   // vertical wall: a band w wide (x is its left edge)
  const cap = cols.cap || "slate", face = cols.face || "char2", lo = cols.lo || "char";
  F.r(x, y0 - 6, w, y1 - y0 + 6, face);
  F.r(x, y0 - 6, w, 3, cap); F.hl(x, y0 - 6, w, "grey2");
  F.vl(x, y0 - 6, y1 - y0 + 6, lo); F.vl(x + w - 1, y0 - 6, y1 - y0 + 6, lo); F.hl(x, y0 - 6, w, lo);
  F.hl(x, y1 - 1, w, lo);
}

export async function bakeWalls(F, tick = async () => {}) {
  F.beginPix(OFFICE_WIN.x, OFFICE_WIN.y, OFFICE_WIN.w, OFFICE_WIN.h);
  // ---- back wall with windows (stepped along the real line)
  const x0 = mx(3.35), x1 = mx(16.3);
  for (let x = x0; x < x1; x++) {
    const base = baseY(x), top = base - WALL_H, prev = x > x0 ? baseY(x - 1) : -1;
    F.r(x, top, 1, WALL_H, "sky");
    F.p(x, top, "char"); F.p(x, top + 1, "slate"); F.p(x, top + 2, "grey0"); F.p(x, top + 3, "char");
    for (let r = 4; r < 20; r++) {
      let col = r < 9 ? "sky" : r < 14 ? "sky2" : "blue0";
      if (((x - x0) % 14 + r * 2) % 22 < 2) col = "white";                   // diagonal glints
      F.p(x, top + r, col);
    }
    if ((x - x0) % 40 < 2) { F.r(x, top + 3, 1, 17, (x - x0) % 40 === 0 ? "slate" : "char"); }
    F.p(x, top + 20, "silver"); F.p(x, top + 21, "cream"); F.p(x, top + 22, "grey1"); F.p(x, top + 23, "char");
    if (x > x0 && prev !== base) F.vl(x, top, WALL_H, "char");
  }
  F.vl(x0, baseY(x0) - WALL_H, WALL_H, "char"); F.vl(x1 - 1, baseY(x1 - 1) - WALL_H, WALL_H, "char");
  // clouds in the windows: a few tiny pale blocks
  for (let k = 0; k < 14; k++) { const x = x0 + 10 + ((k * 37) % (x1 - x0 - 20)), b = baseY(x); if ((x - x0) % 40 > 3) F.r(x, b - 18 + (k % 3) * 3, 5, 1, "white"); }

  // The Backend: a solid RED back wall face behind the dark benches (round 13, finding 9). It is 40 px tall (the other walls are 24) so the letter rack and the
  // 2 shelves hang on it instead of floating over the street. It steps down with the back wall, like the windows it replaces. Panel joints every 2 m.
  { const bx0 = mx(12.3), bx1 = mx(16.3), BH = 40;
    for (let x = bx0; x < bx1; x++) {
      const base = baseY(x), top = base - BH;
      F.r(x, top, 1, BH, "red"); F.p(x, top, "char"); F.p(x, top + 1, "slate"); F.p(x, top + 2, "red0"); F.p(x, top + 3, "red0");
      F.p(x, base - 3, "red2"); F.p(x, base - 2, "red2"); F.p(x, base - 1, "char");
      if ((x - bx0) % 64 === 0) F.vl(x, top + 3, BH - 5, "red2");
      if (x > bx0 && baseY(x - 1) !== base) F.vl(x, Math.min(top, baseY(x - 1) - BH), BH + Math.abs(baseY(x - 1) - base), "char");
    }
    F.vl(bx0, baseY(bx0) - BH, BH, "char"); F.vl(bx1 - 1, baseY(bx1 - 1) - BH, BH, "char");
  }
  await tick();
  // ---- cores: amenities (west), core block, stage north wall, lifts, front fire stairs
  const core = (xa, xb, yBotM, label, o = {}) => {
    const yb = my(yBotM);
    for (let x = xa; x < xb; x++) {
      const topEdge = baseY(x), roofTop = topEdge - WALL_H, roofBot = yb - WALL_H;
      for (let y = roofTop; y < roofBot; y++) F.p(x, y, ((x + y) % 10 === 0) ? "roof" : "char2");
      F.p(x, roofTop, "char");
      // face
      F.r(x, roofBot, 1, WALL_H, o.face || "char");
      F.p(x, roofBot, "slate"); F.p(x, roofBot + 1, "grey2"); F.p(x, roofBot + 2, "char"); F.p(x, yb - 1, "ink"); F.p(x, yb - 2, "ink");
    }
    F.vl(xa, baseY(xa) - WALL_H, yb - baseY(xa), "char"); F.vl(xb - 1, baseY(xb - 1) - WALL_H, yb - baseY(xb - 1), "char");
    return yb;
  };
  // amenities / fire stairs, west
  const amY = core(mx(0.2), mx(3.35), 9.65);
  // east face strip of the amenities block = the kitchen wall as seen from the room: 20 px wide.
  // Yellow timber face, charcoal cabinets (fridge, bench, oven), and the orange splashback recessed behind the sink.
  const sx = mx(3.35) - 20, sTop = baseY(mx(3.35)) - WALL_H, sBot = amY, fx0 = sx + 3, fw = 17;
  F.r(sx, sTop, 20, sBot - sTop, "char"); F.vl(mx(3.35) - 1, sTop, sBot - sTop, "ink");
  F.r(fx0, sTop + 3, fw - 1, sBot - sTop - 3, "timber"); F.vl(fx0, sTop + 3, sBot - sTop - 3, "timber0"); F.vl(fx0 + fw - 2, sTop + 3, sBot - sTop - 3, "timber2");
  F.r(sx + 1, sTop, 19, 3, "slate"); F.hl(sx + 1, sTop + 3, 19, "char");
  const yy = (m) => my(m);
  const cabinet = (m0, m1, x0 = fx0, w0 = fw - 1) => {         // charcoal cabinets with door lines and handles
    F.r(x0, yy(m0), w0, yy(m1) - yy(m0), "char2"); F.hl(x0, yy(m0), w0, "slate"); F.vl(x0, yy(m0), yy(m1) - yy(m0), "slate");
    for (let y = yy(m0) + 12; y < yy(m1) - 4; y += 14) F.hl(x0 + 1, y, w0 - 2, "char");
    for (let y = yy(m0) + 6; y < yy(m1) - 6; y += 14) F.r(x0 + w0 - 4, y, 1, 4, "grey2");
  };
  cabinet(1.0, 2.9);                                                                         // server rack and fridge
  F.r(fx0 + 8, yy(2.95), fw - 9, 5, "char2"); F.hl(fx0 + 8, yy(2.95), fw - 9, "slate");       // one short upper cabinet over the bench
  cabinet(7.0, 8.35);                                                                        // oven tower
  // recessed orange splashback behind the sink: a darker frame on the top and left, so it sits back from the wall
  F.r(fx0 + 4, yy(3.15), fw - 6, yy(5.5) - yy(3.15), "orange2"); F.r(fx0 + 5, yy(3.15) + 1, fw - 7, yy(5.5) - yy(3.15) - 1, "orange"); F.hl(fx0 + 5, yy(3.15) + 1, fw - 7, "orange2"); F.vl(fx0 + 5, yy(3.15) + 1, yy(5.5) - yy(3.15) - 1, "orange0");
  // fire exit door: black, with a red band
  {
    const dy0 = my(8.4), dy1 = my(9.2), dtop = dy0 - WALL_H + 8;
    F.r(fx0, dtop - 1, fw - 1, dy1 - dtop + 1, "ink"); F.r(fx0 + 1, dtop, fw - 3, dy1 - dtop, "char");
    F.r(fx0 + 1, dtop + 14, fw - 3, 4, "red"); F.hl(fx0 + 1, dtop + 14, fw - 3, "red0"); F.hl(fx0 + 1, dtop + 17, fw - 3, "red2");
    F.r(fx0 + 2, dy0 + 6, 2, 3, "silver"); F.p(fx0 + 2, dy0 + 6, "white");                    // handle
    F.r(fx0 + 5, dtop - 8, 7, 3, "green"); F.p(fx0 + 8, dtop - 7, "white");                      // exit sign
    // the black CTRL+ALT+ESC banner, white letters stacked top to bottom, hung on the wall north of the door
    const bx = fx0 + 3, bt = my(5.55), bh = 74;
    F.r(bx, bt, 8, bh, "ink"); F.frame(bx, bt, 8, bh, "char2"); F.r(bx + 2, bt - 2, 4, 2, "grey2");
    const txt = "CTRL+ALT+ESC"; let ty2 = bt + 2;
    F.endPix(); for (const ch of txt) { drawText(F.g, bx + (ch === "+" ? 2 : 2), ty2, ch, "white"); ty2 += 6; } F.beginPix();
  }
  // core block (stage corner) and stage north wall
  core(mx(0.2), mx(1.95), 10.3);
  wallFace(F, mx(1.95), mx(3.35), my(10.3), { face: "char2" });
  // stage back wall (west) as a band outside the stage room; foyer east wall bands
  sideBand(F, mx(0.2) - 9, my(10.3), my(14.5), 9, { face: "char2" });
  // lifts and front fire stairs
  const lifts = core(mx(16.3), mx(20.9), 7.6, "LIFT", {});
  const liftY = lifts - WALL_H;
  for (const [a, b] of [[17.0, 18.1], [18.9, 20.0]]) {
    const dx0 = mx(a), dx1 = mx(b);
    F.r(dx0 - 2, liftY + 2, dx1 - dx0 + 4, WALL_H - 2, "char");
    F.r(dx0, liftY + 4, dx1 - dx0, WALL_H - 4, "silver");
    F.vl((dx0 + dx1) >> 1, liftY + 4, WALL_H - 4, "grey2");
    F.r(dx0 + 1, liftY + 5, ((dx1 - dx0) >> 1) - 2, WALL_H - 6, "grey0"); F.vl(dx0 + 1, liftY + 5, WALL_H - 6, "white");
    F.r(((dx0 + dx1) >> 1) + 2, liftY + 5, ((dx1 - dx0) >> 1) - 3, WALL_H - 6, "grey0");
    F.r(dx0 + (dx1 - dx0) / 2 - 3 | 0, liftY - 1, 6, 3, "ink"); F.p(dx0 + (dx1 - dx0) / 2 | 0, liftY, "red0");       // floor indicator
    F.r(dx1 + 2, liftY + 10, 2, 4, "char"); F.p(dx1 + 2, liftY + 11, "timber0");                                     // call button
  }
  { const wx = mx(16.45), wy = liftY + 3; F.r(wx, wy, 17, 16, "red2"); F.r(wx + 1, wy + 1, 15, 14, "red"); F.r(wx + 3, wy + 3, 11, 10, "ink"); F.r(wx + 4, wy + 4, 9, 8, "navy"); F.hl(wx + 4, wy + 4, 9, "blue2"); F.hl(wx + 5, wy + 7, 6, "blue0"); F.hl(wx + 5, wy + 9, 7, "sky2"); F.hl(wx + 1, wy + 1, 15, "red0"); }   // red-framed wall screen at reception
  { const sxs = mx(18.5) - 11, sys = liftY + 4; F.r(sxs, sys, 22, 12, "char"); F.r(sxs + 1, sys + 1, 20, 10, "red"); F.hl(sxs + 1, sys + 1, 20, "red0"); F.hl(sxs + 1, sys + 10, 20, "red2"); F.endPix(); drawText(F.g, sxs + 3, sys + 3, "SSW", "white"); F.beginPix(); }   // SSW sign in the foyer
  core(mx(20.9), mx(24.0), 10.1, "FIRE STAIRS", {});
  // fire-stair door on the foyer side of the front stairs
  F.r(mx(20.9) - 1, my(8.6) - 12, 10, my(9.4) - my(8.6) + 12, "char"); F.r(mx(20.9), my(8.6) - 10, 8, my(9.4) - my(8.6) + 10, "grey1"); F.vl(mx(20.9), my(8.6) - 10, my(9.4) - my(8.6) + 10, "grey0");
  F.r(mx(20.9) + 1, my(8.6) - 8, 6, 5, "green"); F.p(mx(20.9) + 3, my(8.6) - 7, "white");

  // roof clutter so the dark blocks read as roofs: small air-conditioning units with fans
  const ac = (xm, ym) => { const x = mx(xm), y = my(ym) - WALL_H; F.box(x, y, 18, 12, 5, { top: "slate", hi: "grey2", front: "char", lo: "ink", line: "ink" }); F.disc(x + 9, y - 5 + 6, 4, 3, "char2", "ink"); F.p(x + 8, y + 1, "grey2"); F.hl(x + 3, y + 12 - 5 + 2, 12, "slate"); };
  ac(0.8, 2.6); ac(1.4, 8.0);
  ac(17.4, 6.4); ac(22.0, 8.0);
  await tick();
  // ---- foyer east wall (solid pieces) and street doors; exterior steps
  const ex = mx(20.65);
  sideBand(F, ex, my(10.1), my(11.2), 9, { face: "char2" });
  sideBand(F, ex, my(13.6), my(14.5), 9, { face: "char2" });
  // glass doors (street) shown as a glass strip between the solid pieces
  F.r(ex, my(11.2) - 2, 4, my(13.6) - my(11.2) + 2, "sky"); F.vl(ex, my(11.2) - 2, my(13.6) - my(11.2) + 2, "white"); F.vl(ex + 3, my(11.2) - 2, my(13.6) - my(11.2) + 2, "blue0"); F.hl(ex, my(11.2) - 3, 4, "char"); F.hl(ex, my(13.6) - 1, 4, "char");
  F.vl(ex + 1, my(12.4) - 4, 8, "char2");
  // entrance steps: traced from the plan. 6 arcs, centre (20.88 m, 11.36 m), radii 1.86 .. 3.35 m, straight up to the stair core.
  {
    const cx = mx(20.88), cy = my(11.36), top = my(10.1), R = [1.86, 2.15, 2.46, 2.75, 3.06, 3.35].map(r => r * M);
    for (let y = top; y < Math.min(WORLD.h, cy + R[5] + 2); y++) for (let x = cx; x < cx + R[5] + 2; x++) {
      const r = y < cy ? x - cx : Math.hypot(x - cx, y - cy);
      if (r < R[0] - 0.5) { if (y >= cy - 1) F.p(x, y, hash2(x, y) > 0.96 ? "cream" : "paver"); continue; }       // landing inside the first arc
      let k = -1; for (let i = 0; i < 5; i++) if (r >= R[i] - 0.5 && r < R[i + 1] - 0.5) k = i;
      if (k < 0) continue;
      const edge = r - (R[k] - 0.5), wd = R[k + 1] - R[k];
      F.p(x, y, edge < 1 ? "white" : edge > wd - 2 ? "grey2" : k % 2 ? "grey0" : "silver");
    }
  }
  F.endPix();
}
// ------------------------------------------------------------------ drawables (everything that sorts with people)
function hexAt(col) { return C[col] || col; }
export function glassV(x, y1, y2, opt = {}) {
  const px = mx(x), a = my(y1), b = my(y2), h = b - a + 8;
  const P = new Pen(8, h + 2);
  P.r(2, 0, 4, h, "char"); P.r(3, 1, 2, h - 3, "sky"); P.vl(3, 1, h - 3, "white"); P.vl(4, 1, h - 3, "blue0"); P.hl(2, 0, 4, "slate"); P.hl(2, h - 1, 4, "char2");
  if (opt.label) {   // large dark letters stacked down the glass (walkthrough w_197..w_203): each letter is a 3 x 5 px glyph on a white backing
    let ly = 10;
    for (const ch of opt.label) { if (ch === " ") { ly += 3; continue; } P.r(2, ly - 1, 5, 7, "white"); drawText(P.g, 3, ly, ch, "ink"); ly += 6; }
  }
  return { cv: P.cv, x: px - 4, y: a - 8, key: b };
}
export function glassH(x1, x2, y, opt = {}) {
  const a = mx(x1), b = mx(x2), py = my(y), w = b - a, top = opt.screen ? 14 : opt.tv ? 21 : 0, P = new Pen(w, 14 + top);
  P.r(0, top, w, 14, "char"); P.r(1, top + 1, w - 2, 12, "sky"); P.hl(1, top + 1, w - 2, "slate");
  P.r(1, top + 3, w - 2, 7, "sky2"); P.r(1, top + 8, w - 2, 4, "sky");
  for (let x = 6; x < w - 4; x += 20) { P.p(x, top + 4, "white"); P.p(x + 1, top + 5, "white"); P.p(x + 2, top + 6, "white"); P.p(x + 3, top + 7, "white"); }
  P.hl(0, top + 13, w, "char"); P.hl(1, top + 12, w - 2, "grey1");
  if (opt.label) { const tw = textWidth(opt.label), tx = opt.labelX ?? ((w - tw) >> 1); drawText(P.g, tx + 1, top + 5, opt.label, "white"); drawText(P.g, tx, top + 4, opt.label, "navy"); }   // lettering on the glass
  if (opt.tv) {   // the wall behind reception is solid and charcoal, about 1.5 tiles tall; the dashboard TV in a green frame hangs on its front face (w_081..w_086)
    const tx = opt.tv.x, tw = opt.tv.w, wx0 = tx - 10, ww = tw + 20, wy = top - 10;                  // wall block: 24 px tall, ends on the glass line
    P.r(wx0, wy, ww, 24, "ink"); P.r(wx0 + 1, wy + 1, ww - 2, 22, "char2"); P.hl(wx0 + 1, wy + 1, ww - 2, "slate"); P.r(wx0 + 1, wy + 20, ww - 2, 3, "char");
    for (let x = wx0 + 12; x < wx0 + ww - 4; x += 14) P.vl(x, wy + 2, 18, "char");                       // panel joints
    const ty = wy + 3;
    P.r(tx, ty, tw, 18, "green2"); P.r(tx + 1, ty + 1, tw - 2, 16, "green"); P.r(tx + 2, ty + 2, tw - 4, 14, "ink"); P.r(tx + 3, ty + 3, tw - 6, 12, "navy");
    P.hl(tx + 3, ty + 3, tw - 6, "blue2");
    P.disc(tx + 11, ty + 10, 5, 5, "orange", "navy"); P.r(tx + 9, ty + 8, 3, 3, "blue0"); P.p(tx + 13, ty + 12, "green0");                // donut chart
    for (let i = 0; i < 5; i++) { const bh = 3 + ((i * 5) % 7); P.r(tx + 20 + i * 3, ty + 14 - bh, 2, bh, i % 2 ? "blue0" : "red"); }   // bars
    P.hl(tx + 20, ty + 5, 14, "silver"); P.hl(tx + 20, ty + 7, 9, "grey1"); P.hl(tx + 4, ty + 14, 3, "green0");                           // text lines
  }
  if (opt.screen) { const sx = opt.screen, sw = 26; P.r(sx, 0, sw, 18, "red2"); P.r(sx + 1, 1, sw - 2, 16, "red"); P.r(sx + 3, 3, sw - 6, 12, "ink"); P.r(sx + 4, 4, sw - 8, 10, "navy"); P.hl(sx + 4, 4, sw - 8, "blue2"); P.r(sx + 6, 7, 8, 1, "blue0"); P.r(sx + 6, 10, 12, 1, "sky2"); P.r(sx + 6, 12, 5, 1, "timber0"); P.hl(sx + 1, 1, sw - 2, "red0"); }
  return { cv: P.cv, x: a, y: py - 12 - top, key: py };
}
export function streetGlass() {
  const a = mx(0.2), b = mx(20.65), w = b - a, P = new Pen(w, 16);
  P.r(0, 0, w, 16, "char"); P.r(1, 1, w - 2, 14, "sky"); P.hl(1, 1, w - 2, "grey1");
  P.r(1, 3, w - 2, 5, "sky2"); P.r(1, 8, w - 2, 3, "blue0");
  P.r(1, 9, w - 2, 2, "red"); P.hl(1, 9, w - 2, "red0");                   // the red SSW band on the glass
  for (let x = 5; x < w - 6; x += 24) { P.p(x, 4, "white"); P.p(x + 1, 5, "white"); P.p(x + 2, 6, "white"); }
  for (let x = 40; x < w; x += 60) P.vl(x, 1, 14, "grey1");                  // mullions
  P.hl(0, 15, w, "ink"); P.hl(1, 14, w - 2, "grey2");
  return { cv: P.cv, x: a, y: GLASS_Y - 14, key: GLASS_Y };
}
