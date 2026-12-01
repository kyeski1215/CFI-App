// Student side, Me tab: checkride readiness, hours, syllabus progress, strengths and needs-work.
import { useMemo } from "react";
import { Bar } from "../../components/ui";
import { useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";
import { fmtDate } from "../../lib/store";
import { isMastered } from "../../lib/study";
import { loadMyCards } from "../../lib/sync";
import { CardView } from "../MyTraining";
import { useDecks } from "./Study";
import { StudentGate } from "./shared";

export default function Progress() {
  return (
    <StudentGate title="Me">
      {(c) => (
        <>
          <h1>Me</h1>
          <Readiness c={c} />
          <CardView c={c} progressOnly />
          <div className="small muted">Updated {fmtDate(c.updated.slice(0, 10))} · <button className="linkbtn" onClick={() => loadMyCards()}>Refresh</button></div>
        </>
      )}
    </StudentGate>
  );
}

const MOCK_SCORE: Record<string, number> = { "Ready for checkride": 100, "Needs another mock": 60, "Not ready": 30 };

/** One number for "how close am I to the checkride": the average of four parts. */
function Readiness({ c }: { c: StudentCard }) {
  const { act } = useActivity(c);
  const { all } = useDecks(c);
  const parts = useMemo(() => {
    const items = (c.plan ?? []).flatMap((s) => s.items);
    const syl = items.length ? items.filter((i) => i.done).length / items.length : 0;
    const rows = c.hours?.rows ?? [];
    const hrs = rows.length ? rows.reduce((a, r) => a + (r.met ? 1 : r.need ? Math.min(1, r.have / r.need) : 0), 0) / rows.length : 0;
    const mock = c.mock?.result ? (MOCK_SCORE[c.mock.result] ?? 0) / 100 : 0;
    const cards = all.flatMap((d) => d.cards);
    const known = cards.length ? cards.filter((f) => isMastered(act.cards?.[f.id])).length / cards.length : 0;
    return [
      { label: "Syllabus", v: syl, sub: items.length ? `${items.filter((i) => i.done).length} of ${items.length} done` : "No plan yet" },
      { label: "Hours", v: hrs, sub: rows.length ? `${rows.filter((r) => r.met).length} of ${rows.length} requirements met` : "—" },
      { label: "Mock checkride", v: mock, sub: c.mock?.result ?? "Not done yet" },
      { label: "Flashcards known", v: known, sub: `${cards.filter((f) => isMastered(act.cards?.[f.id])).length} of ${cards.length}` },
    ];
  }, [c, all, act]);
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
