// Settings → New flight notes: the sections every new flight starts with, one list for private-style
// flights (Private, Commercial, CFI) and one for instrument flights (Instrument, CFII). Synced with your profile.
import { useState } from "react";
import { phaseRank, presetLabels, startLabels, type SegKind } from "./NoteSegments";
import { saveProfile, useProfile } from "../lib/profile";
import { activePack } from "../lib/pack";

const KINDS: [SegKind, string][] = [["vfr", "Private-style"], ["ifr", "Instrument"]];

export default function SegDefaults() {
  const profile = useProfile();
  const [kind, setKind] = useState<SegKind>("vfr");
  const [custom, setCustom] = useState("");
  const mine = profile?.segDefaults?.[kind];
  const list = mine?.length ? mine : startLabels(kind, true);
  const save = (next: string[] | undefined) => saveProfile({ segDefaults: { ...profile?.segDefaults, [kind]: next } });
  const move = (i: number, d: -1 | 1) => {
    if (i + d < 0 || i + d >= list.length) return;
    const n = [...list];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    save(n);
  };
  const add = (label: string) => {
    const l = label.trim();
    if (!l || list.includes(l)) return;
    // Slot it in by phase of flight (Run-up after Taxi, Overall stays last).
    const r = phaseRank(l, kind);
    const after = list.map((x, j) => (phaseRank(x, kind) <= r ? j : -1)).reduce((a, b) => Math.max(a, b), -1);
    save([...list.slice(0, after + 1), l, ...list.slice(after + 1)]);
  };
  const options = presetLabels(kind).filter((x) => !list.includes(x));

  return (
    <section className="card">
      <h3>New flight notes</h3>
      <div className="small muted">The sections a new flight starts with. Private-style covers Private, Commercial and CFI students; Instrument covers Instrument and CFII.</div>
      <div className="chips kindtabs" role="tablist" aria-label="Kind of flight">
        {KINDS.map(([k, label]) => <button key={k} role="tab" className="chip" aria-pressed={kind === k} aria-selected={kind === k} onClick={() => setKind(k)}>{label}</button>)}
      </div>
      {!mine?.length && <div className="small muted">Not set yet, so new flights copy your last one. Change anything below to make this your default.</div>}
      <div className="rows defsegs">
        {list.map((l, i) => (
          <div key={l} className="defseg">
            <span className="defseg-l">{l}</span>
            <button type="button" aria-label={`Move ${l} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" aria-label={`Move ${l} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" aria-label={`Remove ${l}`} onClick={() => save(list.filter((x) => x !== l))}>×</button>
          </div>
        ))}
        {list.length === 0 && <div className="small muted" style={{ padding: 10 }}>No sections: new flights start empty.</div>}
      </div>
      <div className="row">
        <select value="" aria-label="Add a section" onChange={(e) => { add(e.target.value); e.target.value = ""; }} style={{ flex: 1 }}>
          <option value="">+ Add a section…</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input value={custom} placeholder="Or name your own" onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(custom); setCustom(""); } }} />
        <button type="button" className="btn sm" disabled={!custom.trim()} onClick={() => { add(custom); setCustom(""); }}>Add</button>
      </div>
      <label className="f full">Approach airports (instrument)
        <input defaultValue={(profile?.airports ?? activePack()?.airports ?? []).join(" ")} placeholder="e.g. KABC KDEF"
          onBlur={(e) => { const v = e.target.value.toUpperCase().split(/[\s,]+/).filter(Boolean); saveProfile({ airports: v.length ? v : undefined }); }} />
        <small className="muted">Quick picks when you add an approach. Airports you type in a lesson are remembered too.</small>
      </label>
      {mine?.length ? (
        <div className="row"><button type="button" className="btn ghost sm" onClick={() => save(undefined)}>Go back to copying my last flight</button></div>
      ) : null}
    </section>
  );
}
