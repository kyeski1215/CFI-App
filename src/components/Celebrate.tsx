// A short confetti burst with a message, for real wins: ready for the next lesson, a milestone earned.
import { useEffect, useState } from "react";

type Party = { id: number; title: string; sub?: string; icon?: string };
const EVT = "dg-celebrate";
let n = 0;
/** Show a celebration anywhere in the app. */
export function celebrate(title: string, sub?: string, icon = "🎉") {
  window.dispatchEvent(new CustomEvent<Party>(EVT, { detail: { id: ++n, title, sub, icon } }));
  try { navigator.vibrate?.(30); } catch { /* not supported */ }
}

const COLORS = ["#0b7f80", "#f2a93b", "#e5604d", "#5aa469", "#4a7bd0", "#d4a017"];

export default function CelebrationLayer() {
  const [party, setParty] = useState<Party | null>(null);
  useEffect(() => {
    let t: number | undefined;
    const on = (e: Event) => {
      setParty((e as CustomEvent<Party>).detail);
      clearTimeout(t);
      t = window.setTimeout(() => setParty(null), 2800);
    };
    window.addEventListener(EVT, on);
    return () => { window.removeEventListener(EVT, on); clearTimeout(t); };
  }, []);
  if (!party) return null;
  return (
    <div className="party" key={party.id} onClick={() => setParty(null)} role="status" aria-live="polite">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 46 }, (_, i) => (
          <i key={i} style={{
            left: `${(i * 37) % 100}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i % 9) * 0.04}s`,
            animationDuration: `${1.6 + ((i * 7) % 10) / 10}s`,
            transform: `rotate(${(i * 47) % 360}deg)`,
            width: i % 3 ? 8 : 6, height: i % 3 ? 12 : 6, borderRadius: i % 4 === 0 ? "50%" : 2,
            ["--dx" as string]: `${((i * 53) % 120) - 60}px`,
          }} />
        ))}
      </div>
      <div className="party-card">
        <span className="party-ic">{party.icon}</span>
        <b>{party.title}</b>
        {party.sub && <small>{party.sub}</small>}
      </div>
    </div>
  );
}
