// Opened from a password-reset link: the link has already signed you in, so ask for the new password.
import { useState } from "react";
import { changePassword, clearResetFlag, openedFromResetLink, useSync } from "../lib/sync";
import { Modal, useToast } from "./ui";

export default function ResetPrompt() {
  const sync = useSync();
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [closed, setClosed] = useState(false);
  if (closed || !openedFromResetLink() || !sync.session) return null;
  const close = () => { clearResetFlag(); setClosed(true); };
  return (
    <Modal title="Set a new password" onClose={close}>
      <form className="fields" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr("");
        try { await changePassword(pw); toast("Password changed"); close(); } catch (x) { setErr(x instanceof Error ? x.message : String(x)); } finally { setBusy(false); }
      }}>
        <div className="full small">Signed in as <b>{sync.session.user.email}</b>. Choose a new password to use from now on.</div>
        <label className="f full">New password<input autoFocus type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        {err && <div className="full small" style={{ color: "var(--warn)" }}>{err}</div>}
        <div className="row full"><span className="spacer" /><button className="btn primary" disabled={busy}>Save password</button></div>
      </form>
    </Modal>
  );
}
