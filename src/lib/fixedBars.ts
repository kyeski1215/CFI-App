// iPhone (iOS Safari / home screen app) can leave a `position: fixed; bottom` bar stranded in the middle of
// the screen after the keyboard closes, until something forces a relayout. Two guards:
// 1. While you're typing, the tab bar hides (like a native app), so it never rides up with the keyboard.
// 2. When the keyboard goes away, nudge the layout so the bar snaps back to the bottom.
const NO_KEYBOARD = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "file", "color", "image"]);
const typesText = (el: Element | null) =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type)) ||
  (el instanceof HTMLElement && el.isContentEditable);

function nudge() {
  requestAnimationFrame(() => {
    window.scrollTo(window.scrollX, window.scrollY);
    const bar = document.querySelector<HTMLElement>(".tabbar");
    if (!bar) return;
    bar.style.display = "none";
    void bar.offsetHeight; // force a relayout
    bar.style.display = "";
  });
}

export function guardFixedBars() {
  const root = document.documentElement;
  document.addEventListener("focusin", (e) => { if (typesText(e.target as Element)) root.classList.add("typing"); });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (typesText(document.activeElement)) return;
      root.classList.remove("typing");
      nudge();
    }, 150);
  });
  const vv = window.visualViewport;
  if (vv) {
    let wasShort = false;
    vv.addEventListener("resize", () => {
      const short = vv.height < window.innerHeight - 80; // keyboard up
      if (wasShort && !short) nudge();
      wasShort = short;
    });
  }
  window.addEventListener("orientationchange", nudge);
}

/**
 * While any pop-up sheet (.scrim) is open, freeze the page behind it so only the sheet scrolls.
 * iPhone ignores overflow: hidden on the page, so the body is pinned in place and the scroll
 * position is put back when the last sheet closes.
 */
export function lockScrollUnderSheets() {
  let lockedAt: number | null = null;
  const body = document.body;
  const sync = () => {
    const open = !!document.querySelector(".scrim");
    if (open && lockedAt === null) {
      lockedAt = window.scrollY;
      Object.assign(body.style, { position: "fixed", top: `-${lockedAt}px`, left: "0", right: "0", width: "100%" });
    } else if (!open && lockedAt !== null) {
      const y = lockedAt;
      lockedAt = null;
      Object.assign(body.style, { position: "", top: "", left: "", right: "", width: "" });
      window.scrollTo(0, y);
    }
  };
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });
}
