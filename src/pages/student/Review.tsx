// Student side, second tab: go back over debriefs, see what to work on, and follow up with questions.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCopy } from "../../components/ui";
import { markReviewed, useActivity } from "../../lib/activity";
import { logKey, type StudentCard } from "../../lib/card";
import { fmtDate } from "../../lib/store";
import { AskSheet, StudentGate, debriefEntries, flagList, instructorName, useCelebrateWhenDone, type Flag } from "./shared";

export default function Review() {
  return <StudentGate title="Debriefs">{(c) => <ReviewBody c={c} />}</StudentGate>;
}

type Entry = StudentCard["log"][number];

function ReviewBody({ c }: { c: StudentCard }) {
  const { act, update } = useActivity(c);
  const [params] = useSearchParams();
  const [tab, setTab] = useState<"Debriefs" | "Work on" | "Questions">(params.get("tab") === "work" ? "Work on" : "Debriefs");
  useEffect(() => { if (params.get("tab") === "work") setTab("Work on"); }, [params]);
  const [ask, setAsk] = useState<string | null>(null);
  const entries = debriefEntries(c);
  const toReview = entries.filter((e) => !act.reviewed?.[logKey(e)]).length;
  const qs = [...(act.questions ?? [])].reverse();
  const unanswered = qs.filter((q) => !c.replies?.[q.id]).length;

  // Each thing to work on, newest first, with your note on it when there is one.
  // A flag is reviewed per lesson: a new flag on the same skill after a later flight shows up unticked again.
  const flags = flagList(c);
  const work = new Map(flags);
  const isDone = (w: { key: string }) => !!act.reviewed?.[w.key];
  const open = flags.filter(([, w]) => !isDone(w)).length;
  useCelebrateWhenDone(flags.length - open, flags.length, "Everything reviewed", "Every flagged item is gone over. Nice work.", "✅");
  // Unreviewed first, newest first within each group (the map is already newest first).
  const sortedFlags = [...flags.filter(([, w]) => !isDone(w)), ...flags.filter(([, w]) => isDone(w))];
  const practiced: string[] = [];
  for (const sec of c.plan ?? []) for (const it of sec.items) if (it.mark === "Y" || it.mark === "R") practiced.push(`${it.label.replace(/ — /, " · ")} (${it.mark === "Y" ? "Practiced" : "Introduced"})`);

  return (
    <>
      <h1>Debriefs</h1>
      <div className="chips" role="tablist" aria-label="Review">
        {(["Debriefs", "Work on", "Questions"] as const).map((t) => (
          <button key={t} role="tab" className="chip" aria-pressed={tab === t} aria-selected={tab === t} onClick={() => setTab(t)}>
            {t}{t === "Debriefs" && toReview ? ` · ${toReview}` : t === "Work on" && open ? ` · ${open}` : t === "Questions" && qs.length ? ` · ${qs.length}` : ""}
          </button>
        ))}
      </div>

      {tab === "Debriefs" && (
        <>
          {entries.length === 0 && <div className="empty">No debriefs yet. They show up here after each lesson.</div>}
          {entries.map((e, i) => <Debrief key={logKey(e)} e={e} latest={i === 0}
            flags={i === 0 ? flags.filter(([, w]) => w.date === e.date).map(([, w]) => w) : []}
            isFlagDone={(w) => !!act.reviewed?.[w.key]} onFlag={(w) => update(markReviewed(w.key, !act.reviewed?.[w.key]))}
            reviewed={act.reviewed?.[logKey(e)]} onReviewed={(on) => update(markReviewed(logKey(e), on))} onAsk={() => setAsk(`${e.lesson || (e.kind === "ground" ? "Ground lesson" : "Flight")} · ${fmtDate(e.date)}`)} who={instructorName(c)} />)}
        </>
      )}

      {tab === "Work on" && (
        <>
          {work.size === 0 && practiced.length === 0 && <div className="empty">Nothing flagged right now. Nice work.</div>}
          {work.size > 0 && (
            <section className="card">
              <div className="row">
                <h3>Flagged in your lessons</h3>
                <span className="spacer" />
                <span className={"pill " + (open ? "p-warn" : "p-good")}>{open ? `${open} to review` : "All reviewed ✓"}</span>
              </div>
              <div className="small muted">{flags.length} flagged · {flags.length - open} reviewed. Tick each one once you've gone over it.</div>
              {sortedFlags.map(([k, w]) => (
                <div key={k} className={"workrow" + (isDone(w) ? " reviewed" : "")}>
                  <button type="button" className={"tick flagtick " + (w.r === "U" ? "u" : "y")} role="checkbox" aria-checked={isDone(w)}
                    aria-label={(isDone(w) ? "Reviewed: " : "Mark reviewed: ") + w.title} onClick={() => update(markReviewed(w.key, !isDone(w)))}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                  </button>
                  <span>
                    <b>{w.title}{w.r === "U" && <span className="srtag sr-U">Unsatisfactory</span>}</b>
                    {w.note && <span className="worknote">{w.note}</span>}
                    <small>{w.when}{isDone(w) ? ` · reviewed ${fmtDate(act.reviewed![w.key])}` : ""}</small>
                  </span>
                  <button className="btn sm" onClick={() => setAsk(w.title + (w.note ? `: ${w.note}` : ""))}>Ask</button>
                </div>
              ))}
            </section>
          )}
          {practiced.length > 0 && (
            <section className="card">
              <h3>Not Proficient yet</h3>
              <div className="small muted">These get finished during later lessons.</div>
              {practiced.slice(0, 12).map((p) => <div key={p} className="workrow"><span className="dot i" aria-hidden="true" /><span>{p}</span></div>)}
            </section>
          )}
          {c.mock && c.mock.weak.length > 0 && (
            <section className="card">
              <h3>From your mock checkride</h3>
              <div className="small muted">{c.mock.bank} · {fmtDate(c.mock.date)}</div>
              <div className="softchips">{c.mock.weak.map((w) => <span key={w}>{w}</span>)}</div>
            </section>
          )}
        </>
      )}

      {tab === "Questions" && (
        <>
          <button className="btn primary" onClick={() => setAsk("")}>Ask {instructorName(c).split(" ")[0]} a question</button>
          {qs.length === 0 && <div className="empty">Questions you send show up here with the answer.</div>}
          {qs.map((q) => {
            const r = c.replies?.[q.id];
            return (
              <section key={q.id} className="card qcard">
                {q.ctx && <div className="small muted">{q.ctx}</div>}
                <div className="bubble me">{q.text}</div>
                {r ? (r.inPerson ? <div className="small muted">{instructorName(c)} will go over this with you in person.</div> : <div className="bubble them"><small>{instructorName(c)}</small>{r.text}</div>) : <div className="small muted">Sent {fmtDate(q.at.slice(0, 10))} · waiting for an answer</div>}
              </section>
            );
          })}
          {unanswered > 0 && <div className="small muted">Answers appear here after your instructor replies and their app syncs.</div>}
        </>
      )}

      {ask !== null && <AskSheet card={c} ctx={ask || undefined} onClose={() => setAsk(null)} />}
    </>
  );
}

function Debrief({ e, latest, flags, isFlagDone, onFlag, reviewed, onReviewed, onAsk, who }: { e: Entry; latest: boolean; flags: Flag[]; isFlagDone: (w: Flag) => boolean; onFlag: (w: Flag) => void; reviewed?: string; onReviewed: (on: boolean) => void; onAsk: () => void; who: string }) {
  const copy = useCopy();
  const [open, setOpen] = useState(latest);
  const [shown, setShown] = useState(latest || !reviewed);
  const title = e.lesson || (e.kind === "ground" ? "Ground lesson" : "Flight");
  // Older, already-reviewed debriefs fold to one line.
  if (!shown) return (
    <button type="button" className="card debrief folded" onClick={() => setShown(true)}>
      <span className="okdot" aria-hidden="true">✓</span>
      <span><b>{title}</b><small>{fmtDate(e.date)}{e.tail ? ` · ${e.tail}` : ""}</small></span>
      <span aria-hidden="true">›</span>
    </button>
  );
  const body = e.text || e.notes || "";
  const ratings = Object.entries(e.ratings ?? {});
  return (
    <article className={"card debrief" + (reviewed ? " read" : "")}>
      <div className="dhead">
        <h3>{latest && <span className="newtag">Latest</span>}{title}</h3>
        <span className="small muted">{fmtDate(e.date)}{e.hrs ? ` · ${e.hrs} hr` : ""}{e.tail ? ` · ${e.tail}` : ""}</span>
      </div>
      {body && (
        <>
          <div className="small muted">{who.charAt(0).toUpperCase() + who.slice(1)}'s debrief</div>
          <p className={open ? "" : "clamp3"} style={{ margin: 0, whiteSpace: "pre-wrap" }}>{body}</p>
          {body.length > 180 && <button className="linkbtn" onClick={() => setOpen(!open)}>{open ? "Show less" : "Read all"}</button>}
        </>
      )}
      {flags.length > 0 && (
        <div className="dflags">
          <div className="small muted">Flagged on this flight · tick each one once you've gone over it</div>
          {flags.map((w) => (
            <div key={w.key} className={"workrow" + (isFlagDone(w) ? " reviewed" : "")}>
              <button type="button" className={"tick flagtick " + (w.r === "U" ? "u" : "y")} role="checkbox" aria-checked={isFlagDone(w)}
                aria-label={(isFlagDone(w) ? "Reviewed: " : "Mark reviewed: ") + w.title} onClick={() => onFlag(w)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
              </button>
              <span><b>{w.title}{w.r === "U" && <span className="srtag sr-U">Unsatisfactory</span>}</b>{w.note && <span className="worknote">{w.note}</span>}</span>
            </div>
          ))}
        </div>
      )}
      {ratings.length > 0 && !flags.length && (
        <div className="softchips">{ratings.map(([k, r]) => <span key={k} className={r === "good" ? "g" : "y"}>{r === "good" ? "✓ " : ""}{k}</span>)}</div>
      )}
      <div className="row">
        {reviewed ? (
          <button className="linkbtn okline" onClick={() => onReviewed(false)}>✓ Reviewed {fmtDate(reviewed)}</button>
        ) : (
          <button className="btn primary sm" onClick={() => onReviewed(true)}>Mark as reviewed</button>
        )}
        <button className="btn sm" onClick={onAsk}>Ask</button>
        <span className="spacer" />
        {e.text && <button className="linkbtn" onClick={() => copy(e.text!, "Copied")}>Copy</button>}
      </div>
    </article>
  );
}
