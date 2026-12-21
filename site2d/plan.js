// Real-plan overlay (dev only). Loaded with ?plan=1 or ?dev=1; the default page never fetches plan.png or runs this code.
import { OFFICE, ORG, M, WORLD } from "./data.js";

let env = null, planReady = false, planLines = null, planCache = null;
export const on = { value: false };
const pbuf = document.createElement("canvas"); pbuf.width = WORLD.w; pbuf.height = WORLD.h;
const pg = pbuf.getContext("2d"); pg.imageSmoothingEnabled = false;
const g2 = document.createElement("canvas"); g2.width = WORLD.w; g2.height = WORLD.h;
const gx2 = g2.getContext("2d", { willReadFrequently: true }); gx2.imageSmoothingEnabled = false;
export function init(e) {
  env = e;
  const planImg = new Image(); planImg.src = "../site/assets/plan.png";
  // The plan is black line work on white. Turn it into magenta lines on a transparent background, so it also shows over dark roofs.
  planImg.onload = () => {
    const c = document.createElement("canvas"); c.width = planImg.width; c.height = planImg.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(planImg, 0, 0);
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const lum = (d[i] + d[i + 1] + d[i + 2]) / 3, a = Math.max(0, Math.min(255, (235 - lum) * 1.6)); d[i] = 255; d[i + 1] = 40; d[i + 2] = 210; d[i + 3] = a; }
    x.putImageData(id, 0, 0); planLines = c; planReady = true;
  };
}
// The plan lines are masked by the VISIBLE pixels of each person and tag. Those are the pixels that differ between a render
// with people and a render without, so furniture still hides people (Marina behind the counter, sitters inside the egg chair rims).
export function prepare(t) {
  env.renderWorld(t, gx2, false);
  const a = env.g.getImageData(0, 0, WORLD.w, WORLD.h), b = gx2.getImageData(0, 0, WORLD.w, WORLD.h), da = a.data, db = b.data;
  for (let i = 0; i < da.length; i += 4) if (da[i] === db[i] && da[i + 1] === db[i + 1] && da[i + 2] === db[i + 2]) da[i + 3] = 0;
  pg.putImageData(a, 0, 0);
}
export function overlay(ctx, o, s, blit) {
  if (!planReady) return;
  const k = s * M / OFFICE.plan.pxPerM, [ox, oy] = OFFICE.plan.originPx;
  if (!planCache || planCache.s !== s) {      // scale the plan once per zoom level, then blit it 1:1 every frame
    const cv = document.createElement("canvas"); cv.width = Math.round(planLines.width * k); cv.height = Math.round(planLines.height * k);
    const x = cv.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(planLines, 0, 0, cv.width, cv.height);
    planCache = { s, cv };
  }
  ctx.save(); ctx.globalAlpha = 0.5;
  ctx.drawImage(planCache.cv, Math.round(o.x + ORG.x * s - ox * k), Math.round(o.y + ORG.y * s - oy * k));
  ctx.restore();
  blit(pbuf);                                   // people on top of the plan lines
}
