// Runs on YouTube. Outside a round it does nothing. During one it hides the feed, Shorts and
// suggestions (youtube.css), holds back searches that are for fun, and checks each video before it
// plays: one that doesn't teach something stays paused behind a "This video can wait" card.
(() => {
  const inFrame = window.top !== window;
  if (inFrame && !location.pathname.startsWith("/embed/")) return;

  let state = { on: false, until: 0 };
  let port = null;
  let asks = 0;
  const waiting = new Map(); // question number -> resolve
  const videos = new Map(); // video id -> { ok, title } once judged, or null while checking
  const searches = new Map(); // search -> ok, or null while checking
  let mayPlay = false; // the video in the player has been checked and is fine
  let stopped = false; // we paused it, so we start it again when it turns out fine

  const active = () => state.on && Date.now() < state.until;

  function connect() {
    try { port = chrome.runtime.connect({ name: "page" }); } catch { port = null; return; } // the add-on was removed or updated
    port.onMessage.addListener((m) => {
      if (m.state) { state = m.state; look(); }
      else if (waiting.has(m.ask)) { waiting.get(m.ask)(m.ok === true); waiting.delete(m.ask); }
    });
    port.onDisconnect.addListener(() => {
      port = null;
      waiting.forEach((done) => done(null));
      waiting.clear();
      setTimeout(connect, 1000);
    });
  }
  /** true, false, or null if there was nobody to ask. */
  const ask = (question) => new Promise((done) => {
    if (!port) return done(null);
    waiting.set(++asks, done);
    port.postMessage({ ask: asks, ...question });
  });

  // ---------- what's on this page ----------
  const ID = /^[\w-]{11}$/;
  function videoHere() {
    const p = location.pathname, id = p === "/watch" ? new URLSearchParams(location.search).get("v") : /^\/(?:embed|live)\/([^/]+)/.exec(p)?.[1];
    return id && ID.test(id) ? id : null;
  }

  /** What a watch page says about its video. An empty title means it says nothing. */
  function read(doc, html) {
    const meta = (n) => doc.querySelector(`meta[name="${n}"], meta[itemprop="${n}"]`)?.getAttribute("content") ?? "";
    const text = (key) => {
      const m = new RegExp(`"${key}":("(?:[^"\\\\]|\\\\.)*")`).exec(html);
      try { return m ? JSON.parse(m[1]) : ""; } catch { return ""; }
    };
    return {
      title: meta("title"),
      description: `${meta("description")} ${text("shortDescription").slice(0, 5000)}`,
      keywords: meta("keywords"),
      category: meta("genre") || text("category"),
    };
  }

  // the page as it was loaded describes the first video; later ones are swapped in without a reload
  const first = videoHere();
  /** What YouTube says about a video: from this page, or from the video's own page. */
  async function facts(id) {
    if (id === first && !inFrame) {
      if (document.readyState === "loading") await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
      const here = read(document, [...document.scripts].map((s) => s.textContent).find((t) => t.includes('"shortDescription"')) ?? "");
      if (here.title) return here;
    }
    const html = await fetch(`https://www.youtube.com/watch?v=${id}`, { credentials: "same-origin" }).then((r) => (r.ok ? r.text() : ""));
    return read(new DOMParser().parseFromString(html, "text/html"), html);
  }

  async function check(id) {
    videos.set(id, null);
    let video = null;
    for (let i = 0; i < 3 && !video?.title; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500));
      video = await facts(id).catch(() => null);
    }
    // YouTube sometimes leaves the details out; by now the tab's own title names the video
    if (!video?.title && videoHere() === id && !inFrame) {
      const title = document.title.replace(/^\(\d+\) /, "").replace(/ - YouTube$/, "");
      if (title && title !== "YouTube") video = { title };
    }
    // no answer isn't a yes: it says so, and tries again on the next visit
    const ok = video?.title ? await ask({ video }) : null;
    videos.set(id, { ok: ok === true, unsure: ok === null, title: video?.title ?? "" });
    look();
  }
  async function checkSearch(q) {
    searches.set(q, null);
    searches.set(q, (await ask({ search: q })) !== false);
    look();
  }

  // ---------- the card ----------
  let host = null, shown = "";
  function card(heading, lines, link) {
    const key = JSON.stringify([heading, lines, link]);
    if (host?.isConnected && shown === key) return;
    clear();
    shown = key;
    host = document.createElement("div");
    host.id = "study-shrub";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    const root = host.attachShadow({ mode: "closed" });
    const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
    const style = el("style", `
      :host { color-scheme: light dark; }
      .page { --paper:#f3ead8; --ink:#2c3a2a; --muted:#5f6454; --moss:#4f6b3a; --line:#ddd2bb;
        position:absolute; inset:0; display:grid; place-items:center; padding:24px; box-sizing:border-box; overflow:auto;
        background:var(--paper); color:var(--ink); font:17px/1.55 "Segoe UI",system-ui,sans-serif; text-align:center; }
      @media (prefers-color-scheme: dark) { .page { --paper:#1b211a; --ink:#ece4d2; --muted:#b3b09d; --moss:#9cbb7a; --line:#36402f; } }
      .card { width:min(480px,100%); }
      .mark { font-size:13px; font-weight:600; color:var(--moss); }
      h1 { margin:16px 0; font:600 clamp(26px,7vw,52px)/1.08 Georgia,"Times New Roman",serif; }
      p { margin:0 0 8px; color:var(--muted); overflow-wrap:anywhere; }
      a { color:var(--moss); font-weight:600; }
      a:focus-visible { outline:2px solid var(--moss); outline-offset:3px; border-radius:2px; }
      .when { margin-top:24px; padding-top:16px; border-top:1px solid var(--line); color:var(--ink); }`);
    const page = el("div", "", "page"), box = el("div", "", "card");
    page.setAttribute("role", "dialog");
    page.setAttribute("aria-label", heading);
    box.append(el("div", "Study Shrub", "mark"), el("h1", heading), ...lines.map((l) => el("p", l)));
    if (link && !inFrame) { const p = el("p"), a = el("a", link); a.href = "https://www.youtube.com/"; p.append(a); box.append(p); }
    const mins = Math.ceil((state.until - Date.now()) / 60000);
    box.append(el("p", `Your round ends at ${new Date(state.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${mins > 1 ? `, in ${mins} minutes` : ""}.`, "when"));
    page.append(box);
    root.append(style, page);
    document.documentElement.append(host);
  }
  function clear() { host?.remove(); host = null; shown = ""; }

  // ---------- playing ----------
  /** Only a checked video in YouTube's main player may play; hover previews and trailers may not. */
  const fine = (v) => mayPlay && (inFrame || !!v.closest("#movie_player"));
  function hold() {
    for (const v of document.querySelectorAll("video")) {
      if (v.paused || fine(v)) continue;
      v.pause();
      if (inFrame || v.closest("#movie_player")) stopped = true;
    }
  }
  function letPlay() {
    if (mayPlay) return;
    mayPlay = true;
    if (stopped) document.querySelector(inFrame ? "video" : "#movie_player video")?.play().catch(() => {});
    stopped = false;
  }
  for (const e of ["play", "playing", "timeupdate"]) document.addEventListener(e, () => { if (active()) { look(); hold(); } }, true);

  // ---------- the look at the page, on every change and twice a second ----------
  function look() {
    const root = document.documentElement;
    if (!root) return;
    if (!active()) {
      if (root.hasAttribute("data-study-shrub")) {
        root.removeAttribute("data-study-shrub");
        clear();
        mayPlay = stopped = false;
      }
      return;
    }
    root.setAttribute("data-study-shrub", "");
    if (location.hostname === "m.youtube.com") return void location.replace(`https://www.youtube.com${location.pathname}${location.search}`);
    const path = location.pathname, short = /^\/shorts\/([\w-]{11})/.exec(path)?.[1];
    if (short) return void location.replace(`/watch?v=${short}`);

    const id = videoHere();
    if (id) {
      const v = videos.get(id);
      if (v === undefined) check(id);
      if (v?.ok) { clear(); letPlay(); return; }
      mayPlay = false;
      hold();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (!v) card("Checking this video.", ["It plays in a moment if it teaches something."]);
      else if (v.unsure) card("This video couldn't be checked.", ["Refresh the page to try again."], "Back to search");
      else card("This video can wait.", [`${v.title} doesn't look like it teaches something.`, "Lessons, lectures and explainers play as normal."], "Back to search");
      return;
    }
    hold();
    if (/^\/(feed\/(trending|explore|shorts)|gaming|shorts)\/?$/.test(path)) {
      card("This can wait.", ["Feeds are off until your round ends. Search still works."], "Search for what you're studying");
      return;
    }
    if (path === "/results") {
      const q = new URLSearchParams(location.search).get("search_query") ?? "";
      const ok = searches.get(q);
      if (ok === undefined) checkSearch(q);
      if (ok === false) { card("That search can wait.", ["It looks like it's for fun, not for studying."], "Search for what you're working on"); return; }
    }
    clear();
  }
  for (const e of ["yt-navigate-start", "yt-navigate-finish", "popstate"]) window.addEventListener(e, () => look(), true);
  setInterval(look, 500);
  connect();
})();
