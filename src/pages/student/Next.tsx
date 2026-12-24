// Student side, first tab: get ready for the next lesson.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import BriefingCard from "../../components/BriefingCard";
import { Chevron } from "../../components/ui";
import { togglePrep, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";

import { MODULE_RE, syllabusGround } from "../../lib/ppl";
import { useStudentBase } from "../../lib/preview";
import { useDocPlanes } from "./Airplanes";
import { AskSheet, StudentGate, firstOf, instructorName, flagList, markBriefSeen, useCelebrateWhenDone } from "./shared";
import { markWatched, streak } from "../../lib/activity";
import { courseFor, nextUnwatched, useCourseItems } from "../../lib/course";
import { ratingsForGoal, youtubeId } from "../../lib/library";
import { resolveFlows, runsSince } from "../../lib/chairfly";
import { flowsFor } from "../../data/flows";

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
    // Homework that points at a ground module already on the list isn't a second task.
    if (m && out.some((x) => x.module === String(m[1]))) return;
    out.push({ key: `${base}|hw:${i}`, title: txt, sub: t !== "Do" && t !== "Study" && t !== "Read" ? t : m ? "Ground module · tap to see what it covers" : undefined, kind: t === "Do" ? "Do" : t === "Study" ? "Study" : "Read", module: m ? String(m[1]) : undefined });
  });
  b.extras.items.forEach((v, i) => out.push({ key: `${base}|v:${i}`, title: v.title, sub: /youtu/.test(v.url) ? "Video" : "Link", kind: "Watch", href: v.url }));
  return out;
}

export default function Next() {
  return <StudentGate title="Next lesson">{(c) => <NextBody c={c} />}</StudentGate>;
}

type Todo = Prep & { done: boolean; tag: string; icon: keyof typeof ICONS; go: string; toggle?: () => void; onOpen?: () => void };
const ICONS = {
  play: "M8 5.5v13l10.5-6.5z",
  book: "M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5zM5 20.5A2.5 2.5 0 0 0 7.5 21H19",
  plane: "M21 3L3 10.5l7 3.5 3.5 7zM10 14l4-4",
  check: "M5 12.5l4.5 4.5L19 7.5",
};
const TaskIcon = ({ n }: { n: keyof typeof ICONS }) => (
  <span className={"taskic " + n} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg></span>
);

/** One lesson, one thing to do, what to fix from last time. Everything else waits its turn. */
function NextBody({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const [plan, setPlan] = useState(false);
  const [module, setModule] = useState<Prep | null>(null);
  const [asking, setAsking] = useState(false);
  const b = c.briefing;
  const up = useCourseUpNext(c);
  const fly = useChairTodo(c);
  const { planes, mine } = useDocPlanes(c);
  // The seen marker for the "new" dot on the Today tab.
  useEffect(() => { markBriefSeen(c); }, [c]);

  const planKey = b ? `${b.key ?? b.title}|plan` : "";
  // Reading the plan isn't a chore on the list: opening it from the lesson card counts.
  const openPlan = () => { setPlan(true); if (!act.prep?.[planKey]) update(togglePrep(planKey)); };

  const todos: Todo[] = [];
  for (const p of prepItems(c, me)) {
    if (p.key === planKey) continue;
    const base = { ...p, done: !!act.prep?.[p.key], toggle: () => update(togglePrep(p.key)) };
    if (p.module) todos.push({ ...base, title: p.title.replace(/^(?:(?:start|finish|study|review)\s+)?(?:G\d+\w*|Regs)\s*·\s*/i, ""), sub: undefined, tag: "Ground study", icon: "book", go: "Open", onOpen: () => setModule(p) });
    else if (p.href) todos.push({ ...base, sub: undefined, tag: p.sub === "Video" ? "Video" : "Reading", icon: p.sub === "Video" ? "play" : "book", go: p.sub === "Video" ? "Watch" : "Read" });
    else todos.push({ ...base, sub: undefined, tag: "Homework", icon: p.kind === "Do" ? "check" : "book", go: "Mark done" });
  }
  for (const f of fly) todos.push({ key: "fly:" + f.f.id, title: f.f.name, sub: f.sub, kind: "Do", tag: "Chair fly", icon: "plane", go: "Fly it", to: me + "/chairfly/" + f.f.id, done: f.done });
  const left = todos.filter((x) => !x.done);
  const finished = todos.filter((x) => x.done);
  const [first, ...rest] = left;
  const flags = flagList(c).filter(([, w]) => !act.reviewed?.[w.key]).map(([, w]) => w);
  // Ones your instructor wrote something about say the most, so they lead.
  const fix = [...flags.filter((w) => w.note), ...flags.filter((w) => !w.note)].slice(0, 2);
  useCelebrateWhenDone(finished.length, todos.length, "You're ready for your next lesson", b ? b.title : undefined, "✈️");
  const n = streak(act);
  const yt = up ? youtubeId(up.item.url) : null;

  const open = (p: Todo, cls: string, body: ReactNode) =>
    p.href ? <a className={cls} href={p.href} target="_blank" rel="noreferrer">{body}</a>
      : p.to ? <Link className={cls} to={p.to}>{body}</Link>
      : <button type="button" className={cls} onClick={p.onOpen ?? p.toggle}>{body}</button>;

  return (
    <>
      <div className="lkhero">
      <div className="tdhead">
        <div>
          <h1>Hi {firstOf(c.name)}</h1>
          <small>{c.school?.name ? `${c.school.name} · ` : ""}{c.goal}{c.instructor ? ` with ${c.instructor.split(" ")[0]}` : ""}</small>
        </div>
        {n > 0 && <span className="streak" title="Days in a row you've studied"><span className="lkemo">🔥 </span>{n}<span className="lknew"> day{n === 1 ? "" : "s"} in a row</span></span>}
      </div>

      {b ? (
        <button type="button" className="nexthero tdhero" onClick={openPlan}>
          <span className="nh-k">Next lesson</span>
          <span className="nh-t">{b.title}</span>
          {b.scenario && <span className="nh-s">{b.scenario}</span>}
          <span className="nh-go">See the plan <Chevron /></span>
        </button>
      ) : (
        <div className="card small">{instructorName(c)} hasn't set your next lesson yet.</div>
      )}
      </div>
      <div className="lksheet">

      {b?.todo && b.todo.length > 0 && (
        <section className="tdsec">
          <h2>What we'll do</h2>
          <ul className="card tdplan">{b.todo.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </section>
      )}

      {todos.length > 0 && (
        <section className="tdsec">
          <div className="row">
            <h2>{first ? "Do this next" : "You're ready"}</h2>
            <span className="spacer" />
            <span className="tdsegs" role="img" aria-label={`${finished.length} of ${todos.length} done`}>{todos.map((x, i) => <i key={x.key} className={i < finished.length ? "on" : ""} />)}</span>
          </div>
          {first ? (
            <div className="card tdtask">
              <div className="tdtop">
                <TaskIcon n={first.icon} />
                <div><small>{first.tag}</small><b>{first.title}</b>{first.sub && <span>{first.sub}</span>}</div>
              </div>
              <div className="tdacts">
                {open(first, "btn primary", first.go)}
                {first.toggle && first.go !== "Mark done" && <button type="button" className="btn" onClick={first.toggle}>Done</button>}
              </div>
            </div>
          ) : (
            <div className="card tdready"><TaskIcon n="check" /><span>Everything for your next lesson is done.</span></div>
          )}
          {rest.length > 0 && (
            <div className="tdthen">
              {rest.map((p) => <div key={p.key}>{p.go === "Mark done"
                ? <button type="button" className="tdrow" onClick={p.toggle} aria-label={"Mark done: " + p.title}><TaskIcon n={p.icon} /><span><b>{p.title}</b><small>{p.tag}</small></span><i className="tdcirc" aria-hidden="true" /></button>
                : open(p, "tdrow", <><TaskIcon n={p.icon} /><span><b>{p.title}</b><small>{p.tag}</small></span><Chevron /></>)}</div>)}
            </div>
          )}
          {finished.length > 0 && (
            <details className="tddone">
              <summary>{finished.length} done</summary>
              {finished.map((p) => (
                <div key={p.key} className="row small">
                  <span className="clamp1">{p.title}</span><span className="spacer" />
                  {p.toggle && <button type="button" className="linkbtn" onClick={p.toggle}>Undo</button>}
                </div>
              ))}
            </details>
          )}
        </section>
      )}

      {fix.length > 0 && (
        <section className="tdsec">
          <div className="row"><h2>Fix from last time</h2><span className="spacer" />
            <Link className="linkbtn" to={me + "/review?tab=work"}>{flags.length > fix.length ? `All ${flags.length}` : "Review"}</Link></div>
          <Link className="card tdfix" to={me + "/review?tab=work"}>
            {fix.map((w) => <span key={w.key}><b>{w.title}</b>{w.note ? <span className="tdnote">{w.note}</span> : <small>{w.when}</small>}</span>)}
          </Link>
        </section>
      )}

      {up && (
        <section className="tdsec">
          <div className="row"><h2>Continue the course</h2><span className="spacer" /><Link className="linkbtn" to={me + "/learn"}>Open course</Link></div>
          <a className="card tdcourse" href={up.item.url} target="_blank" rel="noreferrer" onClick={() => update(markWatched(up.item.url))}>
            {yt ? <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" /> : <TaskIcon n="book" />}
            <span><b>{up.topic.name}</b><small>{up.section.name}</small></span>
          </a>
        </section>
      )}

      {planes.length > 0 && (
        <Link className="card tddocs" to={me + "/airplanes"}>
          <TaskIcon n="book" /><span><b>Checklists &amp; POH</b><small>{mine?.name ?? `${planes.length} airplane${planes.length === 1 ? "" : "s"}`}</small></span><Chevron />
        </Link>
      )}
      </div>

      {plan && b && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setPlan(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Lesson plan">
            <div className="row"><h2>Lesson plan</h2><span className="spacer" /><button className="btn sm" onClick={() => setPlan(false)}>Close</button></div>
            <BriefingCard b={b} />
            <button className="btn" onClick={() => { setPlan(false); setAsking(true); }}>Ask a question</button>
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
