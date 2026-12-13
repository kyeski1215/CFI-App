// Red "new" dot on a student tab: Today when the next lesson changed, Debriefs when one is unread.
import { useActivity } from "../lib/activity";
import { briefIsNew, unreadDebriefs, useStudentCard } from "../pages/student/shared";

export default function TabDot({ to }: { to: string }) {
  const { card } = useStudentCard();
  const { act } = useActivity(card);
  if (!card) return null;
  const on = to === "/me" ? briefIsNew(card) : to === "/me/review" ? unreadDebriefs(card, act) > 0 : false;
  return on ? <span className="tabdot" aria-label="New" /> : null;
}
