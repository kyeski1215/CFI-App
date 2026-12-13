// Student side, Me tab: checkride readiness, hours, syllabus progress, strengths and needs-work.
import { useEffect, useMemo, useState } from "react";
import { celebrate } from "../../components/Celebrate";
import { milestones, newlyEarned } from "../../lib/milestones";
import { Link } from "react-router-dom";
import { useActivity } from "../../lib/activity";
import { usePreview } from "../../lib/preview";
import type { StudentCard } from "../../lib/card";
import { fmtDate } from "../../lib/store";
import { courseFor, useCourseItems } from "../../lib/course";
import { ratingsForGoal } from "../../lib/library";
import { loadMyCards } from "../../lib/sync";
import { CardView } from "../MyTraining";
import { StudentGate } from "./shared";

export default function Progress() {
  return (
    <StudentGate title="Me">
      {(c) => (
        <>
          <div className="row"><h1>Me</h1><span className="spacer" /><SettingsLink /></div>
          <Readiness c={c} />
          <Journey c={c} />
          <Milestones c={c} />
          <details className="fold card-fold"><summary><span className="ft">Hours, syllabus and skills in detail</span></summary><CardView c={c} progressOnly /></details>
          <div className="small muted">Updated {fmtDate(c.updated.slice(0, 10))} · <button className="linkbtn" onClick={() => loadMyCards()}>Refresh</button></div>
        </>
      )}
    </StudentGate>
  );
}

function SettingsLink() {
  return usePreview() ? null : <Link className="btn sm" to="/settings">Settings</Link>;
}

const MOCK_SCORE: Record<string, number> = { "Ready for checkride": 100, "Needs another mock": 60, "Not ready": 30 };

/** One number for "how close am I to the checkride": the average of four parts. */
function Readiness({ c }: { c: StudentCard }) {
  const { act } = useActivity(c);
  const courseItems = useCourseItems(c);
  const parts = useMemo(() => {
    const items = (c.plan ?? []).flatMap((s) => s.items);
    const syl = items.length ? items.filter((i) => i.done).length / items.length : 0;
    const rows = c.hours?.rows ?? [];
    const hrs = rows.length ? rows.reduce((a, r) => a + (r.met ? 1 : r.need ? Math.min(1, r.have / r.need) : 0), 0) / rows.length : 0;
    const mock = c.mock?.result ? (MOCK_SCORE[c.mock.result] ?? 0) / 100 : 0;
    // Every video/article in their course and the courses it builds on.
    const urls = new Set<string>();
    for (const r of ratingsForGoal(c.goal)) for (const s of courseFor(c, courseItems, r)?.sections ?? []) for (const i of [...s.review, ...s.topics.flatMap((t) => t.items)]) urls.add(i.url);
    const seen = [...urls].filter((u) => act.watched?.[u]).length;
    const known = urls.size ? seen / urls.size : 0;
    return [
      { label: "Syllabus", v: syl, sub: items.length ? `${items.filter((i) => i.done).length} of ${items.length} done` : "No plan yet" },
      { label: "Hours", v: hrs, sub: rows.length ? `${rows.filter((r) => r.met).length} of ${rows.length} requirements met` : "—" },
      { label: "Mock checkride", v: mock, sub: c.mock?.result ?? "Not done yet" },
      ...(urls.size ? [{ label: "Course", v: known, sub: `${seen} of ${urls.size} videos & articles watched` }] : []),
    ];
  }, [c, courseItems, act]);
  const pct = Math.round((parts.reduce((a, p) => a + p.v, 0) / parts.length) * 100);
  const shown = useCountUp(pct);
  const r = 34, circ = 2 * Math.PI * r;
  return (
    <section className="card readiness">
      <div className="rd-top">
        <span className="ring big" aria-hidden="true">
          <svg viewBox="0 0 84 84">
            <defs><linearGradient id="rdgrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#14a3a1" /><stop offset="100%" stopColor="#5aa469" /></linearGradient></defs>
            <circle cx="42" cy="42" r={r} className="ring-bg" />
            <circle cx="42" cy="42" r={r} className="ring-fg grad" stroke="url(#rdgrad)" strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} />
          </svg>
          <i>{shown}%</i>
        </span>
        <span><b>Checkride readiness</b><small>{pct >= 90 ? "Almost there. Talk to your instructor about booking." : pct >= 60 ? "Getting close. Keep the momentum." : "Building the foundation. One lesson at a time."}</small></span>
      </div>
      {parts.map((p) => (
        <div key={p.label} className="rd-part">
          <div className="row small"><b>{p.label}</b><span className="spacer" /><span className="muted">{p.sub}</span></div>
          <div className="gbar"><i style={{ width: `${Math.round(p.v * 100)}%` }} className={p.v >= 1 ? "full" : ""} /></div>
        </div>
      ))}
    </section>
  );
}

/** Counts a number up from 0 when it first shows (or straight to it with reduced motion). */
function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** The stages of their syllabus as a path, with a plane where they are now. */
function Journey({ c }: { c: StudentCard }) {
  const stages = (c.plan ?? []).filter((s) => s.items.length);
  if (!stages.length) return null;
  // Where they are: the latest stage they've started and not finished (else the first unfinished one).
  const started = stages.map((s, i) => (s.items.some((x) => x.done) && s.items.some((x) => !x.done) ? i : -1)).filter((i) => i >= 0);
  const cur = started.length ? started[started.length - 1] : stages.findIndex((s) => s.items.some((i) => !i.done));
  return (
    <section className="card journey">
      <h3>Your journey</h3>
      <ol>
        {stages.map((s, i) => {
          const d = s.items.filter((x) => x.done).length;
          const state = d === s.items.length ? "done" : i === cur ? "now" : "next";
          return (
            <li key={s.n} className={"jstep " + state}>
              <span className="jdot" aria-hidden="true">{state === "done" ? "✓" : state === "now" ? "✈" : i + 1}</span>
              <span className="jtxt">
                <b>{s.n}</b>
                <small>{state === "done" ? "Complete" : `${d} of ${s.items.length} lessons`}</small>
                {state === "now" && <span className="gbar"><i style={{ width: `${(d / s.items.length) * 100}%` }} /></span>}
              </span>
            </li>
          );
        })}
        <li className={"jstep goal" + (cur === -1 ? " done" : "")}>
          <span className="jdot" aria-hidden="true">🏁</span>
          <span className="jtxt"><b>{c.goal} checkride</b><small>{cur === -1 ? "Syllabus complete. Time to book it." : "The finish line"}</small></span>
        </li>
      </ol>
    </section>
  );
}

/** Milestones: earned ones bright, the rest greyed with how close they are. New ones get a celebration. */
function Milestones({ c }: { c: StudentCard }) {
  const { act } = useActivity(c);
  const courseItems = useCourseItems(c);
  const list = useMemo(() => {
    const courses = ratingsForGoal(c.goal).map((r) => courseFor(c, courseItems, r)).filter(Boolean) as NonNullable<ReturnType<typeof courseFor>>[];
    return milestones(c, act, courses);
  }, [c, act, courseItems]);
  const pv = usePreview();
  useEffect(() => {
    if (pv) return;
    const fresh = newlyEarned(c, list);
    if (fresh.length) celebrate(fresh.length === 1 ? fresh[0].title : `${fresh.length} new milestones`, fresh.length === 1 ? "New milestone earned" : fresh.map((m) => m.title).join(" · "), fresh[0].icon);
  }, [list, c, pv]);
  const earned = list.filter((m) => m.earned);
  const [all, setAll] = useState(false);
  const locked = list.filter((m) => !m.earned);
  const sorted = [...earned, ...(all ? locked : locked.slice(0, Math.max(3, 6 - earned.length)))];
  return (
    <section className="card">
      <div className="row"><h3>Milestones</h3><span className="spacer" /><span className="small muted">{earned.length} of {list.length} earned</span></div>
      <div className="badges">
        {sorted.map((m) => (
          <div key={m.id} className={"badge" + (m.earned ? " on" : "")} title={m.sub}>
            <span className="bi" aria-hidden="true">{m.icon}</span>
            <b>{m.title}</b>
            <small>{m.earned ? "Earned" : m.sub}</small>
          </div>
        ))}
      </div>
      {locked.length > sorted.length - earned.length && <button className="linkbtn small" onClick={() => setAll(true)}>See all {list.length} milestones</button>}
      {all && <button className="linkbtn small" onClick={() => setAll(false)}>Show fewer</button>}
    </section>
  );
}
