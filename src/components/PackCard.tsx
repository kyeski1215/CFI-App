// Settings → School starter pack. The owner publishes it; members see that they're using it.
import { useRef, useState } from "react";
import { activePack, type SchoolPack } from "../lib/pack";
import { ownPplEdits } from "../lib/ppl";
import { saveProfile, useProfile } from "../lib/profile";
import { fmtDate } from "../lib/store";
import { PACK_ID, publishPack, useSharedLibrary } from "../lib/sync";
import { useToast } from "./ui";

export default function PackCard() {
  const lib = useSharedLibrary();
  const pack = activePack();
  const profile = useProfile();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  if (!lib.isOwner) {
    if (!pack) return null;
    return (
      <section className="card">
        <h3>{pack.name} starter pack</h3>
        <div className="small">You're using the {pack.name} starter pack{pack.publishedAt ? `, updated ${fmtDate(pack.publishedAt.slice(0, 10))}` : ""}: its syllabi, checklists, mock banks, fleet, airports and videos.</div>
        <div className="small muted">Anything you change (syllabus wording, your own videos, aircraft, note sections) stays yours and sits on top of the pack. Updates from the pack's owner arrive automatically.</div>
      </section>
    );
  }

  const share = profile?.packShareNames ?? true;
  const run = async (p: SchoolPack, msg: string) => {
    setBusy(true);
    try { await publishPack(p); toast(msg); } catch (e) { toast(e instanceof Error ? e.message : "Couldn't publish"); } finally { setBusy(false); }
  };
  const withMine = (p: SchoolPack): SchoolPack => ({
    ...p,
    id: PACK_ID,
    edits: ownPplEdits(),
    examinerNames: share ? profile?.examinerNames : undefined,
    courseEdits: profile?.courseEdits,
    flowEdits: profile?.flowEdits,
    customFlows: profile?.customFlows,
    flowPlace: profile?.flowPlace,
    airports: profile?.airports ?? p.airports,
    publishedAt: new Date().toISOString(),
    v: (p.v ?? 0) + 1,
  });

  return (
    <section className="card">
      <h3>Blitz starter pack</h3>
      <div className="small muted">CFIs on your Blitz access list (and the students they share with) get this pack: your syllabi and checklists, the mock banks with local questions and gouges, tails, airports, and your syllabus wording edits. Your fleet and shared videos already go to them. They can add their own on top; only you change the pack.</div>
      <div className="small">{pack ? <>Published{pack.publishedAt ? ` ${fmtDate(pack.publishedAt.slice(0, 10))}` : ""}{pack.v ? ` · version ${pack.v}` : ""}</> : "Not published yet. Upload the pack file to start."}</div>
      <label className="check" style={{ borderBottom: 0, padding: 0 }}>
        <input type="checkbox" checked={share} onChange={(e) => saveProfile({ packShareNames: e.target.checked })} />
        <span className="ct"><span>Share my examiner names with Blitz CFIs</span><small>Off: they see "Examiner A". Students never see the names either way.</small></span>
      </label>
      <div className="row">
        {pack && <button className="btn primary sm" disabled={busy} onClick={() => run(withMine(pack), "Pack published")}>Publish my latest changes</button>}
        <button className="btn sm" disabled={busy} onClick={() => fileRef.current?.click()}>{pack ? "Replace with a pack file" : "Upload pack file"}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const p = JSON.parse(await f.text()) as SchoolPack;
            if (!p.files || !p.name) throw new Error("That isn't a pack file.");
            await run(withMine(p), "Pack uploaded and published");
          } catch (err) { toast(err instanceof Error ? err.message : "Couldn't read that file"); }
        }} />
      </div>
    </section>
  );
}
