// The page of the small timer that stays on top (src/round/mini.svelte.ts opens it and tells it what to show).
// Drag it anywhere. Its button goes back to the app, and when the bell rings it can say "Keep going" for you.
import "./assets/fonts/fonts.css";
import "./ui/tokens.css";
import "./ui/contrast.css";
import "./mini.css";
import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { MiniFace } from "./round/mini.svelte";

const el = (id: string) => document.getElementById(id)!;
const main = document.querySelector("main")!, keep = el("keep") as HTMLButtonElement;

void listen<MiniFace>("mini-face", ({ payload: f }) => {
  main.dataset.tone = f.tone;
  el("time").textContent = f.time;
  el("line").textContent = f.line;
  // only a round's bell can be answered; a break that's over waits in the app
  keep.hidden = f.line !== "Time's up";
}).then(() => emitTo("main", "mini-hello"));

keep.addEventListener("click", () => void emitTo("main", "mini-keep"));
el("open").addEventListener("click", () => void invoke("mini_open"));
main.addEventListener("mousedown", (e) => {
  if (e.button === 0 && !(e.target as Element).closest("button")) void getCurrentWindow().startDragging();
});
