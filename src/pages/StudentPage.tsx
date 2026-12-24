import InfoTip from "../components/InfoTip";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Avatar, BackLink, Bar, IconChip, Modal, useCopy, useToast } from "../components/ui";
import LessonExtras from "../components/LessonExtras";
import { mockSummary, skillSummary } from "../lib/skills";
import { claudePrompt, firstName, smsHref, studentText, type TextMode } from "../lib/studentText";
import BriefingCard from "../components/BriefingCard";
import StudentActivityCard from "../components/StudentActivityCard";
import ChairAssign from "../components/ChairAssign";
import CheckrideModal from "../components/CheckrideModal";
import PlanEditor from "../components/PlanEditor";
import GroundChecklist from "../components/GroundChecklist";
import SwipeRow from "../components/SwipeRow";
import NoteSegments, { SegNotes, rememberSegs } from "../components/NoteSegments";
import { hoursProgress, type ReqRow } from "../lib/hours";
import { fetchJoined, newInviteCode, showCode, useSharedFleet, useSync } from "../lib/sync";
import { buildBriefing, briefingText, nextUp } from "../lib/briefing";
import { BANKS, bankForGoal } from "../lib/banks";
import {
  AIRCRAFT,
  D87,
  GOALS,
  OVERDUE_DAYS,
  STATUSES,
  TAILS,
  groundFor,
  groundKey,
  MARK_LABEL,
  MARK_ORDER,
  PRESOLO,
  coverage,
  guideMark,
  isGradedItem,
  setGuideMark,
  setTopicMark,
  topicMark,
  type Mark,
  guideFor,
  guideKey,
  guideProgress,
  type PresoloLesson,
  statusClass,
  topicsFor,
  totalHours,
  isNextCandidate,
} from "../lib/curriculum";
import { pplDetail, pplEdits, syllabusInfo, type PlanDetail } from "../lib/ppl";
import { type BaseRec, create, daysBetween, fmtDate, get, newId, put, remove, restoreSnapshot, snapshot, todayStr, useCollection, useRecord } from "../lib/store";
import type { Checkride, LogEntry, Ride, Student } from "../lib/types";
import { examinerCode, examinerName } from "../lib/examiners";
import StarterSheet from "../components/StarterSheet";

const TABS = ["Overview", "Log", "Syllabus", "ACS", "Mocks"] as const;
type Tab = (typeof TABS)[number];

export default function StudentPage() {
  const { id } = useParams();
  const s = useRecord<Student>("students", id);
  useCollection("profile"); // your syllabus edits and name live here; re-render when they change
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab") === "Ground" ? "ACS" : params.get("tab");
  const tab = (TABS.includes(tabParam as Tab) ? tabParam : "Overview") as Tab;
  const nav = useNavigate();
  const toast = useToast();

  if (!s) {
    return (
      <div className="page">
        <div className="empty">Student not found. <Link to="/students">Back to roster</Link></div>
      </div>
    );
  }
  const update = (patch: Partial<Student>) => put("students", { ...s, ...patch });
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  return (
    <div className={"page lkstudent" + (tab === "Overview" ? "" : " lkinner") + (tab === "Log" && s.logDraft ? " lklogging" : "")}>
      <div className="lkmap">
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <BackLink to="/students" label="Roster" />
        <span className="spacer" />
        {!s.guest && <LinkButton s={s} update={update} />}
        <Link className="btn sm" to={`/preview/${s.id}`}>Preview</Link>
      </div>
      </div>
      <div className="lksheet">
      <ProfileHeader s={s} />
      {s.guest && <div className="guestnote small">Not your student{s.guestCfi ? ` · ${s.guestCfi}'s student` : ""}. Log lessons and notes here; they stay out of your roster numbers.</div>}
      <div className="pbtns">
        <button className="btn primary" onClick={() => {
          if (!s.logDraft) update({ logDraft: blankEntry() });
          setTab("Log");
        }}>{s.logDraft ? "Finish draft" : "Log lesson"}</button>
        <Link className="btn" to={`/regs?student=${s.id}`} state={{ from: `/students/${s.id}` }}>Regs</Link>
        <button
          className="btn"
          onClick={() => {
            const bank = bankForGoal(s.goal);
            const r = create<Ride>("rides", {
              bank,
              studentId: s.id,
              student: s.name,
              date: todayStr(),
              kind: "Oral",
              aircraft: s.aircraft,
              route: BANKS[bank]?.route,
              prep: s.goal,
              grades: {},
              qnotes: {},
              sections: {},
            });
            nav("/mocks/" + r.id, { state: { from: `/students/${s.id}` } });
          }}
        >
          Mock
        </button>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      <div key={tab} className="tabfade">
      {tab === "Overview" && <Overview s={s} update={update} goTo={setTab} onDelete={() => { const snap = snapshot("Before deleting " + s.name); remove("students", s.id); nav("/students"); toast(s.name + " deleted", { label: "Undo", run: () => restoreSnapshot(snap) }); }} />}
      {tab === "Log" && <Log s={s} update={update} prefillRegs={params.get("regs") ?? ""} regsEntry={params.get("entry") ?? ""} />}
      {tab === "Syllabus" && <Syllabus s={s} update={update} />}
      {tab === "ACS" && <Ground s={s} update={update} />}
      {tab === "Mocks" && <StudentMocks s={s} />}
      </div>
      </div>
    </div>
  );
}

type P = { s: Student; update: (p: Partial<Student>) => void };

/** Real checkrides for this student, and the button that logs one (and can move them to the next rating). */
function CheckridesCard({ s }: { s: Student }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Checkride | null>(null);
  const list = [...(s.checkrides ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const ready = ["Checkride ready", "Stage check"].includes(s.status);
  if (!list.length && !ready) {
    return (
      <>
        <button className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>+ Record a checkride</button>
        {open && <CheckrideModal students={[s]} initial={s} onClose={() => setOpen(false)} />}
      </>
    );
  }
  return (
    <section className="card">
      <div className="row"><h3><IconChip icon="star" tone="green" />Checkrides</h3><span className="spacer" /><button className="btn primary sm" onClick={() => setOpen(true)}>Record result</button></div>
      {list.length === 0 && <div className="small muted">{s.name.split(" ")[0]} is marked {s.status}. Log the result here after the checkride.</div>}
      {list.map((c) => (
        <button key={c.id} type="button" className="crrow crbtn" onClick={() => setEditing(c)} aria-label={`Edit ${c.rating} checkride ${fmtDate(c.date)}`}>
          <span className={"pill " + (c.result === "Pass" ? "p-good" : c.result === "Fail" ? "p-bad" : "p-mute")}>{c.result}</span>
          <span className="crt"><b>{c.rating}</b><small>{fmtDate(c.date)}{c.examiner ? " · " + c.examiner : ""}{c.notes ? " · " + c.notes : ""}</small></span>
          <span className="small" style={{ color: "var(--accent)" }}>Edit</span>
        </button>
      ))}
      {open && <CheckrideModal students={[s]} initial={s} onClose={() => setOpen(false)} />}
      {editing && <CheckrideModal students={[s]} initial={s} edit={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

/** Instagram-style profile header: avatar, three key numbers, name and one line of context. */
function ProfileHeader({ s }: { s: Student }) {
  const today = todayStr();
  const flights = (s.log ?? []).filter((e) => e.kind !== "ground" && e.date).sort((a, b) => b.date.localeCompare(a.date));
  const since = flights[0] ? daysBetween(flights[0].date, today) : null;
  const plan = guideFor(s) ? guideProgress(s) : null;
  const topics = topicsFor(s);
  const done = plan ? plan.done : (s.covered ?? []).filter((t) => topics.includes(t)).length;
  const total = plan ? plan.total : topics.length;
  const pct = total ? Math.round((done / total) * 100) : null;
  return (
    <>
      <div className="phead">
        <Avatar name={s.name} goal={s.goal} size={60} />
        <div className="who">
          <h1>{s.name || "Unnamed"}</h1>
          <div className="subtitle">{[s.goal, s.stage, s.aircraft].filter(Boolean).join(" · ")}</div>
          <div className="tags" style={{ marginTop: 5 }}><span className={"pill " + statusClass(s.status)}>{s.status}</span></div>
        </div>
      </div>
      <div className="pstrip">
        <div><b>{totalHours(s).toFixed(1)}</b><span>hours</span></div>
        <div><b>{flights.length}</b><span>flights</span></div>
        <div className={since != null && since >= OVERDUE_DAYS ? "bad" : ""}><b>{since == null ? "—" : since === 0 ? "Today" : since + "d"}</b><span>since flying</span></div>
        <div className="acc"><b>{pct == null ? "—" : pct + "%"}</b><span>syllabus</span></div>
      </div>
    </>
  );
}

function Field({ s, update, k, label, type = "text", full }: P & { k: keyof Student; label: string; type?: string; full?: boolean }) {
  return (
    <label className={"f" + (full ? " full" : "")}>
      {label}
      <input type={type} value={(s[k] as string) ?? ""} onChange={(e) => update({ [k]: e.target.value })} />
    </label>
  );
}
function Select({ s, update, k, label, opts }: P & { k: keyof Student; label: string; opts: string[] }) {
  const v = (s[k] as string) ?? "";
  const list = v && !opts.includes(v) ? [v, ...opts] : opts;
  return (
    <label className="f">
      {label}
      <select value={v} onChange={(e) => update({ [k]: e.target.value })}>
        <option value="">—</option>
        {list.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

// The Overview is a dashboard, not an article: a hero card for the next lesson, three progress rings,
// the last flight at a glance, focus chips, and the rest folded into sheets or a Details row.
function Overview({ s, update, onDelete, goTo }: P & { onDelete: () => void; goTo: (t: Tab) => void }) {
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<"brief" | "syllabus" | "hours" | null>(null);
  const [recording, setRecording] = useState(false);
  const [starter, setStarter] = useState(false);
  const rides = useCollection<Ride>("rides");
  const copy = useCopy();
  if (editing) return <ProfileEditor s={s} update={update} onDelete={onDelete} onDone={() => setEditing(false)} />;

  const first = firstName(s.name);
  const last = [...(s.log ?? [])].filter((e) => e.date).sort((a, b) => b.date.localeCompare(a.date))[0];
  // The latest flight with parts rated Work on / Unsatisfactory: its flows are the chair-fly suggestions.
  const lastFlagged = [...(s.log ?? [])].filter((e) => e.date && e.segs?.some((g) => g.r === "W" || g.r === "U")).sort((a, b) => b.date.localeCompare(a.date))[0];
  const plan = guideFor(s);
  const prog = guideProgress(s);
  const topics = topicsFor(s);
  const covered = (s.covered ?? []).filter((t) => topics.includes(t)).length;
  const lastMock = rides.filter((r) => r.studentId === s.id).sort((a, b) => b.date.localeCompare(a.date))[0];
  const brief = buildBriefing(s);
  const hp = hoursProgress(s);
  // The stage the next lesson is in (or the first unfinished one).
  const stageSec = plan?.find((sec) => sec.items.some((it) => it[0] === prog.nextItem?.item[0]) && sec.id === prog.nextItem?.sec.id)
    ?? plan?.find((sec) => sec.items.some((it) => !s.guide?.[guideKey(sec.id, it[0])]));
  const stageDone = stageSec ? stageSec.items.filter((it) => s.guide?.[guideKey(stageSec.id, it[0])]).length : 0;
  const sk = skillSummary(s);
  const mock = mockSummary(rides, s.id);
  const focusWork = [...sk.needsWork.map((x) => x.skill), ...(mock?.weak ?? []).map((w) => w.topic)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 8);
  const focusGood = sk.strengths.map((x) => x.skill).slice(0, 6);
  const hasCheckrides = (s.checkrides ?? []).length > 0 || ["Checkride ready", "Stage check"].includes(s.status);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

  return (
    <div className="ovgrid">
      {s.logDraft && (
        <button className="draftbar" onClick={() => goTo("Log")}>
          <b>Unsaved lesson draft</b>
          <span className="small">{[fmtDate(s.logDraft.date), s.logDraft.lesson, s.logDraft.notes?.slice(0, 60)].filter(Boolean).join(" · ") || "Started"} · Tap to finish</span>
        </button>
      )}

      {/* Brand-new student: what to get before the first lesson. */}
      {!(s.log ?? []).length && (
        <section className="card startercard">
          <div className="row"><h3>New student?</h3><span className="spacer" /><button className="btn primary sm" onClick={() => setStarter(true)}>Send the getting started list</button></div>
          <div className="small muted">Medical, IACRA, headset, iPad and ForeFlight, logbook… as a text you can copy or send.</div>
        </section>
      )}

      {/* 1. Up next */}
      <section className="card ov-next">
        <div className="ov-k">Up next{brief?.stage ? ` · ${brief.stage.replace(/^Stage \d+ · /, "")}` : ""}</div>
        <div className="ov-title">{brief?.title || s.nextLesson || prog.next || "Nothing planned yet"}</div>
        {brief?.scenario && <div className="ov-sub">{brief.scenario}</div>}
        {brief && (brief.todo?.length || brief.objectives.length > 0) && (
          <ul className="ov-points">{(brief.todo?.length ? brief.todo : brief.objectives.slice(0, 3).map((o) => o.text)).map((t, i) => <li key={i}>{t}</li>)}</ul>
        )}
        {brief?.groundFirst && brief.groundFirst.length > 0 && (
          <div className="ov-chips">{brief.groundFirst.map((g) => <span key={g.code} className={"pill " + (g.done ? "p-good" : "p-mute")}>{g.done ? "✓ " : ""}{g.code} {g.name}</span>)}</div>
        )}
        {s.nextLesson && brief?.title !== s.nextLesson && <div className="ov-note">Your note: {s.nextLesson}</div>}
        {brief && (
          <div className="row ov-actions">
            <button className="btn sm" onClick={() => setSheet("brief")}>Full brief</button>
            <button className="btn primary sm" onClick={() => copy(briefingText(brief, first), "Briefing copied")}>Send to {first}</button>
          </div>
        )}
      </section>

      {/* 2. Progress rings */}
      <section className="ov-rings">
        <button className="ring-tile" onClick={() => setSheet("syllabus")}>
          <Ring value={plan ? pct(prog.done, prog.total) : pct(covered, topics.length)} />
          <span className="rt-text"><b>Syllabus</b><span>{plan ? `${prog.done} of ${prog.total}` : `${covered} of ${topics.length}`}</span></span>
        </button>
        {hp && (
          <button className="ring-tile" onClick={() => setSheet("hours")}>
            <Ring value={Math.round((hp.rows.reduce((a, r) => a + (r.met ? 1 : r.req.unit === "flag" ? 0 : Math.min(1, r.have / (r.req.need || 1))), 0) / (hp.rows.length || 1)) * 100)} />
            <span className="rt-text"><b>Hours</b><span>{hp.met} of {hp.total} met</span></span>
          </button>
        )}
        {stageSec && (
          <button className="ring-tile" onClick={() => goTo("Syllabus")}>
            <Ring value={pct(stageDone, stageSec.items.length)} />
            <span className="rt-text"><b className="clamp1">{stageSec.n.replace(/^Stage \d+ · /, "")}</b><span>{stageDone} of {stageSec.items.length}</span></span>
          </button>
        )}
      </section>

      {/* 3. Last flight */}
      {last && (
        <button className="card ov-last" onClick={() => goTo("Log")}>
          <div className="row">
            <span className="ov-k">Last {last.kind === "ground" ? "ground lesson" : "flight"}</span>
            <span className="spacer" />
            <span className="small muted">{[fmtDate(last.date), last.kind === "flight" ? last.tail : "", last.hrs && last.hrs + " hr"].filter(Boolean).join(" · ")}</span>
          </div>
          {last.lesson && <b className="ov-lesson">{last.lesson}</b>}
          {last.segs?.some((g) => g.r) ? (
            <div className="ov-chips">
              {last.segs.filter((g) => g.r).map((g) => <span key={g.id} className={"pill " + (g.r === "S" ? "p-good" : g.r === "W" ? "p-warn" : "p-bad")}>{g.label}</span>)}
            </div>
          ) : last.notes ? <p className="ov-sub clamp2">{last.notes}</p> : null}
        </button>
      )}

      {/* 4. Focus */}
      {(focusWork.length > 0 || focusGood.length > 0) && (
        <section className="card ov-focus">
          {focusWork.length > 0 && <>
            <div className="ov-k">Work on</div>
            <div className="ov-chips">{focusWork.map((x) => <span key={x} className="pill p-warn">{x}</span>)}</div>
          </>}
          {focusGood.length > 0 && <>
            <div className="ov-k">Strong</div>
            <div className="ov-chips">{focusGood.map((x) => <span key={x} className="pill p-good">{x}</span>)}</div>
          </>}
        </section>
      )}

      {/* Chair fly assignments (suggested from the last flight's flagged parts) */}
      <details className="fold ov-chair" open={(s.chairAssign ?? []).length > 0}>
        <summary><span className="ft">Chair fly</span><span className="small muted">{(s.chairAssign ?? []).length ? `${(s.chairAssign ?? []).length} assigned` : "assign flows to practice at home"}</span></summary>
        <div className="fb"><ChairAssign s={s} update={update} segs={lastFlagged?.segs} lesson={lastFlagged?.lesson} compact /></div>
      </details>

      {/* 5. From the student (only when they use their side) */}
      <StudentActivityCard s={s} />
      {hasCheckrides && <CheckridesCard s={s} />}

      {/* 6. Details */}
      <details className="fold ov-details">
        <summary><span className="ft">Details</span><span className="small muted clamp1">{[s.aircraft, s.course, s.contact].filter(Boolean).join(" · ") || "Profile, contact, notes"}</span></summary>
        <div className="fb">
          <dl className="facts">
            <div><dt>Aircraft</dt><dd>{s.aircraft || "—"}</dd></div>
            <div><dt>Stage</dt><dd>{s.stage || "—"}</dd></div>
            <div><dt>Course</dt><dd>{s.course || "—"}</dd></div>
            <div><dt>Phone</dt><dd>{s.contact ? <a href={"tel:" + s.contact}>{s.contact}</a> : "—"}</dd></div>
            <div><dt>Email</dt><dd className="wrap">{s.email || "—"}</dd></div>
            {s.coInstructors && <div><dt>Other instructors</dt><dd>{s.coInstructors}</dd></div>}
            {lastMock && <div><dt>Last mock</dt><dd><Link to={"/mocks/" + lastMock.id} state={{ from: `/students/${s.id}` }}>{fmtDate(lastMock.date)} · {BANKS[lastMock.bank]?.short ?? lastMock.bank}{lastMock.result ? " · " + lastMock.result : ""}</Link></dd></div>}
          </dl>
          {s.notes && <p className="small" style={{ margin: 0 }}>{s.notes}</p>}
          {(s.strengths || s.weaknesses) && (
            <div className="small">
              {s.strengths && <p style={{ margin: "0 0 6px" }}><b>Your notes, strengths:</b> {s.strengths}</p>}
              {s.weaknesses && <p style={{ margin: 0 }}><b>Your notes, needs work:</b> {s.weaknesses}</p>}
            </div>
          )}
          <div className="row">
            <button className="btn sm" onClick={() => setEditing(true)}>Edit profile</button>
            <button className="btn sm" onClick={() => setStarter(true)}>Getting started list</button>
            {!hasCheckrides && <button className="btn ghost sm" onClick={() => setRecording(true)}>Record a checkride</button>}
          </div>
        </div>
      </details>

      {sheet === "brief" && brief && (
        <Modal title="Next lesson brief" onClose={() => setSheet(null)}>
          <BriefingCard b={brief} />
          <div className="row"><span className="spacer" /><button className="btn primary" onClick={() => copy(briefingText(brief, first), "Briefing copied")}>Send to {first}</button></div>
        </Modal>
      )}
      {sheet === "syllabus" && (
        <Modal title="Syllabus progress" onClose={() => setSheet(null)}>
          {plan ? (
            <div className="stagebars">
              {plan.map((sec) => {
                const n = sec.items.filter((it) => s.guide?.[guideKey(sec.id, it[0])]).length;
                return (
                  <div key={sec.id} className="stagebar">
                    <div className="row small"><span className="clamp1">{sec.n}</span><span className="spacer" /><span className="mono muted">{n}/{sec.items.length}</span></div>
                    <Bar value={n} total={sec.items.length} color={n === sec.items.length ? "var(--good)" : undefined} />
                  </div>
                );
              })}
            </div>
          ) : <div className="small">{covered} of {topics.length} maneuvers & topics</div>}
          <div className="row"><span className="spacer" /><button className="btn primary" onClick={() => { setSheet(null); goTo("Syllabus"); }}>Open syllabus</button></div>
        </Modal>
      )}
      {sheet === "hours" && (
        <Modal title="Hours toward checkride" onClose={() => setSheet(null)}>
          <HoursCard s={s} update={update} bare />
        </Modal>
      )}
      {recording && <CheckrideModal students={[s]} initial={s} onClose={() => setRecording(false)} />}
      {starter && <StarterSheet s={s} onClose={() => setStarter(false)} />}
    </div>
  );
}

/** A small progress ring. */
function Ring({ value }: { value: number }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <span className="ring" aria-hidden="true">
      <svg viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} className="ring-bg" />
        <circle cx="28" cy="28" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} />
      </svg>
      <i>{value}%</i>
    </span>
  );
}

function StudentTextBox({ s, e, onText }: { s: Student; e: LogEntry; onText: (t: string | undefined) => void }) {
  const copy = useCopy();
  const hasNotes = !!(e.notes ?? "").trim() || Object.keys(e.ratings ?? {}).length > 0;
  const [mode, setMode] = useState<TextMode>(() => { try { return localStorage.getItem("cfi.v1.textmode") === "short" ? "short" : "full"; } catch { return "full"; } });
  const pickMode = (m: TextMode) => { setMode(m); try { localStorage.setItem("cfi.v1.textmode", m); } catch { /* private mode */ } };
  return (
    <div className="full txtbox">
      <div className="row">
        <b className="small">Text for {firstName(s.name)}</b>
        <span className="spacer" />
        <div className="seg" role="radiogroup" aria-label="Text length">
          {(["short", "full"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} aria-pressed={mode === m} onClick={() => pickMode(m)}>{m === "short" ? "Short" : "Full"}</button>
          ))}
        </div>
        <button type="button" className="btn sm" disabled={!hasNotes} title={hasNotes ? "" : "Write notes or rate skills first"}
          onClick={() => onText(studentText(s, e, mode))}>{e.text ? "Redo" : "Make text"}</button>
      </div>
      {e.text !== undefined && (
        <>
          <textarea value={e.text} onChange={(ev) => onText(ev.target.value)} aria-label={`Text for ${firstName(s.name)}`} />
          <div className="row">
            <button type="button" className="btn primary sm" onClick={() => copy(e.text ?? "", "Text copied")}>Copy text</button>
            {s.contact && <a className="btn sm" href={smsHref(s.contact, e.text ?? "")}>Open in Messages</a>}
            <span className="spacer" />
            <button type="button" className="btn ghost sm" onClick={() => onText(undefined)}>Remove text</button>
          </div>
        </>
      )}
      <div className="row small">
        <button type="button" className="linkbtn" disabled={!hasNotes} onClick={() => copy(claudePrompt(s, e), "Copied. Paste into the Claude app")}>Copy for Claude</button>
        <InfoTip label="About Copy for Claude">Copies your notes with instructions for a rewrite with chair-fly steps. Paste it into the Claude app, then paste its reply back in here.</InfoTip>
      </div>
    </div>
  );
}

/** The student's app link: a button by the name that says whether they've joined, and opens the code. */
function LinkButton({ s, update }: P) {
  const sync = useSync();
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  useEffect(() => { if (s.shareWithStudent && sync.session) fetchJoined().then((m) => setJoined(!!m[s.id]), () => undefined); }, [s.id, s.shareWithStudent, s.inviteCode, sync.session, sync.lastSync, open]);
  const linked = s.shareWithStudent && joined;
  return (
    <>
      <button className={"btn sm linkbtn-student" + (linked ? " on" : "")} onClick={() => setOpen(true)}>
        {linked ? <><span className="lkemo">✓ </span>Student app linked</> : <><span className="lkemo">📲 </span>Link student app</>}
      </button>
      {open && (
        <Modal title={`${firstName(s.name)}'s student app`} onClose={() => setOpen(false)}>
          <div className="linksheet"><StudentAccess s={s} update={update} /></div>
          <div className="row"><span className="spacer" /><button className="btn primary" onClick={() => setOpen(false)}>Done</button></div>
        </Modal>
      )}
    </>
  );
}

function StudentAccess({ s, update }: P) {
  const copy = useCopy();
  const sync = useSync();
  const appUrl = window.location.origin + window.location.pathname;
  const email = (s.email ?? "").trim();
  const [joined, setJoined] = useState<string | null | undefined>(undefined);
  const [renew, setRenew] = useState(false);
  // Every shared student gets a code (older ones get theirs the first time this shows).
  useEffect(() => { if (s.shareWithStudent && !s.inviteCode) update({ inviteCode: newInviteCode() }); }, [s.shareWithStudent, s.inviteCode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s.shareWithStudent && sync.session) fetchJoined().then((m) => setJoined(m[s.id] ?? null), () => setJoined(undefined)); }, [s.id, s.shareWithStudent, s.inviteCode, sync.session, sync.lastSync]);
  const code = showCode(s.inviteCode);
  const invite = `Hi ${firstName(s.name)}! You can follow your flight training in my app: your next lesson's plan and homework, my notes after each flight, and your progress.\n\n1. Open ${appUrl}\n2. Tap "Create an account instead" and sign up with any email\n3. Enter this code: ${code}\n\nOn iPhone: Share → Add to Home Screen to keep it like an app.`;
  return (
    <section className="card">
      <h3>Student access</h3>
      <p className="small muted" style={{ margin: 0 }}>
        Lets {firstName(s.name)} see a read-only page of their own training: progress, the next lesson briefing, homework, ratings and the texts you made. Your phone, availability and private notes stay hidden.
      </p>
      <label className="check">
        <input type="checkbox" checked={!!s.shareWithStudent} onChange={() => update({ shareWithStudent: !s.shareWithStudent })} />
        <span className="ct"><span>Share with {firstName(s.name)}</span><small>They join with a code, using any email</small></span>
      </label>
      {s.shareWithStudent && (
        <>
          {code && (
            <div className="joincode">
              <span className="small muted">{firstName(s.name)}'s code</span>
              <b>{code}</b>
              {joined ? <span className="pill p-good">Joined ✓</span> : joined === null ? <span className="pill">Not joined yet</span> : null}
            </div>
          )}
          <div className="row">
            <button className="btn primary sm" onClick={() => copy(invite, "Invite copied")}>Copy invite text</button>
            {s.contact && <a className="btn sm" href={smsHref(s.contact, invite)}>Text it</a>}
            <span className="spacer" />
            {renew ? (
              <span className="row small">Old code stops working{joined ? " and unlinks their account" : ""}.
                <button className="btn danger sm" onClick={() => { update({ inviteCode: newInviteCode() }); setRenew(false); setJoined(null); }}>New code</button>
                <button className="btn sm" onClick={() => setRenew(false)}>Cancel</button></span>
            ) : <button className="linkbtn small muted" onClick={() => setRenew(true)}>New code</button>}
          </div>
          <label className="check">
            <input type="checkbox" checked={!!s.shareNotes} onChange={() => update({ shareNotes: !s.shareNotes })} />
            <span className="ct"><span>Also show my raw lesson notes</span><small>Off: they see only the student texts you made</small></span>
          </label>
          {email && <div className="small muted">Signing in with {email} also works, without the code.</div>}
          {!sync.session && <div className="small" style={{ color: "var(--warn)" }}>Sign in under Settings so the app can publish this.</div>}
        </>
      )}
    </section>
  );
}

function RatingChips({ ratings }: { ratings?: Record<string, "good" | "work"> }) {
  const list = Object.entries(ratings ?? {});
  if (!list.length) return null;
  list.sort((a, b) => (a[1] === b[1] ? 0 : a[1] === "work" ? -1 : 1));
  return (
    <div className="ratedlist">
      {list.map(([k, r]) => <span key={k} className={"rated " + r}>{r === "good" ? "✓" : "✗"} {k}</span>)}
    </div>
  );
}

function HoursCard({ s, update, bare }: P & { bare?: boolean }) {
  const [edit, setEdit] = useState(false);
  const hp = hoursProgress(s);
  if (!hp) return null;
  const fmt = (r: ReqRow) => (r.req.unit === "flag" ? "" : `${r.have.toFixed(r.req.unit === "ldg" ? 0 : 1)} / ${r.req.need}${r.req.unit === "ldg" ? "" : " hr"}`);
  return (
    <section className="card">
      <div className="row">
        {!bare && <h3><IconChip icon="clock" tone="green" />Hours toward checkride</h3>}
        {!bare && <span className="spacer" />}
        <span className={"pill " + (hp.met === hp.total ? "p-good" : "p-mute")}>{hp.met}/{hp.total} met</span>
        <button className="btn ghost sm" onClick={() => setEdit(!edit)}>{edit ? "Done" : "Add other time"}</button>
      </div>
      <div className="small muted row" style={{ gap: 4 }}>{hp.title}<InfoTip label="About these hours">Counted from the lesson log{s.priorHours ? ` plus ${s.priorHours} prior hours` : ""}. Use Add other time for time from the student's own logbook (solo, PIC, earlier instructors). Checkride prep counts lessons marked "Checkride prep" since {fmtDate(hp.prepSince)} (a conservative 2-calendar-month window). Always verify against the logbook before endorsing.</InfoTip></div>
      <div className="hreqs">
        {hp.rows.map((r) => (
          <div key={r.req.key} className={"hreq" + (r.met ? " met" : "")}>
            <span className="hmark" aria-hidden="true">{r.met ? "✓" : ""}</span>
            <span className="hlabel">
              {r.req.label}
              <small className="mono">{r.req.ref}{r.req.unit === "flag" && r.auto ? " · from syllabus" : ""}{r.adj ? ` · incl. ${r.adj} added` : ""}</small>
            </span>
            {r.req.unit === "flag" ? (
              edit && !r.auto ? (
                <input type="checkbox" checked={!!s.hoursFlags?.[r.req.key]} aria-label={r.req.label}
                  onChange={() => update({ hoursFlags: { ...s.hoursFlags, [r.req.key]: !s.hoursFlags?.[r.req.key] } })} />
              ) : <span className="small muted">{r.met ? "Done" : "Not yet"}</span>
            ) : (
              <span className="hval">
                <span className="mono small">{fmt(r)}</span>
                <span className="bar"><i style={{ width: Math.min(100, (r.have / r.req.need) * 100) + "%", background: r.met ? "var(--good)" : undefined }} /></span>
                {edit && (
                  <input className="hadj" inputMode="decimal" placeholder="+ other" aria-label={`${r.req.label}: time from other logbooks`}
                    value={s.hoursAdj?.[r.req.key] ?? ""} onChange={(e) => update({ hoursAdj: { ...s.hoursAdj, [r.req.key]: e.target.value } })} />
                )}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function ProfileEditor({ s, update, onDelete, onDone }: P & { onDelete: () => void; onDone: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="row">
        <h2>Edit profile</h2>
        <span className="spacer" />
        <span className="small savednote">✓ Saves as you type</span>
        <button className="btn primary" onClick={onDone}>Done</button>
      </div>
      <section className="card">
        <h3>Profile</h3>
        <div className="fields">
          <Field s={s} update={update} k="name" label="Name" full />
          <Select s={s} update={update} k="goal" label="Training for" opts={GOALS} />
          <Select s={s} update={update} k="status" label="Status" opts={STATUSES.map((x) => x[0])} />
          <Select s={s} update={update} k="aircraft" label="Aircraft" opts={AIRCRAFT} />
          <Field s={s} update={update} k="stage" label="Stage" />
          <Field s={s} update={update} k="nextLesson" label="Next lesson" />
          <Field s={s} update={update} k="targetPerWeek" label="Target flights / week" type="number" />
          <Field s={s} update={update} k="priorHours" label="Prior hours" type="number" />
          <Field s={s} update={update} k="course" label="Course" />
          <Field s={s} update={update} k="contact" label="Phone" type="tel" />
          <label className="f">Email
            {/* Typing an email turns on Student access (unless you've turned it off before), so their page syncs. */}
            <input type="email" value={s.email ?? ""} onChange={(e) => update({ email: e.target.value, ...(s.shareWithStudent === undefined && e.target.value.includes("@") ? { shareWithStudent: true } : {}) })} />
          </label>
          <Field s={s} update={update} k="coInstructors" label="Other instructors" full />
          <label className="check full" style={{ borderBottom: 0 }}>
            <input type="checkbox" checked={!!s.guest} onChange={(e) => update({ guest: e.target.checked || undefined })} />
            <span className="ct"><span>Not my student</span><small>Another CFI's student you fly with now and then. Listed separately and left out of your roster numbers.</small></span>
          </label>
          {s.guest && <Field s={s} update={update} k="guestCfi" label="Their CFI" full />}
          <label className="f">Strengths
            <textarea value={s.strengths ?? ""} onChange={(e) => update({ strengths: e.target.value })} />
          </label>
          <label className="f">Needs work
            <textarea value={s.weaknesses ?? ""} onChange={(e) => update({ weaknesses: e.target.value })} />
          </label>
          <label className="f full">Notes
            <textarea value={s.notes ?? ""} onChange={(e) => update({ notes: e.target.value })} />
          </label>
        </div>
      </section>
      <section className="card">
        <h3>Solo limitations</h3>
        <p className="small muted" style={{ margin: 0 }}>The written limits on their solo endorsement. Leave blank for no limit.</p>
        <div className="fields">
          {([["maxWind", "Max wind (kt)"], ["maxGust", "Max gust (kt)"], ["maxXwind", "Max crosswind (kt)"], ["minCeiling", "Min ceiling (ft AGL)"], ["minVis", "Min visibility (SM)"]] as const).map(([k, label]) => (
            <label key={k} className="f">{label}
              <input inputMode="decimal" value={s.solo?.[k] ?? ""} onChange={(e) => update({ solo: { ...s.solo, [k]: e.target.value } })} />
            </label>
          ))}
        </div>
      </section>
      <div className="row">
        {!confirm ? (
          <button className="btn danger" onClick={() => setConfirm(true)}>Delete student</button>
        ) : (
          <>
            <span className="small">Delete {s.name} and their log? Mock checkrides are kept.</span>
            <button className="btn danger" onClick={onDelete}>Yes, delete</button>
            <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
          </>
        )}
      </div>
    </>
  );
}

const blankEntry = (regs = ""): LogEntry => ({ id: newId(), kind: "flight", date: todayStr(), tail: "", hrs: "", lesson: "", notes: "", regs });
const isBlank = (e: LogEntry) => !["tail", "hrs", "night", "ldgDay", "ldgNight", "lesson", "notes", "regs"].some((k) => String(e[k as keyof LogEntry] ?? "").trim());

// Everything typed here is written to the student record on each change (local storage first, then sync),
// so a dead phone or closed app never loses it. A draft only goes away by saving it to the log or discarding it.
function Log({ s, update, prefillRegs, regsEntry }: P & { prefillRegs: string; regsEntry: string }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [wrap, setWrap] = useState<string | null>(null); // "draft", or the id of a saved lesson, whose Wrap up sheet is open
  const [, setParams] = useSearchParams();
  const copy = useCopy();
  const draft = s.logDraft;
  const addRegs = (cur: string | undefined) => (cur ? (cur.includes(prefillRegs) ? cur : cur + "; " + prefillRegs) : prefillRegs);

  // Regs sent from the Reg Logger: added once to the lesson they were picked for (or the draft), then dropped from the URL.
  useEffect(() => {
    if (!prefillRegs) return;
    const target = regsEntry && (s.log ?? []).find((x) => x.id === regsEntry);
    if (target) {
      update({ log: (s.log ?? []).map((x) => (x.id === target.id ? { ...x, regs: addRegs(x.regs) } : x)) });
      setWrap(target.id);
    } else {
      const d = s.logDraft ?? blankEntry();
      update({ logDraft: { ...d, regs: addRegs(d.regs) } });
      if (regsEntry === "draft") setWrap("draft");
    }
    setParams({ tab: "Log" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillRegs]);

  const log = [...(s.log ?? [])].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const toast = useToast();
  // Swipe left on a lesson to delete it; Undo puts it back into whatever the log looks like by then.
  const delEntry = (e: LogEntry) => {
    update({ log: (s.log ?? []).filter((x) => x.id !== e.id) });
    toast(`Deleted ${e.lesson || (e.kind === "ground" ? "ground lesson" : "flight")} (${fmtDate(e.date)})`, {
      label: "Undo",
      run: () => { const cur = get<Student>("students", s.id); if (cur) put("students", { ...cur, log: [...(cur.log ?? []).filter((x) => x.id !== e.id), e] }); },
    });
  };
  const patchEntry = (id: string, p: Partial<LogEntry>) =>
    update({ log: (s.log ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)) });

  return (
    <>
      {draft ? (
        <EntryForm
          e={draft}
          student={s}
          onGrade={(key, m, p) => update({ ...setGuideMark(s, key, m), ...(p ? { logDraft: { ...draft, ...p } } : {}) })}
          title="New lesson"
          onChange={(p) => update({ logDraft: { ...draft, ...p } })}
          primary={{ label: "Wrap up", run: () => setWrap("draft") }}
          remove={{ label: "Discard draft", confirm: "Discard this draft? What you typed will be deleted.", run: () => update({ logDraft: undefined }), skipConfirm: isBlank(draft) }}
          note="Draft saved automatically. It stays here until you save it to the log or discard it."
        />
      ) : (
        <div className="row">
          <button className="btn primary" onClick={() => update({ logDraft: blankEntry() })}>+ Log a lesson</button>
        </div>
      )}
      <section className="card">
        <h3><IconChip icon="log" tone="purple" />Lesson log</h3>
        {log.length === 0 && <div className="muted small">No lessons logged yet.</div>}
        {log.map((e) =>
          editing === e.id ? (
            <EntryForm
              key={e.id}
              e={e}
              student={s}
                  onGrade={(key, m, p) => update({ ...setGuideMark(s, key, m), ...(p ? { log: (s.log ?? []).map((x) => (x.id === e.id ? { ...x, ...p } : x)) } : {}) })}
              title="Edit lesson"
              onWrap={() => { setEditing(null); setWrap(e.id); }}
              onChange={(p) => patchEntry(e.id, p)}
              primary={{ label: "Done", run: () => setEditing(null) }}
              remove={{ label: "Delete", confirm: "Delete this lesson from the log?", run: () => { update({ log: (s.log ?? []).filter((x) => x.id !== e.id) }); setEditing(null); } }}
              note="Changes save as you type."
            />
          ) : (
            <SwipeRow key={e.id} onDelete={() => delEntry(e)}>
            <div className={"entry " + e.kind}>
              <div className="top">
                <b>
                  {e.kind === "ground" && <span className="pill p-acc">Ground</span>} {e.lesson || (e.kind === "ground" ? "Ground lesson" : "Flight")}
                </b>
                <span className="mono muted">{fmtDate(e.date)}{e.tail ? " · " + e.tail : ""}{e.hrs ? " · " + e.hrs + " hr" : ""}{e.night ? ` (${e.night} night)` : ""}{e.ldgDay || e.ldgNight ? ` · ${e.ldgDay || 0}/${e.ldgNight || 0} ldg` : ""}</span>
              </div>
              <SegNotes e={e} />
              {!e.segs?.some((g) => g.r) && <RatingChips ratings={e.ratings} />}
              {e.regs && <div className="regs">{e.regs}</div>}
              <div className="row">
                <button className="linkbtn" onClick={() => setEditing(e.id)}>Edit</button>
                <button className="linkbtn" onClick={() => setWrap(e.id)}>Wrap up</button>
                {e.regs && <button className="linkbtn" onClick={() => copy(e.regs!, "Regs copied")}>Copy regs</button>}
                {e.text && <button className="linkbtn" onClick={() => copy(e.text!, "Student text copied")}>Copy student text</button>}
              </div>
            </div>
            </SwipeRow>
          ),
        )}
      </section>
      {wrap === "draft" && draft && (
        <WrapUp s={s} e={draft} isDraft update={update} onClose={() => setWrap(null)}
          set={(p) => update({ logDraft: { ...draft, ...p } })}
          onGrade={(key, m, p) => update({ ...setGuideMark(s, key, m), ...(p ? { logDraft: { ...draft, ...p } } : {}) })}
          onSave={() => { rememberSegs(draft.segs, s.goal); update({
            log: [...(s.log ?? []), draft], logDraft: undefined,
            // The plan made after an earlier flight has now been flown.
            ...(draft.kind !== "ground" && s.nextFlight && s.nextFlight.from !== draft.id ? { nextFlight: undefined } : {}),
          }); setWrap(null); }}
          onDiscard={() => { update({ logDraft: undefined }); setWrap(null); }} />
      )}
      {wrap && wrap !== "draft" && (() => {
        const e = (s.log ?? []).find((x) => x.id === wrap);
        if (!e) return null;
        const patch = (p: Partial<LogEntry>) => ({ log: (s.log ?? []).map((x) => (x.id === e.id ? { ...x, ...p } : x)) });
        return <WrapUp s={s} e={e} update={update} onClose={() => setWrap(null)} set={(p) => update(patch(p))}
          onGrade={(key, m, p) => update({ ...setGuideMark(s, key, m), ...(p ? patch(p) : {}) })} onSave={() => setWrap(null)} />;
      })()}
    </>
  );
}

/** Step 2 of logging: lesson name and syllabus grade, the extra logbook fields, regs, and the text for the student. */
/**
 * Step 2 of logging, for the draft (nothing is in the log until Save to log; Close keeps the draft) or a saved lesson.
 */
function WrapUp({ s, e, isDraft, update, onClose, set, onGrade, onSave, onDiscard }: {
  s: Student; e: LogEntry; isDraft?: boolean; update: (p: Partial<Student>) => void; onClose: () => void;
  set: (p: Partial<LogEntry>) => void; onGrade: Grade; onSave: () => void; onDiscard?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const groundChecklist = e.kind === "ground" && guideFor(s)?.some((sec) => sec.items.some((it) => pplDetail(it[0])?.kind === "ground"));
  return (
    <Modal title="Wrap up" onClose={onClose}>
      <div className="small muted" style={{ marginTop: -6 }}>{fmtDate(e.date)} · {e.kind === "ground" ? "Ground" : e.tail || "Flight"} · {isDraft ? "draft, saved as you type" : "in the log"}</div>
      <div className="fields">
        <label className="f">Hours<input inputMode="decimal" value={e.hrs ?? ""} onChange={(ev) => set({ hrs: ev.target.value })} /></label>
        <label className="f full">Lesson<input value={e.lesson ?? ""} placeholder="e.g. Pattern & Normal Landings" onChange={(ev) => set({ lesson: ev.target.value })} /></label>
        {!groundChecklist && <SyllabusGrader s={s} e={e} set={set} onGrade={onGrade} />}
        {e.kind === "flight" && <MoreFields e={e} set={set} />}
        <div className="f full">
          <div className="row"><label htmlFor={"regs-" + e.id}>Regs</label><span className="spacer" /><Link className="small" to={`/regs?student=${s.id}&entry=${isDraft ? "draft" : e.id}`} state={{ from: `/students/${s.id}?tab=Log` }}>Pick from Reg Logger</Link></div>
          <input id={"regs-" + e.id} className="mono" value={e.regs ?? ""} onChange={(ev) => set({ regs: ev.target.value })} />
        </div>
        {e.kind !== "ground" && <ChairAssign s={s} update={update} segs={e.segs} lesson={e.lesson} date={e.date} />}
        <NextFlight s={s} e={e} isDraft={isDraft} update={update} />
        <StudentTextBox s={s} e={e} onText={(text) => set({ text })} />
      </div>
      {confirming ? (
        <div className="row confirmbar">
          <span className="small">Delete this draft? What you wrote will be lost.</span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Keep it</button>
          <button type="button" className="btn danger" onClick={onDiscard}>Delete</button>
        </div>
      ) : (
        <div className="row">
          {isDraft && onDiscard && <button type="button" className="btn danger sm" onClick={() => setConfirming(true)}>Delete draft</button>}
          <span className="spacer" />
          <button type="button" className="btn primary" onClick={onSave}>{isDraft ? "Save to log" : "Done"}</button>
        </div>
      )}
    </Modal>
  );
}

/** Assign the next flight: a syllabus lesson (or just the next one) and what you'll do. Shows on the student's Today page. */
function NextFlight({ s, e, isDraft, update }: { s: Student; e: LogEntry; isDraft?: boolean; update: (p: Partial<Student>) => void }) {
  // While wrapping up a new flight, the saved plan is the one just flown, so start blank until you write a new one.
  const cur = isDraft && e.kind !== "ground" && s.nextFlight?.from !== e.id ? undefined : s.nextFlight;
  const save = (p: { key?: string; todo?: string }) => {
    const n = { key: cur?.key, todo: cur?.todo, ...p, from: e.id };
    // Editing the plan from another entry (a ground lesson, an older flight) keeps the flight it follows.
    if (cur) n.from = cur.from;
    update({ nextFlight: n.key || n.todo?.trim() ? n : undefined });
  };
  const flights = (guideFor(s) ?? []).map((sec) => ({ n: sec.n, items: sec.items.filter((it) => isNextCandidate(it[0])).map((it) => ({ key: guideKey(sec.id, it[0]), label: it[1].replace(" — ", " · ") })) })).filter((g) => g.items.length);
  const auto = guideProgress(s).next?.replace(" — ", " · ");
  const todo = cur?.todo ?? "";
  const lines = todo.split("\n").map((x) => x.trim().toLowerCase());
  const again = [...new Set((e.segs ?? []).filter((g) => g.r === "W" || g.r === "U").map((g) => g.label.replace(/\s+\d+$/, "").trim()).filter(Boolean))].filter((l) => !lines.includes(l.toLowerCase()));
  const first = firstName(s.name);
  return (
    <section className="full nextfl" aria-label="Next flight">
      <h3>Next flight</h3>
      {flights.length > 0 && (
        <label className="f">Syllabus lesson
          <select value={cur?.key ?? ""} onChange={(ev) => save({ key: ev.target.value || undefined })}>
            <option value="">{auto ? `Next in order: ${auto}` : "Next in order"}</option>
            {flights.map((g) => <optgroup key={g.n} label={g.n}>{g.items.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>)}
          </select>
        </label>
      )}
      <label className="f">What we'll do
        <textarea rows={3} value={todo} placeholder={"One per line, e.g.\nSteep turns\nShort field landings"} onChange={(ev) => save({ todo: ev.target.value })} />
      </label>
      {again.length > 0 && (
        <div className="addbtns">
          {again.map((l) => <button key={l} type="button" className="btn sm" onClick={() => save({ todo: (todo.trim() ? todo.trimEnd() + "\n" : "") + l })}>+ {l}</button>)}
        </div>
      )}
      <div className="small muted">{s.shareWithStudent ? `${first} sees this on their Today page.` : `Shows on ${first}'s page. Link their app and they'll see it too.`}</div>
    </section>
  );
}

/** Landings, night, solo, XC, instrument, approaches and checkride prep, folded away until needed. */
function MoreFields({ e, set }: { e: LogEntry; set: (p: Partial<LogEntry>) => void }) {
  return (
    <details className="full fold sub moretimes" open={!!(e.ldgDay || e.ldgNight || e.night || e.solo || e.xc || e.inst || e.approaches || e.prep)}>
      <summary><span className="ft small">More fields</span><span className="small muted">{[(e.ldgDay || e.ldgNight) && "landings", e.night && "night", e.solo && "solo", e.xc && "XC", e.inst && "instrument", e.approaches && "approaches", e.prep && "checkride prep"].filter(Boolean).join(" · ") || "landings, night, solo, XC, instrument"}</span></summary>
      <div className="fb fields">
        <label className="f">Landings day / night
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input inputMode="numeric" aria-label="Day landings" value={e.ldgDay ?? ""} onChange={(ev) => set({ ldgDay: ev.target.value })} />
            <input inputMode="numeric" aria-label="Night landings" value={e.ldgNight ?? ""} onChange={(ev) => set({ ldgNight: ev.target.value })} />
          </div>
        </label>
        <label className="f">Night hrs<input inputMode="decimal" value={e.night ?? ""} onChange={(ev) => set({ night: ev.target.value })} /></label>
        <label className="f">Solo hrs (of total)<input inputMode="decimal" value={e.solo ?? ""} onChange={(ev) => set({ solo: ev.target.value })} placeholder="0 = all dual" /></label>
        <label className="f">Cross-country hrs<input inputMode="decimal" value={e.xc ?? ""} onChange={(ev) => set({ xc: ev.target.value })} /></label>
        <label className="f">Instrument hrs<input inputMode="decimal" value={e.inst ?? ""} onChange={(ev) => set({ inst: ev.target.value })} placeholder="actual + hood" /></label>
        <label className="f">Approaches<input inputMode="numeric" value={e.approaches ?? ""} onChange={(ev) => set({ approaches: ev.target.value })} /></label>
        <label className="check full" style={{ borderBottom: 0 }}>
          <input type="checkbox" checked={!!e.prep} onChange={() => set({ prep: !e.prep })} />
          <span className="ct"><span>Checkride prep</span><small>Counts toward the 3 hr of practical test prep within 2 calendar months</small></span>
        </label>
      </div>
    </details>
  );
}

/** Every tail number we know: your aircraft, the school fleet and pack, and tails this student has flown. */
function useTailGroups(student: Student) {
  const own = useCollection<{ id: string; name: string; tails?: string } & BaseRec>("aircraft");
  const fleet = useSharedFleet().items;
  const split = (t?: string) => (t ?? "").toUpperCase().split(/[\s,;/]+/).filter((x) => /^[A-Z0-9-]{3,7}$/.test(x));
  const groups: { name: string; tails: string[] }[] = [];
  const seen = new Set<string>();
  for (const a of [...fleet, ...own].sort((x, y) => x.name.localeCompare(y.name))) {
    const tails = split(a.tails).filter((t) => !seen.has(t));
    tails.forEach((t) => seen.add(t));
    if (tails.length) groups.push({ name: a.name, tails });
  }
  const flown = [...new Set((student.log ?? []).map((x) => (x.tail ?? "").toUpperCase()).filter((t) => t && !seen.has(t)))];
  flown.forEach((t) => seen.add(t));
  if (flown.length) groups.push({ name: "Flown before", tails: flown });
  if (!groups.length) groups.push({ name: "Tails", tails: TAILS });
  return { groups, all: seen.size ? seen : new Set(TAILS) };
}

function TailPicker({ student, value, onChange }: { student: Student; value: string; onChange: (t: string) => void }) {
  const { groups, all } = useTailGroups(student);
  const [typing, setTyping] = useState(() => !!value && !all.has(value));
  if (typing) {
    return (
      <label className="f">Tail
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input autoFocus value={value} placeholder="N12345" onChange={(ev) => onChange(ev.target.value.toUpperCase())} />
          <button type="button" className="btn sm" onClick={() => setTyping(false)}>List</button>
        </div>
      </label>
    );
  }
  return (
    <label className="f">Tail
      <select value={all.has(value) ? value : ""} onChange={(ev) => (ev.target.value === "__other" ? setTyping(true) : onChange(ev.target.value))}>
        <option value="">Choose…</option>
        {/* Just the tail numbers: the aircraft type is already in the student's profile and the Aircraft page. */}
        {[...new Set(groups.flatMap((g) => g.tails))].sort().map((tn) => <option key={tn} value={tn}>{tn}</option>)}
        <option value="__other">Other (type it)…</option>
      </select>
    </label>
  );
}

/** Pick the syllabus lesson this entry covers and grade it right here, so logging and grading happen together. */
type Grade = (key: string, m: Mark | null, entryPatch?: Partial<LogEntry>) => void;
function SyllabusGrader({ s, e, set, onGrade }: { s: Student; e: LogEntry; set: (p: Partial<LogEntry>) => void; onGrade: Grade }) {
  const plan = guideFor(s);
  if (!plan) return null;
  const opts: { key: string; label: string; kind: string }[] = [];
  for (const sec of plan)
    for (const it of sec.items) {
      if (!isGradedItem(it[0])) continue;
      const d = pplDetail(it[0]);
      opts.push({ key: guideKey(sec.id, it[0]), label: it[1].replace(" — ", " · "), kind: d?.kind === "ground" ? "Ground" : d ? "Flight" : sec.n });
    }
  if (!opts.length) return null;
  const byLabel = opts.find((o) => e.lesson && o.label.toLowerCase() === e.lesson.trim().toLowerCase());
  // What was assigned for this flight last time, else the next lesson in order (never the plan being made right now).
  const nextFlight = s.nextFlight?.from === e.id ? guideProgress(s).nextItem : nextUp(s);
  const firstOpen = (kind: string) => opts.find((o) => o.kind === kind && !s.guide?.[o.key]);
  const key = e.syl ?? byLabel?.key ?? (e.kind === "ground" ? firstOpen("Ground")?.key : nextFlight ? guideKey(nextFlight.sec.id, nextFlight.item[0]) : undefined) ?? opts[0].key;
  const cur = guideMark(s, key)?.m;
  const groups = [...new Set(opts.map((o) => o.kind))];
  return (
    <div className="full sylgrade">
      <div className="kv row" style={{ gap: 4 }}>Syllabus lesson<InfoTip label="About syllabus grading">Saves to the Syllabus tab right away. Proficient counts the lesson as done.</InfoTip></div>
      <select value={key} aria-label="Syllabus lesson" onChange={(ev) => {
        const o = opts.find((x) => x.key === ev.target.value)!;
        set({ syl: o.key, ...(e.lesson?.trim() ? {} : { lesson: o.label }) });
      }}>
        {groups.map((gname) => (
          <optgroup key={gname} label={gname}>
            {opts.filter((o) => o.kind === gname).map((o) => <option key={o.key} value={o.key}>{o.label}{s.guide?.[o.key] ? " ✓" : ""}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="chips kindtabs gradeseg" role="radiogroup" aria-label="Grade this lesson">
        {MARK_ORDER.map((m) => (
          <button key={m} type="button" role="radio" className={"chip g" + m} aria-checked={cur === m} aria-pressed={cur === m}
            onClick={() => onGrade(key, cur === m ? null : m, e.syl ? undefined : { syl: key, ...(e.lesson?.trim() ? {} : { lesson: opts.find((o) => o.key === key)?.label }) })}>
            {MARK_LABEL[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

function EntryForm({ e, student, title, onChange, primary, remove, note, onGrade, onWrap }: {
  e: LogEntry;
  student: Student;
  onGrade?: Grade;
  title: string;
  onChange: (p: Partial<LogEntry>) => void;
  primary: { label: string; run: () => void };
  remove: { label: string; confirm: string; run: () => void; skipConfirm?: boolean };
  note: string;
  onWrap?: () => void; // editing a saved lesson: open its Wrap up sheet
}) {
  const [confirming, setConfirming] = useState(false);
  const set = onChange;
  return (
    <form className="card" onSubmit={(ev) => ev.preventDefault()}>
      <div className="row"><h3>{title}</h3><span className="spacer" /><span className="small savednote">✓ Saved</span><InfoTip label="About saving">{note}</InfoTip></div>
      <div className="fields">
        <label className="f">Type
          <select value={e.kind} onChange={(ev) => set({ kind: ev.target.value as LogEntry["kind"] })}>
            <option value="flight">Flight</option>
            <option value="ground">Ground</option>
          </select>
        </label>
        <label className="f">Date<input type="date" value={e.date} onChange={(ev) => set({ date: ev.target.value })} /></label>
        {e.kind === "flight" && (
          <>
            <TailPicker student={student} value={e.tail ?? ""} onChange={(tail) => set({ tail })} />
          </>
        )}
        {onGrade && e.kind === "ground" && guideFor(student)?.some((sec) => sec.items.some((it) => pplDetail(it[0])?.kind === "ground")) && (
          <GroundChecklist s={student} e={e} set={set} onGrade={onGrade} />
        )}
        {e.kind === "flight"
          ? <NoteSegments e={e} set={set} goal={student.goal} />
          : <label className="f full">Notes / debrief<textarea style={{ minHeight: 140 }} value={e.notes ?? ""} onChange={(ev) => set({ notes: ev.target.value, segs: undefined })} /></label>}
      </div>
      {confirming ? (
        <div key="confirm" className="row confirmbar">
          <span className="small">{remove.confirm}</span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Keep it</button>
          <button type="button" className="btn danger" onClick={() => { setConfirming(false); remove.run(); }}>{remove.label}</button>
        </div>
      ) : (
        <div key="actions" className="row">
          <button type="button" className="btn danger sm" onClick={() => (remove.skipConfirm ? remove.run() : setConfirming(true))}>{remove.label}</button>
          <span className="spacer" />
          {onWrap && <button type="button" className="btn" onClick={onWrap}>Wrap up</button>}
          <button type="button" className="btn primary" onClick={primary.run}>{primary.label}</button>
        </div>
      )}
    </form>
  );
}

function Syllabus({ s, update }: P) {
  const plan = guideFor(s);
  const info = syllabusInfo(s.goal);
  const g = s.guide ?? {};
  const toggle = (key: string) => {
    const n = { ...g };
    if (n[key]) delete n[key];
    else n[key] = todayStr();
    update({ guide: n });
  };
  const prog = guideProgress(s);
  const mark = (key: string, m: Mark | null) => update(setGuideMark(s, key, m));
  // Flight / Ground switch inside each stage of the named syllabus; remembered on this device.
  const [kindTab, setKindTab] = useState<"Flight" | "Ground">(() => { try { return localStorage.getItem("cfi.v1.sylkind") === "Ground" ? "Ground" : "Flight"; } catch { return "Flight"; } });
  const pickKind = (t: "Flight" | "Ground") => { setKindTab(t); try { localStorage.setItem("cfi.v1.sylkind", t); } catch { /* private mode */ } };
  // Lessons (anything graded) vs. checklists (paperwork, endorsements, maneuver list) on separate pages.
  const [view, setView] = useState<"Lessons" | "Checklists">(() => { try { return localStorage.getItem("cfi.v1.sylview") === "Checklists" ? "Checklists" : "Lessons"; } catch { return "Lessons"; } });
  const pickView = (v: "Lessons" | "Checklists") => { setView(v); try { localStorage.setItem("cfi.v1.sylview", v); } catch { /* private mode */ } };
  const isLessonSec = (sec: { items: [string, string, string?][] }) => sec.items.some((it) => isGradedItem(it[0]));
  const lessonSecs = (plan ?? []).filter(isLessonSec);
  const checkSecs = (plan ?? []).filter((sec) => !isLessonSec(sec));
  const checkTotal = checkSecs.reduce((a, sec) => a + sec.items.length, 0);
  const checkDone = checkSecs.reduce((a, sec) => a + sec.items.filter((it) => g[guideKey(sec.id, it[0])]).length, 0);
  const shownSecs = view === "Lessons" ? lessonSecs : checkSecs;
  return (
    <section className="list">
      <div className="chips kindtabs" role="tablist" aria-label="Syllabus view">
        {(["Lessons", "Checklists"] as const).map((v) => (
          <button key={v} role="tab" className="chip" aria-pressed={view === v} aria-selected={view === v} onClick={() => pickView(v)}>
            {v}{v === "Checklists" && checkTotal ? <span className="muted"> {checkDone}/{checkTotal}</span> : null}
          </button>
        ))}
      </div>
      {view === "Lessons" && <MarkLegend />}
      {view === "Checklists" && <div className="mlegend small"><span className="muted">Paperwork, endorsements and maneuvers</span><InfoTip label="About checklists">Check each one off when it's done. These don't get graded.</InfoTip></div>}
      {plan ? (
        <>
          {view === "Lessons" && <div className="card">
            <div className="row">
              <h3><IconChip icon="chart" tone="green" />Training plan</h3>
              <span className="spacer" />
              <span className="mono small">{prog.done}/{prog.total}</span>
            </div>
            <Bar value={prog.done} total={prog.total} />
            {prog.next && <div className="small">Next lesson: <b>{prog.next}</b></div>}
            {info && (
              <details className="fold sub">
                <summary><span className="ft small">How this syllabus works</span></summary>
                <div className="fb small">
                  <ul className="plist">{info.principles.map((p) => <li key={p}>{p}</li>)}</ul>
                  <div className="kv" style={{ marginTop: 6 }}>Running through every stage</div>
                  <ul className="plist">{info.running.map((r) => <li key={r.id}><b>{r.name}:</b> {r.detail}</li>)}</ul>
                </div>
              </details>
            )}
          </div>}
          {shownSecs.map((sec) => {
            const n = sec.items.filter((it) => g[guideKey(sec.id, it[0])]).length;
            const full = n === sec.items.length;
            return (
              <details key={sec.id} className="fold stage">
                <summary>
                  <span className="ft">{sec.n}</span>
                  <span className={"mono small " + (full ? "pill p-good" : "muted")}>{n}/{sec.items.length}</span>
                </summary>
                <div className="fb">
                  {sec.note && <p className="secnote">{sec.note}</p>}
                  {sec.id === "s1" && <Coverage guide={g} />}
                  {hasBoth(sec) && (
                    <div className="chips kindtabs" role="tablist" aria-label="Lesson type">
                      {(["Flight", "Ground"] as const).map((t) => {
                        const items = sec.items.filter((it) => kindOf(it[0]) === t);
                        const d = items.filter((it) => g[guideKey(sec.id, it[0])]).length;
                        return <button key={t} role="tab" className="chip" aria-pressed={kindTab === t} aria-selected={kindTab === t} onClick={() => pickKind(t)}>{t} <span className="muted">{d}/{items.length}</span></button>;
                      })}
                    </div>
                  )}
                  <div className="checks">
                    {sec.items.filter((it) => !hasBoth(sec) || kindOf(it[0]) === kindTab).map((it) => {
                      const key = guideKey(sec.id, it[0]);
                      const d = pplDetail(it[0]);
                      if (d && (d.kind === "flight" || d.kind === "ground")) return <PlanLesson key={key} k={key} d={d} value={guideMark(s, key)} onSet={(m) => mark(key, m)} />;
                      const L = sec.id === "s1" ? PRESOLO[it[0]] : undefined;
                      if (L) return <Lesson key={key} k={key} label={it[1]} when={it[2]} L={L} s={s} mark={mark} />;
                      if (isGradedItem(it[0])) return <MarkRow key={key} label={it[1]} when={it[2]} value={guideMark(s, key)} onSet={(m) => mark(key, m)} />;
                      return <CheckRow key={key} label={it[1]} when={it[2]} date={g[key]} onToggle={() => toggle(key)} />;
                    })}
                  </div>
                  {view === "Lessons" && (
                    <details className="fold sub">
                      <summary><span className="ft small">Stage videos & resources</span></summary>
                      <div className="fb"><LessonExtras k={"guide-" + sec.id} /></div>
                    </details>
                  )}
                </div>
              </details>
            );
          })}
        </>
      ) : (
        view === "Lessons" && <div className="empty">There's no stage plan for {s.goal} yet. Use the maneuver checklist under Checklists.</div>
      )}
      {view === "Checklists" && <Topics s={s} update={update} open={false} />}
    </section>
  );
}

function CheckRow({ label, when, date, onToggle, strong }: { label: string; when?: string; date?: string; onToggle: () => void; strong?: boolean }) {
  return (
    <label className={"check" + (date ? " done" : "")}>
      <input type="checkbox" checked={!!date} onChange={onToggle} />
      <span className="ct">
        <span style={strong ? { fontWeight: 600 } : undefined}>{label}</span>
        {when && <small>Done when: {when}</small>}
      </span>
      {date && <span className="when">{fmtDate(date)}</span>}
    </label>
  );
}

function Lesson({ k, label, when, L, s, mark }: {
  k: string; label: string; when?: string; L: PresoloLesson; s: Student; mark: (key: string, m: Mark | null) => void;
}) {
  const subs = L.sub.map((_, i) => guideMark(s, k + "." + (i + 1))?.m);
  const cnt = (m: Mark) => subs.filter((x) => x === m).length;
  const result = guideMark(s, k);
  return (
    <details className="lesson">
      <summary>
        <span className="lcode">{label.split(" — ")[0]}</span>
        <span className={"ln" + (result?.m === "G" ? " ldone" : "")}>{label.split(" — ").slice(1).join(" — ") || label}</span>
        <span className="mcount">
          {(["G", "Y", "R"] as Mark[]).map((m) => (cnt(m) ? <span key={m} className={"mdot " + m}>{cnt(m)}</span> : null))}
          <span className="mono small muted">/{L.sub.length}</span>
        </span>
        {result && <span className={"mdot big " + result.m} title={MARK_LABEL[result.m]} />}
      </summary>
      <div className="lbody">
        <p className="secnote"><b>{L.time}</b>{L.scen ? " · " + L.scen : ""}</p>
        <div className="checks">
          {L.sub.map((sub, i) => {
            const sk = k + "." + (i + 1);
            return (
              <MarkRow key={sk} label={sub[0]} value={guideMark(s, sk)} onSet={(m) => mark(sk, m)}
                tags={<>
                  {sub[1] && <span className="tag" title="61.87(d) solo endorsement items">{sub[1].split(",").map((x) => "d" + x).join(" ")}</span>}
                  {sub[2] && <span className="tag bsc" title="First-solo stage check items">SC {sub[2].replace(/,/g, " ")}</span>}
                </>} />
            );
          })}
        </div>
        {L.take && <p className="take">Student takes over: <b>{L.take}</b></p>}
        <LessonExtras k={k} />
        <div className="checks lessondone">
          <MarkRow label="Lesson result" when={when} value={result} onSet={(m) => mark(k, m)} strong />
        </div>
      </div>
    </details>
  );
}

/** A lesson or ground module from the named Private Pilot syllabus, with everything the syllabus says about it. */
function PlanLesson({ k, d, value, onSet }: { k: string; d: PlanDetail; value?: { m: Mark; d?: string }; onSet: (m: Mark | null) => void }) {
  const [editing, setEditing] = useState(false);
  const isEdited = !!pplEdits()[d.id];
  const List = ({ title, items, ordered }: { title: string; items?: string[]; ordered?: boolean }) =>
    items?.length ? (
      <div className="pblock">
        <div className="kv">{title}</div>
        {ordered ? <ol className="plist">{items.map((x) => <li key={x}>{x}</li>)}</ol> : <ul className="plist">{items.map((x) => <li key={x}>{x}</li>)}</ul>}
      </div>
    ) : null;
  const Line = ({ title, text }: { title: string; text?: string | null }) => (text ? <div className="pblock"><span className="kv">{title}</span> <span>{text}</span></div> : null);
  return (
    <details className={"lesson plesson" + (value ? " m" + value.m : "")}>
      <summary>
        {d.code ? <span className="lcode">{d.code}</span> : <span className="lcode fl" aria-hidden="true">✈</span>}
        <span className={"ln" + (value?.m === "G" ? " ldone" : "")}>{d.name}{d.repeatable ? <small className="muted"> · repeat as needed</small> : null}{isEdited ? <small className="edtag"> · edited</small> : null}</span>
        {value?.d && <span className="mdate small">{MARK_LABEL[value.m]} · {fmtDate(value.d)}</span>}
        <button type="button" className={"mball" + (value ? " " + value.m : "")}
          aria-label={`${d.name}: ${value ? MARK_LABEL[value.m] : "not graded"}. Tap to change.`}
          title={value ? MARK_LABEL[value.m] : "Not graded"}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSet(NEXT_MARK[value?.m ?? ""]); }} />
      </summary>
      <div className="lbody">
        {d.kind === "ground" ? (
          <>
            <Line title="Due" text={d.due} />
            {d.covers?.length ? <div className="pblock"><div className="kv">Covers</div><div className="pchips">{d.covers.map((c) => <span key={c}>{c}</span>)}</div></div> : null}
            <List title="Oral check" items={d.oralCheck} ordered />
          </>
        ) : (
          <>
            <Line title="Objective" text={d.objective} />
            {d.doneWhen && <div className="pblock pdone"><span className="kv">Done when</span> {d.doneWhen}</div>}
            {d.route && <Line title="Route" text={d.route.join(" → ") + (d.approxTotalNm ? ` · about ${d.approxTotalNm} nm` : "")} />}
            <Line title="Meets" text={d.meets} />
            <List title="Brief" items={d.briefing} />
            <List title="In flight" items={d.inFlight} />
            <List title="Steps" items={d.steps} ordered />
            <List title="Profile" items={d.profile} />
            <Line title="Pre-solo written" text={d.presoloWritten} />
            <Line title="Hood" text={d.hood} />
            <Line title="Before the first one" text={d.beforeFirst} />
            <Line title="Each flight" text={d.eachFlight} />
            <Line title="Requirement" text={d.requirement} />
            <Line title="Checked by" text={d.checkedBy} />
            {d.groundPrereqs?.length ? <Line title="Ground first" text={d.groundPrereqs.map((g) => { const x = pplDetail(g); return x ? `${x.code} ${x.name}` : g; }).join(" · ")} /> : null}
            {d.endorsements?.length ? <Line title="Endorsements" text={d.endorsements.join(" · ")} /> : null}
            <Line title="Note" text={d.note} />
            <Line title="CFI note" text={d.cfiNote} />
          </>
        )}
        <LessonExtras k={k} />
        <button type="button" className="linkbtn editsyl" onClick={() => setEditing(true)}>Edit this {d.kind === "ground" ? "module" : "lesson"}'s text</button>
        {editing && <PlanEditor id={d.id} onClose={() => setEditing(false)} />}
      </div>
    </details>
  );
}

/** Flight lessons vs. ground work (modules, written gates, knowledge test) in the named syllabus. */
const kindOf = (k: string): "Flight" | "Ground" | null => {
  const d = pplDetail(k);
  if (!d) return null;
  return d.kind === "flight" ? "Flight" : "Ground";
};
const hasBoth = (sec: { items: [string, string, string?][] }) =>
  sec.items.some((it) => kindOf(it[0]) === "Flight") && sec.items.some((it) => kindOf(it[0]) === "Ground");

const NEXT_MARK: Record<string, Mark | null> = { "": "R", R: "Y", Y: "G", G: null };

function MarkLegend() {
  return (
    <div className="mlegend small">
      {MARK_ORDER.map((m) => <span key={m}><span className={"mdot " + m} /> {MARK_LABEL[m]}</span>)}
      <InfoTip label="How grading works">Tap a lesson's circle to cycle blank → Introduced → Practiced → Proficient → blank. Proficient counts the lesson as done.</InfoTip>
    </div>
  );
}

function MarkRow({ label, when, value, onSet, strong, tags }: {
  label: string; when?: string; value?: { m: Mark; d?: string }; onSet: (m: Mark | null) => void; strong?: boolean; tags?: React.ReactNode;
}) {
  return (
    <div className={"check mrow" + (value ? " m" + value.m : "")}>
      <span className="ct">
        <span style={strong ? { fontWeight: 600 } : undefined}>{label}</span>
        {when && <small>Done when: {when}</small>}
        {value?.d && <small className="mdate">{MARK_LABEL[value.m]} · {fmtDate(value.d)}</small>}
        {tags && <span className="tagline">{tags}</span>}
      </span>
      <button type="button" className={"mball" + (value ? " " + value.m : "")}
        aria-label={`${label}: ${value ? MARK_LABEL[value.m] : "not graded"}. Tap to change.`}
        title={value ? MARK_LABEL[value.m] : "Not graded"}
        onClick={() => onSet(NEXT_MARK[value?.m ?? ""])} />
    </div>
  );
}

function Coverage({ guide }: { guide: Record<string, string> }) {
  const { d87, stage } = coverage(guide);
  const bd = stage.reduce((a, x) => a + x.d, 0), bt = stage.reduce((a, x) => a + x.cnt, 0);
  return (
    <div className="cov">
      <div className="kv">61.87(d) solo endorsement items covered · <b className="mono">{D87.filter((_, i) => d87.has(i + 1)).length}/{D87.length}</b></div>
      <div className="covg">
        {D87.map((t, i) => <span key={i} className={"cv" + (d87.has(i + 1) ? " on" : "")}>({i + 1}) {t}</span>)}
      </div>
      <div className="kv">First solo stage check items covered · <b className="mono">{bd}/{bt}</b></div>
      <div className="covg">
        {stage.map((x, i) => (
          <span key={i} className={"cv" + (x.d === x.cnt ? " on" : x.d ? " part" : "")}>{i + 1}. {x.n} <span className="mono">{x.d}/{x.cnt}</span></span>
        ))}
      </div>
    </div>
  );
}

function Topics({ s, update, open }: P & { open: boolean }) {
  const topics = topicsFor(s);
  const [extra, setExtra] = useState("");
  const marks = topics.map((t) => topicMark(s, t)?.m);
  const cnt = (m: Mark) => marks.filter((x) => x === m).length;
  return (
    <details className="fold" open={open}>
      <summary>
        <span className="ft">Maneuver checklist</span>
        <span className="mcount">
          {(["G", "Y", "R"] as Mark[]).map((m) => (cnt(m) ? <span key={m} className={"mdot " + m}>{cnt(m)}</span> : null))}
          <span className="mono small muted">/{topics.length}</span>
        </span>
      </summary>
      <div className="fb">
        <div className="checks">
          {topics.map((t) => <MarkRow key={t} label={t} value={topicMark(s, t)} onSet={(m) => update(setTopicMark(s, t, m))} />)}
        </div>
        <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => {
          e.preventDefault();
          if (extra.trim()) update({ extraTopics: [...(s.extraTopics ?? []), extra.trim()] });
          setExtra("");
        }}>
          <input placeholder="Add a topic for this student…" value={extra} onChange={(e) => setExtra(e.target.value)} style={{ flex: 1 }} />
          <button className="btn">Add</button>
        </form>
      </div>
    </details>
  );
}

function Ground({ s, update }: P) {
  const g = groundFor(s);
  const prefix = "gr-" + (s.goal === "Instrument" || s.goal === "CFII" ? "ir" : s.goal === "CFI" ? "cfi" : "ppl") + "-";
  const done = new Set(s.ground ?? []);
  const toggle = (k: string) => {
    const n = new Set(done);
    n.has(k) ? n.delete(k) : n.add(k);
    update({ ground: [...n] });
  };
  return (
    <section className="list">
      <div className="muted small">{g.area}</div>
      {g.tasks.map((t) => {
        const items = t.i.filter((i) => !i.startsWith("#"));
        const n = items.filter((i) => done.has(groundKey(t.t, i))).length;
        return (
          <details key={t.t} className="fold">
            <summary>
              <span className="code">{t.lab ?? "Task " + t.t}</span>
              <span className="ft">{t.n}</span>
              <span className="mono small muted">{n}/{items.length}</span>
            </summary>
            <div className="fb">
              <div className="checks">
                {t.i.map((i) =>
                  i.startsWith("#") ? (
                    <div key={i} className="ghead">{i.slice(1)}</div>
                  ) : (
                    <label key={i} className={"check" + (done.has(groundKey(t.t, i)) ? " done" : "")}>
                      <input type="checkbox" checked={done.has(groundKey(t.t, i))} onChange={() => toggle(groundKey(t.t, i))} />
                      <span className="ct"><span>{i}</span></span>
                    </label>
                  ),
                )}
              </div>
              <LessonExtras k={prefix + t.t} />
            </div>
          </details>
        );
      })}
    </section>
  );
}

function StudentMocks({ s }: { s: Student }) {
  const rides = useCollection<Ride>("rides")
    .filter((r) => r.studentId === s.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!rides.length) return <div className="empty">No mock checkrides yet. Use “+ Mock checkride” above.</div>;
  return (
    <section className="list">
      {rides.map((r) => {
        const c = { S: 0, W: 0, U: 0 };
        Object.values(r.grades).forEach((g) => c[g]++);
        return (
          <Link key={r.id} className="lrow" to={"/mocks/" + r.id} state={{ from: `/students/${s.id}?tab=Mocks` }}>
            <div className="who">
              <div className="name">{BANKS[r.bank]?.short ?? r.bank} {r.kind.toLowerCase()}{r.series ? ` · Part ${r.part ?? 1}` : ""}</div>
              <div className="sub">{fmtDate(r.date)}{r.examiner ? " · " + examinerName(examinerCode(r.examiner)) + " style" : ""}</div>
            </div>
            <div className="row"><span className="gp S">{c.S}</span><span className="gp W">{c.W}</span><span className="gp U">{c.U}</span></div>
            <div>{r.result && <span className="pill p-acc">{r.result}</span>}</div>
          </Link>
        );
      })}
    </section>
  );
}
