// Student side, first tab: get ready for the next lesson.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BriefingCard from "../../components/BriefingCard";
import { Avatar } from "../../components/ui";
import { togglePrep, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";

import { MODULE_RE, syllabusGround } from "../../lib/ppl";
import { useStudentBase } from "../../lib/preview";
import { AskSheet, StudentGate, firstOf, instructorName, markBriefSeen, openFlags, useCelebrateWhenDone } from "./shared";
import { markWatched, streak } from "../../lib/activity";
import { courseFor, isYoutube, nextUnwatched, useCourseItems } from "../../lib/course";
import { ratingsForGoal } from "../../lib/library";
import { resolveFlows, runsSince } from "../../lib/chairfly";
import { flowsFor } from "../../data/flows";
import { useMemo } from "react";

type Prep = { key: string; title: string; sub?: string; kind: "Read" | "Study" | "Watch" | "Do" | "Quiz"; href?: string; to?: string; module?: string };

/** The "Get ready" checklist for the next lesson, built from the briefing your instructor shares. */
export function prepItems(c: StudentCard, _me = "/me"): Prep[] {
  const b = c.briefing;
  if (!b) return [];
  const base = b.key ?? b.title;
  const out: Prep[] = [{ key: `${base}|plan`, title: `Read the plan for ${b.title}`, sub: "Lesson plan · tap to see the goal, what you'll fly and how you'll be graded", kind: "Read" }];
  (b.groundFirst ?? []).filter((g) => !g.done).forEach((g) => out.push({ key: `${base}|g:${g.code}`, title: `${g.code} · ${g.name}`, sub: "Ground module to finish first · tap to see it", kind: "Study", module: g.code === "Regs" ? "SOLO-REGS" : g.code }));
  b.extras.hw.forEach(([t, txt], i) => {
    const m = t === "Study" ? txt.match(MODULE_RE) ?? (/solo regs/i.test(txt) ? [, "SOLO-REGS"] : null) : null;
    out.push({ key: `${base}|hw:${i}`, title: txt, sub: t !== "Do" && t !== "Study" && t !== "Read" ? t : m ? "Ground module · tap to see what it covers" : undefined, kind: t === "Do" ? "Do" : t === "Study" ? "Study" : "Read", module: m ? String(m[1]) : undefined });
  });
  b.extras.items.forEach((v, i) => out.push({ key: `${base}|v:${i}`, title: v.title, sub: /youtu/.test(v.url) ? "Video" : "Link", kind: "Watch", href: v.url }));
  return out;
}

export default function Next() {
  return <StudentGate title="Next lesson">{(c) => <NextBody c={c} />}</StudentGate>;
}

type Todo = Prep & { done: boolean; toggle?: () => void; onOpen?: () => void; icon: string };

function NextBody({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const [plan, setPlan] = useState(false);
  const [module, setModule] = useState<Prep | null>(null);
  const [asking, setAsking] = useState(false);
  const b = c.briefing;
  const up = useCourseUpNext(c);
  const fly = useChairTodo(c);
  // The seen marker for the "new" dot on the Today tab.
  useEffect(() => { markBriefSeen(c); }, [c]);

  // One list: the lesson plan and ground work, your homework, the next course video, chair-fly flows.
  const todos: Todo[] = [];
  for (const p of prepItems(c, me)) {
    const icon = p.kind === "Watch" ? "▶" : p.module ? "📘" : p.kind === "Do" ? "✓" : "📄";
    todos.push({ ...p, icon, done: !!act.prep?.[p.key], toggle: () => update(togglePrep(p.key)),
      onOpen: p.key.endsWith("|plan") ? () => setPlan(true) : p.module ? () => setModule(p) : undefined });
  }
  if (up) todos.push({ key: "course:" + up.item.url, title: `Watch: ${up.topic.name}`, sub: `${up.course} course · ${up.section.name}`, kind: "Watch", icon: isYoutube(up.item.url) ? "▶" : "📄",
    href: up.item.url, done: false, toggle: () => update(markWatched(up.item.url)), onOpen: () => update(markWatched(up.item.url)) });
  for (const f of fly) todos.push({ key: "fly:" + f.f.id, title: `Chair fly: ${f.f.name}`, sub: f.sub, kind: "Do", icon: "✈", to: me + "/chairfly/" + f.f.id, done: f.done });
  const done = todos.filter((x) => x.done).length;
  const ordered = [...todos.filter((x) => !x.done), ...todos.filter((x) => x.done)];
  const flagsOpen = openFlags(c, act);
  useCelebrateWhenDone(done, todos.length, "You're ready for your next lesson", b ? b.title : undefined, "✈️");
  const n = streak(act);

  return (
    <>
      {c.school && (
        <div className="schoolbar">
          {c.school.logo && <img src={c.school.logo} alt="" />}
          <span>{c.school.name ?? ""}{c.school.name ? " · " : ""}with {instructorName(c)}</span>
        </div>
      )}
      <div className="hello">
        <Avatar name={c.name} goal={c.goal} size={46} />
        <div className="greet"><small>{[c.goal, c.stage].filter(Boolean).join(" · ")}</small><h1>Hi {firstOf(c.name)}</h1></div>
        {n > 0 && <span className="streak" title="Days in a row you've studied">🔥 {n}</span>}
      </div>

      {b ? (
        <section className="nexthero">
          <div className="nh-k">Your next lesson{b.stage ? ` · ${b.stage}` : ""}</div>
          <div className="nh-t">{b.title}</div>
          {b.scenario && <div className="nh-s clamp1">{b.scenario}</div>}
        </section>
      ) : (
        <div className="card small">{instructorName(c)} hasn't set your next lesson yet.</div>
      )}

      {todos.length > 0 && (
        <section className="card prepcard">
          <div className="row">
            <h3>{done === todos.length ? "You're ready ✓" : "Before your next lesson"}</h3>
            <span className="spacer" />
            <span className="small muted">{done} of {todos.length} done</span>
          </div>
          <span className="nh-bar prepbar"><i style={{ width: (done / todos.length) * 100 + "%" }} /></span>
          {ordered.map((p, i) => {
            const label = <><span>{p.title}</span>{p.sub && <small>{p.sub}</small>}</>;
            return (
              <div key={p.key} className={"preprow" + (p.done ? " on" : "")}>
                {p.toggle ? (
                  <button className="tick" role="checkbox" aria-checked={p.done} aria-label={(p.done ? "Done: " : "Mark done: ") + p.title} onClick={p.toggle}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                  </button>
                ) : <span className={"tick num" + (p.done ? " on" : "")} aria-hidden="true">{p.done ? "✓" : i + 1}</span>}
                {p.href ? <a className="pt" href={p.href} target="_blank" rel="noreferrer" onClick={p.onOpen}>{label}</a>
                  : p.to ? <Link className="pt" to={p.to}>{label}</Link>
                  : <button className="pt linkish" onClick={p.onOpen}>{label}</button>}
                <span className="prep-ic" aria-hidden="true">{p.icon}</span>
              </div>
            );
          })}
        </section>
      )}

      {flagsOpen > 0 && (
        <Link className="card flagline" to={me + "/review?tab=work"}>
          <span className="dot y" aria-hidden="true" />
          <span><b>{flagsOpen} flagged item{flagsOpen === 1 ? "" : "s"} to review</b><small>From your last lessons</small></span>
          <span aria-hidden="true">›</span>
        </Link>
      )}

      <div className="row small muted todaylinks">
        <Link to={me + "/learn"}>Course</Link> · <Link to={me + "/chairfly"}>All chair-fly flows</Link>
      </div>

      {plan && b && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setPlan(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Lesson plan">
            <div className="row"><h2>Lesson plan</h2><span className="spacer" /><button className="btn sm" onClick={() => setPlan(false)}>Close</button></div>
            <BriefingCard b={b} />
            <div className="row">
              <button className="btn" onClick={() => { setPlan(false); setAsking(true); }}>Ask a question</button>
              <span className="spacer" />
              {!act.prep?.[`${b.key ?? b.title}|plan`] && <button className="btn primary" onClick={() => { update(togglePrep(`${b.key ?? b.title}|plan`)); setPlan(false); }}>Mark as read</button>}
            </div>
          </div>
        </div>
      )}

      {module && <ModuleSheet c={c} p={module} done={!!act.prep?.[module.key]} onDone={() => { update(togglePrep(module.key)); setModule(null); }}
        onAsk={() => { setModule(null); setAsking(true); }} onClose={() => setModule(null)} />}

      {asking && b && <AskSheet card={c} ctx={`Next lesson: ${b.title}`} onClose={() => setAsking(false)} />}
    </>
  );
}

/** Chair-fly flows for Today: everything you assigned and they haven't run, else one that fits the next lesson. */
function useChairTodo(c: StudentCard) {
  const { act } = useActivity(c);
  const flows = resolveFlows(c.chair?.flows);
  const byId = new Map(flows.map((f) => [f.id, f]));
  const instr = c.instructor?.split(" ")[0] || "your instructor";
  const assigned = (c.chair?.assigned ?? []).filter((a) => byId.has(a.flow));
  const out = assigned.map((a) => ({ f: byId.get(a.flow)!, done: runsSince(act.flownLog, a.flow, a.date) > 0,
    sub: a.note ? (c.instructor ? `${instr}: “${a.note}”` : `“${a.note}”`) : `Assigned by ${instr}` }))
    .filter((x, i, l) => l.findIndex((y) => y.f.id === x.f.id) === i);
  // Hide assignments done more than a week ago so the list doesn't grow forever.
  const recent = out.filter((x) => !x.done || assigned.some((a) => a.flow === x.f.id && Date.now() - new Date(a.date).getTime() < 7 * 864e5));
  if (!recent.some((x) => !x.done) && c.briefing) {
    const b = c.briefing;
    const f = flowsFor([b.title, ...(b.objectives ?? []).map((o) => o.text)].join(" "), 1).map((x) => byId.get(x.id)).find(Boolean);
    if (f && !recent.some((x) => x.f.id === f.id)) {
      const since = c.log[0]?.date ?? "0000";
      recent.push({ f, done: runsSince(act.flownLog, f.id, since) > 0, sub: `${f.steps.length} steps · fits your next lesson` });
    }
  }
  return recent;
}

/** The next unwatched video or article in their course (or the first course it builds on that has any). */
function useCourseUpNext(c: StudentCard) {
  const { act } = useActivity(c);
  const items = useCourseItems(c);
  return useMemo(() => {
    for (const r of ratingsForGoal(c.goal)) {
      const k = courseFor(c, items, r);
      const up = nextUnwatched(k, act.watched);
      if (up) return { ...up, course: r };
    }
    return null;
  }, [c, items, act.watched]);
}

/** A ground module from the next lesson's prep: what it covers, what you'll be asked, and where to read. */
function ModuleSheet({ c, p, done, onDone, onAsk, onClose }: { c: StudentCard; p: Prep; done: boolean; onDone: () => void; onAsk: () => void; onClose: () => void }) {
  const g = syllabusGround(c.goal).find((x) => x.id === p.module);
  const ed = c.oralEdits?.[p.module ?? ""] ?? {};
  const name: string = ed.name ?? g?.name ?? p.title;
  const covers: string[] = g?.covers ?? [];
  const oral: string[] = (ed.oralCheck ?? g?.oralCheck ?? []).filter((q: string) => !/is the oral check for this module/i.test(q));
  const sources: string[] = ed.sources ?? g?.sources ?? [];
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={name}>
        <div className="row"><h2>{p.module === "SOLO-REGS" ? "Regs" : p.module} · {name}</h2><span className="spacer" /><button className="btn sm" onClick={onClose}>Close</button></div>
        {g?.due && <p className="small muted" style={{ margin: 0 }}>When: {g.due}</p>}
        {covers.length > 0 && <section><h3>What it covers</h3><ul className="modlist">{covers.map((x) => <li key={x}>{x}</li>)}</ul></section>}
        {oral.length > 0 && <section><h3>Be ready to answer</h3><ol className="modlist">{oral.map((x) => <li key={x}>{x}</li>)}</ol></section>}
        {sources.length > 0 && <section><h3>Where to study</h3><ul className="modlist">{sources.map((x) => <li key={x}>{x}</li>)}</ul></section>}
        {!g && <p className="small muted">{instructorName(c)} will go over this one with you.</p>}
        <div className="row">
          <button className="btn" onClick={onAsk}>Ask a question</button>
          <span className="spacer" />
          {!done && <button className="btn primary" onClick={onDone}>I've studied this</button>}
        </div>
      </div>
    </div>
  );
}
