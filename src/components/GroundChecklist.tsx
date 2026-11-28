// Ground lesson checklist: each syllabus ground module's topics and oral check questions to tick off while
// you teach. Once one is finished you can add the next module to the same ground session.
import { useState } from "react";
import { guideFor, guideKey, guideMark, MARK_LABEL, MARK_ORDER, type Mark } from "../lib/curriculum";
import { pplDetail } from "../lib/ppl";
import type { LogEntry, Student } from "../lib/types";

type Grade = (key: string, m: Mark | null, entryPatch?: Partial<LogEntry>) => void;
type Mod = { key: string; id: string; label: string; covers: string[]; oral: string[] };

/** Every ground module in the student's syllabus, in order. */
function groundModules(s: Student): Mod[] {
  const out: Mod[] = [];
  for (const sec of guideFor(s) ?? [])
    for (const it of sec.items) {
      const d = pplDetail(it[0]);
      if (d?.kind !== "ground") continue;
      out.push({ key: guideKey(sec.id, it[0]), id: it[0], label: it[1].replace(" — ", " · "), covers: d.covers ?? [], oral: d.oralCheck ?? [] });
    }
  return out;
}
const itemIds = (m: Mod) => [...m.covers.map((_, i) => "c" + i), ...m.oral.map((_, i) => "o" + i)];
const nameOf = (m: Mod) => m.label;

export default function GroundChecklist({ s, e, set, onGrade }: { s: Student; e: LogEntry; set: (p: Partial<LogEntry>) => void; onGrade: Grade }) {
  const mods = groundModules(s);
  const [opened, setOpened] = useState<string[]>([]);
  if (!mods.length) return null;
  const firstOpen = mods.find((m) => !s.guide?.[m.key]) ?? mods[0];
  // Older ground entries graded one lesson with `syl`; start from that.
  const rows = e.gnd ?? [{ key: e.syl && mods.some((m) => m.key === e.syl) ? e.syl : firstOpen.key, done: [] }];
  const patchFor = (next: { key: string; done: string[] }[]): Partial<LogEntry> => {
    const names = next.map((r) => mods.find((m) => m.key === r.key)).filter(Boolean).map((m) => nameOf(m!));
    const auto = !e.lesson?.trim() || (e.gnd ?? []).length > 0 || mods.some((m) => nameOf(m) === e.lesson?.trim());
    return { gnd: next, syl: next[0]?.key, ...(auto ? { lesson: names.join(" + ") } : {}) };
  };
  const save = (next: { key: string; done: string[] }[]) => set(patchFor(next));
  const used = new Set(rows.map((r) => r.key));
  const nextUp = mods.find((m) => !used.has(m.key) && !s.guide?.[m.key]) ?? mods.find((m) => !used.has(m.key));
  const lastDone = (() => {
    const r = rows[rows.length - 1];
    const m = mods.find((x) => x.key === r.key);
    return !!m && itemIds(m).every((id) => r.done.includes(id));
  })();

  return (
    <div className="full gchecks">
      {rows.map((r, ri) => {
        const m = mods.find((x) => x.key === r.key);
        if (!m) return null;
        const ids = itemIds(m);
        const done = ids.filter((id) => r.done.includes(id)).length;
        const all = done === ids.length && ids.length > 0;
        const cur = guideMark(s, m.key)?.m;
        const toggle = (id: string) => {
          const d = r.done.includes(id) ? r.done.filter((x) => x !== id) : [...r.done, id];
          const next = rows.map((x, i) => (i === ri ? { ...x, done: d } : x));
          // Finishing every topic and oral question marks the module Proficient (change it if not).
          // One update for both, so the grade and the ticks don't overwrite each other.
          if (d.length === ids.length && !cur) onGrade(m.key, "G", patchFor(next));
          else save(next);
        };
        const swap = (key: string) => save(rows.map((x, i) => (i === ri ? { key, done: [] } : x)));
        const drop = () => save(rows.filter((_, i) => i !== ri));
        // A finished lesson folds up once the next one is added; tap to open it again.
        if (all && ri < rows.length - 1 && !opened.includes(r.key)) {
          return (
            <button key={r.key} type="button" className="gmod all gfold" onClick={() => setOpened([...opened, r.key])}>
              <span className="tick on" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg></span>
              <span className="pt"><span>{m.label}</span><small>All {ids.length} done{cur ? ` · ${MARK_LABEL[cur]}` : ""} · tap to open</small></span>
            </button>
          );
        }
        return (
          <section key={r.key} className={"gmod" + (all ? " all" : "")}>
            <div className="gmodhead">
              <select value={m.key} aria-label="Ground lesson" onChange={(ev) => swap(ev.target.value)}>
                {mods.map((x) => <option key={x.key} value={x.key} disabled={x.key !== m.key && used.has(x.key)}>{x.label}{s.guide?.[x.key] ? " ✓" : ""}</option>)}
              </select>
              {rows.length > 1 && <button type="button" className="linkbtn small" onClick={drop}>Remove</button>}
            </div>
            <div className="gprog"><span className="nh-bar"><i style={{ width: (ids.length ? (done / ids.length) * 100 : 0) + "%" }} /></span><b className="small">{done} of {ids.length}</b></div>
            {m.covers.length > 0 && <div className="kv">Cover</div>}
            {m.covers.map((c, i) => <Tick key={"c" + i} on={r.done.includes("c" + i)} text={c} onClick={() => toggle("c" + i)} />)}
            {m.oral.length > 0 && <div className="kv">Oral check</div>}
            {m.oral.map((q, i) => <Tick key={"o" + i} on={r.done.includes("o" + i)} text={q} onClick={() => toggle("o" + i)} />)}
            <div className="chips kindtabs gradeseg" role="radiogroup" aria-label={`Grade ${m.label}`}>
              {MARK_ORDER.map((g) => (
                <button key={g} type="button" role="radio" className={"chip g" + g} aria-checked={cur === g} aria-pressed={cur === g} onClick={() => onGrade(m.key, cur === g ? null : g)}>
                  {MARK_LABEL[g]}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {nextUp && (lastDone ? (
        <button type="button" className="btn primary gadd" onClick={() => save([...rows, { key: nextUp.key, done: [] }])}>
          + Add {nextUp.label} to this ground
        </button>
      ) : (
        <div className="small muted">Finish this checklist to add the next ground lesson to this session.</div>
      ))}
    </div>
  );
}

function Tick({ on, text, onClick }: { on: boolean; text: string; onClick: () => void }) {
  return (
    <button type="button" className={"preprow gtick" + (on ? " on" : "")} role="checkbox" aria-checked={on} onClick={onClick}>
      <span className="tick" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
      </span>
      <span className="pt"><span>{text}</span></span>
    </button>
  );
}
