<script lang="ts">
  // Dev only: every gardener option and tool rarity side by side, to check the art.
  import Hero from "./art/Hero.svelte";
  import Raider from "./art/Raider.svelte";
  import { SKIN, HAIRC, SHIRTS, HAIRS } from "./art/hero";
  const base = { skin: "warm", hair: "short", hairColor: "brown", shirt: "sage", hat: true };
  const gear = { tool: "trowel" as const, toolRarity: "common" as const, outfit: "apron" as const, charm: "acorn" as const, hat: "straw" as const };
</script>

<div style="padding: 16px; background: #7E9C98; min-height: 100vh; display: flex; flex-wrap: wrap; gap: 4px; align-items: end">
  {#each Object.keys(SKIN) as skin}<Hero look={{ ...base, skin }} {gear} width={110} />{/each}
  {#each HAIRS as [hair]}<Hero look={{ ...base, hair }} {gear} width={110} />{/each}
  {#each Object.keys(HAIRC) as hairColor}<Hero look={{ ...base, hairColor, hair: "long" }} {gear} width={110} move="still" />{/each}
  {#each Object.keys(SHIRTS) as shirt}<Hero look={{ ...base, shirt }} {gear} width={110} face="happy" />{/each}
  {#each ["trowel", "shears", "hoe", "can"] as tool}{#each ["common", "uncommon", "rare", "heirloom"] as r}<Hero look={base} gear={{ ...gear, tool: tool as any, toolRarity: r as any }} width={110} move="still" />{/each}{/each}
  {#each ["apron", "bee", "cloak"] as outfit}{#each ["straw", "beanie", "crown"] as hat}<Hero look={base} gear={{ ...gear, outfit: outfit as any, hat: hat as any, charm: outfit === "bee" ? "stone" : outfit === "cloak" ? "sundial" : "acorn" }} width={110} move="cheer" />{/each}{/each}
  <Raider kind="slug" /><Raider kind="aphids" /><Raider kind="bindweed" />
</div>
