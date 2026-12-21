// Furniture sprites, all drawn with fillRect. Oblique 3/4 view: top face shifted up by the height, front face below.
// Light from the top-left. Outline = charcoal. Footprint (x, y, w, d) is in source pixels inside the sprite canvas.
import { Pen, hash2 } from "./gfx.js";
import { textWidth, drawText } from "./font.js";
import { OVERRIDES } from "./data.js";

const PAD0 = 3;
// Each entry: rise (extra pixels above the footprint), draw(P, x, y, w, d, ex, O, F).
// O collects dynamic bits: O.screens, O.leds, O.steam. F() returns a second pen for a layer drawn after people.
export const PROPS = {};

function pat(P, x, y, w, h, a, b, c, seed = 1) { // patterned fill (leaf print)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = hash2(i + seed * 7, j * 3 + seed), blob = ((i >> 1) + (j >> 1)) % 3 === 0 && v > 0.35;
    P.p(x + i, y + j, blob ? (v > 0.8 ? c : b) : a);
  }
}

// ---------------------------------------------------------------- desks and chairs
// A monitor turned toward the sitter, seen at 3/4: a lit screen strip on the sitter's side, a dark body, a stand.
// side = -1: the sitter is to the west (screen on the west side); +1: sitter to the east.
function monitor(P, O, bx, by, side, seed) {
  P.r(bx + 2, by + 11, 5, 2, "char2"); P.r(bx + 3, by + 9, 2, 3, "char");                  // base and neck
  const sx = side < 0 ? bx : bx + 3;                                                         // screen strip x
  P.r(bx - 1, by - 1, 9, 12, "ink");                                                          // outline
  P.r(side < 0 ? bx + 5 : bx, by, 3, 10, "char2"); P.hl(side < 0 ? bx + 5 : bx, by, 3, "slate");   // body seen edge-on
  P.r(sx, by, 5, 10, "blue2");
  O.screens.push({ x: sx, y: by, w: 5, h: 10, seed });
}
PROPS.desk = { rise: 30, draw(P, x, y, w, d, ex, O) {
  const H = 9, ty = y - H, sp = ex.spine || "e", n = ex.n || 0, side = sp === "e" ? -1 : 1;
  P.r(x, ty, w, d + H, "char");
  P.r(x + 1, ty + 1, w - 2, d - 1, "white");
  P.vl(x + w - 2, ty + 1, d - 1, "silver"); P.hl(x + 1, ty + d - 1, w - 2, "silver");
  P.r(x + 1, ty + d, w - 2, 3, "cream");
  P.r(x + 1, ty + d + 3, w - 2, H - 4, "grey2");
  P.r(x + 1, ty + d + 3, 3, H - 4, "char"); P.r(x + w - 4, ty + d + 3, 3, H - 4, "char"); P.hl(x + 4, ty + d + 4, w - 8, "char2");   // black frame legs
  // thin black screen frame on the spine edge (white sit-stand desks, black legs and frames: walkthrough w_194..w_197)
  const rx = sp === "e" ? x + w - 3 : x + 1;
  P.r(rx, ty + 2, 2, d - 4, "char"); P.vl(rx, ty + 2, d - 4, "slate");
  // two monitors at the spine, turned toward the sitter
  const mbx = sp === "e" ? x + w - 13 : x + 6;
  monitor(P, O, mbx, ty + 6, side, n * 3 + 1); monitor(P, O, mbx, ty + 26, side, n * 3 + 2);
  // keyboard in front of the sitter, mouse, mug, papers, laptops
  const kx = sp === "e" ? x + 3 : x + w - 8, my2 = ty + (d >> 1) - 6;
  P.r(kx, my2, 5, 12, "char2"); P.r(kx + 1, my2 + 1, 3, 10, "silver"); for (let k = 0; k < 5; k++) P.hl(kx + 1, my2 + 2 + k * 2, 3, "grey0");
  P.r(kx + (sp === "e" ? 7 : -4), my2 + 4, 3, 4, "char"); P.p(kx + (sp === "e" ? 8 : -3), my2 + 4, "slate");
  P.r(x + (sp === "e" ? 4 : w - 9), ty + 4, 4, 4, "white"); P.r(x + (sp === "e" ? 4 : w - 9), ty + 4, 4, 2, "red"); P.p(x + (sp === "e" ? 8 : w - 10), ty + 5, "white");
  if (n % 3 === 1) { const lx = sp === "e" ? x + 3 : x + w - 10; P.r(lx, ty + d - 13, 7, 9, "silver"); P.r(lx, ty + d - 13, 7, 2, "char"); P.r(lx + 1, ty + d - 12, 5, 1, "blue0"); P.frame(lx, ty + d - 13, 7, 9, "grey1"); }
  if (n === 0 || n === 5) { const lx = sp === "e" ? x + 12 : x + 4; P.r(lx, ty + d - 9, 6, 7, "silver"); P.r(lx, ty + d - 9, 6, 2, "char"); P.p(lx + 2, ty + d - 8, "blue0"); }
  if (n === 2 || n === 3) { const lx = sp === "e" ? x + 3 : x + w - 10; P.r(lx, ty + 4, 7, 5, "char"); P.r(lx + 1, ty + 5, 5, 3, "white"); P.hl(lx + 1, ty + 5, 5, "silver"); P.disc(lx + 3, ty - 1, 4, 5, "green", "green2"); P.p(lx + 2, ty - 3, "green0"); P.p(lx + 5, ty + 1, "green0"); }   // a plant on some desks
  if (n % 2 && n !== 3) { P.r(x + (sp === "e" ? 4 : w - 10), ty + d - 22, 6, 5, "cream"); P.hl(x + (sp === "e" ? 4 : w - 10), ty + d - 22, 6, "white"); }
} };

// Office chair, seen from above at 3/4: 5-point base, round seat, 2 arms, round back. face = direction the sitter looks.
function officeChair(P, x, y, f, back, G) {
  const cx = x + 8, cy = y + 8;
  for (const [dx, dy] of [[0, -6], [6, -2], [4, 5], [-4, 5], [-6, -2]]) { P.line(cx, cy + 4, cx + dx, cy + 4 + dy, "char"); P.p(cx + dx, cy + 4 + dy, "ink"); }   // 5-point star
  P.r(cx - 1, cy + 1, 3, 4, "char2");
  const seat = () => { P.ell(cx, cy - 1, 6, 5, "char"); P.ell(cx, cy - 2, 5, 4, "char2"); P.hl(cx - 3, cy - 4, 4, "slate"); };
  const arms = (horiz) => { if (horiz) { P.r(cx - 5, cy - 6, 8, 2, "char"); P.r(cx - 5, cy + 2, 8, 2, "char"); P.hl(cx - 5, cy - 6, 8, "slate"); P.hl(cx - 5, cy + 2, 8, "slate"); } else { P.r(cx - 7, cy - 5, 2, 7, "char"); P.r(cx + 6, cy - 5, 2, 7, "char"); } };
  if (f === "e") { seat(); arms(true); P.ell(cx - 6, cy - 4, 2, 6, "char"); P.ell(cx - 6, cy - 4, 1, 5, back); P.p(cx - 6, cy - 8, "white"); }
  else if (f === "w") { seat(); arms(true); P.ell(cx + 6, cy - 4, 2, 6, "char"); P.ell(cx + 6, cy - 4, 1, 5, back); P.p(cx + 6, cy - 8, "white"); }
  else if (f === "s") { P.ell(cx, cy - 9, 6, 2, "char"); P.ell(cx, cy - 9, 5, 1, back); seat(); arms(false); }
  else { seat(); arms(false); const q = G(); q.ell(cx, cy + 4, 6, 2, "char"); q.ell(cx, cy + 4, 5, 1, back); q.hl(cx - 3, cy + 3, 5, "white"); }
}
PROPS.chair = { rise: 14, draw(P, x, y, w, d, ex, O, F) { officeChair(P, x, y, ex.face || "e", "slate", F); } };
PROPS["office-chair"] = { ...PROPS.chair };
PROPS["chair-red"] = { rise: 14, draw(P, x, y, w, d, ex, O, F) { officeChair(P, x, y, ex.face || "s", "red", F); } };
PROPS["aud-chair"] = { rise: 12, draw(P, x, y, w, d) { // black chair, as in frames h_089 / h_090: orange seat patch, small orange insert in the back (faces west)
  P.r(x + 1, y + d - 3, 2, 3, "char"); P.r(x + w - 6, y + d - 3, 2, 3, "char"); P.r(x + 1, y + 1, 2, 3, "char"); P.r(x + w - 6, y + 1, 2, 3, "char");
  P.box(x + w - 5, y + 3, 4, d - 6, 6, { top: "char2", hi: "slate", front: "char", lo: "ink" });
  P.r(x + w - 4, y + 5, 2, 4, "orange"); P.p(x + w - 4, y + 5, "orange0");                                     // orange insert on the back
  P.box(x + 1, y + 2, w - 6, d - 4, 3, { top: "char2", hi: "slate", front: "char", lo: "ink" });              // the seat runs right up to the back
  P.r(x + 3, y + 4 - 3, w - 10, d - 8, "orange"); P.hl(x + 3, y + 4 - 3, w - 10, "orange0");                   // orange seat patch inside the black rim
} };
PROPS.stool = { rise: 8, draw(P, x, y, w, d) {
  P.r(x + 2, y + d - 3, 2, 3, "char"); P.r(x + w - 4, y + d - 3, 2, 3, "char");
  P.disc(x + 5, y + 3, 5, 3, "char2", "char"); P.hl(x + 3, y + 1, 4, "slate");
} };

// ---------------------------------------------------------------- kitchen
PROPS["kitchen-bench"] = { rise: 30, draw(P, x, y, w, d, ex, O) {
  const H = 12, ty = y - H;
  P.r(x, ty, w, d + H, "char");
  P.r(x + 1, ty + 1, w - 2, d - 1, "grey0");                       // steel top
  P.r(x + 1, ty + 1, 4, d - 1, "orange");                          // orange splashback on the wall side
  P.vl(x + 1, ty + 1, d - 1, "orange0");
  P.hl(x + 5, ty + 1, w - 6, "silver"); P.vl(x + 5, ty + 1, d - 1, "silver");
  P.vl(x + w - 2, ty + 1, d - 1, "grey1");
  P.r(x + 1, ty + d, w - 2, H - 1, "char2");                       // cabinet front
  for (let k = 0; k < 5; k++) P.hl(x + 1, ty + d + 1 + k * 2, w - 2, k % 2 ? "char2" : "slate");
  P.hl(x + 1, ty + d + H - 2, w - 2, "ink");
  // cabinet doors seen as ticks on the top edge (east edge, facing the room)
  for (let j = 10; j < d - 4; j += 22) P.r(x + w - 4, ty + j, 2, 8, "slate");
  for (const it of ex.items || []) {                                   // coffee machine and sink stand on the bench top
    const o2 = { screens: [], leds: [] };
    PROPS[it.type].draw(P, x + it.dx, ty + it.dy, it.w, it.d, {}, o2);
    if (o2.steam) O.steam = o2.steam;
  }
} };
PROPS.fridge = { rise: 28, draw(P, x, y, w, d) {
  // stainless steel French-door fridge with a water dispenser (walkthrough w_166): silver, brushed, 2 tall door handles, a bottom drawer
  const H = 26, ty = y - H;
  P.box(x, y, w, d, H, { top: "silver", hi: "white", front: "grey0", lo: "grey2" });
  for (let i = 3; i < w - 3; i += 3) P.vl(x + i, ty + d + 1, H - 3, "silver");                          // brushed lines on the side
  P.r(x + w - 9, ty + 2, 7, d - 4, "grey0"); P.vl(x + w - 9, ty + 2, d - 4, "white"); P.vl(x + w - 3, ty + 2, d - 4, "grey1");   // east doors seen from above
  P.hl(x + w - 9, ty + 2 + ((d - 4) >> 1), 7, "grey2");                                                // the split between the 2 French doors
  P.vl(x + w - 7, ty + 4, 7, "white"); P.vl(x + w - 7, ty + d - 11, 7, "white");                       // 2 long handles
  P.r(x + w - 6, ty + 13, 3, 5, "char"); P.r(x + w - 5, ty + 14, 1, 3, "blue0");                         // water dispenser recess
  P.p(x + w - 6, ty + 20, "red"); P.p(x + w - 4, ty + 22, "blue0"); P.p(x + w - 6, ty + 24, "timber"); P.p(x + w - 4, ty + 26, "green0");   // fridge magnets
  P.hl(x + 2, ty + d + H - 7, w - 4, "grey2");                                                          // the bottom freezer drawer line
} };
PROPS["oven-tower"] = { rise: 28, draw(P, x, y, w, d) {
  const H = 26, ty = y - H;
  P.box(x, y, w, d, H, { top: "char2", hi: "slate", front: "char", lo: "ink" });
  P.r(x + w - 8, ty + 2, 6, d - 4, "char2"); P.vl(x + w - 8, ty + 2, d - 4, "slate");
  P.r(x + w - 7, ty + 6, 4, 8, "ink"); P.r(x + w - 7, ty + 16, 4, 6, "blue2"); // microwave and oven windows
  P.r(x + 3, ty + d + 3, w - 6, 3, "slate"); P.r(x + 3, ty + d + 9, w - 6, 3, "slate"); P.r(x + 3, ty + d + 15, w - 6, 3, "slate"); // drawers
} };
PROPS.coffee = { rise: 14, draw(P, x, y, w, d, ex, O) {
  P.box(x, y, w, d, 8, { top: "char2", hi: "slate", front: "char", lo: "ink" });
  P.r(x + 2, y - 8 + 3, w - 4, 3, "red"); P.hl(x + 2, y - 8 + 3, w - 4, "red0");
  P.r(x + 4, y + 2, 5, 3, "white"); P.hl(x + 4, y + 2, 5, "silver");                 // cup
  O.steam = { x: x + 6, y: y - 10 };
} };
PROPS.sink = { rise: 4, draw(P, x, y, w, d) {
  P.r(x, y, w, d, "char"); P.r(x + 1, y + 1, w - 2, d - 2, "silver");
  P.r(x + 3, y + 3, w - 8, d - 9, "grey1"); P.frame(x + 3, y + 3, w - 8, d - 9, "grey2");
  P.r(x + w - 5, y + 3, 3, 8, "grey2"); P.r(x + w - 5, y + d - 6, 3, 3, "grey2");
  P.r(x + w - 5, y + d / 2 - 1, 4, 2, "white"); P.p(x + w - 5, y + d / 2 - 2, "char"); // tap
} };
PROPS.bin = { rise: 8, draw(P, x, y, w, d) {
  P.r(x + 1, y + 4, w - 2, d - 5, "slate"); P.disc(x + w / 2 | 0, y + 4, 5, 3, "grey2", "char"); P.r(x + 2, y + 6, 1, d - 8, "grey2");
  P.ell(x + w / 2 | 0, y + 4, 3, 1, "char2");
} };
PROPS["server-rack"] = { rise: 28, draw(P, x, y, w, d, ex, O) {
  const H = 26, ty = y - H;
  P.box(x, y, w, d, H, { top: "char2", hi: "slate", front: "ink", lo: "ink" });
  for (let k = 0; k < 5; k++) { P.r(x + 2, ty + d + 2 + k * 5, w - 4, 3, "char"); P.hl(x + 2, ty + d + 2 + k * 5, w - 4, "slate"); }
  O.leds.push({ x: x + 3, y: ty + d + 3, w: 2, h: 1, cols: ["green", "green0", "green"], period: 1.1, ph: 0 }, { x: x + 3, y: ty + d + 8, w: 2, h: 1, cols: ["blue0", "blue", "char"], period: 0.7, ph: 3 },
    { x: x + 3, y: ty + d + 13, w: 2, h: 1, cols: ["orange", "char", "orange"], period: 1.9, ph: 1 }, { x: x + 3, y: ty + d + 18, w: 2, h: 1, cols: ["green0", "green", "green0"], period: 0.9, ph: 2 });
  // cables: 3 coloured leads on the EAST side of the rack, the open side that faces the kitchen (the silver fridge hides its front, w_166). They leave the
  // rack at the top edge, hang down the side and loop on the floor beside it.
  const cx = x + w, cb = ty + d + 2, floor = y + d + 3;
  P.vl(cx, ty + 3, floor - ty - 3, "blue"); P.vl(cx + 1, ty + 5, floor - ty - 5, "red"); P.vl(cx + 2, ty + 4, floor - ty - 4, "timber");
  P.hl(cx - 1, ty + 3, 4, "char"); P.p(cx - 1, cb, "char");                                                       // the lead sockets on the rack's top edge
  P.hl(cx, floor, 5, "red"); P.p(cx + 4, floor - 1, "red"); P.hl(cx + 1, floor + 1, 4, "blue"); P.p(cx + 5, floor, "timber"); P.p(cx + 3, floor + 2, "timber");
} };
PROPS["kitchen-island"] = { rise: 16, draw(P, x, y, w, d, ex, O) {
  const H = 12, ty = y - H;
  P.r(x, ty, w, d + H, "char");
  P.r(x + 1, ty + 1, w - 2, d - 1, "timber");
  for (let j = 7; j < d - 2; j += 8) P.hl(x + 1, ty + j, w - 2, "timber2");   // planks
  P.vl(x + 1, ty + 1, d - 1, "timber0"); P.hl(x + 1, ty + 1, w - 2, "timber0");
  P.vl(x + w - 2, ty + 1, d - 1, "timber2"); P.hl(x + 1, ty + d - 1, w - 2, "timber2");
  P.r(x + 1, ty + d, w - 2, H - 1, "grey2");                                    // gap under the top
  P.r(x + 1, ty + d, w - 2, 2, "timber2");
  P.r(x + 1, ty + d + 2, 3, H - 3, "char"); P.r(x + w - 4, ty + d + 2, 3, H - 3, "char");    // black frame legs
  P.hl(x + 1, ty + d + 7, w - 2, "char");
  // fruit bowl, mugs, laptop
  P.disc(x + 15, ty + 24, 6, 4, "white", "char"); P.p(x + 13, ty + 22, "red"); P.p(x + 16, ty + 22, "orange"); P.p(x + 15, ty + 24, "green0");
  P.r(x + 6, ty + 52, 4, 4, "white"); P.r(x + 6, ty + 52, 4, 2, "red"); P.r(x + 20, ty + 60, 4, 4, "white"); P.r(x + 20, ty + 60, 4, 2, "blue");
  P.r(x + 8, ty + 80, 14, 9, "char"); P.r(x + 9, ty + 81, 12, 6, "blue0"); P.r(x + 7, ty + 89, 16, 2, "silver");
  P.r(x + 18, ty + 100, 5, 5, "white"); P.hl(x + 18, ty + 100, 5, "cream"); // cake box
} };

// ---------------------------------------------------------------- reception, foyer, lounge
PROPS["reception-desk"] = { rise: 30, draw(P, x, y, w, d, ex, O) {
  const H = 14, ty = y - H;
  P.r(x, ty, w, d + H, "char");
  P.r(x + 1, ty + 1, w - 2, d - 1, "white");
  // faceted top: the south-east part is in shade, along a diagonal crease
  for (let i = 0; i < w - 2; i++) { const cut = Math.round((d - 1) * Math.max(0, (i - w * 0.42) / (w * 0.58))); P.r(x + 1 + i, ty + 1 + cut, 1, d - 1 - cut, i > w * 0.42 ? "cream" : "white"); }
  P.hl(x + 1, ty + d - 1, w - 2, "silver"); P.vl(x + w - 2, ty + 1, d - 1, "silver");
  // front (south) face: three facets
  P.r(x + 1, ty + d, w - 2, H - 1, "cream");
  P.r(x + 1, ty + d, 24, H - 1, "white"); P.r(x + 25, ty + d, w - 52, H - 1, "cream"); P.r(x + w - 27, ty + d, 26, H - 1, "silver");
  P.vl(x + 25, ty + d, H - 1, "grey0"); P.vl(x + w - 27, ty + d, H - 1, "grey1");
  for (let k = 0; k < 6; k++) P.p(x + 2 + k, ty + d + 1 + k, "white");
  P.hl(x + 1, ty + d + H - 2, w - 2, "grey0");
  P.r(x + w / 2 - 9 | 0, ty + d + 3, 18, 7, "red"); P.hl(x + w / 2 - 9 | 0, ty + d + 3, 18, "red0"); drawText(P.g, x + w / 2 - 7 | 0, ty + d + 4, "SSW", "white");
  // monitor (seen from the back), bell, vase with red berries
  // monitor between the 2 chairs (x + 29, 13 wide), so both faces show; a bell; a small pen pot
  P.r(x + 29, ty - 7, 13, 9, "ink"); P.r(x + 30, ty - 6, 11, 7, "char2"); P.r(x + 34, ty + 2, 4, 3, "slate"); P.hl(x + 29, ty - 7, 13, "slate");
  P.r(x + 10, ty + 5, 4, 3, "silver"); P.hl(x + 10, ty + 5, 4, "white");
  P.r(x + w - 10, ty + 3, 4, 5, "red2"); P.hl(x + w - 10, ty + 3, 4, "red");
} };
PROPS.kiosk = { rise: 36, draw(P, x, y, w, d, ex, O) {
  const H = 34, ty = y - H;
  P.box(x, y, w, d, H, { top: "char2", hi: "slate", front: "ink", lo: "ink" });
  P.r(x + 2, ty + d + 2, w - 4, 24, "white");
  P.frame(x + 1, ty + d + 1, w - 2, 26, "char2");
  O.screens.push({ x: x + 2, y: ty + d + 2, w: w - 4, h: 24, mode: "kiosk" });
  P.r(x + 3, ty + d + 29, w - 6, 2, "slate");
} };
PROPS["merch-rack"] = { rise: 36, draw(P, x, y, w, d) {
  // The yak rack (walkthrough w_33..w_37): a black open shelf with mugs, small plush yaks and hoodies. 3 shelves, seen 3/4 from the street.
  // A shelf board is d px deep; items stand with their base 8 px below the board's back edge, so the board above never hides them.
  const shelf = (h) => { const sy = y - h; P.r(x, sy, w, d, "char"); P.r(x + 1, sy + 1, w - 2, d - 3, "char2"); P.hl(x + 1, sy + 1, w - 2, "slate"); P.hl(x, sy + d - 1, w, "ink"); return y - h + 8; };
  P.vl(x + 1, y - 30, 31, "ink"); P.vl(x + w - 2, y - 30, 31, "ink");                                                                // back posts
  let b = shelf(5);                                                                                                                 // low shelf: a potted plant and 2 plush yaks
  P.disc(x + 5, b - 7, 3, 3, "green", "green2"); P.r(x + 3, b - 4, 5, 4, "orange2"); P.hl(x + 3, b - 4, 5, "orange");
  P.r(x + 12, b - 5, 7, 5, "timber2"); P.r(x + 17, b - 8, 4, 4, "timber2"); P.p(x + 20, b - 7, "ink"); P.hl(x + 12, b - 5, 7, "timber"); P.r(x + 13, b, 2, 1, "ink"); P.r(x + 17, b, 2, 1, "ink");   // brown plush yak
  P.r(x + 24, b - 5, 7, 5, "cream"); P.r(x + 29, b - 8, 4, 4, "cream"); P.p(x + 32, b - 7, "ink"); P.hl(x + 24, b - 5, 7, "white"); P.r(x + 25, b, 2, 1, "ink"); P.r(x + 29, b, 2, 1, "ink");           // white plush yak
  b = shelf(16);                                                                                                                    // middle shelf: mugs
  for (let k = 0; k < 6; k++) { const mx0 = x + 3 + k * 6, c = k % 3 === 1 ? "char" : k % 3 === 2 ? "cream" : "white"; P.r(mx0, b - 5, 4, 5, c); P.p(mx0 + 4, b - 3, c); P.hl(mx0, b - 5, 4, k % 3 === 1 ? "slate" : "grey1"); }
  b = shelf(27);                                                                                                                    // top shelf: folded hoodies
  P.r(x + 3, b - 5, 10, 5, "red"); P.hl(x + 3, b - 5, 10, "red0"); P.r(x + 13, b - 4, 3, 2, "red2");
  P.r(x + 15, b - 6, 10, 6, "char2"); P.hl(x + 15, b - 6, 10, "slate"); P.r(x + 25, b - 4, 3, 2, "ink");
  P.r(x + 27, b - 5, 9, 5, "grey1"); P.hl(x + 27, b - 5, 9, "silver");
  P.vl(x + 1, y - 29, 30, "char"); P.vl(x + w - 2, y - 29, 30, "char");                                                               // front posts
  P.hl(x, y + d - 1, w, "ink");
} };
PROPS.plant = { rise: 24, frames: 3, draw(P, x, y, w, d, ex, O, F, fr = 0) {
  const sw = [0, 1, 0, -1][fr] || 0;
  P.r(x + 2, y + 4, w - 4, d - 4, "char"); P.r(x + 3, y + 5, w - 6, d - 6, "orange2"); P.hl(x + 3, y + 5, w - 6, "orange"); P.hl(x + 3, y + 4, w - 6, "char2");
  const lf = (cx, cy, rx, ry) => P.disc(cx + sw, cy, rx, ry, "green", "green2");
  lf(x + 3, y - 8, 4, 6); lf(x + w - 4, y - 7, 4, 6); lf(x + 6, y - 14, 5, 6); lf(x + 7, y - 4, 5, 5); lf(x + 10, y - 11, 3, 5);
  P.p(x + 5 + sw, y - 16, "green0"); P.p(x + 2 + sw, y - 10, "green0"); P.p(x + 9 + sw, y - 12, "green0"); P.p(x + 8 + sw, y - 6, "green0");
  P.vl(x + 7, y - 2, 6, "green2");
} };
PROPS["booth-pod"] = { rise: 24, keyTop: true, draw(P, x, y, w, d, ex, O, F) {
  // Cut-away booth that OPENS TO THE WEST, toward the stage (walkthrough w_116..w_121). The back (north) wall and the east end wall are tall grey
  // fabric panels; benches in cream leather run along the north and south walls; a white table sits between them; a TV hangs on the east end wall;
  // a red LED strip runs along the north wall. This pen = far walls, floor, benches, table (drawn BEFORE walkers); the front pen F = the low
  // near (south) wall (drawn AFTER walkers). Sizes come from OVERRIDES.podParts, the same numbers the walk audit uses.
  const part = (name) => { const r = OVERRIDES.podParts.find(q => q[0] === name); return { x: x + Math.round((r[1] - 9.0) * 32), y: y + Math.round((r[2] - 10.7) * 32), w: Math.round(r[3] * 32), d: Math.round(r[4] * 32) }; };
  const bn = part("benchN"), bs = part("benchS"), tb = part("table"), we = part("wallE");
  const top = y - 21, base = y + 7;
  // floor (light, warm grey) with a darker strip under the table
  P.r(x, y + 3, w - 8, d - 3, "silver"); P.hl(x, y + 3, w - 8, "grey1"); P.r(tb.x - 2, tb.y - 2, tb.w + 4, tb.d + 6, "grey0");
  // north (back) wall: inner face, quilted grey fabric panels, white roof lip
  P.r(x - 1, top - 1, w + 2, base - top + 2, "char"); P.r(x, top, w, base - top, "grey0");
  for (let sx = x + 14; sx < x + w - 8; sx += 14) P.vl(sx, top + 3, base - top - 3, "grey1");
  P.hl(x, top + 11, w - 8, "grey1"); P.hl(x, base - 1, w - 8, "grey2");
  P.r(x, top, w, 3, "white"); P.hl(x, top + 3, w, "silver"); P.vl(x, top, base - top, "white");
  // east end wall (edge-on, taller on the near side) with the TV on its west face
  P.r(we.x - 1, top - 1, we.w + 2, d + 22, "char"); P.r(we.x, top, we.w, d + 20, "grey1"); P.r(we.x, top, we.w, 3, "white"); P.vl(we.x, top + 3, d + 17, "grey0"); P.vl(we.x + we.w - 1, top + 3, d + 17, "grey2");
  const tvx = we.x - 8;
  P.r(tvx - 1, y - 4, 9, 22, "char"); P.r(tvx, y - 3, 8, 20, "ink"); P.vl(tvx, y - 3, 20, "slate"); P.r(tvx + 1, y - 2, 6, 18, "navy"); O.screens.push({ x: tvx + 1, y: y - 2, w: 6, h: 18, mode: "dark" });
  // the red LED strip along the north wall, pulsing, with a 1 px glow row under it
  P.r(x + 6, top + 14, w - 22, 2, "red2"); P.hl(x + 6, top + 16, w - 22, "red0");
  O.leds.push({ x: x + 6, y: top + 14, w: w - 22, h: 2, cols: ["red2", "red", "red0", "red"], period: 3.2, ph: 0, smooth: true });
  // cream leather benches: a seat box with a padded back against the north wall (the south bench shows its seat only; its back is the near wall)
  P.r(bn.x, bn.y - 13, bn.w, 11, "cream"); P.hl(bn.x, bn.y - 13, bn.w, "white"); P.hl(bn.x, bn.y - 3, bn.w, "silver");
  for (let sx = bn.x + 12; sx < bn.x + bn.w - 4; sx += 13) P.vl(sx, bn.y - 12, 9, "silver");
  for (const b of [bn, bs]) {
    P.box(b.x, b.y, b.w, b.d, 3, { top: "cream", hi: "white", front: "silver", lo: "grey0" }); roundBox(P, b.x, b.y - 3, b.w, b.d + 3);
    for (let sx = b.x + 13; sx < b.x + b.w - 4; sx += 13) P.vl(sx, b.y - 2, b.d - 2, "silver");           // 3 cushions
  }
  // white table on a black pedestal, with a soft shadow on the floor
  P.r(tb.x + 3, tb.y + 4, tb.w, tb.d, "grey1"); P.r(tb.x + (tb.w >> 1) - 3, tb.y - 3, 7, tb.d + 3, "char");
  P.r(tb.x, tb.y - 8, tb.w, tb.d, "char"); P.r(tb.x + 1, tb.y - 7, tb.w - 2, tb.d - 2, "white"); P.hl(tb.x + 1, tb.y - 7, tb.w - 2, "white"); P.vl(tb.x + tb.w - 2, tb.y - 7, tb.d - 2, "silver");
  P.r(tb.x, tb.y - 8 + tb.d, tb.w, 3, "char"); P.r(tb.x + 1, tb.y - 8 + tb.d, tb.w - 2, 2, "silver");
  // the low near (south) wall goes in the front pen, so walkers inside the pod are never hidden by it
  const G = F();
  G.r(x, y + d - 13, w, 13, "char"); G.r(x + 1, y + d - 12, w - 2, 11, "silver"); G.r(x + 1, y + d - 12, w - 2, 2, "white"); G.hl(x + 1, y + d - 10, w - 2, "grey0");
  for (let sx = x + 14; sx < x + w - 8; sx += 14) G.vl(sx, y + d - 9, 7, "grey0");
  G.hl(x + 1, y + d - 3, w - 2, "grey1"); G.hl(x + 1, y + d - 1, w - 2, "char");
} };
const leaf = (P, x, y) => { P.p(x, y, "slate"); P.p(x + 1, y + 1, "char2"); P.p(x + 2, y + 2, "slate"); P.p(x + 1, y, "grey2"); P.p(x + 2, y + 1, "grey2"); P.p(x, y + 2, "grey2"); };
// punch the 4 outer corner pixels of a box (round corners)
function roundBox(P, x, topY, w, totalH) { for (const [cx, cy] of [[x, topY], [x + w - 1, topY], [x, topY + totalH - 1], [x + w - 1, topY + totalH - 1]]) P.g.clearRect(cx, cy, 1, 1); }
// Armchair: ONE side-profile silhouette with ONE outline (it faces west). Light grey body, solid leaf triangles like frame h_078.
// Rows are relative to the footprint top y: back y-2..y+22, seat top y+12 with a front face down to y+22, legs y+22..y+26.
PROPS["armchair-pattern"] = { rise: 12, draw(P, x, y, w, d, ex) {
  if (ex.face === "n") {
    // Seen from behind: the chair stands with its back against the pod's north side wall and its seat faces north, onto the open floor
    // (frames w_078, w_108). The viewer is south of it, so the tall back with the leaf print faces us; the seat shows as a sliver above the back.
    const W = 26, yb = y + d, bx = x + 1, bw = W - 2, top = y - 1, bot = yb - 5, pix = new Set();
    P.r(x + 3, y - 7, W - 6, 7, "char"); P.r(x + 4, y - 6, W - 8, 5, "silver"); P.hl(x + 4, y - 6, W - 8, "white"); P.hl(x + 4, y - 2, W - 8, "grey1");       // seat cushion top
    for (const lx of [x + 2, x + W - 6]) { P.r(lx - 1, bot - 1, 6, 8, "char"); P.r(lx, bot, 4, 6, "timber"); P.vl(lx, bot, 6, "timber2"); }                  // legs
    for (const ax of [x - 3, x + W - 3]) { P.r(ax, y + 5, 6, bot - y - 3, "char"); P.r(ax + 1, y + 6, 4, bot - y - 5, "grey1"); P.hl(ax + 1, y + 6, 4, "grey0"); }   // arms
    P.r(bx - 1, top - 1, bw + 2, bot - top + 2, "char"); P.r(bx, top, bw, bot - top, "grey0"); P.hl(bx, top, bw, "silver"); P.hl(bx, bot - 1, bw, "grey1");     // the back
    roundBox(P, bx - 1, top - 1, bw + 2, bot - top + 2); P.g.clearRect(bx, top - 1, 1, 1); P.g.clearRect(bx + bw - 1, top - 1, 1, 1);
    for (let j = top + 2; j < bot - 2; j++) for (let i = bx + 1; i < bx + bw - 1; i++) pix.add(i + "," + j);
    const tri = (tx, ty, flip, col) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) { const px = flip ? tx + 3 - i : tx + i, py = ty + j; if (pix.has(px + "," + py)) P.p(px, py, col); } };
    for (let j = top, row = 0; j < bot; j += 5, row++) for (let i = bx + 1 + (row % 2) * 2; i < bx + bw; i += 5) tri(i, j, (row + (i >> 2)) % 2, (row + (i / 5 | 0)) % 2 ? "slate" : "char2");
    return;
  }
  const rects = [];                                                           // [x0, y0, x1, y1, kind]
  for (let r = y - 2; r < y + 22; r++) {                                      // back: 7 px wide, leans 1 px east for every 6 rows up, rounded top
    const o = ((y + 21 - r) / 6) | 0; let a = x + 19 + o, b = x + 26 + o;
    if (r === y - 2) { a += 2; b -= 2; } else if (r === y - 1) { a += 1; b -= 1; }
    rects.push([a, r, b, r + 1, "body"]);
  }
  rects.push([x + 4, y + 12, x + 19, y + 22, "body"]);                        // seat: 15 px west of the back
  rects.push([x + 6, y + 8, x + 19, y + 9, "body"], [x + 5, y + 9, x + 19, y + 12, "body"]);   // arm: 1 low padded block in the body fabric, top-left corner rounded
  rects.push([x + 5, y + 22, x + 8, y + 26, "leg"], [x + 15, y + 22, x + 18, y + 26, "leg"]);   // 2 legs that touch the body
  for (const [a, b, c, e] of rects) P.r(a - 1, b - 1, c - a + 2, e - b + 2, "char");           // one outline around the union
  const pix = new Set();
  for (const [a, b, c, e, k] of rects) { P.r(a, b, c - a, e - b, k === "leg" ? "timber" : "grey0"); if (k === "body") for (let j = b; j < e; j++) for (let i = a; i < c; i++) pix.add(i + "," + j); }
  P.r(x + 4, y + 12, 15, 3, "silver"); P.hl(x + 4, y + 15, 15, "grey1");        // seat top (light) over its front face
  P.hl(x + 6, y + 11, 13, "grey1");                                              // the arm's lower edge, where it meets the seat
  for (let i = x + 4; i < x + 19; i++) for (let j = y + 12; j <= y + 15; j++) pix.delete(i + "," + j);
  // Print: solid leaf triangles, about 25% of the fabric. None on the top 2 rows of the back, the seat top, or any edge pixel.
  for (let i = x + 12; i < x + 32; i++) { pix.delete(i + "," + (y - 2)); pix.delete(i + "," + (y - 1)); }
  const edge = []; for (const k of pix) { const [i, j] = k.split(",").map(Number); if (!pix.has((i - 1) + "," + j) || !pix.has((i + 1) + "," + j) || !pix.has(i + "," + (j - 1)) || !pix.has(i + "," + (j + 1))) edge.push(k); }
  for (const k of edge) pix.delete(k);
  P.vl(x + 5, y + 22, 4, "timber2"); P.vl(x + 16, y + 22, 4, "timber2");
  const tri = (tx, ty, flip, col) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) { const px = flip ? tx + 3 - i : tx + i, py = ty + j; if (pix.has(px + "," + py)) P.p(px, py, col); } };
  for (let j = y - 2, row = 0; j < y + 22; j += 5, row++) for (let i = x + 2 + (row % 2) * 2; i < x + 30; i += 5) tri(i, j, (row + (i >> 2)) % 2, (row + (i / 5 | 0)) % 2 ? "slate" : "char2");   // lattice 5 x 5: 25% cover
} };
PROPS["long-table"] = { rise: 14, draw(P, x, y, w, d) {
  const H = 10, ty = y - H;
  P.r(x, ty, w, d + H, "char"); P.r(x + 1, ty + 1, w - 2, d - 1, "white"); P.hl(x + 1, ty + 1, w - 2, "white");
  P.hl(x + 1, ty + d - 1, w - 2, "silver"); P.vl(x + w - 2, ty + 1, d - 1, "silver");
  P.r(x + 1, ty + d, w - 2, 2, "cream"); P.r(x + 1, ty + d + 2, w - 2, H - 3, "grey2");
  for (const lx of [x + 3, x + w / 3 | 0, x + 2 * w / 3 | 0, x + w - 5]) P.r(lx, ty + d + 2, 2, H - 3, "char");
  P.r(x + 10, ty + 5, 5, 4, "white"); P.r(x + 10, ty + 5, 5, 2, "red"); P.r(x + w - 24, ty + 6, 10, 6, "char"); P.r(x + w - 23, ty + 7, 8, 4, "blue0");
} };
PROPS["egg-chair"] = { rise: 24, draw(P, x, y, w, d, ex, O, F) {
  // A round white shell about 30 x 34 px on a small white pedestal, with a big red opening seen at 3/4.
  const f = ex.face || "n", cx = x + (w >> 1), cy = y + (d >> 1);
  P.r(cx - 6, y + d - 3, 13, 3, "char"); P.r(cx - 5, y + d - 3, 11, 2, "silver"); P.hl(cx - 4, y + d - 3, 5, "white");      // pedestal foot
  P.r(cx - 2, y + d - 9, 5, 6, "char"); P.r(cx - 1, y + d - 9, 3, 6, "white");                                          // stem
  const sy = cy - 6;                                                                                                    // shell centre row
  const shell = (Q) => { Q.ell(cx, sy, 15, 17, "char"); Q.ell(cx, sy, 14, 16, "silver"); Q.ell(cx - 1, sy - 1, 13, 15, "white"); Q.ell(cx + 4, sy + 6, 9, 9, "silver"); Q.ell(cx - 5, sy - 8, 6, 5, "white"); Q.p(cx - 7, sy - 11, "white"); };
  shell(P);
  let ox = 0, oy = 0, rx = 10, ry = 10;
  if (f === "w") { ox = -6; oy = 1; rx = 7; ry = 12; } else if (f === "e") { ox = 6; oy = 1; rx = 7; ry = 12; } else if (f === "n") { oy = -4; } else { oy = 4; }
  const ocx = cx + ox, ocy = sy + oy;
  P.ell(ocx, ocy, rx + 1, ry + 1, "char"); P.ell(ocx, ocy, rx, ry, "white");                      // white rim
  P.ell(ocx, ocy, rx - 2, ry - 2, "red2"); P.ell(ocx, ocy + 1, rx - 2, ry - 3, "red"); P.ell(ocx, ocy + 3, rx - 4, ry - 6, "red0");
  P.hl(ocx - rx + 4, ocy - ry + 3, 4, "red0");
  // front layer (drawn over a seated person): the near rim and the lower shell, so the legs are inside the chair
  const G = F(), cut = f === "n" ? ocy + 6 : f === "s" ? ocy + 8 : ocy + 6;
  shell(G); G.g.clearRect(0, 0, G.w, cut);
  G.ell(ocx, ocy + 7, rx, 3, "char"); G.ell(ocx, ocy + 7, rx - 1, 2, "white"); G.g.clearRect(0, 0, G.w, ocy + 5);
  G.hl(ocx - rx + 3, ocy + 9, rx, "silver");
} };
PROPS["bean-bag"] = { rise: 8, draw(P, x, y, w, d, ex) {
  // light grey bean bags with soft creases (walkthrough w_96..w_102; round 13: lighter grey)
  P.ell(x + w / 2 | 0, y + d / 2 | 0, w / 2 | 0, d / 2 | 0, "slate");
  P.ell(x + w / 2 | 0, y + d / 2 - 1 | 0, (w / 2 | 0) - 1, (d / 2 | 0) - 1, "grey1");
  P.ell(x + w / 2 - 2 | 0, y + d / 2 - 3 | 0, (w / 4 | 0), (d / 5 | 0), "silver");
  P.hl(x + 4, y + d - 5, w - 8, "grey2"); P.hl(x + 6, y + (d >> 1) - 1, 6, "grey2"); P.vl(x + (w >> 1) + 3, y + 3, 5, "grey2");
} };

// ---------------------------------------------------------------- The Backend
function worktop(P, x, y, w, d, H, n) {
  const ty = y - H;
  P.r(x, ty, w, d + H, "char"); P.r(x + 1, ty + 1, w - 2, d - 1, "white"); P.hl(x + 1, ty + d - 1, w - 2, "silver"); P.vl(x + w - 2, ty + 1, d - 1, "silver");
  P.r(x + 1, ty + d, w - 2, H - 1, "char2");
  for (let i = 4; i < w - 4; i += 12) P.vl(x + i, ty + d, H - 1, "slate");
  for (let i = 4; i < w - 4; i += 12) P.r(x + i + 3, ty + d + 2, 5, 1, "grey2");
  return ty;
}
PROPS.drawer = { rise: 30, draw(P, x, y, w, d, ex, O) {
  // The L-shaped dark bench with a red splashback (walkthrough w_208, w_211). No computers. Dark top, dark drawers, red glass behind.
  const H = 9, ty = y - H, n = ex.n || 0;
  P.r(x, ty, w, d + H, "char"); P.r(x + 1, ty + 1, w - 2, d - 1, "char2"); P.hl(x + 1, ty + 1, w - 2, "slate"); P.vl(x + 1, ty + 1, d - 1, "slate");
  P.hl(x + 1, ty + d - 1, w - 2, "ink"); P.r(x + 1, ty + d, w - 2, H - 1, "char");
  for (let i = 4; i < w - 4; i += 12) P.vl(x + i, ty + d, H - 1, "ink");
  for (let i = 4; i < w - 4; i += 12) P.r(x + i + 3, ty + d + 2, 5, 1, "slate");
  if (w > d) {   // horizontal run: the red splashback rises behind the bench; a box and papers on some segments
    P.r(x, ty - 7, w, 7, "red2"); P.r(x, ty - 6, w, 5, "red"); P.hl(x, ty - 6, w, "red0");
    if (n % 4 === 1) { P.r(x + 3, ty - 3, 10, 6, "timber2"); P.r(x + 4, ty - 2, 8, 4, "timber"); P.hl(x + 4, ty - 2, 8, "timber0"); }
    if (n % 4 === 2) { P.r(x + 4, ty + 1, 9, 6, "cream"); P.hl(x + 4, ty + 1, 9, "white"); P.r(x + 6, ty + 3, 5, 1, "grey1"); }
  } else {       // east run: the red splashback shows as a raised edge on the wall side; the printer stands on the bench (w_212)
    P.vl(x + w - 3, ty - 6, d + 6, "red2"); P.vl(x + w - 2, ty - 6, d + 6, "red"); P.vl(x + w - 1, ty - 6, d + 6, "red0");
    const py0 = ty + 20;
    P.r(x, py0, 15, 17, "grey2"); P.r(x + 1, py0 + 1, 13, 15, "white"); P.hl(x + 1, py0 + 1, 13, "white"); P.vl(x + 13, py0 + 2, 14, "silver");
    P.r(x + 1, py0 + 9, 13, 3, "silver"); P.hl(x + 1, py0 + 13, 13, "grey1"); P.r(x + 3, py0 + 3, 6, 4, "grey0"); P.hl(x + 3, py0 + 3, 6, "silver"); P.p(x + 12, py0 + 3, "green");
    P.r(x + 2, py0 + 18, 12, 3, "cream"); P.hl(x + 2, py0 + 18, 12, "white");                                  // paper tray
    P.r(x + 3, ty + 4, 9, 5, "cream"); P.hl(x + 3, ty + 4, 9, "white"); P.r(x + 4, ty + 6, 6, 1, "grey1");     // papers
  }
} };
// wall props on the Backend north wall: a letter rack with pigeonholes, and 2 shelves (the front faces south)
PROPS["letter-rack"] = { rise: 40, draw(P, x, y, w, d) {
  const ty = y - 38, h = 20;
  P.r(x, ty, w, h, "char"); P.r(x + 1, ty + 1, w - 2, h - 2, "timber2");
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {                                               // 4 columns x 3 rows of pigeonholes
    const px = x + 2 + c * Math.floor((w - 3) / 4), py = ty + 2 + r * 6, pw = Math.floor((w - 3) / 4) - 1;
    P.r(px, py, pw, 5, "ink"); P.hl(px, py + 4, pw, "char2");
    if ((r * 4 + c) % 3 !== 1) { P.r(px + 1, py + 2, pw - 2, 3, "white"); P.hl(px + 1, py + 2, pw - 2, "silver"); }   // letters in most holes
  }
  P.hl(x, ty - 1, w, "timber"); P.hl(x + 1, ty + 1, w - 2, "timber0");
} };
PROPS["wall-shelf"] = { rise: 36, draw(P, x, y, w, d, ex) {
  const ty = y - 28;
  P.r(x, ty + 5, w, 3, "char"); P.hl(x, ty + 5, w, "slate"); P.r(x + 2, ty + 8, 2, 3, "ink"); P.r(x + w - 4, ty + 8, 2, 3, "ink");   // board and 2 brackets
  const n = ex.n || 0;
  for (let k = 0; k < 3; k++) { const bx = x + 2 + k * 8, c = ["timber2", "grey1", "blue2", "cream"][(n * 2 + k) % 4]; P.r(bx, ty - 2 + (k % 2), 6, 7 - (k % 2), c); P.hl(bx, ty - 2 + (k % 2), 6, "white"); P.vl(bx + 5, ty - 1 + (k % 2), 5, "char"); }   // folders and a box
} };

PROPS.cupboard = { rise: 26, draw(P, x, y, w, d) {
  // charcoal (round 13, finding 9): a dark grey storage unit, not timber
  const H = 24, ty = y - H;
  P.box(x, y, w, d, H, { top: "slate", hi: "grey2", front: "char2", lo: "char", line: "ink" });
  P.r(x + w - 8, ty + 2, 6, d - 4, "char"); P.vl(x + w - 8, ty + 2, d - 4, "slate"); P.hl(x + w - 8, ty + 2 + (d - 4) / 2 | 0, 6, "ink");
  P.vl(x + w - 7, ty + 10, 5, "grey2"); P.vl(x + w - 7, ty + 17, 5, "grey2");
  P.hl(x + 3, ty + d + 6, w - 6, "ink"); P.hl(x + 3, ty + d + 14, w - 6, "ink");
} };

// ---------------------------------------------------------------- kitchen window (walkthrough 2:45, sheet-kitchen-window-tables.jpg)
// Plain black tables in a row under the kitchen's north window, to the right of the server rack; the white window sill above them has small pot plants.
PROPS["black-table"] = { rise: 20, draw(P, x, y, w, d) {
  const H = 14, ty = y - H;
  for (const lx of [x + 2, x + w - 5]) { P.r(lx, ty + d, 3, H, "ink"); P.vl(lx, ty + d, H, "char"); }                                  // legs
  P.r(x, ty, w, d, "ink"); P.r(x + 1, ty + 1, w - 2, d - 2, "char2"); P.hl(x + 1, ty + 1, w - 2, "slate"); P.hl(x + 1, ty + d - 1, w - 2, "char");   // black top
  P.r(x + 1, ty + d, w - 2, 3, "char"); P.hl(x + 1, ty + d, w - 2, "slate");                                                          // front apron
} };
PROPS["window-sill"] = { rise: 24, draw(P, x, y, w, d) {
  P.r(x, y - 9, w, 3, "silver"); P.r(x, y - 9, w, 2, "white"); P.hl(x, y - 6, w, "grey1");                                           // the white sill
  const pots = [[7, "green"], [w * 0.5 | 0, "green0"], [w - 12, "green"]];
  for (const [px, c] of pots) { P.r(px, y - 14, 5, 5, "char"); P.r(px + 1, y - 13, 3, 3, "slate"); P.r(px + 1, y - 19, 3, 5, c); P.p(px, y - 17, "green2"); P.p(px + 4, y - 18, "green2"); P.p(px + 2, y - 20, c); }   // 3 small pot plants
  P.r(w - 28, y - 14, 5, 5, "timber2"); P.frame(w - 28, y - 14, 5, 5, "timber"); P.p(w - 26, y - 12, "red0");                          // a small copper decoration
} };
// ---------------------------------------------------------------- stage
PROPS["tv-stand"] = { rise: 14, pad: 10, draw(P, x, y, w, d, ex, O) {
  // A dark landscape screen 26 x 18 px with a bezel, a small SSW TV graphic, a side edge and 2 posts. The stand footprint is unchanged
  // (11 x 48 px); the screen is drawn turned 3/4 toward the audience, so it reaches 8 px west and 7 px east of the footprint.
  const fx = x - 8, ty = y + 10;
  P.r(fx + 3, ty + 18, 4, 11, "char"); P.vl(fx + 3, ty + 18, 11, "slate"); P.r(fx + 19, ty + 18, 4, 11, "char"); P.vl(fx + 19, ty + 18, 11, "slate");   // 2 posts
  P.r(fx + 1, ty + 28, 8, 2, "ink"); P.r(fx + 17, ty + 28, 8, 2, "ink");                                                                          // feet
  P.r(fx + 26, ty + 1, 3, 17, "char2"); P.vl(fx + 26, ty + 1, 17, "slate"); P.vl(fx + 28, ty + 2, 15, "ink");                                      // side edge
  P.r(fx, ty, 26, 18, "ink"); P.hl(fx, ty, 26, "slate"); P.vl(fx, ty, 18, "slate");                                                               // bezel
  P.r(fx + 1, ty + 1, 24, 16, "navy"); O.screens.push({ x: fx + 1, y: ty + 1, w: 24, h: 16, mode: "ssw" });
} };
PROPS["stage-desk"] = { rise: 24, draw(P, x, y, w, d, ex, O) {
  // Lectern: a large "SSW TV" panel on the side the audience sees (east): vertical white letters and a red TV box.
  const H = 14, ty = y - H;
  P.box(x, y, w, d, H, { top: "char2", hi: "slate", front: "char", lo: "ink" });
  const px = x + w - 10;
  P.r(px, ty + 2, 9, d - 4, "ink"); P.frame(px, ty + 2, 9, d - 4, "slate");
  drawText(P.g, px + 3, ty + 4, "S", "white"); drawText(P.g, px + 3, ty + 10, "S", "white"); drawText(P.g, px + 2, ty + 16, "W", "white");
  P.r(px + 1, ty + 24, 7, 15, "red"); P.frame(px + 1, ty + 24, 7, 15, "red2"); P.hl(px + 2, ty + 25, 5, "red0");
  drawText(P.g, px + 3, ty + 27, "T", "white"); drawText(P.g, px + 3, ty + 33, "V", "white");
  P.r(x + 3, ty + 8, 4, 11, "ink"); P.r(x + 4, ty + 9, 2, 8, "slate");                                // monitor back
  P.r(x + 4, ty + 30, 4, 4, "orange"); P.hl(x + 4, ty + 30, 4, "orange0");                             // little box
  P.r(x + 2, ty + 20, 5, 4, "white"); P.r(x + 5, ty + 19, 3, 3, "white"); P.p(x + 7, ty + 20, "ink");   // a white plush yak on the lectern
  P.r(x + 2, ty + 25, 5, 4, "timber2"); P.r(x + 5, ty + 24, 3, 3, "timber2"); P.p(x + 7, ty + 25, "ink");   // and a brown one
  P.r(x + 1, ty + d, w - 2, 2, "red");                                                                    // red lip at the south end
} };
PROPS.dumbbell = { rise: 6, draw(P, x, y, w, d) {
  P.r(x+1,y+2,w,d,"grey2");
  P.r(x + 4, y + 2, w - 8, 2, "grey1"); P.r(x + 1, y, 4, d, "char"); P.r(x + w - 5, y, 4, d, "char");
  P.hl(x + 1, y, 4, "slate"); P.hl(x + w - 5, y, 4, "slate"); P.r(x, y + 1, 1, d - 2, "ink"); P.r(x + w - 1, y + 1, 1, d - 2, "ink");
} };
PROPS.kettlebell = { rise: 8, draw(P, x, y, w, d) {
  P.ell(x+5,y+7,4,3,"grey2");
  P.disc(x + 4, y + 5, 4, 3, "red", "char"); P.p(x + 3, y + 4, "red0"); P.frame(x + 2, y - 2, 5, 4, "char"); P.hl(x + 3, y - 1, 3, "red2");
} };
PROPS["exit-sign"] = { rise: 0, draw() {} };
PROPS["monkey-rings"] = { rise: 0, draw() {} };
PROPS["stage-platform"] = { rise: 0, draw() {} };
PROPS["berry-plant"] = { rise: 40, frames: 3, draw(P, x, y, w, d, ex, O, F, fr = 0) {
  // a tall white vase with bare twigs and red berries (the arrangement behind the reception desk, frame h_017)
  const sw = [0, 1, 0, -1][fr] || 0, cx = x + (w >> 1);
  P.r(cx - 4, y + 1, 9, 12, "char"); P.r(cx - 3, y + 2, 7, 10, "white"); P.hl(cx - 3, y + 2, 7, "silver"); P.vl(cx + 2, y + 3, 8, "silver"); P.hl(cx - 3, y + 11, 7, "grey0");
  const tips = [[-11, -30], [-6, -36], [0, -38], [6, -35], [11, -29], [-9, -20], [8, -21], [-3, -27], [3, -25]];
  for (const [tx, ty2] of tips) {
    const k = Math.abs(tx) > 5 ? 1 : 0, ex2 = cx + tx + sw * k;
    P.line(cx, y + 2, ex2, y + ty2, "brown");
    P.r(ex2 - 1, y + ty2 - 1, 3, 3, "red"); P.p(ex2 - 1, y + ty2 - 1, "red0"); P.p(ex2 + 1, y + ty2 + 1, "red2");
    P.p(ex2 + (tx < 0 ? 2 : -2), y + ty2 + 4, "red"); P.p(ex2 + (tx < 0 ? 2 : -2), y + ty2 + 5, "red2");
  }
} };
PROPS.pillar = { rise: 14, draw(P, x, y, w, d) {
  // 10 px high: a light grey top, a darker front, and a 1 px collar at the foot
  P.box(x + 1, y, w - 2, d - 1, 10, { top: "grey0", hi: "silver", front: "grey2", lo: "slate" });
  P.hl(x, y + d - 2, w, "grey1"); P.hl(x, y + d - 1, w, "char");
} };

// ---------------------------------------------------------------- builder
export function buildProp(p) {
  const def = PROPS[p.type];
  if (!def) return null;
  const rise = def.rise || 0, PAD = def.pad || PAD0;
  const w = p.pw, d = p.pd;
  const long = (p.rot ? Math.ceil(Math.hypot(w, d)) : w);
  const frames = def.frames || 1, out = { frames: [], front: null, O: { screens: [], leds: [] }, ox: PAD, oy: PAD + rise, sw: w + PAD * 2, sh: rise + d + PAD * 2 + 4 };
  for (let f = 0; f < frames; f++) {
    const P = new Pen(out.sw, out.sh), O = f ? { screens: [], leds: [] } : out.O;
    let G = null; const F = () => G || (G = new Pen(out.sw, out.sh));
    def.draw(P, PAD, PAD + rise, w, d, { ...p, ...(p.ex || {}) }, O, F, f);
    out.frames.push(P); if (f === 0) out.front = G;
  }
  return out;
}
// Shear a sprite so its columns step down along a slope (a rotated unit, kept pixel exact).
export function shear(pen, slope, pad = 0) {
  const extra = Math.ceil(pen.w * Math.abs(slope)) + 2, out = new Pen(pen.w, pen.h + extra);
  for (let x = 0; x < pen.w; x++) out.g.drawImage(pen.cv, x, 0, 1, pen.h, x, Math.round(x * slope) + (slope < 0 ? extra : 0), 1, pen.h);
  return out;
}
