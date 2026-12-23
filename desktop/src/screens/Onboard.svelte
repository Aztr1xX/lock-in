<script lang="ts">
  // The first run: meet Shrubert, make your gardener, then straight into a short round. Nothing is
  // explained up front. Each tab introduces itself the first time it opens (ui/Tip.svelte).
  import "./Onboard.css";
  import { heroSvg, STARTER_GEAR, SKIN, HAIRC, HAIRS } from "../art/hero";
  import { BASE_SHIRTS } from "../game/extras";
  import { shrubert } from "../art/shrubert";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/view";
  import { addDays } from "../game/engine";
  import { estimateGoalMin } from "../game/planner";
  import { TRY_MIN } from "../round/run.svelte";
  import type { Look } from "../game/types";
  import LookPicker from "./LookPicker.svelte";
  import DateBox from "../ui/DateBox.svelte";

  let { ontry, onskip }: { /** Start the first, short round. */ ontry: () => void; /** Go to Home instead. */ onskip: () => void } = $props();

  let step = $state<"welcome" | "maker" | "ready">("welcome");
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
  function made() { store.setProfile({ name: who.slice(0, 24), look }); step = "ready"; }

  // ---------- the first round: a subject and an exam, both optional ----------
  const clean = (s: string, n: number) => s.replace(/[^\p{L}\p{N} &'().,+:-]/gu, "").replace(/\s+/g, " ").trim().slice(0, n);
  const subjects = $derived(store.data.settings.subjects.filter((s) => s !== "General"));
  let subject = $state("");
  let own = $state(false), ownName = $state("");
  let exam = $state(false), examName = $state(""), examDate = $state("");
  let err = $state("");
  const chosen = $derived(own ? clean(ownName, 24) : subject);
  const tomorrow = $derived(addDays(store.game.today, 1));

  /** Keeps what was filled in. Says no only to a half filled exam, since it would be lost. */
  function keep(): boolean {
    const wantsExam = exam && (clean(examName, 60) || examDate);
    if (wantsExam && !(clean(examName, 60) && examDate >= tomorrow)) { err = "An exam needs a name and a date after today."; return false; }
    if (wantsExam && !chosen) { err = "Pick the subject that exam is for."; return false; }
    if (chosen) {
      const list = store.data.settings.subjects, known = list.find((s) => s.toLowerCase() === chosen.toLowerCase());
      store.setSettings({ subjects: known ? list : [...list, chosen], subject: known ?? chosen });
    }
    if (wantsExam) {
      const [y, m, d] = examDate.split("-").map(Number), test = /test|quiz/i.test(examName), size = test ? "small" : "large";
      store.addExam({ title: clean(examName, 60), subject: store.data.settings.subject, kind: test ? "test" : "exam", date: new Date(y, m - 1, d).getTime(), goalMin: estimateGoalMin(size, "okay", 0), size, hard: "okay", topics: [] });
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
  {:else}
    <div class="ob-step fill ready">
      <div class="ob-walk stand"><div class="ob-bob"><svg aria-hidden="true" viewBox="0 0 176 200" width="230" height="262" style="overflow: visible"><g transform="translate(14 -6)"><g class="hi-cheer"><g class="hx-happy"><g class="hk-breathe">{@html hero}</g></g></g></g></svg></div></div>
      <form class="panel sheet" aria-labelledby="ob-first" onsubmit={go}>
        <h1 id="ob-first">Your first round</h1>
        <p>Study anything for {TRY_MIN} minutes. There's a daisy in the ground already, and it grows while you do.</p>
        <div role="group" aria-labelledby="ob-subj"><h2 id="ob-subj">What are you studying?</h2>
          <div class="chips">
            {#each subjects as s (s)}<button type="button" class="pick" aria-pressed={!own && subject === s} onclick={() => { subject = subject === s && !own ? "" : s; own = false; err = ""; }}><i style="background: {subjectColor(s, store.data.settings.subjects)}"></i>{s}</button>{/each}
            <button type="button" class="pick" aria-pressed={own} onclick={() => { own = !own; err = ""; }}>Something else</button>
          </div>
          {#if own}<input use:focus maxlength="24" bind:value={ownName} placeholder="History" aria-label="Your subject" autocomplete="off" />{/if}
        </div>
        {#if exam}
          <div class="exam" role="group" aria-label="Your next exam">
            <label>Next exam or test<input use:focus maxlength="60" bind:value={examName} placeholder="Maths paper 1" autocomplete="off" /></label>
            <div class="day"><label for="ob-date">Date</label><DateBox id="ob-date" value={examDate} min={tomorrow} onpick={(k) => { examDate = k; err = ""; }} /></div>
          </div>
          <p class="note">Shrubert turns it into a day by day plan. You can add more on Home.</p>
        {:else}<button type="button" class="ghost-btn self" onclick={() => (exam = true)}>+ Add an exam or test</button>{/if}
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
  .acts .ghost-btn { height: 48px; }
  .grow { flex: 1; }
  .self { align-self: flex-start; }

  .ready { display: grid; place-items: center; padding-bottom: 40px; }
  .ready .sheet { width: 500px; }
  .stand { position: absolute; left: calc(50% - 540px); bottom: 50px; }
  .ready .beside { right: calc(50% - 570px); bottom: 64px; width: 260px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pick { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border: 1px solid rgba(241, 231, 210, 0.26); border-radius: 999px; background: transparent; color: inherit; font-weight: 600; cursor: pointer; }
  .pick:hover { background: var(--hover-on-panel); }
  .pick[aria-pressed="true"] { background: var(--chip); color: var(--chip-ink); }
  .pick i { width: 9px; height: 9px; border-radius: 50%; }
  .exam { display: grid; grid-template-columns: 1fr 170px; gap: 12px; }
  .day { display: flex; flex-direction: column; gap: 6px; }

  .go { height: 48px; padding: 0 28px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; font: 600 var(--fs-lead) var(--font-body); box-shadow: 0 3px 0 var(--cta-shadow); cursor: pointer; }
  .go:hover { background: var(--cta-hi); }
  .link { align-self: center; padding: 4px 8px; border: 0; border-radius: 8px; background: none; color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  button:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
