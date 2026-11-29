// A small ⓘ that shows an explanation when tapped, instead of printing it on the page every visit.
import { useEffect, useRef, useState, type ReactNode } from "react";

export default function InfoTip({ children, label = "More info" }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span className="infotip" ref={ref}>
      <button type="button" className="infobtn" aria-label={label} aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M12 11v6" strokeLinecap="round" /><circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none" /></svg>
      </button>
      {open && <span className="infopop" role="note" onClick={(e) => e.stopPropagation()}>{children}</span>}
    </span>
  );
}
