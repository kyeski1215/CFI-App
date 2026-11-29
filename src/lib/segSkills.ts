// Which skill a notes section is about, so rating a section (Satisfactory / Work on / Unsatisfactory)
// feeds the same strengths / needs-work tracking the old skill list did.
import type { LogEntry, NoteSeg } from "./types";

export type SegRating = "S" | "W" | "U";
export const SEG_RATING_LABEL: Record<SegRating, string> = { S: "Satisfactory", W: "Work on", U: "Unsatisfactory" };

const MAP: Record<string, string> = {
  // private-style flights
  Preflight: "Preflight", "Engine start": "Checklist usage", Taxi: "Taxi", "Run-up": "Run-up", Takeoff: "Normal takeoff",
  "Departure · Class D": "Towered radio calls", "Departure · untowered": "Untowered radio calls",
  "Slow flight": "Slow flight", Stalls: "Stalls", "Steep turns": "Steep turns", "Ground reference": "Ground reference",
  Emergencies: "Emergency procedures", Navigation: "Navigation", Airwork: "Airwork",
  "Arrival · Class D": "Towered radio calls · Pattern", "Arrival · untowered": "Untowered radio calls · Pattern",
  Pattern: "Traffic pattern", "Approach & landing": "Normal landing", Landing: "Normal landing", Shutdown: "Checklist usage",
  // instrument flights
  Clearance: "Clearances & copying", "Departure procedure": "Departure procedures", "En route": "Intercepting & tracking courses",
  Holding: "Holding (entries & timing)", "Unusual attitudes": "Unusual attitude recovery", "Partial panel": "Partial panel",
  "Lost comms": "Lost communications", "Missed approach": "Missed approaches", "Circle to land": "Circling approaches",
};
const APPROACH: Record<string, string> = { ILS: "ILS approaches", LOC: "LOC approaches", RNAV: "RNAV/GPS (LPV, LNAV) approaches", VOR: "VOR approaches" };

/** The skill a section is about, or null for "Overall" and the like. */
export function segSkill(g: Pick<NoteSeg, "label" | "ap">): string | null {
  const label = g.label.trim();
  if (!label || /^(overall|notes|general)$/i.test(label)) return null;
  const ap = label.match(/^Approach \d+(?:\s*[–-]\s*([A-Z]+))?/);
  if (ap && !/^Approach & landing/.test(label)) return APPROACH[g.ap?.type ?? ap[1] ?? ""] ?? "Instrument approaches";
  const base = label.replace(/\s+\d+$/, "");
  return MAP[base] ?? label;
}

const RANK: Record<SegRating, number> = { S: 1, W: 2, U: 3 };
/**
 * The lesson's skill ratings with the sections' ratings folded in. Skills that come from a section are
 * replaced (so clearing a section's rating clears the skill); ratings from older lessons stay. When two
 * sections map to the same skill (Approach & landing 1 and 2), the weaker rating wins.
 */
export function ratingsWithSegs(existing: LogEntry["ratings"], segs: NoteSeg[]): LogEntry["ratings"] {
  const out = { ...(existing ?? {}) };
  const worst: Record<string, SegRating> = {};
  for (const g of segs) {
    const k = segSkill(g);
    if (!k) continue;
    delete out[k];
    if (g.r && (!worst[k] || RANK[g.r] > RANK[worst[k]])) worst[k] = g.r;
  }
  for (const [k, r] of Object.entries(worst)) out[k] = r === "S" ? "good" : "work";
  return Object.keys(out).length ? out : undefined;
}
