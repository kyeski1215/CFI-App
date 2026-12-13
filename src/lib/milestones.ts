// Milestones a student earns as they train. Worked out from their training page and what they do in the app.
import { streak, type Activity } from "./activity";
import type { StudentCard } from "./card";
import type { Course } from "./course";

export interface Milestone { id: string; icon: string; title: string; sub: string; earned: boolean; group: "Flying" | "Study" }

const doneItem = (c: StudentCard, re: RegExp) => (c.plan ?? []).some((s) => s.items.some((i) => i.done && re.test(i.label)));
const logged = (c: StudentCard, re: RegExp) => c.log.some((e) => re.test(e.lesson ?? ""));

export function milestones(c: StudentCard, act: Activity, courses: Course[]): Milestone[] {
  const hrs = c.stats?.hours ?? 0;
  const flights = c.log.filter((e) => e.kind === "flight").length;
  const st = streak(act);
  const logRuns = Object.values(act.flownLog ?? {}).reduce((a, l) => a + l.length, 0);
  const runs = logRuns || Object.keys(act.flown ?? {}).length;
  const secs = courses.flatMap((k) => k.sections).filter((s) => [...s.review, ...s.topics.flatMap((t) => t.items)].length);
  const secDone = secs.filter((s) => [...s.review, ...s.topics.flatMap((t) => t.items)].every((i) => act.watched?.[i.url])).length;
  const isPPL = /private/i.test(c.goal);
  const out: Milestone[] = [
    { id: "first-lesson", icon: "🛫", title: "First lesson", sub: "Your training has started", earned: c.log.length > 0, group: "Flying" },
    { id: "flights-10", icon: "🔟", title: "10 flights", sub: `${Math.min(flights, 10)} of 10 flights logged`, earned: flights >= 10, group: "Flying" },
    { id: "hours-10", icon: "⏱", title: "10 hours", sub: `${Math.min(hrs, 10).toFixed(1)} of 10 hours`, earned: hrs >= 10, group: "Flying" },
    { id: "hours-25", icon: "⏱", title: "25 hours", sub: `${Math.min(hrs, 25).toFixed(1)} of 25 hours`, earned: hrs >= 25, group: "Flying" },
    { id: "hours-40", icon: "🕐", title: "40 hours", sub: `${Math.min(hrs, 40).toFixed(1)} of 40 hours`, earned: hrs >= 40, group: "Flying" },
  ];
  if (isPPL) out.push(
    { id: "first-solo", icon: "🎓", title: "First solo", sub: "The big one", earned: doneItem(c, /first solo/i) || logged(c, /first solo/i), group: "Flying" },
    { id: "solo-xc", icon: "🗺", title: "Solo cross-country", sub: "Out on your own", earned: doneItem(c, /solo (xc|cross)/i) || logged(c, /solo (xc|cross)/i), group: "Flying" },
    { id: "night", icon: "🌙", title: "Night flying", sub: "Lights on", earned: (c.stats?.night ?? 0) > 0, group: "Flying" },
  );
  // One badge per main stage ("Stage 2 · Cross-Country"), not every checklist block.
  (c.plan ?? []).forEach((s, i) => {
    if (!s.items.length || !/^Stage \d+\s*·/i.test(s.n)) return;
    const d = s.items.filter((x) => x.done).length;
    out.push({ id: `stage-${i}`, icon: "🏅", title: `${s.n.replace(/^Stage \d+\s*[·:-]?\s*/i, "") || s.n} complete`, sub: `${d} of ${s.items.length} done`, earned: d === s.items.length, group: "Flying" });
  });
  if (c.mock) out.push({ id: "mock-ready", icon: "✅", title: "Mock checkride passed", sub: c.mock.result ?? "Mock done", earned: c.mock.result === "Ready for checkride", group: "Flying" });
  out.push(
    { id: "streak-3", icon: "🔥", title: "3-day streak", sub: `${Math.min(st, 3)} of 3 days in a row`, earned: st >= 3, group: "Study" },
    { id: "streak-7", icon: "🔥", title: "7-day streak", sub: `${Math.min(st, 7)} of 7 days in a row`, earned: st >= 7, group: "Study" },
    { id: "chair-10", icon: "✈", title: "Chair flown 10 times", sub: `${Math.min(runs, 10)} of 10 runs`, earned: runs >= 10, group: "Study" },
  );
  if (secs.length) out.push(
    { id: "course-sec", icon: "📚", title: "Course section finished", sub: `${secDone} of ${secs.length} sections watched`, earned: secDone > 0, group: "Study" },
    { id: "course-all", icon: "🎬", title: "Whole course watched", sub: `${secDone} of ${secs.length} sections`, earned: secDone === secs.length, group: "Study" },
  );
  return out;
}

/** Milestones earned since the student last saw them (stored per instructor card on this device). */
export function newlyEarned(c: StudentCard, list: Milestone[]): Milestone[] {
  const k = `cfi.v1.badges.${c._owner}.${c._id}`;
  const earned = list.filter((m) => m.earned).map((m) => m.id);
  let seen: string[] | null = null;
  try { seen = JSON.parse(localStorage.getItem(k) ?? "null"); } catch { /* first time */ }
  try { localStorage.setItem(k, JSON.stringify(earned)); } catch { /* ignore */ }
  if (!seen) return []; // first visit: don't celebrate everything at once
  return list.filter((m) => m.earned && !seen!.includes(m.id));
}
