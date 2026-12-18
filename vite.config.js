import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages precisa de um HTML próprio para abrir ou recarregar cada rota.
const routeEntries = {
  name: "route-entries",
  apply: "build",
  generateBundle: {
    order: "post",
    handler(_, bundle) {
      for (const route of ["stats", "create", "decks", "study", "review"]) {
        this.emitFile({
          type: "asset",
          fileName: route + "/index.html",
          source: bundle["index.html"].source,
        });
      }
    },
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), routeEntries],
  base: "/Studia-Cards-app/", // nome do seu repositório no GitHub
});

