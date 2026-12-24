// The airplanes and their documents (POH, checklists, W&B…) as students see them.
import { all, type BaseRec } from "./store";

export interface PlaneDoc { title: string; url: string; kind: string }
export interface DocPlane {
  name: string;
  tails: string[];
  links: PlaneDoc[];
  vspeeds: Record<string, string>;
  /** Only on airplanes read straight from the school fleet; not sent on the student's card. */
  notes?: string;
  squawks?: { id: string; date: string; tail?: string; text: string; resolved?: boolean }[];
}
type Raw = { name: string; tails?: string; links?: PlaneDoc[]; vspeeds?: Record<string, string>; notes?: string; squawks?: DocPlane["squawks"] };

export const toDocPlane = (a: Raw): DocPlane => ({
  name: a.name,
  tails: (a.tails ?? "").split(/[\s,]+/).map((t) => t.toUpperCase()).filter(Boolean),
  links: (a.links ?? []).filter((l) => l?.url).map((l) => ({ title: l.title || l.kind, url: l.url, kind: l.kind })),
  vspeeds: Object.fromEntries(Object.entries(a.vspeeds ?? {}).filter(([, v]) => v?.trim())),
  notes: a.notes?.trim() || undefined,
  squawks: a.squawks,
});

/** One entry per airplane name; links from both copies, without repeats. The first copy wins on everything else. */
export function mergeDocPlanes(list: DocPlane[]): DocPlane[] {
  const by = new Map<string, DocPlane>();
  for (const p of list) {
    const k = p.name.trim().toLowerCase();
    const had = by.get(k);
    if (!had) { by.set(k, p); continue; }
    by.set(k, {
      ...p, ...had,
      tails: [...new Set([...had.tails, ...p.tails])],
      links: [...had.links, ...p.links.filter((l) => !had.links.some((x) => x.url === l.url))],
      vspeeds: { ...p.vspeeds, ...had.vspeeds },
      notes: had.notes ?? p.notes,
      squawks: had.squawks ?? p.squawks,
    });
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Your aircraft plus the school fleet, for the student's card. Squawks and your notes stay with you. */
export function myDocPlanes(): DocPlane[] | undefined {
  let fleet: Raw[] = [];
  try { fleet = JSON.parse(localStorage.getItem("cfi.v1.fleet") ?? "[]"); } catch { /* ignore */ }
  const out = mergeDocPlanes([...all<BaseRec & Raw>("aircraft"), ...fleet].filter((a) => a?.name).map(toDocPlane))
    .map(({ name, tails, links, vspeeds }) => ({ name, tails, links, vspeeds }))
    .filter((p) => p.links.length || Object.keys(p.vspeeds).length);
  return out.length ? out : undefined;
}

/** The airplane they flew last (by tail), else the one on their profile. */
export function theirPlane(planes: DocPlane[], tail?: string, aircraft?: string) {
  const t = (tail ?? "").toUpperCase(), a = (aircraft ?? "").trim().toLowerCase();
  return planes.find((p) => t && p.tails.includes(t))
    ?? planes.find((p) => a && (p.name.toLowerCase().includes(a) || a.includes(p.name.toLowerCase()) || p.tails.some((x) => a.includes(x.toLowerCase()))));
}
