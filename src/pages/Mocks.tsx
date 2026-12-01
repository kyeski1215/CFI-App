import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import CheckrideModal from "../components/CheckrideModal";
import SwipeRow from "../components/SwipeRow";
import { allCheckrides, checkrideStats, type CheckrideRow } from "../lib/checkrides";
import { Modal, useToast } from "../components/ui";
import { BANKS, BANK_IDS, KINDS, bankForGoal, questionCount } from "../lib/banks";
import { create, fmtDate, put, remove, todayStr, useCollection } from "../lib/store";
import type { Ride, Student } from "../lib/types";
import { examinerCode, examinerName } from "../lib/examiners";
import { flightSummary } from "../components/FlightMock";

// Mock and real checkrides share one page shell (title, action button, tabs, stats strip, filter row,
// list) so switching tabs only swaps the content, not the layout.
export default function Mocks() {
  const [params, setParams] = useSearchParams();
  const real = params.get("tab") === "real";
  const [creating, setCreating] = useState(false);
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Checkrides</h1></div>
        <button className="btn primary" onClick={() => setCreating(true)}>{real ? "+ Record result" : "+ New mock"}</button>
      </header>
      <div className="chips kindtabs" role="tablist" aria-label="Checkrides">
        <button role="tab" className="chip" aria-pressed={!real} aria-selected={!real} onClick={() => setParams({}, { replace: true })}>Mock</button>
        <button role="tab" className="chip" aria-pressed={real} aria-selected={real} onClick={() => setParams({ tab: "real" }, { replace: true })}>Real</button>
      </div>
      {real ? <RealCheckrides adding={creating} setAdding={setCreating} /> : <MockList creating={creating} setCreating={setCreating} />}
    </div>
  );
}

/** Search box plus filter chips; the same row on both tabs. */
function FilterRow({ q, setQ, chips, value, setValue }: { q: string; setQ: (v: string) => void; chips: [string, string][]; value: string; setValue: (v: string) => void }) {
  return (
    <>
      <input className="search" type="search" placeholder="Filter by student…" value={q} onChange={(e) => setQ(e.target.value)} />
      {chips.length > 1 && <div className="chips">
        <button className="chip" aria-pressed={value === "all"} onClick={() => setValue("all")}>All</button>
        {chips.map(([id, label]) => <button key={id} className="chip" aria-pressed={value === id} onClick={() => setValue(id)}>{label}</button>)}
      </div>}
    </>
  );
}

const SHORT: Record<string, string> = { "Private Pilot": "PPL", Instrument: "IFR", Commercial: "Comm", "Multi-Engine": "AMEL", CFI: "CFI", CFII: "CFII" };

function RealCheckrides({ adding, setAdding }: { adding: boolean; setAdding: (v: boolean) => void }) {
  const students = useCollection<Student>("students");
  const [editing, setEditing] = useState<CheckrideRow | null>(null);
  const [q, setQ] = useState("");
  const [rating, setRating] = useState("all");
  const rows = allCheckrides(students.filter((x) => !x.guest)); // other CFIs' students don't count toward your record
  const st = checkrideStats(rows);
  const ratings = [...new Set(rows.map((r) => r.rating))];
  const shown = rows.filter((r) => (rating === "all" || r.rating === rating) && r.studentName.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <section className="pstrip">
        <div><b style={{ color: "var(--good)" }}>{st.pass}</b><span>passed</span></div>
        <div><b style={{ color: st.fail ? "var(--bad)" : undefined }}>{st.fail}</b><span>failed</span></div>
        <div><b>{st.rate == null ? "—" : st.rate + "%"}</b><span>pass rate</span></div>
        <div className="acc"><b>{st.firstRate == null ? "—" : st.firstRate + "%"}</b><span>first try</span></div>
      </section>
      <FilterRow q={q} setQ={setQ} chips={ratings.map((r) => [r, SHORT[r] ?? r])} value={rating} setValue={setRating} />
      <section className="list">
        {shown.length === 0 ? (
          <div className="empty">{rows.length ? "No checkrides match." : "No checkrides logged yet. When a student takes theirs, tap “+ Record result” (or use the Checkrides card on their page)."}</div>
        ) : (
          <div className="rows">
            {shown.map((r) => (
              <button key={r.id} className="lrow" onClick={() => setEditing(r)}>
                <div className="who">
                  <div className="name">{r.studentName}</div>
                  <div className="sub">{SHORT[r.rating] ?? r.rating} · {fmtDate(r.date)}{r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}{r.examiner ? " · " + r.examiner : ""}</div>
                  {r.notes && <div className="sub">{r.notes}</div>}
                </div>
                <div><span className={"pill " + (r.result === "Pass" ? "p-good" : r.result === "Fail" ? "p-bad" : "p-mute")}>{r.result}</span></div>
              </button>
            ))}
          </div>
        )}
      </section>
      {st.byRating.length > 1 && (
        <section className="card">
          <h3>By rating</h3>
          {st.byRating.map(([r, x]) => (
            <div key={r} className="crrow"><span className="crt"><b>{r}</b></span><span className="small"><span style={{ color: "var(--good)" }}>{x.pass} pass</span>{x.fail ? <span style={{ color: "var(--bad)" }}> · {x.fail} fail</span> : null}</span></div>
          ))}
        </section>
      )}
      {adding && <CheckrideModal students={students} onClose={() => setAdding(false)} />}
      {editing && <CheckrideModal students={students} initial={students.find((x) => x.id === editing.studentId)} edit={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function MockList({ creating, setCreating }: { creating: boolean; setCreating: (v: boolean) => void }) {
  const rides = useCollection<Ride>("rides");
  const students = useCollection<Student>("students");
  const [q, setQ] = useState("");
  const [bank, setBank] = useState("all");
  const toast = useToast();
  const del = (r: Ride) => {
    remove("rides", r.id);
    toast(`Deleted ${(nameOf(r) || "mock").split(" ")[0]}'s ${BANKS[r.bank]?.short ?? ""} mock${r.series ? ` (part ${r.part ?? 1})` : ""}`, { label: "Undo", run: () => put("rides", { ...r, deleted: false }) });
  };

  const nameOf = (r: Ride) => students.find((s) => s.id === r.studentId)?.name ?? r.student ?? "";
  const list = rides
    .filter((r) => (bank === "all" || r.bank === bank) && nameOf(r).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  const monthAgo = (() => { const d = new Date(todayStr() + "T12:00:00"); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10); })();
  const people = new Set(rides.map((r) => r.studentId ?? r.student)).size;
  const ready = rides.filter((r) => r.result === "Ready for checkride").length;

  return (
    <>
      <section className="pstrip">
        <div><b>{rides.length}</b><span>mocks</span></div>
        <div><b>{rides.filter((r) => r.date >= monthAgo).length}</b><span>past 30d</span></div>
        <div><b>{people}</b><span>students</span></div>
        <div className="acc"><b>{ready}</b><span>ready</span></div>
      </section>
      <FilterRow q={q} setQ={setQ} chips={BANK_IDS.map((b) => [b, BANKS[b].short])} value={bank} setValue={setBank} />

      <section className="list">
        {list.length === 0 && <div className="empty">{rides.length ? "No mocks match." : "No mock checkrides yet. Tap “+ New mock” to start one."}</div>}
        {list.length > 0 && <div className="rows">
        {list.map((r) => {
          const c = { S: 0, W: 0, U: 0 };
          Object.values(r.grades ?? {}).forEach((g) => c[g]++);
          const total = BANKS[r.bank] ? questionCount(BANKS[r.bank]) : 0;
          return (
            <SwipeRow key={r.id} onDelete={() => del(r)}>
            <Link to={"/mocks/" + r.id} className="lrow">
              <div className="who">
                <div className="name">{nameOf(r) || "No student"}</div>
                <div className="sub">{BANKS[r.bank]?.short ?? r.bank} · {r.kind}{r.series ? ` · Part ${r.part ?? 1}` : ""} · {fmtDate(r.date)}{r.examiner ? ` · ${examinerName(examinerCode(r.examiner))} style` : ""}</div>
              </div>
              <div className="row">
                {r.kind !== "Flight" && <><span className="gp S">{c.S}</span><span className="gp W">{c.W}</span><span className="gp U">{c.U}</span><span className="kv">of {total}</span></>}
                {r.kind !== "Oral" && (() => { const f = flightSummary(r); return f.flown ? <><span className="kv">{r.kind === "Flight" ? "" : "· "}✈</span><span className="gp S">{f.in}</span><span className="gp U">{f.out}</span><span className="kv">of {f.tasks.length}</span></> : r.kind === "Flight" ? <span className="kv">✈ {f.tasks.length} tasks</span> : null; })()}
              </div>
              <div>{r.result && <span className="pill p-acc">{r.result}</span>}</div>
            </Link>
            </SwipeRow>
          );
        })}
        </div>}
      </section>

      <section className="card">
        <h3>Question banks</h3>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {BANK_IDS.map((b) => (
            <li key={b}>
              <b>{BANKS[b].name}</b>: {questionCount(BANKS[b])} questions in {BANKS[b].sections.length} topics
              {BANKS[b].examiners.length ? ` · gouges from ${BANKS[b].examiners.map(examinerName).join(", ")}` : ""}
            </li>
          ))}
        </ul>
      </section>

      {creating && <NewMock students={students} onClose={() => setCreating(false)} />}
    </>
  );
}

function NewMock({ students, onClose }: { students: Student[]; onClose: () => void }) {
  const nav = useNavigate();
  const [studentId, setStudentId] = useState("");
  const [bank, setBank] = useState("ppl");
  const [kind, setKind] = useState(KINDS[0]);
  const [examiner, setExaminer] = useState("");
  const [date, setDate] = useState(todayStr());
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  const sorted = [...students].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Modal title="New mock checkride" onClose={onClose}>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          const s = students.find((x) => x.id === studentId);
          const r = create<Ride>("rides", {
            bank, studentId: s?.id, student: s?.name ?? (studentId === "__other" ? otherName.trim() : ""), contact: studentId === "__other" ? otherPhone.trim() || undefined : undefined, date, kind, examiner,
            aircraft: s?.aircraft, route: BANKS[bank].route, prep: s?.goal,
            grades: {}, qnotes: {}, sections: {},
          });
          nav("/mocks/" + r.id);
        }}
      >
        <label className="f full">Student
          <select value={studentId} onChange={(e) => {
            setStudentId(e.target.value);
            const s = students.find((x) => x.id === e.target.value);
            if (s) setBank(bankForGoal(s.goal));
          }}>
            <option value="">— None —</option>
            <option value="__other">Someone not on my roster…</option>
            {sorted.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {studentId === "__other" && (
          <>
            <label className="f">Their name<input autoFocus required value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="e.g. another CFI's student" /></label>
            <label className="f">Phone (optional)<input type="tel" value={otherPhone} onChange={(e) => setOtherPhone(e.target.value)} placeholder="For texting the debrief" /></label>
          </>
        )}
        <label className="f">Checkride
          <select value={bank} onChange={(e) => { setBank(e.target.value); setExaminer(""); }}>
            {BANK_IDS.map((b) => <option key={b} value={b}>{BANKS[b].name}</option>)}
          </select>
        </label>
        <label className="f">Type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        </label>
        <label className="f">Run it like
          <select value={examiner} onChange={(e) => setExaminer(e.target.value)}>
            <option value="">Any examiner</option>
            {BANKS[bank].examiners.map((x) => <option key={x} value={x}>{examinerName(x)}</option>)}
          </select>
        </label>
        <label className="f">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <div className="row full"><span className="spacer" /><button className="btn primary">Start</button></div>
      </form>
    </Modal>
  );
}
