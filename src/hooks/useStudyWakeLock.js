import { useEffect } from "react";

// Only hold a screen lock while the study screen is visible.
export function useStudyWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock?.request) return;
    let lock = null, pending = false, disposed = false;
    async function acquire() {
      if (disposed || pending || (lock && !lock.released) || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const current = await navigator.wakeLock.request("screen");
        if (disposed || document.visibilityState !== "visible") await current.release();
        else lock = current;
      } catch { /* OS/browser may deny this in low-power mode or embedded pages. */ }
      finally { pending = false; }
    }
    function visibility() {
      if (document.visibilityState === "visible") acquire();
      else if (lock) { lock.release().catch(() => {}); lock = null; }
    }
    acquire();
    document.addEventListener("visibilitychange", visibility);
    // Some mobile browsers require user interaction or release locks automatically.
    document.addEventListener("pointerdown", acquire);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("pointerdown", acquire);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
