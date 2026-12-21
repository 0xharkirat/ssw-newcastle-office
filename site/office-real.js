// SSW Newcastle office, 432 Hunter Street, ground floor - layout v5 in real metres.
// Source of truth for shape and size: ../source/plans-m365/432-Hunter-Ground-Floor.pdf (Raine & Horne, 1:100).
// Measured at 300 dpi: 79.2 px = 1 m; origin = crop pixel (35, 30) of ../source/plans-m365/crop.png.
// Furniture: Hark's sketch + scrawl reviews (v1-v4) + walkthrough video, moved into the real outline.
// Hark 2026-12-20: stage = the 3.1 x 4.8 room; open office except The Backend; kitchen on the
// fire-stairs/amenities wall; foyer, back and front fire stairs as in the plan.
// Frame: x = metres to the right along the street glass; y = metres from the top (back) of the plan
// towards the street. In 3D, plan y becomes world z.

const BACK = (x) => 1.01 + (x - 3.35) * 0.234; // angled back wall (windows), x 3.35..16.3

export const OFFICE = {
  name: "SSW Newcastle",
  version: 5,
  bounds: { x0: -1, y0: -1, x1: 26, y1: 19 },
  plan: { image: "assets/plan.png", pxPerM: 79.2, originPx: [35, 30] },
  sides: { south: "Hunter Street (tram)", north: "Back of the building" },

  // Walkable floor polygons (plan metres).
  floors: [
    { id: "office", kind: "carpet", poly: [[3.35, 1.01], [16.3, 4.04], [16.3, 14.5], [3.35, 14.5]] },
    { id: "stage-room", kind: "stage", poly: [[0.2, 10.3], [3.35, 10.3], [3.35, 14.5], [0.2, 14.5]] },
    { id: "foyer", kind: "tile", poly: [[16.3, 7.6], [20.65, 7.6], [20.65, 14.5], [16.3, 14.5]] }
  ],

  // Solid building cores (not walkable): drawn as cut-away blocks.
  cores: [
    { id: "amenities", label: "Fire stairs & amenities", poly: [[0.2, 0.25], [3.35, 1.01], [3.35, 9.65], [0.2, 9.65]], h: 2.7 },
    { id: "core-block", poly: [[0.2, 9.65], [1.95, 9.65], [1.95, 10.3], [0.2, 10.3]], h: 2.7 },
    { id: "lifts", label: "Lifts", poly: [[16.3, 4.04], [20.9, 5.1], [20.9, 7.6], [16.3, 7.6]], h: 2.7 },
    { id: "fire-stairs-front", label: "Fire stairs", poly: [[20.9, 5.1], [24.0, 5.85], [24.0, 10.1], [20.9, 10.1]], h: 2.7 }
  ],

  // Walls: [x1, y1, x2, y2, kind, height]. kind: solid | glass | windows.
  walls: [
    [3.35, 1.01, 16.3, 4.04, "windows", 2.7],     // angled back wall, back of the building
    [3.35, 1.01, 3.35, 8.4, "solid", 2.7],        // kitchen wall (amenities)
    [3.35, 9.2, 3.35, 9.65, "solid", 2.7],
    [0.2, 10.3, 0.2, 14.5, "solid", 2.7],         // stage back wall
    [0.2, 14.5, 20.65, 14.5, "glass", 2.7],       // street glass, Hunter Street
    [12.25, 3.09, 12.25, 5.2, "glass", 2.7],      // The Backend, west glass
    [12.25, 6.0, 12.25, 7.4, "glass", 2.7],
    [12.25, 7.4, 16.3, 7.4, "glass", 2.7],        // The Backend, south glass
    [16.3, 7.6, 16.3, 8.6, "glass", 2.7],         // foyer glass, entrance doors 8.6..10.2
    [16.3, 10.2, 16.3, 14.5, "glass", 2.7],
    [20.65, 10.1, 20.65, 11.2, "solid", 2.7],     // foyer street doors 11.2..13.6
    [20.65, 13.6, 20.65, 14.5, "solid", 2.7]
  ],

  doors: [
    { id: "fire-exit", label: "CTRL+ALT+ESC", x1: 3.35, y1: 8.4, x2: 3.35, y2: 9.2, kind: "fire" },
    { id: "entrance", label: "Entrance", x1: 16.3, y1: 8.6, x2: 16.3, y2: 10.2, kind: "glass" },
    { id: "backend-door", x1: 12.25, y1: 5.2, x2: 12.25, y2: 6.0, kind: "glass" },
    { id: "street-door", x1: 20.65, y1: 11.2, x2: 20.65, y2: 13.6, kind: "glass" },
    { id: "lift-1", x1: 17.0, y1: 7.6, x2: 18.1, y2: 7.6, kind: "lift" },
    { id: "lift-2", x1: 18.9, y1: 7.6, x2: 20.0, y2: 7.6, kind: "lift" }
  ],

  pillars: [[7.3, 2.15, 0.4], [7.3, 7.45, 0.4], [3.2, 14.25, 0.3], [7.3, 14.25, 0.3], [12.4, 14.25, 0.3], [16.2, 14.25, 0.3]],

  zones: [
    { id: "stage", label: "SSW TV stage", rect: [0.2, 10.3, 3.15, 4.2] },
    { id: "audience", label: "Audience", rect: [3.6, 10.4, 4.6, 3.8] },
    { id: "kitchen", label: "Kitchen", rect: [3.35, 1.2, 3.2, 7.2] },
    { id: "desks", label: "Desks", rect: [7.0, 2.6, 3.0, 4.9] },
    { id: "lounge", label: "Pod & egg chairs", rect: [8.6, 10.6, 7.5, 3.8] },
    { id: "reception", label: "Reception", rect: [12.4, 7.6, 3.8, 2.8] },
    { id: "backend", label: "The Backend", rect: [12.25, 3.1, 4.05, 4.3] },
    { id: "foyer", label: "Foyer", rect: [16.3, 7.6, 4.35, 6.9] }
  ],

  // Props: [type, x, y, w, d, extra]. x, y = top-left corner in plan metres; w along x, d along y.
  // extra: { rot (deg, about the centre), face: "n"|"s"|"e"|"w" (front of the item), spine }.
  props: [
    // Stage room, facing east to the audience
    ["stage-platform", 0.3, 10.5, 2.7, 3.85],
    ["tv-stand", 0.55, 10.75, 0.35, 1.5, { face: "e" }],
    ["stage-desk", 1.7, 12.0, 0.65, 1.4, { face: "e" }],
    ["dumbbell", 1.0, 13.55, 0.45, 0.2], ["dumbbell", 1.0, 13.9, 0.45, 0.2], ["kettlebell", 1.7, 13.7, 0.25, 0.25], ["kettlebell", 2.05, 13.8, 0.25, 0.25],
    // Audience, rows facing west to the stage
    ["chair-rows", 3.8, 10.6, 4.2, 3.4, { face: "w", dx: 0.7, dy: 0.55 }],
    // Kitchen on the amenities wall, island in front
    ["server-rack", 3.4, 1.25, 0.6, 0.6, { face: "e" }],
    ["fridge", 3.4, 1.95, 0.7, 0.9, { face: "e" }],
    ["kitchen-bench", 3.4, 2.9, 0.65, 4.1, { face: "e" }],
    ["coffee", 3.45, 3.3, 0.4, 0.35],
    ["sink", 3.45, 4.6, 0.45, 0.7],
    ["bin", 3.45, 7.05, 0.4, 0.4],
    ["oven-tower", 3.4, 7.5, 0.65, 0.85, { face: "e" }],
    ["exit-sign", 3.36, 8.55, 0.05, 0.5],
    ["kitchen-island", 4.95, 3.2, 0.95, 3.6],
    ["stool", 4.55, 3.5, 0.3, 0.3], ["stool", 4.55, 4.3, 0.3, 0.3], ["stool", 4.55, 5.1, 0.3, 0.3], ["stool", 4.55, 5.9, 0.3, 0.3],
    ["stool", 6.0, 3.5, 0.3, 0.3], ["stool", 6.0, 4.3, 0.3, 0.3], ["stool", 6.0, 5.1, 0.3, 0.3], ["stool", 6.0, 5.9, 0.3, 0.3],
    // Desks 1-6: 2 columns back to back, spine at x 8.5
    ["desk", 7.7, 2.9, 0.8, 1.4, { spine: "e" }], ["desk", 7.7, 4.3, 0.8, 1.4, { spine: "e" }], ["desk", 7.7, 5.7, 0.8, 1.4, { spine: "e" }],
    ["desk", 8.5, 2.9, 0.8, 1.4, { spine: "w" }], ["desk", 8.5, 4.3, 0.8, 1.4, { spine: "w" }], ["desk", 8.5, 5.7, 0.8, 1.4, { spine: "w" }],
    ["chair", 7.05, 3.35, 0.5, 0.5, { face: "e" }], ["chair", 7.05, 4.75, 0.5, 0.5, { face: "e" }], ["chair", 7.05, 6.15, 0.5, 0.5, { face: "e" }],
    ["chair", 9.45, 3.35, 0.5, 0.5, { face: "w" }], ["chair", 9.45, 4.75, 0.5, 0.5, { face: "w" }], ["chair", 9.45, 6.15, 0.5, 0.5, { face: "w" }],
    // Lounge along the street glass
    ["booth-pod", 9.0, 10.7, 2.7, 1.75, { face: "n" }],
    ["armchair-pattern", 11.95, 11.0, 0.8, 0.8, { face: "w" }], ["armchair-pattern", 11.95, 12.0, 0.8, 0.8, { face: "w" }],
    ["long-table", 8.7, 13.75, 2.6, 0.55],
    ["chair-red", 9.0, 13.2, 0.45, 0.45, { face: "s" }], ["chair-red", 9.8, 13.2, 0.45, 0.45, { face: "s" }], ["chair-red", 10.6, 13.2, 0.45, 0.45, { face: "s" }],
    ["egg-chair", 13.2, 10.9, 1.0, 1.0, { face: "n" }], ["egg-chair", 14.7, 11.2, 1.0, 1.0, { face: "w" }],
    ["egg-chair", 13.4, 12.5, 1.0, 1.0, { face: "n" }], ["egg-chair", 14.9, 12.8, 1.0, 1.0, { face: "w" }],
    ["bean-bag", 12.4, 13.4, 0.8, 0.7], ["bean-bag", 12.2, 12.85, 0.7, 0.5],
    ["monkey-rings", 9.0, 10.3, 5.5, 0.4],
    // Reception by the entrance
    ["reception-desk", 13.2, 8.35, 2.0, 0.65, { face: "s" }],
    ["chair", 13.6, 7.75, 0.5, 0.5, { face: "s" }], ["chair", 14.5, 7.75, 0.5, 0.5, { face: "s" }],
    ["kiosk", 15.6, 10.55, 0.4, 0.3, { face: "w" }],
    // The Backend: cupboard south-west, 3-way drawer unit on the north, east and south walls
    ["cupboard", 12.35, 6.45, 0.6, 0.85, { face: "e" }],
    ["drawer", 12.45, 3.35, 3.75, 0.5, { rot: 13.2 }],
    ["drawer", 15.75, 4.25, 0.5, 3.05],
    ["drawer", 13.5, 6.85, 2.25, 0.5],
    ["office-chair", 14.0, 5.0, 0.5, 0.5], ["office-chair", 14.9, 5.6, 0.5, 0.5],
    // Foyer
    ["merch-rack", 16.55, 11.3, 0.45, 1.7, { face: "e" }],
    ["plant", 20.1, 8.0, 0.4, 0.4]
  ],

  // Places walkers go to. [x, y, action, faceDeg]
  spots: [
    [7.3, 3.6, "sit"], [7.3, 5.0, "sit"], [7.3, 6.4, "sit"], [9.7, 3.6, "sit"], [9.7, 5.0, "sit"], [9.7, 6.4, "sit"],
    [4.25, 3.7, "stand"], [4.25, 4.9, "stand"], [4.7, 5.25, "sit"], [6.15, 4.45, "sit"],
    [13.7, 11.4, "sit"], [13.9, 13.0, "sit"], [10.35, 12.75, "stand"], [9.25, 13.42, "sit"],
    [13.85, 8.0, "sit"], [14.75, 8.0, "sit"], [14.2, 5.25, "sit"], [15.1, 5.85, "sit"],
    [5.0, 12.0, "sit"], [6.4, 12.6, "sit"], [2.0, 12.7, "stand"],
    [18.5, 8.2, "stand"], [17.4, 12.0, "stand"], [11.0, 9.0, "stand"]
  ]
};

export { BACK };
