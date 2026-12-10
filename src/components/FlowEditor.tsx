// Resources → Chair fly (instructors): your home airport details, and every flow, editable. Edit a built-in
// flow's steps, hide it, or write your own. Students get your version on their Chair fly tab; Blitz CFIs get
// the pack owner's when it's published, with their own edits on top.
import { useMemo, useState } from "react";
import type { Flow } from "../data/flows";
import { FLOWS } from "../data/flows";
import { AIRCRAFT_PROFILES } from "../data/aircraftProfiles";
import { editFlow, fill, GROUPS, myFlowSet, planesWithProfiles, stepsFor, myPlace, myPlanes, newFlowId, PLACEHOLDERS, removeCustomFlow, resolveFlows, saveCustomFlow } from "../lib/chairfly";
import { getProfile, saveProfile, useProfile } from "../lib/profile";
import InfoTip from "./InfoTip";
import { Modal, useToast } from "./ui";

type Row = ReturnType<typeof resolveFlows>[number];

export default function FlowEditor() {
  const profile = useProfile(); // re-render on edits
  const flows = useMemo(() => resolveFlows(myFlowSet(), true), [profile]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<Row | "new" | null>(null);
  const mineEdits = profile?.flowEdits ?? {};
  const mineCustom = new Set((profile?.customFlows ?? []).map((f) => f.id));
  return (
    <>
      <PlaceCard />
      <div className="row">
        <span className="small muted">Students see these on their Chair fly tab.</span>
        <InfoTip>
          Write steps the way you teach them. These fill in from the student's airplane and your airport:
          {PLACEHOLDERS.map(([k, v]) => <span key={k} style={{ display: "block", marginTop: 4 }}><b className="mono">{k}</b>: {v}</span>)}
          A speed with no number in Aircraft just reads as its name, e.g. "Vy".
        </InfoTip>
        <span className="spacer" />
        <button className="btn primary sm" onClick={() => setOpen("new")}>+ New flow</button>
      </div>
      {GROUPS.map((g) => {
        const list = flows.filter((f) => f.group === g);
        if (!list.length) return null;
        return (
          <section key={g} className="card flowlist">
            <h3>{g}</h3>
            {list.map((f) => (
              <button key={f.id} type="button" className={"flowrow" + (f.hidden ? " done" : "")} onClick={() => setOpen(f)}>
                <span>
                  <b>{f.name}</b>
                  <small>{f.steps.length} steps{f.custom ? (mineCustom.has(f.id) ? " · yours" : " · school") : ""}{!f.custom && mineEdits[f.id]?.steps ? " · edited" : !f.custom && f.edited ? " · school edit" : ""}{!f.custom && !f.stepsEdited && AIRCRAFT_PROFILES.some((p) => p.steps[f.id]) ? " · per-airplane" : ""}{f.hidden ? " · hidden from students" : ""}</small>
                </span>
                <span className="chev" aria-hidden="true">›</span>
              </button>
            ))}
          </section>
        );
      })}
      {open && <EditFlow f={open === "new" ? null : open} mine={open !== "new" && (mineCustom.has(open.id) || !!mineEdits[open.id])} onClose={() => setOpen(null)} />}
    </>
  );
}

function PlaceCard() {
  const p = myPlace();
  const [v, setV] = useState(p);
  const [startOpen] = useState(!p.apt); // stays open while you fill it in
  const set = (k: keyof typeof p) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: k === "apt" ? e.target.value.toUpperCase() : e.target.value });
  const save = () => saveProfile({ flowPlace: { apt: v.apt?.trim() || undefined, tower: v.tower?.trim() || undefined, tpa: v.tpa?.trim() || undefined, rwy: v.rwy?.trim() || undefined } });
  return (
    <details className="fold" open={startOpen}>
      <summary><span className="ft">Home airport</span><span className="small muted">{p.apt ? [p.apt, p.tower, p.tpa && `TPA ${p.tpa}`, p.rwy && `RWY ${p.rwy}`].filter(Boolean).join(" · ") : "fills in pattern altitude, tower and runway"}</span></summary>
      <div className="fb fields">
        <label className="f">Airport<input value={v.apt ?? ""} placeholder="KOGD" onChange={set("apt")} onBlur={save} /></label>
        <label className="f">Tower / CTAF name<input value={v.tower ?? ""} placeholder="Ogden Tower" onChange={set("tower")} onBlur={save} /></label>
        <label className="f">Pattern altitude<input inputMode="numeric" value={v.tpa ?? ""} placeholder="5,400" onChange={set("tpa")} onBlur={save} /></label>
        <label className="f">Usual runway<input value={v.rwy ?? ""} placeholder="3" onChange={set("rwy")} onBlur={save} /></label>
      </div>
    </details>
  );
}

function EditFlow({ f, mine, onClose }: { f: Row | null; mine: boolean; onClose: () => void }) {
  const toast = useToast();
  const isNew = !f;
  const custom = isNew || !!f?.custom;
  const original = f && !f.custom ? FLOWS.find((x) => x.id === f.id) : undefined;
  const [name, setName] = useState(f?.name ?? "");
  const [group, setGroup] = useState<Flow["group"]>(f?.group ?? "Maneuvers");
  const [steps, setSteps] = useState((f?.steps ?? []).join("\n"));
  const [tags, setTags] = useState((f?.tags ?? []).join(", "));
  const list = steps.split("\n").map((x) => x.trim()).filter(Boolean);
  const planes = planesWithProfiles(myPlanes());
  const [planeName, setPlaneName] = useState(planes[0]?.name ?? "");
  const plane = planes.find((p) => p.name === planeName) ?? null;
  const versions = original ? AIRCRAFT_PROFILES.filter((p) => p.steps[original.id]).map((p) => p.name) : [];
  const changed = !!original && list.join("\n") !== original.steps.join("\n");
  const shown = original && !changed ? stepsFor(original, plane).steps : list;
  const save = () => {
    if (!name.trim() || !list.length) return toast("Give it a name and at least one step");
    if (custom) {
      saveCustomFlow({ id: f?.id ?? newFlowId(), name: name.trim(), group, steps: list, tags: tags.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean) });
    } else if (original) {
      const sameSteps = list.join("\n") === original.steps.join("\n");
      const cur = getProfile()?.flowEdits?.[original.id];
      editFlow(original.id, { ...cur, name: name.trim() !== original.name ? name.trim() : undefined, steps: sameSteps ? undefined : list });
    }
    toast("Saved");
    onClose();
  };
  return (
    <Modal title={isNew ? "New flow" : "Edit flow"} onClose={onClose}>
      <div className="fields">
        <label className="f full">Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ogden departure" /></label>
        {custom && (
          <label className="f full">Group
            <select value={group} onChange={(e) => setGroup(e.target.value as Flow["group"])}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
          </label>
        )}
        <label className="f full">Steps <small className="muted">one per line</small>
          <textarea rows={Math.min(14, Math.max(6, list.length + 2))} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={"Climb at {Vy}, trim.\nRadio call to {tower}."} />
        </label>
        {custom && <label className="f full">Suggest it for lessons mentioning <small className="muted">comma-separated</small><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="departure, towered" /></label>}
      </div>
      {versions.length > 0 && (
        <div className="small muted">{changed ? "Your steps replace the airplane versions for every airplane." : `Students flying the ${versions.join(", ")} get that airplane's version (from its checklist and POH). Edit the steps here to use yours for every airplane instead.`}</div>
      )}
      {list.length > 0 && (
        <details className="fold sub">
          <summary><span className="ft small">Preview</span></summary>
          <div className="fb">
            {planes.length > 0 && (
              <select value={planeName} onChange={(e) => setPlaneName(e.target.value)} aria-label="Preview for airplane">
                {planes.map((p) => <option key={p.name}>{p.name}</option>)}
                <option value="">General (no airplane)</option>
              </select>
            )}
            <ol className="small cf-preview">{shown.map((x, i) => <li key={i}>{fill(x, plane, myPlace())}</li>)}</ol>
          </div>
        </details>
      )}
      <div className="row">
        {custom && !isNew && mine && <button className="btn danger sm" onClick={() => { removeCustomFlow(f!.id); toast("Deleted"); onClose(); }}>Delete</button>}
        {!custom && original && (
          <button className="btn sm" onClick={() => { const cur = getProfile()?.flowEdits?.[original.id]; editFlow(original.id, { ...cur, hidden: !f?.hidden || undefined }); toast(f?.hidden ? "Students see it again" : "Hidden from students"); onClose(); }}>{f?.hidden ? "Show to students" : "Hide from students"}</button>
        )}
        {!custom && original && mine && <button className="btn sm" onClick={() => { editFlow(original.id, null); toast("Back to the default"); onClose(); }}>Use the default</button>}
        <span className="spacer" />
        <button className="btn primary" onClick={save}>Save</button>
      </div>
    </Modal>
  );
}
