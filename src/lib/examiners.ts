// Examiner styles in the mock checkride banks are stored as codes (A, B, C, D) so no real names ship in
// the public app. Your own key ("A" is …) lives in your synced profile, which only your account can read:
// you see the names, students and other CFIs see "Examiner A".
import { getProfile } from "./profile";
import { activePack } from "./pack";

export const EXAMINER_CODES = ["A", "B", "C", "D"];
const names = (): Record<string, string> => ({ ...(activePack()?.examinerNames ?? {}), ...(getProfile()?.examinerNames ?? {}) });
const isCode = (v: string) => /^[A-Z]$/.test(v);

/** "Mike" for you if you've set it, otherwise "Examiner B". Anything that isn't a code is shown as typed. */
export function examinerName(v?: string) {
  if (!v) return "";
  if (!isCode(v)) return v;
  return names()[v]?.trim() || `Examiner ${v}`;
}
/** A code for a stored value: older mocks saved the name itself, which maps back through your key. */
export function examinerCode(v?: string) {
  if (!v || isCode(v)) return v ?? "";
  const hit = Object.entries(names()).find(([, n]) => n?.trim().toLowerCase() === v.trim().toLowerCase());
  return hit ? hit[0] : v;
}
/** Question and intro text with {A} tokens filled in. */
export const exText = (s?: string) => (s ?? "").replace(/\{([A-Z])\}/g, (_, c: string) => examinerName(c));
