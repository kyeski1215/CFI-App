// Student side, Me tab: checkride readiness, hours, syllabus progress, strengths and needs-work.
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bar } from "../../components/ui";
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
          <CardView c={c} progressOnly />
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
  const r = 34, circ = 2 * Math.PI * r;
  return (
    <section className="card readiness">
      <div className="rd-top">
        <span className="ring big" aria-hidden="true">
          <svg viewBox="0 0 84 84"><circle cx="42" cy="42" r={r} className="ring-bg" /><circle cx="42" cy="42" r={r} className="ring-fg" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} /></svg>
          <i>{pct}%</i>
        </span>
        <span><b>Checkride readiness</b><small>{pct >= 90 ? "Almost there. Talk to your instructor about booking." : pct >= 60 ? "Getting close. Keep the momentum." : "Building the foundation. One lesson at a time."}</small></span>
      </div>
      {parts.map((p) => (
        <div key={p.label} className="rd-part">
          <div className="row small"><b>{p.label}</b><span className="spacer" /><span className="muted">{p.sub}</span></div>
          <Bar value={Math.round(p.v * 100)} total={100} color={p.v >= 1 ? "var(--good)" : undefined} />
        </div>
      ))}
    </section>
  );
}
