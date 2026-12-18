export const VISUAL_STYLE_KEY = "studia-cards-visual-style";
export const VISUAL_STYLES = [
  { id: "glass", label: "Glass" },
  { id: "classic", label: "Clássico" },
];
export const VISUAL_STYLE_EVENT = "studia-visual-style-changed";

export function normalizeVisualStyle(value) {
  return VISUAL_STYLES.some(style => style.id === value) ? value : "glass";
}

export function getVisualStyle(storage) {
  try {
    return normalizeVisualStyle((storage ?? globalThis.localStorage).getItem(VISUAL_STYLE_KEY));
  } catch {
    return "glass";
  }
}

export function applyVisualStyle(value, root = document.documentElement) {
  root.dataset.style = normalizeVisualStyle(value);
}

export function saveVisualStyle(value, environment = window) {
  const style = normalizeVisualStyle(value);
  applyVisualStyle(style, environment.document.documentElement);
  try { environment.localStorage.setItem(VISUAL_STYLE_KEY, style); } catch {}
  environment.dispatchEvent(new Event(VISUAL_STYLE_EVENT));
}
