// Drag a list item by its grip to reorder it: the item follows the finger, the others slide out of the way,
// and the new order is reported on drop. Works with touch, mouse and pen (pointer events).
import { useRef, useState } from "react";

export function useDragOrder(count: number, onDrop: (from: number, to: number) => void) {
  const els = useRef<(HTMLElement | null)[]>([]);
  const info = useRef<{ startY: number; mids: number[]; h: number; gap: number } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);

  const start = (ev: React.PointerEvent, i: number) => {
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const rects = Array.from({ length: count }, (_, j) => els.current[j]?.getBoundingClientRect());
    if (rects.some((r) => !r)) return;
    const sy = window.scrollY;
    info.current = {
      startY: ev.clientY + sy,
      mids: rects.map((r) => r!.top + sy + r!.height / 2),
      h: rects[i]!.height,
      gap: count > 1 ? Math.max(0, rects[1]!.top - rects[0]!.bottom) : 6,
    };
    setDrag({ from: i, to: i, dy: 0 });
  };
  const move = (ev: React.PointerEvent) => {
    const d = info.current;
    if (!drag || !d) return;
    if (ev.clientY < 90) window.scrollBy(0, -14);
    else if (ev.clientY > window.innerHeight - 120) window.scrollBy(0, 14);
    const dy = ev.clientY + window.scrollY - d.startY;
    const center = d.mids[drag.from] + dy;
    let to = 0;
    d.mids.forEach((m, j) => { if (j !== drag.from && m < center) to++; });
    setDrag({ ...drag, to, dy });
  };
  const end = () => {
    if (drag && drag.to !== drag.from) onDrop(drag.from, drag.to);
    setDrag(null);
    info.current = null;
  };
  /** How far item i is shifted while another is dragged past it (the dragged one follows the finger). */
  const shift = (i: number) => {
    const d = info.current;
    if (!drag || !d) return 0;
    if (i === drag.from) return drag.dy;
    const step = d.h + d.gap;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -step;
    if (drag.from > drag.to && i < drag.from && i >= drag.to) return step;
    return 0;
  };
  return {
    ref: (i: number) => (el: HTMLElement | null) => { els.current[i] = el; },
    grip: (i: number) => ({ onPointerDown: (ev: React.PointerEvent) => start(ev, i), onPointerMove: move, onPointerUp: end, onPointerCancel: end }),
    style: (i: number): React.CSSProperties | undefined => {
      const s = shift(i);
      return drag ? { transform: s ? `translateY(${s}px)` : undefined, transition: i === drag.from ? "none" : "transform .18s ease", position: "relative", zIndex: i === drag.from ? 5 : undefined } : undefined;
    },
    dragging: (i: number) => drag?.from === i,
  };
}
