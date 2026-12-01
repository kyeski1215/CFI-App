// The getting-started list for one student, ready to copy or open in Messages (you can tweak it first).
import { useState } from "react";
import { smsHref } from "../lib/studentText";
import { starterText } from "../lib/starter";
import type { Student } from "../lib/types";
import { Modal, useCopy } from "./ui";

export default function StarterSheet({ s, onClose }: { s: Student; onClose: () => void }) {
  const copy = useCopy();
  const [text, setText] = useState(() => starterText(s));
  return (
    <Modal title="Getting started list" onClose={onClose}>
      <div className="small muted" style={{ marginTop: -6 }}>For {s.name}. Edit it here for this student, or change the list for everyone in Settings.</div>
      <textarea className="startertext" value={text} onChange={(e) => setText(e.target.value)} aria-label="Getting started list" />
      <div className="row">
        <button className="btn primary" onClick={() => copy(text, "Copied")}>Copy text</button>
        {s.contact && <a className="btn" href={smsHref(s.contact, text)}>Open in Messages</a>}
      </div>
    </Modal>
  );
}
