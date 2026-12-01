// Chair fly: pick a flow, then go through it one step at a time, saying each out loud.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bar } from "../../components/ui";
import { markFlown, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";
import { useStudentBase } from "../../lib/preview";
import { fmtDate } from "../../lib/store";
import { FLOWS, flowsFor, type Flow } from "../../data/flows";
import { StudentGate } from "./shared";

export default function ChairFly() {
  const { deck } = useParams(); // the flow id, when one is open
  return <StudentGate title="Chair fly">{(c) => (deck ? <Run key={deck} c={c} id={deck} /> : <List c={c} />)}</StudentGate>;
}

const groupsFor = (goal: string): Flow["group"][] => {
  const ifr = goal === "Instrument" || goal === "CFII";
  const cpl = goal === "Commercial" || goal === "CFI";
  return ifr ? ["Instrument", "Emergencies", "Before flight", "Takeoff & landing", "Maneuvers"]
    : cpl ? ["Commercial", "Maneuvers", "Takeoff & landing", "Emergencies", "Before flight"]
    : ["Before flight", "Takeoff & landing", "Maneuvers", "Emergencies"];
};

function List({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act } = useActivity(c);
  const b = c.briefing;
  const suggested = b ? flowsFor([b.title, ...(b.objectives ?? []).map((o) => o.text)].join(" ")) : [];
  const Row = ({ f }: { f: Flow }) => (
    <Link to={me + "/chairfly/" + f.id} className="flowrow">
      <span><b>{f.name}</b><small>{f.steps.length} steps{act.flown?.[f.id] ? ` · last ${fmtDate(act.flown[f.id])}` : ""}</small></span>
      <span className="chev" aria-hidden="true">›</span>
    </Link>
  );
  return (
    <>
      <div>
        <Link to={me} className="small">‹ Today</Link>
        <h1>Chair fly</h1>
        <div className="subtitle">Sit in a chair, hands on imaginary controls, and say each step out loud. Your POH numbers always win.</div>
      </div>
      {suggested.length > 0 && (
        <section className="card flowlist">
          <h3>For your next lesson</h3>
          {suggested.map((f) => <Row key={f.id} f={f} />)}
        </section>
      )}
      {groupsFor(c.goal).map((g) => (
        <section key={g} className="card flowlist">
          <h3>{g}</h3>
          {FLOWS.filter((f) => f.group === g).map((f) => <Row key={f.id} f={f} />)}
        </section>
      ))}
    </>
  );
}

function Run({ c, id }: { c: StudentCard; id: string }) {
  const me = useStudentBase();
  const nav = useNavigate();
  const { update } = useActivity(c);
  const f = FLOWS.find((x) => x.id === id);
  const [i, setI] = useState(0);
  if (!f) return <div className="empty">That flow isn't here. <Link to={me + "/chairfly"}>All flows</Link></div>;
  const done = i >= f.steps.length;
  const close = () => nav(me + "/chairfly");
  return (
    <>
      <div className="sessionhead">
        <button className="roundbtn" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="sh-mid">
          <div className="small muted clamp1">Chair fly · {f.name}</div>
          <div className="row"><Bar value={Math.min(i, f.steps.length)} total={f.steps.length} /><b className="small">{Math.min(i + 1, f.steps.length)} of {f.steps.length}</b></div>
        </div>
      </div>
      {done ? (
        <section className="card donecard">
          <h2>Flown ✓</h2>
          <p>Run it once more without looking. Then try it with your eyes closed.</p>
          <div className="row">
            <button className="btn" onClick={() => setI(0)}>Again</button>
            <span className="spacer" />
            <button className="btn primary" onClick={() => { update(markFlown(f.id)); close(); }}>Done</button>
          </div>
        </section>
      ) : (
        <>
          <button type="button" className="card flowstep" onClick={() => setI(i + 1)} aria-label={`Step ${i + 1}: ${f.steps[i]}. Tap for the next step.`}>
            <span className="fs-n">Step {i + 1}</span>
            <span className="fs-t">{f.steps[i]}</span>
            <span className="fs-hint">Say it out loud, then tap</span>
          </button>
          <div className="gradebar">
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
            <button className="btn primary" onClick={() => setI(i + 1)}>{i === f.steps.length - 1 ? "Finish" : "Next"}</button>
          </div>
        </>
      )}
    </>
  );
}
