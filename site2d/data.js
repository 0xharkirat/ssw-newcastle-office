// Layout data for the 2D scene. The real layout comes from ../site/office-real.js (read only).
// Everything this scene changes is in OVERRIDES below, so the changes are easy to list and review.
import { OFFICE, BACK } from "../site/office-real.js";
export { OFFICE, BACK };

export const T = 16;                 // 1 tile = 0.5 m = 16 source pixels
export const M = 32;                 // source pixels per metre
// The world holds the office (plan metres x 0..24, y 0..14.5) and a small area around it from OpenStreetMap: Hunter Street, the Civic tram
// stop and a few buildings (round 12). It spans plan x -11.5..57.5 m and y -9..45 m. ORG is the world pixel of plan metre (0, 0);
// multiples of T keep the tile grid aligned.
export const ORG = { x: 368, y: 288 };
export const WORLD = { w: 2208, h: 1728 };
// The walk grid covers only the office and its forecourt (plan metres), not the surroundings.
export const NAVBOX = { x0: ORG.x - 16, y0: ORG.y - 16, x1: ORG.x + 25 * 32, y1: ORG.y + 16 * 32 };
export const mx = (m) => Math.round(ORG.x + m * M);
export const my = (m) => Math.round(ORG.y + m * M);

// ---- OVERRIDES: every change to office-real.js. Nothing in office-real.js is edited. ----
export const OVERRIDES = {
  // 1. Extra spots. The data has no seat inside the pod, and the developers need one for "the pod".
  //    The 2 benches sit inside the pod footprint (9.0..11.7, 10.7..12.45). face: n s e w.
  //    Round 10: the pod now opens to the WEST, toward the stage (walkthrough 2026-12-21, narration 1:49, frames w_116..w_121).
  //    Benches run along the north and south walls, the table is between them, the TV is on the east end wall.
  addSpots: [
    [9.95, 11.1, "sit", "s"], [9.95, 12.0, "sit", "n"],      // 24, 25: 1 seat on each pod bench (north bench faces south, south bench faces north)
    // Round 14, the office day (spots 26..33; no ACT group in sim.js uses them, so the work routine is unchanged):
    [3.9, 8.8, "stand", "w"],                                // 26: in front of the CTRL+ALT+ESC door on the west wall (plan door gap y 8.4..9.2): the break trip
    [20.2, 12.4, "stand", "e"],                              // 27: inside the street door (door gap x 20.65, y 11.2..13.6): arrivals, departures, lunch outside
    [4.7, 3.65, "sit", "e"], [4.7, 4.45, "sit", "e"], [4.7, 6.05, "sit", "e"],     // 28..30: lunch on the island stools, west side (stool props at x 4.55)
    [6.15, 3.65, "sit", "w"], [6.15, 5.25, "sit", "w"], [6.15, 6.05, "sit", "w"],  // 31..33: east side (stool props at x 6.0)
    [2.52, 11.35, "stand", "s"], [2.78, 12.72, "stand", "e"], [7.3, 8.45, "stand", "s"], // 34..36: weights and north ring pair
    [4.52, 2.61, "stand", "w"], [4.44, 7.91, "stand", "w"], [15.42, 5.6, "stand", "e"] // 37..39: fridge, microwave, printer
  ],
  // 2. Prop types that people may walk through (they hang from the ceiling, lie on the floor or are fixed to a wall).
  walkThrough: ["monkey-rings", "exit-sign", "stage-platform", "wall-shelf", "letter-rack", "window-sill"],
  // 2b. The pod is open on the west. Its parts are separate footprints for the walk audit: [name, x, y, w, d] in metres.
  //     The 2 bench cushions and the table are drawn from these numbers too (props.js reads POD).
  podParts: [["wallN", 9.0, 10.7, 2.7, 0.22], ["wallS", 9.0, 12.23, 2.7, 0.22], ["wallE", 11.48, 10.7, 0.22, 1.75],
    ["benchN", 9.4, 10.92, 1.6, 0.36], ["benchS", 9.4, 11.83, 1.6, 0.36], ["table", 9.95, 11.28, 1.3, 0.55]],
  // 2c. Three decorative plants (not in office-real.js): [x, y, w, d] metres, on empty carpet next to walls and glass.
  addPlants: [[10.45, 2.75, 0.4, 0.4], [3.55, 9.55, 0.4, 0.4], [11.7, 7.75, 0.4, 0.4]],
  // 2d. Props added to office-real.js: [type, x, y, w, d, extra] in metres.
  //     One tall red-berry plant beside the reception desk (frame h_017).
  //     Round 10 (walkthrough 2026-12-21): 3 more black dumbbells in the row in front of the stage (w_141); a letter rack with pigeonholes and
  //     2 wall shelves on the Backend north wall (3:19 .. 3:34). The printer (w_212) is drawn on the east Backend bench unit itself.
  addProps: [["berry-plant", 15.4, 8.45, 0.4, 0.4],
    ["dumbbell", 3.12, 11.6, 0.45, 0.2], ["dumbbell", 3.12, 11.9, 0.45, 0.2], ["dumbbell", 3.12, 12.2, 0.45, 0.2],
    ["black-table", 4.15, 1.55, 0.9, 0.5], ["black-table", 5.15, 1.55, 0.9, 0.5], ["window-sill", 4.15, 1.45, 1.9, 0.1],   // 2:45 the black tables under the kitchen north window (Hark 14:00)
    ["letter-rack", 12.55, 3.1, 0.7, 0.1, { face: "s" }],
    ["wall-shelf", 13.55, 3.35, 0.75, 0.1, { face: "s" }], ["wall-shelf", 14.8, 3.62, 0.75, 0.1, { face: "s" }]],
  // 2e. Props removed from office-real.js: [type, n] = the n-th prop of that type in the file (0 based).
  //     Round 10: the 2nd patterned armchair (1:39 "one extra chair on the boot"); the 2 Backend office chairs and the south
  //     Backend bench unit with its monitors (3:19 "nothing on this side ... no computer").
  removeProps: [["armchair-pattern", 1], ["office-chair", 0], ["office-chair", 1], ["drawer", 2]],
  // 2f. Props edited in office-real.js: [type, n, { x, y, w, d, face, rot }]. Round 10, all from the walkthrough:
  editProps: [
    ["armchair-pattern", 0, { x: 9.6, y: 9.6, face: "n" }],       // the armchair stands against the pod's north side wall and faces north, onto the open floor (w_078, w_108)
    ["booth-pod", 0, { face: "w" }],                                  // the pod opens west, toward the stage (1:49, w_116..w_121)
    ["monkey-rings", 0, { x: 7.1, y: 7.45, w: 0.4, d: 6.8 }],            // Hark 14:00: the rings run NORTH to SOUTH on a white beam at x 7.3, from the interior pillar (7.3, 7.45) to the street pillar (hoops-facing-stage.jpg); the old east-west line was wrong
    ["merch-rack", 0, { x: 19.0, y: 13.95, w: 1.2, d: 0.4, face: "n" }],   // the yak rack at the street glass, left as you enter from the street (0:24..0:44)
    ["egg-chair", 2, { x: 12.3, y: 13.3, face: "e" }], ["egg-chair", 3, { x: 15.15, y: 13.3, face: "w" }],   // 4 egg chairs: 2 flank the bean bags at the glass, 2 in front (1:31, w_96..w_102)
    ["bean-bag", 0, { x: 13.45, y: 13.35, w: 0.8, d: 0.7 }], ["bean-bag", 1, { x: 14.3, y: 13.42, w: 0.75, d: 0.6 }],   // round 13: 0.3 m further north, lighter grey
    ["tv-stand", 0, { y: 12.6 }],                                      // the TV stands at the left side of the stage as the audience sees it (w_126)
    ["dumbbell", 0, { x: 3.12, y: 11.0 }], ["dumbbell", 1, { x: 3.12, y: 11.3 }],                   // a row of black dumbbells on the floor in front of the stage (w_141)
    ["kettlebell", 0, { x: 3.15, y: 12.55 }], ["kettlebell", 1, { x: 3.45, y: 12.75 }]                // red kettlebells at the end of the row
  ],
  // 2g. Spot moves and changes: index -> [x, y, action?, face?]. Spot 20 [2.0, 12.7] (stage, stand) lies inside the stage-desk
  //     footprint (1.7..2.35, 12.0..13.4): it moves 0.6 m west, behind the lectern.
  //     Round 10: spots 16 and 17 (The Backend) are now "stand" spots, at the letter rack and at the printer; spot 11 follows its egg chair;
  //     spot 12 (stand by the red chairs) leaves the pod's south wall.
  moveSpots: { 20: [1.4, 12.7], 16: [13.0, 4.15, "stand", "u"], 17: [15.2, 5.1, "stand", "r"], 11: [12.8, 13.8], 12: [11.9, 13.35] },
  // 3. Seat anchors. A spot that sits inside a chair prop snaps to the chair centre. No data change, only a rule.
  // 4. Walkable "landing" tile fix: none needed.
  // 5. Wall thickness used for the walk grid (metres). office-real.js gives lines only.
  wallBlock: 0.2,   // (unused now: walls keep walkers 3 px away, see nav.js WALL_R)
  // 6. The pod is drawn as a cut-away (roof off, low near wall) so the inside shows. Positions stay as in the data.
};

// ---- The office day (Hark, 2026-12-21; DESIGN-BRIEF.md, last section). All values in 1 small table. Times are Newcastle local time (Australia/Sydney). ----
export const DAY = {
  tz: "Australia/Sydney",
  open: "08:00", close: "18:00",
  arriveSpanMin: 20,                  // people arrive one by one over the first 20 minutes
  leaveFrom: "17:45",                 // people leave one by one from here; the last one is out by close
  lunch: ["13:00", "14:00"],          // lunch window; everybody is back at the seat soon after its end
  weekendClosed: true,                // ASSUMPTION (confirmed by Hark 2026-12-21): the office is closed on Saturday and Sunday. 1 setting.
  bathroom: { from: "08:50", to: "17:15", gapMin: [16, 32], awayMin: [2, 4], door: 26 },   // 1 person at a time, a few trips a day each
  settleSec: 100,                     // opening the page (or using the time control) starts everybody this many seconds early, so nobody is missing
  fixed: { weekday: 1, time: "10:00" },   // the clock for ?check, ?shot=1 and ?t= (no ?time or ?day): Tuesday 10:00 work time; the day layer is OFF there
  outsideDoor: 27,                    // the spot inside the street door
  // The walk outside the street door, plan metres, to the footpath and away east. It is not on the walk grid (the grid ends at the glass); the walkers are
  // flagged `outside` for the audit. Arrivals walk it in reverse.
  outside: [[20.2, 12.4], [21.3, 12.4], [22.4, 13.4], [22.9, 14.7], [23.5, 15.6], [29.0, 15.6]],
  // The break trip: through the door gap into the core, out of sight.
  bathroomLeg: [[3.9, 8.8], [3.15, 8.8]]
};

// Desks, from Hark (scrawl, 2026-12-21): 0 west top Toby, 1 west middle Harley, 2 west bottom Matt, 3 east top Anton, 4 east middle Hark, 5 east bottom EMPTY.
// Marina sits on the left reception chair (spot 14).
// ---- People: 1 table, 1 row each. Change a look here and nothing else. ----
// Looks follow source/people/LOOKS.md (profile + album photos).
// hair: recede | swept | curlylong | mop | straight | turban | short | spiky | curly | long | bun | bald     skin: [base, shade]
// acc: beard | beardlong | mous | earrings | lanyard | glasses | none     beardCol / mousCol / beardHi / hairLo / cheek: colour overrides
// ssw: true draws the white and red SSW mark on the chest (black t-shirt)   check: colour of the lines on a check shirt
// routine: relative weights for the breaks between work blocks.
export const PEOPLE = [
  { id: "matt", name: "Matt", full: "Matt Wicks (\"Wicksy\")", role: "Solution Architect", desk: 2,
    look: { hair: "recede", hairCol: "brown", hairHi: "timber2", hairLo: "ink", skin: ["skin0", "skin1"], shirt: "char2", shirtHi: "slate", pants: "slate", shoes: "ink", acc: ["beard"], beardCol: "brown", beardHi: "timber2", cheekSkin: true, ssw: true, stripe: null },
    routine: { desk: 5, backend: 3, pod: 2, coffee: 2, kitchen: 1, audience: 1, stage: 1, centre: 1, foyer: 0.5, egg: 1, lounge: 0.7 } },
  { id: "anton", name: "Anton", full: "Anton Polkanov", role: "Senior Software Engineer II", desk: 3,
    look: { hair: "swept", hairCol: "brown", hairHi: "timber2", hairLo: "ink", skin: ["skin0", "skin1"], shirt: "white", shirtHi: "white", check: "blue0", pants: "paver", shoes: "brown", acc: ["none"], stripe: null },
    routine: { desk: 6, coffee: 2, kitchen: 1, pod: 1.5, backend: 1.5, audience: 0.5, centre: 0.5, egg: 1, lounge: 0.6 } },
  { id: "toby", name: "Toby", full: "Toby Churches", role: "Software Engineer II", desk: 0,
    look: { hair: "curlylong", hairCol: "timber2", hairHi: "timber0", hairLo: "brown", skin: ["skin0", "skin1"], shirt: "char2", shirtHi: "slate", pants: "blue2", shoes: "char", acc: ["mous"], mousCol: "brown", cheek: null, ssw: true, stripe: null },
    routine: { desk: 6, coffee: 2, kitchen: 1.5, pod: 1.5, backend: 1, stage: 0.5, foyer: 0.5, egg: 1.2, lounge: 0.8 } },
  { id: "hark", name: "Hark", full: "Hark Singh", role: "Software Engineer I", desk: 4,
    look: { hair: "turban", hairCol: "red", hairHi: "red0", skin: ["skin2", "brown"], cheek: null, shirt: "char2", shirtHi: "slate", pants: "blue", shoes: "white", acc: ["beardlong"], beardCol: "ink", beardTop: 8, burnTop: 7, grin: true, beardHi: "char2", ssw: true, stripe: null },
    routine: { desk: 6, coffee: 2, kitchen: 1, pod: 2, backend: 1.5, audience: 0.5, stage: 0.5, egg: 1, lounge: 0.8 } },
  { id: "harley", name: "Harley", full: "Harley Jackson", role: "Software Developer", desk: 1,
    look: { hair: "mop", hairCol: "timber", hairHi: "timber0", hairLo: "timber2", skin: ["skin0", "skin1"], shirt: "orange", shirtHi: "orange0", pants: "char2", shoes: "white", acc: ["none"], stripe: null },
    routine: { desk: 6, coffee: 2.5, kitchen: 1.5, pod: 1.5, backend: 1, centre: 0.5, foyer: 0.5, egg: 1, lounge: 1 } },
  { id: "marina", name: "Marina", full: "Marina Gerber", role: "Office and Property Manager", desk: -1,
    look: { hair: "straight", hairCol: "brown", hairHi: "skin2", hairLo: "ink", cheek: null, skin: ["skin0", "skin1"], shirt: "char2", shirtHi: "slate", pants: "char", shoes: "ink", acc: ["earrings"], stripe: null },
    routine: { reception: 7, backend: 3, coffee: 1.5, foyer: 1.5, centre: 1, kitchen: 1, pod: 0.5, egg: 0.4, lounge: 0.5 } }
];
