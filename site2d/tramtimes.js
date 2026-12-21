// The tram timetable, behind ONE small interface. The map only calls getNextArrivals(now); nothing else knows where the times come from.
// MOCK for now: one service every 120 s in each direction, the 2 directions 60 s apart, each stopping at Civic for DWELL seconds.
// Later: Hark plans to use real times from the Transport for NSW Open Data API (GTFS realtime). Replace the body of getNextArrivals with a
// source that returns the same shape and nothing else in the map changes. No API is called here.
export const DWELL = 20;                       // seconds a tram stands at the Civic platform
const PERIOD = 120, OFFSET = { east: 40, west: 100 };
const DEST = { east: "Newcastle Beach", west: "Newcastle Interchange" };
// now: seconds on the map clock. Returns the services that are arriving, standing or just leaving, sorted by arriveAt:
// [{ id, dir: "east" | "west", destination, arriveAt, departAt }]   (times in seconds on the same clock; east-bound = toward Newcastle Beach)
export function getNextArrivals(now, horizon = 120, lookback = 40) {
  const out = [];
  for (const dir of ["east", "west"]) {
    const k0 = Math.floor((now - lookback - OFFSET[dir]) / PERIOD);
    for (let k = k0; OFFSET[dir] + k * PERIOD <= now + horizon; k++) {
      const arriveAt = OFFSET[dir] + k * PERIOD, departAt = arriveAt + DWELL;
      if (departAt >= now - lookback) out.push({ id: dir[0] + k, dir, destination: DEST[dir], arriveAt, departAt });
    }
  }
  return out.sort((a, b) => a.arriveAt - b.arriveAt);
}
