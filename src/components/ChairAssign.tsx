// Assign chair-fly flows to a student: suggested from the parts of the flight you rated Work on or
// Unsatisfactory, or any flow from the list. Shows whether they've flown each one since.
import { useMemo, useState } from "react";
import { useStudentActivity } from "../lib/activity";
import { flowsForSection, myFlowSet, newAssign, resolveFlows, runsSince } from "../lib/chairfly";
import { fmtDate, todayStr } from "../lib/store";
import type { NoteSeg, Student } from "../lib/types";
import InfoTip from "./InfoTip";

export default function ChairAssign({ s, update, segs, lesson, date, compact }: {
  s: Student; update: (p: Partial<Student>) => void; segs?: NoteSeg[]; lesson?: string; date?: string; compact?: boolean;
}) {
  const flows = useMemo(() => resolveFlows(myFlowSet()), []);
  const byId = new Map(flows.map((f) => [f.id, f]));
  const { row } = useStudentActivity(s.id);
  const log = row?.data.flownLog;
  const list = s.chairAssign ?? [];
  const first = s.name.split(" ")[0] || "Student";
  const [pick, setPick] = useState("");
  const day = date || todayStr();
  const add = (flow: string, note?: string) => {
    if (list.some((a) => a.flow === flow && !runsSince(log, a.flow, a.date))) return; // already waiting on it
    update({ chairAssign: [...list, newAssign(flow, day, note, lesson)] });
  };
  const drop = (id: string) => update({ chairAssign: list.filter((a) => a.id !== id) });
  // Suggestions: one flow for each part of the flight rated Work on / Unsatisfactory, with your note.
  const sugg: { flow: string; label: string; note?: string }[] = [];
  for (const g of segs ?? []) {
    if (g.r !== "W" && g.r !== "U") continue;
    for (const f of flowsForSection(g.label, flows, 1)) if (!sugg.some((x) => x.flow === f.id)) sugg.push({ flow: f.id, label: f.name, note: g.text.trim().split(/(?<=[.!?])\s/)[0]?.slice(0, 140) });
  }
  const waiting = (flow: string) => list.some((a) => a.flow === flow && !runsSince(log, a.flow, a.date));
  // Show what's still to do, plus anything assigned in the last 3 weeks.
  const recent = [...list].filter((a) => byId.has(a.flow) && (!runsSince(log, a.flow, a.date) || a.date >= new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10))).sort((x, y) => y.date.localeCompare(x.date));

  return (
    <div className={"chairassign" + (compact ? "" : " full")}>
      <div className="row"><b className="small">Chair fly for {first}</b><InfoTip>Flows you assign show at the top of {first}'s Chair fly tab with your note. You'll see when they've flown each one{s.shareWithStudent ? "" : " (once student access is on)"}.</InfoTip></div>
      {sugg.length > 0 && (
        <div className="chips">
          {sugg.map((x) => (
            <button key={x.flow} type="button" className="chip" disabled={waiting(x.flow)} onClick={() => add(x.flow, x.note)}>{waiting(x.flow) ? "✓ " : "+ "}{x.label}</button>
          ))}
        </div>
      )}
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Pick a flow" style={{ flex: 1, minWidth: 0 }}>
          <option value="">Assign a flow…</option>
          {flows.map((f) => <option key={f.id} value={f.id}>{f.group} · {f.name}</option>)}
        </select>
        <button type="button" className="btn sm" disabled={!pick} onClick={() => { add(pick); setPick(""); }}>Assign</button>
      </div>
      {recent.map((a) => {
        const n = runsSince(log, a.flow, a.date);
        return (
          <div key={a.id} className="ca-row">
            <span><b>{byId.get(a.flow)?.name}</b><small>{fmtDate(a.date)}{a.note ? ` · “${a.note}”` : ""}</small></span>
            <span className={"pill" + (n ? " p-good" : "")}>{n ? `Flown ${n}×` : row ? "Not yet" : "Assigned"}</span>
            <button type="button" className="linkbtn muted" aria-label="Remove" onClick={() => drop(a.id)}>×</button>
          </div>
        );
      })}
    </div>
  );
}
