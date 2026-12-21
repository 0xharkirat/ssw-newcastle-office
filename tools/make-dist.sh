#!/bin/sh
# Makes dist/: only the files a visitor needs. No plans, photos, videos, reviews or test tools.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
for f in index.html main.js chars.js crowd.js data.js day.js font.js fx.js gfx.js lane.js layout.js nav.js north.js objects.js palette.js places.js props.js scene.js sim.js surround.js surround-data.js traffic.js tramtimes.js vehicles.js world.js; do cp "site2d/$f" "dist/$f"; done
cp site/office-real.js dist/office-real.js
cp site2d/icon-180.png site2d/icon-512.png site2d/manifest.webmanifest dist/
for f in dist/*.js dist/index.html; do sed -i.bak 's|\.\./site/office-real\.js|./office-real.js|' "$f"; rm "$f.bak"; done
cat > dist/_headers <<'H'
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Robots-Tag: noindex
H
# Make the files smaller and remove the comments: they hold internal notes.
npx --yes esbuild@0.25.0 dist/*.js --minify --charset=utf8 --outdir=dist --allow-overwrite --log-level=warning
