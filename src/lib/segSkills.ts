// Which skill a notes section is about, so rating a section (Satisfactory / Work on / Unsatisfactory)
// feeds the same strengths / needs-work tracking the old skill list did.
import type { LogEntry, NoteSeg } from "./types";

export type SegRating = "S" | "W" | "U";
export const SEG_RATING_LABEL: Record<SegRating, string> = { S: "Satisfactory", W: "Work on", U: "Unsatisfactory" };

const MAP: Record<string, string> = {
  // private-style flights
  // Only sections that are one specific skill map to it. Phases of flight (Engine start, Departure · Class D,
  // Arrival, Shutdown…) cover many things, so they count as themselves and never pull in another skill's
  // coaching tip (a departure note about bugging altitude isn't about radio calls).
  Preflight: "Preflight", Taxi: "Taxi", "Run-up": "Run-up", Takeoff: "Normal takeoff",
  "Slow flight": "Slow flight", Stalls: "Stalls", "Steep turns": "Steep turns", "Ground reference": "Ground reference",
  Emergencies: "Emergency procedures", "Engine failure": "Emergency procedures", "Emergency descent": "Emergency descent",
  "Hood work": "Basic instrument flying",
  Pattern: "Traffic pattern", "Approach & landing": "Normal landing", Landing: "Normal landing",
  // instrument flights
  Clearance: "Clearances & copying", "Departure procedure": "Departure procedures",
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
  // Once any section is rated, the sections are the whole story for this lesson (this also drops stale
  // ratings from an older section-to-skill mapping). Lessons rated the old way keep their ratings.
  const out = segs.some((g) => g.r) ? {} : { ...(existing ?? {}) };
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
