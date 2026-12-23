<script lang="ts">
  // The strike: your gardener hits the pest with everything the round earned, and this is the round's ending.
  // It plays once (3.2 s, moved by Strike.css) and hands over by itself. Any key or a click jumps to the
  // result; another one goes on.
  import "./Strike.css";
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import { onMount } from "svelte";
  import { dialog } from "../ui/dialog";
  import { shrubAwake } from "../art/shrubert-home";
  import type { StrikeInfo } from "./moment";

  let { S, onnext, onbeaten }: { S: StrikeInfo; onnext: () => void; /** The pest goes up in a puff. */ onbeaten?: () => void } = $props();

  const LAST_MS = 3200, POOF_MS = 1650, REST_MS = 1500;
  const GRADES = {
    clean: { word: "Clean", num: "#F2CF66", chip: "#9DBB6A", size: "60px" },
    good: { word: "Good", num: "#EBDDB4", chip: "#D9C27A", size: "54px" },
  };
  const G = $derived(S.grade === "good" ? GRADES.good : GRADES.clean);
  const plain = $derived(S.word === "Round done"); // the grade isn't said when it was only so-so
  const max = $derived(Math.max(1, S.max));
  let skipped = $state(false);
  const cls = $derived(["art sk-root", `sk-${S.grade === "good" ? "good" : "clean"}`, S.beaten ? "sk-fin" : "sk-hit", `sk-t-${S.tool}`, `sk-r-${S.raider}`, S.bonus && "sk-bonus", skipped && "sk-skipped"].filter(Boolean).join(" "));
  const shrub = shrubAwake("", { hi: "#C4E08A", body: "#9BC65E", shade: "#739F45" }, "sks");

  let done = 0, poof = 0, told = false;
  function beaten() { if (S.beaten && !told) { told = true; onbeaten?.(); } }
  onMount(() => {
    done = window.setTimeout(onnext, LAST_MS);
    poof = window.setTimeout(beaten, POOF_MS);
    return () => { clearTimeout(done); clearTimeout(poof); };
  });
  function press() {
    clearTimeout(done);
    if (skipped) { onnext(); return; }
    skipped = true;
    clearTimeout(poof);
    beaten();
    done = window.setTimeout(onnext, REST_MS);
  }
  function key(e: KeyboardEvent) {
    // still holding the key that ended the round, or a key that does nothing on its own
    if (e.repeat || ["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return;
    e.preventDefault();
    press();
  }
</script>

<svelte:window onkeydown={key} onpointerdown={(e) => { if (e.button === 0 && !(e.target as Element | null)?.closest?.("button")) press(); }} />
<WorldBackdrop />
<div class="strike" role="dialog" aria-modal="true" tabindex="-1" use:dialog
  aria-label="Your gardener strikes {S.the} for {S.dmg} damage{S.beaten ? ` and beats it. It dropped ${S.loot ? S.loot.toLowerCase() : 'a loot pouch'}` : ''}. Press any key to {skipped ? 'carry on' : 'skip'}">
  <h2 class="rd-ink">{S.title}</h2>
  <div class="card">
<div class={cls}>
<svg class="sk-svg" viewBox="0 0 520 260" width="520" height="260" aria-hidden="true">
<defs><clipPath id="ob-clip"><rect x="0" y="0" width="520" height="260" rx="22"></rect></clipPath>
<radialGradient id="ob-glow"><stop offset="0" stop-color="#F2D27A" stop-opacity="0.9"></stop><stop offset="1" stop-color="#F2D27A" stop-opacity="0"></stop></radialGradient></defs>
<g class="sk-shake sk-anim">
<g clip-path="url(#ob-clip)">
<path d="M-10 216 C110 204 390 202 530 214 L530 270 L-10 270 Z" fill="#86995A"></path>
<path d="M-10 232 C140 224 380 224 530 234 L530 270 L-10 270 Z" fill="#688246"></path>
<g fill="none" stroke="#1E1A14" stroke-width="1.4" stroke-linecap="round" opacity="0.35"><path d="M60 222 l3 -7 l3 7 M470 220 l3 -6 l3 6 M300 238 l2 -6 l3 6"></path></g>
</g>
<rect x="304" y="39" width="192" height="10" rx="5" fill="rgba(241,231,210,0.16)"></rect>
<g style="--f0: {(S.before / max).toFixed(3)}; --f1: {(S.after / max).toFixed(3)}">
<rect class="sk-bar0 sk-anim" x="304" y="39" width="192" height="10" rx="5" fill="#E9C25A"></rect>
<rect class="sk-bar1 sk-anim" x="304" y="39" width="192" height="10" rx="5" fill="#D9705A"></rect>
</g>
<rect x="304" y="39" width="192" height="10" rx="5" fill="none" stroke="rgba(20,16,12,0.5)" stroke-width="1"></rect>
<g class="sk-rwrap sk-anim">
<g transform="translate(338 126) scale(0.85)">
<g class="sk-rbody sk-anim">{@html S.raiderSvg}</g>
</g></g>
<g class="sk-starpos"><g class="sk-star sk-star0 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.3" stroke-linejoin="round"></path></g><g class="sk-star sk-star1 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.3" stroke-linejoin="round"></path></g><g class="sk-star sk-star2 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.3" stroke-linejoin="round"></path></g></g>
<g class="sk-pouch sk-anim"><g transform="translate(414 213)"><g class="sk-pouchb sk-anim">
<ellipse cx="0" cy="0" rx="20" ry="3.5" fill="#14110C" opacity="0.25"></ellipse>
<path d="M-17 -2 C-21 -14 -14 -26 -7 -29 L7 -29 C14 -26 21 -14 17 -2 C10 1 -10 1 -17 -2 Z" fill="#C9A66B" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path>
<path d="M-12 -6 C-14 -14 -10 -22 -4 -25" stroke="#E0C48E" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.8"></path>
<path d="M-8 -29 C-12 -34 -8 -38 -4 -35 L0 -31 L4 -35 C8 -38 12 -34 8 -29 Z" fill="#B8925A" stroke="#1E1A14" stroke-width="1.8" stroke-linejoin="round"></path>
<path d="M-9 -28 Q0 -25 9 -28" stroke="#8C3F33" stroke-width="2.6" fill="none" stroke-linecap="round"></path>
<path d="M6 -27 L16 -18" stroke="#1E1A14" stroke-width="1.2"></path>
<g transform="translate(18 -16) rotate(12)"><path d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2CF66" stroke="#1E1A14" stroke-width="1.4" stroke-linejoin="round"></path></g>
</g></g></g>
<g transform="translate(414 186)"><g class="sk-leaf sk-leaf0 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#86A259" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf1 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#A6C96A" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf2 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#7FA54C" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf3 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#86A259" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf4 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#A6C96A" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf5 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#7FA54C" stroke="#1E1A14" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g></g>
<g class="sk-cloud sk-anim"><path d="M380 208C366 204 366 184 381 181C380 162 398 152 410 160C418 148 442 150 446 166C462 164 470 184 459 194C466 208 448 220 437 212C428 224 408 224 403 213C396 218 385 216 380 208Z" fill="#EFE5CF" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path>
<path d="M398 176 q6 -6 12 -2 M430 166 q6 -2 8 4" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>
{#if S.shrubert}<g transform="translate(24 122) scale(0.52)">{@html shrub}</g>{/if}
<g class="sk-hmove sk-anim"><g transform="translate(116 52) scale(0.8)">{@html S.heroSvg}</g></g>
<path class="sk-swoosh sk-sw-trowel sk-anim" d="M220 84 A86 86 0 0 1 344 186" fill="none" stroke="#F1E7D2" stroke-width="7" stroke-linecap="round" stroke-dasharray="260"></path>
<path class="sk-swoosh sk-sw-hoe sk-anim" d="M200 58 A112 112 0 0 1 330 204" fill="none" stroke="#F1E7D2" stroke-width="8" stroke-linecap="round" stroke-dasharray="260"></path>
<g class="sk-swoosh sk-sw-shears sk-anim" stroke="#F1E7D2" stroke-linecap="round" stroke-dasharray="260" fill="none"><path d="M232 158 L330 158" stroke-width="5"></path><path d="M246 146 L316 147" stroke-width="3"></path><path d="M246 170 L316 169" stroke-width="3"></path></g>
<g class="sk-water sk-anim" fill="none" stroke-linecap="round" stroke-dasharray="200 400"><path d="M252 182 Q300 112 356 160" stroke="#1E1A14" stroke-width="11"></path><path d="M252 182 Q300 112 356 160" stroke="#9CC4D6" stroke-width="7"></path>
<path d="M256 178 Q298 120 346 156" stroke="#DDEFF5" stroke-width="2"></path></g>
<g transform="translate(316 212)"><g class="sk-dust sk-dust0 sk-anim"><path d="M-8 5C-13 0 -8 -8 -2 -7C1 -12 10 -12 12 -5C17 -3 15 5 9 5C5 9 -4 9 -8 5Z" fill="#CFBB92" stroke="#1E1A14" stroke-width="1.4" stroke-linejoin="round"></path></g></g><g transform="translate(334 212)"><g class="sk-dust sk-dust1 sk-anim"><path d="M-8 5C-13 0 -8 -8 -2 -7C1 -12 10 -12 12 -5C17 -3 15 5 9 5C5 9 -4 9 -8 5Z" fill="#CFBB92" stroke="#1E1A14" stroke-width="1.4" stroke-linejoin="round"></path></g></g><g transform="translate(352 212)"><g class="sk-dust sk-dust2 sk-anim"><path d="M-8 5C-13 0 -8 -8 -2 -7C1 -12 10 -12 12 -5C17 -3 15 5 9 5C5 9 -4 9 -8 5Z" fill="#CFBB92" stroke="#1E1A14" stroke-width="1.4" stroke-linejoin="round"></path></g></g>
<g class="sk-bwrap">
<g class="sk-burst sk-anim"><g stroke="#1E1A14" stroke-width="3.2" stroke-linecap="round"><path d="M359.4 184.1 L374.7 188.9"></path><path d="M352.5 192.4 L360.0 206.5"></path><path d="M341.9 193.4 L337.2 208.7"></path><path d="M333.6 186.5 L319.5 194.0"></path><path d="M332.6 175.9 L317.3 171.2"></path><path d="M339.4 167.6 L332.0 153.5"></path><path d="M350.1 166.6 L354.8 151.3"></path><path d="M358.4 173.4 L372.5 165.9"></path></g>
<path d="M346 168 l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.6" stroke-linejoin="round"></path>
<g fill="#86A259" stroke="#1E1A14" stroke-width="1.2"><ellipse cx="324" cy="158" rx="5" ry="2.4" transform="rotate(-30 324 158)"></ellipse><ellipse cx="370" cy="156" rx="4.5" ry="2.2" transform="rotate(25 370 156)"></ellipse></g></g>
<g class="sk-splash" transform="translate(346 180)"><g class="sk-drop sk-drop0 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g><g class="sk-drop sk-drop1 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g><g class="sk-drop sk-drop2 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g><g class="sk-drop sk-drop3 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g><g class="sk-drop sk-drop4 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g><g class="sk-drop sk-drop5 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#1E1A14" stroke-width="1.3"></path></g></g>
</g>
<g transform="translate(346 70) scale(1)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.4"></path></g><g transform="translate(482 84) scale(0.8)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.4"></path></g><g transform="translate(470 60) scale(0.6)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#1E1A14" stroke-width="1.4"></path></g>
</g>
</svg>
<div class="sk-formula">
<span class="tag t0 sk-f0 sk-anim">{`${S.minutes} min`}</span>
<span class="tag t1 sk-f1 sk-anim">{`× ${S.power} power`}</span>
<span class="tag t2 sk-f2 sk-anim" style="--c: {G.chip}">{`×${S.mult}${plain ? "" : ` ${G.word}`}`}</span>
<span class="tag t3 sk-f3 sk-anim">{S.bonus}</span>
</div>
<span class="name">{S.name}</span>
<span class="hp sk-hp0 sk-anim">{`${Math.round(S.before)} / ${Math.round(S.max)}`}</span>
<span class="hp sk-hp1 sk-anim">{`${Math.round(S.after)} / ${Math.round(S.max)}`}</span>
<span class="hp won sk-fintext sk-anim">Beaten</span>
<span class="num sk-num sk-anim" style="--c: {G.num}; --size: {G.size}">{S.dmg}</span>
<div class="loot sk-loot sk-anim">
<span><b>Dropped</b> {S.loot || "A loot pouch"}</span>
</div>
</div>
  </div>
  <span class="hint" aria-hidden="true">Press any key or click to {skipped ? "carry on" : "skip"}</span>
</div>

<style>
  .strike { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; font-family: var(--font-body); cursor: pointer; }
  h2 { margin: 0; font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }
  .card { position: relative; flex: none; width: 780px; height: 390px; overflow: hidden; border-radius: 34px; border: 1px solid var(--paper-edge); background: var(--paper-panel); backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); }
  .hint { padding: 4px 12px; border-radius: 999px; background: var(--paper-panel); color: var(--ink-on-panel); font-size: var(--fs-body); }

  /* drawn 520 x 260 and shown half as big again */
  .art { position: absolute; left: 0; top: 0; width: 520px; height: 260px; transform: scale(1.5); transform-origin: 0 0; color: #f1e7d2; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .art :global(.sk-svg) { position: absolute; inset: 0; overflow: visible; }
  .name { position: absolute; left: 304px; top: 12px; font: 600 var(--fs-lead) var(--font-display); line-height: 22px; font-variation-settings: "SOFT" 100; }
  .hp { position: absolute; right: 24px; top: 15px; font-size: var(--fs-small); line-height: 18px; color: var(--ink-soft); }
  .hp.won { color: #c4e08a; }
  .tag { position: absolute; left: 18px; top: 14px; width: 74px; height: 30px; box-sizing: border-box; border-radius: 15px; background: rgba(20, 16, 12, 0.42); border: 1px solid rgba(241, 231, 210, 0.3); font-size: var(--fs-body); line-height: 28px; text-align: center; }
  .t1 { left: 98px; width: 108px; }
  .t2 { top: 50px; width: 100px; border-color: var(--c); color: var(--c); }
  .t3 { left: 124px; top: 50px; width: 134px; border-color: #c4e08a; color: #c4e08a; }
  .num { position: absolute; left: 312px; width: 200px; bottom: 132px; text-align: center; font: 700 var(--size)/1 var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; color: var(--c); -webkit-text-stroke: 6px #1e1a14; paint-order: stroke fill; }
  .loot { position: absolute; left: 254px; width: 260px; top: 224px; display: flex; justify-content: center; }
  .loot > span { height: 26px; padding: 0 12px 0 10px; box-sizing: border-box; border-radius: 13px; background: rgba(20, 16, 12, 0.62); border: 1px solid rgba(242, 207, 102, 0.55); font-size: var(--fs-small); line-height: 24px; }
  .loot b { margin-right: 3px; color: #f2cf66; font-weight: 600; }
</style>
