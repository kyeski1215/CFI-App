// The read-only "card" a student sees in their own account. Built on the instructor's device from the
// student record and published to Supabase (collection "cards"); RLS lets only the account whose email
// matches studentEmail read it. Private fields (your notes, phone, availability notes) stay out unless
// "share lesson notes" is on for that student.
import { pplEdits, pplOriginal } from "./ppl";
import { buildBriefing, type Briefing } from "./briefing";
import { guideFor, guideKey, guideMark, topicMark, isActive, lastFlight, topicsFor, totalHours } from "./curriculum";
import { mockSummary, skillSummary } from "./skills";
import { daysBetween, todayStr } from "./store";
import type { Rating } from "./skills";
import type { Resource, Ride, Student } from "./types";
import { libraryFor, ratingsForGoal, type LibraryItem } from "./library";
import { hoursProgress } from "./hours";
import { segSkill } from "./segSkills";
import { mergedCourseEdits } from "./courseEdits";
import { myDocPlanes, type DocPlane } from "./planeDocs";
import { myFlowSet, myPlace, myPlanes } from "./chairfly";

export interface StudentCard {
  v: 1;
  studentEmail: string;
  instructor?: string;
  name: string;
  goal: string;
  stage?: string;
  aircraft?: string;
  status: string;
  updated: string;
  stats: { hours: number; night: number; landings: number; flights30: number; lastFlight: string | null };
  plan: { n: string; note?: string; items: { label: string; when?: string; done?: string; mark?: "G" | "Y" | "R" }[] }[] | null;
  topics: { t: string; done: boolean; mark?: "G" | "Y" | "R" }[];
  skills: { strengths: string[]; improving: string[]; needsWork: string[] };
  mock: { date: string; bank: string; weak: string[]; solid: string[]; result?: string } | null;
  briefing: Briefing | null;
  hours?: { title: string; rows: { label: string; ref: string; have: number; need: number; unit: string; met: boolean }[] } | null;
  resources?: LibraryItem[]; // instructor's recommended videos/links for this student's rating + General
  log: { date: string; kind: string; tail?: string; hrs?: string; lesson?: string; text?: string; notes?: string; ratings?: Record<string, Rating>; flags?: { label: string; skill: string; note?: string; r: "W" | "U" }[] }[];
  /** Your replies to the student's in-app questions, by question id. */
  replies?: Record<string, { text: string; at: string; inPerson?: boolean }>;
  /** Your edits to ground-module names, sources and oral-check questions, for the student's flashcards. */
  oralEdits?: Record<string, { name?: string; sources?: string[]; oralCheck?: string[]; oralAnswers?: string[] }>;
  /** Sections and topics you (and your school pack) added to the video course. */
  courseEdits?: import("../data/videoOutline").CourseEdits;
  /** Chair fly: flows you assigned, your edits to the flows, airplanes and your home airport. */
  chair?: { assigned: import("./chairfly").ChairAssign[]; flows?: import("./chairfly").FlowSet; planes: import("./chairfly").Plane[]; place?: import("./chairfly").FlowPlace };
  /** Your airplanes' documents, checklists and V-speeds. */
  planeDocs?: DocPlane[];
  /** Your school's name and logo, from Settings. */
  school?: { name?: string; logo?: string };
  /** Set on the student's device from the shared row: who shared it, and the card id. Not published. */
  _owner?: string;
  _id?: string;
}

/** Several ratings' course additions in one set (section and topic keys are prefixed by rating, so they don't collide). */
function mergeEdits(list: (import("../data/videoOutline").CourseEdits | undefined)[]) {
  const sections = list.flatMap((e) => e?.sections ?? []);
  const topics: Record<string, { key: string; name: string }[]> = {};
  for (const e of list) for (const [k, v] of Object.entries(e?.topics ?? {})) topics[k] = [...(topics[k] ?? []), ...v];
  const hidden = list.flatMap((e) => e?.hidden ?? []);
  return sections.length || Object.keys(topics).length || hidden.length ? { sections, topics, hidden } : undefined;
}

/** A stable id for a lesson-log entry, the same on the instructor's and the student's device. */
export const logKey = (e: { date: string; kind: string; lesson?: string }) => `${e.date}|${e.kind}|${(e.lesson ?? "").slice(0, 40)}`;

function groundEdits() {
  const out: NonNullable<StudentCard["oralEdits"]> = {};
  for (const [id, e] of Object.entries(pplEdits())) {
    if (pplOriginal(id)?.kind !== "ground" || !(e.name || e.sources || e.oralCheck || e.oralAnswers)) continue;
    out[id] = { name: e.name, sources: e.sources, oralCheck: e.oralCheck, oralAnswers: e.oralAnswers };
  }
  return Object.keys(out).length ? out : undefined;
}

export function buildCard(s: Student, rides: Ride[], instructor?: string, library: Resource[] = [], preview = false): StudentCard | null {
  const email = (s.email ?? "").trim().toLowerCase();
  if (!preview && (!s.shareWithStudent || (!email && !s.inviteCode) || !isActive(s) && s.status !== "Done")) return null;
  const today = todayStr();
  const flights = (s.log ?? []).filter((e) => e.kind !== "ground" && e.date);
  const num = (v?: string) => parseFloat(v ?? "") || 0;
  const sk = skillSummary(s);
  const mk = mockSummary(rides, s.id);
  const plan = guideFor(s);
  const covered = new Set(s.covered ?? []);
  return {
    v: 1,
    studentEmail: email,
    instructor,
    name: s.name,
    goal: s.goal,
    stage: s.stage,
    aircraft: s.aircraft,
    status: s.status,
    updated: new Date().toISOString(),
    stats: {
      hours: +totalHours(s).toFixed(1),
      night: +flights.reduce((a, e) => a + num(e.night), 0).toFixed(1),
      landings: flights.reduce((a, e) => a + num(e.ldgDay) + num(e.ldgNight), 0),
      flights30: flights.filter((e) => daysBetween(e.date, today) <= 30).length,
      lastFlight: lastFlight(s),
    },
    plan: plan
      ? plan.map((sec) => ({ n: sec.n, note: sec.note, items: sec.items.map(([k, label, when]) => ({ label, when, done: s.guide?.[guideKey(sec.id, k)], mark: guideMark(s, guideKey(sec.id, k))?.m })) }))
      : null,
    topics: topicsFor(s).map((t) => ({ t, done: covered.has(t), mark: topicMark(s, t)?.m })),
    skills: { strengths: sk.strengths.map((x) => x.skill), improving: sk.improving.map((x) => x.skill), needsWork: sk.needsWork.map((x) => x.skill) },
    mock: mk ? { date: mk.ride.date, bank: mk.bankShort, weak: mk.weak.map((w) => w.topic), solid: mk.solid.map((x) => x.topic), result: mk.ride.result } : null,
    briefing: buildBriefing(s),
    resources: libraryFor(s, library),
    hours: (() => {
      const hp = hoursProgress(s);
      return hp ? { title: hp.title, rows: hp.rows.map((r) => ({ label: r.req.label, ref: r.req.ref, have: r.have, need: r.req.need, unit: r.req.unit, met: r.met })) } : null;
    })(),
    log: [...(s.log ?? [])]
      .filter((e) => e.date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 40)
      .map((e) => ({
        date: e.date, kind: e.kind, tail: e.tail, hrs: e.hrs, lesson: e.lesson, text: e.text, ratings: e.ratings, notes: s.shareNotes ? e.notes : undefined,
        // The parts of the flight rated Work on / Unsatisfactory, with your note on each, once the student has
        // the debrief text (which already has these notes) or you share raw notes.
        flags: s.shareNotes || e.text ? e.segs?.filter((g) => g.r === "W" || g.r === "U").map((g) => ({ label: g.label, skill: segSkill(g) ?? g.label, note: g.text.trim() || undefined, r: g.r as "W" | "U" })) : undefined,
      })),
    replies: s.qReplies && Object.keys(s.qReplies).length ? s.qReplies : undefined,
    oralEdits: groundEdits(),
    courseEdits: mergeEdits(ratingsForGoal(s.goal).map(mergedCourseEdits)),
    chair: { assigned: (s.chairAssign ?? []).slice(-20), flows: myFlowSet(), planes: myPlanes(), place: myPlace() },
    planeDocs: myDocPlanes(),
  };
}

export const planProgress = (c: StudentCard) => {
  const items = (c.plan ?? []).flatMap((p) => p.items);
  return { done: items.filter((i) => i.done).length, total: items.length };
};

