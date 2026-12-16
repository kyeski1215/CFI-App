// Flight notes split into the parts of the flight (engine start, taxi, departure, approach 1, landing 2…).
import InfoTip from "./InfoTip";
// The sections are kept on the entry as `segs`, and `notes` is rebuilt from them ("Taxi: …" lines) so the
// debrief text, the student's view and everything else that reads notes keeps working.
import { useEffect, useRef, useState } from "react";
import { newId } from "../lib/store";
import { getProfile } from "../lib/profile";
import { activePack } from "../lib/pack";
import type { LogEntry, NoteSeg } from "../lib/types";
import SwipeRow from "./SwipeRow";
import { useToast } from "./ui";
import { SEG_RATING_LABEL, ratingsWithSegs, segSkill, type SegRating } from "../lib/segSkills";

/** Sections you can add, grouped by phase of flight. "Approach" and "Landing" are numbered (Approach 1, 2…). */
type Group = { h: string; items: string[] };
const VFR_GROUPS: Group[] = [
  { h: "Before takeoff", items: ["Preflight", "Engine start", "Pre-taxi", "Taxi", "Run-up"] },
  { h: "Departure", items: ["Takeoff", "Departure · Class D", "Departure · untowered"] },
  { h: "Airwork", items: ["Steep turns", "Slow flight", "Power-off stall", "Power-on stall", "Accelerated stall", "Spin awareness",
    "Turns around a point", "S-turns", "Rectangular course", "Engine failure", "Emergency descent", "Hood work", "Diversion"] },
  { h: "Commercial maneuvers", items: ["Chandelle", "Lazy eights", "Eights on pylons", "Steep spiral", "Power-off 180"] },
  { h: "Arrival", items: ["Arrival · Class D", "Arrival · untowered", "Pattern"] },
  { h: "After landing", items: ["Shutdown", "Overall"] },
];
const IFR_GROUPS: Group[] = [
  { h: "Before takeoff", items: ["Preflight", "Engine start", "Clearance", "Pre-taxi", "Taxi", "Run-up"] },
  { h: "Departure", items: ["Takeoff", "Departure procedure", "Departure · Class D"] },
  { h: "En route", items: ["En route", "Holding", "Unusual attitudes", "Partial panel", "Lost comms", "Emergencies"] },
  { h: "Arrival", items: ["Missed approach", "Circle to land", "Arrival · Class D"] },
  { h: "After landing", items: ["Shutdown", "Overall"] },
];
export const SEG_PRESETS = [...VFR_GROUPS, ...IFR_GROUPS].flatMap((g) => g.items);
const DEFAULT = ["Engine start", "Pre-taxi", "Taxi", "Departure · Class D", "Approach & landing 1", "Overall"];
const APLD = "Approach & landing";
const DEFAULT_IFR = ["Clearance", "Pre-taxi", "Departure procedure", "Approach 1", "Overall"];
const TPL = "cfi.v1.segtpl";
const isIfr = (goal?: string) => goal === "Instrument" || goal === "CFII";

/** Approach types and the airports you fly to most; any other airport you type is remembered. */
const AP_TYPES = ["ILS", "LOC", "RNAV", "VOR"];
/** Quick-pick airports: yours from Settings, else your school pack's. Any other airport you type is remembered. */
const homeApts = (): string[] => getProfile()?.airports ?? activePack()?.airports ?? [];
const APT_KEY = "cfi.v1.apts";
const recentApts = (): string[] => { try { return JSON.parse(localStorage.getItem(APT_KEY) ?? "[]"); } catch { return []; } };
const rememberApt = (a: string) => {
  if (!a || homeApts().includes(a)) return;
  try { localStorage.setItem(APT_KEY, JSON.stringify([a, ...recentApts().filter((x) => x !== a)].slice(0, 4))); } catch { /* private mode */ }
};

/** "Approach 2", "Landing 3" → ["Approach", 2]. */
const numbered = (label: string) => { const m = label.match(/^(Approach & landing|Approach|Landing) (\d+)\b/); return m ? ([m[1], +m[2]] as const) : null; };
const nextNum = (segs: NoteSeg[], kind: string) => Math.max(0, ...segs.map((g) => numbered(g.label)).filter((n) => n?.[0] === kind).map((n) => n![1])) + 1;
/** "Approach 2 – ILS 03 · KOGD" */
const apLabel = (n: number, ap: NonNullable<NoteSeg["ap"]>) =>
  `Approach ${n}${ap.type ? ` – ${ap.type}${ap.rwy ? " " + ap.rwy : ""}` : ""}${ap.apt ? ` · ${ap.apt}` : ""}`;

/** "Taxi: held centerline\nLanding 1: floated" from the sections that have something written. */
export const composeNotes = (segs: NoteSeg[]) =>
  segs.filter((g) => g.text.trim()).map((g) => (g.label.trim() ? `${g.label.trim()}: ${g.text.trim()}` : g.text.trim())).join("\n");

/** Section names for a new flight: the ones you used last time (numbered ones start back at 1), else a default set. */
export function startSegs(goal?: string): NoteSeg[] {
  return startLabels(isIfr(goal) ? "ifr" : "vfr").map((label) => ({ id: newId(), label, text: "" }));
}
export type SegKind = "vfr" | "ifr";
/** Sections you can pick from in Settings for each kind of flight, numbered ones as "… 1". */
export const presetLabels = (k: SegKind) => [...(k === "ifr" ? ["Approach 1", "Landing 1"] : [APLD + " 1"]), ...(k === "ifr" ? IFR_GROUPS : VFR_GROUPS).flatMap((g) => g.items)];
/** Where a section sits in a flight: by phase group, then its place in that group; numbered ones with the arrival; Overall last. */
export function phaseRank(l: string, k: SegKind) {
  const groups = k === "ifr" ? IFR_GROUPS : VFR_GROUPS;
  if (l === "Overall") return 99;
  if (numbered(l)) return groups.findIndex((gr) => gr.h === "Arrival") + 0.9;
  const i = groups.findIndex((gr) => gr.items.includes(l));
  return i === -1 ? 98 : i + groups[i].items.indexOf(l) / 100;
}
/** What a new flight starts with: your defaults from Settings, else your last flight of that kind, else the built-in set. */
export function startLabels(k: SegKind, ignoreDefaults = false): string[] {
  const mine = ignoreDefaults ? undefined : getProfile()?.segDefaults?.[k];
  if (mine?.length) return mine;
  const goal = k === "ifr" ? "Instrument" : "Private Pilot";
  let labels = isIfr(goal) ? DEFAULT_IFR : DEFAULT;
  try {
    const t = JSON.parse(localStorage.getItem(TPL + (isIfr(goal) ? ".ifr" : "")) ?? "null");
    if (Array.isArray(t) && t.length) labels = t;
  } catch { /* first use */ }
  // Private-style flights use one "Approach & landing" section instead of separate approaches and landings.
  if (!isIfr(goal)) labels = [...new Set(labels.filter((l) => !/^Approach \d+$/.test(l)).map((l) => (/^Landing \d+$/.test(l) ? APLD + " 1" : l)))];
  return labels;
}
/** Remember which sections this flight used, for the next one. */
export function rememberSegs(segs?: NoteSeg[], goal?: string) {
  if (!segs?.length) return;
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const g of segs) {
    const n = numbered(g.label.trim());
    const b = n ? n[0] : g.label.trim();
    if (!b || seen.has(b)) continue;
    seen.add(b);
    labels.push(n ? b + " 1" : b);
  }
  try { localStorage.setItem(TPL + (isIfr(goal) ? ".ifr" : ""), JSON.stringify(labels)); } catch { /* private mode */ }
}

export default function NoteSegments({ e, set, goal }: { e: LogEntry; set: (p: Partial<LogEntry>) => void; goal?: string }) {
  const ifr = isIfr(goal);
  // Older entries have one block of notes: show it as a single "Notes" section until you add more.
  const segs: NoteSeg[] = e.segs ?? (e.notes?.trim() ? [{ id: "old", label: "Notes", text: e.notes }] : startSegs(goal));
  const [focus, setFocus] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const save = (next: NoteSeg[]) => set({ segs: next, notes: composeNotes(next), ratings: ratingsWithSegs(e.ratings, next) });

  // A brand-new entry gets its starting sections stored right away so their ids stay put while typing.
  useEffect(() => { if (!e.segs && !e.notes?.trim()) set({ segs }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = ifr ? IFR_GROUPS : VFR_GROUPS;
  const add = (preset: string) => {
    let label = preset;
    if (preset === "Approach" || preset === "Landing" || preset === APLD) label = `${preset} ${nextNum(segs, preset)}`;
    if (preset === "Custom") label = "";
    const g: NoteSeg = { id: newId(), label, text: "" };
    // Approach n goes just before Landing n and Landing n just after Approach n; anything else goes before "Overall" so it stays last.
    const num = numbered(label);
    const pair = num ? segs.findIndex((x) => { const o = numbered(x.label); return !!o && o[1] === num[1] && o[0] !== num[0]; }) : -1;
    // Otherwise slot it in by phase of flight (Preflight before Taxi, Steep turns before the landings…).
    const rank = (l: string) => {
      if (l === "Overall") return 99;
      if (numbered(l)) return groups.findIndex((gr) => gr.h === "Arrival") + 0.9;
      const k = groups.findIndex((gr) => gr.items.includes(l));
      return k === -1 ? 98 : k + groups[k].items.indexOf(l) / 100;
    };
    let at = pair !== -1 ? pair + (num![0] === "Landing" ? 1 : 0) : -1;
    if (pair === -1) {
      const r = rank(label);
      const after = segs.map((x, j) => (rank(x.label) <= r ? j : -1)).reduce((a, b) => Math.max(a, b), -1);
      at = after + 1 >= segs.length ? -1 : after + 1;
    }
    save(at === -1 ? [...segs, g] : [...segs.slice(0, at), g, ...segs.slice(at)]);
    // Don't jump into the notes (and pop up the keyboard), so you can add several sections in a row and
    // the More sections menu stays open. Only a section you name yourself focuses its name.
    if (preset === "Custom") { setFocus(g.id + ":label"); setAdding(false); }
  };
  const patch = (id: string, p: Partial<NoteSeg>) => save(segs.map((g) => (g.id === id ? { ...g, ...p } : g)));
  // Undo needs the latest sections and the latest setter, not the ones from when the section was deleted.
  const latest = useRef({ segs, set, e });
  latest.current = { segs, set, e };
  const toast = useToast();
  const drop = (id: string) => {
    const i = segs.findIndex((g) => g.id === id);
    const gone = segs[i];
    save(segs.filter((g) => g.id !== id));
    if (!gone) return;
    toast(`Removed ${gone.label || "section"}`, {
      label: "Undo",
      run: () => {
        const { segs: cur, set: put, e: entry } = latest.current;
        if (cur.some((g) => g.id === gone.id)) return;
        const n = [...cur.slice(0, i), gone, ...cur.slice(i)];
        put({ segs: n, notes: composeNotes(n), ratings: ratingsWithSegs(entry.ratings, n) });
      },
    });
  };
  const move = (i: number, d: -1 | 1) => {
    if (i + d < 0 || i + d >= segs.length) return;
    const n = [...segs];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    save(n);
  };

  /* ---- drag a section by its grip to reorder ---- */
  const els = useRef(new Map<string, HTMLDivElement>());
  const [drag, setDrag] = useState<{ id: string; from: number; to: number; dy: number } | null>(null);
  const dragInfo = useRef<{ startY: number; mids: number[]; tops: number[]; h: number; gap: number } | null>(null);
  const startDrag = (ev: React.PointerEvent, i: number) => {
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const rects = segs.map((g) => els.current.get(g.id)!.getBoundingClientRect());
    const sy = window.scrollY;
    dragInfo.current = {
      startY: ev.clientY + sy,
      mids: rects.map((r) => r.top + sy + r.height / 2),
      tops: rects.map((r) => r.top + sy),
      h: rects[i].height,
      gap: rects.length > 1 ? Math.max(0, (rects[1].top - rects[0].bottom)) : 6,
    };
    setDrag({ id: segs[i].id, from: i, to: i, dy: 0 });
  };
  const moveDrag = (ev: React.PointerEvent) => {
    const d = dragInfo.current;
    if (!drag || !d) return;
    // Scroll the page when dragging near the top or bottom of the screen.
    if (ev.clientY < 90) window.scrollBy(0, -14);
    else if (ev.clientY > window.innerHeight - 120) window.scrollBy(0, 14);
    const dy = ev.clientY + window.scrollY - d.startY;
    const center = d.mids[drag.from] + dy;
    let to = 0;
    d.mids.forEach((m, j) => { if (j !== drag.from && m < center) to++; });
    setDrag({ ...drag, to, dy });
  };
  const endDrag = () => {
    if (drag && drag.to !== drag.from) {
      const n = [...segs];
      const [g] = n.splice(drag.from, 1);
      n.splice(drag.to, 0, g);
      save(n);
    }
    setDrag(null);
    dragInfo.current = null;
  };
  /** How far each section shifts while another one is being dragged past it. */
  const shift = (j: number) => {
    const d = dragInfo.current;
    if (!drag || !d) return 0;
    if (j === drag.from) return drag.dy;
    const step = d.h + d.gap;
    if (drag.from < drag.to && j > drag.from && j <= drag.to) return -step;
    if (drag.from > drag.to && j < drag.from && j >= drag.to) return step;
    return 0;
  };
  const filled = segs.filter((g) => g.text.trim()).length;

  return (
    <div className="full segs">
      <div className="row"><span className="kv">Notes by part of the flight</span><span className="spacer" />{filled > 0 && <span className="small muted">{filled} of {segs.length} written</span>}<InfoTip label="About flight notes">Write and rate each part of the flight. Drag the ⠿ grip to reorder, swipe a section left to remove it. Empty sections are left out of the debrief.</InfoTip></div>
      {segs.map((g, i) => (
        <SwipeRow key={g.id} label="Remove" onDelete={() => drop(g.id)}
          className={"segswipe" + (drag?.id === g.id ? " lifted" : "") + (drag && drag.id !== g.id ? " shifting" : "")}
          style={shift(i) ? { transform: `translateY(${shift(i)}px)` } : undefined}
          outerRef={(el) => { if (el) els.current.set(g.id, el); else els.current.delete(g.id); }}>
          <Seg g={g} ifr={ifr} focus={focus} onFocused={() => setFocus(null)}
            onChange={(p) => patch(g.id, p)} onRemove={() => drop(g.id)} onMove={(d) => move(i, d)}
            grip={{ onPointerDown: (ev) => startDrag(ev, i), onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag }} />
        </SwipeRow>
      ))}
      <div className="segadd">
        {(ifr ? ["Approach", "Landing"] : [APLD]).map((p) => (
          <button key={p} type="button" className="addbtn pri" onClick={() => add(p)}>+ {p} {nextNum(segs, p)}</button>
        ))}
        <button type="button" className="addbtn ghost" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? "Close" : "+ More sections"}</button>
      </div>
      {adding && (
        <div className="segmenu">
          {groups.map((gr) => (
            <div key={gr.h} className="segmenu-g">
              <div className="segmenu-h">{gr.h}</div>
              <div className="segmenu-items">
                {gr.items.map((p) => (
                  <button key={p} type="button" className="addbtn" disabled={segs.some((g) => g.label === p)} onClick={() => add(p)}>{p}</button>
                ))}
              </div>
            </div>
          ))}
          <div className="segmenu-g">
            <div className="segmenu-items"><button type="button" className="addbtn ghost" onClick={() => add("Custom")}>+ Name your own</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

type GripHandlers = Pick<React.DOMAttributes<HTMLButtonElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel">;
function Seg({ g, ifr, focus, onFocused, onChange, onRemove, onMove, grip }: {
  g: NoteSeg; ifr: boolean; focus: string | null; onFocused: () => void;
  onChange: (p: Partial<NoteSeg>) => void; onRemove: () => void; onMove: (d: -1 | 1) => void;
  grip: GripHandlers;
}) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const lab = useRef<HTMLInputElement>(null);
  const num = numbered(g.label);
  const isAp = ifr && num?.[0] === "Approach";
  // The type/airport picker shows on a new instrument approach until both are picked; "Change" reopens it.
  const [picking, setPicking] = useState(isAp && !(g.ap?.type && g.ap?.apt) && !g.text.trim());
  const [other, setOther] = useState("");
  useEffect(() => {
    if (focus === g.id) { ta.current?.focus(); onFocused(); }
    if (focus === g.id + ":label") { lab.current?.focus(); onFocused(); }
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  // Grow with what's typed.
  useEffect(() => {
    const t = ta.current;
    if (t) { t.style.height = "auto"; t.style.height = Math.max(26, t.scrollHeight) + "px"; }
  }, [g.text]);
  const setAp = (p: Partial<NonNullable<NoteSeg["ap"]>>) => {
    const ap = { ...g.ap, ...p };
    onChange({ ap, label: apLabel(num![1], ap) });
    if (ap.type && ap.apt && !("rwy" in p)) setPicking(false);
  };
  const apts = [...new Set([...homeApts(), ...recentApts()])];
  return (
    <div className={"seg" + (g.text.trim() || g.r ? " on" : "") + (g.r ? " r" + g.r : "")}>
      <div className="seghead">
        <button type="button" className="seggrip" data-noswipe aria-label={`Drag to reorder ${g.label || "section"} (arrow keys move it, Delete removes it)`} {...grip}
          onKeyDown={(ev) => { if (ev.key === "ArrowUp") { ev.preventDefault(); onMove(-1); } if (ev.key === "ArrowDown") { ev.preventDefault(); onMove(1); } if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); onRemove(); } }}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
        </button>
        <input ref={lab} className="seglabel" value={g.label} placeholder="Name this part" aria-label="Section name" onChange={(ev) => onChange({ label: ev.target.value })} />
        <span className="segtools">
          {isAp && !picking && <button type="button" className="segchange" onClick={() => setPicking(true)}>Change</button>}
        </span>
      </div>
      {isAp && picking && (
        <div className="appick">
          <div className="appick-row" role="radiogroup" aria-label="Approach type">
            {AP_TYPES.map((x) => <button key={x} type="button" role="radio" aria-checked={g.ap?.type === x} className="addbtn" onClick={() => setAp({ type: x })}>{x}</button>)}
            <input className="aprwy" inputMode="text" placeholder="Rwy" aria-label="Runway" value={g.ap?.rwy ?? ""} onChange={(ev) => setAp({ rwy: ev.target.value.toUpperCase() })} />
          </div>
          <div className="appick-row" role="radiogroup" aria-label="Airport">
            {apts.map((x) => <button key={x} type="button" role="radio" aria-checked={g.ap?.apt === x} className="addbtn" onClick={() => setAp({ apt: x })}>{x}</button>)}
            <input className="apother" placeholder="Other" aria-label="Other airport" value={other} onChange={(ev) => setOther(ev.target.value.toUpperCase())}
              onKeyDown={(ev) => { if (ev.key === "Enter" && other.trim()) { ev.preventDefault(); rememberApt(other.trim()); setAp({ apt: other.trim() }); } }}
              onBlur={() => { if (other.trim()) { rememberApt(other.trim()); setAp({ apt: other.trim() }); } }} />
          </div>
          <div className="appick-row"><span className="small muted">Pick a type and an airport, or</span><button type="button" className="linkbtn small" onClick={() => setPicking(false)}>skip</button></div>
        </div>
      )}
      {segSkill(g) && (
        <div className="segrate" role="radiogroup" aria-label={`Rate ${g.label}`}>
          {(["S", "W", "U"] as SegRating[]).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={g.r === r} className={"sr sr-" + r} title={r === "S" ? "Meets the ACS standard" : undefined} aria-label={r === "S" ? "Satisfactory, meets the ACS standard" : SEG_RATING_LABEL[r]}
              onClick={() => onChange({ r: g.r === r ? undefined : r })}>
              {SEG_RATING_LABEL[r]}
            </button>
          ))}
        </div>
      )}
      <textarea ref={ta} rows={1} value={g.text} aria-label={`Notes: ${g.label || "section"}`} placeholder="Notes…" onChange={(ev) => onChange({ text: ev.target.value })} />
    </div>
  );
}

/** Read-only view of an entry's notes, by section when it has them. */
export function SegNotes({ e, clamp }: { e: LogEntry; clamp?: boolean }) {
  const segs = e.segs?.filter((g) => g.text.trim() || g.r);
  if (!segs?.length) return e.notes ? <p className={clamp ? "clamp3" : ""}>{e.notes}</p> : null;
  return (
    <dl className={"segnotes" + (clamp ? " clamp" : "")}>
      {segs.map((g) => (
        <div key={g.id}><dt>{g.label}{g.r && <span className={"srtag sr-" + g.r}>{SEG_RATING_LABEL[g.r]}</span>}</dt><dd>{g.text.trim()}</dd></div>
      ))}
    </dl>
  );
}
