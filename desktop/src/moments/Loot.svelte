<script>
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./Loot.css";
  import { fit } from "../lib/fit";

  const DEFAULTS = {"rarity": "uncommon", "startOpen": false};
  let props = $props();

class Component extends DCLogic {
  // The loot pouch. props: I (the drop and its comparison, worked out by AfterRound), onequip,
  // onnext. Gear only comes from bosses, so every drop is kept.
  constructor(props) { super(props); this.state = { open: false, done: '' }; }
  renderVals() {
    const I = this.props.I || {}, s = this.state, P = this.props;
    const rk = I.rarity || 'common';
    const R = { common: ['Common', '#CFC6B0'], uncommon: ['Uncommon', '#8DB86A'], rare: ['Rare', '#7FB0D9'], heirloom: ['Heirloom', '#E9C25A'] };
    const r = R[rk] || R.common;
    const traits = (I.traits || []).map((t) => ({ kind: 'Trait', name: t[0], text: t[1], bg: 'rgba(241,231,210,0.16)', fg: '#F1E7D2' }));
    const dupe = !!I.dupe;
    return {
      closed: !s.open, opened: s.open,
      kicker: (I.from || 'You found').toUpperCase(),
      headline: s.open ? I.name : 'A loot pouch',
      open: () => this.setState({ open: true }),
      rColor: r[1], rName: r[0], rayOpacity: { common: 0.06, uncommon: 0.12, rare: 0.18, heirloom: 0.26 }[rk],
      heroSvg: I.heroSvg || '', itemSvg: I.svg || '', itemName: I.name || '', itemSlot: I.slotName || '',
      compareText: I.compareText || '', rows: I.rows || [],
      hasTraits: traits.length > 0, traits,
      isDupe: dupe, dupeText: I.dupeText || '',
      pityLine: I.pityLine || '',
      notDone: !s.done, done: !!s.done,
      primaryLabel: 'Equip it',
      secondaryLabel: 'Keep it for later',
      primary: () => {
        const err = P.onequip && P.onequip();
        this.setState({ done: err ? err : 'Equipped. Your gardener uses it next round.' });
      },
      keep: () => this.setState({ done: 'Kept. Swap it in any time from Hero, Gear.' }),
      doneText: s.done,
      next: () => P.onnext && P.onnext()
    };
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-LootOpen dc-root">
<div class="lt-root" style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">
<WorldBackdrop />

<div style="position: absolute; inset: 0; background: rgba(20,17,12,0.36)"></div>
<div style="position: absolute; left: 70px; bottom: 26px" class="lt-hero"><svg aria-hidden="true" viewBox="0 0 176 200" width="150" height="170" class="lt-hero hi-cheer" style="overflow: visible"><g transform="translate(14 -6)"><g class="hx-happy">{@html v.heroSvg}</g></g></svg></div>
<div style="position: absolute; right: 90px; bottom: 34px"><svg aria-hidden="true" viewBox="0 0 140 170" width="104" height="126" style="overflow: visible"><g class="shr sh-cheer"><defs>
<filter id="wob-lts" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-lts" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-lts"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-lts)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-lts)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-lts)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-lts)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>

<div style="position: relative; display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 40px 24px">
  <div style="text-align: center; display: flex; flex-direction: column; gap: 4px">
    <span style="font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; color: #F2D98A">{v.kicker}</span>
    <h2 style="margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 32px">{v.headline}</h2>
  </div>
  {#if v.closed}
    <button type="button" class="lt-open-btn" onclick={v.open} aria-label="Open the loot pouch" style="margin-top: 40px; border: 0; background: transparent; cursor: pointer; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 16px; color: #F1E7D2">
      <svg aria-hidden="true" viewBox="-70 -90 140 120" width="230" height="197" style="overflow: visible">
<ellipse cx="0" cy="22" rx="58" ry="9" fill="#14110C" opacity="0.3"></ellipse>
<g class="lt-pouch">
<path d="M-46 18 C-58 -22 -38 -62 -16 -70 L16 -70 C38 -62 58 -22 46 18 Z" fill="#B88A52" stroke="#2A2418" stroke-width="2.6" stroke-linejoin="round"></path>
<path d="M-30 8 C-38 -20 -26 -46 -12 -54" stroke="#D8AE72" stroke-width="5" fill="none" stroke-linecap="round"></path>
<path d="M30 10 C34 -14 30 -34 22 -46" stroke="#9C7244" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"></path>
<path d="M-20 -70 C-28 -86 -12 -94 0 -82 C12 -94 28 -86 20 -70" fill="#9C7244" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round"></path>
<path d="M-22 -69 L22 -69" stroke="#E3B341" stroke-width="5" stroke-linecap="round"></path>
<circle cx="0" cy="-69" r="4.5" fill="#E3B341" stroke="#2A2418" stroke-width="1.4"></circle>
</g></svg>
      <span style="height: 44px; padding: 0 24px; border-radius: 999px; background: var(--cta); color: #F6EEDC; font: 600 16px Figtree, sans-serif; display: grid; place-items: center; box-shadow: 0 3px 0 var(--cta-shadow)">Open it</span>
    </button>
  {/if}
  {#if v.opened}
    <div style="display: flex; flex-wrap: wrap; gap: 26px; align-items: center; justify-content: center; width: 100%; max-width: 940px">
      <div class="lt-card" style="position: relative; flex: none; width: 260px; height: 340px; border-radius: 24px; background: #2E3524; border: 3px solid {v.rColor}; box-shadow: 0 0 40px -6px {v.rColor}; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 18px 16px">
        <div aria-hidden="true" class="lt-rays" style="position: absolute; left: 50%; top: 42%; width: 520px; height: 520px; margin: -260px 0 0 -260px; background: repeating-conic-gradient({v.rColor} 0deg 8deg, transparent 8deg 24deg); opacity: {v.rayOpacity}"></div>
        <span style="position: relative; padding: 4px 12px; border-radius: 999px; background: {v.rColor}; color: #1E1A14; font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em">{v.rName}</span>
        <div style="position: relative"><svg use:fit aria-hidden="true" width="180" height="180" style="overflow: visible">{@html v.itemSvg}</svg></div>
        <div style="position: relative; text-align: center"><div style="font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 22px">{v.itemName}</div><div style="font-size: var(--fs-small); color: var(--ink-soft)">{v.itemSlot}</div></div>
      </div>
      <div class="lt-info" style="flex: 1 1 380px; max-width: 520px; display: flex; flex-direction: column; gap: 12px; padding: 20px 22px; border-radius: 22px; background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge)">
        <span style="font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft)">{v.compareText}</span>
        <div style="display: grid; grid-template-columns: 1fr auto auto; gap: 8px 14px; align-items: baseline; font-size: var(--fs-body)">
          {#each v.rows as row}<span>{row.label}</span><span style="color: var(--ink-soft); font-variant-numeric: tabular-nums">{row.old}</span><span style="font-weight: 700; color: {row.color}; font-variant-numeric: tabular-nums">{row.now}</span>{/each}
        </div>
        {#if v.hasTraits}
          <div style="display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid rgba(241,231,210,0.16)">
            {#each v.traits as tr}<div style="display: flex; gap: 8px; font-size: 14px"><span style="flex: none; padding: 1px 8px; border-radius: 999px; background: {tr.bg}; color: {tr.fg}; font-weight: 700; font-size: var(--fs-small)">{tr.kind}</span><span><b>{tr.name}:</b> {tr.text}</span></div>{/each}
          </div>
        {/if}
        {#if v.isDupe}<p style="margin: 0; padding: 10px 12px; border-radius: 12px; background: rgba(241,231,210,0.08); font-size: 14px">{v.dupeText}</p>{/if}
        <p style="margin: 0; font-size: var(--fs-small); color: var(--ink-soft)">{v.pityLine}</p>
        {#if v.notDone}
          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px">
            <button type="button" class="lt-btn" onclick={v.primary} style="height: 44px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">{v.primaryLabel}</button>
            <button type="button" class="lt-ghost" onclick={v.keep} style="height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">{v.secondaryLabel}</button>
          </div>
        {/if}
        {#if v.done}<div role="status" style="display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: 12px; background: rgba(157,187,106,0.22); font-size: 14px; font-weight: 600">{v.doneText}<button type="button" class="lt-ghost" onclick={v.next} style="margin-left: auto; height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer">Carry on</button></div>{/if}
      </div>
    </div>
  {/if}
</div>
</div>
</div>
