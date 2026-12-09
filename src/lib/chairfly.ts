// Chair fly: the flows students rehearse at home, your edits to them (and your school pack's), the
// airplane and airport details that fill them in, and the flows you assign from a debrief.
import { FLOWS, type Flow } from "../data/flows";
import { activePack } from "./pack";
import { getProfile, saveProfile } from "./profile";
import { all, newId, type BaseRec } from "./store";

export type FlowEdit = { name?: string; steps?: string[]; hidden?: boolean };
export interface FlowSet { edits?: Record<string, FlowEdit>; custom?: Flow[] }
/** Your home airport, for {home}, {tower}, {tpa} and {rwy} in a flow. */
export interface FlowPlace { apt?: string; tower?: string; tpa?: string; rwy?: string }
export interface Plane { name: string; tails: string[]; vspeeds: Record<string, string> }
export interface ChairAssign { id: string; flow: string; note?: string; date: string; lesson?: string }

export const GROUPS: Flow["group"][] = ["Before flight", "Takeoff & landing", "Maneuvers", "Emergencies", "Instrument", "Commercial"];

/** Pack edits, then yours on top. Custom flows from both. */
export function myFlowSet(): FlowSet {
  const p = activePack(), me = getProfile();
  const custom = new Map<string, Flow>();
  for (const f of [...(p?.customFlows ?? []), ...(me?.customFlows ?? [])]) custom.set(f.id, f);
  const edits: Record<string, FlowEdit> = { ...(p?.flowEdits ?? {}) };
  for (const [k, v] of Object.entries(me?.flowEdits ?? {})) edits[k] = { ...edits[k], ...v };
  return { edits, custom: [...custom.values()] };
}
export const myPlace = (): FlowPlace => ({ ...(activePack()?.flowPlace ?? {}), ...(getProfile()?.flowPlace ?? {}) });

/** All flows with edits applied (hidden ones left out unless asked for). */
export function resolveFlows(set?: FlowSet, withHidden = false): (Flow & { custom?: boolean; edited?: boolean; hidden?: boolean })[] {
  const out = [...FLOWS, ...(set?.custom ?? []).map((f) => ({ ...f, custom: true }))].map((f) => {
    const e = set?.edits?.[f.id];
    return e ? { ...f, name: e.name || f.name, steps: e.steps?.length ? e.steps : f.steps, edited: !!(e.name || e.steps?.length), hidden: !!e.hidden } : f;
  });
  return withHidden ? out : out.filter((f) => !("hidden" in f && f.hidden));
}

/* ---- editing (your profile) ---- */
export function editFlow(id: string, e: FlowEdit | null) {
  const cur = { ...(getProfile()?.flowEdits ?? {}) };
  if (e) cur[id] = e; else delete cur[id];
  saveProfile({ flowEdits: cur });
}
export function saveCustomFlow(f: Flow) {
  const list = (getProfile()?.customFlows ?? []).filter((x) => x.id !== f.id);
  saveProfile({ customFlows: [...list, f] });
}
export function removeCustomFlow(id: string) {
  saveProfile({ customFlows: (getProfile()?.customFlows ?? []).filter((x) => x.id !== id) });
}
export const newFlowId = () => "c-" + newId();

/* ---- filling in a flow ---- */
const SPEED: Record<string, string> = { Vr: "Vr", Vx: "Vx", Vy: "Vy", Va: "Va", Vfe: "Vfe", Vno: "Vno", Vne: "Vne", Vso: "Vso", Vs1: "Vs1", glide: "Best glide", approach: "Approach" };
/** What each placeholder means, for the editor's help text. */
export const PLACEHOLDERS: [string, string][] = [
  ["{Vr} {Vx} {Vy} {Va} {Vfe} {Vso} {glide} {approach}", "the airplane's V-speeds from Aircraft"],
  ["{tail}", "the tail number"],
  ["{home} {tower} {tpa} {rwy}", "your home airport, tower name, pattern altitude and usual runway"],
];
/** Replace {Vy}, {home}… with the airplane's and airport's numbers; unknown ones read as plain words. */
export function fill(step: string, plane?: Plane | null, place?: FlowPlace, tail?: string) {
  return step.replace(/\{(\w+)\}/g, (m, k: string) => {
    if (k in SPEED) {
      const v = plane?.vspeeds?.[SPEED[k]]?.trim();
      const label = k === "glide" ? "best glide" : k === "approach" ? "approach speed" : k;
      return v ? `${label} (${/\d$/.test(v) ? v + " kt" : v})` : label;
    }
    if (k === "tail") return tail || plane?.tails[0] || "your tail number";
    if (k === "home") return place?.apt || "the airport";
    if (k === "tower") return place?.tower || (place?.apt ? `${place.apt} Tower` : "Tower");
    if (k === "tpa") return place?.tpa ? `${place.tpa} ft` : "pattern altitude";
    if (k === "rwy") return place?.rwy ? `runway ${place.rwy}` : "the runway";
    return m;
  });
}

/** Flows that fit a flagged part of a flight (e.g. "Steep turns", "Approach & landing 2"). */
export function flowsForSection(label: string, flows: Flow[], max = 2): Flow[] {
  const t = label.toLowerCase().replace(/\d+/g, "");
  const extra = /landing|pattern/.test(t) ? " pattern landing" : /taxi/.test(t) ? " taxi" : /run-?up/.test(t) ? " run-up" : /engine start|pre-taxi/.test(t) ? " start" : "";
  const text = t + extra;
  // A flow named for that part wins; a landing section means the pattern flow, not the takeoff.
  const best = (f: Flow) => (text.includes(f.name.toLowerCase()) ? 2 : 0) + (/landing/.test(t) && f.id === "pattern" ? 3 : 0) + (/crosswind/.test(t) && f.id === "crosswind-landing" ? 3 : 0);
  return flows.map((f) => ({ f, n: f.tags.filter((k) => text.includes(k)).length + best(f) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, max).map((x) => x.f);
}

/** Has the student run this flow since it was assigned? (count of runs on or after the date) */
export function runsSince(log: Record<string, string[]> | undefined, flow: string, date: string) {
  return (log?.[flow] ?? []).filter((t) => t.slice(0, 10) >= date).length;
}
export const newAssign = (flow: string, date: string, note?: string, lesson?: string): ChairAssign => ({ id: newId(), flow, date, note: note?.trim() || undefined, lesson });

/** Your aircraft plus the school fleet, with tails and V-speeds, for filling in flows on the student's side. */
export function myPlanes(): Plane[] {
  type A = { name: string; tails?: string; vspeeds?: Record<string, string> };
  let fleet: A[] = [];
  try { fleet = JSON.parse(localStorage.getItem("cfi.v1.fleet") ?? "[]"); } catch { /* ignore */ }
  const mine = all<BaseRec & A>("aircraft");
  const seen = new Set<string>();
  const out: Plane[] = [];
  for (const a of [...mine, ...fleet]) {
    if (!a?.name || seen.has(a.name)) continue;
    seen.add(a.name);
    const vs = Object.fromEntries(Object.entries(a.vspeeds ?? {}).filter(([, v]) => v?.trim()));
    out.push({ name: a.name, tails: (a.tails ?? "").split(/[\s,]+/).map((t) => t.toUpperCase()).filter(Boolean), vspeeds: vs });
  }
  return out;
}
/** The airplane a student most likely flies: one whose tail they flew last, or whose name matches their aircraft. */
export function guessPlane(planes: Plane[], lastTail?: string, aircraft?: string) {
  const t = (lastTail ?? "").toUpperCase();
  return planes.find((p) => t && p.tails.includes(t)) ?? planes.find((p) => aircraft && p.name.toLowerCase().includes(aircraft.toLowerCase())) ?? planes[0] ?? null;
}
