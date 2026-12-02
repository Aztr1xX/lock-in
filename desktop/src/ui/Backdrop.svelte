<script lang="ts">
  // The sky and far hills behind every tab. It stays put while tabs change, so moving between
  // tabs feels like walking around one garden. Home draws its own fuller scene over it.
  import { skyAt } from "./sky";
  let { now, width, height }: { now: number; width: number; height: number } = $props();
  const k = $derived(skyAt(now));
  const W = $derived(width), H = $derived(height);
  const hill = (y: number, amp: number, phase: number) => {
    let d = `M0 ${H} L0 ${y}`;
    for (let x = 0; x <= W; x += W / 8) d += ` Q${x + W / 16} ${y - amp * Math.sin((x / W) * 6 + phase)} ${x + W / 8} ${y + amp * 0.3 * Math.cos((x / W) * 5 + phase)}`;
    return d + ` L${W} ${H} Z`;
  };
</script>

<svg class="backdrop" viewBox="0 0 {W} {H}" width={W} height={H} aria-hidden="true" preserveAspectRatio="none">
  <defs>
    <linearGradient id="bd-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color={k.top}></stop><stop offset="0.55" stop-color={k.mid}></stop><stop offset="1" stop-color={k.low}></stop>
    </linearGradient>
    <radialGradient id="bd-sun"><stop offset="0" stop-color={k.sun} stop-opacity="0.5"></stop><stop offset="1" stop-color={k.sun} stop-opacity="0"></stop></radialGradient>
  </defs>
  <rect width={W} height={H} fill="url(#bd-sky)"></rect>
  {#if k.stars}<g fill="#F1E7D2" opacity={k.stars}>{#each [[0.12, 0.08], [0.3, 0.14], [0.46, 0.06], [0.58, 0.18], [0.8, 0.1], [0.9, 0.22], [0.22, 0.26], [0.7, 0.04]] as [x, y]}<circle cx={x * W} cy={y * H} r="1.4"></circle>{/each}</g>{/if}
  <circle cx={k.sx * W} cy={k.sy * H} r={k.sr * 3} fill="url(#bd-sun)"></circle>
  <circle cx={k.sx * W} cy={k.sy * H} r={k.sr} fill={k.sun} opacity="0.9"></circle>
  <g fill={k.cloud} opacity="0.75">
    <ellipse cx={W * 0.16} cy={H * 0.2} rx="80" ry="14"></ellipse><ellipse cx={W * 0.19} cy={H * 0.19} rx="40" ry="16"></ellipse>
    <ellipse cx={W * 0.58} cy={H * 0.27} rx="64" ry="12"></ellipse><ellipse cx={W * 0.6} cy={H * 0.26} rx="34" ry="14"></ellipse>
  </g>
  <path d={hill(H * 0.62, 18, 0.4)} fill={k.hills[0]}></path>
  <path d={hill(H * 0.7, 14, 2.1)} fill={k.hills[1]}></path>
  <path d={hill(H * 0.8, 12, 4)} fill={k.hills[2]}></path>
  <path d={hill(H * 0.9, 8, 1.2)} fill={k.hills[3]}></path>
</svg>

<style>
  .backdrop { position: absolute; inset: 0; display: block; }
</style>
