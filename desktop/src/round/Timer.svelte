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
    ? { ink: "#1E1A14", focus: "#7FA04C", break: "#6FA6BC", track: "rgba(42,36,24,0.45)", bg: "rgba(241,231,210,0.28)", sun: "#E3B341", ghost: "rgba(42,36,24,0.3)", halo: "246 238 220" }
    : { ink: "#F1E7D2", focus: "#A8C873", break: "#9CCBDD", track: "rgba(241,231,210,0.5)", bg: "rgba(20,16,12,0.3)", sun: "#F2C977", ghost: "rgba(241,231,210,0.32)", halo: "24 18 12" });
  const INK = "#2A2418";
  const night = $derived(!dark);
  const vein = $derived(tone === "break" ? "#4E7F92" : tone === "warn" ? "#A87C1E" : "#5E7E43");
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
  // (never less than a short stem, so it starts as a sprout and not as two loose leaves)
  const tip = $derived(Math.max(44, 14 + 412 * p));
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
      {#if p < 0.998}<path d={stem(tip, 412)} fill="none" stroke={pal.track} stroke-width="5" stroke-dasharray="0.5 12" stroke-linecap="round" />{/if}
      {#each leaves as l}{#if l.on}<g transform={l.at}><path d="M0 0 C5 -16 23 -22 36 -18 C31 -4 15 4 0 0 Z" fill={fill} stroke={INK} stroke-width="2.6" stroke-linejoin="round" /><path d="M4 -2 C14 -7 22 -11 30 -14" fill="none" stroke={vein} stroke-width="2" stroke-linecap="round" /></g>{/if}{/each}
      <path d={stem(14, tip)} fill="none" stroke={INK} stroke-width="11.500" stroke-linecap="round" /><path d={stem(14, tip)} fill="none" stroke={fill} stroke-width="6.800" stroke-linecap="round" /><path d={stem(14, tip)} fill="none" stroke="#fff" stroke-opacity="0.4" stroke-width="1.800" stroke-linecap="round" transform="translate(0 -1.500)" />
      {#if p < 0.97}<g transform="translate({tip} {wave(tip)})" stroke={INK} stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M-2 0 C2 -17 15 -21 26 -17 C23 -6 12 1 -2 0 Z" fill={fill} /><path d="M-2 0 C6 10 16 11 24 5 C18 -3 8 -5 -2 0 Z" fill={fill} /><path d="M4 -5 C10 -10 15 -13 20 -14 M5 1 C10 3 14 4 18 4" fill="none" stroke={vein} stroke-width="1.8" /></g>{/if}
      <g transform="translate(424 40)" stroke={INK} stroke-width="2.6" stroke-linejoin="round">
        {#if p >= 0.97}{#each [0, 72, 144, 216, 288] as a}<path transform="rotate({a})" d="M0 -3 C-13 -8 -14 -25 -3 -27 L0 -24 L3 -27 C14 -25 13 -8 0 -3 Z" fill="#EBA5B8" />{/each}<circle r="6.500" fill="#E3B341" />
        {:else}<path d="M-8 8 C-14 -4 -8 -18 0 -25 C8 -18 14 -4 8 8 Z" fill="#EBA5B8" /><path d="M-1 6 C-7 -4 -4 -14 0 -20" fill="none" stroke="#C26B84" stroke-width="2" /><path d="M-11 4 C-6 0 -3 3 0 5 C3 3 6 0 11 4 C9 14 -9 14 -11 4 Z" fill={pal.focus} />{/if}
      </g>
    </svg>
  {:else if kind === "blocks"}
    {@render digits()}
    <svg aria-hidden="true" width={px(352)} height={px(29)} viewBox="0 0 392 32">
      {#each blocks as w, i}<clipPath id="tb{i}"><rect x={1 + i * 80} y="2" width="72" height="28" rx="14" /></clipPath><rect x={1 + i * 80} y="2" width="72" height="28" rx="14" fill={pal.bg} /><g clip-path="url(#tb{i})"><rect x={1 + i * 80} y="2" width={w} height="28" {fill} /><rect x={1 + i * 80} y="22" width={w} height="8" fill="#2A2418" opacity="0.16" /><path d="M{15 + i * 80} 9 H{1 + i * 80 + Math.max(15, w - 15)}" stroke="#fff" stroke-opacity={w > 34 ? 0.45 : 0} stroke-width="3" stroke-linecap="round" /></g><rect x={1 + i * 80} y="2" width="72" height="28" rx="14" fill="none" stroke={INK} stroke-width="3" />{/each}
    </svg>
  {:else if kind === "disc"}
    <svg aria-hidden="true" width={px(147)} height={px(147)} viewBox="0 0 160 160"><circle cx="80" cy="80" r="68" fill={pal.bg} stroke="none" /><path d={wedge} {fill} /><path d="M34 58 A52 52 0 0 1 58 34" fill="none" stroke="#fff" stroke-opacity="0.4" stroke-width="4" stroke-linecap="round" /><circle cx="80" cy="80" r="68" fill="none" stroke={INK} stroke-width="3" /><path d={TICKS} stroke={pal.ink} stroke-width="2.5" stroke-linecap="round" /><circle cx="80" cy="80" r="5" fill={pal.ink} /></svg>
    {@render digits()}
  {:else if kind === "ring"}
    <svg aria-hidden="true" width={px(282)} height={px(282)} viewBox="0 0 340 340"><circle cx="170" cy="170" r="150" fill={pal.bg} stroke={INK} stroke-width="24" /><circle cx="170" cy="170" r="150" fill="none" stroke={night ? "#5d665c" : "#d9cfb2"} stroke-width="17" />{#if f > 0.002}<circle cx="170" cy="170" r="150" fill="none" stroke={fill} stroke-width="16" stroke-linecap="round" stroke-dasharray="{f * RING} {RING}" transform="rotate(-90 170 170)" /><circle cx="170" cy="170" r="154" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="{f * RING * 1.02} {RING * 2}" transform="rotate(-90 170 170)" />{/if}</svg>
    {@render digits()}
  {:else if kind === "sun"}
    <svg aria-hidden="true" width={px(336)} height={px(89)} viewBox="0 0 440 116">
      {#if p < 0.998}<path d="M{sun.x} {sun.y} A206 92 0 0 1 426 108" fill="none" stroke={pal.track} stroke-width="6" stroke-dasharray="1 11" stroke-linecap="round" />{/if}
      {#if p > 0.002}<path d="M14 108 A206 92 0 0 1 {sun.x} {sun.y}" fill="none" stroke={INK} stroke-width="11" stroke-linecap="round" /><path d="M14 108 A206 92 0 0 1 {sun.x} {sun.y}" fill="none" stroke={fill} stroke-width="6" stroke-linecap="round" />{/if}
      {#if night}<g transform="translate({sun.x} {sun.y})"><circle r="21" fill="#F1E7C9" stroke={INK} stroke-width="3" /><path d="M9 -17 A20 20 0 0 1 -6 18.500 A24 24 0 0 0 9 -17 Z" fill="#CFC39C" /><circle cx="-7" cy="-5" r="3.600" fill="#D9CDA6" /><circle cx="-3" cy="8" r="2.600" fill="#D9CDA6" /></g>
      {:else}<g transform="translate({sun.x} {sun.y})">{#each [0, 45, 90, 135, 180, 225, 270, 315] as a}<path transform="rotate({a})" d="M0 -24 V-30" stroke={INK} stroke-width="3" stroke-linecap="round" />{/each}<circle r="19" fill={pal.sun} stroke={INK} stroke-width="3" /><path d="M-10 -7 A12 12 0 0 1 0 -12.500" fill="none" stroke="#FBEFC2" stroke-width="3" stroke-linecap="round" /></g>{/if}
      <path d="M425 108 V78" stroke={INK} stroke-width="3" stroke-linecap="round" /><path d="M425 79 L443 86 L425 94 Z" fill="#D9705A" stroke={INK} stroke-width="2.600" stroke-linejoin="round" />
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
  .num { font-family: var(--font-display); font-weight: 440; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; line-height: 1; letter-spacing: -0.0165em; white-space: nowrap; }
  /* numbers off: only the shape is seen, but the time can still be read out */
  .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .bar { height: 24px; border-radius: 999px; border: 3px solid #2A2418 !important; overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; box-shadow: inset 0 5px 0 -1px rgba(255, 255, 255, 0.3), inset 0 -6px 0 rgba(42, 36, 24, 0.14); }
</style>
