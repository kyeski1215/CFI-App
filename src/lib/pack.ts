// School starter packs. The app ships generic content; a school pack (today: Blitz Aviation) replaces it
// with the school's own syllabus, checklists, mock banks, tails and airports. The pack lives in the
// database, readable only by the school's members and their students (supabase/blitz-pack.sql), and is
// cached on the device so everything works offline. Only the pack owner can change it; each CFI's own
// edits still sit on top of it.

export interface SchoolPack {
  id: string; // "blitz"
  name: string; // "Blitz Aviation"
  v?: number;
  publishedAt?: string;
  files: Record<string, unknown>; // "ppl-syllabus", "syllabi/ir", "curriculum", "lessons", "banks", "banks-index"
  tails?: string[];
  airports?: string[];
  examinerNames?: Record<string, string>; // shared with members only if the owner turns it on
  edits?: Record<string, unknown>; // the owner's syllabus wording edits
  courseEdits?: Record<string, import("../data/videoOutline").CourseEdits>; // the owner's added course sections/topics
  flowEdits?: Record<string, import("./chairfly").FlowEdit>; // the owner's chair-fly edits
  customFlows?: import("../data/flows").Flow[];
  flowPlace?: import("./chairfly").FlowPlace;
}

const KEY = "cfi.v1.pack";
function read(): SchoolPack | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
}
let current: SchoolPack | null = read();

/** The pack this device is using, or null for the generic app. */
export const activePack = () => current;
/** A data file from the pack, or the app's generic copy. */
export function packFile<T>(name: string, generic: T): T {
  const f = current?.files?.[name];
  return (f ?? generic) as T;
}

/**
 * Called after fetching the pack from the server (null = not a member, or no pack published).
 * The pack's content is read when the app starts, so a change reloads the page once to apply it.
 */
export function applyPack(next: SchoolPack | null) {
  const a = JSON.stringify(current ?? null), b = JSON.stringify(next ?? null);
  if (a === b) return;
  try {
    if (next) localStorage.setItem(KEY, b);
    else localStorage.removeItem(KEY);
  } catch { /* storage full: keep running on the old copy */ return; }
  current = next;
  // Guard against a reload loop if storage silently fails.
  const stamp = String(b.length);
  if (sessionStorage.getItem("cfi.v1.packReload") === stamp) return;
  sessionStorage.setItem("cfi.v1.packReload", stamp);
  location.reload();
}
