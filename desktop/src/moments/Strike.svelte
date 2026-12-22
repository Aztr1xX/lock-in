<script>
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./Strike.css";
  import { fit } from "../lib/fit";

  const DEFAULTS = {"grade": "clean", "raider": "slug", "tool": "trowel", "finishing": false, "shrubert": true};
  let props = $props();

class Component extends DCLogic {
  // The hero strike after a round (charged strike B). props: S (the strike, worked out by
  // AfterRound), onnext. Click or Space skips to the end frame; a second press moves on.
  constructor(props) {
    super(props);
    this.state = { skipped: false };
  }
  componentDidMount() {
    this.onKey = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.press(); } };
    window.addEventListener('keydown', this.onKey);
    // the strike plays once (3.2 s, see Strike.css), still moving when it hands over
    this.nextTimer = setTimeout(() => this.props.onnext && this.props.onnext(), 3200);
  }
  componentWillUnmount() { window.removeEventListener('keydown', this.onKey); clearTimeout(this.nextTimer); }
  press() {
    if (!this.state.skipped) {
      this.setState({ skipped: true });
      clearTimeout(this.nextTimer);
      this.nextTimer = setTimeout(() => this.props.onnext && this.props.onnext(), 1500);
    } else if (this.props.onnext) this.props.onnext();
  }
  renderVals() {
    const S = this.props.S || {}, s = this.state;
    const G = { clean: ['Clean', '#F2CF66', '#9DBB6A', '60px'], good: ['Good', '#EBDDB4', '#D9C27A', '54px'] };
    const g = G[S.grade] || G.clean, plain = S.word === 'Round done';
    const max = Math.max(1, S.max || 1);
    const tool = S.tool || 'trowel';
    const r = S.raider || 'slug';
    const fin = !!S.beaten;
    const ended = s.skipped;
    return {
      skCls: 'sk-root sk-' + (G[S.grade] ? S.grade : 'clean') + (fin ? ' sk-fin' : ' sk-hit') + ' sk-t-' + tool + ' sk-r-' + r +
        (S.bonus ? ' sk-bonus' : '') + (s.skipped ? ' sk-skipped' : ''),
      skNum: String(S.dmg || 0), skNumFill: g[1], skNumSize: g[3], skChip: (plain ? '' : g[0] + ' ') + '×' + (S.mult || 1), skChipFill: g[2],
      skF0: ((S.before || 0) / max).toFixed(3), skF1: ((S.after || 0) / max).toFixed(3),
      skHp0: Math.round(S.before || 0) + ' / ' + Math.round(max), skHp1: Math.round(S.after || 0) + ' / ' + Math.round(max),
      skName: S.name || '', skFinText: 'Beaten', skLoot: S.loot || 'A loot pouch',
      skMin: (S.minutes || 0) + ' min', skPow: '× ' + (S.power || '10') + ' power', skMul: '×' + (S.mult || 1) + (plain ? '' : ' ' + g[0]), skBonus: S.bonus || '',
      skG1: '#86995A', skG2: '#688246', skShr: S.shrubert !== false,
      skShrBody: '#9BC65E', skShrShade: '#739F45', skShrHi: '#C4E08A',
      heroSvg: S.heroSvg || '', raiderSvg: S.raiderSvg || '',
      title: S.title || 'Round done',
      hint: ended ? 'Click or press Space to carry on' : 'Click or press Space to skip',
      skAria: 'Your gardener strikes ' + (S.the || 'the pest') + ' for ' + (S.dmg || 0) + ' damage' + (fin ? ' and beats it.' : '.') + ' Click or press Space to ' + (ended ? 'carry on.' : 'skip.'),
      skip: () => this.press()
    };
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-Strike dc-root">
<div style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">
<WorldBackdrop />

<div style="position: relative; height: 100%; min-height: 800px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px">
<span style="font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: var(--fs-display); color: #F1E7D2; text-shadow: 0 1px 12px rgba(0,0,0,0.35)">{v.title}</span>
<button type="button" class="sk-skip" onclick={v.skip} aria-label={v.skAria} style="position: relative; width: 780px; height: 390px; cursor: pointer; flex: 0 0 auto; padding: 0; overflow: hidden; border-radius: 34px; border: 1px solid rgba(241,231,210,0.24); background: var(--paper-panel); backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); cursor: pointer; display: block">
<div class={v.skCls} style="position: absolute; left: 0; top: 0; width: 520px; height: 260px; transform: scale(1.5); transform-origin: 0 0"><div class="sk-box" style="position: relative; width: 520px; height: 260px">
<svg class="sk-svg" viewBox="0 0 520 260" width="520" height="260" aria-hidden="true" style="position: absolute; inset: 0; display: block; overflow: visible">
<defs><clipPath id="ob-clip"><rect x="0" y="0" width="520" height="260" rx="22"></rect></clipPath>
<radialGradient id="ob-glow"><stop offset="0" stop-color="#F2D27A" stop-opacity="0.9"></stop><stop offset="1" stop-color="#F2D27A" stop-opacity="0"></stop></radialGradient></defs>
<g class="sk-shake sk-anim">
<g clip-path="url(#ob-clip)">
<path d="M-10 216 C110 204 390 202 530 214 L530 270 L-10 270 Z" fill={v.skG1}></path>
<path d="M-10 232 C140 224 380 224 530 234 L530 270 L-10 270 Z" fill={v.skG2}></path>
<g fill="none" stroke="#2A2418" stroke-width="1.4" stroke-linecap="round" opacity="0.35"><path d="M60 222 l3 -7 l3 7 M470 220 l3 -6 l3 6 M300 238 l2 -6 l3 6"></path></g>
</g>
<rect x="304" y="39" width="192" height="10" rx="5" fill="rgba(241,231,210,0.16)"></rect>
<g style="--f0: {v.skF0}; --f1: {v.skF1}">
<rect class="sk-bar0 sk-anim" x="304" y="39" width="192" height="10" rx="5" fill="#E9C25A"></rect>
<rect class="sk-bar1 sk-anim" x="304" y="39" width="192" height="10" rx="5" fill="#D9705A"></rect>
</g>
<rect x="304" y="39" width="192" height="10" rx="5" fill="none" stroke="rgba(20,16,12,0.5)" stroke-width="1"></rect>
<g class="sk-rwrap sk-anim">
<g transform="translate(338 126) scale(0.85)">
<g class="sk-rbody sk-anim">{@html v.raiderSvg}</g>
</g></g>
<g class="sk-starpos"><g class="sk-star sk-star0 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.3" stroke-linejoin="round"></path></g><g class="sk-star sk-star1 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.3" stroke-linejoin="round"></path></g><g class="sk-star sk-star2 sk-anim"><path transform="scale(1.8)" d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.3" stroke-linejoin="round"></path></g></g>
<g class="sk-pouch sk-anim"><g transform="translate(414 213)"><g class="sk-pouchb sk-anim">
<ellipse cx="0" cy="0" rx="20" ry="3.5" fill="#14110C" opacity="0.25"></ellipse>
<path d="M-17 -2 C-21 -14 -14 -26 -7 -29 L7 -29 C14 -26 21 -14 17 -2 C10 1 -10 1 -17 -2 Z" fill="#C9A66B" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
<path d="M-12 -6 C-14 -14 -10 -22 -4 -25" stroke="#E0C48E" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.8"></path>
<path d="M-8 -29 C-12 -34 -8 -38 -4 -35 L0 -31 L4 -35 C8 -38 12 -34 8 -29 Z" fill="#B8925A" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path>
<path d="M-9 -28 Q0 -25 9 -28" stroke="#8C3F33" stroke-width="2.6" fill="none" stroke-linecap="round"></path>
<path d="M6 -27 L16 -18" stroke="#2A2418" stroke-width="1.2"></path>
<g transform="translate(18 -16) rotate(12)"><path d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 6.5 L0 3.5 L-4.5 6.5 L-3 1.5 L-7 -2 L-2 -2 Z" fill="#F2CF66" stroke="#2A2418" stroke-width="1.4" stroke-linejoin="round"></path></g>
</g></g></g>
<g transform="translate(414 186)"><g class="sk-leaf sk-leaf0 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#86A259" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf1 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#A6C96A" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf2 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#7FA54C" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf3 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#86A259" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf4 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#A6C96A" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g><g class="sk-leaf sk-leaf5 sk-anim"><path d="M-7 0 C-3 -5 4 -5 8 0 C4 5 -3 5 -7 0 Z" fill="#7FA54C" stroke="#2A2418" stroke-width="1.3"></path><path d="M-6 0 L6 0" stroke="#5E7E43" stroke-width="1"></path></g></g>
<g class="sk-cloud sk-anim"><g fill="#EFE5CF" stroke="#2A2418" stroke-width="2"><circle cx="388" cy="196" r="16"></circle><circle cx="404" cy="176" r="20"></circle><circle cx="430" cy="172" r="18"></circle>
<circle cx="446" cy="192" r="16"></circle><circle cx="420" cy="202" r="18"></circle></g>
<g fill="#EFE5CF"><circle cx="414" cy="188" r="20"></circle></g>
<path d="M398 176 q6 -6 12 -2 M430 166 q6 -2 8 4" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>
{#if v.skShr}<g transform="translate(24 122) scale(0.52)"><g class="shr"><defs>
<filter id="wob-obs" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-obs" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-obs"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-obs)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig sk-anim"><g class="p-body">
<g transform="translate(20 94)"><g class="p-larm sk-anim"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill={v.skShrHi}></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill={v.skShrBody} opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke={v.skShrShade} stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke={v.skShrShade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g><g transform="translate(120 94) scale(-1 1)"><g class="p-rarm sk-anim"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill={v.skShrHi}></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill={v.skShrBody} opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke={v.skShrShade} stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke={v.skShrShade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g>
<g class="p-sprout"><path d="M70 32 C70 21 72 13 78 5" stroke="#4F7A35" stroke-width="3.2" fill="none" stroke-linecap="round"></path>
<ellipse cx="86" cy="9" rx="8.5" ry="4.2" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(-25 86 9)"></ellipse>
<path d="M80 11 q5 -1.5 11 -4" stroke="#4F7A35" stroke-width="1.1" fill="none"></path>
<ellipse cx="64" cy="14" rx="7" ry="3.4" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(30 64 14)"></ellipse>
</g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill={v.skShrShade}></path>
<g clip-path="url(#clip-obs)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill={v.skShrBody} transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill={v.skShrHi} opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill={v.skShrHi}><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke={v.skShrShade} stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-obs)"></path>
<g class="p-face"><g class="p-look"><g class="p-blink sk-anim"><g class="p-eyesz">
<ellipse cx="55" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse><ellipse cx="85" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse>
<circle cx="57.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle><circle cx="87.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle>
<circle cx="53" cy="81.5" r="1.1" fill="#FBF3E2"></circle><circle cx="83" cy="81.5" r="1.1" fill="#FBF3E2"></circle>
</g></g><path class="p-ec" d="M49 79 q6 5 12 0 M79 79 q6 5 12 0" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-eh sk-anim" d="M49 81 q6 -8 12 0 M79 81 q6 -8 12 0" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g><path class="p-bd" d="M47 65 l11 3.5 M93 65 l-11 3.5" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-br" d="M48 64 q6 -4 12 -1 M80 63 q6 -3 12 1" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path><ellipse cx="42" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><ellipse cx="98" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><path class="p-ms sk-anim" d="M64 91 Q70 97.5 76 91" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><g class="p-mo sk-anim"><path d="M63 90 Q70 102 77 90 Z" fill="#1E1A14" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path><path d="M66.5 96 Q70 93.5 73.5 96 Q70 99.5 66.5 96 Z" fill="#D9707A"></path></g><ellipse class="p-my" cx="70" cy="93" rx="3.6" ry="4.6" fill="#1E1A14"></ellipse><path class="p-mf" d="M66 93 q4 1.6 8 0" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>

</g><g class="p-pot">
<path d="M33 118 L107 118 L98.5 160 L41.5 160 Z" fill="#C46A40"></path>
<path d="M84 118 L107 118 L98.5 160 L80 160 Z" fill="#A9573A" opacity="0.75"></path>
<path d="M41 121 L50 121 L53 157 L46.5 157 Z" fill="#DC8C5F" opacity="0.7"></path>
<path d="M36 120 L104 120 L102.6 127 L37.4 127 Z" fill="#8E4A2F" opacity="0.45"></path>
<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5"></path>
<rect x="25" y="105" width="90" height="16" rx="6" fill="#D97F52"></rect>
<path d="M92 106 L109 106 Q115 106 115 112 L115 115 Q115 121 109 121 L92 121 Z" fill="#B9653F" opacity="0.6"></path>
<path d="M30 107.6 L100 107.6" stroke="#EDAE82" stroke-width="1.8" stroke-linecap="round"></path><g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="11.4" letter-spacing="0.5" text-anchor="middle" aria-hidden="true"><text x="70" y="119.5" fill="#FFD6B2">SHRUBERT</text><text x="70" y="117.9" fill="#4E2010" opacity="0.85">SHRUBERT</text><text x="70" y="118.7" fill="#7E351C">SHRUBERT</text></g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-obs)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></g>{/if}
<g class="sk-hmove sk-anim"><g transform="translate(116 52) scale(0.8)">{@html v.heroSvg}</g></g>
<path class="sk-swoosh sk-sw-trowel sk-anim" d="M220 84 A86 86 0 0 1 344 186" fill="none" stroke="#F1E7D2" stroke-width="7" stroke-linecap="round" stroke-dasharray="260"></path>
<path class="sk-swoosh sk-sw-hoe sk-anim" d="M200 58 A112 112 0 0 1 330 204" fill="none" stroke="#F1E7D2" stroke-width="8" stroke-linecap="round" stroke-dasharray="260"></path>
<g class="sk-swoosh sk-sw-shears sk-anim" stroke="#F1E7D2" stroke-linecap="round" stroke-dasharray="260" fill="none"><path d="M232 158 L330 158" stroke-width="5"></path><path d="M246 146 L316 147" stroke-width="3"></path><path d="M246 170 L316 169" stroke-width="3"></path></g>
<g class="sk-water sk-anim" fill="none" stroke-linecap="round" stroke-dasharray="200 400"><path d="M252 182 Q300 112 356 160" stroke="#2A2418" stroke-width="11"></path><path d="M252 182 Q300 112 356 160" stroke="#9CC4D6" stroke-width="7"></path>
<path d="M256 178 Q298 120 346 156" stroke="#DDEFF5" stroke-width="2"></path></g>
<g transform="translate(316 212)"><g class="sk-dust sk-dust0 sk-anim"><circle cx="0" cy="0" r="9" fill="#C9B48A" stroke="#2A2418" stroke-width="1.4" opacity="0.9"></circle><circle cx="8" cy="-4" r="6" fill="#D9C79E" stroke="#2A2418" stroke-width="1.2"></circle></g></g><g transform="translate(334 212)"><g class="sk-dust sk-dust1 sk-anim"><circle cx="0" cy="0" r="9" fill="#C9B48A" stroke="#2A2418" stroke-width="1.4" opacity="0.9"></circle><circle cx="8" cy="-4" r="6" fill="#D9C79E" stroke="#2A2418" stroke-width="1.2"></circle></g></g><g transform="translate(352 212)"><g class="sk-dust sk-dust2 sk-anim"><circle cx="0" cy="0" r="9" fill="#C9B48A" stroke="#2A2418" stroke-width="1.4" opacity="0.9"></circle><circle cx="8" cy="-4" r="6" fill="#D9C79E" stroke="#2A2418" stroke-width="1.2"></circle></g></g>
<g class="sk-bwrap">
<g class="sk-burst sk-anim"><g stroke="#2A2418" stroke-width="3.2" stroke-linecap="round"><path d="M359.4 184.1 L374.7 188.9"></path><path d="M352.5 192.4 L360.0 206.5"></path><path d="M341.9 193.4 L337.2 208.7"></path><path d="M333.6 186.5 L319.5 194.0"></path><path d="M332.6 175.9 L317.3 171.2"></path><path d="M339.4 167.6 L332.0 153.5"></path><path d="M350.1 166.6 L354.8 151.3"></path><path d="M358.4 173.4 L372.5 165.9"></path></g>
<path d="M346 168 l4 8 l9 1 l-7 6 l2 9 l-8 -5 l-8 5 l2 -9 l-7 -6 l9 -1 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round"></path>
<g fill="#86A259" stroke="#2A2418" stroke-width="1.2"><ellipse cx="324" cy="158" rx="5" ry="2.4" transform="rotate(-30 324 158)"></ellipse><ellipse cx="370" cy="156" rx="4.5" ry="2.2" transform="rotate(25 370 156)"></ellipse></g></g>
<g class="sk-splash" transform="translate(346 180)"><g class="sk-drop sk-drop0 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g><g class="sk-drop sk-drop1 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g><g class="sk-drop sk-drop2 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g><g class="sk-drop sk-drop3 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g><g class="sk-drop sk-drop4 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g><g class="sk-drop sk-drop5 sk-anim"><path d="M0 -7 C3 -2 5 1 5 3 C5 6 2.5 7.5 0 7.5 C-2.5 7.5 -5 6 -5 3 C-5 1 -3 -2 0 -7 Z" fill="#9CC4D6" stroke="#2A2418" stroke-width="1.3"></path></g></g>
</g>
<g transform="translate(346 70) scale(1)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.4"></path></g><g transform="translate(482 84) scale(0.8)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.4"></path></g><g transform="translate(470 60) scale(0.6)"><path class="sk-spark sk-anim" d="M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.4"></path></g>
</g>
</svg>
<div class="sk-formula" style="position: absolute; inset: 0">
<span class="sk-f0 sk-anim" style="position: absolute; left: 18px; top: 14px; width: 74px; height: 30px; box-sizing: border-box; border-radius: 15px; background: rgba(20,16,12,0.42); border: 1px solid rgba(241,231,210,0.3); color: #F1E7D2; font-size: var(--fs-body); line-height: 28px; text-align: center; font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skMin}</span>
<span class="sk-f1 sk-anim" style="position: absolute; left: 98px; top: 14px; width: 108px; height: 30px; box-sizing: border-box; border-radius: 15px; background: rgba(20,16,12,0.42); border: 1px solid rgba(241,231,210,0.3); color: #F1E7D2; font-size: var(--fs-body); line-height: 28px; text-align: center; font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skPow}</span>
<span class="sk-f2 sk-anim" style="position: absolute; left: 18px; top: 50px; width: 100px; height: 30px; box-sizing: border-box; border-radius: 15px; background: rgba(20,16,12,0.42); border: 1px solid {v.skChipFill}; color: {v.skChipFill}; font-size: var(--fs-body); line-height: 28px; text-align: center; font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skMul}</span>
<span class="sk-f3 sk-anim" style="position: absolute; left: 124px; top: 50px; width: 134px; height: 30px; box-sizing: border-box; border-radius: 15px; background: rgba(20,16,12,0.42); border: 1px solid #C4E08A; color: #C4E08A; font-size: var(--fs-body); line-height: 28px; text-align: center; font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skBonus}</span>
</div>
<span style="position: absolute; left: 304px; top: 12px; font-size: var(--fs-lead); line-height: 22px; font-weight: 600; color: #F1E7D2; font-family: Fraunces, Georgia, serif; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; white-space: nowrap">{v.skName}</span>
<span class="sk-hp0 sk-anim" style="position: absolute; right: 24px; top: 15px; font-size: var(--fs-small); line-height: 18px; color: var(--ink-soft); font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skHp0}</span>
<span class="sk-hp1 sk-anim" style="position: absolute; right: 24px; top: 15px; font-size: var(--fs-small); line-height: 18px; color: var(--ink-soft); font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skHp1}</span>
<span class="sk-fintext sk-anim" style="position: absolute; right: 24px; top: 15px; font-size: var(--fs-small); line-height: 18px; color: #C4E08A; font-family: Figtree, sans-serif; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap">{v.skFinText}</span>
<span class="sk-num sk-anim" style="position: absolute; left: 312px; width: 200px; bottom: 132px; text-align: center; font-size: {v.skNumSize}; line-height: 1; font-weight: 700; color: {v.skNumFill}; -webkit-text-stroke: 6px #2A2418; paint-order: stroke fill; font-family: Fraunces, Georgia, serif; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; white-space: nowrap">{v.skNum}</span>
<div class="sk-loot sk-anim" style="position: absolute; left: 254px; width: 260px; top: 224px; display: flex; justify-content: center">
<span style="height: 26px; padding: 0 12px 0 10px; border-radius: 13px; background: rgba(20,16,12,0.62); border: 1px solid rgba(242,207,102,0.55); display: inline-flex; align-items: center; gap: 7px; font-size: var(--fs-small); color: #F1E7D2; font-family: Figtree, sans-serif; font-weight: 600; white-space: nowrap"><span style="color: #F2CF66">Dropped</span>{v.skLoot}</span>
</div>
</div></div>
</button>
<span style="padding: 4px 12px; border-radius: 999px; background: var(--paper-panel); font-size: var(--fs-body); color: #F1E7D2">{v.hint}</span>
</div>
</div>
</div>
