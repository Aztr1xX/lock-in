<script>
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./Onboard.css";
  import { heroSvg, STARTER_GEAR } from "../art/hero";

  const DEFAULTS = {"step": "welcome"};
  let props = $props();

class Component extends DCLogic {
  constructor(props) {
    super(props);
    // Wired to the app: starts from the saved look (so "Restart first launch" keeps it).
    const l = this.props.look || {};
    this.state = { step: this.props.step || 'welcome', skin: l.skin || 'warm', hairs: l.hair || 'short', hairc: l.hairColor || 'brown', shirt: l.shirt || 'sage', hat: l.hat === false ? 'none' : 'straw', name: this.props.name || '', last: '', flip: 0 };
  }
  componentDidUpdate(pp) { if (pp.step !== this.props.step) this.setState({ step: this.props.step || 'welcome' }); }
  renderVals() {
    const SK = {"light": ["#F2CFA8", "#DDB38A", "#E7958A"], "warm": ["#DDA87C", "#C38D62", "#D9806E"], "tan": ["#B07A50", "#94623D", "#C4705C"], "deep": ["#74492F", "#5E3A24", "#A8584A"], "darker": ["#553425", "#432719", "#94503F"]}, HC = {"black": ["#2A2220", "#1A1414"], "brown": ["#5A3A24", "#3F281A"], "light brown": ["#8A6240", "#6C4A2E"], "auburn": ["#9A522C", "#7A3E20"], "ginger": ["#C2703A", "#9E5628"], "blonde": ["#D2A85A", "#B08A42"], "grey": ["#A8A49C", "#86827A"]}, SH = {"sage": ["#8DA66A", "#6F8A52"], "sky": ["#7FA6C4", "#628AA8"], "rust": ["#C2714A", "#A05A38"], "mustard": ["#D3A944", "#B08A30"], "plum": ["#9A6A92", "#7C5276"], "oat": ["#D9CDB0", "#BCAE8E"]}, HS = [["short", "Short"], ["crop", "Crop"], ["bob", "Bob"], ["curls", "Curls"], ["pony", "Ponytail"], ["long", "Long"]];
    const s = this.state;
    const keys = (o) => Object.keys(o);
    const set = (k, v) => () => this.setState({ [k]: v, last: k + ':' + v, flip: s.flip + 1 });
    const rnd = (a) => a[Math.floor(Math.random() * a.length)];
    const LINES = { skin: 'Lovely.', hairc: 'Great colour.', shirt: 'That suits you.', 'hat:straw': 'A classic. Keeps the sun off.', 'hat:none': 'Feel that sunshine.',
      'hairs:short': 'Neat and tidy.', 'hairs:crop': 'Very sharp.', 'hairs:bob': 'Ooh, a bob!', 'hairs:curls': 'Curls! Like my leaves.', 'hairs:pony': 'Ready for work.', 'hairs:long': 'Very flowy.', random: 'Ha! I like it.' };
    const k = s.last.split(':')[0];
    const shLine = s.name.trim() && s.last === 'name' ? 'Hi, ' + s.name.trim() + '!' : (LINES[s.last] || LINES[k] || 'Make yourself at home.');
    const sk = SK[s.skin], hc = HC[s.hairc], sh = SH[s.shirt];
    const out = {
      s_welcome: s.step === 'welcome', s_maker: s.step === 'maker', s_ready: s.step === 'ready',
      scrim: s.step === 'maker' ? 0.28 : 0.04,
      toMaker: () => this.setState({ step: 'maker' }), toReady: () => { this.props.onsave?.({ name: s.name.trim().slice(0, 24), look: { skin: s.skin, hair: s.hairs, hairColor: s.hairc, shirt: s.shirt, hat: s.hat === 'straw' } }); this.setState({ step: 'ready' }); },
      start: () => this.props.onstart?.(),
      skip: () => this.props.onskip?.(),
      hkSkin: sk[0], hkSkinS: sk[1], hkBlush: sk[2], hkHand: sk[0], hkHair: hc[0], hkHairS: hc[1], hkShirt: sh[0], hkShirtS: sh[1],
      hkFace: '', hkOutfit_apron: true, hkOutfit_bee: false, hkOutfit_cloak: false,
      hkCharm_acorn: true, hkCharm_stone: false, hkCharm_sundial: false,
      hkHat_straw: s.hat === 'straw', hkHat_crown: false, hkHat_beanie: false,
      hkTool_trowel: true, hkTool_shears: false, hkTool_hoe: false, hkTool_can: false,
      hopCls: s.flip === 0 ? '' : (s.flip % 2 ? 'ob-hopA' : 'ob-hopB'),
      faceCls: s.flip === 0 || s.last === 'name' ? '' : (s.flip % 2 ? 'ob-fA' : 'ob-fB'),
      name: s.name, typeName: (e) => this.setState({ name: e.target.value.slice(0, 24), last: 'name' }),
      displayName: s.name.trim() || 'gardener',
      shLine,
      heroAria: 'Your gardener: ' + s.skin + ' skin, ' + HS.find((h) => h[0] === s.hairs)[1].toLowerCase() + ' ' + s.hairc + ' hair, ' + s.shirt + ' shirt' + (s.hat === 'straw' ? ', straw hat' : ''),
      skins: keys(SK).map((x) => ({ label: 'Skin tone ' + x, color: SK[x][0], on: s.skin === x ? 'true' : 'false', pick: set('skin', x) })),
      hairCols: keys(HC).map((x) => ({ label: 'Hair colour ' + x, color: HC[x][0], on: s.hairc === x ? 'true' : 'false', pick: set('hairc', x) })),
      shirts: keys(SH).map((x) => ({ label: 'Shirt ' + x, color: SH[x][0], on: s.shirt === x ? 'true' : 'false', pick: set('shirt', x) })),
      hairStyles: HS.map(([x, n]) => ({ label: n, on: s.hairs === x ? 'true' : 'false', pick: set('hairs', x) })),
      hats: [['straw', 'Straw hat'], ['none', 'No hat']].map(([x, n]) => ({ label: n, on: s.hat === x ? 'true' : 'false', pick: set('hat', x) })),
      random: () => this.setState({ skin: rnd(keys(SK)), hairc: rnd(keys(HC)), hairs: rnd(HS)[0], shirt: rnd(keys(SH)), hat: rnd(['straw', 'straw', 'none']), last: 'random', flip: s.flip + 1 })
    };
    HS.forEach(([x]) => { out['hkHairs_' + x] = s.hairs === x; });
    const lk = { skin: s.skin, hair: s.hairs, hairColor: s.hairc, shirt: s.shirt, hat: s.hat === 'straw' };
    out.heroMaker = heroSvg(lk, STARTER_GEAR, 'obm');
    out.heroReady = heroSvg(lk, STARTER_GEAR, 'obr');
    return out;
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-Onboard dc-root">
<div class="ob-root" style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">

<div style="position: absolute; inset: 0; background: linear-gradient(180deg, rgba(255,214,150,0.16), rgba(255,214,150,0) 60%)"></div>
<div style="position: absolute; inset: 0; background: rgba(20,17,12,{v.scrim})"></div>
{#if v.s_welcome}
  <div class="ob-step" style="position: absolute; inset: 0">
    
    <div class="ob-pop" style="position: absolute; left: 50%; bottom: 74px; margin-left: -90px"><svg aria-hidden="true" viewBox="0 0 140 170" width="180" height="219" style="overflow: visible"><g class="shr sh-idle sh-wave"><defs>
<filter id="wob-obw" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-obw" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-obw"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-obw)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-obw)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-obw)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-obw)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>
    
    <div style="position: absolute; left: 50%; bottom: 330px; transform: translateX(-10px); width: 380px"><div class="ob-bubble" style="position: relative; padding: 14px 18px; border-radius: 20px; background: #F6EEDC; color: #2A2418; border: 2px solid #2A2418; font-size: 17px; line-height: 1.4; box-shadow: 0 4px 0 rgba(20,17,12,0.25); "><b>Oh, hello!</b> I&#39;m Shrubert. I look after this garden, but it only grows while you study.<span aria-hidden="true" style="position: absolute; left: 34px; bottom: -12px; width: 20px; height: 20px; background: #F6EEDC; border-right: 2px solid #2A2418; border-bottom: 2px solid #2A2418; transform: rotate(45deg)"></span></div></div>
    <div style="position: absolute; left: 0; right: 0; top: 104px; text-align: center; display: flex; flex-direction: column; gap: 6px; align-items: center">
      <span class="ob-tag eyebrow">WELCOME TO STUDY SHRUB</span>
      <h1 class="rd-ink" style="margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 40px;">Your garden is waiting</h1>
    </div>
    <div style="position: absolute; left: 0; right: 0; top: 218px; display: flex; align-items: center; gap: 10px; justify-content: center">
      <button type="button" class="ob-btn" onclick={v.toMaker} style="height: 50px; padding: 0 28px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 17px Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">Hi, Shrubert</button><button type="button" class="ob-ghost" onclick={v.skip}>Skip the tour</button>
    </div>
  </div>
{/if}{#if v.s_maker}
  <div class="ob-step ob-maker" style="position: relative; display: flex; flex-wrap: wrap; gap: 26px; align-items: stretch; padding: 34px 40px; min-height: 800px; box-sizing: border-box">
    <div style="flex: 1 1 420px; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; min-height: 600px">
      <div style="position: absolute; left: 0; top: 0; display: flex; flex-direction: column; gap: 4px">
        <span class="ob-tag eyebrow">STEP 1 OF 2</span>
        <h1 style="margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 36px; color: #F6EEDC; text-shadow: 0 2px 0 rgba(20,17,12,0.35), 0 0 18px rgba(20,17,12,0.45)">Make your gardener</h1>
      </div>
      <div role="img" aria-label={v.heroAria} style="margin-bottom: 40px"><svg aria-hidden="true" viewBox="0 0 176 200" width="300" height="341" style="overflow: visible"><g transform="translate(14 -6)"><g class={v.hopCls}><g class="hx-calm {v.faceCls}"><g class="hk-breathe">{@html v.heroMaker}</g></g></g></g></svg></div>
      <div style="position: absolute; right: -6px; bottom: 30px; display: flex; flex-direction: column; align-items: flex-end; gap: 14px">
        <div style="width: 210px"><div class="ob-bubble" style="position: relative; padding: 14px 18px; border-radius: 20px; background: #F6EEDC; color: #2A2418; border: 2px solid #2A2418; font-size: 17px; line-height: 1.4; box-shadow: 0 4px 0 rgba(20,17,12,0.25); font-size: var(--fs-body); padding: 10px 14px; animation: none">{v.shLine}<span aria-hidden="true" style="position: absolute; right: 34px; bottom: -12px; width: 20px; height: 20px; background: #F6EEDC; border-right: 2px solid #2A2418; border-bottom: 2px solid #2A2418; transform: rotate(45deg)"></span></div></div>
        <svg aria-hidden="true" viewBox="0 0 140 170" width="110" height="134" style="overflow: visible"><g class="shr sh-idle"><defs>
<filter id="wob-obs" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-obs" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-obs"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-obs)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-obs)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-obs)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-obs)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg>
      </div>
    </div>
    
    <section aria-label="Your look" style="position: relative; flex: 0 1 470px; display: flex; flex-direction: column; gap: 18px; padding: 24px 26px; border-radius: 24px; background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge)">
      <label style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">What should Shrubert call you?</span>
        <input class="ob-in" type="text" maxlength="20" value={v.name} oninput={v.typeName} placeholder="Your name" style="height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid rgba(241,231,210,0.3); background: rgba(20,17,12,0.35); color: #F1E7D2; font: 500 16px Figtree, sans-serif"></label>
      <div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">Skin</span><div style="display: flex; flex-wrap: wrap; gap: 10px">{#each v.skins as o}<button type="button" class="ob-sw" aria-label={o.label} aria-pressed={o.on} onclick={o.pick} style="width: 36px; height: 36px; border-radius: 999px; border: 2px solid #2A2418; background: {o.color}; cursor: pointer; padding: 0"></button>{/each}</div></div>
      <div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">Hair</span><div style="display: flex; flex-wrap: wrap; gap: 6px">{#each v.hairStyles as o}<button type="button" class="ob-chip" aria-pressed={o.on} onclick={o.pick} style="height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.26); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">{o.label}</button>{/each}</div></div>
      <div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">Hair colour</span><div style="display: flex; flex-wrap: wrap; gap: 10px">{#each v.hairCols as o}<button type="button" class="ob-sw" aria-label={o.label} aria-pressed={o.on} onclick={o.pick} style="width: 36px; height: 36px; border-radius: 999px; border: 2px solid #2A2418; background: {o.color}; cursor: pointer; padding: 0"></button>{/each}</div></div>
      <div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">Shirt</span><div style="display: flex; flex-wrap: wrap; gap: 10px">{#each v.shirts as o}<button type="button" class="ob-sw" aria-label={o.label} aria-pressed={o.on} onclick={o.pick} style="width: 36px; height: 36px; border-radius: 999px; border: 2px solid #2A2418; background: {o.color}; cursor: pointer; padding: 0"></button>{/each}</div></div>
      <div style="display: flex; flex-direction: column; gap: 8px"><span style="font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft)">Hat</span><div style="display: flex; flex-wrap: wrap; gap: 6px">{#each v.hats as o}<button type="button" class="ob-chip" aria-pressed={o.on} onclick={o.pick} style="height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.26); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">{o.label}</button>{/each}</div></div>
      <p style="margin: 0; font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.45">You start with a copper trowel, a work apron and an acorn charm. Change your look any time from Hero.</p>
      <div style="margin-top: auto; display: flex; gap: 10px; flex-wrap: wrap">
        <button type="button" class="ob-ghost" onclick={v.random}>Surprise me</button>
        <button type="button" class="ob-btn" onclick={v.toReady} style="flex: 1; height: 46px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 16px Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">That&#39;s me</button>
      </div>
    </section>
  </div>
{/if}{#if v.s_ready}
  <div class="ob-step" style="position: absolute; inset: 0">
    
    <div class="ob-walk" style="position: absolute; left: 250px; bottom: 50px"><div class="ob-bob"><svg aria-hidden="true" viewBox="0 0 176 200" width="180" height="205" style="overflow: visible"><g transform="translate(14 -6)"><g class="hi-cheer"><g class="hx-happy"><g class="hk-breathe">{@html v.heroReady}</g></g></g></g></svg></div></div>
    <div style="position: absolute; left: 860px; bottom: 74px"><svg aria-hidden="true" viewBox="0 0 140 170" width="150" height="182" style="overflow: visible"><g class="shr sh-cheer"><defs>
<filter id="wob-obr2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-obr2" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-obr2"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-obr2)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-obr2)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-obr2)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-obr2)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>
    
    <div style="position: absolute; left: 770px; bottom: 300px; width: 380px"><div class="ob-bubble" style="position: relative; padding: 14px 18px; border-radius: 20px; background: #F6EEDC; color: #2A2418; border: 2px solid #2A2418; font-size: 17px; line-height: 1.4; box-shadow: 0 4px 0 rgba(20,17,12,0.25); animation-delay: 1.3s">Nice to meet you, <b>{v.displayName}</b>! Every minute you focus grows a plant you pick. Come on, I&#39;ll show you around.<span aria-hidden="true" style="position: absolute; left: 34px; bottom: -12px; width: 20px; height: 20px; background: #F6EEDC; border-right: 2px solid #2A2418; border-bottom: 2px solid #2A2418; transform: rotate(45deg)"></span></div></div>
    <div style="position: absolute; left: 0; right: 0; top: 50px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center">
      <span class="ob-tag eyebrow">STEP 2 OF 2</span>
      <h1 class="rd-ink" style="margin: 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 38px;">Let me show you around</h1>
      <button type="button" class="ob-btn" onclick={v.start} style="height: 54px; padding: 0 30px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 18px Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">Show me around</button>
      <span class="ob-tag">A quick look at Home, your garden and the rest. About a minute.</span>
      <button type="button" class="ob-ghost" onclick={v.toMaker}>Back to my look</button>
    </div>
  </div>
{/if}
</div>
</div>
