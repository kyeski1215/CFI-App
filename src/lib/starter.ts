// The "getting started" list you text a brand-new student: what to buy, book and bring.
// You can rewrite it in Settings; {first}, {instructor} and {school} are filled in for each student.
import { getProfile } from "./profile";
import { firstName } from "./studentText";
import type { Student } from "./types";

export const DEFAULT_STARTER = `Hi {first}! Welcome to flight training{school}. Here's what to get as you start:

Book first
• FAA medical: create a MedXPress account, then see an AME (aviation medical examiner). A third class is all you need for private, but get a first class if you're thinking about an airline career. Book early, appointments fill up.
• Student pilot certificate: we'll apply together in IACRA. Make an IACRA account at iacra.faa.gov.
• Proof of citizenship: passport, or birth certificate plus photo ID, for the TSA check.

Gear
• Aviation headset (a passive one is fine to start; noise-cancelling is a nice upgrade)
• iPad mini (or any iPad) with a ForeFlight subscription
• Pilot logbook (paper, or digital in ForeFlight)
• Kneeboard and a couple of pens
• Flight bag
• Non-polarized sunglasses
• Small flashlight with a red light (for night flights)

Study
• Online ground school course for the written test
• The free FAA Pilot's Handbook of Aeronautical Knowledge (faa.gov)

Questions about any of it, just text me. Excited to fly with you!
{instructor}`;

/** The list for one student, with their name and yours filled in. */
export function starterText(s: Student) {
  const p = getProfile();
  const tpl = p?.starterText?.trim() || DEFAULT_STARTER;
  return tpl
    .replace(/\{first\}/g, firstName(s.name) || "there")
    .replace(/\{school\}/g, p?.schoolName?.trim() ? ` at ${p.schoolName.trim()}` : "")
    .replace(/\{instructor\}/g, p?.displayName?.trim() ? `– ${p.displayName.trim()}` : "")
    .replace(/\n+$/, "");
}
