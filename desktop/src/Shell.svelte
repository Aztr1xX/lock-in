<script lang="ts">
  // The app frame: loads the save, scales the 1280 x 800 design to the window, switches screens,
  // and hosts the Dev button. Screens are built from the approved mockups.
  import { onMount, tick, untrack } from "svelte";
  import { store, DEV_TOOLS, inTauri } from "./game/store.svelte";
  import { updater, startUpdater, announceIfUpdated } from "./lib/updater.svelte";
  import UpdatingCard from "./lib/UpdatingCard.svelte";
  import Nav, { type Tab } from "./ui/Nav.svelte";
  import WindowControls from "./ui/WindowControls.svelte";
  import { windowDrag } from "./ui/drag";
  import { rest, still } from "./ui/still.svelte";
  import { hearMini, miniFace, showMini, tellMini } from "./round/mini.svelte";
  import { hold, tabIn, tabOut, veil } from "./ui/motion";
  import { devBus } from "./ui/devbus.svelte";
  import HomeScreen from "./screens/HomeScreen.svelte";
  import GardenPage from "./garden/GardenPage.svelte";
  import World from "./ui/World.svelte";
  import { lightAt, lightVars } from "./ui/daylight";
  import { stage } from "./ui/stage.svelte";
  import { said, say } from "./ui/say.svelte";
  import { savedZoom, saveZoom, zoomKey } from "./ui/zoom";
  import { dialog } from "./ui/dialog";
  import { licence, mayStart, startLicence } from "./lib/licence.svelte";
  import LicenceCard from "./ui/LicenceCard.svelte";
  import Notices from "./ui/Notices.svelte";
  import HeroPage from "./screens/HeroPage.svelte";
  import MapPage from "./screens/MapPage.svelte";
  import StormPage from "./screens/StormPage.svelte";
  import PlanPage from "./screens/PlanPage.svelte";
  import StatsPage from "./screens/StatsPage.svelte";
  import SettingsPage from "./screens/SettingsPage.svelte";
  import Recovery from "./screens/Recovery.svelte";
  import Leftover from "./round/Leftover.svelte";
  import Onboard from "./screens/Onboard.svelte";
  import Tip, { nectarTip, tipFor } from "./ui/Tip.svelte";
  import RoundScreen from "./round/RoundScreen.svelte";
  import { run, savedCamera, saveCamera } from "./round/run.svelte";
  import AfterRound from "./moments/AfterRound.svelte";
  import { steps, type Moment } from "./moments/moment";
  import { outOfView } from "./lib/alerts";
  import { sampleOutcome } from "./moments/samples";
  import type { RoundOutcome } from "./game/types";
  import { guardSetup, guardState } from "./round/guard";
  import { listCameras, preferred } from "./lib/live";
  import { initPageCamera } from "./lib/pagecam";
  import { invoke } from "@tauri-apps/api/core";

  type Screen = Tab | "lab";
  const NAMES: Record<Screen, string> = { home: "Home", garden: "Garden", hero: "Gardener", map: "Map", stats: "Stats", settings: "Settings", lab: "Camera lab" };
  let screen = $state<Screen>("home");
  // which way a tab change slides: towards the tab's place in the nav
  const ORDER: Screen[] = ["home", "garden", "hero", "map", "stats", "settings"];
  let dir = $state(1);
  let lastIdx = -1;
  $effect.pre(() => { const i = ORDER.indexOf(screen); if (i >= 0 && lastIdx >= 0 && i !== lastIdx) dir = i > lastIdx ? 1 : -1; lastIdx = i; });
  function onStrip(a: string, arg?: string) {
    if (a === "abilities") { go("hero"); heroTab = "abilities"; }
    if (a === "garden") screen = "garden";
    if (a === "equip" && arg) store.choose("equip", { item: arg });
    if (a === "storm" && arg) stormId = arg;
    if (a === "plan") planOpen = true;
  }
  let stormId = $state<string | null>(null);
  let planOpen = $state<boolean | "holidays">(false);
  // the first time you open the app after an exam, Shrubert asks how it went (within a week of it)
  $effect(() => {
    if (!store.loaded || inRound || screen !== "home" || stormId) return;
    const g = store.game;
    const j = g.jars.find((x) => x.passed && x.daysLeft >= -7 && !x.exam.how && !store.data.seen[`after:${x.exam.id}`]);
    if (j) { store.markSeen(`after:${j.exam.id}`); stormId = j.exam.id; }
  });

  // the camera flip lives in the save; the camera reader needs it once the save is loaded
  $effect(() => {
    if (!inTauri || !store.loaded) return;
    const st = store.data.settings;
    invoke("camera_set_flip", { horizontal: st.flipH, vertical: st.flipV }).catch(() => {});
  });

  // Bigger text: tokens.css has the sizes
  $effect(() => { document.documentElement.toggleAttribute("data-big-text", store.data.settings.bigText); });

  // ---------- scaling ----------
  // Every screen is laid out at 800 px tall and at least 1180 px wide, then scaled to the window.
  const H = 800, MINW = 1180;
  let vw = $state(window.innerWidth), vh = $state(window.innerHeight);
  const fit = $derived(Math.min(vh / H, vw / MINW));
  const stageW = $derived(Math.max(MINW, vw / fit));
  const stageH = $derived(Math.max(H, vh / fit));
  // Ctrl and + makes all of it larger than the window, which then scrolls (see ui/zoom)
  let zoom = $state(savedZoom());
  let viewport = $state<HTMLElement>();
  const scale = $derived(fit * zoom);
  async function onZoomKey(e: KeyboardEvent) {
    const to = zoomKey(e, zoom);
    if (to === null || screen === "lab") return;
    e.preventDefault();
    if (to === zoom) return;
    // whatever was in the middle of the window stays there
    const v = viewport, k = to / zoom, x = v ? (v.scrollLeft + vw / 2) * k - vw / 2 : 0, y = v ? (v.scrollTop + vh / 2) * k - vh / 2 : 0;
    zoom = to;
    saveZoom(to);
    say(`Zoom ${Math.round(to * 100)}%`);
    await tick();
    viewport?.scrollTo(x, y);
  }

  // window buttons: always in the Windows app; in a browser only while developing
  const showControls = inTauri || import.meta.env.DEV;
  // the light of the day, shared by the world behind every tab and every panel on it
  const light = $derived(lightAt(store.now, devBus.hour ?? (import.meta.env.DEV ? devHourParam() : undefined)));
  $effect(() => { stage.L = light; stage.w = stageW; stage.h = stageH; });
  function devHourParam() { const v = new URLSearchParams(location.search).get("hour"); return v === null ? undefined : Number(v); }
  // The test tools. Written this way round so a build for sale (see vite.config.ts) leaves their code out
  // completely: npm run check:public makes sure of it.
  const devPanel = __DEV_TOOLS__ ? import("./ui/DevPanel.svelte") : null;
  const cameraLab = () => (__DEV_TOOLS__ ? import("./lab/CameraLab.svelte") : null);
  const labDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

  // ---------- updates (checked in the background, see lib/updater; shown on Home, the tab bar and Settings) ----------
  let announced = false;
  /** Which Settings section opens next ("updates" from Home's version tag and update card). */
  let settingsSection = $state<"focus" | "backup" | "updates" | "about">("focus");
  function openSettings(at: "backup" | "updates" | "about") { go("settings"); settingsSection = at; }
  $effect(() => {
    if (store.loaded && !announced) { announced = true; announceIfUpdated(store.data.profile.onboarded || store.data.rounds.length > 0); }
  });

  onMount(() => still.watch());

  // the small timer on top of other windows, while the app is behind them (it's off until you turn it on)
  const face = $derived(store.data.settings.miniTimer && !still.front ? miniFace(run) : null);
  const faceText = $derived(JSON.stringify(face)); // it's told once a second, not at every tick
  $effect(() => { showMini(face !== null); });
  $effect(() => { const f = JSON.parse(faceText); if (f) void tellMini(f); });
  onMount(() => hearMini(() => { if (face) void tellMini(face); }, () => run.keepGoing()));

  // the trial and the licence: looked at once the save is open, then now and then
  $effect(() => { if (store.loaded) return untrack(startLicence); });

  onMount(() => {
    store.load();
    const onResize = () => { vw = window.innerWidth; vh = window.innerHeight; };
    window.addEventListener("resize", onResize);
    const flush = () => { run.note(); store.flush(); };
    window.addEventListener("beforeunload", flush);
    if (DEV_TOOLS) devBus.openLab = () => (screen = "lab");
    if (DEV_TOOLS) devBus.showMoment = (k: string) => {
      if (inRound) return;
      if (k === "reveal") { devReveal = true; screen = "map"; return; }
      if (k === "arrival") {
        // a real pest: called in, then one Good round so it arrives (a test round, removable)
        if (!store.game.pest) { store.devChoice("devRaider"); store.devRounds([{ grade: "good", minutes: 25 }]); }
        else devAnim = { anim: "arrive", win: null, drop: null };
        screen = "home"; return;
      }
      if (k === "win") {
        for (const r of [...store.data.rounds].reverse()) {
          const o = store.game.outcomes.get(r.id);
          if (o?.win) { devAnim = { anim: "win", win: o.win, drop: o.drop }; screen = "home"; return; }
        }
        return;
      }
      if (k === "storm") {
        // weather the nearest storm with real (test) rounds of its subject, then show it
        const g = store.game, jar = g.jars.find((j) => j.beaten);
        const ex = g.exams[0];
        if (ex) { store.devRounds(Array.from({ length: Math.ceil((ex.exam.goalMin - ex.progress) / 25) }, () => ({ grade: "good" as const, minutes: 25, subject: ex.exam.subject }))); stormId = ex.exam.id; }
        else if (jar) stormId = jar.exam.id;
        return;
      }
      const o = sampleOutcome(k, store.game, store.now); if (o) devOutcome = o;
    };
    if (DEV_TOOLS) devBus.playOutcome = (id: string) => { const o = store.game.outcomes.get(id); if (o && !inRound) devOutcome = o; };
    loadDevices();
    let relist = 0;
    const onDevices = () => loadDevices();
    if (inTauri) {
      initPageCamera();
      // camera names from the web view appear once its permission is in place, a moment after start
      relist = window.setTimeout(loadDevices, 2000);
      navigator.mediaDevices?.addEventListener("devicechange", onDevices);
    }
    const stopUpdater = startUpdater();
    return () => { stopUpdater(); clearTimeout(relist); navigator.mediaDevices?.removeEventListener("devicechange", onDevices); window.removeEventListener("resize", onResize); window.removeEventListener("beforeunload", flush); devBus.openLab = null; devBus.playOutcome = null; devBus.showMoment = null; };
  });

  // the window can be dragged by any empty spot above the first row of panels (96 design px)
  const dragBand = () => 96 * scale;
  // Shrubert's tips: the first time a tab opens, one bubble says what it's for. Only for gardeners who
  // started with them (or asked for them again in Settings), so nobody is told what they know.
  // The one about unspent Nectar is for anyone who has never been in the shop.
  const tip = $derived.by(() => {
    if (!store.loaded || !store.data.profile.onboarded || inRound || screen === "lab" || homeAnim || stormId || planOpen || devOutcome || store.leftover || licence.asking) return null;
    if (screen === "home" && licence.s.state === "ended") return null; // it's about the next round
    const seen = store.data.seen, tour = seen.tips ? tipFor(screen, store.data.rounds.length, store.game.garden.length) : null;
    const t = tour && !seen[tour.key] ? tour : nectarTip(screen, store.game);
    return t && !seen[t.key] ? t : null;
  });
  const closeTip = () => { if (tip) store.markSeen(tip.key); };
  /** A new gardener's first round should grow something you can see, so a daisy goes in straight
   *  away (swap it any time in the Garden). */
  function firstSeed() {
    if (!store.game.growing && store.data.rounds.length === 0) store.choose("grow", { species: "daisy" });
  }
  /** The first run is over: a daisy goes in, the tips start, and either a short round or Home. */
  function settled(tryRound: boolean) {
    store.setProfile({ onboarded: true });
    void loadDevices(); // blocking may have been set up on the way
    firstSeed();
    store.startTips();
    screen = "home";
    if (tryRound) run.tryOne();
  }
  const go = (t: Tab) => { closeTip(); settingsSection = "focus"; if (screen === "home" && t !== "home") clearPending(); if (t === "hero") heroTab = "gear"; devAnim = null; devReveal = false; stormId = null; planOpen = false; screen = t; };
  // ---------- rounds ----------
  const inRound = $derived(run.phase !== "idle");
  /** The round began on Home, with Shrubert standing in the grass: he carries on from there. */
  let fromHome = $state(false);
  function startRound() { if (!mayStart()) return; fromHome = screen === "home" && !tip; closeTip(); clearPending(); run.start(); }

  // a pest that arrived or was beaten in the last rounds plays its moment on Home once
  const pending = $derived.by(() => {
    const g = store.game, seen = store.data.seen;
    for (const r of store.data.rounds.slice(-6).reverse()) {
      const o = g.outcomes.get(r.id);
      if (!o) continue;
      if (o.win) {
        const key = `win:${o.win.boss.started}`;
        if (!seen[key]) return { anim: "win" as const, key, win: o.win, drop: o.drop };
      }
      if (o.arrived && g.pest && g.pest.started === o.arrived.started) {
        const key = `arrive:${o.arrived.started}`;
        if (!seen[key]) return { anim: "arrive" as const, key, win: null, drop: null };
      }
    }
    return null;
  });
  function clearPending() { if (pending) store.markSeen(pending.key); devAnim = null; }
  // Dev: replay a siege moment on Home, or preview a region reveal on the map
  let devAnim = $state<{ anim: "arrive" | "win"; win: any; drop: any } | null>(null);
  let devReveal = $state(false);
  const homeAnim = $derived(devAnim ?? pending);

  // cameras and the Guard, for the pills on Home
  let cameras = $state<{ id: string; name: string }[]>([]);
  let camId = $state(savedCamera());
  let guard = $state<"ok" | "missing" | "outdated" | "unknown">(inTauri ? "unknown" : "missing");
  async function loadDevices() {
    if (!inTauri) return;
    try {
      const list = await listCameras();
      cameras = list.map((c) => ({ id: c.id, name: c.name }));
      const p = preferred(list, savedCamera());
      camId = p?.id ?? "";
      if (p?.broadcast && p.id !== savedCamera()) saveCamera(p.id);
    } catch { cameras = []; }
    guard = await guardState();
  }
  function pickCamera(id: string) { camId = id; saveCamera(id); }
  async function setupGuard() {
    await guardSetup("install"); // if Windows said no, the pill keeps offering
    setTimeout(loadDevices, 1500);
  }
  // after the round: the strike and at most one full screen, then the break. Its cards can open Hero or
  // one of the round's own screens over it, while it keeps running underneath
  let breakHero = $state(false);
  let breakMoment = $state<Moment | null>(null); // a break card's own screen
  const breakClock = $derived(`${Math.floor(Math.ceil(run.breakLeft) / 60)}:${String(Math.ceil(run.breakLeft) % 60).padStart(2, "0")}`);
  $effect(() => { if (run.phase !== "break" && run.phase !== "after") { breakHero = false; breakMoment = null; } });
  let heroTab = $state<"gear" | "abilities">("gear");
  /** Where you are, for a screen reader. */
  const place = $derived(!store.data.profile.onboarded ? "Welcome" : run.phase === "break" ? "Break" : inRound ? "Round" : NAMES[screen]);
  function leaveRound() { screen = "home"; fromHome = false; }
  // a round kept after a crash, and Dev's "+ Clean round" and friends, play the moments over Home
  let devOutcome = $state<RoundOutcome | null>(null);
  // a round that ended while the window was put away went straight into its break. Its big moment, if it
  // had one, plays once you're back to see it
  $effect(() => {
    if (run.phase !== "break" || !run.waiting) return;
    const look = () => outOfView().then((unseen) => {
      if (unseen || run.phase !== "break" || !run.waiting || breakMoment || breakHero) return;
      breakMoment = run.waiting;
      run.waiting = null;
    });
    window.addEventListener("focus", look);
    document.addEventListener("visibilitychange", look);
    return () => { window.removeEventListener("focus", look); document.removeEventListener("visibilitychange", look); };
  });
</script>

<svelte:head><title>{place} - Study Shrub</title></svelte:head>
<svelte:window onkeydown={onZoomKey} />
{#if screen === "lab"}
  <div class="lab-scroll" use:windowDrag={() => 72}>{#await cameraLab() then m}{#if m}<m.default onback={() => (screen = "home")} />{/if}{/await}</div>
  <div class="lab-wc"><WindowControls light={!labDark} /></div>
{:else}
  <div class="viewport" class:zoomed={zoom > 1} bind:this={viewport} use:windowDrag={dragBand} style={lightVars(light)}>
    <div class="stage" use:rest={still.on} style="width: {stageW}px; height: {stageH}px; transform: scale({scale})">
      {#if store.broken}
        <World L={light} width={stageW} height={stageH} />
        <Recovery />
      {:else if !store.loaded}
        <div class="loading" aria-busy="true"></div>
        {#if store.updating}
          <World L={light} width={stageW} height={stageH} plants="none" calm />
          <p class="updating board" role="status"><b>Updating your garden</b><span>This happens once and takes a few seconds.</span></p>
        {/if}
      {:else if !store.data.profile.onboarded}
        <World L={light} width={stageW} height={stageH} place="moment" />
        <div class="screen" role="main"><Onboard ontry={() => settled(true)} onskip={() => settled(false)} /></div>
      {:else}
        {#if inRound}
          <div class="screen round" in:veil out:veil><RoundScreen {fromHome} L={light} {stageW} {stageH} onleave={leaveRound} onnews={(to) => { if (to === "abilities") breakHero = true; else breakMoment = to; }} />
            {#if run.phase === "after" && run.outcome && steps(run.outcome)[0] !== "ending"}<AfterRound outcome={run.outcome} title={`Round ${store.game.days.get(store.game.today)?.rounds ?? 1} done`} ondone={() => run.startBreak()} />{/if}
            {#if run.phase === "break" && breakMoment && run.outcome}<AfterRound outcome={run.outcome} only={breakMoment} ondone={() => (breakMoment = null)} />{/if}
            {#if run.phase === "break" && breakHero}
              <div class="screen break-hero" role="dialog" aria-modal="true" aria-label="Your gardener" use:dialog={{ onescape: () => (breakHero = false) }}><World L={light} width={stageW} height={stageH} /><HeroPage tab="abilities" />
                <button type="button" class="back" onclick={() => (breakHero = false)}>{run.breakLeft > 0 ? `Back to your break · ${breakClock}` : "Break's over. Back to your round"}</button></div>
            {/if}
          </div>
        {/if}
        {#if !inRound}
          <div class="screen" out:hold>
          <!-- the Garden tab shows the plants themselves, so the world behind it leaves them out -->
          <World L={light} width={stageW} height={stageH} plants={screen === "garden" ? "none" : "home"} />
          {#key screen}
          <main class="screen tab" aria-label={NAMES[screen]} class:under={!!planOpen} in:tabIn={{ dir }} out:tabOut={{ dir }}>
          {#if screen === "home"}<HomeScreen L={light} tipped={tip !== null} {stageW} {stageH} siegeAnim={homeAnim?.anim ?? null} lastWin={homeAnim?.win ?? null} lastDrop={homeAnim?.drop ?? null} {cameras} {camId} {guard} onpickcam={pickCamera} onsetupguard={setupGuard} onstart={startRound} onplot={() => (screen = "garden")} onstrip={onStrip} onupdates={() => openSettings("updates")} onbackup={() => openSettings("backup")} onabout={() => openSettings("about")} />
          {:else if screen === "garden"}<GardenPage L={light} {stageW} {stageH} />
          {:else if screen === "hero"}<HeroPage tab={heroTab} />
          {:else if screen === "map"}<MapPage L={light} preview={devReveal} onpreviewdone={() => (devReveal = false)} />
          {:else if screen === "settings"}<SettingsPage L={light} {cameras} {camId} {guard} section={settingsSection} onpickcam={pickCamera} onguardchanged={loadDevices} ontips={() => { store.startTips(); go("home"); }} />
          {:else if screen === "stats"}<StatsPage onstorm={(id: string) => (stormId = id)} onaway={() => (planOpen = "holidays")} />
          {/if}
          </main>
          {/key}
          </div>
        {/if}
        {#if devOutcome && !inRound}<div class="screen"><AfterRound outcome={devOutcome} title="Round done" ondone={() => (devOutcome = null)} /></div>{/if}
        {#if store.leftover && !inRound}<Leftover round={store.leftover} onkept={(o) => { if (o?.counted) devOutcome = o; }} ondropped={() => {}} />{/if}
        {#if planOpen && !inRound && !stormId}<div class="screen" style="z-index: 24; pointer-events: none"><PlanPage back={screen === "stats" ? "Stats" : "Home"} holidays={planOpen === "holidays"} onclose={() => (planOpen = false)} onstorm={(id: string) => (stormId = id)} /></div>{/if}
        {#if stormId && !inRound}<div class="screen" style="z-index: 25"><StormPage examId={stormId} onclose={() => (stormId = null)} /></div>{/if}
        {#if !inRound}<div class="nav-slot" out:hold><Nav current={screen as Tab} onnav={go} /></div>{/if}
        {#if licence.asking}<LicenceCard onclose={() => (licence.asking = false)} />{/if}
        {#if licence.notices}<Notices onclose={() => (licence.notices = false)} />{/if}
        {#if tip}{#key tip.key}<Tip {tip} {scale} {stageW} {stageH} onclose={closeTip} />{/key}{/if}
      {/if}
      {#if showControls}<div class="wc-slot" class:indoors={inRound && store.data.settings.scene === "nook"} class:framed={inRound && store.data.settings.scene === "greenhouse"}><WindowControls /></div>{/if}
    </div>
  </div>
{/if}

{#if store.saveError}<div class="unsaved" role="alert"><span><b>Your garden isn't saving.</b> {store.saveError} Leave the app open while you fix it.</span><button type="button" onclick={() => store.flush()}>Try again</button></div>{/if}
{#if updater.installing}<UpdatingCard version={updater.installing.version} error={updater.installing.error} onclose={() => (updater.installing = null)} />{/if}
{#if DEV_TOOLS && store.loaded}{#await devPanel then m}{#if m}<m.default />{/if}{/await}{/if}
<p class="aloud" aria-live="polite">{said.text}</p>

<style>
  /* the exam plan stands on the garden itself, so Home steps back while it is open */
  .tab { transition: opacity 180ms; }
  .tab.under { opacity: 0; }
  .viewport { position: fixed; inset: 0; overflow: hidden; background: #1e1a14; }
  .zoomed { overflow: auto; }
  .aloud { position: fixed; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }
  .stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
  .screen { position: absolute; inset: 0; overflow: hidden; }
  .wc-slot, .nav-slot { --sky-ink: var(--sky-ink-top); --halo: var(--halo-top); --halo-k: var(--halo-k-top); }
  /* window buttons sit top-right on every screen; the nav sits just left of them */
  .wc-slot { position: absolute; top: 16px; right: 20px; z-index: 40; }
  .wc-slot.framed { border-radius: var(--r-pill); background: var(--paper-panel); } /* the greenhouse's beams cross behind them */
  .wc-slot:is(.indoors, .framed), .stage:has(:global(.shed)) :is(.wc-slot, .nav-slot), .stage:has(:global(:is(.loot, .choice, .bloom, .strike))) .wc-slot { --sky-ink: #fbf4e4; --halo: 24 18 12; --halo-k: 0; } /* walls and the dimmed moments are dark up there, whatever the hour */
  .nav-slot { position: absolute; top: 18px; left: 50%; transform: translateX(-50%); z-index: 20; }
  .lab-scroll { position: fixed; inset: 0; overflow-y: auto; overflow-x: hidden; }
  .lab-wc { position: fixed; top: 12px; right: 16px; z-index: 40; }
  .unsaved { position: fixed; left: 50%; bottom: 20px; translate: -50% 0; z-index: 90; display: flex; align-items: center; gap: 14px; max-width: min(640px, calc(100vw - 40px)); box-sizing: border-box; padding: 12px 14px 12px 18px; border-radius: 16px; background: #5a2c1e; color: #f8ead2; box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.6); font: var(--fs-body)/1.4 var(--font-body); }
  .unsaved button { flex: none; height: 34px; padding: 0 14px; border: 0; border-radius: var(--r-pill); background: #f1e7d2; color: #3a1e14; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .unsaved button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .round { z-index: 22; }
  .break-hero { z-index: 28; }
  .back { position: absolute; top: 24px; left: 50%; transform: translateX(-50%); z-index: 2; height: 46px; padding: 0 22px; border: 0; border-radius: var(--r-pill); background: var(--cta); color: #fbf4e4; font: 600 var(--fs-body) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; }
  .back:hover { background: var(--cta-hi); }
  .back:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
  .loading { position: absolute; inset: 0; background: #1e1a14; }
  .updating { position: absolute; left: 50%; top: 170px; translate: -50% 0; display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 18px 26px; border-radius: var(--r-panel); color: var(--cream); font-family: var(--font-body); font-size: var(--fs-body); text-align: center; }
  .updating b { font: 600 var(--fs-title) var(--font-display); }
</style>
