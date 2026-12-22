<script>
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./LevelUp.css";
  import { fit } from "../lib/fit";

  const DEFAULTS = {"level": "level 5"};
  let props = $props();

class Component extends DCLogic {
  // Level up after a round. props: L (worked out by AfterRound), onnext, onspend.
  constructor(props) { super(props); this.state = { rs: false }; }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  renderVals() {
    const d = this.props.L || {};
    return {
      rootCls: this.state.rs ? 'lv-skip' : '',
      lv: d.lv, nextLv: d.lv + 1,
      xpText: d.after + ' / ' + d.costAfter + ' XP',
      after: d.after, costAfter: d.costAfter,
      aPct: 100, bPct: Math.round(100 * d.after / Math.max(1, d.costAfter)),
      budTitle: d.nectar + ' Nectar to spend',
      ptsLine: d.ready ? 'Enough for ' + (d.ready === 1 ? 'an ability' : d.ready + ' abilities') + ' in Hero.' : 'Clean rounds earn 3 every 25 minutes. Abilities cost Nectar.',
      spendLabel: 'See abilities',
      hasUnlock: (d.row !== null && d.row !== undefined) || !!d.gift, un_shears: false, un_hoe: false,
      unlockTitle: d.gift ? d.gift.title : 'Row ' + ((d.row || 0) + 1) + ' of abilities is open', unlockLine: d.gift ? d.gift.line : 'New abilities on all three branches, ' + (d.rowCost || 0) + ' Nectar each.',
      gainLine: d.gainLine || '',
      nextLine: d.nextLine || '',
      heroSvg: d.heroSvg || '',
      replay: () => this.replay(),
      next: () => this.props.onnext && this.props.onnext(),
      spend: () => this.props.onspend && this.props.onspend()
    };
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-LevelUp dc-root">
<div class="lv-root {v.rootCls}" style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">
<WorldBackdrop />

<div style="position: absolute; inset: 0; background: rgba(20,17,12,0.3)"></div>
<div style="position: absolute; left: 90px; bottom: 26px" class="lv-hero"><svg aria-hidden="true" viewBox="0 0 176 200" width="166" height="189" class="lv-hero hi-cheer" style="overflow: visible"><g transform="translate(14 -6)"><g class="hx-happy">{@html v.heroSvg}</g></g></svg></div>
<div style="position: absolute; right: 110px; bottom: 34px"><svg aria-hidden="true" viewBox="0 0 140 170" width="104" height="126" style="overflow: visible"><g class="shr sh-cheer"><defs>
<filter id="wob-lvs" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-lvs" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-lvs"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-lvs)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-lvs)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-lvs)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-lvs)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>

<div style="position: relative; display: flex; justify-content: center; padding: 34px 24px">
  <section aria-label="Level up" style="position: relative; width: 100%; max-width: 540px; border-radius: 26px; padding: 26px 30px 24px; background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge); display: flex; flex-direction: column; align-items: center; gap: 14px">
    <div style="position: relative; width: 180px; height: 172px">
      <svg aria-hidden="true" viewBox="-90 -84 180 172" width="180" height="172" style="position: absolute; inset: 0; overflow: visible">
        <g><g class="lv-leaf" style="--dx: -16px; --dy: -149px; --r: 200deg; animation-delay: 0.00s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 96px; --dy: -164px; --r: 237deg; animation-delay: 0.05s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#C4E08A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 145px; --dy: -179px; --r: 274deg; animation-delay: 0.10s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#7FA04A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 145px; --dy: -38px; --r: 311deg; animation-delay: 0.15s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E3B341" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 189px; --dy: -20px; --r: 348deg; animation-delay: 0.00s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 198px; --dy: 117px; --r: 385deg; animation-delay: 0.05s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 117px; --dy: 94px; --r: 422deg; animation-delay: 0.10s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#C4E08A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 48px; --dy: 184px; --r: 459deg; animation-delay: 0.15s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#7FA04A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: 24px; --dy: 229px; --r: 496deg; animation-delay: 0.00s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E3B341" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -76px; --dy: 129px; --r: 533deg; animation-delay: 0.05s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -120px; --dy: 148px; --r: 570deg; animation-delay: 0.10s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -223px; --dy: 58px; --r: 607deg; animation-delay: 0.15s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#C4E08A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -149px; --dy: 16px; --r: 644deg; animation-delay: 0.00s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#7FA04A" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -164px; --dy: -96px; --r: 681deg; animation-delay: 0.05s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E3B341" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -179px; --dy: -145px; --r: 718deg; animation-delay: 0.10s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.3"></path></g><g class="lv-leaf" style="--dx: -38px; --dy: -145px; --r: 755deg; animation-delay: 0.15s"><path d="M0 0 C5 -8 15 -9 21 -2 C14 4 6 5 0 0 Z" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.3"></path></g></g>
        <g class="lv-wreath"><path d="M-30 54 L-50 58 L-43 66 L-52 76 L-26 70 Z" fill="#B85E38" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round"></path>
<path d="M30 54 L50 58 L43 66 L52 76 L26 70 Z" fill="#B85E38" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round"></path>
<path d="M-30 64 L-26 70 L-34 66 Z M30 64 L26 70 L34 66 Z" fill="#7E3E24"></path>
<circle r="50" fill="#3B4A2C" stroke="#2A2418" stroke-width="2.4"></circle>
<circle r="43.5" fill="none" stroke="#E3B341" stroke-width="1.6" opacity="0.75"></circle>
<path d="M-34 -30 A45 45 0 0 1 4 -46" stroke="#5E7550" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"></path>
<path d="M-26.7 54.8 A61 61 0 0 1 -18.9 -58.0" stroke="#4F6B3A" stroke-width="3.2" fill="none" stroke-linecap="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-35.9 49.4) rotate(174)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-35.9 49.4) rotate(256)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-47.4 38.4) rotate(189)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-55.7 24.8) rotate(204)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-55.7 24.8) rotate(286)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.2 9.5) rotate(219)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.7 -6.4) rotate(234)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.7 -6.4) rotate(316)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-56.9 -21.9) rotate(249)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-49.4 -35.9) rotate(264)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-49.4 -35.9) rotate(346)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-38.4 -47.4) rotate(279)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-24.8 -55.7) rotate(294)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-24.8 -55.7) rotate(376)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-18.9 -58.0) rotate(342) scale(0.9)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2"></path><g transform="scale(-1 1)"><path d="M-26.7 54.8 A61 61 0 0 1 -18.9 -58.0" stroke="#4F6B3A" stroke-width="3.2" fill="none" stroke-linecap="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-35.9 49.4) rotate(174)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-35.9 49.4) rotate(256)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-47.4 38.4) rotate(189)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-55.7 24.8) rotate(204)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-55.7 24.8) rotate(286)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.2 9.5) rotate(219)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.7 -6.4) rotate(234)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-60.7 -6.4) rotate(316)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-56.9 -21.9) rotate(249)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-49.4 -35.9) rotate(264)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-49.4 -35.9) rotate(346)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-38.4 -47.4) rotate(279)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-24.8 -55.7) rotate(294)" fill="#86A259" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-24.8 -55.7) rotate(376)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path><path d="M0 0 C4 -6 12 -7 17 -1 C12 4 5 4 0 0 Z" transform="translate(-18.9 -58.0) rotate(342) scale(0.9)" fill="#A6C873" stroke="#2A2418" stroke-width="1.2"></path></g><circle cx="0.0" cy="-70.0" r="5.2" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="5.7" cy="-65.9" r="5.2" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="3.5" cy="-59.1" r="5.2" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="-3.5" cy="-59.1" r="5.2" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="-5.7" cy="-65.9" r="5.2" fill="#E8A0AE" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="0" cy="-64" r="3.6" fill="#E3B341" stroke="#2A2418" stroke-width="1.1"></circle>
<path d="M-38 47 Q0 60 38 47 L35 63 Q0 76 -35 63 Z" fill="#E3B341" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path>
<path d="M-33 52.5 Q0 64.5 33 52.5" stroke="#F6DE8E" stroke-width="1.6" fill="none" opacity="0.9"></path></g>
      </svg>
      <div class="lv-num" style="position: absolute; left: 40px; top: 34px; width: 100px; height: 100px; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; padding-bottom: 6px; box-sizing: border-box">
        <span style="font-size: 10px; font-weight: 700; letter-spacing: 0.16em; color: #F2D98A">LEVEL</span>
        <span style="font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 44px; color: #F6EEDC; margin-top: 2px">{v.lv}</span>
      </div>
    </div>
    <div style="text-align: center; display: flex; flex-direction: column; gap: 4px">
      <h2 style="margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 30px">Level up!</h2>
      <p style="margin: 0; font-size: var(--fs-body); color: var(--ink-soft)">{v.gainLine}</p>
    </div>
    <div style="width: 100%; display: flex; flex-direction: column; gap: 6px">
      <div style="display: flex; justify-content: space-between; font-size: var(--fs-small); color: var(--ink-soft)"><span>Level {v.lv}</span><span style="font-variant-numeric: tabular-nums">{v.xpText}</span></div>
      <div role="progressbar" aria-label="XP to level {v.nextLv}" aria-valuemin="0" aria-valuemax={v.costAfter} aria-valuenow={v.after} style="height: 12px; border-radius: 999px; background: rgba(20,17,12,0.55); overflow: hidden">
        <div class="lv-fill" style="--a: {v.aPct}%; --b: {v.bPct}%; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #9DBB6A, #C4E08A)"></div>
      </div>
    </div>
    <div style="width: 100%; display: flex; flex-direction: column; gap: 8px">
      <div class="lv-row" style="display: flex; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 14px; background: rgba(241,231,210,0.08)">
        <span aria-hidden="true" class="lv-glow" style="flex: none; width: 40px; height: 40px; border-radius: 12px; background: rgba(20,17,12,0.45); display: grid; place-items: center"><svg aria-hidden="true" width="24" height="27" viewBox="0 0 14 16"><path d="M7 1 C10 6 13 8.5 13 11 C13 14 10 15.5 7 15.5 C4 15.5 1 14 1 11 C1 8.5 4 6 7 1 Z" fill="#E3B341" stroke="#2A2418" stroke-width="1.1"></path><path d="M4.5 10.5 q0 2.5 2.5 3" stroke="#FBE7A6" stroke-width="1.2" fill="none" stroke-linecap="round"></path></svg></span>
        <div style="display: flex; flex-direction: column"><span style="font-size: var(--fs-body); font-weight: 700">{v.budTitle}</span><span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.ptsLine}</span></div>
      </div>
      {#if v.hasUnlock}
        <div class="lv-row" style="display: flex; gap: 12px; align-items: center; padding: 8px 14px; border-radius: 14px; background: rgba(157,187,106,0.18); border: 1px solid rgba(157,187,106,0.45)">
          <span aria-hidden="true" style="flex: none; width: 40px; height: 40px; border-radius: 12px; background: rgba(20,17,12,0.45); display: grid; place-items: center; overflow: hidden">
            <svg aria-hidden="true" viewBox="0 0 40 16" width="34" height="14"><path d="M8 8 H32" stroke="#9DBB6A" stroke-width="2" stroke-dasharray="3 3"></path><circle cx="6" cy="8" r="5" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="20" cy="8" r="5" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.2"></circle><circle cx="34" cy="8" r="5" fill="#9DBB6A" stroke="#2A2418" stroke-width="1.2"></circle></svg>
            {#if v.un_shears}<svg aria-hidden="true" viewBox="-38 -38 76 76" width="44" height="44" style="overflow: visible"><g transform="rotate(-30) scale(0.92) translate(0 -48)"><path d="M-5 10 C-12 14 -10 26 -3 26 M5 10 C12 14 10 26 3 26" stroke="#B65A4A" stroke-width="4.5" fill="none" stroke-linecap="round"></path>
<path d="M-5 10 C-12 14 -10 26 -3 26 M5 10 C12 14 10 26 3 26" stroke="#2A2418" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.6"></path>
<g class="t-bl1"><path d="M-2 30 L-9 86 L2 38 Z" fill="#B8BDB2" stroke="#2A2418" stroke-width="1.7" stroke-linejoin="round"></path></g>
<g class="t-bl2"><path d="M2 30 L9 86 L-2 38 Z" fill="#9CA398" stroke="#2A2418" stroke-width="1.7" stroke-linejoin="round"></path></g>
<circle cx="0" cy="36" r="2.6" fill="#6A6E66" stroke="#2A2418" stroke-width="1.2"></circle></g></svg>{/if}
            {#if v.un_hoe}<svg aria-hidden="true" viewBox="-38 -38 76 76" width="44" height="44" style="overflow: visible"><g transform="rotate(-30) scale(1.05) translate(0 -60)"><path d="M-2.8 -26 L2.8 -26 L2.8 80 L-2.8 80 Z" fill="#A87848" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path>
<path d="M-1 -20 L-1 74" stroke="#C99A64" stroke-width="1.2"></path>
<path d="M-3 72 L17 69 L19 86 L-3 86 Z" fill="#7E8378"></path>
<path d="M-3 72 L12 70 L13 84 L-3 84 Z" fill="#9AA096"></path>
<path d="M-3 72 L17 69 L19 86 L-3 86 Z" fill="none" stroke="#2A2418" stroke-width="1.9" stroke-linejoin="round"></path></g></svg>{/if}
          </span>
          <div style="display: flex; flex-direction: column"><span style="font-size: var(--fs-body); font-weight: 700">{v.unlockTitle}</span><span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.unlockLine}</span></div>
        </div>
      {/if}
      <div class="lv-row" style="display: flex; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 14px; background: rgba(241,231,210,0.05)">
        <span aria-hidden="true" style="flex: none; width: 34px; height: 34px; border-radius: 999px; border: 2px dashed rgba(241,231,210,0.45); display: grid; place-items: center; font-size: 14px; font-weight: 700">{v.nextLv}</span>
        <div style="display: flex; flex-direction: column"><span style="font-size: var(--fs-body); font-weight: 700">Next: level {v.nextLv}</span><span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.nextLine}</span></div>
      </div>
    </div>
    <div style="display: flex; gap: 10px; margin-top: 4px">
      <button type="button" class="lv-ghost" onclick={v.replay} style="height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">Replay</button>
      <button type="button" class="lv-ghost" style="height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer" onclick={v.next}>Continue</button>
      <button type="button" class="lv-btn" onclick={v.spend} style="height: 44px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">{v.spendLabel}</button>
    </div>
  </section>
</div>
</div>
</div>
