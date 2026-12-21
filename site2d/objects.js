// One hit area per control, shared by pointer input and the keyboard focus outline.
import { mx, my } from "./data.js";
import { C } from "./palette.js";
import { drawText } from "./font.js";
import { appliance } from "./fx.js";

export function objects(scene) {
  const prop = type => scene.props.find(p => p.type === type);
  const area = (id, label, p, dx, dy, w, h) => ({ id, label, p, x:p.px+dx, y:p.py+dy, w, h });
  const fridge = prop("fridge"), kiosk = prop("kiosk"), plant = scene.props.find(p => p.type === "plant" && p.y === 9.55);
  const rings = scene.rings;
  const list = [
    { id:"rings", label:"Rings – swing a ring", ...rings[7] },
    area("fridge", "Fridge – open the door", fridge, 0,-26,fridge.pw,fridge.pd+26),
    area("kiosk", "Kiosk – change the screen", kiosk, 0,kiosk.pd-34,kiosk.pw,34),
    area("monitor", "Reception – change the screen", prop("reception-desk"), 28,-22,15,13),
    { id:"exit", label:"CTRL+ALT+ESC – open the door", x:mx(3.35)-17, y:my(8.4)-16, w:16, h:42 },
    area("tv", "SSW TV – start the stage TV", prop("tv-stand"), -8,10,29,18),
    area("plant", "Plant by the stage – shake the leaves", plant, -2,-21,18,34)
  ];
  const active = new Map();
  const inside = (r,x,y,pad) => x >= r.x-pad && y >= r.y-pad && x < r.x+r.w+pad && y < r.y+r.h+pad;
  function hit(x,y,pad) {
    const ring = rings.find(r => inside(r,x,y,2+pad));
    if (ring) return { ...list[0], ...ring };
    const door = list[4];
    if (x >= door.x && x < door.x+16 && y >= my(5.55) && y < door.y) return door;
    return list.slice(1).find(r => inside(r,x,y,pad));
  }
  function activate(r,t) {
    // Leave a pair that supports a person alone. Swing the next free ring.
    if (r.id === "rings" && scene.use.rings && r.index >= 6) r = { ...r, ...rings[5] };
    active.set(r.id,{r,start:t});
  }
  function update(t,still) {
    const use = scene.use;
    use.shake = 0; use.swing = null;
    for (const [id,a] of active) {
      const duration = id === "plant" || id === "rings" ? 2 : 5;
      const age = t-a.start;
      if (age >= duration) { active.delete(id); continue; }
      a.level = still ? 1 : Math.min(1,0.35+age*3,(duration-age)*3);
      a.progress = still ? 1 : age/duration;
      const swing = still ? 1 : Math.cos(age*(id === "plant" ? 16 : 8))*(1-age/duration);
      if (id === "rings") use.swing = {index:a.r.index, dx:Math.round(7*swing)};
      if (id === "plant") use.shake = Math.round(3*swing);
      if (id === "fridge") use.fridge = Math.max(use.fridge,a.level);
    }
  }
  function draw(g,night,focus) {
    const r = (x,y,w,h,c) => { g.fillStyle = C[c]; g.fillRect(x,y,w,h); };
    if (night && (focus?.id === "rings" || active.has("rings"))) scene.overhead(g,0);
    for (const [id,{r:{x,y,w,p},level,progress}] of active) {
      if (id === "fridge" && night) appliance(g,p,scene.use);
      if (id === "plant" && night) {
        const {b,sx,sy} = p.sprite;
        g.drawImage(b.frames[1].cv,sx+scene.use.shake,sy);
      }
      if (id === "exit") {
        const n = Math.round(6*level);
        r(x+1,y,n,41,"ink"); r(x+1,y+2,n-1,37,"timber2");
        r(x+n,y,1,41,"timber0"); r(x+n+1,y+22,2,3,"silver");
      }
      if (id === "kiosk" || id === "monitor") {
        const h = id === "kiosk" ? 24 : 7, a = x+2, b = y+2;
        r(a,b,w-4,h,"blue2"); r(a,b,w-4,1,"blue0");
        const cy = b+(h>>1);
        for (let i=0;i<3;i++) r(a+1+i,cy-1+i,2,2,"white");
        for (let i=0;i<5;i++) r(a+3+i,cy+1-i,2,2,"green0");
        if (id === "kiosk") r(a+1,b+h-4,w-6,2,"green0");
      }
      if (id === "tv") {
        r(x+1,y+1,24,16,"red2"); r(x+1,y+1,24,13,"red");
        drawText(g,x+2,y+5,"SSW","white"); r(x+15,y+4,9,7,"ink"); drawText(g,x+16,y+5,"TV","white");
        r(x+2,y+14,Math.round(progress*22),1,"white");
      }
    }
    if (!focus) return;
    // Small double brackets leave the artwork visible, even at x1.
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const x = focus.x + (dx < 0 ? -2 : focus.w+1), y = focus.y + (dy < 0 ? -2 : focus.h+1);
      for (const i of [1,0]) {
        const c = i ? "ink" : "timber0";
        r(x-(dx>0?4:0)-i,y-i,5+2*i,1+2*i,c);
        r(x-i,y-(dy>0?4:0)-i,1+2*i,5+2*i,c);
      }
    }
  }
  return { list, hit, activate, update, draw, clear: () => active.clear() };
}
