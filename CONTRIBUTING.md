# Contributing

Thanks for helping with the SSW Newcastle office map.

## Before you start

- Open an issue for a big change, so we can agree on it first.
- Ask the person before you change how they look, where they sit, or what they do.
  Remove or change a person at once if they ask.
- Never add floor plans, photos, videos, door codes, or other private office details.

## Run the map

1. Run `python3 -m http.server 8000 --bind 127.0.0.1` in the repo folder.
2. Open <http://localhost:8000/site2d/index.html>.
3. Add `?day=tue&time=12:40` to see a set time.

## Rules for the code

- Keep it plain JavaScript and Canvas 2D: no framework, no build step, and no image files for sprites.
- Draw every sprite in code, with the colour names in `site2d/palette.js` only.
- Keep the simulation a function of time, so the same time always shows the same picture.
- Check the browser console: it must show no errors.

## Send a pull request

1. Fork the repo and make a branch.
2. Keep 1 change per pull request.
3. Add a screenshot of the change, at desktop and phone size.
4. Say how you tested it.

Hark reviews each pull request and publishes the site.
