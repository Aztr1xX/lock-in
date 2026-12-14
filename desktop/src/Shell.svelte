<script lang="ts">
  // The app frame: loads the save, scales the 1280 x 800 design to the window, switches screens,
  // and hosts the Dev button. Screens are built from the approved mockups.
  import { onMount } from "svelte";
  import { store, DEV_TOOLS, inTauri } from "./game/store.svelte";
  import { CHECK_EVERY_MS, RECHECK_ON_SHOW_MS, RETRY_AFTER_ERROR_MS, checkAndDownload, installNow, lastCheck, type UpdateState } from "./lib/updates";
  import UpdatingCard from "./lib/UpdatingCard.svelte";
  import Nav, { type Tab } from "./ui/Nav.svelte";
  import DevPanel from "./ui/DevPanel.svelte";
  import WindowControls from "./ui/WindowControls.svelte";
  import { windowDrag } from "./ui/drag";
  import { tabIn, tabOut } from "./ui/motion";
  import { devBus } from "./ui/devbus.svelte";
  import CameraLab from "./lab/CameraLab.svelte";
  import HomeScreen from "./screens/HomeScreen.svelte";
  import GardenPage from "./garden/GardenPage.svelte";
  import World from "./ui/World.svelte";
  import { lightAt, lightVars } from "./ui/daylight";
  import { stage } from "./ui/stage.svelte";
  import HeroPage from "./screens/HeroPage.svelte";
  import MapPage from "./screens/MapPage.svelte";
  import StormPage from "./screens/StormPage.svelte";
  import PlanPage from "./screens/PlanPage.svelte";
  import StatsPage from "./screens/StatsPage.svelte";
  import SettingsPage from "./screens/SettingsPage.svelte";
  import OnboardHero from "./screens/Onboard.svelte";
  import Tour, { STEPS } from "./ui/Tour.svelte";
  import RoundScreen from "./round/RoundScreen.svelte";
  import { run, savedCamera, saveCamera } from "./round/run.svelte";
  import AfterRound from "./moments/AfterRound.svelte";
  import { sampleOutcome } from "./moments/samples";
  import type { RoundOutcome } from "./game/types";
  import { guardStatus } from "./round/guard";
  import { listCameras, preferred } from "./lib/live";
  import { initPageCamera } from "./lib/pagecam";
  import { invoke } from "@tauri-apps/api/core";

  type Screen = Tab | "lab";
  let screen = $state<Screen>("home");
  // which way a tab change slides: towards the tab's place in the nav
  const ORDER: Screen[] = ["home", "garden", "hero", "map", "stats", "settings"];
  let dir = $state(1);
  let lastIdx = -1;
  $effect.pre(() => { const i = ORDER.indexOf(screen); if (i >= 0 && lastIdx >= 0 && i !== lastIdx) dir = i > lastIdx ? 1 : -1; lastIdx = i; });
  function onStrip(a: string, arg?: string) {
    if (a === "map") screen = "map";
    if (a === "garden") screen = "garden";
    if (a === "equip" && arg) store.choose("equip", { item: arg });
    if (a === "storm" && arg) stormId = arg;
    if (a === "plan") planOpen = true;
  }
  let stormId = $state<string | null>(null);
  let planOpen = $state(false);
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

  // ---------- scaling ----------
  // Every screen is laid out at 800 px tall and at least 1180 px wide, then scaled to the window.
  const H = 800, MINW = 1180;
  let vw = $state(window.innerWidth), vh = $state(window.innerHeight);
  const scale = $derived(Math.min(vh / H, vw / MINW));
  const stageW = $derived(Math.max(MINW, vw / scale));
  const stageH = $derived(Math.max(H, vh / scale));

  // window buttons: always in the Windows app; in a browser only while developing
  const showControls = inTauri || import.meta.env.DEV;
  // the light of the day, shared by the world behind every tab and every panel on it
  const light = $derived(lightAt(store.now, devBus.hour ?? (import.meta.env.DEV ? devHourParam() : undefined)));
  $effect(() => { stage.L = light; stage.w = stageW; stage.h = stageH; });
  function devHourParam() { const v = new URLSearchParams(location.search).get("hour"); return v === null ? undefined : Number(v); }
  const labDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

  // ---------- updates (checked in the background, offered on Home) ----------
  let upd = $state<UpdateState>({ kind: "idle" });
  let checkUpdatesNow = $state<() => void>(() => {});
  let updating = $state<{ version: string; error?: string } | null>(null);
  async function installUpdate() {
    if (upd.kind !== "ready") return;
    updating = { version: upd.version };
    try { await installNow(); } catch (e) { updating = { version: upd.kind === "ready" ? upd.version : "", error: String(e) }; }
  }

  onMount(() => {
    store.load();
    const onResize = () => { vw = window.innerWidth; vh = window.innerHeight; };
    window.addEventListener("resize", onResize);
    const flush = () => store.flush();
    window.addEventListener("beforeunload", flush);
    devBus.openLab = () => (screen = "lab");
    devBus.showMoment = (k: string) => {
      if (inRound) return;
      if (k === "reveal") { devReveal = true; screen = "map"; return; }
      if (k === "arrival") {
        // a real raider: called in, then one Good round so it arrives (a test round, removable)
        if (!store.game.siege) { store.devChoice("devRaider"); store.devRounds([{ grade: "good", minutes: 25 }]); }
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
    devBus.playOutcome = (id: string) => { const o = store.game.outcomes.get(id); if (o && !inRound) devOutcome = o; };
    loadDevices();
    let u = 0;
    let relist = 0;
    const onDevices = () => loadDevices();
    if (inTauri) {
      initPageCamera();
      // camera names from the web view appear once its permission is in place, a moment after start
      relist = window.setTimeout(loadDevices, 2000);
      navigator.mediaDevices?.addEventListener("devicechange", onDevices);
    }
    let retry = 0, offShown: (() => void) | null = null;
    const onShow = () => { if (document.visibilityState === "visible" && (upd.kind === "error" || Date.now() - lastCheck > RECHECK_ON_SHOW_MS)) check(); };
    function check() {
      clearTimeout(retry);
      checkAndDownload((s) => {
        upd = s;
        if (s.kind === "error") retry = window.setTimeout(check, RETRY_AFTER_ERROR_MS);
      });
    }
    if (inTauri) {
      check();
      u = window.setInterval(check, CHECK_EVERY_MS);
      // the window coming back from the tray (Rust tells us), or just becoming visible again
      document.addEventListener("visibilitychange", onShow);
      import("@tauri-apps/api/event").then(({ listen }) => listen("lockin://shown", onShow)).then((off) => (offShown = off)).catch(() => {});
    }
    checkUpdatesNow = () => { clearTimeout(retry); if (upd.kind !== "ready") check(); };
    return () => { clearTimeout(retry); offShown?.(); document.removeEventListener("visibilitychange", onShow); clearTimeout(relist); navigator.mediaDevices?.removeEventListener("devicechange", onDevices); window.removeEventListener("resize", onResize); window.removeEventListener("beforeunload", flush); clearInterval(u); devBus.openLab = null; devBus.playOutcome = null; devBus.showMoment = null; };
  });

  // the window can be dragged by any empty spot above the first row of panels (96 design px)
  const dragBand = () => 96 * scale;
  // Shrubert's tour: after first launch, and again from Settings. Each step opens its screen.
  let tourAt = $state<number | null>(null);
  /** A new gardener's first round should grow something you can see, so a daisy goes in straight
   *  away (swap it any time in the Garden). */
  function firstSeed() {
    if (!store.game.growing && store.data.rounds.length === 0 && !store.data.choices.some((c) => c.kind === "grow")) store.choose("grow", { species: "daisy" });
  }
  function tourTo(i: number) { tourAt = i; go(STEPS[i].screen); }
  function endTour() { tourAt = null; go("home"); }
  devBus.startTour = () => tourTo(0);
  const go = (t: Tab) => { if (screen === "home" && t !== "home") clearPending(); if (t === "hero") heroTab = "gear"; devAnim = null; devReveal = false; stormId = null; planOpen = false; screen = t; };
  // ---------- rounds ----------
  const inRound = $derived(run.phase !== "idle");
  function startRound() { clearPending(); run.start(); }

  // a raider that arrived or was beaten in the last rounds plays its moment on Home once
  const pending = $derived.by(() => {
    const g = store.game, seen = store.data.seen;
    for (const r of store.data.rounds.slice(-6).reverse()) {
      const o = g.outcomes.get(r.id);
      if (!o) continue;
      if (o.win) {
        const key = `win:${o.win.boss.started}`;
        if (!seen[key]) return { anim: "win" as const, key, win: o.win, drop: o.drop };
      }
      if (o.arrived && g.siege && g.siege.started === o.arrived.started) {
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
  let guard = $state<"ok" | "missing" | "unknown">(inTauri ? "unknown" : "missing");
  async function loadDevices() {
    if (!inTauri) return;
    try {
      const list = await listCameras();
      cameras = list.map((c) => ({ id: c.id, name: c.name }));
      const p = preferred(list, savedCamera());
      camId = p?.id ?? "";
      if (p?.broadcast && p.id !== savedCamera()) saveCamera(p.id);
    } catch { cameras = []; }
    guard = (await guardStatus()) ? "ok" : "missing";
  }
  function pickCamera(id: string) { camId = id; saveCamera(id); }
  async function setupGuard() {
    try { await invoke("guard_setup", { action: "install" }); } catch { /* Windows said no; the pill keeps offering */ }
    setTimeout(loadDevices, 1500);
  }
  // after the round: the strike, level up and loot moments, then the break
  let heroNext = false; // "Spend your buds": open Hero once the round flow is over
  let heroTab = $state<"gear" | "abilities">("gear");
  function leaveRound() {
    // a guardian just fell: the map plays the new region's reveal
    const opened = store.game.region > 0 && !store.data.seen[`map:${store.game.region}`];
    if (heroNext) { heroTab = "abilities"; screen = "hero"; } else screen = opened ? "map" : "home";
    // a storm that just broke rains out over the garden
    for (const r of store.data.rounds.slice(-3)) for (const h of store.game.outcomes.get(r.id)?.exams ?? []) {
      if (h.beaten && !store.data.seen[`rain:${h.exam.id}`]) { store.markSeen(`rain:${h.exam.id}`); if (!heroNext && !opened) stormId = h.exam.id; }
    }
    heroNext = false;
  }
  // Dev: "+ Clean round" and friends play the moments over Home
  let devOutcome = $state<RoundOutcome | null>(null);
  $effect(() => { if (run.phase === "after" && !run.outcome) run.startBreak(); });
</script>

{#if screen === "lab"}
  <div class="lab-scroll" use:windowDrag={() => 72}><CameraLab onback={() => (screen = "home")} /></div>
  <div class="lab-wc"><WindowControls light={!labDark} /></div>
{:else}
  <div class="viewport" use:windowDrag={dragBand} style={lightVars(light)}>
    <div class="stage" style="width: {stageW}px; height: {stageH}px; transform: scale({scale})">
      {#if !store.loaded}
        <div class="loading" aria-busy="true"></div>
      {:else if !store.data.profile.onboarded}
        <World L={light} width={stageW} height={stageH} />
        <div class="screen"><OnboardHero look={store.data.profile.look} name={store.data.profile.name}
          onsave={(p: { name: string; look: any }) => store.setProfile(p)}
          onstart={() => { store.setProfile({ onboarded: true }); firstSeed(); tourTo(0); }}
          onskip={() => { store.setProfile({ onboarded: true }); firstSeed(); screen = "home"; }} /></div>
      {:else}
        {#if inRound}
          <div class="screen"><RoundScreen L={light} {stageW} {stageH} onleave={leaveRound} />
            {#if run.phase === "after" && run.outcome}<AfterRound outcome={run.outcome} title={`Round ${store.game.days.get(store.game.today)?.rounds ?? 1} done`} ondone={() => run.startBreak()} onspend={() => (heroNext = true)} />{/if}
          </div>
        {:else}
          <World L={light} width={stageW} height={stageH} />
          {#key screen}
          <div class="screen" in:tabIn={{ dir }} out:tabOut={{ dir }}>
          {#if screen === "home"}<HomeScreen L={light} touring={tourAt !== null} {stageW} {stageH} siegeAnim={homeAnim?.anim ?? null} lastWin={homeAnim?.win ?? null} lastDrop={homeAnim?.drop ?? null} {cameras} {camId} {guard} onpickcam={pickCamera} onsetupguard={setupGuard} onstart={startRound} onplot={() => (screen = "garden")} onstrip={onStrip} />
          {:else if screen === "garden"}<GardenPage L={light} {stageW} {stageH} />
          {:else if screen === "hero"}<HeroPage tab={heroTab} />
          {:else if screen === "map"}<MapPage L={light} preview={devReveal} onpreviewdone={() => (devReveal = false)} />
          {:else if screen === "settings"}<SettingsPage L={light} {cameras} {camId} {guard} {upd} oncheckupdates={() => checkUpdatesNow()} oninstallupdate={installUpdate} onpickcam={pickCamera} onsetupguard={setupGuard} ontour={() => tourTo(0)} />
          {:else if screen === "stats"}<StatsPage onstorm={(id: string) => (stormId = id)} />
          {/if}
          </div>
          {/key}
        {/if}
        {#if devOutcome && !inRound}<div class="screen"><AfterRound outcome={devOutcome} title="Round done" ondone={() => (devOutcome = null)} onspend={() => { devOutcome = null; heroTab = "abilities"; screen = "hero"; }} /></div>{/if}
        {#if planOpen && !inRound && !stormId}<div class="screen" style="z-index: 24"><PlanPage onclose={() => (planOpen = false)} onstorm={(id: string) => (stormId = id)} /></div>{/if}
        {#if stormId && !inRound}<div class="screen" style="z-index: 25"><StormPage examId={stormId} onclose={() => (stormId = null)} /></div>{/if}
        {#if !inRound}<div class="nav-slot"><Nav current={screen as Tab} onnav={go} /></div>{/if}
        {#if tourAt !== null && !inRound}<Tour at={tourAt} {scale} {stageW} {stageH} onnext={() => tourTo(Math.min(STEPS.length - 1, tourAt! + 1))} onback={() => tourTo(Math.max(0, tourAt! - 1))} onclose={endTour} onstart={() => { endTour(); startRound(); }} />{/if}
      {/if}
      {#if showControls}<div class="wc-slot"><WindowControls /></div>{/if}
    </div>
  </div>
  {#if upd.kind === "ready" && !updating}
    <button class="update" onclick={installUpdate}>Study Shrub {upd.version} is ready. Restart to update</button>
  {/if}
{/if}

{#if updating}<UpdatingCard version={updating.version} error={updating.error} onclose={() => (updating = null)} />{/if}
{#if DEV_TOOLS && store.loaded}<DevPanel />{/if}

<style>
  .viewport { position: fixed; inset: 0; overflow: hidden; background: #1e1a14; }
  .stage { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
  .screen { position: absolute; inset: 0; overflow: hidden; }
  .screen > :global(.dc-root) { width: 100%; height: 100%; }
  .screen > :global(.dc-root > div:first-child) { min-height: 100% !important; height: 100%; }
  /* window buttons sit top-right on every screen; the nav sits just left of them */
  .wc-slot { position: absolute; top: 16px; right: 20px; z-index: 40; }
  .nav-slot { position: absolute; top: 24px; left: 50%; transform: translateX(-50%); z-index: 20; }
  .lab-scroll { position: fixed; inset: 0; overflow-y: auto; overflow-x: hidden; }
  .lab-wc { position: fixed; top: 12px; right: 16px; z-index: 40; }
  .loading { position: absolute; inset: 0; background: #1e1a14; }
  .placeholder { position: absolute; inset: 0; display: grid; place-items: center; background: #2a241b; }
  .placeholder h1 { font: 500 48px Fraunces, serif; }
  .update { position: fixed; right: 16px; bottom: 16px; z-index: 80; height: 40px; padding: 0 16px; border-radius: 999px; border: 0; background: #f1e7d2; color: #1e1a14; font: 600 14px Figtree, sans-serif; cursor: pointer; }
</style>
