import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The game host runs in a module worker (ADR-098 §3). The two headers make the page cross-origin
// isolated, which the play-call wait (ADR-098 §6.2, step S4) needs; set now so S4 changes nothing here.
const isolated = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  server: { headers: isolated },
  preview: { headers: isolated },
});
