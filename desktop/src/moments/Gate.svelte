<script>
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./Gate.css";

  const DEFAULTS = {};
  let props = $props();

class Component extends DCLogic {
  // A guardian at the gate. props: G (worked out by GatePage: the guardian, its rewards, the
  // round estimate and your gardener), A (challenge, close).
  constructor(props) { super(props); this.state = { pick: '' }; }
  renderVals() {
    const G = this.props.G || {}, A = this.props.A || {};
    const p = G.fighting ? 'fight' : this.state.pick;
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    return {
      rootCls: 'gg-arrive ' + (p === 'fight' ? 'gg-ready' : ''),
      heroWrap: p === 'fight' ? 'gg-ready' : '',
      heroFace: p === 'fight' ? 'hx-determined' : p === 'wait' ? 'hx-calm' : 'hx-alert',
      heroSvg: G.heroSvg || '', guardianSvg: G.guardianSvg || '',
      hp: Math.round(G.hp || 0), max: Math.round(G.max || 1), hpPct: Math.round(100 * (G.hp || 0) / Math.max(1, G.max || 1)),
      hpLabel: (G.name || 'Guardian') + ' health',
      kicker: (G.region || '').toUpperCase() + ' FULLY EXPLORED',
      title: G.title || '', hpLine: (G.family || '') + ' · ' + fmt(G.hp || 0) + (G.fighting ? ' of ' + fmt(G.max || 0) : '') + ' health',
      toText: 'To the ' + (G.next || ''), opens: 'Opens the ' + (G.next || ''),
      gains: G.gains || '', recipe: G.recipe || '', hasRecipe: !!G.recipe,
      mainLine: G.mainLine || '',
      shLine: p === 'fight' ? 'Go get it! I believe in you.' : p === 'wait' ? 'Good call. It is not going anywhere.' : 'Whoa, that is a big one. The ' + (G.next || 'next region') + ' is just past it!',
      challengeLabel: 'Challenge ' + (G.the || 'it'),
      choosing: !p, decided: !!p,
      challenge: () => { const err = A.challenge && A.challenge(); if (!err) this.setState({ pick: 'fight' }); },
      notYet: () => this.setState({ pick: 'wait' }),
      doneLine: G.fighting && G.siegeOn ? 'The fight is paused while a raider camps in your garden. Beat the raider first.'
        : p === 'fight' ? 'Fight on. Your next round hits it, and the damage shows here and on Home.' : 'It waits at the gate. Challenge it from the map whenever you like.',
      close: () => A.close && A.close()
    };
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-GuardianGate dc-root">
<div class="gg-root {v.rootCls}" style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">
<WorldBackdrop />

<svg aria-hidden="true" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" style="position: absolute; inset: 0; width: 100%; height: 100%">
<path d="M860 600 L860 470 M1060 600 L1060 470" stroke="#8A6A48" stroke-width="16" stroke-linecap="round"></path>
<path d="M860 470 L1060 470" stroke="#8A6A48" stroke-width="10" stroke-linecap="round"></path>
<path d="M850 462 l10 -14 l10 14 Z M1050 462 l10 -14 l10 14 Z" fill="#C9AE84" stroke="#2A2418" stroke-width="1.6"></path>
<path d="M860 600 L860 470 M1060 600 L1060 470 M860 470 L1060 470" stroke="#2A2418" stroke-width="1.6" fill="none" opacity="0.6"></path>
<path d="M872 510 H1048 M872 548 H1048 M872 586 H1048" stroke="#B89A6E" stroke-width="9" stroke-linecap="round"></path><path d="M872 586 L1048 510" stroke="#A88A5E" stroke-width="8" stroke-linecap="round"></path>
<path d="M904 504 V592 M960 504 V592 M1016 504 V592" stroke="#C9AE84" stroke-width="7" stroke-linecap="round"></path>
<path d="M780 640 V520" stroke="#8A6A48" stroke-width="7" stroke-linecap="round"></path>
<path d="M718 506 H836 L852 521 L836 536 H718 Z" fill="#E9DCBC" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path>
</svg>
<span style="position: absolute; left: 718px; top: 512px; width: 124px; text-align: center; font: 700 var(--fs-small) Figtree, sans-serif; color: #2A2418">{v.toText}</span>
<div class="gg-th" style="position: absolute; left: 842px; bottom: 126px"><svg aria-hidden="true" viewBox="0 0 200 260" width="236" height="307" style="overflow: visible">{@html v.guardianSvg}</svg></div>
<div style="position: absolute; left: 420px; bottom: 40px" class={v.heroWrap}><svg aria-hidden="true" viewBox="0 0 176 200" width="150" height="170" style="overflow: visible"><g transform="translate(14 -6)"><g class="hi-idle"><g class={v.heroFace}>{@html v.heroSvg}</g></g></g></svg></div>
<div style="position: absolute; left: 150px; bottom: 60px"><svg aria-hidden="true" viewBox="0 0 140 170" width="104" height="126" style="overflow: visible"><g class="shr sh-idle"><defs>
<filter id="wob-ggs" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-ggs" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-ggs"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-ggs)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
<g transform="translate(20 94)"><g class="p-larm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="#C4E08A"></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill="#9BC65E" opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke="#739F45" stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke="#739F45" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g><g transform="translate(120 94) scale(-1 1)"><g class="p-rarm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="#C4E08A"></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill="#9BC65E" opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke="#739F45" stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke="#739F45" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g>
<g class="p-sprout"><path d="M70 32 C70 21 72 13 78 5" stroke="#4F7A35" stroke-width="3.2" fill="none" stroke-linecap="round"></path>
<ellipse cx="86" cy="9" rx="8.5" ry="4.2" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(-25 86 9)"></ellipse>
<path d="M80 11 q5 -1.5 11 -4" stroke="#4F7A35" stroke-width="1.1" fill="none"></path>
<ellipse cx="64" cy="14" rx="7" ry="3.4" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(30 64 14)"></ellipse>
</g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#739F45"></path>
<g clip-path="url(#clip-ggs)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-ggs)"></path>
<g class="p-face"><g class="p-look"><g class="p-blink"><g class="p-eyesz">
<ellipse cx="55" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse><ellipse cx="85" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse>
<circle cx="57.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle><circle cx="87.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle>
<circle cx="53" cy="81.5" r="1.1" fill="#FBF3E2"></circle><circle cx="83" cy="81.5" r="1.1" fill="#FBF3E2"></circle>
</g></g><path class="p-ec" d="M49 79 q6 5 12 0 M79 79 q6 5 12 0" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-eh" d="M49 81 q6 -8 12 0 M79 81 q6 -8 12 0" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g><path class="p-bd" d="M47 65 l11 3.5 M93 65 l-11 3.5" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-br" d="M48 64 q6 -4 12 -1 M80 63 q6 -3 12 1" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path><ellipse cx="42" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><ellipse cx="98" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><path class="p-ms" d="M64 91 Q70 97.5 76 91" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><g class="p-mo"><path d="M63 90 Q70 102 77 90 Z" fill="#1E1A14" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path><path d="M66.5 96 Q70 93.5 73.5 96 Q70 99.5 66.5 96 Z" fill="#D9707A"></path></g><ellipse class="p-my" cx="70" cy="93" rx="3.6" ry="4.6" fill="#1E1A14"></ellipse><path class="p-mf" d="M66 93 q4 1.6 8 0" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>

</g><g class="p-pot">
<path d="M33 118 L107 118 L98.5 160 L41.5 160 Z" fill="#C46A40"></path>
<path d="M84 118 L107 118 L98.5 160 L80 160 Z" fill="#A9573A" opacity="0.75"></path>
<path d="M41 121 L50 121 L53 157 L46.5 157 Z" fill="#DC8C5F" opacity="0.7"></path>
<path d="M36 120 L104 120 L102.6 127 L37.4 127 Z" fill="#8E4A2F" opacity="0.45"></path>
<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5"></path>
<rect x="25" y="105" width="90" height="16" rx="6" fill="#D97F52"></rect>
<path d="M92 106 L109 106 Q115 106 115 112 L115 115 Q115 121 109 121 L92 121 Z" fill="#B9653F" opacity="0.6"></path>
<path d="M30 107.6 L100 107.6" stroke="#EDAE82" stroke-width="1.8" stroke-linecap="round"></path><g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="11.4" letter-spacing="0.5" text-anchor="middle" aria-hidden="true"><text x="70" y="119.5" fill="#FFD6B2">SHRUBERT</text><text x="70" y="117.9" fill="#4E2010" opacity="0.85">SHRUBERT</text><text x="70" y="118.7" fill="#7E351C">SHRUBERT</text></g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-ggs)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>

<div class="gg-bub" style="position: absolute; left: 96px; bottom: 236px; width: 300px; padding: 12px 16px; border-radius: 18px; background: #F6EEDC; color: #2A2418; border: 2px solid #2A2418; font-size: 16px; line-height: 1.4; box-shadow: 0 4px 0 rgba(20,17,12,0.25)">{v.shLine}<span aria-hidden="true" style="position: absolute; left: 60px; bottom: -12px; width: 20px; height: 20px; background: #F6EEDC; border-right: 2px solid #2A2418; border-bottom: 2px solid #2A2418; transform: rotate(45deg)"></span></div>
<section aria-label="Guardian" style="position: absolute; left: 50%; top: 28px; transform: translateX(-50%); width: 100%; max-width: 640px; display: flex; flex-direction: column; gap: 12px; padding: 20px 24px; border-radius: 22px; background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge); box-sizing: border-box">
  <div style="display: flex; justify-content: space-between; gap: 12px; align-items: baseline; flex-wrap: wrap">
    <div><span style="font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; color: #F2D98A">{v.kicker}</span>
    <h2 style="margin: 2px 0 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 28px">{v.title}</h2></div>
    <span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.hpLine}</span>
  </div>
  <div role="progressbar" aria-label={v.hpLabel} aria-valuemin="0" aria-valuemax={v.max} aria-valuenow={v.hp} style="height: 12px; border-radius: 999px; background: rgba(20,17,12,0.55); overflow: hidden"><div style="width: {v.hpPct}%; height: 100%; background: linear-gradient(90deg, #B475C0, #9A5BA8)"></div></div>
  <p style="margin: 0; font-size: var(--fs-body); line-height: 1.45">{v.mainLine}</p>
  <div style="display: flex; flex-wrap: wrap; gap: 6px; font-size: var(--fs-small)">
    <span style="padding: 4px 10px; border-radius: 999px; background: rgba(241,231,210,0.12)">{v.opens}</span>
    <span style="padding: 4px 10px; border-radius: 999px; background: rgba(241,231,210,0.12)">{v.gains}</span>
    <span style="padding: 4px 10px; border-radius: 999px; background: rgba(157,187,106,0.25)">Drops Uncommon or better</span>
    {#if v.hasRecipe}<span style="padding: 4px 10px; border-radius: 999px; background: rgba(241,231,210,0.12)">{v.recipe}</span>{/if}
  </div>
  {#if v.choosing}
    <div style="display: flex; gap: 8px; flex-wrap: wrap">
      <button type="button" class="gg-btn" onclick={v.challenge} style="height: 46px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">{v.challengeLabel}</button>
      <button type="button" class="gg-ghost" onclick={v.notYet} style="height: 46px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">Not yet</button>
    </div>
  {/if}
  {#if v.decided}<div role="status" style="display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: 12px; background: rgba(157,187,106,0.22); font-size: 14px; font-weight: 600">{v.doneLine}<button type="button" class="gg-ghost" onclick={v.close} style="margin-left: auto; flex: none; white-space: nowrap; height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer">Back to the map</button></div>{/if}
</section>
</div>
</div>
