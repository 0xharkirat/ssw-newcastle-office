// Tiny bitmap font (3x5, a few 4/5-wide glyphs). Upper case only. Drawn with fillRect, so it stays crisp.
import { C } from "./palette.js";
const G = {
  A: [".#.", "#.#", "###", "#.#", "#.#"], B: ["##.", "#.#", "##.", "#.#", "##."], C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."], E: ["###", "#..", "##.", "#..", "###"], F: ["###", "#..", "##.", "#..", "#.."],
  G: [".##", "#..", "#.#", "#.#", ".##"], H: ["#.#", "#.#", "###", "#.#", "#.#"], I: ["###", ".#.", ".#.", ".#.", "###"],
  J: ["..#", "..#", "..#", "#.#", ".#."], K: ["#.#", "##.", "#..", "##.", "#.#"], L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"], N: ["#..#", "##.#", "#.##", "#..#", "#..#"], O: [".#.", "#.#", "#.#", "#.#", ".#."],
  P: ["##.", "#.#", "##.", "#..", "#.."], Q: [".#.", "#.#", "#.#", "##.", ".##"], R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."], T: ["###", ".#.", ".#.", ".#.", ".#."], U: ["#.#", "#.#", "#.#", "#.#", "###"],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."], W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"], X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."], Z: ["###", "..#", ".#.", "#..", "###"],
  0: ["###", "#.#", "#.#", "#.#", "###"], 1: [".#.", "##.", ".#.", ".#.", "###"], 2: ["##.", "..#", ".#.", "#..", "###"],
  3: ["##.", "..#", ".##", "..#", "##."], 4: ["#.#", "#.#", "###", "..#", "..#"], 5: ["###", "#..", "##.", "..#", "##."],
  6: [".##", "#..", "###", "#.#", "###"], 7: ["###", "..#", ".#.", ".#.", ".#."], 8: ["###", "#.#", "###", "#.#", "###"],
  9: ["###", "#.#", "###", "..#", "##."],
  ".": [".", ".", ".", ".", "#"], ",": [".", ".", ".", "#", "#"], ":": [".", "#", ".", "#", "."], "-": ["...", "...", "###", "...", "..."],
  "+": ["...", ".#.", "###", ".#.", "..."], "&": [".#.", "#.#", ".#.", "#.#", ".##"], "/": ["..#", "..#", ".#.", "#..", "#.."],
  "<": ["..#", ".#.", "#..", ".#.", "..#"], ">": ["#..", ".#.", "..#", ".#.", "#.."], "'": ["#", "#", ".", ".", "."], "!": ["#", "#", "#", ".", "#"], "?": ["##.", "..#", ".#.", "...", ".#."], " ": ["..", "..", "..", "..", ".."],
  "(": [".#", "#.", "#.", "#.", ".#"], ")": ["#.", ".#", ".#", ".#", "#."], "%": ["#.#", "..#", ".#.", "#..", "#.#"], "x": ["...", "#.#", ".#.", "#.#", "..."]
};
export function glyph(ch) { return G[ch] || G[ch.toUpperCase()] || G["?"]; }
export function textWidth(s) { let w = 0; for (const ch of s) w += glyph(ch)[0].length + 1; return Math.max(0, w - 1); }
// Draw text with its top-left at (x, y) in whole pixels. col is a palette key or a hex string.
export function drawText(g, x, y, s, col) {
  g.fillStyle = C[col] || col;
  let cx = x;
  for (const ch of s) {
    const gl = glyph(ch);
    for (let r = 0; r < 5; r++) for (let c = 0; c < gl[r].length; c++) if (gl[r][c] === "#") g.fillRect(cx + c, y + r, 1, 1);
    cx += gl[0].length + 1;
  }
  return cx - x - 1;
}
// A small plate with text: 1px border, 1px padding. Returns {w,h}.
export function plateSize(s) { return { w: textWidth(s) + 6, h: 9 }; }
export function drawPlate(g, x, y, s, fg = "white", bg = "ink", border = "char2") {
  const { w, h } = plateSize(s);
  g.fillStyle = C[border]; g.fillRect(x, y, w, h);
  g.fillStyle = C[bg]; g.fillRect(x + 1, y + 1, w - 2, h - 2);
  drawText(g, x + 3, y + 2, s, fg);
  return { w, h };
}
// Text on its own canvas, for the HTML UI. scale = device pixels per font pixel.
export function textCanvas(s, scale, fg, bg) {
  const w = textWidth(s) + 2, h = 7, cv = document.createElement("canvas");
  cv.width = w * scale; cv.height = h * scale;
  const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
  if (bg) { g.fillStyle = C[bg] || bg; g.fillRect(0, 0, cv.width, cv.height); }
  g.scale(scale, scale); drawText(g, 1, 1, s, fg);
  return cv;
}
