<script lang="ts">
  // The clock of a round or a break: the numbers with one of six shapes beside them, or alone.
  // `left` runs from 1 to 0 and the shape follows it. `size` scales the whole thing.
  import type { TimerKey } from "./look";

  let { kind, text, label, left, numbers = true, size = 1, align = "center", tone = "focus", dark = false }:
    { kind: TimerKey; text: string; label: string; left: number; numbers?: boolean; size?: number; align?: "center" | "left"; tone?: "focus" | "break" | "warn"; dark?: boolean } = $props();

  const f = $derived(Math.max(0, Math.min(1, left)));
  const p = $derived(1 - f);
  // dark: ink on a pale sky; otherwise cream on everything else
  const pal = $derived(dark
    ? { ink: "#1E1A14", focus: "#4F6B3A", break: "#3D6F86", track: "rgba(42,36,24,0.45)", bg: "rgba(241,231,210,0.28)", sun: "#E3B341", ghost: "rgba(42,36,24,0.3)", halo: "246 238 220" }
    : { ink: "#F1E7D2", focus: "#A8C873", break: "#9CCBDD", track: "rgba(241,231,210,0.5)", bg: "rgba(20,16,12,0.3)", sun: "#F2C977", ghost: "rgba(241,231,210,0.32)", halo: "24 18 12" });
  const fill = $derived(tone === "warn" ? "#E3B341" : pal[tone]);
  const show = $derived(numbers || kind === "numbers");

  // the numbers' height for each shape; past an hour they shrink to keep the same width
  const NUM: Record<TimerKey, number> = { stem: 141, blocks: 150, disc: 131, ring: 74, sun: 128, bar: 150, numbers: 160 };
  const num = $derived(NUM[kind] * size * (text.length > 5 ? 0.72 : 1));
  const px = (n: number) => Math.round(n * size);

  // growing stem: a gentle wave from the pot to the bud
  const wave = (x: number) => 40 - 7 * Math.sin(((x - 14) / 412) * 2 * Math.PI);
  function stem(a: number, b: number) {
    const n = Math.max(1, Math.ceil((b - a) / 8));
    return Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return `${i ? "L" : "M"}${x.toFixed(1)} ${wave(x).toFixed(1)}`; }).join(" ");
  }
  const tip = $derived(14 + 412 * p);
  const leaves = $derived([0.2, 0.4, 0.6, 0.8].map((q, i) => { const x = 14 + 412 * q; return { at: `translate(${x.toFixed(1)} ${wave(x).toFixed(1)}) rotate(${i % 2 ? 150 : -30})`, on: p >= q }; }));
  // five blocks
  const blocks = $derived([0, 1, 2, 3, 4].map((i) => Math.max(0, Math.min(1, f * 5 - i)) * 72));
  // shrinking disc
  const wedge = $derived.by(() => {
    if (f >= 0.999) return "M80 12 A68 68 0 1 1 79.99 12 Z";
    if (f <= 0.002) return "";
    const a = f * 2 * Math.PI;
    return `M80 80 L80 12 A68 68 0 ${a > Math.PI ? 1 : 0} 1 ${(80 + 68 * Math.sin(a)).toFixed(1)} ${(80 - 68 * Math.cos(a)).toFixed(1)} Z`;
  });
  const TICKS = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, s = Math.sin(a), c = Math.cos(a); return `M${(80 + 74 * s).toFixed(1)} ${(80 - 74 * c).toFixed(1)} L${(80 + 79 * s).toFixed(1)} ${(80 - 79 * c).toFixed(1)}`; }).join(" ");
  // ring
  const RING = 2 * Math.PI * 150;
  // sun path
  const sun = $derived({ x: 220 - 206 * Math.cos(Math.PI * p), y: 108 - 92 * Math.sin(Math.PI * p) });
</script>

{#snippet digits()}<div role="timer" aria-label={label} class="num" class:hidden={!show} style="font-size: {num}px; color: {pal.ink}; --halo: {pal.halo}">{text}</div>{/snippet}

<div class="timer k-{kind}" class:left={align === "left"} style="gap: {px({ stem: 4, blocks: 16, disc: 26, ring: 0, sun: 10, bar: 19, numbers: 0 }[kind])}px">
  {#if kind === "stem"}
    {@render digits()}
    <svg aria-hidden="true" width={px(400)} height={px(69)} viewBox="0 0 440 76">
      {#if p < 0.998}<path d={stem(tip, 426)} fill="none" stroke={pal.track} stroke-width="6" stroke-dasharray="1 11" stroke-linecap="round" />{/if}
      {#if p > 0.002}<path d={stem(14, tip)} fill="none" stroke={fill} stroke-width="8" stroke-linecap="round" />{/if}
      {#each leaves as l}<path d="M0 0 C6 -14 22 -19 32 -16 C27 -5 14 3 0 0 Z" fill={l.on ? fill : pal.ghost} transform={l.at} />{/each}
      <circle cx={tip} cy={wave(tip)} r="8" {fill} />
      <g transform="translate(426 34) scale(1.5)">
        {#if p >= 0.999}<g fill="#E9A3B8"><circle cx="0" cy="-16" r="6" /><circle cx="-8" cy="-9" r="6" /><circle cx="8" cy="-9" r="6" /><circle cx="-5" cy="0" r="6" /><circle cx="5" cy="0" r="6" /><circle cx="0" cy="-7" r="4.5" fill="#E3B341" /></g>
        {:else}<path d="M0 0 C-6 -4 -6 -14 0 -18 C6 -14 6 -4 0 0 Z" fill="#D99AB0" />{/if}
      </g>
    </svg>
  {:else if kind === "blocks"}
    {@render digits()}
    <svg aria-hidden="true" width={px(352)} height={px(29)} viewBox="0 0 392 32">
      {#each blocks as w, i}<rect x={1 + i * 80} y="2" width="72" height="28" rx="14" fill={pal.bg} stroke={pal.track} stroke-width="2" /><rect x={1 + i * 80} y="2" width={w} height="28" rx="14" {fill} />{/each}
    </svg>
  {:else if kind === "disc"}
    <svg aria-hidden="true" width={px(147)} height={px(147)} viewBox="0 0 160 160"><circle cx="80" cy="80" r="68" fill={pal.bg} stroke={pal.track} stroke-width="2" /><path d={wedge} {fill} /><path d={TICKS} stroke={pal.ink} stroke-width="2.5" stroke-linecap="round" /><circle cx="80" cy="80" r="5" fill={pal.ink} /></svg>
    {@render digits()}
  {:else if kind === "ring"}
    <svg aria-hidden="true" width={px(282)} height={px(282)} viewBox="0 0 340 340"><circle cx="170" cy="170" r="150" fill={pal.bg} stroke={pal.track} stroke-opacity="0.55" stroke-width="14" />{#if f > 0.002}<circle cx="170" cy="170" r="150" fill="none" stroke={fill} stroke-width="16" stroke-linecap="round" stroke-dasharray="{f * RING} {RING}" transform="rotate(-90 170 170)" />{/if}</svg>
    {@render digits()}
  {:else if kind === "sun"}
    <svg aria-hidden="true" width={px(336)} height={px(89)} viewBox="0 0 440 116">
      {#if p < 0.998}<path d="M{sun.x} {sun.y} A206 92 0 0 1 426 108" fill="none" stroke={pal.track} stroke-width="6" stroke-dasharray="1 11" stroke-linecap="round" />{/if}
      {#if p > 0.002}<path d="M14 108 A206 92 0 0 1 {sun.x} {sun.y}" fill="none" stroke={fill} stroke-width="7" stroke-linecap="round" />{/if}
      <circle cx={sun.x} cy={sun.y} r="20" fill={tone === "break" ? pal.break : pal.sun} stroke={pal.ink} stroke-width="2" />
      <path d="M424 108 L424 80 L442 88 L424 96" {fill} stroke={fill} stroke-width="2" stroke-linejoin="round" />
    </svg>
    {@render digits()}
  {:else if kind === "bar"}
    {@render digits()}
    <div class="bar" aria-hidden="true" style="width: {px(352)}px; background: {pal.bg}; border-color: {pal.track}"><div style="width: {f * 100}%; background: {fill}"></div></div>
  {:else}{@render digits()}{/if}
</div>

<style>
  .timer { position: relative; display: flex; flex-direction: column; align-items: center; }
  .timer.left { align-items: flex-start; }
  .timer.k-disc { flex-direction: row; align-items: center; }
  .timer.k-ring { display: grid; place-items: center; }
  .timer.k-ring > :global(*) { grid-area: 1 / 1; }
  svg { display: block; overflow: visible; }
  .num { font-family: var(--font-display); font-weight: 600; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; line-height: 1; letter-spacing: -0.0165em; white-space: nowrap; }
  /* numbers off: only the shape is seen, but the time can still be read out */
  .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .bar { height: 24px; border-radius: 999px; border: 2px solid; overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; }
</style>
