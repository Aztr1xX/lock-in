import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { rmSync } from "node:fs";
import { join } from "node:path";

// Tauri serves the built files itself, so the dev server only needs a fixed port.
// The password and the Dev panel (test shortcuts, Camera lab) are in every build until LOCKIN_PUBLIC=1 is set for a
// public release; then they are left out of the bundle completely, not just hidden
// (scripts/check-public.mjs builds that version and looks).
const SOLD = process.env.LOCKIN_PUBLIC === "1";

/** The old camera test's models (26 MB) are only for the Camera lab, so the version for sale goes without. */
const withoutLabFiles: Plugin = {
  name: "without-lab-files", apply: "build",
  writeBundle: (o) => { if (SOLD && o.dir) rmSync(join(o.dir, "mediapipe"), { recursive: true, force: true }); },
};

export default defineConfig({
  plugins: [svelte(), withoutLabFiles],
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  // two pages: the app, and the small timer that stays on top (src/mini.ts)
  build: { target: "chrome120", outDir: "dist", rolldownOptions: { input: { main: "index.html", mini: "mini.html" } } },
  define: { __DEV_TOOLS__: JSON.stringify(!SOLD) },
});
