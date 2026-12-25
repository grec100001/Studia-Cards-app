import { useEffect } from "react";

// Mobile keyboards may shrink only the visual viewport, not the layout viewport.
export function useKeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame;
    const root = document.documentElement;
    function adjust() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.activeElement;
        const editing = target?.matches("textarea:not([readonly]), input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([readonly]), [contenteditable=true]");
        const inset = editing && viewport.scale === 1 ? Math.max(0, root.clientHeight - viewport.height - viewport.offsetTop) : 0;
        root.style.setProperty("--keyboard-inset", inset + "px");
        if (!editing || viewport.height >= root.clientHeight - 80) return;
        const rect = target.getBoundingClientRect();
        const bottom = viewport.offsetTop + viewport.height - 16;
        const top = viewport.offsetTop + 16;
        // For a tall textarea keep its beginning visible rather than jumping to its end.
        if (rect.height > viewport.height - 32) {
          if (rect.top > bottom || rect.bottom < top) target.scrollIntoView({ block: "start" });
        } else if (rect.bottom > bottom || rect.top < top) target.scrollIntoView({ block: "center" });
        // scrollIntoView may use the layout viewport instead of the visual viewport.
        const next = target.getBoundingClientRect();
        if (next.height <= viewport.height - 32 && next.bottom > bottom) window.scrollBy(0, next.bottom - bottom);
      });
    }
    viewport.addEventListener("resize", adjust);
    document.addEventListener("focusin", adjust);
    document.addEventListener("focusout", adjust);
    return () => {
      cancelAnimationFrame(frame);
      root.style.removeProperty("--keyboard-inset");
      viewport.removeEventListener("resize", adjust);
      document.removeEventListener("focusin", adjust);
      document.removeEventListener("focusout", adjust);
    };
  }, []);
}
