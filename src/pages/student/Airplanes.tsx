// Student side: the POH, checklists, W&B and V-speeds for the airplanes they fly. Theirs comes first, already open.
import { useMemo } from "react";
import { fmtDate } from "../../lib/store";
import { Chevron } from "../../components/ui";
import type { StudentCard } from "../../lib/card";
import { mergeDocPlanes, theirPlane, toDocPlane, type DocPlane } from "../../lib/planeDocs";
import { usePreview } from "../../lib/preview";
import { useSharedFleet } from "../../lib/sync";
import { CourseNav, StudentGate, instructorName } from "./shared";

const ORDER = ["Checklist", "POH / AFM", "ForeFlight", "W&B / performance", "Guide", "Video"];
const rank = (k: string) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length);

/** The airplanes shared with this student: on their card, plus the school fleet if they can see it. */
export function useDocPlanes(c: StudentCard) {
  const pv = usePreview();
  const fleet = useSharedFleet().items;
  return useMemo(() => {
    const planes = mergeDocPlanes([...(c.planeDocs ?? []), ...(pv ? [] : fleet.map(toDocPlane))]);
    const mine = theirPlane(planes, c.log.find((e) => e.kind !== "ground" && e.tail)?.tail, c.aircraft);
    return { planes: mine ? [mine, ...planes.filter((p) => p !== mine)] : planes, mine };
  }, [c, fleet, pv]);
}

export default function Airplanes() {
  return <StudentGate title="Airplanes">{(c) => <Body c={c} />}</StudentGate>;
}

function Body({ c }: { c: StudentCard }) {
  const { planes, mine } = useDocPlanes(c);
  return (
    <>
      <h1>Airplanes</h1>
      <CourseNav on="airplanes" />
      {planes.length === 0 && <div className="empty">No airplane documents yet. {c.instructor ? instructorName(c) : "Your instructor"} can add them.</div>}
      {planes.map((p) => <Plane key={p.name} p={p} open={p === mine || planes.length === 1} />)}
    </>
  );
}

function Plane({ p, open }: { p: DocPlane; open: boolean }) {
  const links = [...p.links].sort((a, b) => rank(a.kind) - rank(b.kind));
  const vs = Object.entries(p.vspeeds);
  const squawks = (p.squawks ?? []).filter((q) => !q.resolved);
  return (
    <details className="fold" open={open}>
      <summary>
        <span className="ft">{p.name}</span>
        <span className="small muted">{p.tails.join(" · ")}</span>
      </summary>
      <div className="fb">
        {links.length > 0 && (
          <div className="docrows">
            {links.map((l) => (
              <a key={l.url + l.title} className="docrow" href={l.url} target="_blank" rel="noreferrer">
                <span><b>{l.title}</b>{l.title !== l.kind && <small>{l.kind}</small>}</span><Chevron />
              </a>
            ))}
          </div>
        )}
        {vs.length > 0 && (
          <div>
            <h3 className="dochead">V-speeds (KIAS)</h3>
            <dl className="facts vfacts">{vs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
        )}
        {squawks.length > 0 && (
          <div>
            <h3 className="dochead">Open squawks</h3>
            {squawks.map((q) => <div key={q.id} className="small">{q.text} <span className="muted">({fmtDate(q.date)}{q.tail ? " · " + q.tail : ""})</span></div>)}
          </div>
        )}
        {p.notes && <p className="small" style={{ margin: 0, whiteSpace: "pre-line" }}>{p.notes}</p>}
        {!links.length && !vs.length && !squawks.length && !p.notes && <div className="small muted">Nothing added for this airplane yet.</div>}
      </div>
    </details>
  );
}
