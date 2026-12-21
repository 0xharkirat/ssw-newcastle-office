#!/bin/sh
# Makes dist/: only the files a visitor needs. No plans, photos, videos, reviews or test tools.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
for f in index.html main.js chars.js data.js day.js font.js fx.js gfx.js layout.js nav.js objects.js palette.js props.js scene.js sim.js surround.js surround-data.js tramtimes.js world.js; do cp "site2d/$f" "dist/$f"; done
cp site/office-real.js dist/office-real.js
for f in dist/*.js; do sed -i.bak 's|\.\./site/office-real\.js|./office-real.js|' "$f"; rm "$f.bak"; done
cat > dist/_headers <<'H'
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Robots-Tag: noindex
H
