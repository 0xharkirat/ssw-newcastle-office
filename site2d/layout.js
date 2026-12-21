// Turns office-real.js into things the scene can draw and walk around: expanded props, spots, floor test.
import { OFFICE, BACK, OVERRIDES, T, M, ORG, mx, my } from "./data.js";

// Face of an office chair that has no face in the data (see OVERRIDES: only a drawing rule).
const CHAIR_FACE_FIX = { "office-chair": ["e", "w"] };

export function expandProps() {
  const out = [], count = {};
  const extra = [...OVERRIDES.addPlants.map(([x, y, w, d]) => ["plant", x, y, w, d]), ...OVERRIDES.addProps];
  const gone = new Set(OVERRIDES.removeProps.map(([t, k]) => t + "#" + k)), edit = new Map(OVERRIDES.editProps.map(([t, k, o]) => [t + "#" + k, o]));
  for (const [type, x0, y0, w0, d0, ex0 = {}] of [...OFFICE.props, ...extra]) {
    const n = count[type] = (count[type] ?? -1) + 1;
    if (gone.has(type + "#" + n)) continue;
    const ed = edit.get(type + "#" + n) || {}, x = ed.x ?? x0, y = ed.y ?? y0, w = ed.w ?? w0, d = ed.d ?? d0, ex = { ...ex0, ...(ed.face ? { face: ed.face } : {}), ...(ed.rot !== undefined ? { rot: ed.rot } : {}) };
    if (type === "chair-rows") {
      const dx = ex.dx || 0.7, dy = ex.dy || 0.55, cols = Math.floor(w / dx), rows = Math.floor(d / dy);
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
        out.push({ type: "aud-chair", x: x + i * dx + 0.1, y: y + j * dy + 0.05, w: 0.5, d: 0.45, face: ex.face || "w", seat: true, core: true, grp: "chair-rows" });
      continue;
    }
    let face = ex.face;
    if (!face && CHAIR_FACE_FIX[type]) face = CHAIR_FACE_FIX[type][n];
    if (!face && type === "stool") face = x < 5.3 ? "e" : "w";   // stools face the island (a drawing and seating rule only)
    out.push({ type, x, y, w, d, face, rot: ex.rot || 0, spine: ex.spine, seat: ["chair", "office-chair", "chair-red", "egg-chair", "stool", "armchair-pattern"].includes(type), n, core: type === "bean-bag" || type === "egg-chair" });   // round / soft items: only their centre cell blocks the walk grid
  }
  return out;
}

export function pointInPoly(px, py, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// Stepped back wall: metre-tile row where the office floor starts, for the tile column containing x (metres).
export function backRow(xm) { const i = Math.floor(xm * 2); return Math.round(BACK((i + 0.5) / 2) * 2); }
// Floor kind at plan metres (mxm, mym), or null for outside / core.
export function floorAt(xm, ym) {
  for (const f of OFFICE.floors) {
    if (f.id === "office") {
      if (xm >= 3.35 && xm <= 16.3 && ym <= 14.5 && Math.floor(ym * 2) >= backRow(xm)) return f;
    } else if (pointInPoly(xm, ym, f.poly)) return f;
  }
  return null;
}
export function zoneAt(xm, ym) {
  let best = null;
  for (const z of OFFICE.zones) { const [x, y, w, d] = z.rect; if (xm >= x && xm <= x + w && ym >= y && ym <= y + d) best = z; }
  return best;
}
// Is point (xm, ym) inside the (possibly rotated) prop footprint?
export function inProp(p, xm, ym) {
  if (p.type === "egg-chair" || p.type === "bean-bag") { // round shells: ellipse footprint
    const rx = p.w / 2, ry = p.d / 2, dx = (xm - (p.x + rx)) / rx, dy = (ym - (p.y + ry)) / ry; return dx * dx + dy * dy <= 1;
  }
  if (!p.rot) return xm >= p.x && xm <= p.x + p.w && ym >= p.y && ym <= p.y + p.d;
  const cx = p.x + p.w / 2, cy = p.y + p.d / 2, a = -p.rot * Math.PI / 180, dx = xm - cx, dy = ym - cy;
  const rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(rx) <= p.w / 2 && Math.abs(ry) <= p.d / 2;
}
// Spots: data spots + override spots. Each gets the seat anchor and a facing.
export function buildSpots(props) {
  const raw = [...OFFICE.spots.map(s => [...s]), ...OVERRIDES.addSpots];
  for (const [i, v] of Object.entries(OVERRIDES.moveSpots)) { raw[i][0] = v[0]; raw[i][1] = v[1]; if (v[2]) raw[i][2] = v[2]; if (v[3]) raw[i][3] = v[3]; }
  return raw.map((s, i) => {
    const [x, y, action, faceOv] = s; let anchor = [x, y], face = faceOv || null, prop = null;
    if (action === "sit") {
      prop = props.find(p => p.seat && inProp(p, x, y)) || null;
      if (prop) { anchor = [prop.x + prop.w / 2, prop.y + prop.d / 2]; face = face || prop.face || "s"; }
      else prop = props.find(p => p.type === "booth-pod" && inProp(p, x, y)) || null;   // pod seats: sort with the pod
      face = face || "s";
    }
    const z = zoneAt(x, y);
    return { id: i, x, y, action, face, anchor, prop, zone: z ? z.id : "none", added: i >= OFFICE.spots.length };
  });
}
