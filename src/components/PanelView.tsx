// A photo of the airplane's panel with its controls marked. Tap a control to see what it is.
// `lit` pulses the controls the current chair-fly step is about. On a phone the photo is zoomed in
// and scrolls sideways, and it slides over to whatever is lit.
import { useEffect, useRef } from "react";
import type { Panel, PanelSpot } from "../data/aircraftProfiles";

export default function PanelView({ panel, lit = [], picked, onTap, hideBoxes, flash }: {
  panel: Panel;
  lit?: string[];
  picked?: string | null;
  onTap?: (s: PanelSpot) => void;
  /** For "find it" practice: no outlines until you tap. */
  hideBoxes?: boolean;
  /** Briefly color one spot: right (good) or wrong (bad). */
  flash?: { id: string; ok: boolean } | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const focus = flash && !flash.ok ? flash.id : lit[0];
  useEffect(() => {
    const el = box.current;
    const s = focus && panel.spots.find((x) => x.id === focus);
    if (!el || !s) return;
    const mid = ((s.box[0] + s.box[2] / 2) / 100) * el.scrollWidth;
    el.scrollTo({ left: Math.max(0, mid - el.clientWidth / 2), behavior: "smooth" });
  }, [focus, lit.join(), panel]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="panelscroll" ref={box}>
      <div className={"panelview" + (hideBoxes ? " quiet" : "")}>
        <img src={panel.img} alt="Airplane panel" draggable={false} />
        {panel.spots.map((s) => {
          const [x, y, w, h] = s.box;
          const cls = ["pspot", lit.includes(s.id) && "lit", picked === s.id && "picked", flash?.id === s.id && (flash.ok ? "right" : "wrong")].filter(Boolean).join(" ");
          return (
            <button key={s.id} type="button" className={cls} aria-label={s.label}
              style={{ left: x + "%", top: y + "%", width: w + "%", height: h + "%" }}
              onClick={() => onTap?.(s)} />
          );
        })}
      </div>
    </div>
  );
}
