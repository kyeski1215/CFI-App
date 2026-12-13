// Student side, first tab: get ready for the next lesson.
import { useState } from "react";
import { Link } from "react-router-dom";
import BriefingCard from "../../components/BriefingCard";
import { Avatar } from "../../components/ui";
import { togglePrep, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";

import { MODULE_RE, syllabusGround } from "../../lib/ppl";
import { useStudentBase } from "../../lib/preview";
import { AskSheet, StudentGate, firstOf, instructorName } from "./shared";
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

function NextBody({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const [plan, setPlan] = useState(false);
  const [module, setModule] = useState<Prep | null>(null);
  const [asking, setAsking] = useState(false);
  const items = prepItems(c, me);
  const done = items.filter((p) => act.prep?.[p.key]).length;
  const b = c.briefing;
  const lastWork = c.log.find((e) => e.ratings && Object.values(e.ratings).includes("work"));
  const workOn = [...(b?.warmup ?? []), ...(lastWork ? Object.entries(lastWork.ratings!).filter(([, r]) => r === "work").map(([k]) => k) : [])].slice(0, 5);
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
      </div>

      {b ? (
        <section className="nexthero">
          <div className="nh-k">Your next lesson{b.stage ? ` · ${b.stage}` : ""}</div>
          <div className="nh-t">{b.title}</div>
          {b.scenario && <div className="nh-s">{b.scenario}</div>}
          {items.length > 0 && (
            <div className="nh-p">
              <span className="nh-bar"><i style={{ width: (done / items.length) * 100 + "%" }} /></span>
              <b>{done} of {items.length} ready</b>
            </div>
          )}
        </section>
      ) : (
        <div className="card small">{instructorName(c)} hasn't set your next lesson yet.</div>
      )}

      <CourseCard c={c} />

      {items.length > 0 && (
        <section className="card prepcard">
          <h3>Get ready</h3>
          {items.map((p) => {
            const on = !!act.prep?.[p.key];
            const open = () => (p.key.endsWith("|plan") ? setPlan(true) : p.module ? setModule(p) : undefined);
            return (
              <div key={p.key} className={"preprow" + (on ? " on" : "")}>
                <button className="tick" role="checkbox" aria-checked={on} aria-label={(on ? "Done: " : "Mark done: ") + p.title} onClick={() => update(togglePrep(p.key))}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                </button>
                {p.href ? (
                  <a className="pt" href={p.href} target="_blank" rel="noreferrer"><span>{p.title}</span>{p.sub && <small>{p.sub}</small>}</a>
                ) : p.to ? (
                  <Link className="pt" to={p.to}><span>{p.title}</span>{p.sub && <small>{p.sub}</small>}</Link>
                ) : (
                  <button className="pt linkish" onClick={open}><span>{p.title}</span>{p.sub && <small>{p.sub}</small>}</button>
                )}
                <span className={"kindtag k-" + p.kind}>{p.kind}</span>
              </div>
            );
          })}
        </section>
      )}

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

      <ChairFlyCard c={c} />

      {workOn.length > 0 && (
        <section className="card">
          <div className="row"><h3>From last time</h3><span className="spacer" /><Link to={me + "/review"} className="small">Debriefs</Link></div>
          <div className="softchips">{workOn.map((w) => <span key={w}>{w}</span>)}</div>
        </section>
      )}

      {asking && b && <AskSheet card={c} ctx={`Next lesson: ${b.title}`} onClose={() => setAsking(false)} />}
    </>
  );
}

/** Flows to chair fly for the next lesson. */
function ChairFlyCard({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act } = useActivity(c);
  const flows = resolveFlows(c.chair?.flows);
  const byId = new Map(flows.map((f) => [f.id, f]));
  const todo = (c.chair?.assigned ?? []).filter((a) => byId.has(a.flow) && !runsSince(act.flownLog, a.flow, a.date));
  const b = c.briefing;
  const next = b ? flowsFor([b.title, ...(b.objectives ?? []).map((o) => o.text)].join(" "), 2).map((f) => byId.get(f.id)).filter(Boolean) as typeof flows : [];
  const instr = c.instructor?.split(" ")[0] || "your instructor";
  const rows = [...todo.map((a) => ({ f: byId.get(a.flow)!, sub: a.note ? (c.instructor ? `${instr}: “${a.note}”` : `“${a.note}”`) : `Assigned by ${instr}` })), ...next.filter((f) => !todo.some((a) => a.flow === f.id)).map((f) => ({ f, sub: `${f.steps.length} steps · for your next lesson` }))].slice(0, 3);
  return (
    <section className="card">
      <div className="row"><h3>Chair fly</h3><span className="spacer" />{todo.length > 0 && <span className="pill p-warn">{todo.length} assigned</span>}<Link className="small" to={me + "/chairfly"}>All flows</Link></div>
      {rows.length ? rows.map(({ f, sub }) => (
        <Link key={f.id} className="todayrow" to={me + "/chairfly/" + f.id}>
          <span className="tr-ic" aria-hidden="true">✈</span>
          <span><b>{f.name}</b><small className="clamp1">{sub}</small></span>
        </Link>
      )) : <div className="small muted">Step-by-step flows to run through at home before you fly.</div>}
    </section>
  );
}

/** Where they are in their video course, one tap from the Course tab. */
function CourseCard({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const items = useCourseItems(c);
  // Their own course, or the first one it builds on that has videos (a commercial student's may all be in Private).
  const course = useMemo(() => {
    for (const r of ratingsForGoal(c.goal)) {
      const k = courseFor(c, items, r);
      if (k?.sections.some((s) => s.review.length || s.topics.some((t) => t.items.length))) return k;
    }
    return null;
  }, [c, items]);
  const all = (course?.sections ?? []).flatMap((s) => [...s.topics.flatMap((t) => t.items), ...s.review]);
  if (!course || !all.length) return null;
  const seen = all.filter((i) => act.watched?.[i.url]).length;
  const up = nextUnwatched(course, act.watched);
  const n = streak(act);
  return (
    <section className="card coursecard">
      <div className="row">
        <h3>{course.rating} course</h3>
        <span className="spacer" />
        {n > 0 && <span className="streak" title="Days in a row">🔥 {n}</span>}
        <span className="small muted">{seen} of {all.length} watched</span>
      </div>
      <div className="cc-bar"><i style={{ width: (seen / all.length) * 100 + "%" }} /></div>
      {up ? (
        <a className="todayrow" href={up.item.url} target="_blank" rel="noreferrer" onClick={() => update(markWatched(up.item.url))}>
          <span className="tr-ic" aria-hidden="true">{isYoutube(up.item.url) ? "▶" : "📄"}</span>
          <span><b>Up next: {up.topic.name}</b><small>{up.section.name} · {isYoutube(up.item.url) ? "watch" : "read"}</small></span>
        </a>
      ) : <div className="small">All watched ✓ Go back to anything you want to review in the Course tab.</div>}
      <Link className="small" to={me + "/learn"}>Open the course</Link>
    </section>
  );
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
