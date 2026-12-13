// The root route works on a static GitHub Pages deployment, including on reload.
export function readTopic(search) {
  const query = new URLSearchParams(search);
  const id = query.get("afn");
  const label = query.get("tema")?.trim();
  if (!id || !label || !/^[a-zA-Z0-9_%~.()!*'-]{1,1100}$/.test(id) ||
      label.length > 700 || /[\x00-\x1F]/.test(label)) return null;
  return { id, label };
}
