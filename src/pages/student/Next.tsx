// Student side, first tab: get ready for the next lesson.
import { useState } from "react";
import { Link } from "react-router-dom";
import BriefingCard from "../../components/BriefingCard";
import { Avatar } from "../../components/ui";
import { togglePrep, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";

import { nextLessonModules, syllabusDecks } from "../../lib/study";
import { MODULE_RE } from "../../lib/ppl";
import { useStudentBase } from "../../lib/preview";
import { AskSheet, StudentGate, firstOf, instructorName } from "./shared";
import { markWatched, streak } from "../../lib/activity";
import { courseFor, isYoutube, nextUnwatched, useCourseItems } from "../../lib/course";
import { todayStr } from "../../lib/store";
import { ratingsForGoal } from "../../lib/library";
import { flowsFor } from "../../data/flows";
import { todayCards, useDecks } from "./Study";
import { useMemo } from "react";

type Prep = { key: string; title: string; sub?: string; kind: "Read" | "Study" | "Watch" | "Do" | "Quiz"; href?: string; to?: string };

/** The "Get ready" checklist for the next lesson, built from the briefing your instructor shares. */
export function prepItems(c: StudentCard, me = "/me"): Prep[] {
  const b = c.briefing;
  if (!b) return [];
  const base = b.key ?? b.title;
  const out: Prep[] = [{ key: `${base}|plan`, title: "Read the lesson plan", sub: "Objective, brief and the Done when standard", kind: "Read" }];
  (b.groundFirst ?? []).filter((g) => !g.done).forEach((g) => out.push({ key: `${base}|g:${g.code}`, title: `${g.code} · ${g.name}`, sub: "Ground module to finish first", kind: "Study", to: me + "/study/syl-" + (g.code === "Regs" ? "SOLO-REGS" : g.code) }));
  b.extras.hw.forEach(([t, txt], i) => {
    const m = t === "Study" ? txt.match(MODULE_RE) ?? (/solo regs/i.test(txt) ? [, "SOLO-REGS"] : null) : null;
    out.push({ key: `${base}|hw:${i}`, title: txt, sub: t !== "Do" && t !== "Study" && t !== "Read" ? t : m ? "Ground module · tap for its flashcards" : undefined, kind: t === "Do" ? "Do" : t === "Study" ? "Study" : "Read", to: m ? me + "/study/syl-" + m[1] : undefined });
  });
  b.extras.items.forEach((v, i) => out.push({ key: `${base}|v:${i}`, title: v.title, sub: /youtu/.test(v.url) ? "Video" : "Link", kind: "Watch", href: v.url }));
  const mods = nextLessonModules(c);
  const decks = syllabusDecks(c.goal, c.oralEdits).filter((d) => mods.includes(d.id.slice(4)));
  const qs = decks.reduce((n, d) => n + d.cards.length, 0);
  if (qs) out.push({ key: `${base}|quiz`, title: "Oral check questions", sub: `${qs} questions · ${decks.map((d) => d.code).join(", ")}`, kind: "Quiz", to: me + "/study/next" });
  return out;
}

export default function Next() {
  return <StudentGate title="Next lesson">{(c) => <NextBody c={c} />}</StudentGate>;
}

function NextBody({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const [plan, setPlan] = useState(false);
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

      <TodayCard c={c} />

      {items.length > 0 && (
        <section className="card prepcard">
          <h3>Get ready</h3>
          {items.map((p) => {
            const on = !!act.prep?.[p.key];
            const open = () => (p.key.endsWith("|plan") ? setPlan(true) : undefined);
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

      <CourseCard c={c} />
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

/** The 10-minute session: one video from the course and a short set of flashcards, plus the streak. */
function TodayCard({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const { all, next } = useDecks(c);
  const items = useCourseItems(c);
  const course = useMemo(() => courseFor(c, items), [c, items]);
  const cards = todayCards(all, next, act);
  const vid = nextUnwatched(course, act.watched);
  const done = !!act.daily?.[todayStr()];
  const n = streak(act);
  if (!cards.length && !vid) return null;
  return (
    <section className="card todaycard">
      <div className="row">
        <h3>Today's 10 minutes</h3>
        <span className="spacer" />
        {n > 0 && <span className="streak" title="Days in a row">🔥 {n}</span>}
      </div>
      {done ? (
        <div className="small">Done for today ✓ Come back tomorrow to keep your streak going.</div>
      ) : (
        <>
          {vid && (
            <a className="todayrow" href={vid.item.url} target="_blank" rel="noreferrer" onClick={() => update(markWatched(vid.item.url))}>
              <span className="tr-ic" aria-hidden="true">{isYoutube(vid.item.url) ? "▶" : "📄"}</span>
              <span><b>{vid.topic.name}</b><small>{vid.section.name} · {isYoutube(vid.item.url) ? "watch" : "read"}</small></span>
            </a>
          )}
          {cards.length > 0 && (
            <Link className="todayrow" to={me + "/study/today"}>
              <span className="tr-ic" aria-hidden="true">🂠</span>
              <span><b>{cards.length} flashcards</b><small>Due today and for your next lesson</small></span>
            </Link>
          )}
          {cards.length > 0 && <Link className="btn primary" to={me + "/study/today"}>Start</Link>}
        </>
      )}
    </section>
  );
}

/** Flows to chair fly for the next lesson. */
function ChairFlyCard({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const b = c.briefing;
  const flows = b ? flowsFor([b.title, ...(b.objectives ?? []).map((o) => o.text)].join(" "), 2) : [];
  return (
    <section className="card">
      <div className="row"><h3>Chair fly</h3><span className="spacer" /><Link className="small" to={me + "/chairfly"}>All flows</Link></div>
      {flows.length ? flows.map((f) => (
        <Link key={f.id} className="todayrow" to={me + "/chairfly/" + f.id}>
          <span className="tr-ic" aria-hidden="true">✈</span>
          <span><b>{f.name}</b><small>{f.steps.length} steps · say each one out loud</small></span>
        </Link>
      )) : <div className="small muted">Step-by-step flows to run through at home before you fly.</div>}
    </section>
  );
}

/** Where they are in their video course, one tap from the Course tab. */
function CourseCard({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act } = useActivity(c);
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
  return (
    <Link className="card coursecard" to={me + "/learn"}>
      <div className="row"><h3>{course.rating} course</h3><span className="spacer" /><span className="small muted">{seen} of {all.length} watched</span></div>
      <div className="cc-bar"><i style={{ width: (seen / all.length) * 100 + "%" }} /></div>
      <span className="small">{up ? <>Up next: <b>{up.topic.name}</b> · {up.section.name}</> : "All watched ✓ Keep practicing the flashcards."}</span>
    </Link>
  );
}
