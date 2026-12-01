import InfoTip from "../components/InfoTip";
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BackLink, Bar, useCopy } from "../components/ui";
import { BANKS, GRADE_LABEL, KINDS, RESULTS, useFullBank, type Question } from "../lib/banks";
import { fmtDate, put, remove, todayStr, useCollection, useRecord } from "../lib/store";
import { continueSeries, partOf, priorGrades, seriesGrades, seriesParts, type PriorGrade } from "../lib/mockSeries";
import { mockText, type SeriesInfo } from "../lib/mockText";
import FlightMock, { flightSummary } from "../components/FlightMock";
import { taskStatus } from "../data/acsFlight";
import { firstName, smsHref, type TextMode } from "../lib/studentText";
import type { Grade, Ride, Student } from "../lib/types";
import { examinerCode, examinerName, exText } from "../lib/examiners";
import { useProfile } from "../lib/profile";

const GRADES: Grade[] = ["S", "W", "U"];

export default function MockRide() {
  const { id } = useParams();
  const r = useRecord<Ride>("rides", id);
  const students = useCollection<Student>("students");
  const rides = useCollection<Ride>("rides");
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from; // opened from a student's page
  useProfile(); // re-render when your private examiner key changes
  const [showDone, setShowDone] = useState(false);
  const [view, setView] = useState<"oral" | "flight">("oral");
  const copy = useCopy();
  const [focus, setFocus] = useState<string>("");
  const [showKeys, setShowKeys] = useState(false);
  const [only, setOnly] = useState<"all" | "open" | "weak">("all");
  const [confirmDel, setConfirmDel] = useState(false);

  const bank = useFullBank(r?.bank);
  const meta = r ? BANKS[r.bank] : undefined;
  const counts = useMemo(() => {
    const c = { S: 0, W: 0, U: 0 };
    Object.values(r?.grades ?? {}).forEach((g) => c[g]++);
    return c;
  }, [r?.grades]);

  if (!r || !meta) {
    return <div className="page"><div className="empty">Mock checkride not found. <Link to="/mocks">Back</Link></div></div>;
  }
  if (!bank) {
    return <div className="page"><div className="empty">Loading {meta.name} questions…</div></div>;
  }
  const examinerFocus = focus || examinerCode(r.examiner);
  // Oral, Flight, or both (with a switch).
  const hasOral = r.kind !== "Flight";
  const hasFlight = r.kind !== "Oral";
  const showOral = hasOral && (!hasFlight || view === "oral");
  const showFlight = hasFlight && (!hasOral || view === "flight");
  const fsum = flightSummary(r);
  // A later part of a series: what earlier parts already covered.
  const parts = seriesParts(rides, r);
  const part = partOf(r);
  const isLater = part > 1;
  const prior = isLater ? priorGrades(rides, r) : {};
  const latest = parts[parts.length - 1]?.id === r.id;
  const nextPart = parts.find((p) => partOf(p) === part + 1);
  const prevPart = parts.find((p) => partOf(p) === part - 1);
  const combined = seriesGrades(rides, r);
  const doneBefore = (qid: string) => prior[qid]?.g === "S" && !r.grades[qid]; // Satisfactory earlier: hidden unless asked
  const reask = (qid: string) => prior[qid] && prior[qid].g !== "S";
  const update = (p: Partial<Ride>) => put("rides", { ...r, ...p });
  const grade = (qid: string, g: Grade) => {
    const grades = { ...r.grades };
    if (grades[qid] === g) delete grades[qid];
    else grades[qid] = g;
    update({ grades });
  };
  const total = bank.sections.reduce((a, s) => a + s.qs.length, 0);
  const graded = counts.S + counts.W + counts.U;
  const student = students.find((s) => s.id === r.studentId);

  const visible = (q: Question) => {
    if (examinerFocus && !q[4]?.[examinerFocus]) return false;
    if (isLater && reask(q[0])) return false; // shown up top instead
    if (isLater && doneBefore(q[0]) && !showDone) return false;
    if (only === "open" && r.grades[q[0]]) return false;
    if (only === "weak" && !["W", "U"].includes(r.grades[q[0]])) return false;
    return true;
  };

  const debrief = () => {
    let out = `${bank.short} mock ${r.kind.toLowerCase()} debrief${isLater || nextPart ? ` (part ${part})` : ""}: ${student?.name ?? r.student ?? "Student"} (${fmtDate(r.date)})\n`;
    if (r.examiner) out += `Run in the style of: ${examinerName(examinerCode(r.examiner))}\n`;
    out += `S ${counts.S} · W ${counts.W} · U ${counts.U}${r.result ? " · " + r.result : ""}\n`;
    for (const s of bank.sections) {
      const items = s.qs.filter((q) => ["W", "U"].includes(r.grades[q[0]]) || r.qnotes[q[0]]);
      const sn = r.sections[s.id]?.note;
      if (!items.length && !sn) continue;
      out += `\n${s.t}\n`;
      if (sn) out += `  Note: ${sn}\n`;
      for (const q of items) {
        out += `  [${r.grades[q[0]] ?? "–"}] ${exText(q[1])}${r.qnotes[q[0]] ? " — " + r.qnotes[q[0]] : ""}\n      Review: ${exText(q[3])}\n`;
      }
    }
    if (hasFlight && fsum.flown) {
      out += `\nFlight: ${fsum.in} of ${fsum.flown} tasks in tolerance\n`;
      for (const ft of fsum.tasks) {
        const res = r.flight?.[ft.id];
        const st = taskStatus(ft, res);
        if (st === "open") continue;
        const outs = ft.tol.filter((_, i) => res?.marks?.[i] === "out");
        out += `  [${st === "in" ? "IN" : st === "out" ? "OUT" : "–"}] ${ft.name}${outs.length ? " — out: " + outs.join("; ") : ""}${res?.note ? " — " + res.note : ""}\n`;
      }
    }
    if (r.overall) out += `\nOverall: ${r.overall}\n`;
    return out;
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          {from ? <BackLink to={from} label={(student?.name ?? r.student ?? "Student").split(" ")[0]} /> : <BackLink to="/mocks" label="Checkrides" />}
          <h1 style={{ marginTop: 6 }}>{bank.name}</h1>
          <div className="muted small">
            {student ? <Link to={"/students/" + student.id}>{student.name}</Link> : r.student ? r.student + " (not on roster)" : "No student"} · {fmtDate(r.date)}
          </div>
        </div>
        <button className="btn" onClick={() => copy(debrief(), "Grading sheet copied")}>Copy grading sheet</button>
      </header>

      <details className="fold">
        <summary><span className="ft">Checkride details</span><span className="small muted">{r.kind}{r.examiner ? ` · ${examinerName(examinerCode(r.examiner))} style` : ""}</span></summary>
        <div className="fb fields">
          <label className="f">Student
            <select value={r.studentId ?? "__other"} onChange={(e) => {
              if (e.target.value === "__other") return update({ studentId: undefined });
              const s = students.find((x) => x.id === e.target.value);
              update({ studentId: s?.id, student: s?.name ?? "" });
            }}>
              <option value="__other">Not on my roster</option>
              {[...students].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {!r.studentId && (
            <>
              <label className="f">Their name<input value={r.student ?? ""} onChange={(e) => update({ student: e.target.value })} placeholder="Name" /></label>
              <label className="f">Phone (optional)<input type="tel" value={r.contact ?? ""} onChange={(e) => update({ contact: e.target.value })} placeholder="For texting the debrief" /></label>
            </>
          )}
          <label className="f">Date<input type="date" value={r.date} onChange={(e) => update({ date: e.target.value })} /></label>
          <label className="f">Type
            <select value={r.kind} onChange={(e) => update({ kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
          </label>
          <label className="f">Run it like
            <select value={examinerCode(r.examiner)} onChange={(e) => update({ examiner: e.target.value })}>
              <option value="">Any examiner</option>
              {bank.examiners.map((x) => <option key={x} value={x}>{examinerName(x)}</option>)}
            </select>
          </label>
          <label className="f">Aircraft<input value={r.aircraft ?? ""} onChange={(e) => update({ aircraft: e.target.value })} /></label>
          <label className="f">Route<input value={r.route ?? ""} onChange={(e) => update({ route: e.target.value })} /></label>
        </div>
      </details>

      {hasFlight && hasOral && (
        <div className="chips kindtabs" role="tablist" aria-label="Oral or flight">
          {(["oral", "flight"] as const).map((v) => (
            <button key={v} role="tab" className="chip" aria-pressed={view === v} aria-selected={view === v} onClick={() => setView(v)}>
              {v === "oral" ? `Oral · ${graded}/${total}` : `Flight · ${fsum.flown}/${fsum.tasks.length}`}
            </button>
          ))}
        </div>
      )}
      {showOral && (<>
      {(isLater || nextPart) && (() => {
        const covered = Object.keys(combined).length;
        const sat = Object.values(combined).filter((g) => g === "S").length;
        return (
          <section className="card seriescard">
            <div className="row">
              <b>Part {part}</b>
              <span className="small muted">{prevPart ? <>continues <Link to={"/mocks/" + prevPart.id}>Part {part - 1}</Link> from {fmtDate(prevPart.date)}</> : "first session"}</span>
              <span className="spacer" />
              {nextPart && <Link className="small" to={"/mocks/" + nextPart.id}>Part {part + 1} →</Link>}
            </div>
            <Bar value={covered} total={total} />
            <div className="small muted">Across the series: {covered} of {total} questions asked · {sat} Satisfactory · {total - covered} not covered yet</div>
          </section>
        );
      })()}

      {isLater && (() => {
        const qs = bank.sections.flatMap((sec) => sec.qs.filter((q) => reask(q[0]) && (!examinerFocus || q[4]?.[examinerFocus])));
        if (!qs.length) return null;
        const left = qs.filter((q) => !r.grades[q[0]]).length;
        return (
          <details className="fold reask">
            <summary><span className="ft">Re-ask from last time</span><InfoTip label="About re-ask">Questions graded W or U in an earlier part. Re-grade them here; the newest grade counts for the series.</InfoTip><span className="mono small muted">{left ? `${left} left` : "all re-asked"}</span></summary>
            <div className="fb">
              {qs.map((q) => (
                <QuestionRow key={q[0]} q={q} grade={r.grades[q[0]]} prev={prior[q[0]]} note={r.qnotes[q[0]] ?? ""} showKey={showKeys}
                  onGrade={(g) => grade(q[0], g)}
                  onNote={(txt) => { const qnotes = { ...r.qnotes }; if (txt) qnotes[q[0]] = txt; else delete qnotes[q[0]]; update({ qnotes }); }} />
              ))}
            </div>
          </details>
        );
      })()}

      <div className="row" style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--bg)", padding: "8px 0" }}>
        <div className="chips">
          {(["all", "open", "weak"] as const).map((o) => (
            <button key={o} className="chip" aria-pressed={only === o} onClick={() => setOnly(o)}>
              {o === "all" ? "All" : o === "open" ? "Ungraded" : "W / U"}
            </button>
          ))}
          {bank.examiners.length > 0 && (
            <select value={focus} onChange={(e) => setFocus(e.target.value)} style={{ width: "auto", padding: "4px 8px", fontSize: 13 }} aria-label="Examiner focus">
              <option value="">{r.examiner ? `${examinerName(examinerCode(r.examiner))}'s gouge` : "Every question"}</option>
              {bank.examiners.filter((x) => x !== examinerCode(r.examiner)).map((x) => <option key={x} value={x}>{examinerName(x)}'s gouge</option>)}
            </select>
          )}
          <button className="chip" aria-pressed={showKeys} onClick={() => setShowKeys(!showKeys)}>Answer keys</button>
          {isLater && <button className="chip" aria-pressed={showDone} onClick={() => setShowDone(!showDone)}>Show earlier S</button>}
        </div>
        <span className="spacer" />
        <span className="small mono">{graded}/{total}</span>
        <span className="gp S">{counts.S}</span><span className="gp W">{counts.W}</span><span className="gp U">{counts.U}</span>
      </div>

      {bank.sections.map((sec) => {
        const qs = sec.qs.filter(visible);
        const hidden = isLater && !showDone ? sec.qs.filter((q) => doneBefore(q[0])).length : 0;
        if (!qs.length) return hidden && only === "all" && !examinerFocus ? <div key={sec.id} className="small muted secdone">✓ {sec.t}: all {hidden} Satisfactory in earlier parts</div> : null;
        const n = sec.qs.filter((q) => (isLater ? combined[q[0]] : r.grades[q[0]])).length;
        return (
          <details key={sec.id} className="fold">
            <summary>
              <span className="ft">{sec.t}</span>
              <span className="mono small muted">{n}/{sec.qs.length}</span>
            </summary>
            <div className="fb">
              {sec.intro && <p className="muted small" style={{ marginTop: 0 }}>{exText(sec.intro)}</p>}
              {hidden > 0 && <p className="small muted" style={{ marginTop: 0 }}>{hidden} Satisfactory in an earlier part, hidden.</p>}
              {qs.map((q) => (
                <QuestionRow key={q[0]} q={q} grade={r.grades[q[0]]} prev={prior[q[0]]} note={r.qnotes[q[0]] ?? ""} showKey={showKeys}
                  onGrade={(g) => grade(q[0], g)}
                  onNote={(t) => {
                    const qnotes = { ...r.qnotes };
                    if (t) qnotes[q[0]] = t;
                    else delete qnotes[q[0]];
                    update({ qnotes });
                  }} />
              ))}
              <label className="f" style={{ marginTop: 10 }}>Section notes
                <textarea value={r.sections[sec.id]?.note ?? ""} onChange={(e) =>
                  update({ sections: { ...r.sections, [sec.id]: { ...r.sections[sec.id], note: e.target.value } } })} />
              </label>
            </div>
          </details>
        );
      })}
      </>)}
      {showFlight && <FlightMock r={r} update={update} />}

      <section className="card">
        <h3>Overall</h3>
        <Bar value={graded} total={total} />
        <div className="fields">
          <label className="f full">Result
            <select value={r.result ?? ""} onChange={(e) => update({ result: e.target.value })}>
              <option value="">Result…</option>
              {RESULTS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label className="f full">Overall debrief
            <textarea style={{ minHeight: 110 }} value={r.overall ?? ""} onChange={(e) => update({ overall: e.target.value })} />
          </label>
        </div>
        <div className="row">
          {!confirmDel ? (
            <button className="btn danger sm" onClick={() => setConfirmDel(true)}>Delete mock</button>
          ) : (
            <>
              <span className="small">Delete this mock checkride?</span>
              <button className="btn danger sm" onClick={() => { remove("rides", r.id); nav("/mocks"); }}>Yes, delete</button>
              <button className="btn sm" onClick={() => setConfirmDel(false)}>Cancel</button>
            </>
          )}
          <span className="spacer" />
          <button className="btn" onClick={() => copy(debrief(), "Grading sheet copied")}>Copy grading sheet</button>
        </div>
        {latest && graded > 0 && (
          <div className="row controw">
            <span className="small muted row" style={{ gap: 4 }}>Didn't get through it all?<InfoTip label="About continuing">The next part is its own log. It hides what's already Satisfactory, starts with the W/U ones, and leaves the rest in their sections.</InfoTip></span>
            <button className="btn primary" onClick={() => nav("/mocks/" + continueSeries(rides, r, todayStr()).id, { state: from ? { from } : undefined })}>Continue in a new session</button>
          </div>
        )}
      </section>

      <MockTextCard r={r} bank={bank} student={student} update={update}
        series={isLater ? { part, prevDate: prevPart?.date ?? "", reasked: Object.keys(prior).filter((q) => reask(q) && r.grades[q]).length, left: total - Object.keys(combined).length } : undefined} />
    </div>
  );
}

function QuestionRow({ q, grade, prev, note, showKey, onGrade, onNote }: {
  q: Question; grade?: Grade; prev?: PriorGrade; note: string; showKey: boolean; onGrade: (g: Grade) => void; onNote: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const ex = Object.entries(q[4] ?? {});
  return (
    <div className="q">
      <div className="qt">
        {exText(q[1])}
        {ex.map(([name, lvl]) => (
          <span key={name} className={"ex" + (lvl === 2 ? " hot" : "")} title={lvl === 2 ? `${examinerName(name)} spends real time here` : `On ${examinerName(name)}'s gouge`}>
            {examinerName(name)}{lvl === 2 ? " ★" : ""}
          </span>
        ))}
        {prev && (
          <span className={"prevg " + (grade ?? prev.g)} title={`Part ${prev.part}, ${fmtDate(prev.date)}`}>
            {grade && grade !== prev.g ? `${prev.g} → ${grade}` : `${prev.g} · Part ${prev.part}`}
          </span>
        )}
      </div>
      <div className="g" role="group" aria-label="Grade">
        {GRADES.map((g) => (
          <button key={g} className={g} aria-pressed={grade === g} title={GRADE_LABEL[g]} onClick={() => onGrade(g)}>{g}</button>
        ))}
      </div>
      {(showKey || open) && (
        <div className="key">{exText(q[2])}<span className="ref">{exText(q[3])}</span></div>
      )}
      <div className="qx">
        {!showKey && <button className="linkbtn" onClick={() => setOpen(!open)}>{open ? "Hide answer" : "Answer"}</button>}
        {!note && !noteOpen && <button className="linkbtn" onClick={() => setNoteOpen(true)}>+ Note</button>}
      </div>
      {(note || noteOpen) && (
        <textarea placeholder="What they said / what to re-brief…" value={note} onChange={(e) => onNote(e.target.value)} autoFocus={noteOpen && !note} />
      )}
    </div>
  );
}

/** The debrief text for the student, built from the grades, your notes and the result. */
function MockTextCard({ r, bank, student, update, series }: { r: Ride; bank: NonNullable<ReturnType<typeof useFullBank>>; student?: Student; update: (p: Partial<Ride>) => void; series?: SeriesInfo }) {
  const copy = useCopy();
  const read = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const [mode, setMode] = useState<TextMode>(() => (read("cfi.v1.mocktextmode", "full") === "short" ? "short" : "full"));
  const [answers, setAnswers] = useState(() => read("cfi.v1.mockanswers", "0") === "1");
  const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const name = firstName(student?.name ?? r.student ?? "");
  const graded = Object.keys(r.grades).length > 0 || Object.keys(r.flight ?? {}).length > 0 || !!r.overall?.trim() || !!r.result;
  const make = () => update({ text: mockText(r, bank, student, { mode, answers, series }) });
  return (
    <section className="card txtbox">
      <div className="row">
        <h3>Text for {name || "the student"}</h3>
        <span className="spacer" />
        <div className="seg" role="radiogroup" aria-label="Text length">
          {(["short", "full"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} aria-pressed={mode === m} onClick={() => { setMode(m); save("cfi.v1.mocktextmode", m); }}>{m === "short" ? "Short" : "Full"}</button>
          ))}
        </div>
      </div>
      {mode === "full" && (
        <label className="check" style={{ borderBottom: 0, padding: 0 }}>
          <input type="checkbox" checked={answers} onChange={(e) => { setAnswers(e.target.checked); save("cfi.v1.mockanswers", e.target.checked ? "1" : "0"); }} />
          <span className="ct"><span>Include the answers</span><small>Adds the answer key under each question they missed. Makes the text much longer.</small></span>
        </label>
      )}
      <div className="row">
        <button className="btn primary" disabled={!graded} title={graded ? "" : "Grade some questions first"} onClick={make}>{r.text ? "Redo text" : "Make text"}</button>
        {!graded && <span className="small muted">Grade some questions or pick a result first.</span>}
      </div>
      {r.text !== undefined && (
        <>
          <textarea style={{ minHeight: 220 }} value={r.text} onChange={(e) => update({ text: e.target.value })} aria-label={`Text for ${name}`} />
          <div className="row">
            <button className="btn primary sm" onClick={() => copy(r.text ?? "", "Text copied")}>Copy text</button>
            {(student?.contact || r.contact) && <a className="btn sm" href={smsHref(student?.contact || r.contact || "", r.text ?? "")}>Open in Messages</a>}
            <span className="spacer" />
            <button className="btn ghost sm" onClick={() => update({ text: undefined })}>Remove text</button>
          </div>
        </>
      )}
    </section>
  );
}
