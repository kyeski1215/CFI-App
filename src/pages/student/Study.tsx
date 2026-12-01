// Student flashcards: the syllabus oral checks and the checkride oral bank. Reached from Learn (practice a
// section), Today (the 10-minute session) and the full deck list at /study.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bar } from "../../components/ui";
import { markDaily, markWatched, streak, useActivity } from "../../lib/activity";
import { bankForGoal, useFullBank } from "../../lib/banks";
import type { StudentCard } from "../../lib/card";
import { courseFor, learnLinks, useCourseItems, type Course } from "../../lib/course";
import { bankDecks, deckStats, isDue, isMastered, nextLessonModules, recordReview, sessionOrder, syllabusDecks, type Deck, type Flash } from "../../lib/study";
import { AskSheet, StudentGate, instructorName } from "./shared";
import { useStudentBase } from "../../lib/preview";
import { outlineWith } from "../../data/videoOutline";
import { goalToRating } from "../../lib/library";
import { todayStr } from "../../lib/store";

type DFlash = Flash & { deck?: string };

/** Every deck for this student, each card tagged with its deck so answers can link to course videos. */
export function useDecks(c: StudentCard) {
  const bankId = bankForGoal(c.goal);
  const bank = useFullBank(bankId);
  return useMemo(() => {
    const tag = (d: Deck): Deck => ({ ...d, cards: d.cards.map((f) => ({ ...f, deck: d.id }) as DFlash) });
    const syl = syllabusDecks(c.goal, c.oralEdits).map(tag);
    const oral = bankDecks(bankId, bank).map(tag);
    const mods = nextLessonModules(c);
    const nextCards = syl.filter((d) => mods.includes(d.id.slice(4))).flatMap((d) => d.cards);
    const next: Deck | null = nextCards.length
      ? { id: "next", title: syl.filter((d) => mods.includes(d.id.slice(4))).map((d) => `${d.code} ${d.title}`).join(" · "), group: "syllabus", cards: nextCards }
      : null;
    const all = [...syl, ...oral];
    return { syl, oral, next, all, bankName: bank?.name, loadingBank: !bank };
  }, [c, bankId, bank]);
}
/** Cards for one Course section's practice. */
export function sectionDeck(all: Deck[], key: string, practice: string[], title: string): Deck {
  return { id: "sec-" + key, title, group: "oral", cards: all.filter((d) => practice.includes(d.id)).flatMap((d) => d.cards) };
}
/** Today's 10-minute session: cards due, then the next lesson's cards not known yet, then new ones; about 12. */
export function todayCards(all: Deck[], next: Deck | null, act: ReturnType<typeof useActivity>["act"]): Flash[] {
  const p = (f: Flash) => act.cards?.[f.id];
  const seen = new Set<string>();
  const pick = (list: Flash[], n: number) => list.filter((f) => !seen.has(f.id)).slice(0, n).map((f) => (seen.add(f.id), f));
  const cards = all.flatMap((d) => d.cards);
  return [
    ...pick(cards.filter((f) => isDue(p(f))), 8),
    ...pick((next?.cards ?? []).filter((f) => !isMastered(p(f))), 5),
    ...pick(cards.filter((f) => !p(f)), 4),
  ].slice(0, 12);
}

export default function Study() {
  const { deck } = useParams();
  return <StudentGate title="Flashcards">{(c) => (deck ? <Session key={deck} c={c} deckId={deck} /> : <StudyHome c={c} />)}</StudentGate>;
}

function StudyHome({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act } = useActivity(c);
  const { syl, oral, all, bankName, loadingBank } = useDecks(c);
  const cards = all.flatMap((d) => d.cards);
  const due = cards.filter((f) => isDue(act.cards?.[f.id])).length;
  const cold = cards.length ? Math.round((cards.filter((f) => isMastered(act.cards?.[f.id])).length / cards.length) * 100) : 0;
  return (
    <>
      <div>
        <Link to={me + "/learn"} className="small">‹ Learn</Link>
        <h1>All flashcards</h1>
        <div className="subtitle">Say each answer out loud before you flip the card.</div>
      </div>
      <div className="tiles2">
        <Link className="tile" to={due ? me + "/study/due" : me + "/study"}><b>{due}</b><span>cards to refresh today</span></Link>
        <div className="tile"><b className="acc">{cold}%</b><span>down cold</span></div>
      </div>
      {syl.length > 0 && <DeckList title="Your syllabus · oral checks" decks={syl} act={act} />}
      {loadingBank ? <div className="small muted">Loading the checkride oral questions…</div> : oral.length > 0 && <DeckList title={`Checkride oral · ${bankName ?? ""}`} decks={oral} act={act} />}
    </>
  );
}

function DeckList({ title, decks, act }: { title: string; decks: Deck[]; act: ReturnType<typeof useActivity>["act"] }) {
  const me = useStudentBase();
  return (
    <section className="card decklist">
      <h3>{title}</h3>
      {decks.map((d) => {
        const s = deckStats(d, act);
        return (
          <Link key={d.id} to={me + "/study/" + d.id} className="deckrow">
            <span className="row">
              {d.code && <span className="lcode">{d.code}</span>}
              <span className="dt">{d.title}</span>
              <span className="spacer" />
              <span className="small muted">{s.due ? `${s.due} due · ` : ""}{s.mastered}/{s.total}</span>
            </span>
            <Bar value={s.mastered} total={s.total} color={s.mastered === s.total ? "var(--good)" : undefined} />
          </Link>
        );
      })}
    </section>
  );
}

function Session({ c, deckId }: { c: StudentCard; deckId: string }) {
  const me = useStudentBase();
  const nav = useNavigate();
  const { act, update } = useActivity(c);
  const { all, next, loadingBank } = useDecks(c);
  const items = useCourseItems(c);
  const course: Course | null = useMemo(() => courseFor(c, items), [c, items]);
  const isToday = deckId === "today";
  const deck: Deck | undefined = useMemo(() => {
    if (deckId === "next") return next ?? undefined;
    if (deckId === "due") return { id: "due", title: "Cards to refresh", group: "oral", cards: all.flatMap((d) => d.cards).filter((f) => isDue(act.cards?.[f.id])) };
    if (isToday) return { id: "today", title: "Today's 10 minutes", group: "oral", cards: todayCards(all, next, act) };
    if (deckId.startsWith("sec-")) {
      const key = deckId.slice(4);
      const sec = outlineWith(goalToRating(c.goal), c.courseEdits)?.sections.find((s) => s.key === key);
      const sd = sec ? sectionDeck(all, key, course?.sections.find((s) => s.key === key)?.practice ?? [], sec.name) : undefined;
      return sd?.cards.length ? sd : undefined;
    }
    return all.find((d) => d.id === deckId);
  }, [deckId, all, next, course]); // eslint-disable-line react-hooks/exhaustive-deps
  // Fix the order once per session so cards don't jump around as they're graded.
  const [order, setOrder] = useState<DFlash[] | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [got, setGot] = useState(0);
  const [asking, setAsking] = useState(false);
  const back = isToday ? me : deckId.startsWith("sec-") ? me + "/learn" : me + "/study";

  if (!deck) return loadingBank ? <div className="small muted">Loading…</div> : <div className="empty">Nothing to study here right now. <Link to={back}>Back</Link></div>;
  const cards = order ?? (isToday ? deck.cards : sessionOrder(deck.cards, act));
  if (!order && cards.length) setOrder(cards);
  const f = cards[i] as DFlash | undefined;
  const close = () => nav(back);

  if (!f) {
    if (isToday && !act.daily?.[todayStr()]) setTimeout(() => update(markDaily()), 0);
    const n = streak(act);
    return (
      <section className="card donecard">
        <h2>{isToday ? "Done for today ✓" : "Nice work"}</h2>
        <p>You went through {cards.length} cards and had {got} down.</p>
        {n > 1 && <p className="streakline">🔥 {n} days in a row</p>}
        <div className="row">
          {!isToday && <button className="btn" onClick={() => { setOrder(null); setI(0); setGot(0); setShown(false); }}>Go again</button>}
          <span className="spacer" />
          <button className="btn primary" onClick={close}>Done</button>
        </div>
      </section>
    );
  }
  const grade = (ok: boolean) => {
    update(recordReview(f.id, ok));
    if (ok) setGot(got + 1);
    setShown(false);
    setI(i + 1);
  };
  const links = learnLinks(course, f.deck);
  return (
    <>
      <div className="sessionhead">
        <button className="roundbtn" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="sh-mid">
          <div className="small muted clamp1">{deck.title}</div>
          <div className="row"><Bar value={i} total={cards.length} /><b className="small">{i + 1} of {cards.length}</b></div>
        </div>
      </div>

      <section className="card flash">
        <span className="ftag q">Question</span>
        <div className="fq">{f.q}</div>
        {shown ? (
          <>
            <div className="fsep" />
            <span className="ftag a">{f.a ? "Answer" : "Check your answer"}</span>
            {f.a ? <p className="fa">{f.a}</p> : <p className="fa muted">{links.length ? "Check it against this from your course:" : "Check it against your sources, or ask."}</p>}
            {links.map((l) => (
              <a key={l.url} className="learnlink" href={l.url} target="_blank" rel="noreferrer" onClick={() => update(markWatched(l.url))}>
                <span aria-hidden="true">{/youtu/.test(l.url) ? "▶" : "📄"}</span><span>{l.title}</span>
              </a>
            ))}
            {f.ref && <div className="small muted">From: {f.ref}</div>}
          </>
        ) : (
          <button className="btn showans" onClick={() => setShown(true)}>Show answer</button>
        )}
      </section>
      <button className="btn ghost asknotsure" onClick={() => setAsking(true)}>Not sure? Ask {instructorName(c).split(" ")[0]}</button>

      {shown && (
        <div className="gradebar">
          <button className="btn again" onClick={() => grade(false)}>Study again</button>
          <button className="btn primary" onClick={() => grade(true)}>Got it</button>
        </div>
      )}
      {asking && <AskSheet card={c} ctx={`Flashcard: ${f.q}`} onClose={() => setAsking(false)} />}
    </>
  );
}
