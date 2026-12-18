import { useSyncExternalStore } from "react";
import { applyVisualStyle, getVisualStyle, normalizeVisualStyle, VISUAL_STYLE_EVENT, VISUAL_STYLE_KEY } from "../utils/visualStyle";

function subscribe(listener) {
  function onStorage(event) {
    if (event.key === VISUAL_STYLE_KEY || event.key === null) {
      applyVisualStyle(getVisualStyle());
      listener();
    }
  }
  window.addEventListener(VISUAL_STYLE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(VISUAL_STYLE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() { return normalizeVisualStyle(document.documentElement.dataset.style); }

export function useVisualStyle() {
  return useSyncExternalStore(subscribe, snapshot, () => "glass");
}
