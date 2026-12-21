// Ambient motion drawn each frame on top of the sprites: screens, LEDs, steam.
import { hash2 } from "./gfx.js";
import { Pen } from "./gfx.js";
import { C } from "./palette.js";
import { drawText } from "./font.js";

const fill = (g, x, y, w, h, c) => { g.fillStyle = C[c]; g.fillRect(x, y, w, h); };
const CODE = ["blue0", "green0", "white", "timber0", "blue0", "orange0"];

export function drawScreen(g, sx, sy, s, t) {
  const mode = s.mode || "code";
  if (mode === "kiosk") {
    const page = Math.floor(t / 4 + (s.x % 7) * 0) % 3;
    fill(g, sx, sy, s.w, s.h, "white");
    if (page === 0) { fill(g, sx, sy, s.w, 5, "red"); fill(g, sx + 1, sy + 7, s.w - 2, 4, "silver"); fill(g, sx + 1, sy + 13, s.w - 2, 4, "silver"); fill(g, sx + 1, sy + 19, s.w - 2, 3, "orange"); }
    else if (page === 1) { fill(g, sx, sy, s.w, 5, "blue"); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (hash2(i, j) > 0.5) fill(g, sx + 1 + i, sy + 7 + j, 1, 1, "char"); fill(g, sx + 1, sy + 17, s.w - 2, 2, "grey0"); fill(g, sx + 1, sy + 20, s.w - 4, 2, "grey0"); }
    else { fill(g, sx, sy, s.w, s.h, "red"); fill(g, sx + 1, sy + 3, s.w - 2, 8, "white"); fill(g, sx + 2, sy + 5, s.w - 4, 1, "red"); fill(g, sx + 2, sy + 8, s.w - 6, 1, "red"); fill(g, sx + 1, sy + 14, s.w - 2, 6, "red2"); }
    return;
  }
  if (mode === "dark") {   // pod screen: a dark face with a very dim glow line that drifts
    fill(g, sx, sy, s.w, s.h, "ink"); fill(g, sx + 1, sy + 2 + ((t / 4 | 0) % 3) * 4, s.w - 2, 1, "navy");
    return;
  }
  if (mode === "ssw") {   // stage TV: dark screen with a small SSW TV graphic and a slow glow bar
    const k = Math.floor(t / 3) % 3;
    fill(g, sx, sy, s.w, s.h, "navy"); fill(g, sx, sy, s.w, 1, "blue2");
    drawText(g, sx + 1, sy + 3, "SSW", "white"); fill(g, sx + 15, sy + 2, 8, 7, "red"); fill(g, sx + 15, sy + 2, 8, 1, "red0"); drawText(g, sx + 16, sy + 3, "TV", "white");
    fill(g, sx + 2, sy + 11, 20, 1, k === 0 ? "blue" : "blue2"); fill(g, sx + 2, sy + 13, 12 + 4 * k, 1, "blue0");
    return;
  }
  if (mode === "tv") {
    const k = Math.floor(t / 2.5) % 3;
    fill(g, sx, sy, s.w, s.h, k === 0 ? "blue2" : k === 1 ? "blue" : "navy"); fill(g, sx, sy + 3 + (k * 7) % 20, s.w, 4, "blue0");
    return;
  }
  const seed = s.seed || 0, tick = Math.floor(t * 2 + hash2(seed, 5) * 9), flick = hash2(seed, Math.floor(t * 4)) > 0.93;
  fill(g, sx, sy, s.w, s.h, flick ? "blue" : "blue2");
  for (let r = 0; r < s.h - 1; r += 2) {
    const rr = (r >> 1) + tick, v = hash2(rr, seed), v2 = hash2(rr + 50, seed), ind = (v2 * 4) | 0;
    const narrow = s.w < 9, len = narrow ? 1 + ((v * (s.w - 2)) | 0) : 3 + ((v * (s.w - 6)) | 0), ind2 = narrow ? (v2 * 2) | 0 : ind;
    fill(g, sx + 1 + ind2, sy + 1 + r, len, 1, CODE[(v * 6) | 0]);
  }
  if (s.w >= 9) fill(g, sx + s.w - 2, sy, 1, 1, "white");
}
export function drawLed(g, ox, oy, l, t) {
  const n = l.cols.length, u = ((t / l.period) + l.ph * 0.37) % 1;
  let i;
  if (l.smooth) { const tri = u < 0.5 ? u * 2 : (1 - u) * 2; i = Math.min(n - 1, Math.floor(tri * n)); } else i = Math.floor(u * n);
  fill(g, ox + l.x, oy + l.y, l.w, l.h, l.cols[i]);
}
export function drawSteam(g, x, y, t) {
  const puff = (px, py, size, c) => { if (size === 3) { fill(g, px - 1, py, 3, 1, c); fill(g, px, py - 1, 1, 3, c); } else if (size === 2) fill(g, px, py, 2, 2, c); else fill(g, px, py, 1, 1, c); };
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.4 + k / 3) % 1, py = y - Math.round(u * 18), px = x + Math.round(Math.sin(u * 5 + k * 2) * 2);
    const size = u < 0.35 ? 3 : u < 0.7 ? 2 : 1;
    puff(px + 1, py + 1, size, "grey2"); puff(px, py, size, u < 0.8 ? "white" : "silver");
  }
}

// Attach effects to the actual sprite coordinates so the person can pass in front.
export function appliance(g, p, use) {
  const {px:x, py:y, pw:w} = p;
  const r = (dx,dy,a,b,c) => fill(g,x+dx,y+dy,a,b,c);
  if (p.type === "fridge" && use.fridge) {
    const open = Math.ceil(10*use.fridge);
    r(w-10,-23,10,22,"ink"); r(w-9,-22,8,20,"sky"); r(w-9,-22,8,2,"white");
    for (const [row,col] of [[-17,"green"],[-10,"red"],[-4,"orange"]]) {
      r(w-8,row-2,2,3,col); r(w-8,row-3,1,1,"white"); r(w-5,row-1,3,2,"cream"); r(w-9,row+1,8,1,"white");
    }
    const left = w-10+open;
    r(left,-24,10,24,"char"); r(left+1,-23,8,22,"silver"); r(left+2,-22,2,20,"white");
    r(left+6,-19,2,12,"slate"); r(left+6,-19,1,11,"white");
    for (let j=0;j<open;j++) r(w+j,-24+Math.floor(j/3),1,2,"grey1");
  }
  if (p.type === "oven-tower" && use.microwave) {
    r(w-9,-22,8,12,"ink"); r(w-8,-21,6,10,"orange"); r(w-7,-20,4,8,"timber0");
    r(w-7,-17,3,4,"white"); r(w-4,-16,1,2,"cream"); r(w-8,-8,2,2,"green0");
  }
  if (p.type === "drawer" && use.printer) {
    const h = Math.ceil(use.printer*10);
    r(2,23,11,h+1,"char"); r(3,23,9,h,"white");
    if (h>3) r(4,24,6,2,"red");
    if (h>6) { r(4,27,7,1,"slate"); r(4,29,5,1,"grey2"); }
  }
  if (p.type === "kitchen-bench" && use.coffee) {
    r(6,-2,7,7,"ink"); r(7,0,5,4,"white"); r(8,-2,2,3,"brown");
    r(12,1,2,2,"white"); r(7,2,5,1,"red"); r(12,-5,2,2,"green0");
  }
}
