<script lang="ts">
  // Development only: shows one converted mockup at its design size, for checking against the canvas.
  import type { Component } from "svelte";
  const mods = import.meta.glob("./dc/*.svelte");
  let { name, props = {} }: { name: string; props?: Record<string, unknown> } = $props();
  let Comp = $state<Component | null>(null);
  $effect(() => {
    const load = mods[`./dc/${name}.svelte`];
    if (load) load().then((m) => (Comp = (m as { default: Component }).default));
  });
</script>

<div style="width: 1280px; height: 800px; overflow: hidden; position: relative">
  {#if Comp}<Comp {...props} />{:else}<p>Loading {name}...</p>{/if}
</div>
