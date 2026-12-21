# SSW Newcastle office - 2D pixel map: design brief

This brief is shared by the builder agent and the review council.
Hark is the director. He does not fix things by hand: every fix goes through an agent or code.

## Goal

Build a simple, charming, readable 2D pixel-art web scene of the real SSW Newcastle office.
Show the office from the top, at a slight 3/4 angle, like a cozy RPG or Gather-style office.
It must be a real web page that runs in the browser with live animation. It is not a picture.

Hark rejected the pixelated 3D version (`site/`). Do not use Three.js or any 3D.

## Style references

The references are in `source/reference-2d/`. Open all 4 before you draw.

- `ref1-topdown-rooms.png` is the main style target. It has 3/4 top-down rooms, warm colours, clean outlines, chibi people, plants, and readable furniture.
- `ref2-office-room.png` shows desks, monitors, chairs, and bookshelves seen from the front-top, with a wall band at the top.
- `ref3-cozy-office-ui.png` shows rugs, lamps, and small details, with UI panels under the map.
- `ref4-isometric-pack.png` is only a reference for furniture detail. Do not use isometric.

Use these references for the genre look only. Copy no art from them, and use no names from them.

## Source of truth for the layout

- `site/office-real.js` holds the real floor plan in metres. It comes from the 432 Hunter Street ground floor plan.
  It has the floors, building cores, walls, doors, pillars, zones, every prop with its position and size, and the spots where people go.
- Keep every position. If 2 items overlap or a path is blocked, move the item by the smallest amount and list the change in your report.
- `assets/plan.png` is the real plan image. The alignment is in `OFFICE.plan`: `pxPerM` 79.2 and `originPx` [35, 30].
- Hark confirmed these facts:
  - The stage is the 3.1 x 4.8 m room in the bottom-left corner.
  - The office is open plan, except for The Backend, which has glass walls.
  - The kitchen is on the fire-stairs and amenities wall, on the left. The fire exit door (labelled CTRL+ALT+ESC) is in that wall, beside the kitchen.
  - The foyer and lifts are on the right. The fire stairs are at the back and the front.
  - The back wall is at an angle. Hunter Street, with its tram, is on the south side, along the street glass.

## Technical rules

- Put everything in `site2d/`: `index.html` plus plain ES modules. Use no build step and no framework.
  You may load PixiJS from a local vendored file if you need it. Plain Canvas 2D is preferred.
- Use 1 tile = 0.5 m = 16 source pixels.
- Render at whole-number scale only (x2, x3, x4), with nearest-neighbour drawing, so pixels stay sharp.
- Turn off image smoothing. Snap all positions to whole source pixels.
- Draw the angled back wall as a stepped wall in tiles, along the real line.
- Walls:
  - Show the back and left walls as a top edge plus a front face about 1.5 tiles tall, as in the references.
  - Draw the south street glass and The Backend glass thin and low, so they do not hide the room.
  - Draw the windows on the back wall.
- Draw every sprite in code (pixel arrays or `fillRect`). Use no external image files except `assets/plan.png` for the overlay.
- Use a fixed palette of about 32 colours, taken from the footage:
  - SSW red `#d63a2a`, yellow timber `#d8a945`, charcoal `#2b2d34`, white `#f2f2ee`, grey carpet `#9da3ab`.
  - Orange audience seats `#f06a2a`, and the blue of the walls and screens.
- Use dark, soft outlines, 1 light direction from the top-left, and small highlights.

## People

Only these 6 people work in Newcastle. Make 1 character for each person:

| Name | Role |
|---|---|
| Matt Wicks ("Wicksy") | Solution Architect |
| Anton Polkanov | Senior Software Engineer II |
| Toby Churches | Software Engineer II |
| Hark Singh | Software Engineer I |
| Harley Jackson | Software Developer |
| Marina Gerber | Office and Property Manager |

- Draw chibi characters about 16 x 24 source pixels.
- Give each character a 4-direction walk cycle of 3 frames, a sit pose, and an idle pose.
- Show a small name tag (first name) above the head.
- Give each person a distinct, generic look: hair colour, shirt colour, and so on. Do not copy their photos.
  Hark can tell us real details later. Keep each look in 1 data table so a change is easy.
- Behaviour: each person follows a simple day routine between the spots in `OFFICE.spots`.
  - The developers mostly work at the desks, with coffee and kitchen breaks, the pod, and The Backend.
  - Marina works mostly at reception and The Backend.
  - Use A* path finding on the tile grid. People must not walk through furniture or walls.
- Click a person to show a small card with the name and role.

## Ambient motion

- Screens glow and flicker. The coffee machine steams.
- The tram passes on Hunter Street, and pedestrians walk on the footpath.
- The pod LED pulses, the plants sway a little, and the kiosk screen changes.

## Camera and UI

- Drag to pan. Use the mouse wheel or buttons to zoom in whole-number steps. Add a reset button.
- On load, fit the whole office in the window.
- Keep the UI minimal and in the same pixel style:
  - a title, the zoom control, a "Labels" toggle for the zone names, and a "Real plan" toggle that shows the plan image under the map with transparency.
- Keep the UI text in plain English.

## Verification

- A local server already serves `/Users/hark/Animation-Studio/ssw-newcastle-office` at `http://localhost:8093/`.
  Open the page at `http://localhost:8093/site2d/index.html`.
- Take screenshots with headless Chrome. Do not use the Playwright MCP tools, because they hang.

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --window-size=1600,1000 --virtual-time-budget=8000 \
  --screenshot=/Users/hark/Animation-Studio/ssw-newcastle-office/review/shot.png \
  "http://localhost:8093/site2d/index.html?shot=1"
```

- Support these URL parameters for review shots:
  - `?zoom=N` sets the zoom.
  - `?focus=x,y` centres the view on a point in plan metres.
  - `?plan=1` shows the plan overlay.
  - `?t=SECONDS` fast-forwards the simulation.
- Save review shots in `review/round-N/`.
  Each round needs a full view, the plan overlay view, and 3 close-ups at x4: the kitchen and desks, the lounge and stage, and reception, the foyer and The Backend.
- Check the browser console: it must show no errors.
  Run `--dump-dom` or print `window.__report` (path check and sprite count).

## Quality bar (the council checks these)

1. It reads as the real Newcastle office at a glance: stage, kitchen, desks, pod and egg chairs, reception, The Backend, and foyer.
2. Every position matches `office-real.js` and the plan overlay.
3. The pixels are crisp at every zoom. No blur, no mixed pixel sizes, no anti-aliased lines.
4. The style is consistent: palette, outlines, light direction, and 3/4 angle are the same on every sprite.
5. Each furniture type reads clearly at x3.
6. The people are charming, distinct, animated, and never walk through furniture.
7. The motion is calm and alive.
8. The UI is minimal and does not cover the map.
9. There are no console errors, and the page runs smoothly.

## Access, browsers, and speed (Hark, 2026-12-21)

The whole office must work on any browser, be accessible, and be fast.

- **Browsers:** current Chrome, Edge, Firefox, and Safari, on desktop and on phones (iOS Safari, Android Chrome).
  Use only standard web APIs. Use no Chrome-only features. Support touch: 1-finger drag to pan, 2-finger pinch to zoom, and tap to show a person's card.
- **Accessible** (WCAG 2.2 AA where it applies to a canvas scene):
  - Every control is a real `<button>` with a text label, reachable by Tab, with a visible focus ring.
  - Keyboard: arrow keys pan, `+` and `-` zoom, `0` fits, and Tab moves through the 6 people.
  - A screen-reader list beside the canvas names each person, their role, and where they are now ("Hark, Software Engineer I, at the desks"). It updates at most every few seconds, with `aria-live="polite"`.
  - The canvas has a text alternative that describes the office.
  - Respect `prefers-reduced-motion`: stop the ambient motion and the tram, and move people without walk cycles.
  - UI text and its background reach a 4.5:1 contrast ratio.
- **Fast:**
  - First render under 1 s on a mid-range phone. No frame over 16 ms during normal play.
  - Pre-render static layers (floor, walls, furniture) to offscreen canvases. Redraw only what moves.
  - Pause the loop when the tab is hidden. Cap the device pixel ratio so phones do not draw too many pixels.
  - Ship no debug or report code in the default path: load it only with `?check` or `?dev`.
  - Keep the total download small, with no external requests.
- **Proof:** a Lighthouse run (mobile) with scores of 90 or more for Performance and Accessibility. Add screenshots from Chrome, Firefox, and WebKit (Safari engine), plus a phone-size screenshot.

## Surroundings and the tram (Hark, 2026-12-21)

- **Centre:** the office stays the centre of the map. Show only a small area around it: Hunter Street, the 2 Civic stop platforms, the tram line, and a couple of buildings on each side and across the street. Keep it simple, not detailed.
- **Data:** `source/osm/osm-local.json`, made from OpenStreetMap.
  - It holds the buildings, roads, tram tracks, and stops, in metres from the office node. x is east, and y is south.
  - Hunter Street runs about 6.7° off east. Rotate the OSM data so Hunter Street is level.
  - Fit the office building (`"office": true`) to the plan outline in `office-real.js`.
  - Show the credit "© OpenStreetMap contributors" in the page, as the ODbL licence requires.
- **Tram:** draw the Newcastle Light Rail tram in the pixel style. Use `source/reference-2d/ref5-newcastle-light-rail.png`:
  - a red body, white door panels, black windows, and an orange destination display;
  - "Newcastle Beach" in 1 direction and "Newcastle Interchange" in the other.
- **Tram motion:** trams come along the OSM tram line, stop at the Civic platform for their direction (about 20 s), then leave. Show both directions.
- **Later: real times.** Hark plans to use real tram times from the Transport for NSW Open Data API (GTFS realtime). Build the tram timing behind 1 small interface, for example `getNextArrivals(now)`. Use a mock timetable now, so a real data source can replace it without other changes. Do not call any API now.
- Pre-render the surroundings to a static layer, so the speed targets still pass.

## The office day (Hark, 2026-12-21)

Hark's words: "going to bathroom or on break at 1-2 pm eating lunch and home close office at 6 and open at 8".

- **Clock:** use the real time in Newcastle (`Australia/Sydney`, with daylight saving), not the visitor's time zone. Show it as a small plate, such as "MON 1:12 PM".
- **8:00 AM, open:** the lights come on. People arrive one by one over about 20 minutes, from the street, through the foyer and the entrance, to their own seats.
- **During work:** as now, plus a bathroom trip for 1 person at a time, a few times a day each. The person walks to the CTRL+ALT+ESC door on the west wall, goes out of sight for 2 to 4 minutes, and comes back. This is the only door to "Fire stairs & amenities" on the real plan. Show no bathroom interior.
- **1:00 to 2:00 PM, lunch:** people eat, mostly on the kitchen island stools, with a few in the egg chairs, the pod, or out through the foyer and back. Show simple food: a plate, a bowl, or a cup. All are back at their seats soon after 2:00.
- **6:00 PM, close:** people leave one by one from about 5:45, through the foyer. The last person is out by 6:00. The office lights go off.
- **Closed, 6:00 PM to 8:00 AM:** a dim night look, with a clear "CLOSED, OPENS 8 AM" plate. The map must stay readable. The tram and the street carry on.
- **Weekends:** closed all day. This is an assumption, so keep it as 1 setting.
- **Opening the page at any time** puts each person where they belong at that time. Nobody has to wait for them to walk in.
- **Preview:** `?time=13:30` and `?day=sat` set the start clock for tests. Also add 1 small control so a visitor can look at any time of the day, with a "LIVE" button to return to the real time.
- **Settings:** put open, close, lunch, and weekend values in 1 small table in `data.js`.
- **Access:** the card says what each person does ("eating lunch", "gone home", "on a break"; do not name the bathroom on a real person's card). Reduced motion shows the correct places with no walking. PAUSE stops the clock and the people.

Test at: 7:55, 8:10, 10:30, 13:30, 14:10, 17:55, 18:30, and a Saturday. At each time run the path check: 0 crossings, 0 overlaps, and no person stuck. Save 1 shot of each.
- **Confirmed by Hark (2026-12-21):** the bathroom is through the CTRL+ALT+ESC door. The office is closed on weekends (keep the setting).

## Exercise and things to touch (Hark, 2026-12-21)

Hark's words: "show people doing exercise in the dumbells, using the hoops and interacting with other parts of the office".

**People use the office.** Add these to the work routine and the day schedule, a few times a day each, 1 to 2 people at a time:

- **Dumbbells:** a person walks to the free floor beside the dumbbell row, picks up a pair, does 6 to 10 lifts, and puts them back. The pair leaves the row while it is in use.
- **Kettlebells:** the same, with a swing.
- **Rings:** a person stands under a free ring pair on the open floor (the pair beside the white pillar, not over the audience chairs), hangs, does a few pull-ups, and drops. The straps pull straight and swing after.
- **Coffee and microwave:** the person carries a cup to the desk after. The microwave light is on in use.
- **Fridge:** the door opens and closes.
- **Printer in The Backend:** a sheet comes out, and the person takes it.
- **Stage:** 1 person speaks at the desk and 1 to 3 people sit in the audience and clap.
- **Pod:** 2 people meet, with small speech marks that hold no words.

**Visitors touch things.** A click, a tap, or Enter does 1 small thing: a ring swings, the fridge opens, the kiosk and reception screens change, the CTRL+ALT+ESC door opens a little, the stage TV starts the SSW TV card, and a plant shakes. A pointer cursor and a small outline show what works. Each object is also a real button in a list for keyboard and screen readers, with a name that starts with its visible word. Add at most 10 objects, so Tab stays short.

**Rules**
- Keep each person's look. New poses need their own sprites: lift up, lift down, hang, pull-up, swing, carry a cup. Matt, Anton, Toby, Hark, Harley and Marina must stay easy to recognise.
- Card text: "lifting dumbbells", "on the rings", "making coffee", "giving a talk".
- Reduced motion shows a still pose. PAUSE stops everything.
- No path may cross furniture. No overlaps. No external requests. No `innerHTML`.
- Phone frame time stays under 10 ms on average at 4x slower CPU. The published JavaScript stays under 130 KB with gzip.
- The same time always shows the same scene. Break, lunch, arrive, and leave events win over exercise.
- Do not change seats, layout, ring direction, or the time and camera fixes made after round 14.

## Newcastle CBD map (next, not started)

- Hark asked for a better map of the CBD, from Newcastle Interchange along the light rail to Newcastle Beach. Only the SSW office has an inside.
- Hark said yes (2026-12-21) to adding Civic Park, with its fountain, as part of this map.
- First step: a rough version of the whole line with its 6 stops, for Hark to check before any detail.
- Civic stop: settled from the walkthrough video (`source/walkthrough-2026-12-21/civic-stop-frames.jpg`). Do not redraw it.
