// Airplane-specific chair-fly flows. Each profile's speeds and steps come from that airplane's checklist
// and POH. They are school content, so they ship in the school pack ("aircraft-profiles"), not in the app.
// A flow without a version here uses the general one in flows.ts, with this airplane's speeds filled in.
// An instructor's own edit to a flow (Resources → Chair fly) still wins over these.
import { packFile } from "../lib/pack";

/** A control on the panel photo. box is [left, top, width, height] in % of the photo. */
export interface PanelSpot { id: string; label: string; what: string; box: [number, number, number, number]; /** Regex source: step text that means this control. */ keys: string }
/** A photo of the airplane's panel with its controls marked, for chair flying and "find it" practice. */
export interface Panel { img: string; spots: PanelSpot[] }

export interface AircraftProfile {
  id: string;
  /** Carbureted or fuel-injected: decides carb heat vs fuel pump/alternate air in the general flows. */
  fuel?: "carb" | "injected";
  name: string;
  /** Tail numbers that mean this profile. */
  tails: string[];
  /** Regular expression (source) matched against an aircraft's name. */
  match: string;
  /** Where the numbers come from, shown to the student. */
  source: string;
  vspeeds: Record<string, string>;
  steps: Record<string, string[]>;
  panel?: Panel;
}

export const AIRCRAFT_PROFILES: AircraftProfile[] = packFile<AircraftProfile[]>("aircraft-profiles", []);

const test = (p: AircraftProfile, name: string) => {
  try { return new RegExp(p.match, "i").test(name); } catch { return false; }
};
/** The profile for an airplane, by tail number or by name. */
export function profileFor(name?: string, tails: string[] = []): AircraftProfile | undefined {
  const t = tails.map((x) => x.toUpperCase());
  return AIRCRAFT_PROFILES.find((p) => p.tails.some((x) => t.includes(x))) ?? (name ? AIRCRAFT_PROFILES.find((p) => test(p, name)) : undefined);
}
