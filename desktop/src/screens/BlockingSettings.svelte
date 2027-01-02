<script lang="ts">
  // Settings, Blocking: on or off, normal or strong, how YouTube stands, which sites and apps, and
  // one plain page on what blocking puts on this PC and how to take it off again. Strong mode is
  // only ever turned on from that page. Changing what's installed goes through Windows' own prompt.
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import SiteList from "../lib/SiteList.svelte";
  import AppList from "../lib/AppList.svelte";
  import { spoken } from "../ui/say.svelte";
  import { store, inTauri } from "../game/store.svelte";
  import { loadSites } from "../lib/sites";
  import { buildRows, type AppRow, type InstalledApp } from "../lib/apps";
  import { guardSetup, guardStatus, modeOf, type BlockMode, type GuardStatus } from "../round/guard";

  let { guard = "ok", onchanged }: { guard?: "ok" | "missing" | "outdated" | "unknown"; onchanged?: () => void | Promise<void> } = $props();

  const st = $derived(store.data.settings);
  const there = $derived(guard === "ok" || guard === "outdated");

  // what the Guard says, looked at again while this page is open
  let status = $state<GuardStatus | null>(null);
  const mode = $derived<BlockMode>(status ? modeOf(status) : guard === "outdated" ? "strong" : "normal");
  onMount(() => {
    const look = async () => { status = await guardStatus(); };
    look();
    const t = setInterval(look, 3000);
    return () => clearInterval(t);
  });

  let page = $state<"main" | "strong" | "remove">("main");
  let busy = $state(false);
  let note = $state(""); // how the last change went
  async function change(action: "install" | BlockMode | "uninstall", done: string) {
    busy = true; note = "";
    const err = await guardSetup(action);
    if (!err) {
      // the service takes a moment to start
      await new Promise((r) => setTimeout(r, 1500));
      status = await guardStatus();
      await onchanged?.();
      installed = [];
      loadApps();
      page = "main";
    }
    note = err ?? done;
    busy = false;
  }
  function go(to: typeof page) { page = to; note = ""; }

  let sites = $state(loadSites());
  const youtubeOn = $derived(sites.some((s) => s.id === "youtube" && s.on));
  const cover = $derived(status?.youtube);
  const youtube = $derived.by((): [string, string] => {
    const add = "Until then it's shut in rounds, like any other site.";
    if (!cover || cover.why === "addon")
      return ["YouTube is shut in rounds", "Strong blocking lets lessons play in it, with nothing to add to your browser."];
    if (cover.why === "private") return ["One more switch for YouTube", `In ${cover.browser}, open the add-on's details and allow it in private windows. ${add}`];
    if (cover.why === "browser") return [`${cover.browser} is open without the add-on`, `Close ${cover.browser} or add it there too. ${add}`];
    return ["YouTube is open for studying", `Lessons play in ${cover.browsers.join(" and ")}. The feed, Shorts and videos for fun wait.`];
  });
  const notes = $derived<Record<string, string>>(mode === "strong" || (cover && cover.why === null) ? {} : { youtube: "Shut in rounds" });

  let installed = $state<InstalledApp[]>([]);
  let appRows = $state<AppRow[]>(buildRows([]));
  let appsLoading = $state(false);
  let appsNeedGuard = $state(false);
  async function loadApps() {
    if (!inTauri) { appsNeedGuard = true; return; }
    appsLoading = true;
    try {
      const r = (await invoke("guard", { req: { cmd: "apps" } })) as { ok: boolean; apps?: InstalledApp[] };
      if (r.ok && Array.isArray(r.apps)) { installed = r.apps; appRows = buildRows(installed); appsNeedGuard = false; }
      else appsNeedGuard = true;
    } catch { appsNeedGuard = true; }
    appsLoading = false;
  }
  onMount(() => { loadApps(); });
</script>

{#if page === "main"}
  <div class="stack">
  <section class="card">
    <button type="button" class="sw" role="switch" aria-checked={st.blocking} onclick={() => store.setSettings({ blocking: !st.blocking })}>
      <span><b>Block during rounds</b><small>Distracting sites and apps stay closed until the break. Starting a round cuts your browser's connections once, so let uploads finish first and open online tests after.</small></span><span class="knob" class:on={st.blocking}><span></span></span></button>
    {#if guard === "outdated"}
      <div class="warn"><span>Blocking has an update too. It keeps working meanwhile, and stays in the mode you have. Windows asks you to allow it once.</span>
        <button type="button" class="btn" disabled={busy} onclick={() => change("install", "Blocking is up to date.")}>Update blocking</button></div>
    {:else if !there}
      <div class="warn"><span>{inTauri ? "Blocking needs the Guard, a small helper Windows asks you to allow once." : "Blocking works in the installed app on Windows."}</span>
        {#if inTauri}<button type="button" class="btn" disabled={busy} onclick={() => change("install", "Blocking is ready.")}>Set up blocking</button>{/if}</div>
    {/if}
    {#if note}<p class="msg" use:spoken={note}>{note}</p>{/if}
  </section>
  {#if there && mode === "normal" && youtubeOn}
    <section class="card">
      <div class="line"><div role="status"><b>{youtube[0]}</b><small>{youtube[1]}</small></div>
        {#if !cover || cover.why === "addon"}<button type="button" class="quiet" onclick={() => go("strong")}>Let lessons play</button>{/if}</div>
    </section>
  {/if}
  </div>
  <section class="card">
    <b>How it blocks</b>
    <div class="modes">
      <div class="mode" class:on={there && mode === "normal"}>
        <span><b>Normal</b><small>Shuts your sites in every browser, YouTube too, and closes your apps.</small></span>
        {#if there && mode === "normal"}<span class="now">In use</span>
        {:else if there && guard === "ok"}<button type="button" class="quiet" disabled={busy} onclick={() => change("normal", "You're on normal blocking. The driver and certificate are gone.")}>Switch to normal</button>{/if}
      </div>
      <div class="mode" class:on={there && mode === "strong"}>
        <span><b>Strong</b><small>Lets YouTube lessons play and is harder to get around, but it installs a network driver.</small></span>
        {#if there && mode === "strong"}<span class="now">In use</span>{/if}
        <button type="button" class="quiet" onclick={() => go("strong")}>{there && mode === "strong" ? "What it installs" : "Read about strong"}</button>
      </div>
    </div>
    {#if there}<button type="button" class="quiet out" onclick={() => go("remove")}>Remove blocking from this PC</button>{/if}
  </section>

  <section class="card lists"><SiteList bind:sites {notes} /></section>
  <section class="card lists"><AppList bind:rows={appRows} {installed} loading={appsLoading} needGuard={appsNeedGuard} onlookagain={loadApps} /></section>
{:else if page === "strong"}
  <section class="card wide plain">
    <button type="button" class="quiet back" onclick={() => go("main")}>Back to blocking</button>
    <h2>Strong mode</h2>
    <p>Strong mode lets YouTube lessons play in rounds and is harder to get around. To do that it puts two more things on this PC, and some antivirus programs, games with anti-cheat and school computers don't like them.</p>
    <h3>What it adds</h3>
    <ul>
      <li><b>A network driver called WinDivert.</b> While a round runs, it reads which site each new connection is for and stops the blocked ones. It's made by someone else and widely used, and Malwarebytes lists it as risky software because other programs have misused it.</li>
      <li><b>A new certificate for each round.</b> Your browser trusts it until the round ends, so Study Shrub can show its own page on blocked sites and filter YouTube. It only works for the sites you block, and its key is never saved.</li>
    </ul>
    <h3>What you get</h3>
    <ul>
      <li>YouTube only plays videos that look like studying, with nothing to add to your browser. It goes by the title and description, so it sometimes gets one wrong.</li>
      <li>Every part of a blocked site is shut, even addresses that aren't on the list.</li>
      <li>Opera's built-in VPN, and browsers that look sites up their own way, are covered too.</li>
      <li>Blocked sites say "This can wait", and opening one counts against the round.</li>
    </ul>
    <h3>Which browsers</h3>
    <p>Blocked sites stay shut in every browser we tested. Lessons play in Chrome, Edge, Brave, Opera and Vivaldi. If YouTube shows an error just after a round starts, refresh it. Firefox has to be opened again after each round starts, and LibreWolf can't play lessons in rounds.</p>
    <h3>How to remove it</h3>
    <p>Choose Switch to normal on the Blocking page and the driver and certificate are taken off. Remove blocking takes off everything. If you uninstall Study Shrub, it offers to do the same.</p>
    <div class="acts">
      {#if there && mode === "strong"}
        {#if guard === "ok"}<button type="button" class="btn" disabled={busy} onclick={() => change("normal", "You're on normal blocking. The driver and certificate are gone.")}>Switch to normal</button>{/if}
      {:else if inTauri}
        <button type="button" class="btn" disabled={busy} onclick={() => change("strong", "Strong mode is on.")}>{busy ? "Waiting for Windows…" : "Turn on strong mode"}</button>
      {/if}
    </div>
    {#if note}<p class="msg" use:spoken={note}>{note}</p>{/if}
  </section>
{:else}
  <section class="card wide plain">
    <button type="button" class="quiet back" onclick={() => go("main")}>Back to blocking</button>
    <h2>Remove blocking</h2>
    <p>This takes off everything blocking added to this PC:</p>
    <ul>
      <li><b>Study Shrub Guard,</b> the Windows service that does the blocking, and its folder, C:\Program Files\Lock In Guard.</li>
      <li><b>Its changes to Windows.</b> During a round it adds your sites to the hosts file, turns off secure DNS in your browsers and adds a firewall rule. They already come off when each round ends.</li>
      <li><b>Its link to the YouTube add-on.</b> If you added that to a browser yourself, remove it there.</li>
      {#if mode === "strong"}<li><b>Strong mode's network driver</b> and any certificate from a round.</li>{/if}
    </ul>
    <p>Your garden, rounds and lists of sites and apps stay. You can set blocking up again whenever you like.</p>
    <div class="acts"><button type="button" class="btn" disabled={busy} onclick={() => change("uninstall", "Blocking is off this PC.")}>{busy ? "Waiting for Windows…" : "Remove blocking"}</button></div>
    {#if note}<p class="msg" use:spoken={note}>{note}</p>{/if}
  </section>
{/if}

<style>
  .stack { min-width: 0; }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 14px 0; border-top: 1px solid rgba(241,231,210,0.12); }
  .card b { font-size: var(--fs-body); }
  small { display: block; font-size: var(--fs-small); color: var(--ink-soft); }
  .btn { flex: none; height: 38px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; }
  .btn:disabled, .quiet:disabled { opacity: 0.55; cursor: default; }
  .quiet { flex: none; min-height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer; }
  .quiet:hover:not(:disabled) { background: rgba(241,231,210,0.1); }
  .out, .back { align-self: flex-start; margin-top: 4px; }
  .msg { margin: 4px 0 0; font-size: var(--fs-small); color: #E9DCBC; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-height: 36px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .knob { flex: none; width: 40px; height: 24px; border-radius: 999px; background: #8F846E; position: relative; transition: background-color 140ms; }
  .knob span { position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #F6EEDC; transition: transform 140ms; }
  .knob.on { background: #6E8E48; }
  .knob.on span { transform: translateX(16px); }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .warn { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(217,138,95,0.18); font-size: var(--fs-body); }
  .modes { display: flex; flex-direction: column; }
  .mode { display: flex; align-items: center; gap: 12px; padding: 10px 0; }
  .mode + .mode { border-top: 1px solid rgba(241,231,210,0.08); }
  .mode > span:first-child { flex: 1; min-width: 0; }
  .now { flex: none; font-size: var(--fs-small); font-weight: 700; color: var(--leaf); }
  .plain { gap: 8px; font-size: var(--fs-body); line-height: 1.5; }
  .plain h2 { margin: 8px 0 0; font: 600 var(--fs-title)/1.2 Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  .plain h3 { margin: 10px 0 0; font-size: var(--fs-lead); font-weight: 600; }
  .plain p { margin: 0; max-width: 68ch; }
  .plain ul { margin: 0; padding: 0 0 0 20px; max-width: 68ch; display: flex; flex-direction: column; gap: 6px; }
  .plain li::marker { color: var(--leaf); }
  .acts:not(:empty) { display: flex; gap: 8px; margin-top: 8px; }
  .lists :global(h2) { margin: 0; font: 700 var(--fs-body) var(--font-body); }
  .lists :global(button) { color: #c4e08a; background: transparent; border: 0; cursor: pointer; font: inherit; }
  .lists :global(input[type="text"]), .lists :global(input:not([type])) { height: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; }
  button:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .knob, .knob span { transition: none; } }
</style>
