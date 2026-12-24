import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Tauri serves the built files itself, so the dev server only needs a fixed port.
// The Dev panel (test shortcuts, Camera lab) is in every build until LOCKIN_PUBLIC=1 is set for a
// public release; then it is left out of the bundle completely, not just hidden
// (scripts/check-public.mjs builds that version and looks).
export default defineConfig({
  plugins: [svelte()],
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  build: { target: "chrome120", outDir: "dist" },
  define: { __DEV_TOOLS__: JSON.stringify(process.env.LOCKIN_PUBLIC !== "1") },
});
