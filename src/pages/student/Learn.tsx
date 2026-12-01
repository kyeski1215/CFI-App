// Student side, Learn tab: the course for their rating, in order. Each section has its videos and
// articles (tap to watch, ticks off as watched), a section review, and flashcards to practice.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar } from "../../components/ui";
import { markWatched, useActivity } from "../../lib/activity";
import type { StudentCard } from "../../lib/card";
import { courseFor, isYoutube, nextUnwatched, useCourseItems, type CourseItem } from "../../lib/course";
import { hostOf, ratingsForGoal, youtubeId } from "../../lib/library";
import { useStudentBase } from "../../lib/preview";
import { deckStats } from "../../lib/study";
import { sectionDeck, useDecks } from "./Study";
import { StudentGate } from "./shared";
import { usePreview } from "../../lib/preview";
import { useSharedFleet } from "../../lib/sync";

export default function Learn() {
  return <StudentGate title="Course">{(c) => <LearnBody c={c} />}</StudentGate>;
}

function LearnBody({ c }: { c: StudentCard }) {
  const me = useStudentBase();
  const { act, update } = useActivity(c);
  const items = useCourseItems(c);
  // Their own course first; the ones it builds on (e.g. Private for a commercial student) one tap away.
  const ratings = ratingsForGoal(c.goal);
  const hasVideos = (r: string) => !!courseFor(c, items, r)?.sections.some((s) => s.review.length || s.topics.some((t) => t.items.length));
  const [picked, setRating] = useState<string | null>(null);
  const rating = picked ?? ratings.find(hasVideos) ?? ratings[0];
  const course = useMemo(() => courseFor(c, items, rating), [c, items, rating]);
  const { all } = useDecks(c);
  const watched = act.watched ?? {};
  const open = (url: string) => update(markWatched(url));

  if (!course) return <><h1>Course</h1><CourseNav /><div className="empty">There's no course for {c.goal} yet.</div><Link className="btn" to={me + "/study"}>All flashcards</Link></>;
  const allItems = course.sections.flatMap((s) => [...s.topics.flatMap((t) => t.items), ...s.review]);
  const seen = allItems.filter((i) => watched[i.url]).length;
  const up = nextUnwatched(course, watched);

  return (
    <>
      <div>
        <h1>Course</h1>
        <div className="subtitle">{course.rating} course · watch, then practice each section</div>
      </div>
      <CourseNav />
      {ratings.length > 1 && (
        <div className="chips kindtabs" role="tablist" aria-label="Course">
          {ratings.map((r) => {
            const n = items.filter((i) => courseFor(c, [i], r)?.sections.some((s) => [...s.topics.flatMap((t) => t.items), ...s.review].length)).length;
            return <button key={r} role="tab" className="chip" aria-pressed={rating === r} aria-selected={rating === r} onClick={() => setRating(r)}>{r}{n ? <span className="muted"> {n}</span> : null}</button>;
          })}
        </div>
      )}

      {allItems.length > 0 && (
        <section className="card learnhead">
          <div className="row"><b>{seen} of {allItems.length} watched</b><span className="spacer" /><Link className="small" to={me + "/study"}>All flashcards</Link></div>
          <Bar value={seen} total={allItems.length} color={seen === allItems.length ? "var(--good)" : undefined} />
        </section>
      )}

      {up && (
        <a className="card upnext" href={up.item.url} target="_blank" rel="noreferrer" onClick={() => open(up.item.url)}>
          <Thumb i={up.item} big />
          <span className="un-body">
            <span className="ov-k">Up next · {up.section.name}</span>
            <b>{up.topic.name}</b>
            <span className="small muted">{up.item.title}</span>
          </span>
        </a>
      )}
      {allItems.length === 0 && <div className="card small muted">Your instructor hasn't added videos or articles yet. You can still practice each section's flashcards below.</div>}

      {course.sections.map((s) => {
        const topics = s.topics.filter((t) => t.items.length);
        const deck = sectionDeck(all, s.key, s.practice, s.name);
        const st = deckStats(deck, act);
        if (!topics.length && !s.review.length && !deck.cards.length) return null;
        const vids = [...topics.flatMap((t) => t.items), ...s.review];
        const w = vids.filter((i) => watched[i.url]).length;
        const doneAll = vids.length > 0 && w === vids.length && (!deck.cards.length || st.mastered === st.total);
        return (
          <details key={s.key} className={"fold learnsec" + (doneAll ? " done" : "")}>
            <summary>
              <span className="ft">{doneAll ? "✓ " : ""}{s.name}</span>
              <span className="small muted">{vids.length ? `${w}/${vids.length} watched` : ""}{vids.length && deck.cards.length ? " · " : ""}{deck.cards.length ? `${st.mastered}/${st.total} cards` : ""}</span>
            </summary>
            <div className="fb">
              {topics.map((t) => (
                <div key={t.key} className="ltopic">
                  <div className="ltopic-n">{t.name}</div>
                  {t.items.map((i) => <Item key={i.url} i={i} done={!!watched[i.url]} onOpen={() => open(i.url)} onToggle={() => update(markWatched(i.url, !watched[i.url]))} />)}
                </div>
              ))}
              {s.review.length > 0 && (
                <div className="ltopic lreview">
                  <div className="ltopic-n">↻ Section review</div>
                  {s.review.map((i) => <Item key={i.url} i={i} done={!!watched[i.url]} onOpen={() => open(i.url)} onToggle={() => update(markWatched(i.url, !watched[i.url]))} />)}
                </div>
              )}
              {deck.cards.length > 0 && (
                <Link className="practice" to={me + "/study/sec-" + s.key}>
                  <span><b>Practice {s.name}</b><small>{deck.cards.length} flashcards · {st.mastered} known{st.due ? ` · ${st.due} due` : ""}</small></span>
                  <span className="btn primary sm">Start</span>
                </Link>
              )}
            </div>
          </details>
        );
      })}
    </>
  );
}

function Thumb({ i, big }: { i: CourseItem; big?: boolean }) {
  const yt = youtubeId(i.url);
  return yt
    ? <img className={"lthumb" + (big ? " big" : "")} src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" />
    : <span className={"lthumb art" + (big ? " big" : "")} aria-hidden="true">📄<small>{hostOf(i.url)}</small></span>;
}

function Item({ i, done, onOpen, onToggle }: { i: CourseItem; done: boolean; onOpen: () => void; onToggle: () => void }) {
  return (
    <div className={"litem" + (done ? " done" : "")}>
      <a href={i.url} target="_blank" rel="noreferrer" onClick={onOpen} className="litem-a">
        <Thumb i={i} />
        <span className="litem-t">{i.title}<small>{isYoutube(i.url) ? "Video" : "Article"}{i.note ? ` · ${i.note}` : ""}</small></span>
      </a>
      <button type="button" className="tick" role="checkbox" aria-checked={done} aria-label={(done ? "Watched: " : "Mark watched: ") + i.title} onClick={onToggle}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
      </button>
    </div>
  );
}

/** Course · All videos & links · Aircraft: everything to study from, in one tab. */
function CourseNav() {
  const pv = usePreview();
  const fleet = useSharedFleet().items;
  if (pv) return null; // the library pages aren't part of the preview
  return (
    <div className="chips kindtabs" role="tablist" aria-label="Course">
      <button role="tab" className="chip" aria-pressed aria-selected>Course</button>
      <Link role="tab" className="chip" to="/resources?tab=library">All videos & links</Link>
      {fleet.length > 0 && <Link role="tab" className="chip" to="/resources?tab=aircraft">Aircraft</Link>}
    </div>
  );
}
