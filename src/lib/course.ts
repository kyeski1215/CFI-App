// The student's video course: the Course outline for their rating, filled with the videos and articles
// their instructor (and school pack) added, plus the flashcards that go with each section.
import { useMemo } from "react";
import { outlineWith, PRACTICE } from "../data/videoOutline";
import type { StudentCard } from "./card";
import { goalToRating, isLibraryItem, ratingsForGoal, ratingsOf } from "./library";
import { useSharedLibrary } from "./sync";

export interface CourseItem { title: string; url: string; note?: string; slot?: string; order?: number }
export interface CourseTopic { key: string; name: string; items: CourseItem[] }
export interface CourseSection { key: string; name: string; topics: CourseTopic[]; review: CourseItem[]; practice: string[] }
export interface Course { rating: string; sections: CourseSection[] }

/** Videos and articles for this student's rating: from their instructor's card and the school's shared library. */
export function useCourseItems(c: StudentCard): CourseItem[] {
  const lib = useSharedLibrary();
  return useMemo(() => {
    const ratings = new Set(ratingsForGoal(c.goal));
    const seen = new Set<string>();
    const out: CourseItem[] = [];
    const add = (i: CourseItem) => { if (i.slot && !seen.has(i.url)) { seen.add(i.url); out.push(i); } };
    (c.resources ?? []).forEach((r) => add(r));
    lib.items.filter(isLibraryItem).filter((r) => ratingsOf(r).some((x) => ratings.has(x))).forEach((r) => add({ title: r.title, url: r.url, note: r.note, slot: r.slot, order: r.order }));
    return out;
  }, [c, lib.items]);
}

export function courseFor(c: StudentCard, items: CourseItem[], forRating?: string): Course | null {
  const rating = forRating ?? goalToRating(c.goal);
  const o = outlineWith(rating, c.courseEdits);
  if (!o) return null;
  const by = (slot: string) => items.filter((i) => i.slot === slot).sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
  return {
    rating,
    sections: o.sections.map((s) => ({
      key: s.key,
      name: s.name,
      topics: s.topics.map((t) => ({ key: t.key, name: t.name, items: by(t.key) })),
      review: by(`${s.key}._review`),
      practice: PRACTICE[s.key] ?? [],
    })),
  };
}

/** Course videos/articles that teach a flashcard deck's material: the section review first, then its topics. */
export function learnLinks(course: Course | null, deckId?: string, max = 2): CourseItem[] {
  if (!course || !deckId) return [];
  const out: CourseItem[] = [];
  for (const s of course.sections) {
    if (!s.practice.includes(deckId)) continue;
    out.push(...s.review, ...s.topics.flatMap((t) => t.items));
  }
  return out.slice(0, max);
}

/** The next video or article in course order that hasn't been watched yet. */
export function nextUnwatched(course: Course | null, watched: Record<string, string> = {}) {
  for (const s of course?.sections ?? [])
    for (const t of s.topics)
      for (const i of t.items) if (!watched[i.url]) return { section: s, topic: t, item: i };
  return null;
}
export const isYoutube = (url: string) => /youtube\.com|youtu\.be/.test(url);
