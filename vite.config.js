import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages precisa de um HTML próprio para abrir ou recarregar esta rota.
const statisticsEntry = {
  name: "statistics-entry",
  apply: "build",
  generateBundle: {
    order: "post",
    handler(_, bundle) {
      this.emitFile({
        type: "asset",
        fileName: "stats/index.html",
        source: bundle["index.html"].source,
      });
    },
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), statisticsEntry],
  base: "/Studia-Cards-app/", // nome do seu repositório no GitHub
});
