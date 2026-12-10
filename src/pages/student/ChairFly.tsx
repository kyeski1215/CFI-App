// Chair fly tab: flows your instructor assigned, ones for the next lesson, and everything else by phase.
// Open one and go through it a step at a time, saying each out loud, with your airplane's numbers filled in.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bar } from "../../components/ui";
import { flownThisWeek, markFlown, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";
import { useStudentBase } from "../../lib/preview";
import { fmtDate } from "../../lib/store";
import { fill, GROUPS, guessPlane, planesWithProfiles, resolveFlows, runsSince, stepsFor, type Plane } from "../../lib/chairfly";
import { flowsFor, type Flow } from "../../data/flows";
import { StudentGate } from "./shared";

export default function ChairFly() {
  const { deck } = useParams(); // the flow id, when one is open
  return <StudentGate title="Chair fly">{(c) => (deck ? <Run key={deck} c={c} id={deck} /> : <List c={c} />)}</StudentGate>;
}

const groupsFor = (goal: string): Flow["group"][] => {
  const ifr = goal === "Instrument" || goal === "CFII";
  const cpl = goal === "Commercial" || goal === "CFI";
  const first: Flow["group"][] = ifr ? ["Instrument", "Emergencies"] : cpl ? ["Commercial", "Maneuvers"] : [];
  const rest = GROUPS.filter((g) => !first.includes(g) && (g !== "Instrument" || ifr) && (g !== "Commercial" || cpl || ifr));
  return [...first, ...rest];
};

/** Which airplane's numbers to show: the student's pick on this device, else a good guess. */
const usePlanes = (c: StudentCard) => useMemo(() => planesWithProfiles(c.chair?.planes), [c]);
function usePlane(c: StudentCard): [Plane | null, (name: string) => void] {
  const planes = usePlanes(c);
  const key = "cfi.v1.cfplane." + (c._id ?? c.studentEmail);
  const [pick, setPick] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const plane = pick === "" ? null : planes.find((p) => p.name === pick) ?? guessPlane(planes, c.log.find((e) => e.tail)?.tail, c.aircraft);
  return [plane, (n) => { setPick(n); try { localStorage.setItem(key, n); } catch { /* ignore */ } }];
}

function List({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act } = useActivity(c);
  const flows = useMemo(() => resolveFlows(c.chair?.flows), [c]);
  const [plane, setPlane] = usePlane(c);
  const planes = usePlanes(c);
  const byId = new Map(flows.map((f) => [f.id, f]));
  const b = c.briefing;
  const nextText = b ? [b.title, ...(b.objectives ?? []).map((o) => o.text)].join(" ").toLowerCase() : "";
  const suggested = b ? flowsFor(nextText, 3).map((f) => byId.get(f.id)).filter(Boolean) as Flow[] : [];
  const extraNext = flows.filter((f) => "custom" in f && f.tags.some((t) => t && nextText.includes(t.toLowerCase()))).slice(0, 2);
  const forNext = [...suggested, ...extraNext.filter((f) => !suggested.includes(f))];
  const instr = c.instructor?.split(" ")[0] || "your instructor";
  const assigned = [...(c.chair?.assigned ?? [])].filter((a) => byId.has(a.flow)).sort((x, y) => y.date.localeCompare(x.date));
  const status = (a: (typeof assigned)[number]) => runsSince(act.flownLog, a.flow, a.date);
  const todo = assigned.filter((a) => !status(a));
  const done = assigned.filter((a) => status(a)).slice(0, 4);
  const runs = (id: string) => act.flownLog?.[id]?.length ?? (act.flown?.[id] ? 1 : 0);
  const week = flownThisWeek(act);

  const Row = ({ f }: { f: Flow }) => (
    <Link to={me + "/chairfly/" + f.id} className="flowrow">
      <span><b>{f.name}</b><small>{stepsFor(f, plane).steps.length} steps{runs(f.id) ? ` · flown ${runs(f.id)}× · last ${fmtDate(act.flown?.[f.id])}` : ""}</small></span>
      <span className="chev" aria-hidden="true">›</span>
    </Link>
  );
  return (
    <>
      <div>
        <h1>Chair fly</h1>
        <div className="subtitle">Sit down, hands on pretend controls, and say each step out loud. Your POH and checklist always win.</div>
      </div>
      <div className="cf-stats">
        <span><b>{week}</b><small>flown this week</small></span>
        <span><b>{Object.keys(act.flown ?? {}).length}</b><small>flows practiced</small></span>
        {planes.length > 0 && (
          <label className="cf-plane"><small>Airplane</small>
            <select value={plane?.name ?? ""} onChange={(e) => setPlane(e.target.value)}>
              {planes.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
              <option value="">General (no airplane)</option>
            </select>
          </label>
        )}
      </div>
      {todo.length + done.length > 0 && (
        <section className="card flowlist cf-assigned">
          <div className="row"><h3>{c.instructor ? `From ${instr}` : "Assigned to you"}</h3><span className="spacer" />{todo.length > 0 && <span className="pill p-warn">{todo.length} to do</span>}</div>
          {[...todo, ...done].map((a) => {
            const f = byId.get(a.flow)!;
            const n = status(a);
            return (
              <Link key={a.id} to={me + "/chairfly/" + f.id} className={"flowrow" + (n ? " done" : "")}>
                <span>
                  <b>{f.name}</b>
                  {a.note && <span className="cf-note">“{a.note}”</span>}
                  <small>Assigned {fmtDate(a.date)}{a.lesson ? ` · ${a.lesson}` : ""}{n ? ` · done ${n}×` : ""}</small>
                </span>
                <span className={"pill " + (n ? "p-good" : "p-warn")}>{n ? "Done ✓" : "To do"}</span>
              </Link>
            );
          })}
        </section>
      )}
      {forNext.length > 0 && (
        <section className="card flowlist">
          <h3>For your next lesson{b ? <small className="muted"> · {b.title}</small> : null}</h3>
          {forNext.map((f) => <Row key={f.id} f={f} />)}
        </section>
      )}
      {groupsFor(c.goal).map((g) => {
        const list = flows.filter((f) => f.group === g);
        return list.length ? (
          <section key={g} className="card flowlist">
            <h3>{g}</h3>
            {list.map((f) => <Row key={f.id} f={f} />)}
          </section>
        ) : null;
      })}
    </>
  );
}

function Run({ c, id }: { c: StudentCard; id: string }) {
  const me = useStudentBase();
  const nav = useNavigate();
  const { act, update } = useActivity(c);
  const [plane] = usePlane(c);
  const f = resolveFlows(c.chair?.flows).find((x) => x.id === id);
  const [i, setI] = useState(0);
  if (!f) return <div className="empty">That flow isn't here. <Link to={me + "/chairfly"}>All flows</Link></div>;
  const { steps: raw, fromPlane } = stepsFor(f, plane);
  const steps = raw.map((s) => fill(s, plane, c.chair?.place));
  const done = i >= steps.length;
  const close = () => nav(me + "/chairfly");
  const note = [...(c.chair?.assigned ?? [])].reverse().find((a) => a.flow === id && !runsSince(act.flownLog, id, a.date));
  return (
    <>
      <div className="sessionhead">
        <button className="roundbtn" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="sh-mid">
          <div className="small muted clamp1">Chair fly · {f.name}{plane ? ` · ${plane.name}` : ""}</div>
          <div className="row"><Bar value={Math.min(i, steps.length)} total={steps.length} /><b className="small">{Math.min(i + 1, steps.length)} of {steps.length}</b></div>
        </div>
      </div>
      {i === 0 && plane && <div className="small muted">{fromPlane ? `${plane.name} version, from ${plane.source}` : `Speeds for the ${plane.name}${plane.source ? ` from ${plane.source}` : ""}.`} Your POH and checklist always win.</div>}
      {i === 0 && note?.note && <div className="card cf-brief small"><b>{c.instructor ? `${c.instructor.split(" ")[0]}'s note:` : "Your instructor's note:"}</b> {note.note}</div>}
      {done ? (
        <section className="card donecard">
          <h2>Flown ✓</h2>
          <p>Run it once more without looking. Then try it with your eyes closed.</p>
          <div className="row">
            <button className="btn" onClick={() => { update(markFlown(f.id)); setI(0); }}>Log it and go again</button>
            <span className="spacer" />
            <button className="btn primary" onClick={() => { update(markFlown(f.id)); close(); }}>Done</button>
          </div>
        </section>
      ) : (
        <>
          <button type="button" className="card flowstep" onClick={() => setI(i + 1)} aria-label={`Step ${i + 1}: ${steps[i]}. Tap for the next step.`}>
            <span className="fs-n">Step {i + 1}</span>
            <span className="fs-t">{steps[i]}</span>
            <span className="fs-hint">Say it out loud, then tap</span>
          </button>
          <div className="gradebar">
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
            <button className="btn primary" onClick={() => setI(i + 1)}>{i === steps.length - 1 ? "Finish" : "Next"}</button>
          </div>
        </>
      )}
    </>
  );
}
