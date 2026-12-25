<script lang="ts">
  // The builds that aren't for sale ask for a password first (Gate). The version for sale leaves that out
  // completely, like the other test tools (see vite.config.ts).
  import Shell from "./Shell.svelte";
  const gate = __DEV_TOOLS__ ? import("./Gate.svelte") : null;
</script>

{#if gate}{#await gate then m}<m.default />{/await}{:else}<Shell />{/if}
