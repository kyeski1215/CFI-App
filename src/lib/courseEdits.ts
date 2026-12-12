// Adding your own sections and topics to the video course. Saved in your synced profile; the pack owner's
// additions go to the school's CFIs with the pack, and everyone's go to their own students on their card.
import { outlineWith, type CourseEdits } from "../data/videoOutline";
import { activePack } from "./pack";
import { getProfile, saveProfile } from "./profile";
import { newId } from "./store";

const PREFIX: Record<string, string> = { Private: "ppl", Instrument: "ifr", Commercial: "cpl", "Multi-Engine": "me", CFI: "cfi", CFII: "cfii" };

export const ownCourseEdits = (rating: string): CourseEdits => getProfile()?.courseEdits?.[rating] ?? {};
const packCourseEdits = (rating: string): CourseEdits | undefined => activePack()?.courseEdits?.[rating];
/** The outline you see: built-in, plus your school pack's additions, plus your own. */
export const myOutline = (rating: string) => outlineWith(rating, packCourseEdits(rating), ownCourseEdits(rating));
/** Pack additions + your own, as one set to put on a student's card. */
export function mergedCourseEdits(rating: string): CourseEdits | undefined {
  const a = packCourseEdits(rating), b = ownCourseEdits(rating);
  if (!a && !b.sections?.length && !Object.keys(b.topics ?? {}).length && !b.hidden?.length) return undefined;
  const topics: Record<string, { key: string; name: string }[]> = { ...(a?.topics ?? {}) };
  for (const [k, v] of Object.entries(b.topics ?? {})) topics[k] = [...(topics[k] ?? []), ...v];
  return { sections: [...(a?.sections ?? []), ...(b.sections ?? [])], topics, hidden: [...(a?.hidden ?? []), ...(b.hidden ?? [])] };
}
/** True for a section or topic you added yourself (so you can rename or remove it). */
export function isMine(rating: string, key: string) {
  const e = ownCourseEdits(rating);
  return !!e.sections?.some((s) => s.key === key) || Object.values(e.topics ?? {}).some((ts) => ts.some((t) => t.key === key));
}

function save(rating: string, next: CourseEdits) {
  saveProfile({ courseEdits: { ...(getProfile()?.courseEdits ?? {}), [rating]: next } });
}
export function addSection(rating: string, name: string) {
  const e = ownCourseEdits(rating);
  save(rating, { ...e, sections: [...(e.sections ?? []), { key: `${PREFIX[rating] ?? "x"}.c-${newId()}`, name: name.trim() }] });
}
export function addTopic(rating: string, sectionKey: string, name: string) {
  const e = ownCourseEdits(rating);
  const list = e.topics?.[sectionKey] ?? [];
  save(rating, { ...e, topics: { ...(e.topics ?? {}), [sectionKey]: [...list, { key: `${sectionKey}.c-${newId()}`, name: name.trim() }] } });
}
/** Remove a built-in topic or section from your course (and your students'). It can be put back. */
export function hideKey(rating: string, key: string) {
  const e = ownCourseEdits(rating);
  if (!e.hidden?.includes(key)) save(rating, { ...e, hidden: [...(e.hidden ?? []), key] });
}
export function unhideKey(rating: string, key: string) {
  const e = ownCourseEdits(rating);
  save(rating, { ...e, hidden: (e.hidden ?? []).filter((k) => k !== key) });
}
/** Built-in topics and sections you removed, with their names, so they can be put back. */
export function removedFor(rating: string): { key: string; name: string; section?: string }[] {
  const base = outlineWith(rating, packCourseEdits(rating), { ...ownCourseEdits(rating), hidden: [] });
  const out: { key: string; name: string; section?: string }[] = [];
  for (const k of ownCourseEdits(rating).hidden ?? []) {
    const sec = base?.sections.find((s) => s.key === k);
    if (sec) { out.push({ key: k, name: sec.name }); continue; }
    for (const s of base?.sections ?? []) { const t = s.topics.find((x) => x.key === k); if (t) out.push({ key: k, name: t.name, section: s.name }); }
  }
  return out;
}
export function renameCustom(rating: string, key: string, name: string) {
  const e = ownCourseEdits(rating);
  save(rating, {
    ...e,
    sections: (e.sections ?? []).map((s) => (s.key === key ? { ...s, name } : s)),
    topics: Object.fromEntries(Object.entries(e.topics ?? {}).map(([k, ts]) => [k, ts.map((t) => (t.key === key ? { ...t, name } : t))])),
  });
}
export function removeCustom(rating: string, key: string) {
  const e = ownCourseEdits(rating);
  const topics = Object.fromEntries(Object.entries(e.topics ?? {}).filter(([k]) => k !== key).map(([k, ts]) => [k, ts.filter((t) => t.key !== key)]));
  save(rating, { ...e, sections: (e.sections ?? []).filter((s) => s.key !== key), topics });
}
/** Put your course edits for a rating back to an earlier copy (for Undo). */
export function restoreCourseEdits(rating: string, snapshot: CourseEdits) { save(rating, snapshot); }
export { myOutline as outlineForMe };
