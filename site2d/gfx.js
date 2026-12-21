// Pixel drawing kit. Every call writes whole pixels with fillRect (no anti-aliasing, no transforms).
import { C } from "./palette.js";
const PACK = new Map();
// "#rrggbb" -> the little-endian ABGR integer of an opaque pixel
function packed(hex) { let v = PACK.get(hex); if (v === undefined) { const n = parseInt(hex.slice(1), 16); v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; PACK.set(hex, v); } return v; }
export class Pen {
  constructor(w, h) {
    this.cv = document.createElement("canvas"); this.cv.width = w; this.cv.height = h;
    this.g = this.cv.getContext("2d", { willReadFrequently: true }); this.g.imageSmoothingEnabled = false; this.w = w; this.h = h;
  }
  // Pixel mode (beginPix .. endPix): inside a window, r() and p() write straight into an ImageData copy of that part of the canvas, which is much
  // faster than 500k fillRect calls when a floor is built pixel by pixel. Drawing outside the window uses plain fillRect, so nothing is lost.
  // Any other canvas call on pen.g inside the window (drawText, getImageData, drawImage) needs endPix() first.
  beginPix(x = 0, y = 0, w = this.w, h = this.h) {
    if (this._u32) return this;
    x = Math.max(0, x | 0); y = Math.max(0, y | 0); w = Math.min(this.w - x, w | 0); h = Math.min(this.h - y, h | 0);
    this._wx = x; this._wy = y; this._ww = w; this._wh = h; this._id = this.g.getImageData(x, y, w, h); this._u32 = new Uint32Array(this._id.data.buffer); return this;
  }
  endPix() { if (this._u32) { this.g.putImageData(this._id, this._wx, this._wy); this._id = null; this._u32 = null; } return this; }
  r(x, y, w, h, c) {
    if (!(w > 0 && h > 0)) return this;
    x |= 0; y |= 0; w |= 0; h |= 0;
    if (this._u32) {
      const wx = this._wx, wy = this._wy, ww = this._ww, wh = this._wh;
      const ix0 = Math.max(x, wx), iy0 = Math.max(y, wy), ix1 = Math.min(x + w, wx + ww), iy1 = Math.min(y + h, wy + wh);
      if (ix1 > ix0 && iy1 > iy0) {
        const u = packed(C[c] || c);
        for (let j = iy0; j < iy1; j++) this._u32.fill(u, (j - wy) * ww + (ix0 - wx), (j - wy) * ww + (ix1 - wx));
        if (ix0 === x && iy0 === y && ix1 === x + w && iy1 === y + h) return this;                       // all inside the window
        this.g.fillStyle = C[c] || c;                                                                       // the parts outside the window
        if (iy0 > y) this.g.fillRect(x, y, w, iy0 - y);
        if (iy1 < y + h) this.g.fillRect(x, iy1, w, y + h - iy1);
        if (ix0 > x) this.g.fillRect(x, iy0, ix0 - x, iy1 - iy0);
        if (ix1 < x + w) this.g.fillRect(ix1, iy0, x + w - ix1, iy1 - iy0);
        return this;
      }
    }
    this.g.fillStyle = C[c] || c; this.g.fillRect(x, y, w, h); return this;
  }
  p(x, y, c) {
    x |= 0; y |= 0;
    if (this._u32 && x >= this._wx && y >= this._wy && x < this._wx + this._ww && y < this._wy + this._wh) { this._u32[(y - this._wy) * this._ww + (x - this._wx)] = packed(C[c] || c); return this; }
    this.g.fillStyle = C[c] || c; this.g.fillRect(x, y, 1, 1); return this;
  }
  line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.p(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); return this; }
  hl(x, y, n, c) { return this.r(x, y, n, 1, c); }
  vl(x, y, n, c) { return this.r(x, y, 1, n, c); }
  // Rectangle outline, 1px.
  frame(x, y, w, h, c) { this.hl(x, y, w, c); this.hl(x, y + h - 1, w, c); this.vl(x, y, h, c); this.vl(x + w - 1, y, h, c); return this; }
  // Filled ellipse, integer scanlines. (cx, cy) is the centre pixel.
  ell(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) {
      const k = ry === 0 ? 0 : y / (ry + 0.5), hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)) + (rx > 0 ? 0.01 : 0));
      this.r(cx - hw, cy + y, hw * 2 + 1, 1, c);
    }
    return this;
  }
  // Ellipse with an outline colour o and fill f.
  disc(cx, cy, rx, ry, f, o) { if (o) this.ell(cx, cy, rx, ry, o); this.ell(cx, cy, o ? rx - 1 : rx, o ? ry - 1 : ry, f); return this; }
  // String art: legend maps a character to a palette key. '.' and ' ' are transparent.
  art(x, y, rows, legend) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
      const ch = rows[j][i]; if (ch === "." || ch === " ") continue;
      const c = legend[ch]; if (c) this.p(x + i, y + j, c);
    }
    return this;
  }
  blit(src, x, y) { this.g.drawImage(src.cv || src, x | 0, y | 0); return this; }
  // Oblique box: footprint (x, y, w, d), height h. Top face is shifted up by h. Light from the top-left.
  box(x, y, w, d, h, o = {}) {
    const top = o.top || "cream", hi = o.hi || "white", front = o.front || "silver", lo = o.lo || "grey0", line = o.line || "char";
    const ty = y - h, H = d + h;
    this.r(x, ty, w, H, line);
    this.r(x + 1, ty + 1, w - 2, d - 1, top);
    if (h > 0) this.r(x + 1, ty + d, w - 2, h - 1, front);
    this.hl(x + 1, ty + 1, w - 2, hi); this.vl(x + 1, ty + 1, d - 1, hi);        // top-left lit edges
    if (h > 0) { this.hl(x + 1, ty + H - 2, w - 2, lo); this.vl(x + w - 2, ty + d, h - 1, lo); }
    else this.vl(x + w - 2, ty + 1, d - 2, lo);
    return this;
  }
}
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
