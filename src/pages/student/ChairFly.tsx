// Chair fly tab: flows your instructor assigned, ones for the next lesson, and everything else by phase.
// Open one and go through it a step at a time, saying each out loud, with your airplane's numbers filled in.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bar } from "../../components/ui";
import { flownThisWeek, markFlown, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";
import { useStudentBase } from "../../lib/preview";
import { fmtDate } from "../../lib/store";
import { fill, GROUPS, guessPlane, planesWithProfiles, resolveFlows, runsSince, spotsForStep, stepsFor, type Plane } from "../../lib/chairfly";
import PanelView from "../../components/PanelView";
import type { Panel, PanelSpot } from "../../data/aircraftProfiles";
import { flowsFor, type Flow } from "../../data/flows";
import { StudentGate } from "./shared";

export default function ChairFly() {
  const { deck } = useParams(); // the flow id, when one is open
  return <StudentGate title="Chair fly">{(c) => (deck === "panel" ? <PanelPage c={c} /> : deck ? <Run key={deck} c={c} id={deck} /> : <List c={c} />)}</StudentGate>;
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
      {plane?.panel && (
        <Link to={me + "/chairfly/panel"} className="card panel-entry">
          <img src={plane.panel.img} alt="" />
          <span><b>Know your panel</b><small className="muted">Tap around the {plane.name} panel, then practice finding each control.</small></span>
          <span className="chev" aria-hidden="true">›</span>
        </Link>
      )}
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
          <button type="button" className={"card flowstep" + (plane?.panel ? " withpanel" : "")} onClick={() => setI(i + 1)} aria-label={`Step ${i + 1}: ${steps[i]}. Tap for the next step.`}>
            <span className="fs-n">Step {i + 1}</span>
            <span className="fs-t">{steps[i]}</span>
            <span className="fs-hint">Say it out loud, then tap</span>
          </button>
          {plane?.panel && <StepPanel key={i} panel={plane.panel} step={steps[i]} />}
          <div className="gradebar">
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
            <button className="btn primary" onClick={() => setI(i + 1)}>{i === steps.length - 1 ? "Finish" : "Next"}</button>
          </div>
        </>
      )}
    </>
  );
}

const PANEL_KEY = "cfi.v1.cfpanel";
/** Under each step: the panel photo with the controls that step uses lit up. Reach out and touch them. */
function StepPanel({ panel, step }: { panel: Panel; step: string }) {
  const [show, setShow] = useState(() => { try { return localStorage.getItem(PANEL_KEY) !== "0"; } catch { return true; } });
  const [picked, setPicked] = useState<PanelSpot | null>(null);
  // The specific controls first; the big display (RPM, gauges) only leads when it's the only one.
  const lit = spotsForStep(step, panel).sort((x, y) => Number(x.id === "pfd") - Number(y.id === "pfd"));
  const toggle = () => { setShow(!show); try { localStorage.setItem(PANEL_KEY, show ? "0" : "1"); } catch { /* ignore */ } };
  return (
    <section className="card">
      <div className="row">
        <span className="small panelcap">
          {picked ? <><b>{picked.label}</b> · {picked.what}</> : lit.length ? <>Reach out and touch: <b>{lit.map((s) => s.label).join(" · ")}</b></> : "Nothing on the panel for this one. Say it and move on."}
        </span>
        <span className="spacer" />
        <button className="linkbtn small" onClick={toggle}>{show ? "Hide panel" : "Show panel"}</button>
      </div>
      {show && <PanelView panel={panel} lit={lit.map((s) => s.id)} picked={picked?.id} onTap={(s) => setPicked(picked?.id === s.id ? null : s)} />}
    </section>
  );
}

/** Know your panel: explore by tapping, then "find it" practice against the clock. */
function PanelPage({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const [plane] = usePlane(c);
  const [mode, setMode] = useState<"explore" | "find">("explore");
  const [picked, setPicked] = useState<PanelSpot | null>(null);
  const panel = plane?.panel;
  if (!panel) return <div className="empty">No panel photo for this airplane yet. <Link to={me + "/chairfly"}>Back to chair fly</Link></div>;
  return (
    <>
      <div className="row">
        <Link to={me + "/chairfly"} className="linkbtn">‹ Chair fly</Link>
      </div>
      <div>
        <h1>Know your panel</h1>
        <div className="subtitle">{plane!.name}. Your airplane may differ a little: check it on your next preflight.</div>
      </div>
      <div className="chips kindtabs" role="tablist" aria-label="Mode">
        <button role="tab" className="chip" aria-pressed={mode === "explore"} aria-selected={mode === "explore"} onClick={() => setMode("explore")}>Explore</button>
        <button role="tab" className="chip" aria-pressed={mode === "find"} aria-selected={mode === "find"} onClick={() => setMode("find")}>Find it</button>
      </div>
      {mode === "explore" ? (
        <>
          <PanelView panel={panel} picked={picked?.id} onTap={setPicked} />
          <div className="small muted">Swipe sideways to see the whole panel.</div>
          <section className="card panelinfo">
            {picked ? <><h3>{picked.label}</h3><div className="small">{picked.what}</div></> : <div className="small muted">Tap any outlined control to see what it is and when you use it.</div>}
          </section>
        </>
      ) : (
        <FindIt panel={panel} />
      )}
    </>
  );
}

const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
function FindIt({ panel }: { panel: Panel }) {
  const ROUND = Math.min(10, panel.spots.length);
  const [order, setOrder] = useState(() => shuffle(panel.spots).slice(0, ROUND));
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState(false);
  const [flash, setFlash] = useState<{ id: string; ok: boolean } | null>(null);
  const [t0] = useState(() => Date.now());
  const [secs, setSecs] = useState(0);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const q = order[n];
  if (!q) {
    return (
      <section className="card donecard findit">
        <h2>{score === ROUND ? "Perfect ✓" : `${score} of ${ROUND}`}</h2>
        <p className="small muted">{secs}s. {score === ROUND ? "Now try it with your eyes closed, in the real airplane." : "Run it again until you get them all."}</p>
        <div className="row"><span className="spacer" /><button className="btn primary" onClick={() => { setOrder(shuffle(panel.spots).slice(0, ROUND)); setN(0); setScore(0); setMiss(false); }}>Go again</button></div>
      </section>
    );
  }
  const tap = (s: PanelSpot) => {
    if (flash) return;
    const ok = s.id === q.id;
    if (ok && !miss) setScore(score + 1);
    setFlash({ id: ok ? s.id : q.id, ok });
    if (!ok) setMiss(true);
    timer.current = window.setTimeout(() => {
      setFlash(null);
      if (ok || miss) { setMiss(false); setN(n + 1); if (n + 1 >= ROUND) setSecs(Math.round((Date.now() - t0) / 1000)); }
    }, ok ? 500 : 1100);
  };
  return (
    <>
      <section className="card findit">
        <div className="small muted">{n + 1} of {ROUND} · {score} right</div>
        <div className="fi-q">Touch the {q.label.replace(/^Yoke: .*/, "yoke buttons")}</div>
        {miss && !flash && <div className="small muted">It's the one in red. Tap it.</div>}
      </section>
      <PanelView panel={panel} hideBoxes flash={flash ?? (miss ? { id: q.id, ok: false } : null)} onTap={tap} />
    </>
  );
}
