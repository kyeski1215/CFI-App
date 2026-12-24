// Pieces every student screen uses: which instructor's card is showing, empty states, and the "ask" sheet.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { celebrate } from "../../components/Celebrate";
import { Link } from "react-router-dom";
import { Modal, useToast } from "../../components/ui";
import PullToRefresh from "../../components/PullToRefresh";
import { usePreview, useStudentBase } from "../../lib/preview";
import { askQuestion, useActivity, type Activity } from "../../lib/activity";
import { logKey, type StudentCard } from "../../lib/card";
import { fmtDate } from "../../lib/store";
import { loadMyCards, syncConfigured, useMyCards, useSync } from "../../lib/sync";
import JoinCode from "../../components/JoinCode";

export type Flag = { title: string; note?: string; when: string; r?: "W" | "U"; key: string; date?: string };
/** Everything flagged in their lessons, newest first; each one is reviewed per lesson. */
export function flagList(c: StudentCard): [string, Flag][] {
  const work = new Map<string, Flag>();
  for (const e of c.log) {
    for (const f of e.flags ?? []) if (!work.has(f.skill)) work.set(f.skill, { title: f.label, note: f.note, when: fmtDate(e.date), r: f.r, key: `flag:${e.date}|${f.skill}`, date: e.date });
    for (const [k, r] of Object.entries(e.ratings ?? {})) if (r === "work" && !work.has(k)) work.set(k, { title: k, when: `${fmtDate(e.date)}${e.lesson ? " · " + e.lesson : ""}`, key: `flag:${e.date}|${k}`, date: e.date });
  }
  c.skills.needsWork.forEach((k) => work.has(k) || work.set(k, { title: k, when: "From your training record", key: `flag:record|${k}` }));
  return [...work.entries()];
}
export const openFlags = (c: StudentCard, act: Activity) => flagList(c).filter(([, w]) => !act.reviewed?.[w.key]).length;
/** Debriefs they haven't marked reviewed. */
export const debriefEntries = (c: StudentCard) => c.log.filter((e) => e.text || e.notes || (e.ratings && Object.keys(e.ratings).length));
export const unreadDebriefs = (c: StudentCard, act: Activity) => debriefEntries(c).filter((e) => !act.reviewed?.[logKey(e)]).length;

/** "New" dot on Today: the next lesson changed since they last opened Today. */
const SEEN = (c: StudentCard) => `cfi.v1.seenbrief.${c._owner}.${c._id}`;
const briefId = (c: StudentCard) => (c.briefing ? c.briefing.key ?? c.briefing.title : "");
export function markBriefSeen(c: StudentCard) { try { localStorage.setItem(SEEN(c), briefId(c)); } catch { /* ignore */ } }
export function briefIsNew(c: StudentCard) {
  if (!c.briefing) return false;
  try { const s = localStorage.getItem(SEEN(c)); return s !== null && s !== briefId(c); } catch { return false; }
}

/** Celebrate once when a count reaches its total while the screen is open (not when it was already complete). */
export function useCelebrateWhenDone(done: number, total: number, title: string, sub?: string, icon?: string) {
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (prev.current !== null && total > 0 && done === total && prev.current < total) celebrate(title, sub, icon);
    prev.current = done;
  }, [done, total]); // eslint-disable-line react-hooks/exhaustive-deps
}

const PICK = "cfi.v1.mycard";
/** The card being shown (a student can train with more than one instructor). */
export function useStudentCard() {
  const { cards, loaded, error } = useMyCards();
  const [pick, setPickState] = useState(() => { try { return +(localStorage.getItem(PICK) ?? 0) || 0; } catch { return 0; } });
  const setPick = (i: number) => { setPickState(i); try { localStorage.setItem(PICK, String(i)); } catch { /* ignore */ } };
  const card: StudentCard | undefined = cards[Math.min(pick, cards.length - 1)];
  return { cards, card, pick: Math.min(pick, Math.max(0, cards.length - 1)), setPick, loaded, error };
}

/** Shows sign-in / nothing-shared messages until there's a card, then renders the screen. */
export function StudentGate({ title, children }: { title: string; children: (c: StudentCard) => ReactNode }) {
  const pv = usePreview();
  const sync = useSync();
  const { cards, card, pick, setPick, loaded, error } = useStudentCard();
  if (pv) return <>{children(pv.card)}</>;
  if (!card) {
    return (
      <div className="page">
        <h1>{title}</h1>
        <div className="card small">
          {!syncConfigured || !sync.session ? (
            <>Sign in under <Link to="/settings">Settings</Link> with the email your instructor has on file to see your training.</>
          ) : loaded ? (
            <>
              <JoinCode />
              <div className="small muted" style={{ marginTop: 8 }}>Or ask your instructor to add <b>{sync.session?.user.email}</b> to your student profile.</div>
              {error && <div style={{ color: "var(--bad)" }}>{error}</div>}
            </>
          ) : "Loading…"}
          <div style={{ marginTop: 8 }}><button className="btn sm" onClick={() => loadMyCards()}>Check again</button></div>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <PullToRefresh onRefresh={() => loadMyCards()} />
      {cards.length > 1 && (
        <select className="cardpick" value={pick} onChange={(e) => setPick(+e.target.value)} aria-label="Training record">
          {cards.map((x, i) => <option key={i} value={i}>{x.goal}{x.instructor ? ` with ${x.instructor}` : ""}</option>)}
        </select>
      )}
      {children(card)}
    </div>
  );
}

export const firstOf = (n?: string) => String(n ?? "").trim().split(/\s+/)[0] || "";
export const instructorName = (c: StudentCard) =>
  !c.instructor ? "your instructor" : c.instructor.includes("@") ? c.instructor.split("@")[0].replace(/[._]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()) : c.instructor;

/** Sheet for sending a question to the instructor. */
export function AskSheet({ card, ctx, onClose }: { card: StudentCard; ctx?: string; onClose: () => void }) {
  const { update } = useActivity(card);
  const toast = useToast();
  const [text, setText] = useState("");
  return (
    <Modal title="Ask your instructor" onClose={onClose}>
      {ctx && <div className="small muted">About: {ctx}</div>}
      <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="What didn't make sense?" rows={4} aria-label="Your question" />
      <div className="row">
        <span className="small muted">They'll see it next time they open your page.</span>
        <span className="spacer" />
        <button className="btn primary" disabled={!text.trim()} onClick={() => { update(askQuestion(text, ctx)); toast("Question sent"); onClose(); }}>Send</button>
      </div>
    </Modal>
  );
}

/** Course · Library · Airplanes: everything to study from, in one tab. */
export function CourseNav({ on }: { on: "course" | "airplanes" }) {
  const pv = usePreview();
  const me = useStudentBase();
  return (
    <div className="chips kindtabs" role="tablist" aria-label="Course">
      <Link role="tab" className="chip" to={me + "/learn"} aria-pressed={on === "course"} aria-selected={on === "course"}>Course</Link>
      {/* The library page isn't part of the preview. */}
      {!pv && <Link role="tab" className="chip" to="/resources?tab=library">Library</Link>}
      <Link role="tab" className="chip" to={me + "/airplanes"} aria-pressed={on === "airplanes"} aria-selected={on === "airplanes"}>Airplanes</Link>
    </div>
  );
}
