<script lang="ts">
  // Test shortcuts for the development builds. Each one says how long it would really take.
  // Left out of public builds entirely (see vite.config.ts).
  import { store, HOUR, DAY } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { region } from "../game/content";
  import { devBus } from "./devbus.svelte";
  import { FAKES, fakeLicence } from "../lib/licenceFake";
  import { devFake } from "../lib/updater.svelte";

  let open = $state(false);
  let confirmReset = $state(false);
  const g = $derived(store.game);
  const h = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${Math.round(min)} min`);
  const regionLeft = $derived(Math.max(0, (g.stops.at(-1) ?? 0) - g.explored));

  function add(grade: "clean" | "good") {
    const [r] = store.devRounds([{ grade, minutes: 25 }]);
    if (r) devBus.playOutcome?.(r.id);
  }
  // Pressing fast asks for study quicker than the garden can be drawn, and every press left waiting froze
  // the app until it had its own turn. So presses made while it's still drawing go in together, as one.
  let waiting = 0, drawing = false;
  function skip(hours: number) {
    waiting += hours;
    if (!drawing) addWaiting();
  }
  function addWaiting() {
    drawing = waiting > 0;
    if (!drawing) return;
    store.devRounds(Array.from({ length: waiting * 2 }, () => ({ grade: "good" as const, minutes: 30 })));
    waiting = 0;
    requestAnimationFrame(() => setTimeout(addWaiting)); // once this lot is on the screen
  }
  const MOMENTS = [["strike", "Hero strike"], ["arrival", "Pest arrives"], ["win", "Pest beaten"], ["choice", "Ability choice"], ["bloom", "Bloom"], ["loot", "Loot pouch"], ["reveal", "New region"], ["storm", "Storm passes"]];
</script>

<button class="dev-btn" type="button" aria-expanded={open} onclick={() => (open = !open)}>Dev</button>

{#if open}
  <aside class="dev" aria-label="Test shortcuts">
    <header>
      <strong>Test shortcuts</strong>
      <span>Each says how long it really takes.</span>
      <button type="button" class="x" aria-label="Close" onclick={() => (open = false)}>×</button>
    </header>

    <section>
      <h3>Rounds</h3>
      <button disabled={!devBus.finishRound} onclick={() => devBus.finishRound?.()}>Finish this round now <em>the rest of the round</em></button>
      <button class:on={store.data.dev.speed > 1} onclick={() => store.devSpeed(store.data.dev.speed > 1 ? 1 : 60)}>Fast rounds (60x) {store.data.dev.speed > 1 ? "on" : "off"} <em>25 min round in 25 s</em></button>
      <div class="row">
        <button onclick={() => add("clean")}>+ Clean round</button>
        <button onclick={() => add("good")}>+ Good</button>
      </div>
      <p class="note">Each is 25 min of study, with the after-round moments.</p>
      <div class="row">
        <button onclick={() => skip(1)}>Skip 1 h of study <em>1 h</em></button>
        <button onclick={() => skip(8)}>Skip 8 h <em>8 h</em></button>
      </div>
      <button disabled={!devBus.skipBreak} onclick={() => devBus.skipBreak?.()}>Skip the break <em>up to {store.data.settings.breakMin} min</em></button>
    </section>

    <section>
      <h3>Pests and regions</h3>
      <button disabled={!!g.pest || g.pestDue} onclick={() => store.devChoice("devRaider")}>
        {g.tutorialDone ? "Call the next pest" : "Call the first pest"}
        <em>{g.pest ? "one is here" : g.pestDue ? "already due" : h(g.next.in) + " of study"}</em>
      </button>
      <button disabled={!!g.pest || !g.tutorialDone} onclick={() => store.devChoice("devExplore", Math.max(600, regionLeft))}>Walk to the guardian of {region(g.region).name} <em>{h(regionLeft)} of study</em></button>
    </section>

    <section>
      <h3>Time and exams</h3>
      <div class="row">
        <button onclick={() => store.devClock(DAY)}>Next day <em>1 day</em></button>
        <button onclick={() => store.devClock(7 * DAY)}>Next week <em>7 days</em></button>
      </div>
      <div class="row">
        <button onclick={() => store.devAddExam(3)}>Test exam in 3 days</button>
        <button onclick={() => store.devAddExam(21)}>in 3 weeks</button>
        <button onclick={() => store.devExamSeason()}>Exam season (4 exams, with topics)</button>
      </div>
      {#if store.data.dev.clock}<p class="note">App clock is {Math.round((store.data.dev.clock / DAY) * 10) / 10} days ahead.</p>{/if}
    </section>

    <section>
      <h3>Moments</h3>
      <div class="chips">
        {#each MOMENTS as [k, label]}<button disabled={!devBus.showMoment} onclick={() => devBus.showMoment?.(k)}>{label}</button>{/each}
      </div>
    </section>

    <section>
      <h3>Numbers</h3>
      <dl>
        <dt>Focused</dt><dd>{h(g.totalMin)} (today {h(g.todayMin)})</dd>
        <dt>Level</dt><dd>{g.level}, {Math.floor(g.xp)} / {g.xpCost} XP</dd>
        <dt>Abilities</dt><dd>{g.picks.filter(Boolean).length} of 6 chosen, {Math.round(g.nectarSpent)} Nectar spent</dd>
        <dt>Nectar</dt><dd>{Math.floor(g.nectar)}</dd>
        <dt>Growing</dt><dd>{g.growing ? `${g.growing.species} ${Math.floor(g.growing.grown)} / ${g.growing.need}` : "nothing"}{g.bank >= 1 ? `, ${Math.floor(g.bank)} saved` : ""}{g.held >= 1 ? `, ${Math.floor(g.held)} waiting` : ""}; {g.garden.length} in the garden</dd>
        <dt>Region</dt><dd>{region(g.region).name}, {h(g.explored)} / {h(g.stops.at(-1) ?? 0)}, stop {g.stop + 1} of {g.stops.length}</dd>
        <dt>Pest</dt><dd>{g.pest ? `${g.pest.name} ${g.pest.hp} / ${g.pest.max}` : g.pestDue ? "due next round" : g.pestWaits ? "waiting for the exam to pass" : `${g.next.kind} in ${h(g.next.in)}`}</dd>
        <dt>Pity</dt><dd>{g.pity} of {T.pityAfter} below Rare</dd>
        <dt>Streak</dt><dd>{g.streak.weeks} weeks (best {g.streak.bestWeeks}), {g.streak.days} days</dd>
      </dl>
    </section>

    <section>
      <h3>Updates</h3>
      <div class="chips">
        <button onclick={() => devFake("downloading")}>Downloading</button>
        <button onclick={() => devFake("ready")}>Ready</button>
        <button onclick={() => devFake("fresh")}>Just updated</button>
        <button onclick={() => devFake("none")}>Up to date</button>
        <button onclick={() => devFake("error")}>Offline</button>
      </div>
      <p class="note">Test cards only; the real check runs again within the hour.</p>
    </section>

    <section>
      <h3>Trial and licence</h3>
      <div class="chips">
        {#each Object.keys(FAKES) as k}<button onclick={() => fakeLicence(k as keyof typeof FAKES)}>{k}</button>{/each}
        <button onclick={() => fakeLicence(null)}>Back to real</button>
      </div>
      <p class="note">Pretend only. With the trial over, press Start to see the card; any key with SHRUB in it works.</p>
    </section>

    <section>
      <h3>App</h3>
      <button onclick={() => devBus.openLab?.()}>Open the Camera lab</button>
      <button onclick={() => store.devRemoveTests()}>Remove test rounds and exams</button>
      <button onclick={() => store.devRestartOnboarding()}>Restart first launch</button>
      {#if confirmReset}
        <div class="row"><button class="danger" onclick={() => { store.devReset(); confirmReset = false; }}>Yes, clear everything</button><button onclick={() => (confirmReset = false)}>Keep it</button></div>
      {:else}
        <button class="danger" onclick={() => (confirmReset = true)}>Reset everything</button>
      {/if}
    </section>
  </aside>
{/if}

<style>
  .dev-btn { position: fixed; left: 12px; bottom: 12px; z-index: 90; height: 30px; padding: 0 12px; border-radius: 999px; border: 1px dashed rgba(241,231,210,0.5); background: rgba(20,17,12,0.55); color: #f1e7d2; font: 600 12px Figtree, sans-serif; letter-spacing: 0.06em; cursor: pointer; }
  .dev-btn:focus-visible, .dev button:focus-visible { outline: 3px solid #e3b341; outline-offset: 2px; }
  .dev { position: fixed; left: 12px; bottom: 50px; z-index: 90; width: 340px; max-height: calc(100vh - 70px); overflow: auto; padding: 14px; border-radius: 16px; background: #221d16; color: #f1e7d2; font: 14px/1.4 Figtree, sans-serif; box-shadow: 0 16px 40px rgba(0,0,0,0.45); border: 1px solid rgba(241,231,210,0.14); }
  header { display: grid; grid-template-columns: 1fr auto; gap: 0 8px; margin-bottom: 8px; }
  header span { grid-column: 1; color: #b8ad96; font-size: 12px; }
  .x { grid-row: 1 / span 2; grid-column: 2; width: 30px; height: 30px; border-radius: 999px; padding: 0; font-size: 18px; }
  h3 { margin: 12px 0 6px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #b8ad96; font-weight: 600; }
  .dev button { display: flex; justify-content: space-between; align-items: center; gap: 8px; width: 100%; min-height: 32px; margin: 0 0 6px; padding: 5px 10px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.16); background: rgba(241,231,210,0.06); color: inherit; font: 600 13px Figtree, sans-serif; text-align: left; cursor: pointer; }
  .dev button:hover:not(:disabled) { background: rgba(241,231,210,0.14); }
  .dev button:disabled { opacity: 0.45; cursor: default; }
  .dev button.on { border-color: #e3b341; }
  .dev button.danger { color: #f0a08a; }
  em { font-style: normal; font-weight: 400; color: #b8ad96; font-size: 12px; white-space: nowrap; }
  .row { display: flex; gap: 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips button { width: auto; margin: 0; }
  .note { margin: 0 0 6px; font-size: 12px; color: #b8ad96; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; margin: 0; font-size: 13px; }
  dt { color: #b8ad96; }
  dd { margin: 0; font-variant-numeric: tabular-nums; }
</style>
