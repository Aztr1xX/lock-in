<script lang="ts" module>
  let n = 0;
</script>

<script lang="ts">
  // One plant on a patch of soil, drawn to fit a box. Trees are scaled down so every kind fits.
  // `still` draws it as a cached picture instead of live SVG (no twinkle), for big gardens.
  import { plantSvg, plantHeight, soilSvg, plantPicture, PIC_PAD, type PlantLook } from "../art/plants";
  let { plant, stage = 4, size = 80, soil = true, still = false }: { plant: PlantLook; stage?: number; size?: number; soil?: boolean; still?: boolean } = $props();
  const fid = `pp-w${n++}`;
  // the plant's drawn height decides the zoom: a box always holds the plant with a little headroom
  const h = $derived(Math.max(56, plantHeight(plant.species) + 22));
  const vb = $derived(`${-h * 0.5} ${-h + 10} ${h} ${h}`);
  const pic = $derived(still ? plantPicture(plant, stage, soil) : null);
</script>

{#if pic}
  <img src={pic.src} width={size * (1 + 2 * PIC_PAD)} height={size * (1 + 2 * PIC_PAD)} alt="" class="pp" draggable="false" decoding="async" style="margin: {-size * PIC_PAD}px; transform-origin: 50% {(0.9 + PIC_PAD) / (1 + 2 * PIC_PAD) * 100}%" />
{:else}
  <svg viewBox={vb} width={size} height={size} aria-hidden="true" class="pp">
    <defs><filter id={fid}><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="3"></feDisplacementMap></filter></defs>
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
