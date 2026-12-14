import { mount } from "svelte";
import "./assets/fonts/fonts.css";
import "./app.css";
import "./ui/tokens.css";

const target = document.getElementById("app")!;
const q = new URLSearchParams(location.search);
const mock = import.meta.env.DEV ? q.get("mock") : null;

if (import.meta.env.DEV && q.has("world")) {
  import("./WorldPreview.svelte").then((m) => mount(m.default, { target }));
} else if (import.meta.env.DEV && q.has("terr")) {
  import("./lab/TerrLab.svelte").then((m) => mount(m.default, { target }));
} else if (import.meta.env.DEV && q.has("bloom")) {
  import("./lab/BloomLab.svelte").then((m) => mount(m.default, { target }));
} else if (import.meta.env.DEV && q.has("book")) {
  import("./lab/BookLab.svelte").then((m) => mount(m.default, { target }));
} else if (import.meta.env.DEV && q.has("flora")) {
  import("./lab/FloraLab.svelte").then((m) => mount(m.default, { target }));
} else if (import.meta.env.DEV && q.has("art")) {
  import("./ArtPreview.svelte").then((m) => mount(m.default, { target }));
} else if (mock) {
  const props: Record<string, unknown> = {};
  q.forEach((v, k) => {
    if (k !== "mock") props[k] = v === "true" ? true : v === "false" ? false : v;
  });
  import("./MockPreview.svelte").then((m) => mount(m.default, { target, props: { name: mock, props } }));
} else {
  import("./Root.svelte").then((m) => mount(m.default, { target }));
}

// The Vite dev server only (never in a built app): lets test scripts reach the store.
if (import.meta.env.DEV) {
  import("./game/store.svelte").then((m) => ((window as any).__store = m.store));
  import("./round/run.svelte").then((m) => ((window as any).__run = m.run));
  import("./ui/devbus.svelte").then((m) => ((window as any).__dev = m.devBus));
}
