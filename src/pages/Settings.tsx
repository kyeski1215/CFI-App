import { useRef, useState } from "react";
import { useToast } from "../components/ui";
import { importLegacy } from "../lib/legacy";
import { exportAll, restoreSnapshot, snapshot, useCollection, useSnapshots } from "../lib/store";
import JoinCode from "../components/JoinCode";
import { changePassword, resetWithCode, sendPasswordReset, signIn, signOut, signUp, syncConfigured, syncNow, useSharedLibrary, useSync } from "../lib/sync";
import BlitzAccess from "../components/BlitzAccess";
import SegDefaults from "../components/SegDefaults";
import ExaminerKey from "../components/ExaminerKey";
import PackCard from "../components/PackCard";
import { DEFAULT_STARTER } from "../lib/starter";
import { ACCENTS, setAccent, setLook, setTheme, useAccent, useLook, useTheme, type Look, type ThemeMode } from "../lib/theme";
import { checkForUpdate, forceRefresh } from "../lib/updates";
import { logoFromFile, saveProfile, useProfile } from "../lib/profile";

/** `student` hides the instructor tools (school, syllabus, notes, examiners, backups) on a student's app. */
export default function Settings({ student = false }: { student?: boolean }) {
  const sync = useSync();
  const lib = useSharedLibrary();
  const toast = useToast();
  const students = useCollection("students");
  const rides = useCollection("rides");
  const fileRef = useRef<HTMLInputElement>(null);
  const [legacy, setLegacy] = useState("");
  const accent = useAccent();
  const theme = useTheme();
  const look = useLook();
  const profile = useProfile();
  const logoRef = useRef<HTMLInputElement>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(exportAll(), null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cfi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="page">
      <header className="page-head"><h1>Settings</h1></header>

      {!student && <>
      <section className="card">
        <h3>You & your school</h3>
        <div className="small muted">Students see your name instead of your email, and your school's name and logo on their side.</div>
        <div className="fields">
          <label className="f">Your name<input value={profile?.displayName ?? ""} placeholder="e.g. Alex Morgan" onChange={(e) => saveProfile({ displayName: e.target.value })} /></label>
          <label className="f">School<input value={profile?.schoolName ?? ""} placeholder="e.g. your flight school" onChange={(e) => saveProfile({ schoolName: e.target.value })} /></label>
        </div>
        <div className="row">
          {profile?.logo ? <img src={profile.logo} alt="School logo" className="logoprev" /> : <span className="logoprev empty" aria-hidden="true">Logo</span>}
          <button className="btn sm" onClick={() => logoRef.current?.click()}>{profile?.logo ? "Change logo" : "Add logo"}</button>
          {profile?.logo && <button className="btn sm danger" onClick={() => saveProfile({ logo: undefined })}>Remove</button>}
          <input ref={logoRef} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try { saveProfile({ logo: await logoFromFile(f) }); toast("Logo saved"); } catch (err) { toast(err instanceof Error ? err.message : "Couldn't read that image"); }
          }} />
        </div>
      </section>

      <PackCard />

      <SegDefaults />

      <StarterEditor />

      <ExaminerKey />
      </>}

      {!student && (
        <section className="card">
          <h3>Try the new look</h3>
          <div className="chips kindtabs" role="radiogroup" aria-label="App look">
            {([["classic", "Classic"], ["new", "New look"]] as [Look, string][]).map(([v, label]) => (
              <button key={v} type="button" role="radio" className="chip" aria-checked={look === v} aria-pressed={look === v} onClick={() => setLook(v)}>{label}</button>
            ))}
          </div>
          <div className="small muted">Only changes this device. Your students still see Classic.</div>
        </section>
      )}

      <section className="card">
        <h3>Appearance</h3>
        <div className="chips kindtabs" role="radiogroup" aria-label="Light or dark mode">
          {([["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]] as [ThemeMode, string][]).map(([m, label]) => (
            <button key={m} type="button" role="radio" className="chip" aria-checked={theme === m} aria-pressed={theme === m} onClick={() => setTheme(m)}>{label}</button>
          ))}
        </div>
        <div className="small muted">Automatic follows your phone's light or dark setting.</div>
      </section>

      {look !== "new" && <section className="card">
        <h3>App color</h3>
        <div className="small muted">Buttons, tabs and highlights use this one color.{student ? "" : " Pick your school's color."}</div>
        <div className="swatches" role="radiogroup" aria-label="App color">
          {ACCENTS.map((a) => (
            <button key={a.id} role="radio" aria-checked={accent === a.id} aria-label={a.name} title={a.name} className="swatch"
              style={{ ["--c" as string]: a.light, ["--cd" as string]: a.dark }} onClick={() => setAccent(a.id)} />
          ))}
        </div>
      </section>}

      <section className="card">
        <h3>{student ? "Account" : "Sync across devices"}</h3>
        {!syncConfigured ? (
          <p className="small muted" style={{ margin: 0 }}>
            Sync isn't set up in this build, so everything is saved on this device only. See <b>README → Turn on cloud sync</b>; once
            the Supabase keys are added, sign in here and your data uploads automatically.
          </p>
        ) : sync.session ? (
          <>
            <div className="row">
              <span className={"sync-dot " + sync.status} />
              <span>Signed in as <b>{sync.session.user.email}</b></span>
            </div>
            <div className="small muted">
              {sync.status === "error" ? "Sync error: " + sync.error : sync.status === "offline" ? "Offline — changes will upload when you reconnect." : sync.lastSync ? "Last synced " + new Date(sync.lastSync).toLocaleTimeString() : "Syncing…"}
            </div>
            <div className="row">
              <button className="btn" onClick={() => syncNow()}>Sync now</button>
              <button className="btn" onClick={() => signOut()}>Sign out</button>
            </div>
            <ChangePassword />
            <details className="fold"><summary><span className="ft small">Join an instructor with a code</span></summary><JoinCode compact /></details>
          </>
        ) : (
          <SignIn />
        )}
      </section>

      {!student && <>
      {sync.session && lib.isOwner && <BlitzAccess />}

      <SafetyCopies />

      <section className="card">
        <h3>Backup</h3>
        <p className="small muted" style={{ margin: 0 }}>{students.length} students · {rides.length} mock checkrides on this device.</p>
        <div className="row">
          <button className="btn" onClick={download}>Download backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Restore from file</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const parsed = JSON.parse(await f.text());
              snapshot("Before restoring " + f.name, ["students", "rides", "resources", "lessons", "aircraft"]);
              const r = importLegacy(parsed);
              toast(`Imported ${r.students} records${r.rides ? `, ${r.rides} mocks` : ""}`);
            } catch {
              toast("That file isn't a CFI backup");
            }
            e.target.value = "";
          }} />
        </div>
      </section>

      <section className="card">
        <h3>Import from the old artifacts</h3>
        <p className="small muted" style={{ margin: 0 }}>
          Paste the JSON export of your Student Roster or Mock Checkride Logger artifact. Students are matched by name so mock checkrides link up.
        </p>
        <textarea value={legacy} onChange={(e) => setLegacy(e.target.value)} placeholder='{"students": [...]} or {"rides": {...}}' style={{ minHeight: 100, fontFamily: "var(--f-mono)", fontSize: 13 }} />
        <div className="row">
          <button className="btn primary" disabled={!legacy.trim()} onClick={() => {
            try {
              const parsed = JSON.parse(legacy);
              snapshot("Before importing old artifact data", ["students", "rides"]);
              const r = importLegacy(parsed);
              toast(`Imported ${r.students} students, ${r.rides} mocks`);
              setLegacy("");
            } catch (err) {
              toast(err instanceof Error ? err.message : "Couldn't read that JSON");
            }
          }}>Import</button>
        </div>
      </section>

      </>}

      <section className="card">
        <h3>Install on your phone</h3>
        <p className="small" style={{ margin: 0 }}>
          <b>iPhone / iPad:</b> open this page in Safari → Share → <i>Add to Home Screen</i>.<br />
          <b>Android / Chrome:</b> menu → <i>Install app</i>.<br />
          It opens full-screen and works offline in the airplane.
        </p>
      </section>
      <div className="row">
        <span className="small muted">App version: {__BUILD__}</span>
        <span className="spacer" />
        <button className="btn sm" onClick={async () => {
          const r = await checkForUpdate();
          toast(r === "updating" ? "Updating…" : r === "current" ? "You're on the newest version" : "Updates aren't available in this browser");
        }}>Check for updates</button>
        <button className="btn sm" onClick={() => forceRefresh()} title="Reloads the app files from the web. Your students and logs are not touched.">Force refresh</button>
      </div>
    </div>
  );
}

export function SignIn() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (mode === "forgot") return <ForgotPassword email={email} onBack={() => setMode("in")} />;
  return (
    <form className="fields" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setMsg("");
      try {
        if (mode === "in") await signIn(email, pw);
        else if (!(await signUp(email, pw))) setMsg("Check your email to confirm the account, then sign in.");
      } catch (err) {
        setMsg(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    }}>
      <label className="f full">Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="f full">Password<input type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      {msg && <div className="full small" style={{ color: "var(--warn)" }}>{msg}</div>}
      {mode === "in" && <div className="full"><button type="button" className="linkbtn small" onClick={() => setMode("forgot")}>Forgot password?</button></div>}
      <div className="row full">
        <button type="button" className="btn ghost sm" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Create an account instead" : "I already have an account"}
        </button>
        <span className="spacer" />
        <button className="btn primary" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
      </div>
      <p className="full small muted" style={{ margin: 0 }}>Anything already on this device uploads when you sign in.</p>
    </form>
  );
}

/** Forgot password: send the reset email, then type the code from it and a new password. */
function ForgotPassword({ email: start, onBack }: { email: string; onBack: () => void }) {
  const [email, setEmail] = useState(start);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setMsg("");
    try { await f(); } catch (err) { setMsg(err instanceof Error ? err.message : String(err)); } finally { setBusy(false); }
  };
  return (
    <form className="fields" onSubmit={(e) => {
      e.preventDefault();
      if (!sent) run(async () => { await sendPasswordReset(email); setSent(true); });
      else run(() => resetWithCode(email, code, pw));
    }}>
      <div className="full"><b>Reset your password</b></div>
      <label className="f full">Email<input type="email" autoComplete="email" required value={email} disabled={sent} onChange={(e) => setEmail(e.target.value)} /></label>
      {sent && (
        <>
          <div className="full small">Check your email. Type the 6-digit code from it here with a new password, or tap the link in the email and set the new password there.</div>
          <label className="f">Code from the email<input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ""))} /></label>
          <label className="f">New password<input type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        </>
      )}
      {msg && <div className="full small" style={{ color: "var(--warn)" }}>{msg}</div>}
      <div className="row full">
        <button type="button" className="btn ghost sm" onClick={onBack}>Back to sign in</button>
        <span className="spacer" />
        {sent && <button type="button" className="btn sm" disabled={busy} onClick={() => run(() => sendPasswordReset(email))}>Send again</button>}
        <button className="btn primary" disabled={busy}>{sent ? "Set new password" : "Send reset email"}</button>
      </div>
    </form>
  );
}

/** Signed in: set a new password. */
function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  if (!open) return <div><button className="linkbtn small" onClick={() => setOpen(true)}>Change password</button></div>;
  return (
    <form className="row" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      try { await changePassword(pw); toast("Password changed"); setOpen(false); setPw(""); } catch (err) { toast(err instanceof Error ? err.message : "Couldn't change it"); } finally { setBusy(false); }
    }}>
      <input type="password" autoComplete="new-password" minLength={8} required placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} style={{ flex: 1 }} />
      <button className="btn primary sm" disabled={busy}>Save</button>
      <button type="button" className="btn sm" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}

function SafetyCopies() {
  const snaps = useSnapshots();
  const toast = useToast();
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <section className="card">
      <h3>Safety copies</h3>
      <p className="small muted" style={{ margin: 0 }}>
        The app saves a copy before big changes (imports, cleanups, restores, deleting a student or aircraft). Restoring puts things back exactly as they were at that moment, on every device.
      </p>
      {snaps.length === 0 && <div className="small muted">No safety copies yet.</div>}
      {snaps.map((x) => (
        <div key={x.id} className="memberrow">
          <span className="ct" style={{ display: "flex", flexDirection: "column" }}>
            <span className="small" style={{ fontWeight: 600 }}>{x.label}</span>
            <span className="small muted">{new Date(x.at).toLocaleString()}</span>
          </span>
          <span className="spacer" />
          {confirm === x.id ? (
            <>
              <button className="btn danger sm" onClick={() => { restoreSnapshot(x.id); setConfirm(null); toast("Restored"); }}>Restore</button>
              <button className="btn sm" onClick={() => setConfirm(null)}>Cancel</button>
            </>
          ) : <button className="btn sm" onClick={() => setConfirm(x.id)}>Restore</button>}
        </div>
      ))}
    </section>
  );
}


/** Settings → Getting started list: what new students are told to get. */
function StarterEditor() {
  const profile = useProfile();
  const [v, setV] = useState<string | null>(null);
  const text = v ?? (profile?.starterText?.trim() || DEFAULT_STARTER);
  const changed = text.trim() !== (profile?.starterText?.trim() || DEFAULT_STARTER).trim();
  return (
    <section className="card">
      <h3>Getting started list</h3>
      <div className="small muted">What you send brand-new students (from their page). {"{first}"} becomes their first name, {"{instructor}"} your name, {"{school}"} " at" your school.</div>
      <textarea className="startertext" value={text} onChange={(e) => setV(e.target.value)} aria-label="Getting started list" />
      <div className="row">
        <button className="btn ghost sm" onClick={() => { saveProfile({ starterText: undefined }); setV(null); }}>Use the default</button>
        <span className="spacer" />
        <button className="btn primary sm" disabled={!changed} onClick={() => { saveProfile({ starterText: text }); setV(null); }}>Save</button>
      </div>
    </section>
  );
}
