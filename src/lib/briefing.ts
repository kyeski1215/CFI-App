// The next-lesson briefing: built as plain data so the instructor's Overview and the student's
// shared card render the same thing.
import { lessonContent, type LessonContent } from "../components/LessonExtras";
import { PRESOLO, guideFor, guideKey, guideMark, guideProgress } from "./curriculum";
import { pplDetail } from "./ppl";
import { skillSummary } from "./skills";
import type { Student } from "./types";

export interface Briefing {
  key?: string; // plan key of the lesson, e.g. "p1.s1-emergencies"
  code?: string; // "G4"
  title: string;
  stage?: string;
  time?: string;
  scenario?: string;
  objectives: { text: string; done: boolean }[];
  doneWhen?: string;
  takeover?: string;
  focus: string[]; // the student's current needs-work skills
  todo?: string[]; // what the instructor assigned for this flight in the last wrap-up
  instructorNote?: string; // the "Next lesson" field
  extras: LessonContent;
  hood?: string;
  groundFirst?: { code: string; name: string; done: boolean }[]; // ground modules this flight needs
  warmup?: string[]; // earlier lessons still Introduced/Practiced, to carry along as a warm-up
}

/** The next lesson: the one you assigned in a wrap-up, else the first unfinished one in the syllabus. */
export function nextUp(s: Student) {
  const want = s.nextFlight?.key;
  if (want) for (const sec of guideFor(s) ?? []) for (const item of sec.items) if (guideKey(sec.id, item[0]) === want) return { sec, item };
  return guideProgress(s).nextItem;
}

export function buildBriefing(s: Student): Briefing | null {
  const todo = (s.nextFlight?.todo ?? "").split("\n").map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  const b = build(s, todo.length > 0);
  return b && todo.length ? { ...b, todo } : b;
}

function build(s: Student, hasTodo: boolean): Briefing | null {
  const nextItem = nextUp(s);
  const focus = skillSummary(s).needsWork.map((x) => x.skill).slice(0, 5);
  const note = s.nextLesson?.trim() || undefined;
  if (nextItem) {
    const { sec, item } = nextItem;
    const key = guideKey(sec.id, item[0]);
    const d = pplDetail(item[0]);
    if (d) {
      const plan = guideFor(s) ?? [];
      const keyOf = (id: string) => { const sc = plan.find((x) => x.items.some((i) => i[0] === id)); return sc ? guideKey(sc.id, id) : id; };
      const warmup: string[] = [];
      for (const sc of plan) for (const it of sc.items) {
        if (it[0] === item[0]) break;
        const pd = pplDetail(it[0]);
        const m = pd?.kind === "flight" ? guideMark(s, guideKey(sc.id, it[0]))?.m : undefined;
        if (m === "Y" || m === "R") warmup.push(`${pd!.name} (${m === "Y" ? "Practiced" : "Introduced"})`);
      }
      return {
        key,
        title: d.name,
        stage: sec.n,
        scenario: d.objective,
        objectives: (d.briefing ?? d.steps ?? d.profile ?? d.inFlight ?? []).map((text) => ({ text, done: false })),
        doneWhen: d.doneWhen,
        hood: d.hood ?? undefined,
        groundFirst: (d.groundPrereqs ?? []).map((g) => { const x = pplDetail(g); return { code: x?.code ?? g, name: x?.name ?? g, done: !!s.guide?.[keyOf(g)] }; }),
        warmup: warmup.slice(-2),
        focus,
        instructorNote: note,
        extras: lessonContent(key),
      };
    }
    const L = sec.id === "s1" ? PRESOLO[item[0]] : undefined;
    const [code, ...rest] = item[1].split(" — ");
    return {
      code,
      title: rest.join(" — ") || item[1],
      stage: sec.n,
      time: L?.time,
      scenario: L?.scen,
      objectives: (L?.sub ?? []).map((sub, i) => ({ text: sub[0], done: !!s.guide?.[key + "." + (i + 1)] })),
      doneWhen: item[2],
      takeover: L?.take,
      focus,
      instructorNote: note,
      extras: lessonContent(key),
    };
  }
  if (!note && !focus.length && !hasTodo) return null;
  return { title: note ?? (hasTodo ? "Next flight" : "Next lesson"), objectives: [], focus, extras: { hw: [], items: [] } };
}

export function briefingText(b: Briefing, studentFirst: string) {
  const lines = [`Hey ${studentFirst}, here's the plan for our next lesson:`, "", `${b.code ? b.code + " — " : ""}${b.title}${b.time ? ` (${b.time})` : ""}`];
  if (b.scenario) lines.push(b.scenario);
  if (b.todo?.length) lines.push("", "WHAT WE'LL DO", ...b.todo.map((x) => "- " + x));
  if (b.objectives.length) lines.push("", "BRIEF", ...b.objectives.map((o) => "- " + o.text));
  if (b.doneWhen) lines.push("", "DONE WHEN: " + b.doneWhen);
  if (b.hood) lines.push("", "HOOD: " + b.hood);
  if (b.groundFirst?.some((g) => !g.done)) lines.push("", "GROUND FIRST", ...b.groundFirst.filter((g) => !g.done).map((g) => `- ${g.code} ${g.name}`));
  if (b.warmup?.length) lines.push("", "WARM-UP", ...b.warmup.map((w) => "- " + w));
  if (b.focus.length) lines.push("", "KEEP WORKING ON", ...b.focus.map((f) => "- " + f));
  if (b.instructorNote && b.instructorNote !== b.title) lines.push("", "NOTE: " + b.instructorNote);
  if (b.extras.hw.length) lines.push("", "BEFORE THE LESSON", ...b.extras.hw.map(([t, x]) => `- ${t === "Do" ? "" : t + " "}${x}`));
  if (b.extras.items.length) lines.push("", "WATCH", ...b.extras.items.map((v) => `- ${v.title}: ${v.url}`));
  return lines.join("\n");
}
