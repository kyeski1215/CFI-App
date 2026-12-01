// The flight half of a mock checkride: each ACS task with its tolerances; tap In or Out for each one.
import { useState } from "react";
import { flightTasksFor, taskStatus, type FlightTask } from "../data/acsFlight";
import type { Ride } from "../lib/types";
import InfoTip from "./InfoTip";

const STATUS = { in: ["p-good", "In tolerance"], out: ["p-bad", "Out of tolerance"], partial: ["p-mute", "In progress"], open: ["", ""] } as const;

export function flightSummary(r: Ride) {
  const tasks = flightTasksFor(r.bank);
  const st = tasks.map((t) => taskStatus(t, r.flight?.[t.id]));
  return { tasks, flown: st.filter((s) => s !== "open").length, in: st.filter((s) => s === "in").length, out: st.filter((s) => s === "out").length };
}

export default function FlightMock({ r, update }: { r: Ride; update: (p: Partial<Ride>) => void }) {
  const tasks = flightTasksFor(r.bank);
  const [only, setOnly] = useState<"all" | "open" | "out">("all");
  const sum = flightSummary(r);
  if (!tasks.length) return <div className="empty">No flight tasks for this checkride yet.</div>;
  const set = (t: FlightTask, i: number, v: "in" | "out") => {
    const cur = r.flight?.[t.id] ?? {};
    const marks = { ...(cur.marks ?? {}) };
    if (marks[i] === v) delete marks[i];
    else marks[i] = v;
    update({ flight: { ...r.flight, [t.id]: { ...cur, marks } } });
  };
  const allIn = (t: FlightTask) => update({ flight: { ...r.flight, [t.id]: { ...(r.flight?.[t.id] ?? {}), marks: Object.fromEntries(t.tol.map((_, i) => [i, "in"])) } } });
  const note = (t: FlightTask, v: string) => update({ flight: { ...r.flight, [t.id]: { ...(r.flight?.[t.id] ?? {}), note: v || undefined } } });
  const areas = [...new Set(tasks.map((t) => t.area))];
  const visible = (t: FlightTask) => { const s = taskStatus(t, r.flight?.[t.id]); return only === "all" || (only === "open" ? s === "open" || s === "partial" : s === "out"); };

  return (
    <>
      <div className="row" style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--bg)", padding: "8px 0" }}>
        <div className="chips">
          {(["all", "open", "out"] as const).map((o) => (
            <button key={o} className="chip" aria-pressed={only === o} onClick={() => setOnly(o)}>{o === "all" ? "All" : o === "open" ? "Not flown" : "Out"}</button>
          ))}
        </div>
        <span className="spacer" />
        <span className="small mono">{sum.flown}/{tasks.length}</span>
        <span className="gp S">{sum.in}</span><span className="gp U">{sum.out}</span>
        <InfoTip label="About the tolerances">From the FAA ACS for this certificate. Check the current ACS edition: it wins if anything here differs.</InfoTip>
      </div>
      {areas.map((a) => {
        const list = tasks.filter((t) => t.area === a && visible(t));
        if (!list.length) return null;
        const done = tasks.filter((t) => t.area === a && taskStatus(t, r.flight?.[t.id]) !== "open").length;
        return (
          <details key={a} className="fold">
            <summary><span className="ft">{a}</span><span className="mono small muted">{done}/{tasks.filter((t) => t.area === a).length}</span></summary>
            <div className="fb ftasks">
              {list.map((t) => {
                const res = r.flight?.[t.id];
                const s = taskStatus(t, res);
                return (
                  <div key={t.id} className={"ftask " + s}>
                    <div className="row">
                      <b className="ftask-n">{t.name}</b>
                      <span className="spacer" />
                      {STATUS[s][1] && <span className={"pill " + STATUS[s][0]}>{STATUS[s][1]}</span>}
                    </div>
                    {t.tol.map((tol, i) => {
                      const m = res?.marks?.[i];
                      return (
                        <div key={i} className={"ftol" + (m ? " " + m : "")}>
                          <span className="ftol-t">{tol}</span>
                          <span className="ftol-b" role="group" aria-label={tol}>
                            <button type="button" className="tin" aria-pressed={m === "in"} onClick={() => set(t, i, "in")}>In</button>
                            <button type="button" className="tout" aria-pressed={m === "out"} onClick={() => set(t, i, "out")}>Out</button>
                          </span>
                        </div>
                      );
                    })}
                    <div className="row">
                      {s !== "in" && <button type="button" className="linkbtn small" onClick={() => allIn(t)}>All in tolerance</button>}
                      <span className="spacer" />
                    </div>
                    <textarea className="ftask-note" placeholder="Note (what happened, what to fix)…" value={res?.note ?? ""} onChange={(e) => note(t, e.target.value)} />
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </>
  );
}
