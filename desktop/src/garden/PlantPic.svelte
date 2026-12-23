<script lang="ts" module>
  let n = 0;
</script>

<script lang="ts">
  // One plant on a patch of soil, drawn to fit a box. Trees are scaled down so every kind fits.
  // `still` draws it as a cached picture instead of live SVG (no twinkle), for big gardens.
  import { plantSvg, plantHeight, soilSvg, plantPicture, paintFilter, PIC_PAD, type PlantLook } from "../art/plants";
  let { plant, stage = 4, size = 80, soil = true, still = false, close = false }: { plant: PlantLook; stage?: number; size?: number; soil?: boolean; still?: boolean; /** Comes closer to a young plant, which would be a speck in a box made for the full-grown one. */ close?: boolean } = $props();
  const fid = `pp-w${n++}`;
  // the plant's drawn height decides the zoom: a box always holds the plant with a little headroom
  const NEAR = [0.4, 0.45, 0.62, 0.85, 1];
  const h = $derived(Math.max(56, plantHeight(plant.species) + 22) * (close ? NEAR[stage] ?? 1 : 1));
  const vb = $derived(`${-h * 0.5} ${-h + (close ? h * 0.12 : 10)} ${h} ${h}`);
  const pic = $derived(still ? plantPicture(plant, stage, soil) : null);
</script>

{#if pic}
  <img src={pic.src} width={size * (1 + 2 * PIC_PAD)} height={size * (1 + 2 * PIC_PAD)} alt="" class="pp" draggable="false" decoding="async" style="margin: {-size * PIC_PAD}px; transform-origin: 50% {(0.9 + PIC_PAD) / (1 + 2 * PIC_PAD) * 100}%" />
{:else}
  <svg viewBox={vb} width={size} height={size} aria-hidden="true" class="pp">
    <defs>{@html paintFilter(fid)}</defs>
    {#if soil}{@html soilSvg(h * 0.3, h * 0.07)}{/if}
    {@html plantSvg(plant, stage, fid)}
  </svg>
{/if}

<style>
  .pp { display: block; overflow: visible; }
  img.pp { overflow: visible; user-select: none; }
  .pp :global(.pl-glint) { animation: pp-glint 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  @keyframes pp-glint { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .pp :global(.pl-glint) { animation: none; } }
</style>
