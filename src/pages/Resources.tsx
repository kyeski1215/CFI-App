import FlowEditor from "../components/FlowEditor";
import { useMemo, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AircraftSection } from "./Aircraft";
import { Modal, useToast } from "../components/ui";
import SwipeRow from "../components/SwipeRow";
import { RATINGS, fetchYoutubeTitle, hostOf, isLibraryItem, ratingsForGoal, ratingsOf, youtubeId, type LibraryItem } from "../lib/library";
import { create, put, remove, useCollection } from "../lib/store";
import { useMyCards, useSharedFleet, useSharedLibrary } from "../lib/sync";
import type { Resource } from "../lib/types";
import { OUTLINE_RATINGS, outlineWith, type CourseEdits, type OutlineTopic } from "../data/videoOutline";
import { addSection, addTopic, hideKey, isMine, ownCourseEdits, restoreCourseEdits, myOutline, removeCustom, removedFor, renameCustom, unhideKey } from "../lib/courseEdits";
import { useProfile } from "../lib/profile";
import { useDragOrder } from "../lib/useDragOrder";
import { Bar } from "../components/ui";

type Item = LibraryItem & { id?: string; rec?: Resource; shared?: boolean };

export default function Resources() {
  const students = useCollection("students");
  const aircraft = useCollection("aircraft");
  const fleet = useSharedFleet().items;
  const { cards } = useMyCards();
  const [params, setParams] = useSearchParams();
  // Instructors can always keep aircraft; students only see the tab when a fleet is shared with them.
  const isStudent = students.length === 0 && cards.length > 0;
  const showAircraft = !isStudent || fleet.length > 0 || aircraft.length > 0;
  const want = params.get("tab");
  const tab = showAircraft && want === "aircraft" ? "aircraft" : want === "library" ? "library" : !isStudent && want === "chairfly" ? "chairfly" : "course";
  const nav = useNavigate();
  // Students study the course in their Course tab (with progress and practice); these pages are its other two parts.
  const go = (t: string) => (isStudent && t === "course" ? nav("/me/learn") : setParams(t === "course" ? {} : { tab: t }, { replace: true }));
  if (isStudent && tab === "course") return <Navigate to="/me/learn" replace />;
  const tabs = (
    <div className="chips kindtabs" role="tablist" aria-label="Resources">
      <button role="tab" className="chip" aria-pressed={tab === "course"} aria-selected={tab === "course"} onClick={() => go("course")}>Course</button>
      <button role="tab" className="chip" aria-pressed={tab === "library"} aria-selected={tab === "library"} onClick={() => go("library")}>All videos & links</button>
      {!isStudent && <button role="tab" className="chip" aria-pressed={tab === "chairfly"} aria-selected={tab === "chairfly"} onClick={() => go("chairfly")}>Chair fly</button>}
      {showAircraft && <button role="tab" className="chip" aria-pressed={tab === "aircraft"} aria-selected={tab === "aircraft"} onClick={() => go("aircraft")}>Aircraft</button>}
    </div>
  );
  if (tab === "chairfly") {
    return (
      <div className="page">
        <header className="page-head"><div><h1>Resources</h1></div></header>
        {tabs}
        <FlowEditor />
      </div>
    );
  }
  if (tab === "aircraft") {
    return (
      <div className="page">
        <header className="page-head"><div><h1>Resources</h1></div></header>
        {tabs}
        <AircraftSection />
      </div>
    );
  }
  return <LibraryPage tabs={tabs} course={tab === "course"} />;
}

function LibraryPage({ tabs, course }: { tabs: ReactNode; course: boolean }) {
  const recs = useCollection<Resource>("resources");
  const students = useCollection("students");
  const { cards } = useMyCards();
  const lib = useSharedLibrary();
  const toItem = (r: Resource, shared: boolean): Item => ({
    id: shared ? undefined : r.id, rec: shared ? undefined : r, shared,
    title: r.title, url: r.url, ratings: ratingsOf(r), topic: r.topic, note: r.note, pinned: !shared && r.pinned, slot: r.slot, order: r.order,
  });
  const dedupe = (list: Item[]) => {
    const seen = new Set<string>();
    return list.filter((i) => !seen.has(i.url) && (seen.add(i.url), true));
  };

  // A signed-in student (no roster of their own): their instructor's picks plus the shared library for their rating.
  if (students.length === 0 && cards.length > 0) {
    const mine = new Set(["General", ...cards.flatMap((c) => ratingsForGoal(c.goal))]);
    const shared = lib.items.filter(isLibraryItem).filter((r) => ratingsOf(r).some((x) => mine.has(x))).map((r) => toItem(r, true));
    const items = dedupe([...cards.flatMap((c) => c.resources ?? []).map((r) => ({ ...r, shared: false })), ...shared]);
    if (course) return <Course items={items} tabs={tabs} ratings={[...new Set(cards.flatMap((c) => ratingsForGoal(c.goal)))]} edits={cards[0]?.courseEdits} />;
    return <Library items={items} title="Resources" tabs={tabs} />;
  }
  const own = recs.filter(isLibraryItem).map((r) => toItem(r, false));
  const shared = lib.items.filter(isLibraryItem).map((r) => toItem(r, true));
  const note = lib.isOwner
    ? "You own the shared library: everything you add here shows for every CFI and student using the app."
    : shared.length
      ? "Items marked Library come from the shared library. What you add is only for you and your students."
      : undefined;
  if (course) return <Course items={dedupe([...own, ...shared])} tabs={tabs} editable />;
  return <Library items={dedupe([...own, ...shared])} title="Resources" editable note={note} tabs={tabs} />;
}

function Library({ items, title, editable, note, tabs }: { items: Item[]; title: string; editable?: boolean; note?: string; tabs?: ReactNode }) {
  const counts = Object.fromEntries(RATINGS.map((r) => [r, items.filter((i) => i.ratings.includes(r)).length]));
  const firstWithItems = RATINGS.find((r) => counts[r] > 0) ?? "Private";
  const [rating, setRating] = useState<string>(() => {
    try { return localStorage.getItem("cfi.v1.librating") || firstWithItems; } catch { return firstWithItems; }
  });
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const pick = (r: string) => {
    setRating(r);
    try { localStorage.setItem("cfi.v1.librating", r); } catch { /* private mode */ }
  };

  const ql = q.trim().toLowerCase();
  const shown = items.filter((i) =>
    ql ? (i.title + " " + (i.topic ?? "") + " " + (i.note ?? "") + " " + i.ratings.join(" ")).toLowerCase().includes(ql) : i.ratings.includes(rating),
  );
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>();
    const pinned = shown.filter((i) => i.pinned);
    if (pinned.length && !ql) m.set("★ Pinned", pinned);
    for (const i of shown) {
      if (i.pinned && !ql) continue;
      const t = i.topic?.trim() || "General";
      if (!m.has(t)) m.set(t, []);
      m.get(t)!.push(i);
    }
    return [...m.entries()].sort((a, b) => (a[0] === "★ Pinned" ? -1 : b[0] === "★ Pinned" ? 1 : a[0] === "General" ? 1 : b[0] === "General" ? -1 : a[0].localeCompare(b[0])));
  }, [shown, ql]);
  const topics = [...new Set(items.map((i) => i.topic?.trim()).filter(Boolean))] as string[];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
        </div>
        {editable && <button className="btn primary" onClick={() => setEditing("new")}>+ Add video or link</button>}
      </header>
      {tabs}

      {note && <div className="small muted">{note}</div>}
      <input className="search" type="search" placeholder="Search all ratings…" value={q} onChange={(e) => setQ(e.target.value)} />
      {!ql && (
        <div className="ratingpick" role="tablist" aria-label="Rating">
          {RATINGS.map((r) => (
            <button key={r} role="tab" aria-selected={r === rating} onClick={() => pick(r)}>
              {r}{counts[r] ? <span className="cnt"> {counts[r]}</span> : null}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 && (
        <div className="empty">
          {ql ? "Nothing matches that search." : editable ? `No ${rating} videos or links yet. Tap “+ Add video or link” and pick ${rating}.` : "Nothing here yet."}
        </div>
      )}

      {groups.map(([topic, list]) => (
        <section key={topic} className="list">
          <div className="row"><h2>{topic}</h2><span className="muted small">{list.length}</span></div>
          <div className="vgrid2">
            {list.map((i) => <ItemCard key={i.url + (i.id ?? "")} i={i} showRatings={!!ql} onEdit={editable && i.rec ? () => setEditing(i) : undefined}
              onPin={editable && i.rec ? () => put("resources", { ...i.rec!, pinned: !i.pinned }) : undefined} />)}
          </div>
        </section>
      ))}

      {items.length > 0 && <VideoDisclaimer />}
      {editing && (
        <EditItem item={editing === "new" ? null : editing} defaultRating={rating} topics={topics} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function ItemCard({ i, showRatings, onEdit, onPin }: { i: Item; showRatings: boolean; onEdit?: () => void; onPin?: () => void }) {
  const yt = youtubeId(i.url);
  return (
    <a className="vcard" href={i.url} target="_blank" rel="noreferrer">
      {yt ? (
        <span className="thumb"><img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /><span className="playbadge" aria-hidden="true">▶</span></span>
      ) : (
        <span className="thumb link" aria-hidden="true">↗<small>{hostOf(i.url)}</small></span>
      )}
      <span className="vbody">
        <span className="vtitle">{i.title}</span>
        {i.note && <span className="vnote">{i.note}</span>}
        <span className="vmeta">{i.shared && <span className="libtag">Library</span>}{yt ? "YouTube" : hostOf(i.url)}{showRatings ? " · " + i.ratings.join(", ") : ""}</span>
      </span>
      {(onEdit || onPin) && (
        <span className="vacts">
          {onPin && <button aria-label={i.pinned ? "Unpin" : "Pin"} className={i.pinned ? "on" : ""} onClick={(e) => { e.preventDefault(); onPin(); }}>{i.pinned ? "★" : "☆"}</button>}
          {onEdit && <button aria-label="Edit" onClick={(e) => { e.preventDefault(); onEdit(); }}>✎</button>}
        </span>
      )}
    </a>
  );
}

function EditItem({ item, defaultRating, topics, onClose }: { item: Item | null; defaultRating: string; topics: string[]; onClose: () => void }) {
  const [url, setUrl] = useState(item?.url ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [ratings, setRatings] = useState<string[]>(item?.ratings ?? [defaultRating]);
  const [topic, setTopic] = useState(item?.topic ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [confirmDel, setConfirmDel] = useState(false);
  const [looking, setLooking] = useState(false);

  const norm = (u: string) => (u.trim() && !/^[a-z]+:/i.test(u.trim()) ? "https://" + u.trim() : u.trim());
  const lookup = async (u: string) => {
    if (title.trim() || !youtubeId(norm(u))) return;
    setLooking(true);
    const t = await fetchYoutubeTitle(norm(u));
    setLooking(false);
    if (t) setTitle((cur) => cur || t);
  };
  const toggle = (r: string) => setRatings((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]));

  return (
    <Modal title={item ? "Edit" : "Add video or link"} onClose={onClose}>
      <form className="fields" onSubmit={(e) => {
        e.preventDefault();
        const u = norm(url);
        if (!u) return;
        const fields = {
          url: u,
          title: title.trim() || (youtubeId(u) ? "YouTube video" : hostOf(u)),
          ratings: ratings.length ? ratings : ["General"],
          topic: topic.trim() || undefined,
          note: note.trim() || undefined,
        };
        if (item?.rec) put("resources", { ...item.rec, ...fields });
        else create<Resource>("resources", fields);
        onClose();
      }}>
        <label className="f full">Link
          <input autoFocus={!item} required value={url} placeholder="Paste a YouTube or web link" onChange={(e) => setUrl(e.target.value)} onBlur={(e) => lookup(e.target.value)} />
        </label>
        <label className="f full">Title{looking ? " (looking up…)" : ""}
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Power-off stalls explained" />
        </label>
        <div className="full">
          <div className="kv" style={{ marginBottom: 6 }}>Recommended for</div>
          <div className="chips">
            {RATINGS.map((r) => <button key={r} type="button" className="chip" aria-pressed={ratings.includes(r)} onClick={() => toggle(r)}>{r}</button>)}
          </div>
        </div>
        <label className="f">Topic (optional)
          <input list="libtopics" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Stalls" />
          <datalist id="libtopics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
        </label>
        <label className="f">Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Watch before F3" />
        </label>
        <div className="row full">
          {item?.rec && (confirmDel ? (
            <>
              <button type="button" className="btn danger sm" onClick={() => { remove("resources", item.rec!.id); onClose(); }}>Yes, delete</button>
              <button type="button" className="btn sm" onClick={() => setConfirmDel(false)}>Keep</button>
            </>
          ) : <button type="button" className="btn danger sm" onClick={() => setConfirmDel(true)}>Delete</button>)}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The video course: an outline of every topic for a rating, each with a slot for a video.
 * You fill the slots; students see the filled topics in order and can learn the whole rating from them.
 */
function Course({ items, tabs, editable, ratings, edits }: { items: Item[]; tabs: ReactNode; editable?: boolean; ratings?: string[]; edits?: CourseEdits }) {
  useProfile(); // re-render when you add or rename sections and topics
  const toast = useToast();
  const choices = ratings?.length ? ratings.filter((r) => OUTLINE_RATINGS.includes(r)) : OUTLINE_RATINGS;
  const [rating, setRating] = useState<string>(() => {
    try { const r = localStorage.getItem("cfi.v1.courserating"); if (r && choices.includes(r)) return r; } catch { /* private mode */ }
    return choices[0] ?? "Private";
  });
  const [adding, setAdding] = useState<{ topic: OutlineTopic; section: string; item?: Item } | null>(null);
  const [removing, setRemoving] = useState<{ kind: "topic" | "section"; key: string; name: string; vids: number } | null>(null);
  const [naming, setNaming] = useState<{ kind: "section" | "topic"; sectionKey?: string; key?: string; name?: string } | null>(null);
  const outlineOf = (r: string) => (editable ? myOutline(r) : outlineWith(r, edits));
  const pick = (r: string) => { setRating(r); try { localStorage.setItem("cfi.v1.courserating", r); } catch { /* private mode */ } };
  const outline = outlineOf(rating);
  const bySlot = new Map<string, Item[]>();
  for (const i of items) if (i.slot) bySlot.set(i.slot, [...(bySlot.get(i.slot) ?? []), i]);
  for (const [k, v] of bySlot) bySlot.set(k, [...v].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9)));
  if (!outline) return <div className="page"><header className="page-head"><h1>Resources</h1></header>{tabs}<div className="empty">No course outline for this rating yet.</div></div>;
  const all = outline.sections.flatMap((s) => s.topics);
  const filled = all.filter((t) => bySlot.has(t.key)).length;

  return (
    <div className="page">
      <header className="page-head"><div><h1>Resources</h1></div></header>
      {tabs}
      {choices.length > 1 && (
        <div className="ratingpick" role="tablist" aria-label="Rating">
          {choices.map((r) => {
            const o = outlineOf(r)!;
            const n = o.sections.flatMap((s) => s.topics).filter((t) => bySlot.has(t.key)).length;
            return <button key={r} role="tab" aria-selected={r === rating} onClick={() => pick(r)}>{r}{n ? <span className="cnt"> {n}</span> : null}</button>;
          })}
        </div>
      )}
      <section className="card coursehead">
        <div className="row"><b>{rating} course</b><span className="spacer" /><span className="small muted">{filled} of {all.length} topics have a video or article</span></div>
        <Bar value={filled} total={all.length} />
        {!editable && filled === 0 && <div className="small muted">Your instructor hasn't added videos or articles for this course yet.</div>}
      </section>
      {outline.sections.map((sec) => {
        const n = sec.topics.filter((t) => bySlot.has(t.key)).length;
        const shown = editable ? sec.topics : sec.topics.filter((t) => bySlot.has(t.key));
        // One more slot per section, after its topics: a video that reviews the whole section.
        const review: OutlineTopic = { key: `${sec.key}._review`, name: `Review: all of ${sec.name}` };
        const reviewVids = bySlot.get(review.key) ?? [];
        if (!shown.length && !reviewVids.length && !(editable && isMine(rating, sec.key))) return null;
        return (
          <details key={sec.key} className="fold coursesec">
            <summary><span className="ft">{sec.name}</span><span className="mono small muted">{reviewVids.length ? "↻ " : ""}{n}/{sec.topics.length}</span></summary>
            <div className="fb">
              {editable && (isMine(rating, sec.key) ? (
                <div className="row small"><span className="muted">Your section</span><span className="spacer" /><button type="button" className="linkbtn small" onClick={() => setNaming({ kind: "section", key: sec.key, name: sec.name })}>Rename or remove</button></div>
              ) : (
                <div className="row small"><span className="spacer" /><button type="button" className="linkbtn small muted" onClick={() => setRemoving({ kind: "section", key: sec.key, name: sec.name, vids: n })}>Remove section</button></div>
              ))}
              {shown.map((t, ti) => {
                const vids = bySlot.get(t.key) ?? [];
                const body = (
                  <div key={t.key} className={"ctopic" + (vids.length ? " has" : "")}>
                    <div className="ctopic-h">
                      <span className="ctopic-n">{ti + 1}</span>
                      <span className="ctopic-t">{t.name}</span>
                      {editable && <button type="button" className="linkbtn small muted" aria-label={`Edit or remove ${t.name}`} onClick={() => (isMine(rating, t.key) ? setNaming({ kind: "topic", key: t.key, name: t.name }) : setRemoving({ kind: "topic", key: t.key, name: t.name, vids: vids.length }))}>✎</button>}
                      {editable && <button type="button" className="linkbtn small" onClick={() => setAdding({ topic: t, section: sec.name })}>{vids.length ? "+ Another" : "+ Add"}</button>}
                    </div>
                    <VidList vids={vids} editable={editable} onEdit={(v) => setAdding({ topic: t, section: sec.name, item: v })} />
                  </div>
                );
                if (!editable) return body;
                // Swipe a topic left to remove it, with Undo. Its videos stay under All videos & links.
                const drop = () => {
                  const before = ownCourseEdits(rating);
                  if (isMine(rating, t.key)) removeCustom(rating, t.key); else hideKey(rating, t.key);
                  toast(`Removed ${t.name}`, { label: "Undo", run: () => restoreCourseEdits(rating, before) });
                };
                return <SwipeRow key={t.key} label="Remove" onDelete={drop}>{body}</SwipeRow>;
              })}
              {(editable || reviewVids.length > 0) && (
                <div className={"ctopic creview" + (reviewVids.length ? " has" : "")}>
                  <div className="ctopic-h">
                    <span className="ctopic-n" aria-hidden="true">↻</span>
                    <span className="ctopic-t"><b>Section review</b><small>One video or article that covers all of {sec.name}, for after the topics</small></span>
                    {editable && <button type="button" className="linkbtn small" onClick={() => setAdding({ topic: review, section: sec.name })}>{reviewVids.length ? "+ Another" : "+ Add"}</button>}
                  </div>
                  <VidList vids={reviewVids} editable={editable} onEdit={(v) => setAdding({ topic: review, section: sec.name, item: v })} />
                </div>
              )}
              {editable && <button type="button" className="addbtn-c" onClick={() => setNaming({ kind: "topic", sectionKey: sec.key })}>+ Add a topic to {sec.name}</button>}
            </div>
          </details>
        );
      })}
      {editable && <button type="button" className="btn addsec" onClick={() => setNaming({ kind: "section" })}>+ Add a section</button>}
      {naming && <NameSheet rating={rating} {...naming} onClose={() => setNaming(null)} />}
      {removing && (
        <Modal title={`Remove ${removing.kind}?`} onClose={() => setRemoving(null)}>
          <div className="small"><b>{removing.name}</b> comes out of your {rating} course and your students'.{removing.vids ? ` Its ${removing.vids} video${removing.vids === 1 ? "" : "s"} stay under All videos & links.` : ""} You can put it back from the bottom of the course.</div>
          <div className="row"><span className="spacer" /><button className="btn" onClick={() => setRemoving(null)}>Cancel</button><button className="btn danger" onClick={() => { hideKey(rating, removing.key); setRemoving(null); }}>Remove</button></div>
        </Modal>
      )}
      {editable && removedFor(rating).length > 0 && (
        <details className="fold removedlist">
          <summary><span className="ft small">Removed from this course · {removedFor(rating).length}</span></summary>
          <div className="fb">
            {removedFor(rating).map((x) => (
              <div key={x.key} className="row small"><span>{x.name}{x.section ? <span className="muted"> · {x.section}</span> : <span className="muted"> · section</span>}</span><span className="spacer" /><button type="button" className="linkbtn small" onClick={() => unhideKey(rating, x.key)}>Put back</button></div>
            ))}
          </div>
        </details>
      )}
      <VideoDisclaimer />
      {adding && <SlotVideo topic={adding.topic} section={adding.section} rating={rating} item={adding.item} onClose={() => setAdding(null)} />}
    </div>
  );
}

/** The videos/articles on one topic; your own can be dragged by the grip to reorder. */
function VidList({ vids, editable, onEdit }: { vids: Item[]; editable?: boolean; onEdit: (v: Item) => void }) {
  const canDrag = !!editable && vids.length > 1 && vids.every((v) => v.rec);
  const d = useDragOrder(vids.length, (from, to) => {
    const n = [...vids];
    const [x] = n.splice(from, 1);
    n.splice(to, 0, x);
    n.forEach((v, i) => { if (v.rec && v.rec.order !== i) put("resources", { ...v.rec, order: i }); });
  });
  return (
    <>
      {vids.map((v, i) => (
        <div key={v.url} ref={d.ref(i)} style={d.style(i)} className={"cvidrow" + (d.dragging(i) ? " lifted" : "")}>
          {canDrag && (
            <button type="button" className="vgrip" aria-label={`Drag to reorder ${v.title}`} {...d.grip(i)}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
            </button>
          )}
          <a className="cvid" href={v.url} target="_blank" rel="noreferrer">
            {youtubeId(v.url) ? <img src={`https://i.ytimg.com/vi/${youtubeId(v.url)}/mqdefault.jpg`} alt="" loading="lazy" /> : <span className="cvid-link cvid-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></svg><small>{hostOf(v.url)}</small></span>}
            <span className="cvid-t">{v.title}{v.note && <small>{v.note}</small>}</span>
            {editable && v.rec && <button type="button" aria-label="Edit video" className="cvid-edit" onClick={(e) => { e.preventDefault(); onEdit(v); }}>✎</button>}
          </a>
        </div>
      ))}
    </>
  );
}

/** Add, rename or remove your own section or topic. */
function NameSheet({ rating, kind, sectionKey, key: itemKey, name, onClose }: { rating: string; kind: "section" | "topic"; sectionKey?: string; key?: string; name?: string; onClose: () => void }) {
  const [v, setV] = useState(name ?? "");
  const [confirm, setConfirm] = useState(false);
  const editing = !!itemKey;
  return (
    <Modal title={editing ? `Rename ${kind}` : `Add a ${kind}`} onClose={onClose}>
      <form className="fields" onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        if (editing) renameCustom(rating, itemKey!, v.trim());
        else if (kind === "section") addSection(rating, v);
        else addTopic(rating, sectionKey!, v);
        onClose();
      }}>
        <label className="f full">{kind === "section" ? "Section name" : "Topic name"}
          <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={kind === "section" ? "e.g. Mountain flying" : "e.g. Fuel injection"} />
        </label>
        {!editing && <div className="small muted full">Only you can change it. Your students see it once it has a video or article.</div>}
        <div className="row full">
          {editing && (confirm
            ? <><button type="button" className="btn danger sm" onClick={() => { removeCustom(rating, itemKey!); onClose(); }}>Yes, remove</button><button type="button" className="btn sm" onClick={() => setConfirm(false)}>Keep</button></>
            : <button type="button" className="btn danger sm" onClick={() => setConfirm(true)}>Remove</button>)}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary">{editing ? "Save" : "Add"}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Add (or change) the video for one Course topic. */
function SlotVideo({ topic, section, rating, item, onClose }: { topic: OutlineTopic; section: string; rating: string; item?: Item; onClose: () => void }) {
  const [url, setUrl] = useState(item?.url ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [looking, setLooking] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const norm = (u: string) => (u.trim() && !/^[a-z]+:/i.test(u.trim()) ? "https://" + u.trim() : u.trim());
  const lookup = async (u: string) => {
    if (title.trim() || !youtubeId(norm(u))) return;
    setLooking(true);
    const t = await fetchYoutubeTitle(norm(u));
    setLooking(false);
    if (t) setTitle((cur) => cur || t);
  };
  return (
    <Modal title={topic.name} onClose={onClose}>
      <div className="small muted" style={{ marginTop: -6 }}>{rating} · {section}</div>
      <form className="fields" onSubmit={(e) => {
        e.preventDefault();
        const u = norm(url);
        if (!u) return;
        const fields = { url: u, title: title.trim() || topic.name, ratings: [rating], topic: section, slot: topic.key, note: note.trim() || undefined };
        if (item?.rec) put("resources", { ...item.rec, ...fields });
        else create<Resource>("resources", fields);
        onClose();
      }}>
        <label className="f full">Link
          <input autoFocus={!item} required value={url} placeholder="Paste a YouTube video or article link" onChange={(e) => setUrl(e.target.value)} onBlur={(e) => lookup(e.target.value)} />
        </label>
        <label className="f full">Title{looking ? " (looking up…)" : ""}
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={url && !youtubeId(norm(url)) ? "Article title" : topic.name} />
        </label>
        <label className="f full">Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Watch the first 8 minutes" />
        </label>
        <div className="row full">
          {item?.rec && (confirmDel
            ? <><button type="button" className="btn danger sm" onClick={() => { remove("resources", item.rec!.id); onClose(); }}>Yes, remove</button><button type="button" className="btn sm" onClick={() => setConfirmDel(false)}>Keep</button></>
            : <button type="button" className="btn danger sm" onClick={() => setConfirmDel(true)}>Remove</button>)}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}

/** Shown under the course and the video list: whose videos these are, and that they don't replace instruction. */
function VideoDisclaimer() {
  return (
    <footer className="vdisclaim small muted">
      <p>Videos and articles open on their own sites and belong to their creators. This app and your instructor aren't affiliated with or endorsed by them.</p>
      <p>They are study material only. They don't replace ground or flight instruction from your instructor, the FAA handbooks, or the regulations, and watching or reading them isn't logged training. If one disagrees with the FAR/AIM or your instructor, go with the FAR/AIM and your instructor.</p>
    </footer>
  );
}
