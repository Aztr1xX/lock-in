<script lang="ts">
  // The first run: meet Shrubert, make your gardener, say if the camera may be used and if you study with YouTube,
  // then straight into a short round. Nothing else is explained up front. Each tab introduces itself the first time it opens (ui/Tip.svelte).
  import "./Onboard.css";
  import { heroSvg, STARTER_GEAR, SKIN, HAIRC, HAIRS } from "../art/hero";
  import { BASE_SHIRTS } from "../game/extras";
  import { shrubert } from "../art/shrubert";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/view";
  import { MAX_SUBJECTS } from "../game/save";
  import { cleanSubject } from "../ui/subjects";
  import { addDays } from "../game/engine";
  import { estimateGoalMin, type Size } from "../game/planner";
  import { TRY_MIN } from "../round/run.svelte";
  import { guardSetup, guardStatus, modeOf } from "../round/guard";
  import { loadSites, saveSites } from "../lib/sites";
  import { spoken } from "../ui/say.svelte";
  import type { Exam, Look } from "../game/types";
  import LookPicker from "./LookPicker.svelte";
  import DateBox from "../ui/DateBox.svelte";
  import Select from "../ui/Select.svelte";

  let { ontry, onskip }: { /** Start the first, short round. */ ontry: () => void; /** Go to Home instead. */ onskip: () => void } = $props();

  let step = $state<"welcome" | "maker" | "camera" | "youtube" | "strong" | "ready">("welcome");
  let look = $state<Look>({ ...store.data.profile.look });
  let name = $state(store.data.profile.name);

  // ---------- the maker ----------
  const LINES: Record<string, string> = {
    skin: "Lovely.", hairColor: "Great colour.", shirt: "That suits you.", "hat:true": "A classic. Keeps the sun off.", "hat:false": "Feel that sunshine.",
    "hair:short": "Neat and tidy.", "hair:crop": "Very sharp.", "hair:bob": "Ooh, a bob!", "hair:curls": "Curls! Like my leaves.", "hair:pony": "Ready for work.", "hair:long": "Very flowy.",
  };
  let line = $state("Make yourself at home.");
  let hops = $state(0); // every change makes your gardener hop and grin
  function pick(p: Partial<Look>) {
    look = { ...look, ...p };
    const [k, v] = Object.entries(p)[0];
    line = LINES[`${k}:${v}`] ?? LINES[k];
    hops++;
  }
  const any = <X,>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
  function surprise() {
    look = { skin: any(Object.keys(SKIN)), hair: any(HAIRS)[0], hairColor: any(Object.keys(HAIRC)), shirt: any(BASE_SHIRTS), hat: Math.random() < 0.67 };
    line = "Ha! I like it.";
    hops++;
  }
  const flip = $derived(hops === 0 ? "" : hops % 2 ? "A" : "B");
  const hero = $derived(heroSvg(look, STARTER_GEAR, "ob"));
  const who = $derived(name.trim());
  function made() { store.setProfile({ name: who.slice(0, 24), look }); step = "camera"; }

  // ---------- the camera: off until you say yes, and neither answer is the easy one to press by accident ----------
  function camera(on: boolean) { store.setSettings({ camera: on }); step = "youtube"; }

  // ---------- YouTube: only strong blocking lets lessons play with nothing added to the browser. Either answer
  // keeps YouTube on the list, so it's never simply open in a round ----------
  let busy = $state(false), wrong = $state("");
  async function youtube(studies: boolean) {
    if (busy) return;
    const sites = loadSites();
    if (sites.some((s) => s.id === "youtube" && !s.on)) saveSites(sites.map((s) => (s.id === "youtube" ? { ...s, on: true } : s)));
    if (!studies) { step = "ready"; return; }
    busy = true;
    const guard = await guardStatus(); // it can be here already, from before the app was installed again
    busy = false;
    step = guard && modeOf(guard) === "strong" ? "ready" : "strong";
  }
  async function turnOnStrong() {
    busy = true; wrong = "";
    const err = await guardSetup("strong");
    // the service takes a moment to start, and Home would offer to set it up again
    for (let i = 0; !err && i < 10 && !(await guardStatus()); i++) await new Promise((r) => setTimeout(r, 500));
    busy = false;
    if (err) { wrong = err; return; }
    store.setSettings({ blocking: true });
    step = "ready";
  }

  // ---------- the first round: your subjects and an exam, all optional ----------
  const clean = (s: string, n: number) => s.replace(/[^\p{L}\p{N} &'().,+:-]/gu, "").replace(/\s+/g, " ").trim().slice(0, n);
  const QUICK = ["Maths", "English", "Science", "History", "Biology", "Physics", "Chemistry", "Geography", "Languages", "Computing"];
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  // someone who has studied before (Dev's restart) keeps their list
  let picked = $state<string[]>(store.data.rounds.length ? store.data.settings.subjects.filter((s) => s !== "General") : []);
  const chips = $derived([...QUICK, ...picked.filter((s) => !QUICK.includes(s))]);
  let ownName = $state(""), firstPick = $state("");
  let exam = $state(false), examName = $state(""), examDate = $state(""), examPick = $state("");
  let err = $state("");
  const tomorrow = $derived(addDays(store.game.today, 1));
  const known = $derived(["General", ...chips]);
  const options = (names: string[]) => names.map((s) => ({ value: s, label: s, color: subjectColor(s, known) }));

  function toggle(s: string) { picked = picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s]; err = ""; }
  /** Takes what's typed in the box onto the list. False when there's no room for it. */
  function addOwn(): boolean {
    const n = cleanSubject(ownName);
    ownName = "";
    if (!n || same(n, "General")) return true;
    const s = chips.find((x) => same(x, n)) ?? n;
    if (picked.includes(s)) return true;
    if (picked.length + 1 >= MAX_SUBJECTS) { err = `That's ${MAX_SUBJECTS} subjects, as many as the list holds.`; return false; }
    picked = [...picked, s]; err = "";
    return true;
  }

  // what the exam is, and what it's for, from its name: "History essay" is a project for History
  const has = (words: string) => new RegExp(`\\b(${words})\\b`, "i").test(examName);
  const kind = $derived<Exam["kind"]>(has("quiz(zes)?|tests?") ? "test" : has("essays?|projects?|assignments?|coursework") ? "project" : "exam");
  const examFor = $derived(examPick || ([...picked, ...QUICK].find((s) => examName.toLowerCase().includes(s.toLowerCase())) ?? (picked.length === 1 ? picked[0] : "")));
  // the round is for the exam's subject, or the first one you picked, until you say
  const first = $derived(picked.includes(firstPick) ? firstPick : exam && picked.includes(examFor) ? examFor : picked[0] ?? "");

  /** Keeps what was filled in. Says no only to a half filled exam, since it would be lost. */
  function keep(): boolean {
    if (!addOwn()) return false;
    const title = clean(examName, 60), wantsExam = exam && !!(title || examDate);
    if (wantsExam && !(title && examDate >= tomorrow)) { err = "It needs a name and a date after today."; return false; }
    if (wantsExam && !examFor) { err = "Pick the subject it's for."; return false; }
    const list = wantsExam && !picked.includes(examFor) ? [...picked, examFor] : picked;
    store.setSettings({ subjects: ["General", ...list], subject: first || (wantsExam ? examFor : "General") });
    if (wantsExam) {
      const [y, m, d] = examDate.split("-").map(Number), size: Size = has("quiz(zes)?") ? "quiz" : kind === "test" ? "small" : kind === "project" ? "medium" : "large";
      store.addExam({ title, subject: examFor, kind, date: new Date(y, m - 1, d).getTime(), goalMin: estimateGoalMin(size, "okay", 0), size, hard: "okay", topics: [] });
    }
    return true;
  }
  function go(e?: SubmitEvent) { e?.preventDefault(); if (keep()) ontry(); }
  function lookAround() { if (keep()) onskip(); }
  const focus = (n: HTMLElement) => { n.focus(); };
</script>

{#snippet says(text: string, delay = "0.5s")}
  <div class="ob-bubble" style="animation-delay: {delay}">{text}</div>
{/snippet}

<div class="onboard ob-root">
  {#if step === "welcome"}
    <div class="ob-step fill welcome">
      <h1 class="rd-ink">Your garden is waiting</h1>
      <button type="button" class="go" use:focus onclick={() => (step = "maker")}>Hi, Shrubert</button>
      <div class="at-mid">
        {@render says("Oh, hello! I'm Shrubert. I look after this garden, but it only grows while you study.")}
        <div class="ob-pop shr-lg">{@html shrubert("sh-idle sh-wave")}</div>
      </div>
    </div>
  {:else if step === "maker"}
    <div class="ob-step ob-maker fill maker">
      <div class="you">
        <h1 class="rd-ink">Make your gardener</h1>
        <svg aria-hidden="true" viewBox="0 0 176 200" width="380" height="432" style="overflow: visible"><g transform="translate(14 -6)"><g class={flip && `ob-hop${flip}`}><g class="hx-calm {flip && `ob-f${flip}`}"><g class="hk-breathe">{@html hero}</g></g></g></g></svg>
        <div class="beside" aria-live="polite">
          {#key line}{@render says(line, "0s")}{/key}
          <div class="shr-md">{@html shrubert()}</div>
        </div>
      </div>
      <form class="panel sheet" aria-label="Your look" onsubmit={(e) => { e.preventDefault(); made(); }}>
        <label>What should Shrubert call you?<input maxlength="24" bind:value={name} placeholder="Your name, or leave it empty" autocomplete="off" oninput={() => { if (who) line = `Hi, ${who}!`; }} /></label>
        <LookPicker {look} onpick={pick} />
        <p class="note">You can change your looks later.</p>
        <div class="acts"><button type="button" class="ghost-btn" onclick={surprise}>Surprise me</button><button type="submit" class="go grow">That's me</button></div>
      </form>
    </div>
  {:else if step === "camera"}
    <div class="ob-step fill ready ask">
      <section class="panel sheet" aria-labelledby="ob-cam" tabindex="-1" use:focus>
        <h1 id="ob-cam">Use your camera in rounds?</h1>
        <p>It notices your phone in your hand, and it stops the clock while you're away from your desk.</p>
        <p>The picture is checked on this PC. Nothing is saved or sent, and the camera is only on during a round.</p>
        <div class="acts"><button type="button" class="ghost-btn grow" onclick={() => camera(true)}>Use my camera</button><button type="button" class="ghost-btn grow" onclick={() => camera(false)}>No camera</button></div>
        <p class="note">You can change this any time, on Home or in Settings. Your first round won't use it either way.</p>
      </section>
      <div class="beside">
        {@render says("It's up to you. Your garden grows either way.")}
        <div class="shr-md">{@html shrubert()}</div>
      </div>
    </div>
  {:else if step === "youtube"}
    <div class="ob-step fill ready ask">
      <section class="panel sheet" aria-labelledby="ob-yt" tabindex="-1" use:focus>
        <h1 id="ob-yt">Do you use YouTube to study?</h1>
        <p>Study Shrub can block distracting websites in rounds, and YouTube is one of them.</p>
        <p>If you learn from it, lessons can keep playing while the rest of YouTube waits.</p>
        <div class="acts"><button type="button" class="ghost-btn grow" disabled={busy} onclick={() => youtube(true)}>Yes, I do</button><button type="button" class="ghost-btn grow" disabled={busy} onclick={() => youtube(false)}>No, keep it closed</button></div>
        <p class="note">Your first round doesn't block anything. After that, Home can set blocking up, and you can change this any time in Settings, Blocking.</p>
      </section>
      <div class="beside">
        {@render says("Videos about plants count as studying. I checked.")}
        <div class="shr-md">{@html shrubert()}</div>
      </div>
    </div>
  {:else if step === "strong"}
    <div class="ob-step fill ready ask">
      <section class="panel sheet" aria-labelledby="ob-strong" tabindex="-1" use:focus>
        <h1 id="ob-strong">Let lessons play</h1>
        <p>This needs strong blocking. In rounds it closes the websites on your list, and YouTube only plays videos that look like studying. There's nothing to add to your browser.</p>
        <h2>Before you say yes</h2>
        <ul>
          <li>It installs a network driver called WinDivert. Some antivirus programs, games with anti-cheat and school computers don't like it.</li>
          <li>In each round your browser trusts a temporary certificate, so Study Shrub can check YouTube on this PC. It's removed when the round ends.</li>
          <li>It goes by a video's title and description, so it sometimes gets one wrong.</li>
          <li>Firefox has to be opened again after each round starts, or lessons won't load. Chrome, Edge, Brave, Opera and Vivaldi don't need that.</li>
        </ul>
        {#if wrong}<p class="err" use:spoken={wrong}>{wrong}</p>{/if}
        <div class="acts"><button type="button" class="ghost-btn grow" disabled={busy} onclick={turnOnStrong}>{busy ? "Waiting for Windows…" : "Turn on strong blocking"}</button><button type="button" class="ghost-btn grow" disabled={busy} onclick={() => (step = "ready")}>Not now</button></div>
        <p class="note">Windows asks you to allow it. If you choose not now, YouTube stays closed whenever blocking is on. You can turn strong blocking on or off in Settings, Blocking.</p>
      </section>
      <div class="beside">
        {@render says("Take your time. Your garden grows either way.")}
        <div class="shr-md">{@html shrubert()}</div>
      </div>
    </div>
  {:else}
    <div class="ob-step fill ready">
      <div class="ob-walk stand"><div class="ob-bob"><svg aria-hidden="true" viewBox="0 0 176 200" width="230" height="262" style="overflow: visible"><g transform="translate(14 -6)"><g class="hi-cheer"><g class="hx-happy"><g class="hk-breathe">{@html hero}</g></g></g></g></svg></div></div>
      <form class="panel sheet" aria-labelledby="ob-first" onsubmit={go}>
        <h1 id="ob-first">Your first round</h1>
        <p>Study anything for {TRY_MIN} minutes. There's a daisy in the ground already, and it grows while you do.</p>
        <div role="group" aria-labelledby="ob-subj"><h2 id="ob-subj">What do you study? Pick any, or add your own</h2>
          <div class="chips">
            {#each chips as s (s)}<button type="button" class="pick" aria-pressed={picked.includes(s)} onclick={() => toggle(s)}><i style="background: {subjectColor(s, known)}"></i><span>{s}</span></button>{/each}
          <div class="own"><input maxlength="40" bind:value={ownName} placeholder="Another subject" aria-label="Another subject" autocomplete="off" onkeydown={(e) => { if (e.key === "Enter" && ownName.trim()) { e.preventDefault(); addOwn(); } }} /><button type="button" class="ghost-btn" onclick={(e) => { addOwn(); (e.currentTarget.previousElementSibling as HTMLElement).focus(); }}>Add</button></div>
          </div>
        </div>
        {#if exam}
          <div class="exam" role="group" aria-label="Coming up">
            <label>Next exam, test or project<input use:focus maxlength="60" bind:value={examName} placeholder="Maths paper 1" autocomplete="off" oninput={() => (err = "")} /></label>
            <div class="day"><label for="ob-date">{kind === "project" ? "Due" : "Date"}</label><DateBox id="ob-date" value={examDate} min={tomorrow} onpick={(k) => { examDate = k; err = ""; }} /></div>
            <div class="day"><label for="ob-exam-for">Subject</label><Select id="ob-exam-for" value={examFor} options={options([...picked, ...QUICK.filter((s) => !picked.includes(s))])} onpick={(s) => { examPick = s; err = ""; }} /></div>
          </div>
        {:else}<button type="button" class="ghost-btn self" onclick={() => (exam = true)}>+ Add an exam, test or project</button>{/if}
        {#if picked.length > 1}<div class="start"><label for="ob-start">Start with</label><Select id="ob-start" value={first} options={options(picked)} onpick={(s) => (firstPick = s)} /></div>{/if}
        {#if err}<p class="err" role="alert">{err}</p>{/if}
        <button type="submit" class="go">Try a {TRY_MIN} minute round</button>
        <button type="button" class="link" onclick={lookAround}>Look around first</button>
      </form>
      <div class="beside">
        {@render says(`Nice to meet you${who ? `, ${who}` : ""}! I'll show you the rest as it turns up.`, "1.1s")}
        <div class="shr-md">{@html shrubert("sh-cheer")}</div>
      </div>
    </div>
  {/if}
</div>

<style>
  .ob-root { position: absolute; inset: 0; color: var(--ink-on-panel); }
  .fill { position: absolute; inset: 0; }
  h1 { margin: 0; font: 600 var(--fs-display) / 1.15 var(--font-display); font-variation-settings: "SOFT" 100; }
  h2, label { font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  h2 { margin: 0 0 8px; }
  p { margin: 0; line-height: 1.45; }
  .note { font-size: var(--fs-small); color: var(--ink-soft); }
  .err { font-weight: 600; color: #f3b8a0; }

  .welcome { display: flex; flex-direction: column; align-items: center; gap: 22px; padding-top: 110px; }
  .at-mid { position: absolute; left: 50%; bottom: 74px; width: 380px; margin-left: -150px; }
  .shr-lg { width: 190px; height: 231px; margin: 26px 0 0 55px; }
  .shr-md { width: 128px; height: 155px; }

  .maker { display: flex; justify-content: center; align-items: center; gap: 40px; padding: 20px 44px; }
  .you { position: relative; flex: 0 1 620px; align-self: stretch; display: flex; flex-direction: column; justify-content: space-between; align-items: center; padding: 60px 0 40px; }
  .beside { position: absolute; right: 0; bottom: 44px; width: 210px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
  .you > svg { margin-right: 180px; }
  .sheet { display: flex; flex-direction: column; gap: 18px; padding: 26px 28px; }
  .maker .sheet { flex: 0 0 480px; }
  label { display: block; }
  input { display: block; width: 100%; height: 44px; margin-top: 8px; padding: 0 14px; border: 1px solid rgba(241, 231, 210, 0.3); border-radius: 12px; background: rgba(20, 17, 12, 0.35); color: var(--ink-on-panel); color-scheme: dark; font: 500 var(--fs-body) var(--font-body); }
  input::placeholder { color: #b9b19f; }
  .acts { display: flex; gap: 10px; }
  .acts .ghost-btn { height: 48px; justify-content: center; }
  .grow { flex: 1; }
  .self { align-self: flex-start; }

  .ready { display: grid; place-items: center; padding-bottom: 40px; }
  .ready .sheet { width: 560px; max-height: 752px; overflow-y: auto; gap: 16px; }
  .ready .sheet > :global(*) { flex-shrink: 0; }
  ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; line-height: 1.45; }
  li::marker { color: var(--leaf); }
  .ask h2 { margin: 0 0 -8px; }
  .ask .sheet { width: 520px; outline: none; }
  .stand { position: absolute; left: calc(50% - 540px); bottom: 50px; }
  .ready .beside { right: calc(50% - 570px); bottom: 64px; width: 260px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pick { max-width: 100%; display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border: 1px solid rgba(241, 231, 210, 0.26); border-radius: 999px; background: transparent; color: inherit; font-weight: 600; cursor: pointer; }
  .pick:hover { background: var(--hover-on-panel); }
  .pick[aria-pressed="true"] { background: var(--chip); color: var(--chip-ink); }
  .pick i { flex: none; width: 9px; height: 9px; border-radius: 50%; }
  .pick span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* takes what's left of the last row */
  .own { flex: 1 1 260px; display: flex; gap: 8px; }
  .own input { flex: 1; min-width: 0; height: 38px; margin: 0; }
  .own .ghost-btn { height: 38px; }
  .start { display: flex; align-items: center; gap: 12px; }
  .start > :global(.sel) { flex: 1; }
  .exam { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .exam > label { grid-column: 1 / -1; }
  .day { display: flex; flex-direction: column; gap: 6px; }

  .go { height: 48px; padding: 0 28px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; font: 600 var(--fs-lead) var(--font-body); box-shadow: 0 3px 0 var(--cta-shadow); cursor: pointer; }
  .go:hover { background: var(--cta-hi); }
  .link { align-self: center; padding: 4px 8px; border: 0; border-radius: 8px; background: none; color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
