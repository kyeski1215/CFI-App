// Mock orals done over several sessions: each session is its own Ride (own date, notes, result and text),
// linked by `series` (the id of the first part) and numbered by `part`.
// A later part hides what was already Satisfactory, puts the W/U ones up top to re-ask, and leaves the rest
// (never covered) in their sections.
import { create, put } from "./store";
import type { Grade, Ride } from "./types";

export const seriesId = (r: Ride) => r.series ?? r.id;
export const partOf = (r: Ride) => r.part ?? 1;

/** Every part of the series this mock belongs to, Part 1 first. */
export function seriesParts(rides: Ride[], r: Ride): Ride[] {
  const id = seriesId(r);
  return rides.filter((x) => x.id === id || x.series === id).sort((a, b) => partOf(a) - partOf(b) || a.date.localeCompare(b.date));
}

export interface PriorGrade { g: Grade; part: number; date: string }
/** The latest grade for each question from the parts before this one. */
export function priorGrades(rides: Ride[], r: Ride): Record<string, PriorGrade> {
  const out: Record<string, PriorGrade> = {};
  for (const p of seriesParts(rides, r)) {
    if (partOf(p) >= partOf(r)) break;
    for (const [q, g] of Object.entries(p.grades ?? {})) out[q] = { g, part: partOf(p), date: p.date };
  }
  return out;
}
/** The newest grade for each question across the series, up to and including this part. */
export function seriesGrades(rides: Ride[], r: Ride): Record<string, Grade> {
  const out: Record<string, Grade> = {};
  for (const p of seriesParts(rides, r)) {
    if (partOf(p) > partOf(r)) break;
    Object.assign(out, p.grades ?? {});
  }
  return out;
}

/** Start the next part: same bank, student and setup, no grades yet. Returns the new mock. */
export function continueSeries(rides: Ride[], r: Ride, today: string): Ride {
  const parts = seriesParts(rides, r);
  const first = parts[0];
  if (!first.series || !first.part) put("rides", { ...first, series: first.id, part: 1 });
  const next = Math.max(...parts.map(partOf)) + 1;
  return create<Ride>("rides", {
    bank: r.bank, studentId: r.studentId, student: r.student, contact: r.contact, kind: r.kind, examiner: r.examiner,
    aircraft: r.aircraft, route: r.route, date: today, grades: {}, qnotes: {}, sections: {},
    series: first.id, part: next,
  } as Omit<Ride, "id" | "createdAt" | "updatedAt">);
}
