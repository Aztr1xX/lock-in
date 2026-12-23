<script lang="ts">
  // The pest you're up against, under the plant it slows down: who it is and how much is left of it. It
  // keeps still, like everything beside the timer.
  import { store } from "../game/store.svelte";
  import { goodRoundsLeft } from "../game/view";
  import Foe from "../ui/Foe.svelte";
  import type { Boss } from "../game/types";

  let { boss }: { boss: Boss } = $props();
  const left = $derived(goodRoundsLeft(store.game, boss, store.data.settings.roundMin));
</script>

<div class="pest" role="group" aria-label="{boss.name} is in your garden. {left === 1 ? 'One Good round beats it' : `About ${left} Good rounds to go`}">
  <span class="pic"><Foe {boss} size={42} /></span>
  <span class="txt" aria-hidden="true">
    <b>{boss.name}</b>
    <span class="bar"><span style="width: {Math.max(4, Math.min(100, (100 * boss.hp) / boss.max))}%"></span></span>
    <span class="sub">{left === 1 ? "One Good round beats it" : `About ${left} Good rounds to go`}</span>
  </span>
</div>

<style>
  .pest { display: flex; align-items: center; gap: 12px; margin: 2px 10px 0 8px; padding: 9px 4px 9px 0; border-top: 1px solid var(--paper-edge); }
  .pic { flex: none; width: 62px; display: grid; place-items: center; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  b { font-size: var(--fs-body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar { height: 7px; border-radius: 999px; background: rgba(20, 17, 12, 0.5); overflow: hidden; }
  .bar > span { display: block; height: 100%; border-radius: 999px; background: #d9705a; }
  .sub { font-size: var(--fs-small); color: var(--ink-soft); }
</style>
