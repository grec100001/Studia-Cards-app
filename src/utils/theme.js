const THEME_STORAGE_KEY = "studia-cards-theme";

export const THEMES = [
  { id: "claro", label: "Claro" },
  { id: "escuro", label: "Escuro" },
  { id: "matrix", label: "Matrix" },
  { id: "dark", label: "Dark" },
];

export function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (THEMES.some(({ id }) => id === saved)) return saved;
  } catch {
    // Use the default theme if browser storage is unavailable.
  }
  return "escuro";
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The theme remains active for the current page.
  }
}
