// A list row you can swipe left to reveal a Delete button, like iOS Mail. Vertical scrolling still works;
// only a mostly-horizontal drag opens it. One row is open at a time; tapping anywhere else closes it.
import { useEffect, useRef, useState, type ReactNode } from "react";

const W = 88; // width of the Delete button
let closeOpen: (() => void) | null = null;

export default function SwipeRow({ children, onDelete, label = "Delete", className, style, outerRef }: {
  children: ReactNode; onDelete: () => void; label?: string;
  className?: string; style?: React.CSSProperties; outerRef?: (el: HTMLDivElement | null) => void;
}) {
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState(false);
  const start = useRef<{ x: number; y: number; base: number; dir?: "h" | "v" } | null>(null);
  const moved = useRef(false);
  const close = () => setX(0);

  useEffect(() => () => { if (closeOpen === close) closeOpen = null; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onStart = (e: React.TouchEvent) => {
    if (closeOpen && closeOpen !== close) { closeOpen(); closeOpen = null; }
    // Controls that handle their own drags (like a reorder grip) opt out with data-noswipe.
    if ((e.target as Element).closest("[data-noswipe]")) { start.current = null; return; }
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, base: x };
    moved.current = false;
  };
  const onMove = (e: React.TouchEvent) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.dir) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.dir = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    }
    if (s.dir !== "h") return;
    moved.current = true;
    setDrag(true);
    // Follows the finger, with a little resistance past the button's width.
    const raw = s.base + dx;
    setX(raw > 0 ? 0 : raw < -W ? -W + (raw + W) * 0.3 : raw);
  };
  const onEnd = () => {
    const s = start.current;
    start.current = null;
    setDrag(false);
    if (!s || s.dir !== "h") return;
    const open = x < -W / 2;
    setX(open ? -W : 0);
    closeOpen = open ? close : null;
  };

  return (
    <div ref={outerRef} className={"swiperow" + (className ? " " + className : "")} style={style}>
      <button type="button" className="swipedel" aria-label={label} tabIndex={x ? 0 : -1} onClick={() => { close(); onDelete(); }}>{label}</button>
      <div
        className={"swipefront" + (drag ? " dragging" : "")}
        style={{ transform: `translateX(${x}px)` }}
        onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd} onTouchCancel={onEnd}
        // A swipe isn't a tap: don't open the row, and a tap on an open row just closes it.
        onClickCapture={(e) => { if (moved.current || x) { e.preventDefault(); e.stopPropagation(); moved.current = false; close(); } }}
      >
        {children}
      </div>
    </div>
  );
}
