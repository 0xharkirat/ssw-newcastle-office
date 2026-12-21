# SSW Newcastle office map

A pixel-art map of the SSW Newcastle office at 432 Hunter Street, with the 6 people who work there, their day, and the light rail at Civic.
It is plain HTML, JavaScript, and Canvas 2D. It has no framework, no build step, and no image files.

## Run it

1. Open a terminal in this folder.
2. Run `python3 -m http.server 8000 --bind 127.0.0.1`.
3. Open <http://localhost:8000/site2d/index.html>.

To see a set time, add `?day=tue&time=10:30` to the address.

## Publish it

Run `tools/make-dist.sh`. It makes `dist/`, which holds only the files a visitor needs and the security headers.
Then run `npx wrangler pages deploy dist --project-name ssw-newcastle-office --branch main`. It publishes only `dist/`.

Live site: <https://ssw-newcastle-office.pages.dev>. Anyone with the link can open it.

## Where things are

| File | What it holds |
|---|---|
| `site2d/data.js` | People, seats, opening hours, and furniture changes |
| `site2d/sim.js` | People, trams, and passengers |
| `site2d/day.js` | The office day |
| `site2d/tramtimes.js` | Tram times (made up for now) |
| `site2d/surround.js` | Streets, buildings, and the Civic stop |
| `site/office-real.js` | The office layout in metres |
| `DESIGN-BRIEF.md` | The full design rules |

## Privacy

This repo shows real people, their usual seats, and the office layout. The live site is public. Remove or change a person at once if they ask.

## Licence

The code is under the MIT licence (see `LICENSE`).
The licence does not cover the SSW name and brand, or the names of the people in the map.

Map data © OpenStreetMap contributors, ODbL 1.0.

To help, read `CONTRIBUTING.md`.
