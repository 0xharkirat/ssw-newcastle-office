// The office day (round 14): the Newcastle clock, the opening hours and every person's timetable for 1 day.
// All numbers are in the DAY table in data.js. Times in this file are seconds. An "absolute" time is dayNo * 86400 + seconds since local midnight,
// where dayNo = whole days since 1970-01-01 on the Newcastle calendar (so the weekday and the daylight saving of Australia/Sydney come from Intl, not from this code).
import { DAY } from "./data.js";
import { mulberry } from "./gfx.js";

const hm = (s) => { const [h, m] = s.split(":").map(Number); return h * 3600 + m * 60; };
export const OPEN = hm(DAY.open), CLOSE = hm(DAY.close);
export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
export const weekdayOf = (dayNo) => (dayNo + 3) % 7;                      // 0 = Monday; 1970-01-01 was a Thursday
export const isOpenDay = (dayNo) => !(DAY.weekendClosed && weekdayOf(dayNo) >= 5);

const fmt = new Intl.DateTimeFormat("en-AU", { timeZone: DAY.tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
// The Newcastle wall clock for a time in ms (default: now): { dayNo, sec }.
export function sydneyNow(ms = Date.now()) {
  const p = {}; for (const x of fmt.formatToParts(new Date(ms))) p[x.type] = +x.value;
  return { dayNo: Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000), sec: p.hour * 3600 + p.minute * 60 + p.second };
}
export const absOf = (dayNo, sec) => dayNo * 86400 + sec;
export const splitAbs = (abs) => { const dayNo = Math.floor(abs / 86400); return { dayNo, sec: abs - dayNo * 86400 }; };
// "13:30", "1330", "1:30pm", "08:00:36" -> seconds, or null
export function parseTime(s) {
  const m = /^(\d{1,2})(?::?(\d{2}))?(?::(\d{2}))?\s*(am|pm)?$/i.exec((s || "").trim()); if (!m) return null;
  let h = +m[1]; const mi = +(m[2] || 0), se = +(m[3] || 0), ap = (m[4] || "").toLowerCase();
  if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
  return h > 23 || mi > 59 || se > 59 ? null : h * 3600 + mi * 60 + se;
}
// "sat", "saturday", "mon" -> 0..6 or null
export function parseDay(s) { const i = WEEKDAYS.indexOf((s || "").slice(0, 3).toUpperCase()); return i < 0 ? null : i; }
// The same week as dayNo, on the given weekday.
export const dayInWeek = (dayNo, weekday) => dayNo - weekdayOf(dayNo) + weekday;

export function clockLabel(abs) {
  const { dayNo, sec } = splitAbs(abs), h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), h12 = h % 12 || 12;
  return WEEKDAYS[weekdayOf(dayNo)] + " " + h12 + ":" + String(m).padStart(2, "0") + " " + (h < 12 ? "AM" : "PM");
}
// Is the office open at this time? (lights on)
export function isOpenAt(abs) { const { dayNo, sec } = splitAbs(abs); return isOpenDay(dayNo) && sec >= OPEN && sec < CLOSE; }
// Dark level 0..1: 0 = lights on. The lights fade over 60 s: on at 8:00, off at 18:00.
export function darkAt(abs) {
  const { dayNo, sec } = splitAbs(abs); if (!isOpenDay(dayNo)) return 1;
  if (sec < OPEN - 30) return 1; if (sec < OPEN + 30) return 1 - (sec - (OPEN - 30)) / 60;
  if (sec < CLOSE - 30) return 0; if (sec < CLOSE + 30) return (sec - (CLOSE - 30)) / 60;
  return 1;
}
// "CLOSED, OPENS 8 AM" (or "OPENS MON 8 AM" when the next opening is not tomorrow).
export function closedText(abs) {
  const { dayNo, sec } = splitAbs(abs); let d = sec < OPEN && isOpenDay(dayNo) ? dayNo : dayNo + 1, n = 0;
  while (!isOpenDay(d) && n++ < 7) d++;
  const h = Math.floor(OPEN / 3600), at = (h % 12 || 12) + (h < 12 ? " AM" : " PM");
  return "CLOSED, OPENS " + (d === dayNo || d === dayNo + 1 ? "" : WEEKDAYS[weekdayOf(d)] + " ") + at;
}

// ------------------------------------------------------------------ the timetable of 1 day
// Returns, for each person, a list of events in time order: { kind: "arrive" | "break" | "lunch" | "leave", t0, t1, ... } (absolute seconds).
// t0 = when the person sets off; t1 = when the event is finished for sure (used to rebuild the state when the page opens or the time control moves).
// The numbers come from their own seeded random generator (the day number), not from the work routine, so the work routine is not changed by them.
export function buildDay(dayNo, n) {
  const ev = Array.from({ length: n }, () => []); if (!isOpenDay(dayNo)) return ev;
  const base = dayNo * 86400, rng = mulberry(dayNo * 7919 + 12345);
  const perm = () => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lerp = ([a, b]) => a + rng() * (b - a);
  // arrivals: one by one over the first 20 minutes
  perm().forEach((pi, k) => { const t = OPEN + k * (DAY.arriveSpanMin * 60 / n) + rng() * 40; ev[pi].push({ kind: "arrive", t0: base + t, t1: base + t + 100 }); });
  // lunch: stools on the kitchen island, the egg chairs, the pod, and 1 person out through the foyer; back soon after the end of the window
  const L0 = hm(DAY.lunch[0]), L1 = hm(DAY.lunch[1]), WHERE = ["stool", "out", "stool", "egg", "stool", "pod"];
  perm().forEach((pi, k) => { const t0 = L0 + k * 150 + rng() * 30, back = L1 - 8 * 60 + k * 70 + rng() * 30; ev[pi].push({ kind: "lunch", where: WHERE[k % WHERE.length], t0: base + t0, back: base + back, t1: base + back + 100 }); });
  // breaks: 1 person at a time, 16 to 32 minutes apart, 2 to 4 minutes out of sight; none in the lunch window
  const from = hm(DAY.bathroom.from), to = hm(DAY.bathroom.to), la = L0 - 3 * 60, lb = L1 + 8 * 60, order = perm();
  let t = from + rng() * 600, last = -1, oi = 0;
  while (t < to) {
    if (t > la && t < lb) { t = lb; continue; }
    let pi = order[oi++ % n]; if (pi === last) pi = order[oi++ % n]; last = pi;
    const away = lerp(DAY.bathroom.awayMin) * 60;
    ev[pi].push({ kind: "break", t0: base + t, away, t1: base + t + 60 + away + 60 });
    t += lerp(DAY.bathroom.gapMin) * 60;
  }
  // leaving: one by one from 17:45, the last one out of the door well before 18:00
  const LV = hm(DAY.leaveFrom), span = Math.min(12 * 60, CLOSE - 3 * 60 - LV);
  perm().forEach((pi, k) => ev[pi].push({ kind: "leave", t0: base + LV + (n > 1 ? k * span / (n - 1) : 0) + rng() * 15, t1: base + LV + span + 100 }));
  addVisits(ev, base);
  for (const list of ev) list.sort((a, b) => a.t0 - b.t0);
  return ev;
}

// Each entry gives the minute to watch, then [spot, preferred person] pairs.
// Set off early so the whole group is there before the first repetition.
const visits = [
  ["08:30", [6, 5]], ["08:40", [34, 4]], ["08:55", [37, 2]], ["09:05", [39, 4]],
  ["09:20", [36, 2]], ["09:35", [24, 0], [25, 1]], ["09:50", [35, 1]],
  ["10:00", [6, 3]], ["10:15", [38, 4]],
  ["10:30", [34, 3], [36, 4]], ["10:45", [20, 0], [18, 2]],
  ["11:00", [39, 5]], ["11:15", [37, 1]], ["11:25", [24, 3], [25, 5]],
  ["11:40", [35, 0]], ["11:55", [38, 2]], ["12:10", [20, 3], [18, 4]], ["12:30", [36, 5]],
  ["14:15", [6, 1]], ["14:30", [35, 2], [36, 3]], ["14:45", [39, 0]], ["15:00", [24, 2], [25, 4]],
  ["15:15", [38, 5]], ["15:30", [34, 1]], ["15:45", [37, 3]], ["16:00", [20, 1], [18, 0]],
  ["16:15", [6, 4]], ["16:40", [36, 0]], ["17:00", [39, 1]], ["17:20", [34, 5]]
];
export function addVisits(ev, base) {
  for (const [time, ...group] of visits) {
    const at = base + hm(time), back = at + 14, t1 = back + 45;
    for (const [i, [spot, first]] of group.entries()) {
      // Keep every break, lunch and commute. Give the visit to a free colleague instead.
      for (let k = 0; k < ev.length; k++) {
        const list = ev[(first + k) % ev.length], t0 = at - 36 + 5 * i;
        if (list.some(e => e.t0 < t1 && e.t1 > t0 - 30)) continue;
        list.push({ kind: "visit", t0, at, back, t1, spot });
        break;
      }
    }
  }
}
