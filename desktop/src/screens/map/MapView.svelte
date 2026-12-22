<script lang="ts">
  // Your map: the eight regions drawn as one old paper map, top-down, the way a picture book would.
  // A dotted trail winds from your cottage in the Meadow up into the mountains; regions you have
  // not opened are still under drifting fog; you stand on the trail as far as you have explored,
  // and the guardian waits at the gate on the way out. Click a region to read about it.
  // props: M (snapshot from MapPage), A (challenge, seenReveal, openGate), L (light of the hour).
  import { onDestroy } from "svelte";
  import type { Light } from "../../ui/daylight";

  let { M, A, L }: { M: any; A: any; L: Light } = $props();

  // ---------- geometry (map units, viewBox 860 x 660) ----------
  const P: [number, number][] = [[136, 500], [326, 520], [514, 486], [690, 508], [716, 276], [528, 214], [338, 240], [148, 150]];
  const BLOB = 88;
  type Pt = [number, number];
  const ext = (a: Pt, b: Pt): Pt => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const PX: Pt[] = [ext(P[0], P[1]), ...P, ext(P[7], P[6])];
  // the trail between region i and i+1, as a cubic bezier (Catmull-Rom through the centres)
  const seg = (i: number): [Pt, Pt, Pt, Pt] => {
    const p0 = PX[i], p1 = PX[i + 1], p2 = PX[i + 2], p3 = PX[i + 3];
    return [p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2];
  };
  const bez = (s: [Pt, Pt, Pt, Pt], t: number): Pt => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * s[0][k] + 3 * u * u * t * s[1][k] + 3 * u * t * t * s[2][k] + t * t * t * s[3][k]) as Pt;
  };
  const segD = (i: number) => { const s = seg(i); return `M${s[0]} C${s[1]} ${s[2]} ${s[3]}`; };
  const GATE_T = 0.58;

  // a soft, slightly wobbly round shape for a region's ground
  function wob(cx: number, cy: number, r: number, seed: number, n = 14) {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = 1 + 0.09 * Math.sin(seed * 3.1 + i * 1.7) + 0.05 * Math.cos(seed + i * 2.9);
      pts.push([cx + Math.cos(a) * r * k * 1.12, cy + Math.sin(a) * r * k * 0.86]);
    }
    let d = "";
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      d += i === 0 ? `M${m[0].toFixed(1)} ${m[1].toFixed(1)}` : "";
      const nx = pts[(i + 1) % n], nm: Pt = [(nx[0] + pts[(i + 2) % n][0]) / 2, (nx[1] + pts[(i + 2) % n][1]) / 2];
      d += ` Q${nx[0].toFixed(1)} ${nx[1].toFixed(1)} ${nm[0].toFixed(1)} ${nm[1].toFixed(1)}`;
    }
    return d + " Z";
  }
  const GROUND = ["#b4cc80", "#9cbd70", "#a6c47c", "#7f9f5c", "#cdbf95", "#aeb27a", "#e4eaea", "#c9c4b4"];
  // fog: a cluster of puffs over a region not yet opened
  const fogPuffs = (i: number) => Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI * 2 + i;
    const d = k === 0 ? 0 : BLOB * (0.55 + 0.12 * Math.sin(i * 5 + k * 2.3));
    return { x: P[i][0] + (k === 0 ? 0 : Math.cos(a) * d * 1.1), y: P[i][1] + (k === 0 ? 0 : Math.sin(a) * d * 0.8), r: k === 0 ? BLOB * 0.75 : BLOB * (0.42 + 0.08 * Math.cos(k * 1.9 + i)) };
  });
  // little scattered things inside a region, stable per region
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const scatter = (seed: number, n: number, rad = BLOB * 0.78) => Array.from({ length: n }, (_, k) => {
    const i = seed % 8, a = rnd(seed, k) * Math.PI * 2, d = Math.sqrt(rnd(seed, k + 50)) * rad;
    return [P[i][0] + Math.cos(a) * d * 1.08, P[i][1] + Math.sin(a) * d * 0.78] as Pt;
  });

  // ---------- state ----------
  let sel = $state<number | null>(null);
  let note = $state("");
  const cur = $derived(M.cur as number);
  $effect(() => { void cur; sel = null; note = ""; });
  const shown = $derived(sel ?? cur);
  const R = $derived(M.regions as any[]);
  const ready = $derived(M.gate === "ready");
  const fighting = $derived(M.gate === "fighting");
  const reveal = $derived(!!M.reveal && cur > 0);
  let revealT: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { if (reveal) { clearTimeout(revealT); revealT = setTimeout(() => A.seenReveal(), 3400); } });
  onDestroy(() => clearTimeout(revealT));

  const frac = $derived(Math.max(0, Math.min(1, M.explored / Math.max(0.01, R[Math.min(cur, 7)]?.hours ?? 1))));
  // where you stand: walking from the region's middle toward its gate as you explore
  const heroAt = $derived.by((): Pt => {
    if (cur >= 7) return [P[7][0] + 10, P[7][1] + 26];
    return bez(seg(cur), Math.max(0.04, (ready || fighting ? 0.9 : frac) * (GATE_T - 0.1)));
  });
  const gateAt = (i: number) => bez(seg(i), GATE_T);
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
  const hrs = (h: number) => { const x = Math.round(h * 10) / 10; return (x === Math.floor(x) ? String(x) : x.toFixed(1)) + " h"; };

  // ---------- the panel ----------
  const V = $derived.by(() => {
    const k = shown, r = R[k], isCur = k === cur, done = k < cur, locked = k > cur;
    const explored = isCur ? M.explored : done ? r.hours : 0;
    const left = Math.max(0, r.hours - M.explored);
    let status: string;
    if (reveal && isCur) status = `The ${r.name} is open! Explore it for ${hrs(r.hours)} of focus and its guardian appears at the far gate.`;
    else if (isCur && fighting) status = M.siegeOn ? `You are fighting ${the(r.guardian)}, paused while a raider camps in your garden. Beat the raider first.` : `You are fighting ${the(r.guardian)}. ${fmt(M.fightHp)} of ${fmt(r.hp)} health left. Every round hits it.`;
    else if (isCur && ready) status = `Fully explored. ${The(r.guardian)} is waiting at the gate${R[k + 1] ? ` to the ${R[k + 1].name}` : ""}. Fight it whenever you like.`;
    else if (isCur) status = `You are here. ${hrs(M.explored)} of ${hrs(r.hours)} explored. ${hrs(left)} more and ${the(r.guardian)} appears at the gate.`;
    else if (done) status = "Explored, and its guardian is beaten. Visit any time.";
    else status = `Opens when you beat ${the(R[k - 1].guardian)}. Then ${hrs(r.hours)} of focus to explore.`;
    const met = done || (isCur && (ready || fighting));
    return {
      tag: `Region ${k + 1} · ${r.tag}`, name: isCur && M.wild ? M.wild : r.name, status,
      bar: isCur || done, pct: Math.min(100, Math.round((100 * explored) / r.hours)),
      species: (locked ? `${r.species.length} new plants: ` : `${M.found[k]} of ${r.species.length} plants grown: `) + r.species.join(", "),
      gear: r.gear ? `New gear from its bosses: ${r.gear}` : "Its bosses drop the gear you already know, a little stronger",
      visitor: `New visitor: ${r.visitor.toLowerCase()}`,
      met, gSvg: met ? M.guardianSvgs[k] : "", gBox: M.guardianBoxes[k],
      gName: locked && k > cur + 1 ? "Not met yet" : r.guardian,
      gLine: `${r.family} · ${fmt(r.hp)} health${isCur && M.roundsText ? ` · ${M.roundsText}` : ""}`,
      gMech: done ? "Beaten." : r.mech,
      canChallenge: isCur && ready && !note,
    };
  });
  // "the Great Thistle", but "The Gale" already has its own
  const the = (n: string) => (/^the /i.test(n) ? n : `the ${n}`);
  const The = (n: string) => { const t = the(n); return t.charAt(0).toUpperCase() + t.slice(1); };
  function challenge() {
    const err = A.challenge();
    const r = R[cur];
    note = err ? `Could not start the fight: ${err}` : `Challenge accepted. Your next round hits ${the(r.guardian)}.${M.toolNote ? ` ${M.toolNote}` : ""}`;
  }
  const headLine = $derived(`${M.wild ? `Act ${M.act} · ${M.wild} · ` : cur < 4 ? "Act 1 · " : "Act 2 · "}${Math.min(8, cur + 1)} of 8 regions open · ${hrs(M.total).replace(" h", "")} focused hours`);
  const night = $derived(L.phase === "night" ? "brightness(0.78) sepia(0.15)" : L.phase === "dusk" ? "brightness(0.9) sepia(0.08)" : "brightness(1)");
</script>

<div class="map">
  <div class="sheet-wrap" style="--dim: {night}">
    <svg class="sheet" viewBox="0 0 860 660" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Map of the garden lands">
      <defs>
        <filter id="mv-paper" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="5" result="n"></feTurbulence>
          <feColorMatrix in="n" values="0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.24  0 0 0 0.16 0" result="g"></feColorMatrix>
          <feComposite in="g" in2="SourceGraphic" operator="in" result="gg"></feComposite>
          <feMerge><feMergeNode in="SourceGraphic"></feMergeNode><feMergeNode in="gg"></feMergeNode></feMerge>
        </filter>
        <filter id="mv-paint" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="2" result="n"></feTurbulence>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.5 0.5 0 0 0" result="m"></feColorMatrix>
          <feComposite in="SourceGraphic" in2="m" operator="arithmetic" k1="0.34" k2="0.84" k3="0" k4="0"></feComposite>
        </filter>
        <filter id="mv-wob"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="8"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="3"></feDisplacementMap></filter>
        <radialGradient id="mv-vig" cx="50%" cy="50%" r="70%"><stop offset="0.6" stop-color="#6b4f2c" stop-opacity="0"></stop><stop offset="1" stop-color="#6b4f2c" stop-opacity="0.32"></stop></radialGradient>
        <clipPath id="mv-clip"><path d="M14 18 Q220 8 430 16 T846 14 Q852 200 846 330 T848 642 Q640 652 430 644 T12 646 Q6 460 12 330 T14 18 Z"></path></clipPath>
      </defs>

      <!-- the paper sheet: deckled edge, grain, a soft vignette and the creases where it was folded -->
      <path d="M14 18 Q220 8 430 16 T846 14 Q852 200 846 330 T848 642 Q640 652 430 644 T12 646 Q6 460 12 330 T14 18 Z" fill="#1a140c" opacity="0.28" transform="translate(4 8)"></path>
      <g clip-path="url(#mv-clip)">
        <rect width="860" height="660" fill="#eadcb6" filter="url(#mv-paper)"></rect>

        <!-- the sea along the east, with wave marks -->
        <path d="M812 0 Q790 120 806 220 Q826 330 798 420 Q780 540 808 660 L860 660 L860 0 Z" fill="#a9c2bf" filter="url(#mv-paint)"></path>
        <g stroke="#6f8e8e" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.7">
          {#each [60, 150, 250, 350, 450, 560] as y, i}<path d="M{826 + (i % 2) * 8} {y} q5 -4 10 0 q5 4 10 0"></path>{/each}
        </g>
        <!-- old map marks: little hatched hills and grass ticks on the open paper -->
        <g stroke="#9b8156" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.55">
          {#each [[430, 400], [250, 420], [620, 410], [60, 330], [450, 110], [660, 120], [260, 110], [780, 620]] as [x, y]}<path d="M{x - 14} {y} q14 -14 28 0 M{x - 6} {y - 2} l3 -5 M{x + 2} {y - 4} l3 -5"></path>{/each}
          {#each Array.from({ length: 30 }, (_, k) => [40 + rnd(9, k) * 760, 30 + rnd(11, k) * 600]) as [x, y]}<path d="M{x} {y} l2 -5 M{x + 4} {y} l1 -4"></path>{/each}
        </g>

        <!-- the regions -->
        {#each P as [cx, cy], i}
          {@const locked = i > cur}
          <g class="region" class:locked filter="url(#mv-paint)">
            <path d={wob(cx, cy, BLOB, i)} fill={GROUND[i]}></path>
            <path d={wob(cx, cy, BLOB, i)} fill="none" stroke="#7d6644" stroke-width="1.4" stroke-dasharray="2 5" stroke-linecap="round" opacity="0.7"></path>
          </g>
          <g class="art" class:sketch={i > cur} aria-hidden="true">
            {#if i === 0}
              <!-- Meadow: your cottage, a fence and flowers -->
              {#each scatter(i, 34) as [x, y], k}<circle cx={x} cy={y} r="2.4" fill={["#e88aa8", "#f2d36a", "#fbf4e4", "#b48ad6"][k % 4]}></circle>{/each}
              <g transform="translate({cx - 34} {cy - 18})"><path d="M0 22 L0 6 L14 -6 L28 6 L28 22 Z" fill="#efe0c0" stroke="#3a2c1c" stroke-width="1.4" stroke-linejoin="round"></path><path d="M-4 8 L14 -9 L32 8" fill="none" stroke="#b8553a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path><rect x="10" y="12" width="7" height="10" fill="#7a5236"></rect></g>
              <path d="M{cx + 6} {cy + 30} h60 M{cx + 10} {cy + 25} v10 M{cx + 26} {cy + 25} v10 M{cx + 42} {cy + 25} v10 M{cx + 58} {cy + 25} v10" stroke="#7a5a3a" stroke-width="1.6" stroke-linecap="round"></path>
            {:else if i === 1}
              <!-- Orchard: rows of fruit trees -->
              {#each [-1, 0, 1] as rr}{#each [-1.5, -0.5, 0.5, 1.5] as c}
                {@const x = cx + c * 40 + (rr % 2 ? 12 : 0)}{@const y = cy + rr * 36}
                <ellipse cx={x + 2} cy={y + 13} rx="13" ry="4" fill="#3d4a2a" opacity="0.25"></ellipse>
                <circle cx={x} cy={y} r="14" fill="#5f8a45" stroke="#33421f" stroke-width="1.2"></circle><circle cx={x - 4} cy={y - 4} r="5" fill="#7fa95c"></circle>
                <circle cx={x + 5} cy={y + 3} r="2.2" fill="#c9483f"></circle><circle cx={x - 5} cy={y + 5} r="2.2" fill="#c9483f"></circle>
              {/each}{/each}
            {:else if i === 2}
              <!-- Pond: water, ripples and reeds -->
              <path d={wob(cx + 4, cy + 2, 50, 7, 10)} fill="#7fb0c4" stroke="#4f7a8c" stroke-width="1.4"></path>
              <path d="M{cx - 22} {cy - 6} q10 -5 20 0 M{cx + 6} {cy + 12} q8 -4 16 0" stroke="#d6ebf0" stroke-width="2" fill="none" stroke-linecap="round"></path>
              <ellipse cx={cx + 22} cy={cy - 14} rx="7" ry="4" fill="#6f9a52" stroke="#3a5a2a" stroke-width="1"></ellipse>
              {#each [[-62, 16], [-56, 26], [52, 30], [60, 22], [-10, 52]] as [dx, dy]}<path d="M{cx + dx} {cy + dy} v-16 M{cx + dx + 4} {cy + dy} v-12" stroke="#55703a" stroke-width="1.6" stroke-linecap="round"></path><ellipse cx={cx + dx} cy={cy + dy - 18} rx="2" ry="4" fill="#7a5236"></ellipse>{/each}
            {:else if i === 3}
              <!-- Bramble Wood: thick trees and thorny tangles -->
              {#each scatter(i, 22, BLOB * 0.72) as [x, y], k}<circle cx={x} cy={y} r={11 + (k % 3) * 3} fill={k % 2 ? "#4c6b3a" : "#577a40"} stroke="#2c3d20" stroke-width="1.1"></circle>{/each}
              <path d="M{cx - 50} {cy + 40} q12 -12 24 0 t24 0 t24 0 t24 0" stroke="#5a3a2a" stroke-width="1.8" fill="none"></path>
              {#each [-44, -20, 4, 28] as dx}<path d="M{cx + dx} {cy + 36} l-3 -4 M{cx + dx + 12} {cy + 44} l3 4" stroke="#5a3a2a" stroke-width="1.4" stroke-linecap="round"></path>{/each}
            {:else if i === 4}
              <!-- Cliffside: a cliff edge down to the sea, rocks and a gull -->
              <path d="M{cx + 30} {cy - 70} l-10 22 l12 18 l-14 20 l10 22 l-12 24 l8 26" stroke="#6e5c3c" stroke-width="2.2" fill="none" stroke-linejoin="round"></path>
              {#each [-56, -34, -12, 10, 32, 54] as dy}<path d="M{cx + 38} {cy + dy} l12 4" stroke="#6e5c3c" stroke-width="1.4" stroke-linecap="round"></path>{/each}
              {#each [[-40, -20], [-18, 18], [-52, 30], [0, -44]] as [dx, dy]}<ellipse cx={cx + dx} cy={cy + dy} rx="10" ry="6" fill="#b0a688" stroke="#5e5238" stroke-width="1.1"></ellipse>{/each}
              <path d="M{cx - 20} {cy - 6} q5 -5 10 0 q5 -5 10 0" stroke="#3a2c1c" stroke-width="1.4" fill="none" stroke-linecap="round"></path>
            {:else if i === 5}
              <!-- Marsh: pools and reed clumps -->
              {#each scatter(i, 6, BLOB * 0.6) as [x, y], k}<ellipse cx={x} cy={y} rx={14 + (k % 3) * 5} ry={6 + (k % 2) * 3} fill="#8fb0a8" stroke="#5e7e76" stroke-width="1"></ellipse>{/each}
              {#each scatter(i + 16, 14, BLOB * 0.75) as [x, y]}<path d="M{x} {y} l-3 -12 M{x} {y} l0 -14 M{x} {y} l3 -11" stroke="#6b7a3a" stroke-width="1.4" stroke-linecap="round"></path>{/each}
            {:else if i === 6}
              <!-- Winter Hollow: snowy pines -->
              {#each scatter(i, 13, BLOB * 0.7) as [x, y]}
                <path d="M{x} {y - 22} L{x + 11} {y} L{x - 11} {y} Z" fill="#4f7060" stroke="#2a3c32" stroke-width="1.1" stroke-linejoin="round"></path>
                <path d="M{x} {y - 22} L{x + 5} {y - 12} L{x - 5} {y - 12} Z" fill="#fbfbf6"></path>
              {/each}
              {#each scatter(i + 40, 18) as [x, y]}<circle cx={x} cy={y} r="1.6" fill="#fff"></circle>{/each}
            {:else}
              <!-- Mountain Greenhouse: snow-capped peaks and a glasshouse -->
              {#each [[-50, 10, 46], [0, -6, 60], [48, 14, 40]] as [dx, dy, h]}
                <path d="M{cx + dx - h * 0.8} {cy + dy + 30} L{cx + dx} {cy + dy + 30 - h} L{cx + dx + h * 0.8} {cy + dy + 30} Z" fill="#9a948a" stroke="#4a443a" stroke-width="1.4" stroke-linejoin="round"></path>
                <path d="M{cx + dx - h * 0.26} {cy + dy + 30 - h * 0.68} L{cx + dx} {cy + dy + 30 - h} L{cx + dx + h * 0.26} {cy + dy + 30 - h * 0.68} l-6 5 l-6 -4 l-6 5 Z" fill="#fbfbf6"></path>
                <path d="M{cx + dx + 4} {cy + dy + 30 - h * 0.6} l{h * 0.3} {h * 0.5}" stroke="#6e685e" stroke-width="1.2"></path>
              {/each}
              <g transform="translate({cx + 22} {cy + 44})"><path d="M0 14 V2 L12 -6 L24 2 V14 Z" fill="#e3efe6" stroke="#3a4a3e" stroke-width="1.3" stroke-linejoin="round"></path><path d="M8 -3 V14 M16 -3 V14 M0 7 H24" stroke="#3a4a3e" stroke-width="1"></path></g>
            {/if}
          </g>
        {/each}

        <!-- the trail: faint dots all the way, darker dots where you have walked -->
        {#each Array.from({ length: 7 }) as _, i}
          <path d={segD(i)} fill="none" stroke="#8a6a44" stroke-width="4" stroke-dasharray="0.1 10" stroke-linecap="round" opacity="0.55"></path>
          {#if i < cur}<path d={segD(i)} fill="none" stroke="#a0462c" stroke-width="4.6" stroke-dasharray="0.1 10" stroke-linecap="round"></path>{/if}
          {#if i === cur}<path d={segD(i)} pathLength="100" fill="none" stroke="#a0462c" stroke-width="4.6" stroke-dasharray="0.1 10" stroke-linecap="round" mask="url(#mv-walk)"></path>{/if}
        {/each}
        {#if cur < 7}
          <mask id="mv-walk"><path d={segD(cur)} pathLength="1" fill="none" stroke="#fff" stroke-width="10" stroke-dasharray="{Math.max(0.03, (ready || fighting ? 0.9 : frac) * (GATE_T - 0.1))} 2"></path></mask>
        {/if}

        <!-- fog over the lands not opened yet; the art shows through, faint, like an unfinished sketch -->
        {#each P as _, i}
          {@const locked = i > cur}
          {#if locked}
            <g class="fog" class:near={i === cur + 1} aria-hidden="true">
              <g fill="#8a7656">{#each fogPuffs(i) as f}<circle cx={f.x} cy={f.y} r={f.r + 1.6}></circle>{/each}</g>
              <g fill="#efe4c6">{#each fogPuffs(i) as f}<circle cx={f.x} cy={f.y} r={f.r}></circle>{/each}</g>
              <g stroke="#b9a57e" stroke-width="1.3" fill="none" stroke-linecap="round">{#each fogPuffs(i).slice(1, 6) as f}<path d="M{f.x - f.r * 0.5} {f.y + f.r * 0.2} q{f.r * 0.5} {-f.r * 0.25} {f.r}  0"></path>{/each}</g>
            </g>
          {:else if reveal && i === cur}
            <g class="fog clearing" aria-hidden="true">
              <g fill="#8a7656">{#each fogPuffs(i) as f}<circle cx={f.x} cy={f.y} r={f.r + 1.6}></circle>{/each}</g>
              <g fill="#efe4c6">{#each fogPuffs(i) as f}<circle cx={f.x} cy={f.y} r={f.r}></circle>{/each}</g>
            </g>
          {/if}
        {/each}

        <!-- gates on the trail between regions; the next one has its guardian -->
        {#each Array.from({ length: 7 }) as _, i}
          {@const [gx, gy] = gateAt(i)}
          <g transform="translate({gx} {gy})" class="gate" class:passed={i < cur} aria-hidden="true">
            <path d="M-10 6 V-8 M10 6 V-8" stroke="#5a3e26" stroke-width="3" stroke-linecap="round"></path>
            <path d={i < cur ? "M-10 -4 L-2 -10 M-10 2 L-2 -4" : "M-10 -4 H10 M-10 2 H10 M-6 -4 L6 2"} stroke="#8a6a44" stroke-width="2" stroke-linecap="round"></path>
          </g>
        {/each}

        <!-- the compass -->
        <g transform="translate(722 92)" aria-hidden="true" opacity="0.85">
          <circle r="26" fill="none" stroke="#7d6644" stroke-width="1.2"></circle><circle r="20" fill="none" stroke="#7d6644" stroke-width="0.8" stroke-dasharray="1 3"></circle>
          <path d="M0 -30 L6 0 L0 30 L-6 0 Z" fill="#efe4c6" stroke="#5a442a" stroke-width="1.2"></path><path d="M0 -30 L6 0 L-6 0 Z" fill="#b8553a"></path>
          <path d="M-30 0 L0 5 L30 0 L0 -5 Z" fill="#efe4c6" stroke="#5a442a" stroke-width="1" opacity="0.8"></path>
          <text y="-36" text-anchor="middle" class="nlab">N</text>
        </g>

        <!-- creases and vignette -->
        <g aria-hidden="true">
          <rect x="285" y="0" width="3" height="660" fill="#fff8e6" opacity="0.32"></rect><rect x="288" y="0" width="2" height="660" fill="#6b4f2c" opacity="0.1"></rect>
          <rect x="572" y="0" width="3" height="660" fill="#fff8e6" opacity="0.32"></rect><rect x="575" y="0" width="2" height="660" fill="#6b4f2c" opacity="0.1"></rect>
          <rect x="0" y="329" width="860" height="3" fill="#fff8e6" opacity="0.3"></rect><rect x="0" y="332" width="860" height="2" fill="#6b4f2c" opacity="0.1"></rect>
          <rect width="860" height="660" fill="url(#mv-vig)"></rect>
        </g>
      </g>

      <!-- labels and hit areas (above the creases so they stay crisp and clickable) -->
      {#each P as [cx, cy], i}
        {@const r = R[i]}
        {@const w = Math.max(84, r.name.length * 8.4 + 26)}
        {@const ly = cy + BLOB * 0.86 + 4}
        <g class="pick" role="button" tabindex="0" aria-pressed={shown === i}
          aria-label="{r.name}{i < cur ? ', explored' : i === cur ? ', you are here' : ', not open yet'}"
          onclick={() => { sel = i; note = ""; }}
          onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; note = ""; } }}>
          <ellipse cx={cx} cy={cy} rx={BLOB * 1.1} ry={BLOB * 0.9} fill="transparent"></ellipse>
          {#if shown === i}<ellipse class="ring" cx={cx} cy={cy} rx={BLOB * 1.18} ry={BLOB * 0.96} fill="none" stroke="#a0462c" stroke-width="2.2" stroke-dasharray="7 6"></ellipse>{/if}
          <g transform="translate({cx} {ly})">
            <path d="M{-w / 2 - 10} -11 L{-w / 2} -11 L{-w / 2} 11 L{-w / 2 - 10} 11 L{-w / 2 - 5} 0 Z M{w / 2 + 10} -11 L{w / 2} -11 L{w / 2} 11 L{w / 2 + 10} 11 L{w / 2 + 5} 0 Z" fill={i === cur ? "#8a3f26" : "#c9b48a"} stroke="#5a442a" stroke-width="1.1" stroke-linejoin="round"></path>
            <rect x={-w / 2} y="-12" width={w} height="24" rx="2" fill={i === cur ? "#a34e2b" : i < cur ? "#f3e8cc" : "#e2d4b2"} stroke="#5a442a" stroke-width="1.2"></rect>
            <text y="5" text-anchor="middle" class="rlab" class:on={i === cur} class:off={i > cur}>{i === cur && M.wild ? M.wild : r.name}</text>
          </g>
        </g>
      {/each}

      <!-- the guardian at the gate, once it is there -->
      {#if cur < 7 && (ready || fighting) && !M.wild}
        {@const [gx, gy] = gateAt(cur)}
        <g class="pick guardian" class:ready role="button" tabindex="0" aria-label="Guardian at the gate: {R[cur].guardian}" transform="translate({gx + 8} {gy - 34})"
          onclick={() => { sel = cur; A.openGate?.(); }} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = cur; A.openGate?.(); } }}>
          <path d="M-26 -26 H26 V22 H6 L0 32 L-6 22 H-26 Z" fill="#f3e8cc" stroke="#5a442a" stroke-width="1.4" stroke-linejoin="round"></path>
          <svg x="-24" y="-24" width="48" height="44" viewBox={M.guardianBox}>{@html M.guardianSvg}</svg>
        </g>
      {/if}

      <!-- you, on the trail -->
      <g class="me" class:hop={reveal} transform="translate({heroAt[0]} {heroAt[1]})" aria-hidden="true">
        <ellipse cx="0" cy="2" rx="14" ry="4" fill="#1a140c" opacity="0.3"></ellipse>
        <svg x="-22" y="-50" width="44" height="50" viewBox="0 0 176 200">{@html M.heroSvg}</svg>
      </g>
    </svg>

    {#if reveal}
      <div class="opened panel" role="status">
        <span class="eyebrow">{(R[cur - 1]?.guardian ?? "") + " beaten"}</span>
        <b>The way to the {R[cur].name} is open</b>
        <span>{M.dropName ? `It dropped ${M.dropName}. Equip it from Hero, Gear.` : "The fog is lifting."}</span>
      </div>
    {/if}
  </div>

  <aside class="side panel" aria-label="Region details">
    <header>
      <h1>Your map</h1>
      <p>{headLine}</p>
    </header>
    <div class="part">
      <span class="eyebrow">{V.tag}</span>
      <h2>{V.name}</h2>
      <p class="status">{V.status}</p>
      {#if V.bar}<div class="bar" role="progressbar" aria-label="Explored" aria-valuemin="0" aria-valuemax="100" aria-valuenow={V.pct}><div style="width: {V.pct}%"></div></div>{/if}
      <ul class="facts">
        <li><span class="ico" aria-hidden="true">✿</span>{V.species}</li>
        <li><span class="ico" aria-hidden="true">⚒</span>{V.gear}</li>
        <li><span class="ico" aria-hidden="true">♥</span>{V.visitor}</li>
      </ul>
    </div>
    <div class="part guard">
      <div class="g-pic" aria-hidden="true">{#if V.met}<svg viewBox={V.gBox} width="54" height="46">{@html V.gSvg}</svg>{:else}<span>?</span>{/if}</div>
      <div class="g-txt">
        <span class="eyebrow gold">Guardian at the gate</span>
        <b>{V.gName}</b>
        <small>{V.gLine}</small>
        <small class="mech">{V.gMech}</small>
      </div>
    </div>
    {#if V.canChallenge}
      <div class="acts">
        <button type="button" class="chip-btn go" onclick={challenge}>Challenge {the(R[cur].guardian)}</button>
        <button type="button" class="ghost-btn" onclick={() => (note = "No rush. It waits at the gate, and your garden keeps growing meanwhile.")}>Not yet</button>
      </div>
    {/if}
    {#if note}<p class="note" role="status">{note}</p>{/if}
    {#if M.ascendReady || M.ascensions}
      <div class="part asc">
        <span class="eyebrow gold">{M.ascendReady ? "Act finished" : `Ascended ${M.ascensions} ${M.ascensions === 1 ? "time" : "times"}`}</span>
        <p class="status">{M.ascendReady ? "You can Ascend: start your level again for a Legacy perk you keep for good. Your garden and gear stay." : M.peakLevel > M.level ? `Triple XP until you pass level ${M.peakLevel}. Bosses are Heroic.` : "Bosses are Heroic: each has one extra rule."}</p>
        <button type="button" class={M.ascendReady ? "chip-btn go" : "ghost-btn"} onclick={() => A.openAscend?.()}>{M.ascendReady ? "Ascend" : "Legacy perks"}</button>
      </div>
    {/if}
  </aside>
</div>

<style>
  .map { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .sheet-wrap { position: absolute; left: 20px; top: 84px; right: 400px; bottom: 14px; }
  .sheet { width: 100%; height: 100%; display: block; filter: var(--dim); }
  .region { transition: opacity 400ms; }
  .fog { transition: opacity 600ms; }
  .fog { opacity: 0.62; }
  .fog.near { opacity: 0.45; }
  .art.sketch, .region.locked { filter: grayscale(0.85) sepia(0.35); opacity: 0.7; }
  .fog.clearing { animation: clear 2.6s 0.5s ease-out forwards; }
  @keyframes clear { to { opacity: 0; transform: translateY(-8px); } }
  .pick { cursor: pointer; outline: none; }
  .pick:focus-visible ellipse:first-child { stroke: #e3b341; stroke-width: 3; }
  .pick:hover .rlab { text-decoration: underline; }
  .ring { animation: march 8s linear infinite; }
  @keyframes march { to { stroke-dashoffset: -130; } }
  .rlab { font: italic 600 14px var(--font-display); fill: #3a2c1c; font-variation-settings: "SOFT" 100; }
  .rlab.on { fill: #fffaf0; }
  .rlab.off { fill: #3a2c18; }
  .nlab { font: 700 var(--fs-small) var(--font-display); fill: #3a2c18; }
  .gate.passed { opacity: 0.6; }
  .guardian { animation: bob 2.4s ease-in-out infinite; }
  .guardian:focus-visible path { stroke: #e3b341; stroke-width: 3; }
  @keyframes bob { 50% { translate: 0 -3px; } }
  .me.hop { animation: hop 0.5s 2.6s ease-out 2; }
  @keyframes hop { 50% { translate: 0 -8px; } }
  .opened { position: absolute; left: 50%; top: 16px; translate: -50% 0; display: flex; flex-direction: column; gap: 2px; padding: 12px 18px; border-radius: 16px; text-align: center; animation: drop 3.4s ease forwards; }
  .opened b { font: 600 18px var(--font-display); font-variation-settings: "SOFT" 100; }
  .opened span:last-child { font-size: var(--fs-small); color: var(--ink-soft); }
  @keyframes drop { 0% { opacity: 0; translate: -50% -8px; } 10%, 85% { opacity: 1; translate: -50% 0; } 100% { opacity: 0; } }
  .side { position: absolute; right: 28px; top: 88px; width: 352px; max-height: calc(100% - 108px); box-sizing: border-box; overflow-y: auto; display: flex; flex-direction: column; padding: 16px 18px; border-radius: 22px; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  header h1 { margin: 0; font: 600 28px/1.1 var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 2px 0 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .part { display: flex; flex-direction: column; gap: 8px; padding-top: 14px; margin-top: 14px; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .eyebrow { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow.gold { color: #f2c46a; }
  h2 { margin: 0; font: 600 24px/1.15 var(--font-display); font-variation-settings: "SOFT" 100; }
  .status { margin: 0; font-size: 14px; line-height: 1.45; }
  .bar { height: 8px; border-radius: 999px; background: rgba(12, 10, 8, 0.4); overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; background: #9dbb6a; }
  .facts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: var(--fs-small); line-height: 1.4; }
  .facts li { display: flex; gap: 8px; }
  .ico { flex: none; width: 16px; color: #e8a0b4; }
  .guard { flex-direction: row; align-items: flex-start; gap: 12px; }
  .g-pic { flex: none; width: 60px; height: 54px; border-radius: 12px; background: rgba(12, 10, 8, 0.26); display: grid; place-items: center; font: 600 22px var(--font-display); color: var(--ink-soft); }
  .g-txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .g-txt b { font-size: 16px; }
  .g-txt small { font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.4; }
  .acts { display: flex; gap: 8px; margin-top: 14px; }
  .asc { gap: 8px; }
  .asc button { align-self: flex-start; height: 38px; padding: 0 18px; font-size: 14px; }
  .go { flex: 1; background: var(--cta); color: #f6eedc; box-shadow: 0 3px 0 var(--cta-shadow); }
  .note { margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; background: rgba(157, 187, 106, 0.18); font-size: var(--fs-small); }
  @media (prefers-reduced-motion: reduce) { .ring, .guardian, .me.hop, .fog.clearing { animation: none; } .fog.clearing { opacity: 0; } .opened { animation: none; } }
</style>
