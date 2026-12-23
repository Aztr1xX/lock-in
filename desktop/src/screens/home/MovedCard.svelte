<script lang="ts">
  // Shown once after 0.6.0 moved a game over: what came back, and where to spend it.
  let { moved, onsee, onclose }: { moved: { nectar: number; abilities: number }; onsee: () => void; onclose: () => void } = $props();
</script>

<section class="panel mv" aria-label="What changed in your garden">
  <h2>The garden got simpler</h2>
  <p>{moved.abilities ? "The 45 small abilities are now six choices, each one from two. " : "Abilities are now six choices, each one from two. "}{moved.nectar >= 1 ? `You have ${Math.floor(moved.nectar)} Nectar back to spend on them. ` : ""}Pests only slow your plant now, they never stop it. Your plants, gear and level are just as you left them.</p>
  <div><button type="button" class="chip-btn" onclick={onsee}>See abilities</button><button type="button" class="ghost-btn" onclick={onclose}>Close</button></div>
</section>

<style>
  .mv { box-sizing: border-box; width: 340px; display: flex; flex-direction: column; gap: 8px; padding: 16px 18px; }
  h2 { margin: 0; font: 600 var(--fs-lead)/1.25 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  div { display: flex; gap: 8px; }
  button { height: 36px; }
</style>
