// A student types the code from their instructor to link their account to their training page.
import { useState } from "react";
import { claimInviteCode } from "../lib/sync";
import { celebrate } from "./Celebrate";

export default function JoinCode({ compact }: { compact?: boolean }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (
    <form className="fields" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true); setMsg("");
      try { await claimInviteCode(clean); celebrate("You're in", "Your training page is ready", "✈️"); setCode(""); }
      catch (err) { setMsg(err instanceof Error ? err.message : String(err)); }
      finally { setBusy(false); }
    }}>
      {!compact && <p className="full" style={{ margin: 0 }}>Type the code your instructor gave you:</p>}
      <div className="full codebox">
        <input aria-label="Code from your instructor" placeholder="ABC-123" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8}
          value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn primary" disabled={busy || clean.length !== 6}>{busy ? "Joining…" : "Join"}</button>
      </div>
      {msg && <div className="full small" style={{ color: "var(--warn)" }}>{msg}</div>}
    </form>
  );
}
