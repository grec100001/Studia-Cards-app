import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { applyTheme, getTheme } from "./utils/theme";
import { applyVisualStyle, getVisualStyle } from "./utils/visualStyle";

applyTheme(getTheme());
applyVisualStyle(getVisualStyle());

try {
  localStorage.removeItem("studia-cards-gemini-key");
} catch {
  // O app também pode abrir em um navegador com o armazenamento bloqueado.
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// First visit must be online to install the public app shell.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js").catch(() => {
      // Storage/installation can be blocked by browser settings.
    });
  });
}
