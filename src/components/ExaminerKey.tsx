// Settings → Examiner names (private): which real examiner each mock-bank code stands for.
// Saved in your own synced profile; students and other CFIs only ever see "Examiner A".
import { useMemo } from "react";
import { BANKS, useFullBank } from "../lib/banks";
import { EXAMINER_CODES } from "../lib/examiners";
import { saveProfile, useProfile } from "../lib/profile";

export default function ExaminerKey() {
  const profile = useProfile();
  const names = profile?.examinerNames ?? {};
  // Which banks each code appears in, and how many questions are on that examiner's gouge.
  const banks = Object.keys(BANKS);
  const full = banks.map((id) => [id, useFullBank(id)] as const); // eslint-disable-line react-hooks/rules-of-hooks
  const info = useMemo(() => Object.fromEntries(EXAMINER_CODES.map((c) => {
    const inBanks = banks.filter((id) => BANKS[id].examiners.includes(c)).map((id) => BANKS[id].short);
    const n = full.reduce((a, [, b]) => a + (b?.sections.reduce((x, s) => x + s.qs.filter((q) => q[4]?.[c]).length, 0) ?? 0), 0);
    return [c, { inBanks, n }];
  })), [full.map(([, b]) => !!b).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (c: string, v: string) => saveProfile({ examinerNames: { ...names, [c]: v } });
  return (
    <section className="card">
      <h3>Examiner names (private)</h3>
      <div className="small muted">The mock checkride banks call examiners A, B, C and D so no real names are in the app. Type who each one is: only you see the names. Students and other instructors see "Examiner A".</div>
      <div className="fields">
        {EXAMINER_CODES.filter((c) => info[c]?.inBanks.length).map((c) => (
          <label key={c} className="f">
            Examiner {c} <span className="muted" style={{ fontWeight: 400 }}>· {info[c].inBanks.join(", ")}{info[c].n ? ` · ${info[c].n} questions` : ""}</span>
            <input value={names[c] ?? ""} placeholder={`Examiner ${c}`} onChange={(e) => set(c, e.target.value)} />
          </label>
        ))}
      </div>
    </section>
  );
}
