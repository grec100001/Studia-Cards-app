import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { applyTheme, getTheme } from "./utils/theme";

applyTheme(getTheme());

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
