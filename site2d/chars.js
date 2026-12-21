// Chibi people, 16 x 24 source pixels, drawn from rectangles. One look table row makes one person.
// Sheets: walk[dir][0..2], idle[dir], sit[dir]. dir = d (down/south), u (up/north), r (east), l (west).
import { Pen } from "./gfx.js";

const SHADE = { blue: "blue2", red: "red2", green: "green2", orange: "orange2", white: "silver", purple: "char2", pink: "red0", char: "ink", slate: "char2", grey2: "slate", blue2: "navy", char2: "ink",
  grey0: "grey2", ink: "ink", timber: "timber2", brown: "ink", orange2: "brown", silver: "grey1", cream: "grey0", skin0: "skin1", skin1: "skin2", skin2: "brown", slate2: "char2", paver: "grey1" };
const sh = (c) => SHADE[c] || "ink";

// Toby: curl anchors [x, y rel. head top]; each is a light pixel with a dark pixel to its lower right (a C shape).
const CURLS = [[3, -1], [10, -1], [5, 0], [2, 1], [12, 1], [1, 3], [13, 3], [2, 5], [12, 6], [1, 7], [13, 9], [2, 9], [11, 10]];

// Draw one frame into pen P. pose: "stand" | "sit". f: 0,1,2 walk frame (1 = neutral).
function frame(P, look, dir, f, pose = "stand", opt = {}) {
  const [skin, skinLo] = look.skin, hair = look.hairCol, hairHi = look.hairHi, hairLo = look.hairLo || sh(hair);
  const shirt = look.shirt, shirtHi = look.shirtHi, shirtLo = sh(shirt), pants = look.pants, pantsLo = sh(pants);
  const O = "char";
  const sit = pose === "sit", SY = sit ? 3 : 0;
  const step = f === 1 ? 0 : (f === 0 ? -1 : 1);                     // -1: left foot forward, +1: right
  const bob = f === 1 ? 0 : 0;
  const rects = []; // [x, y, w, h, colour] fills; outlines are made from the same rects
  const add = (x, y, w, h, c) => rects.push([x, y, w, h, c]);
  const side = dir === "r" || dir === "l";
  const hy = 1 + SY + (opt.breath ? 1 : 0) + (look.hair === "turban" ? 1 : 0);                          // head top fill row (breath: 1 px lower)
  const alt = opt.alt ? 1 : 0;
  // ---- body
  if (dir === "d" || dir === "u") {
    // legs
    const lL = step === -1 ? 1 : 0, lR = step === 1 ? 1 : 0;          // raised leg (shorter)
    if (!sit) {
      add(5, 17, 3, 4 - lL, pants); add(8, 17, 3, 4 - lR, pants);
      add(5, 21 - lL, 3, 2, look.shoes); add(8, 21 - lR, 3, 2, look.shoes);
    } else if (dir === "d") { add(5, 20, 3, 2, pants); add(8, 20, 3, 2, pants); add(5, 22, 3, 2, look.shoes); add(8, 22, 3, 2, look.shoes); }
    // arms
    const aL = step === 1 ? -1 : (step === -1 ? 1 : 0), aR = -aL;
    const ay = 12 + SY;
    if (!opt.bare) {
      add(2, ay + 1 + aL, 2, 3, shirt); add(2, ay + 4 + aL, 2, 2, skin);
      add(12, ay + 1 + aR, 2, 3, shirt); add(12, ay + 4 + aR, 2, 2, skin);
    }
    add(4, ay, 8, 5, shirt);
    add(4, ay + 5 - 0, 8, 0, shirt);
  } else {
    const s = step * 2;
    if (!sit) {
      add(5 - s, 17, 3, 4, pantsLo); add(8 + s, 17, 3, 4, pants);
      add(5 - s, 21, 4, 2, look.shoes); add(8 + s, 21, 5, 2, look.shoes);
    } else { add(4, 19 - 0, 9, 3, pants); add(11, 21, 3, 3, pants); add(11, 22, 5, 2, look.shoes); }
    const ay = 12 + SY;
    add(5, ay, 6, 5, shirt);
    if (sit) { add(7, ay + 1, 2, 3, shirtLo); add(9, ay + 2 + alt, 4, 2, shirt); add(13, ay + 2 + alt, 2, 2, skin); }   // forearm on the desk; typing alternates
    else if (!opt.bare) { add(7 + step, ay + 1, 2, 3, shirtLo); add(7 + step, ay + 4, 2, 2, skin); }                                  // near arm swings
  }
  // ---- head
  if (!side) { add(4, hy, 8, 10, skin); add(3, hy + 1, 10, 8, skin); }
  else { add(4, hy, 9, 10, skin); add(3, hy + 1, 11, 8, skin); }
  // Turban shape (Hark). Front: a hem that rises to an apex (a Lambda) at mid-forehead, with the sides over the temples and ears.
  // Side: the hem starts at the forehead (x 11-12) and slopes past the ear to the nape. Back: a flat hem at row hx + 6.
  const tcen = (x) => (x <= 7 ? 7 - x : x - 8);                                                                           // distance from the centre line
  const tbotF = (x) => ((x <= 3 || x >= 12) ? 4 : 1 + (tcen(x) >> 1)), tbotS = (x) => ({ 12: 1, 11: 1, 10: 2, 9: 2, 8: 3, 7: 4, 6: 5, 5: 6 }[x] ?? 7);
  // ---- hair volume (adds to the silhouette)
  const hs = look.hair, acc = look.acc || [], bKind = acc.includes("beardlong") ? "long" : acc.includes("beard") ? "full" : "";
  const bc = look.beardCol || hair, bcLo = sh(bc), mousC = look.mousCol || hairLo, cheek = look.cheek === undefined ? "pink" : look.cheek;
  if (hs === "curly") { add(3, hy - 1, 10, 3, hair); add(2, hy, 12, 5, hair); }
  if (hs === "long" && dir !== "d") { add(3, hy, 10, 9, hair); }
  if (hs === "long") { add(2, hy + 2, 2, 8, hair); add(12, hy + 2, 2, 8, hair); }
  if (hs === "bun") add(6, hy - 1, 4, 2, hair);
  // the 6 staff: swept (Anton), curlylong (Toby), mop (Harley), straight (Marina), turban (Hark); recede (Matt) needs no extra volume
  if (hs === "swept") add(side ? 6 : 4, hy - 1, 7, 2, hair);                                                            // quiff
  if (hs === "curlylong") {                                                                                             // curls to the shoulders
    if (dir === "d") {                                                                                                  // 2 row fringe, 2 px curtains (the face shows 8 px wide), bumps on x 1 and 14
      add(3, hy - 1, 10, 2, hair); add(2, hy, 12, 2, hair); add(2, hy + 2, 2, 9, hair); add(12, hy + 2, 2, 9, hair);
      for (const y of [3, 6, 9]) { add(1, hy + y, 1, 2, hair); add(14, hy + y, 1, 2, hair); }
      add(3, hy + 10, 1, 1, hair); add(12, hy + 10, 1, 1, hair);
    } else if (dir === "u") { add(3, hy - 1, 10, 1, hair); add(2, hy, 12, 13, hair); for (const y of [3, 6, 9]) { add(1, hy + y, 1, 2, hair); add(14, hy + y, 1, 2, hair); } }
    else { add(3, hy - 1, 10, 3, hair); add(2, hy, 7, 12, hair); add(1, hy + 4, 1, 2, hair); add(1, hy + 8, 1, 2, hair); }
  }
  if (hs === "mop") {                                                                                                   // wavy mop to the ears
    if (dir === "d") { add(3, hy - 1, 10, 3, hair); add(2, hy + 1, 3, 6, hair); add(11, hy + 1, 3, 6, hair); }
    else if (dir === "u") { add(3, hy - 1, 10, 1, hair); add(2, hy, 12, 9, hair); }
    else { add(3, hy - 1, 10, 3, hair); add(2, hy + 1, 6, 7, hair); }
  }
  if (hs === "straight") {                                                                                              // straight, to the shoulders
    if (dir === "d") { add(3, hy - 1, 10, 3, hair); add(2, hy + 1, 3, 12, hair); add(11, hy + 1, 3, 12, hair); }
    else if (dir === "u") { add(3, hy - 1, 10, 1, hair); add(2, hy, 12, 13, hair); }
    else { add(3, hy - 1, 10, 3, hair); add(2, hy, 7, 13, hair); }
  }
  if (hs === "turban") {
    if (dir === "u") { add(5, hy - 2, 6, 1, "red"); add(3, hy - 1, 10, 1, "red"); add(2, hy, 12, 7, "red"); }
    else if (dir === "d") { add(5, hy - 2, 6, 1, "red"); add(3, hy - 1, 10, 1, "red"); for (let x = 2; x <= 13; x++) add(x, hy, 1, tbotF(x) + 1, "red"); }
    else { add(4, hy - 2, 7, 1, "red"); add(3, hy - 1, 9, 1, "red"); for (let x = 2; x <= 12; x++) add(x, hy, 1, tbotS(x) + 1, "red"); }
  }
  if (bKind === "long") { if (dir === "d") add(5, hy + 10, 6, 1, bc); else if (side) add(8, hy + 10, 5, 1, bc); }         // a long beard hangs 1 px below the chin
  // outline pass
  for (const [x, y, w, h] of rects) P.r(x - 1, y - 1, w + 2, h + 2, O);
  for (const [x, y, w, h, c] of rects) P.r(x, y, w, h, c);
  // ---- shading on body
  if (dir === "d" || dir === "u") {
    const ay = 12 + SY;
    P.vl(11, ay, 5, shirtLo); P.hl(4, ay + 4, 8, shirtLo); P.hl(4, ay, 7, shirtHi);
    if (look.stripe) { P.hl(4, ay + 2, 8, look.stripe); }
    if (look.check) { P.hl(4, ay + 2, 8, look.check); P.vl(6, ay, 5, look.check); P.vl(9, ay, 5, look.check); }   // check shirt: pale lines on the cloth
    if (!sit) { P.vl(7, 17, 3, pantsLo); P.hl(5, 17, 6, pants); }
    if (dir === "d" && (look.acc || []).includes("lanyard")) { P.vl(7, ay, 4, "red"); P.vl(8, ay, 4, "red"); P.r(6, ay + 3, 4, 2, "white"); P.hl(6, ay + 4, 4, "grey0"); }
    if (dir === "d" && look.ssw) { P.hl(5, ay + 1, 4, "white"); P.hl(9, ay + 1, 2, "red"); P.hl(6, ay + 3, 4, "grey2"); P.p(5, ay + 2, "white"); P.p(7, ay + 2, "white"); }   // SSW mark: white word, red ring, small grey line
  } else {
    const ay = 12 + SY;
    P.vl(10, ay, 5, shirtLo); P.hl(5, ay, 5, shirtHi); P.hl(5, ay + 4, 6, shirtLo);
    if (look.stripe) P.hl(5, ay + 2, 6, look.stripe);
    if (look.check) { P.hl(5, ay + 2, 5, look.check); P.vl(7, ay, 5, look.check); }
    if (look.ssw) { P.hl(8, ay + 1, 2, "white"); P.p(10, ay + 1, "red"); }
  }
  if (dir === "d" && bKind === "long") P.hl(5, hy + 10, 6, bc);                                                        // the long-beard row sits on the shirt-highlight row: redraw it
  // ---- face and hair detail
  const hx = hy, ey = hx + 5;
  // turban folds, shaded only on turban pixels: bands parallel to the hem (nested Lambda in front, a V at the back, sloping in profile)
  const folds = (inT, vf) => { for (let r = -2; r <= 7; r++) for (let x = 1; x <= 14; x++) if (inT(x, r)) { const v = ((vf(x, r) % 6) + 6) % 6; if (v === 0) P.p(x, hx + r, "red2"); else if (v === 5) P.p(x, hx + r, "red0"); } };
  if (dir === "d") {
    if (hs === "turban") { folds((x, r) => (r === -2 ? x >= 5 && x <= 10 : r === -1 ? x >= 3 && x <= 12 : x >= 2 && x <= 13 && r >= 0 && r <= tbotF(x)), (x, r) => 2 * r - tcen(x) + 42); P.hl(7, hx - 2, 2, "red0"); P.hl(7, hx + 2, 2, "ink"); }
    else if (hs === "recede") { P.r(3, hx, 10, 2, hair); P.hl(5, hx, 3, hairHi); P.r(3, hx + 2, 2, 3, hair); P.r(11, hx + 2, 2, 3, hair); P.hl(7, hx + 2, 2, hair); }
    else if (hs === "swept") { P.r(3, hx, 10, 3, hair); P.hl(5, hx - 1, 4, hairHi); P.hl(4, hx, 3, hairHi); P.p(5, hx + 2, hairLo); P.hl(6, hx + 3, 6, hair); P.hl(9, hx + 4, 3, hair); P.r(3, hx + 3, 2, 3, hair); P.r(11, hx + 3, 2, 3, hair); }
    else if (hs === "curlylong") {                                                                                    // open forehead, centre part, C-shaped curls (light top-left, dark bottom-right)
      const face = (x, y) => x >= 4 && x <= 11 && y >= hx + 2 && y <= hx + 9;
      P.p(4, hx + 2, hair); P.p(11, hx + 2, hair); P.p(7, hx - 1, hairLo); P.p(7, hx, hairLo); P.p(8, hx + 1, hairLo);
      for (const [x, y] of CURLS) { if (!face(x, hx + y)) P.p(x, hx + y, hairHi); if (!face(x + 1, hx + y + 1)) P.p(x + 1, hx + y + 1, hairLo); }
    }
    else if (hs === "mop") { P.r(3, hx, 10, 3, hair); for (const x of [4, 6, 9, 11]) P.p(x, hx, hairLo); P.r(7, hx, 2, 3, hairLo); P.r(3, hx + 3, 4, 2, hair); P.r(9, hx + 3, 4, 2, hair); P.r(3, hx + 5, 2, 2, hair); P.r(11, hx + 5, 2, 2, hair); for (const [x, y] of [[5, 1], [10, 1], [4, 3], [11, 3], [3, 6]]) P.p(x, hx + y, hairHi); P.p(6, hx + 4, hairLo); P.p(9, hx + 4, hairLo); }
    else if (hs === "straight") { P.r(3, hx, 10, 3, hair); P.vl(5, hx, 2, hairHi); P.hl(6, hx + 3, 5, hair); P.hl(8, hx + 4, 3, hair); P.p(4, hx + 3, hair); P.vl(3, hx + 5, 3, hairHi); P.vl(12, hx + 5, 3, hairHi); P.hl(2, hx + 12, 3, hairLo); P.hl(11, hx + 12, 3, hairLo); }
    else if (hs !== "bald") {
      P.r(3, hx, 10, 3, hair); P.r(4, hx - 1 + (hs === "curly" ? 0 : 1), 8, 1, hair); P.hl(5, hx, 3, hairHi);
      if (hs !== "curly") { P.r(3, hx + 3, 3, 2, hair); P.r(10, hx + 3, 3, 2, hair); P.r(5, hx + 3, 2, 1, hair); P.r(9, hx + 3, 1, 1, hair); } else { P.r(3, hx + 3, 2, 3, hair); P.r(11, hx + 3, 2, 3, hair); P.r(5, hx + 3, 6, 1, hair); P.p(7, hx + 3, hairHi); }
      if (hs === "spiky") { P.p(5, hx - 1, hair); P.p(8, hx - 1, hair); P.p(11, hx - 1, hair); P.p(6, hx - 2 < 0 ? 0 : hx - 2, hair); }
      if (hs === "long") { P.r(3, hx + 3, 2, 6, hair); P.r(11, hx + 3, 2, 6, hair); }
      if (hs === "bun") P.r(6, hx - 1, 4, 1, hairHi);
    } else { P.hl(5, hx, 4, "skin0"); }
    if (opt.blink) { P.hl(5, ey + 1, 2, "ink"); P.hl(9, ey + 1, 2, "ink"); } else { P.r(5, ey, 2, 2, "ink"); P.r(9, ey, 2, 2, "ink"); P.p(5, ey, "white"); P.p(9, ey, "white"); }
    P.hl(7, ey + 3, 2, skinLo); if (cheek) { P.p(4, ey + 2, cheek); P.p(11, ey + 2, cheek); }
    if (acc.includes("glasses")) { P.hl(7, ey, 2, "slate"); P.p(3, ey, "slate"); P.p(12, ey, "slate"); P.hl(5, ey + 2, 2, "grey2"); P.hl(9, ey + 2, 2, "grey2"); P.p(4, ey + 1, "grey2"); P.p(11, ey + 1, "grey2"); }
    if (bKind) {                                                                                                      // full beard: sideburns, moustache, chin
      const bt = look.beardTop || 7, bu = look.burnTop || 6; P.r(3, hx + bu, 2, 10 - bu, bc); P.r(11, hx + bu, 2, 10 - bu, bc); P.r(4, hx + bt, 8, 10 - bt, bc); P.hl(7, hx + 8, 2, "red2"); P.hl(5, hx + 9, 6, bcLo); if (look.cheekSkin) { P.p(4, hx + 6, skin); P.p(11, hx + 6, skin); }
      if (look.beardHi) { P.p(4, hx + 7, look.beardHi); P.p(11, hx + 7, look.beardHi); }
      if (look.grin) { P.hl(6, hx + 8, 4, "white"); P.hl(7, hx + 9, 2, "red2"); }                                      // a wide white grin
    }
    if (acc.includes("mous")) { P.hl(6, ey + 3, 4, mousC); P.hl(7, ey + 4, 2, skinLo); }                  // moustache
    if (acc.includes("earrings")) { P.p(2, ey + 3, "silver"); P.p(13, ey + 3, "silver"); }
  } else if (dir === "u") {
    if (hs === "turban") { folds((x, r) => (r === -2 ? x >= 5 && x <= 10 : r === -1 ? x >= 3 && x <= 12 : x >= 2 && x <= 13 && r >= 0 && r <= 6), (x, r) => ((r + tcen(x) + 40) % 4 === 0 ? 0 : 1)); P.hl(7, hx - 2, 2, "red0"); P.hl(2, hx + 6, 12, "red2"); P.r(3, hx + 7, 1, 2, bc); P.r(12, hx + 7, 1, 2, bc); P.hl(4, hx + 9, 8, skinLo); }
    else if (hs === "curlylong") {                                                                                    // back: a full block of hair; the shirt line is covered, the hem sits on the last hair row
      P.r(2, hx + 11, 12, 2, hair);
      for (const [x, y] of [...CURLS, [6, 3], [9, 5], [4, 8], [8, 8], [6, 11]]) { P.p(x, hx + y, hairHi); P.p(x + 1, hx + y + 1, hairLo); }
      P.hl(2, hx + 12, 12, hairLo);
    }
    else if (hs === "mop") { for (const x of [4, 6, 9, 11]) P.p(x, hx, hairLo); P.hl(5, hx + 1, 4, hairHi); for (const [x, y] of [[4, 3], [10, 2], [6, 5], [11, 6], [8, 3], [5, 7]]) P.p(x, hx + y, hairHi); for (const [x, y] of [[7, 4], [10, 5], [4, 6]]) P.p(x, hx + y, hairLo); P.hl(3, hx + 8, 10, hairLo); P.hl(5, hx + 9, 6, skinLo); P.p(3, hx + 4, hairLo); }
    else if (hs === "straight") { P.hl(5, hx, 5, hairHi); P.vl(4, hx + 4, 4, hairHi); P.vl(11, hx + 4, 4, hairHi); P.r(3, hx + 11, 10, 2, hair); P.hl(3, hx + 12, 10, hairLo); P.p(2, hx + 8, "silver"); P.p(13, hx + 8, "silver"); P.p(2, hx + 9, "silver"); P.p(13, hx + 9, "silver"); }
    else if (hs !== "bald") {
      const nape = hs !== "long"; P.r(4, hx, 8, 1, hair); P.r(3, hx + 1, 10, nape ? 7 : 8, hair); P.hl(5, hx + 1, 4, hairHi); P.hl(4, hx + (nape ? 7 : 8), 8, hairLo);
      if (nape) { P.p(3, hx + 4, skin); P.p(3, hx + 5, skin); P.p(12, hx + 4, skin); P.p(12, hx + 5, skin); P.hl(5, hx + 8, 6, skin); P.hl(5, hx + 9, 6, skinLo); }
      if (hs === "long") P.r(3, hx + 8, 10, 5, hair), P.hl(4, hx + 12, 8, hairLo);
      if (hs === "spiky") { P.p(5, hx - 1, hair); P.p(8, hx - 1, hair); P.p(11, hx - 1, hair); }
      if (hs === "bun") P.r(6, hx - 1, 4, 2, hairHi);
      if (hs === "swept") P.hl(5, hx - 1, 4, hairHi);
      if (bKind) { P.r(3, hx + 6, 1, 3, bc); P.r(12, hx + 6, 1, 3, bc); }                                             // the beard shows at the cheeks
    } else { P.r(3, hx + 1, 10, 3, skin); }
  } else { // side, facing +x
    if (hs === "turban") { folds((x, r) => (r === -2 ? x >= 4 && x <= 10 : r === -1 ? x >= 3 && x <= 11 : x >= 2 && x <= 12 && r >= 0 && r <= tbotS(x)), (x, r) => ((r + x + 40) % 4 === 0 ? 0 : 1)); P.hl(6, hx - 2, 3, "red0"); P.p(11, hx + 2, "ink"); }
    else if (hs === "recede") { P.r(3, hx, 9, 1, hair); P.r(3, hx + 1, 8, 1, hair); P.r(3, hx + 2, 5, 6, hair); P.hl(5, hx, 4, hairHi); P.r(7, hx + 2, 2, 2, hair); P.p(8, hx + 5, skinLo); }
    else if (hs === "swept") { P.r(3, hx, 9, 3, hair); P.r(3, hx + 3, 5, 5, hair); P.hl(7, hx - 1, 4, hairHi); P.hl(5, hx, 4, hairHi); P.hl(9, hx + 3, 4, hair); P.p(8, hx + 5, skinLo); }
    else if (hs === "curlylong") {                                                                                    // side: fringe swept back from a centre part, curls behind the ear
      P.r(3, hx, 10, 2, hair);
      for (const [x, y] of [[4, 1], [3, 4], [2, 6], [4, 8], [3, 10], [6, 2], [7, 5], [6, 9]]) { P.p(x, hx + y, hairHi); P.p(x + 1, hx + y + 1, hairLo); }
      P.p(8, hx + 5, skinLo);
    }
    else if (hs === "mop") { P.r(3, hx, 9, 4, hair); for (const x of [5, 7, 9]) P.p(x, hx, hairLo); P.r(9, hx + 3, 4, 2, hair); P.r(3, hx + 4, 5, 4, hair); for (const [x, y] of [[5, 1], [9, 1], [4, 4], [8, 3]]) P.p(x, hx + y, hairHi); P.p(7, hx + 8, hairLo); P.p(8, hx + 6, skinLo); }
    else if (hs === "straight") { P.r(3, hx, 9, 3, hair); P.r(9, hx + 3, 3, 2, hair); P.r(3, hx + 3, 6, 10, hair); P.hl(5, hx, 4, hairHi); P.vl(4, hx + 5, 3, hairHi); P.hl(3, hx + 12, 6, hairLo); P.p(8, hx + 6, skinLo); }
    else if (hs !== "bald") {
      P.r(3, hx, 9, 4, hair); P.r(3, hx + 4, 5, 5, hair); P.hl(5, hx, 4, hairHi); P.r(9, hx + 3, 3, 1, hair);
      if (hs === "curly") { P.r(2, hx + 1, 2, 5, hair); P.r(4, hx - 1, 8, 1, hair); }
      if (hs === "long") { P.r(3, hx + 4, 4, 8, hair); P.r(2, hx + 2, 2, 8, hair); }
      if (hs === "spiky") { P.p(5, hx - 1, hair); P.p(8, hx - 1, hair); P.p(10, hx - 1, hair); }
      if (hs === "bun") P.r(4, hx - 1, 3, 2, hairHi);
    } else P.hl(5, hx, 5, "skin0");
    if (opt.blink) P.p(10, ey + 1, "ink"); else P.r(10, ey, 1, 2, "ink");
    P.p(12, ey + 3, skinLo); P.p(13, ey + 1, skinLo);
    if (acc.includes("glasses")) { P.hl(10, ey + 2, 2, "grey2"); P.hl(5, ey, 4, "slate"); P.p(13, ey, "slate"); }
    if (bKind) { const bt = look.beardTop || 7; P.r(7, hx + 6, 2, 4, bc); P.r(8, hx + bt, 6, 10 - bt, bc); P.hl(8, hx + 9, 5, bcLo); P.p(13, hx + 8, "red2"); }
    if (acc.includes("mous")) { P.hl(11, ey + 3, 3, mousC); P.p(12, ey + 4, skinLo); }
    if (acc.includes("earrings")) P.p(7, ey + 3, "silver");
  }
  // ---- hats and bags (pedestrians): "cap:colour", "bag:colour"
  for (const a of look.acc || []) {
    const [kind, col] = a.split(":"); if (!col) continue;
    const lo = sh(col);
    if (kind === "cap") {
      if (dir === "d") { P.r(3, hx - 1, 10, 4, col); P.hl(4, hx - 1, 5, col === "white" ? "white" : "white"); P.hl(3, hx + 3, 10, lo); P.r(4, hx + 3, 8, 1, lo); }
      else if (dir === "u") { P.r(3, hx - 1, 10, 5, col); P.hl(3, hx + 4, 10, lo); }
      else { P.r(3, hx - 1, 9, 4, col); P.hl(3, hx + 3, 9, lo); P.r(11, hx + 3, 4, 1, lo); P.r(11, hx + 2, 3, 1, col); }
    } else if (kind === "bag") {
      if (dir === "d") { for (let i = 0; i < 5; i++) P.p(5 + i, 12 + SY + i, "brown"); P.r(11, 15 + SY, 4, 4, col); P.hl(11, 15 + SY, 4, lo); P.hl(11, 18 + SY, 4, "ink"); }
      else if (dir === "u") { P.r(4, 12 + SY, 8, 7, col); P.hl(4, 12 + SY, 8, lo); P.vl(4, 12 + SY, 7, lo); P.hl(5, 18 + SY, 6, "ink"); }
      else { P.r(2, 13 + SY, 5, 6, col); P.hl(2, 13 + SY, 5, lo); P.vl(2, 13 + SY, 6, lo); P.hl(3, 18 + SY, 4, "ink"); for (let i = 0; i < 4; i++) P.p(7 + i, 12 + SY + i, "brown"); }
    }
  }
}

function pen() { return new Pen(16, 24); }
function flip(src) { const P = pen(); P.g.save(); P.g.translate(16, 0); P.g.scale(-1, 1); P.g.drawImage(src.cv, 0, 0); P.g.restore(); return P; }

// Sheets. idle[dir][breath * 2 + blink], sit[dir][alt * 2 + blink] (alt = typing frame). walk[dir][0..2].
export function makeSheet(look) {
  const S = { walk: {}, idle: {}, sit: {} };
  for (const dir of ["d", "u", "r"]) {
    S.walk[dir] = [0, 1, 2].map(f => { const P = pen(); frame(P, look, dir, f); return P; });
    S.idle[dir] = [0, 1, 2, 3].map(v => { const P = pen(); frame(P, look, dir, 1, "stand", { breath: v >> 1, blink: v & 1 }); return P; });
    S.sit[dir] = [0, 1, 2, 3].map(v => { const P = pen(); frame(P, look, dir, (v >> 1) ? 2 : 0, "sit", { alt: v >> 1, blink: v & 1 }); return P; });
  }
  S.walk.l = S.walk.r.map(flip); S.idle.l = S.idle.r.map(flip); S.sit.l = S.sit.r.map(flip);
  return S;
}
// Only the walk poses, for the people in the street.
export function makeWalkSheet(look) {
  const S = { walk: {} }; for (const dir of ["d", "u", "r"]) S.walk[dir] = [0, 1, 2].map(f => { const P = pen(); frame(P, look, dir, f); return P; });
  S.walk.l = S.walk.r.map(flip); return S;
}
// The same sheet, built in slices: await tick() after each direction, so a page that is still loading stays responsive.
export async function makeSheetAsync(look, tick) {
  const S = { walk: {}, idle: {}, sit: {} };
  for (const dir of ["d", "u", "r"]) {
    S.walk[dir] = [0, 1, 2].map(f => { const P = pen(); frame(P, look, dir, f); return P; });
    S.idle[dir] = [0, 1, 2, 3].map(v => { const P = pen(); frame(P, look, dir, 1, "stand", { breath: v >> 1, blink: v & 1 }); return P; });
    S.sit[dir] = [0, 1, 2, 3].map(v => { const P = pen(); frame(P, look, dir, (v >> 1) ? 2 : 0, "sit", { alt: v >> 1, blink: v & 1 }); return P; });
    await tick();
  }
  S.walk.l = S.walk.r.map(flip); S.idle.l = S.idle.r.map(flip); S.sit.l = S.sit.r.map(flip);
  return S;
}

// Looks for the pedestrians on the footpath (not part of the 6-person table).
export const PEDESTRIAN_LOOKS = [
  { hair: "short", hairCol: "brown", hairHi: "timber2", skin: ["skin1", "skin2"], shirt: "blue", shirtHi: "blue0", pants: "char", shoes: "ink", acc: ["bag:orange2"], stripe: null },
  { hair: "long", hairCol: "ink", hairHi: "char2", skin: ["skin0", "skin1"], shirt: "pink", shirtHi: "white", pants: "blue2", shoes: "white", acc: ["cap:timber"], stripe: null },
  { hair: "curly", hairCol: "brown", hairHi: "timber2", skin: ["skin2", "brown"], shirt: "timber", shirtHi: "timber0", pants: "slate", shoes: "char", acc: ["bag:green2"], stripe: null },
  { hair: "short", hairCol: "ink", hairHi: "char2", skin: ["skin0", "skin1"], shirt: "orange2", shirtHi: "orange", pants: "navy", shoes: "char", acc: ["cap:blue2"], stripe: null }
];

// Additional poses are cached on demand. The centre of the floor shadow is (20, 40).
// Draw the original head, shirt and legs with the walking arms omitted.
export function exercise(p, act, step) {
  const cache = p.sheet.exercise ||= {}, key = act + step;
  if (cache[key]) return cache[key];
  const P = new Pen(40, 44), look = p.def.look, [skin, shade] = look.skin;
  const pull = act === "rings", swing = act === "kettlebell";
  const bend = step < 0 ? 3 : swing ? Math.max(0, 2 - step) : 0;
  const top = 18 + bend - (pull ? 3 + step : 0);
  const torso = pen();
  frame(torso, look, swing || step < 0 ? "r" : "d", 1, "stand", { bare: true });
  P.g.drawImage(torso.cv, 0, 0, 16, 24 - bend, 12, top, 16, 24 - bend);
  if (bend) {
    P.r(15, 38, 11, 4, "ink"); P.r(16, 39, 4, 2, look.shoes); P.r(21, 39, 4, 2, look.shoes);
  }
  // Jointed sleeves, forearms and fists. Draw one outline around each bent arm.
  function arm(x, y, ex, ey, hx, hy) {
    const line = (a, b, c, d, width, colour) => {
      const n = Math.max(1, Math.abs(c - a), Math.abs(d - b));
      for (let i = 0; i <= n; i++) P.r(Math.round(a + (c-a)*i/n) - (width >> 1), Math.round(b + (d-b)*i/n) - (width >> 1), width, width, colour);
    };
    line(x,y,ex,ey,5,"char"); line(ex,ey,hx,hy,4,"ink");
    line(x,y,ex,ey,3,look.shirt); line(ex,ey,hx,hy,2,skin);
    P.hl(x-1,y-1,2,look.shirtHi); P.r(hx-1,hy-1,3,3,shade); P.r(hx-1,hy-1,2,2,skin);
  }
  if (step < 0) {
    arm(20, top+13, 24, 36, 29, 39);
  } else if (swing) {
    const [hx,hy] = [[23,36],[26,35],[29,33],[30,30],[31,27],[30,25],[29,23]][step];
    arm(20,top+14,Math.round((20+hx)/2),Math.round((top+14+hy)/2)+1,hx,hy);
    const x = hx + Math.min(step+1, 5), y = hy + 5;
    P.frame(x-4,hy-1,8,6,"ink"); P.hl(x-3,hy,6,"red2"); P.vl(x+2,hy,4,"red2"); P.hl(hx,hy-1,x-hx, "ink");
    P.disc(x,y,4,3,"red","ink"); P.hl(x-2,y-2,4,"red0"); P.hl(x-2,y+2,5,"red2");
    P.p(x-2,y-1,"white"); P.r(hx-2,hy-1,3,2,skin);
  } else for (const side of [-1,1]) {
    const x = 20 + side*(pull ? 10 : 12);
    if (pull) {
      arm(20+side*5,top+13,20+side*(9+Math.round(step/2)),top+10, x,18);
      continue;
    }
    const y = 35 - step * 2;
    arm(20+side*5,top+13,20+side*8,32-Math.round(step*1.25),x,y);
    P.r(x-4,y-1,9,3,"ink"); P.hl(x-4,y-1,9,"silver");
    for (const left of [x-6,x+3]) {
      P.r(left,y-2,4,5,"ink"); P.r(left+1,y-3,2,7,"ink");
      P.r(left+1,y-2,2,4,"char2"); P.hl(left+1,y-2,2,"grey0"); P.p(left,y,"slate");
    }
    P.r(x-1,y,3,2,shade); P.r(x-1,y-1,3,2,skin);
  }
  return cache[key] = P.cv;
}

// A straight forearm keeps a cup level through all three steps.
export function carrying(p, dir, step) {
  const cache = p.sheet.carry ||= {}, key = p.carry + dir + step;
  if (cache[key]) return cache[key];
  const P = new Pen(32,24), look = p.def.look, side = dir === "r" || dir === "l";
  const x = dir === "l" ? 6 : 25, dx = dir === "l" ? -1 : 1;
  const body = pen();
  frame(body,look,side ? "r" : dir,step,"stand",{bare:side});
  P.blit(dir === "l" ? flip(body) : body,8,0);
  if (side) {
    P.r(14,12,4,6,"ink"); P.r(15,13,2,4,look.shirt);
    P.r(dx < 0 ? 8 : 16,14,8,4,"char"); P.r(dx < 0 ? 9 : 17,15,6,2,look.skin[0]);
  }
  if (p.carry === "cup") {
    P.r(x-3,10,7,8,"ink"); P.r(x-2,11,5,6,"white"); P.hl(x-2,11,5,"brown");
    P.hl(x-2,14,5,"red"); P.vl(x+2,12,5,"silver");
    P.r(x-dx*4,12,2,4,"white"); P.r(x-dx*4,15,2,2,look.skin[0]);
    P.vl(x,7,2,"white"); P.vl(x+1,5,2,"white");
  } else {
    P.r(x-4,10,9,10,"ink"); P.r(x-3,11,7,8,"white"); P.hl(x-2,12,4,"red");
    P.hl(x-2,14,5,"grey2"); P.hl(x-2,16,3,"grey2");
    P.r(x-dx*4,15,2,2,look.skin[0]);
  }
  return cache[key] = P.cv;
}

// Alternate open hands and contact for applause, with a small burst on contact.
export function clapping(p, closed) {
  const cache = p.sheet.clap ||= [];
  if (cache[closed]) return cache[closed];
  const P = new Pen(26,24);
  P.blit(p.sheet.sit.l[0],10,0);
  P.r(9,16,9,4,"char"); P.r(10,17,7,2,p.def.look.shirt);
  for (const x of [6,closed ? 9 : 13]) {
    P.r(x-1,12,4,7,"char"); P.r(x,13,2,5,p.def.look.skin[0]);
  }
  if (closed) {
    P.hl(1,13,3,"timber0"); P.line(3,8,5,10,"white"); P.vl(8,7,3,"timber0");
  }
  return cache[closed] = P.cv;
}
