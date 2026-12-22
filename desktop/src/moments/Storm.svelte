<script>
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  // First drawn as a mockup; this file is now the source.
  import { dcMount, DCLogic } from "../lib/dc.svelte.js";
  import "./Storm.css";

  const DEFAULTS = {};
  let props = $props();

class Component extends DCLogic {
  // One exam storm. props: X (a plain snapshot built by StormPage), A (setGoal, pick, setHow,
  // setMark, close). Before the exam it is a fight; on the day it eases off; weathered early it
  // rains out; once the date has gone it is a jar, and you can say how it went.
  constructor(props) { super(props); this.state = { editing: false, picked: false, rs: false, mark: null }; }
  replay() { clearTimeout(this.t); this.setState({ rs: true }); this.t = setTimeout(() => this.setState({ rs: false }), 40); }
  componentWillUnmount() { clearTimeout(this.t); }
  renderVals() {
    const X = this.props.X, A = this.props.A, s = this.state;
    const goalH = X.goalMin / 60, hp = X.goalMin, done = Math.min(hp, X.done);
    const left = Math.max(0, hp - done), prevLeft = Math.max(0, hp - Math.min(hp, X.prevDone ?? X.done));
    const pct = 100 * left / hp, fromPct = 100 * prevLeft / hp;
    const hm = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h && r ? h + ' h ' + r + ' m' : h ? h + ' h' : r + ' m'; };
    const st = X.passed ? 'passed' : X.beaten ? 'weathered' : X.daysLeft === 0 ? 'exam day' : X.hit ? 'after a round' : 'closing in';
    const fight = st === 'closing in' || st === 'after a round' || st === 'exam day';
    const hpCls = left === 0 ? 'hp-done' : pct < 25 ? 'hp-low' : pct < 50 || X.size === 'shower' ? 'hp-mid' : 'hp-full';
    const face = st === 'passed' ? '' : left === 0 ? 'fc-calm' : pct < 25 ? 'fc-worry' : 'fc-grump';
    // with an exam plan the pace comes from the plan (so it matches Home); without one, an even split
    const P = X.plan ?? null;
    const per = P ? P.per : X.daysLeft > 0 ? Math.ceil(left / X.daysLeft / 5) * 5 : left;
    const byDay = P ? P.by : X.examDay;
    const week = X.log.slice(-7).reduce((a, b) => a + b, 0) / 7;
    const onPace = P ? !P.tight : week >= per;
    const top = Math.max(75, ...X.log);
    const chart = X.log.map((m, i) => ({ h: Math.round(m / top * 44), d: X.logDays[i], bg: i === X.log.length - 1 && st === 'after a round' ? '#C4E08A' : X.color }));
    const subj = X.subject;
    const lines = {
      'closing in': left <= X.roundMin ? 'One more round of ' + subj + ' and it is gone!' : (per <= X.roundMin ? 'A round of ' + subj : hm(per) + ' of ' + subj) + ' a day and it is gone by ' + byDay + '.',
      'after a round': 'Ha! That round knocked a chunk off it.',
      'exam day': 'You have got this. Tell me how it went after!',
      'weathered': 'We did it! The rain gave your plant a big push.',
      'passed': X.how === 'Rough' ? 'Rough ones happen. You still put in ' + hm(done) + ', and that counts.' : X.how === 'Okay' ? 'Okay is good! On to the next one.' : X.how === 'Went well' ? 'Yes! All that revision paid off.' : 'It is done! However it went, you showed up for it.'
    };
    const markStr = s.mark !== null ? s.mark : X.mark === null || X.mark === undefined ? '' : String(X.mark);
    const markN = parseInt(markStr, 10);
    return {
      rootCls: (st === 'after a round' ? 'es-hit ' : st === 'weathered' ? 'es-rainout ' : st === 'passed' ? 'es-drift ' : st === 'exam day' ? 'es-near ' : '') + (s.rs ? 'es-skip' : ''),
      stCls: hpCls + ' ' + face, bolt: X.color,
      gloom: { 'closing in': 0.85 * Math.max(0.3, pct / 100), 'after a round': 0.8 * Math.max(0.3, pct / 100), 'exam day': 0.4, 'weathered': 0, 'passed': 0.1 }[st],
      heroFace: { 'closing in': 'hx-alert', 'after a round': 'hx-happy', 'exam day': 'hx-determined', 'weathered': 'hx-happy', 'passed': 'hx-calm' }[st],
      heroSvg: X.heroSvg,
      shLine: lines[st],
      tag: (subj + ' · ' + X.kind + ' · ' + X.dateText).toUpperCase(), title: X.name, aria: X.name + ' storm',
      whenText: X.passed ? 'Done' : X.daysLeft === 0 ? 'Today' : X.daysLeft === 1 ? 'Tomorrow' : 'in ' + X.daysLeft + ' days',
      whenBg: X.daysLeft === 0 && !X.passed ? '#E3B341' : X.passed ? 'rgba(241,231,210,0.16)' : 'rgba(227,179,65,0.22)', whenFg: X.daysLeft === 0 && !X.passed ? '#1E1A14' : '#F1E7D2',
      leftText: left === 0 ? 'Weathered' : st === 'passed' ? 'Passed' : hm(left) + ' left',
      ofText: st === 'passed' ? hm(done) + ' of ' + hm(hp) + ' revised' : hm(done) + ' of ' + hm(hp) + ' done',
      hpMax: hp, hpNow: left, pct: pct.toFixed(1), fromPct: fromPct.toFixed(1),
      showPace: fight,
      paceChip: X.daysLeft === 0 ? 'Exam day' : P ? (onPace ? 'On plan' : 'Tight') : onPace ? 'On pace' : 'A bit behind',
      paceBg: X.daysLeft === 0 ? '#E3B341' : onPace ? '#C4E08A' : '#F2D98A',
      paceMain: X.daysLeft === 0 ? 'Rounds today still count.' : P && P.tight ? hm(P.short) + ' of it won\'t fit at your hours' : hm(per) + ' a day breaks it by ' + byDay,
      paceSub: X.daysLeft === 0 ? 'A short warm-up is plenty. You did ' + hm(done) + '.' : P ? P.today : 'Your last 7 days averaged ' + hm(week) + ' of ' + subj + '.',
      chart, chartLabel: subj + ' minutes on each of the last 14 days',
      ruleText: 'Every focused minute of ' + subj + ' takes 1 off. Grades and gear don\'t change it.',
      isFight: fight, isWon: st === 'weathered', isPassed: st === 'passed',
      wonTag: X.daysEarly > 0 ? 'WEATHERED ' + X.daysEarly + (X.daysEarly === 1 ? ' DAY' : ' DAYS') + ' EARLY' : 'WEATHERED',
      wonLine: 'Its rain gave the plant you\'re growing a big push' + (X.nectar ? ', and it left ' + X.nectar + ' Nectar' : '') + '. The storm is bottled in a jar in your shed.',
      passedLine: done >= hp ? 'The exam is done, and you revised your whole ' + hm(hp) + '. That is what the jar holds.' : 'The exam is done. You put in ' + hm(done) + ' of your ' + hm(hp) + ', and that is what the jar holds. No penalty for the rest.',
      editing: s.editing && st !== 'exam day', editExp: s.editing ? 'true' : 'false',
      editBtn: st === 'exam day' ? 'Close' : s.editing ? 'Done' : 'Change goal',
      toggleEdit: () => { if (st === 'exam day') A.close(); else this.setState({ editing: !this.state.editing }); },
      goal: Math.round(goalH * 10) / 10,
      goalDown: () => A.setGoal(Math.max(Math.ceil((done + 1) / 60), Math.ceil(goalH) - 1) * 60),
      goalUp: () => A.setGoal(Math.min(100, Math.floor(goalH) + 1) * 60),
      mainBtn: st === 'exam day' ? 'Warm up with ' + subj : 'Revise ' + subj + ' now',
      picked: s.picked, pickedText: subj + ' is picked for your next round.' + (st === 'exam day' ? ' A short one is plenty today.' : ''),
      pick: () => { A.pick(subj); this.setState({ picked: true }); },
      startNow: () => A.start(subj),
      canReplay: st === 'after a round' || st === 'weathered', replay: () => this.replay(),
      hows: ['Rough', 'Okay', 'Went well'].map((l) => ({ label: l, on: X.how === l ? 'true' : 'false', pick: () => A.setHow(l) })),
      mark: markStr, typeMark: (e) => {
        const m = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
        this.setState({ mark: m });
        const n = parseInt(m, 10);
        if (m === '') A.setMark(null); else if (n >= 0 && n <= 100) A.setMark(n);
      },
      markOk: markN >= 0 && markN <= 100 && markStr !== '',
      close: () => A.close()
    };
  }
}

  const dc = dcMount(Component, DEFAULTS, () => props);
  let v = $derived(dc.vals());
</script>

<div class="dc-ExamStorm dc-root">
<div class="es-root {v.rootCls}" style="position: relative; width: 100%; min-height: 800px; overflow: hidden; background: transparent; color: #F1E7D2; font-family: Figtree, 'Segoe UI', sans-serif">
<WorldBackdrop />

<div class="es-gloom" style="position: absolute; inset: 0; background: linear-gradient(rgba(38,44,58,0.62), rgba(38,44,58,0.25) 70%, rgba(38,44,58,0)); opacity: {v.gloom}"></div>
<svg aria-hidden="true" class="es-bow" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" style="position: absolute; inset: 0; width: 100%; height: 100%"><path d="M150 560 A340 300 0 0 1 830 560" stroke="#E8A0AE" stroke-width="14" fill="none" stroke-linecap="round"></path><path d="M164 560 A326 286 0 0 1 816 560" stroke="#F2D98A" stroke-width="14" fill="none" stroke-linecap="round"></path><path d="M178 560 A312 272 0 0 1 802 560" stroke="#9DBB6A" stroke-width="14" fill="none" stroke-linecap="round"></path><path d="M192 560 A298 258 0 0 1 788 560" stroke="#7FA9C9" stroke-width="14" fill="none" stroke-linecap="round"></path><path d="M206 560 A284 244 0 0 1 774 560" stroke="#B9A4D6" stroke-width="14" fill="none" stroke-linecap="round"></path></svg>
<div style="position: absolute; left: 190px; top: 10px; width: 520px; height: 450px">
  <svg aria-hidden="true" viewBox="0 0 300 260" width="520" height="451" style="overflow: visible">
    <g class="es-ray" transform="translate(0 -10)"><path d="M94 79 L9 49" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M107 58 L42 -4" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M128 44 L94 -39" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M152 40 L155 -50" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M176 46 L216 -35" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M196 61 L265 4" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path><path d="M208 83 L294 59" stroke="#F6E2A0" stroke-width="9" stroke-linecap="round"></path></g>
    <g class="es-move" style="transform-box: view-box; transform-origin: 150px 120px"><g class="es-st"><g class="st-bob st-blink {v.stCls}" style="--sb: {v.bolt}"><g class="st">
<g class="st-sun"><g stroke="#2A2418" stroke-width="2.4" stroke-linecap="round"><path d="M236 22 v-12 M268 34 l9 -8 M282 66 h12 M204 34 l-9 -8"></path></g><circle cx="238" cy="68" r="32" fill="#EBC45E" stroke="#2A2418" stroke-width="2.6"></circle></g>
<g class="st-rain" stroke="#7F97AE" stroke-width="3.4" stroke-linecap="round" fill="none">
<path d="M78 180 L62 250"></path><path d="M104 180 L88 250"></path><path d="M130 180 L114 250"></path><path d="M156 180 L140 250"></path><path d="M182 180 L166 250"></path><path d="M208 180 L192 250"></path><path d="M234 180 L218 250"></path>
</g>
<path class="st-bolt" d="M170 158 L148 198 L164 198 L144 244 L190 188 L172 188 L188 158 Z" style="fill: var(--sb)" stroke="#2A2418" stroke-width="2.6" stroke-linejoin="round"></path>
<g class="st-body">
<clipPath id="esst-c"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></clipPath>
<g fill="#2A2418" stroke="#2A2418" stroke-width="7"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g>
<g style="fill: var(--s1)"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g>
<g clip-path="url(#esst-c)">
<path d="M20 134 C60 122 90 140 120 130 C150 120 180 138 210 128 C240 120 262 132 290 126 L290 190 L20 190 Z" style="fill: var(--s2)"></path>
<path d="M30 160 C70 150 110 164 150 156 C190 148 230 162 280 152" stroke="#2A2418" stroke-width="2" fill="none" opacity="0.25"></path>
</g>
<g fill="none" style="stroke: var(--s3)" stroke-width="5" stroke-linecap="round">
<path d="M74 70 C84 52 104 46 118 50"></path><path d="M132 40 C146 22 172 20 186 28"></path><path d="M40 120 C42 108 50 98 60 94"></path><path d="M206 64 C216 56 230 56 240 62"></path>
</g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linecap="round" opacity="0.55">
<path d="M92 112 C98 104 108 102 116 104"></path><path d="M196 110 C204 104 214 104 220 108"></path>
</g>
<g class="st-face st-f-grump">
<path d="M116 106 L140 115 M184 106 L160 115" stroke="#2A2418" stroke-width="5" stroke-linecap="round"></path>
<ellipse cx="132" cy="128" rx="6" ry="7.5" fill="#2A2418"></ellipse><ellipse cx="168" cy="128" rx="6" ry="7.5" fill="#2A2418"></ellipse>
<circle cx="134" cy="125" r="1.8" fill="#F6EEDC"></circle><circle cx="170" cy="125" r="1.8" fill="#F6EEDC"></circle>
<path d="M136 154 Q150 144 164 154" stroke="#2A2418" stroke-width="4.2" fill="none" stroke-linecap="round"></path>
</g>
<g class="st-face st-f-worry">
<path d="M118 114 L140 106 M182 114 L160 106" stroke="#2A2418" stroke-width="4.5" stroke-linecap="round"></path>
<ellipse cx="132" cy="128" rx="5.5" ry="7" fill="#2A2418"></ellipse><ellipse cx="168" cy="128" rx="5.5" ry="7" fill="#2A2418"></ellipse>
<circle cx="134" cy="125" r="1.8" fill="#F6EEDC"></circle><circle cx="170" cy="125" r="1.8" fill="#F6EEDC"></circle>
<path d="M134 152 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0" stroke="#2A2418" stroke-width="3.4" fill="none" stroke-linecap="round"></path>
<path d="M196 104 q4 8 0 12 q-5 -3 0 -12 Z" fill="#9CC6E4" stroke="#2A2418" stroke-width="1.4"></path>
</g>
<g class="st-face st-f-calm">
<path d="M125 128 q7 6 14 0 M161 128 q7 6 14 0" stroke="#2A2418" stroke-width="3.6" fill="none" stroke-linecap="round"></path>
<ellipse cx="118" cy="140" rx="7" ry="4" fill="#E8A0AE" opacity="0.8"></ellipse><ellipse cx="182" cy="140" rx="7" ry="4" fill="#E8A0AE" opacity="0.8"></ellipse>
<path d="M138 146 Q150 156 162 146" stroke="#2A2418" stroke-width="3.6" fill="none" stroke-linecap="round"></path>
</g>
</g>
</g></g></g></g>
    <g class="es-chunk" style="--dx: 90px; --dy: -40px"><circle cx="250" cy="120" r="16" fill="#B3BAC2" stroke="#2A2418" stroke-width="3"></circle></g><g class="es-chunk" style="--dx: 110px; --dy: 20px"><circle cx="262" cy="150" r="11" fill="#B3BAC2" stroke="#2A2418" stroke-width="3"></circle></g><g class="es-chunk" style="--dx: 70px; --dy: -80px"><circle cx="238" cy="90" r="12" fill="#B3BAC2" stroke="#2A2418" stroke-width="3"></circle></g>
    <text class="es-num" x="262" y="70" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="34" fill="#F6EEDC" stroke="#2A2418" stroke-width="5" paint-order="stroke">−25</text>
  </svg>
</div>
<svg aria-hidden="true" class="es-garrain" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" style="position: absolute; inset: 0; width: 100%; height: 100%"><g stroke="#8FB3CF" stroke-width="3" stroke-linecap="round" opacity="0.8"><path d="M240 420 L222 510"></path><path d="M293 457 L275 547"></path><path d="M346 494 L328 584"></path><path d="M399 531 L381 621"></path><path d="M452 568 L434 658"></path><path d="M505 445 L487 535"></path><path d="M558 482 L540 572"></path><path d="M611 519 L593 609"></path><path d="M664 556 L646 646"></path><path d="M717 433 L699 523"></path><path d="M770 470 L752 560"></path><path d="M263 507 L245 597"></path><path d="M316 544 L298 634"></path><path d="M369 421 L351 511"></path><path d="M422 458 L404 548"></path><path d="M475 495 L457 585"></path><path d="M528 532 L510 622"></path><path d="M581 569 L563 659"></path><path d="M634 446 L616 536"></path><path d="M687 483 L669 573"></path><path d="M740 520 L722 610"></path><path d="M793 557 L775 647"></path><path d="M286 434 L268 524"></path><path d="M339 471 L321 561"></path><path d="M392 508 L374 598"></path><path d="M445 545 L427 635"></path></g></svg>
<div style="position: absolute; left: 470px; bottom: 40px"><svg aria-hidden="true" viewBox="0 0 176 200" width="150" height="170" style="overflow: visible"><g transform="translate(14 -6)"><g class="hi-idle"><g class={v.heroFace}>{@html v.heroSvg}</g></g></g></svg></div>
<div style="position: absolute; left: 170px; bottom: 60px"><svg aria-hidden="true" viewBox="0 0 140 170" width="104" height="126" style="overflow: visible"><g class="shr sh-idle"><defs>
<filter id="wob-ess" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-ess" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-ess"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-ess)"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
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
<g clip-path="url(#clip-ess)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#9BC65E" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#C4E08A" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#C4E08A"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#739F45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-ess)"></path>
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
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-ess)"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g></svg></div>

<div class="es-bub" style="position: absolute; left: 96px; bottom: 232px; width: 300px; padding: 12px 16px; border-radius: 18px; background: #F6EEDC; color: #2A2418; border: 2px solid #2A2418; font-size: 16px; line-height: 1.4; box-shadow: 0 4px 0 rgba(20,17,12,0.25)">{v.shLine}<span aria-hidden="true" style="position: absolute; left: 80px; bottom: -12px; width: 20px; height: 20px; background: #F6EEDC; border-right: 2px solid #2A2418; border-bottom: 2px solid #2A2418; transform: rotate(45deg)"></span></div>

<section aria-label={v.aria} style="position: absolute; right: 28px; top: 88px; width: 392px; display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; border-radius: 22px; background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge); box-sizing: border-box">
  <div style="display: flex; justify-content: space-between; gap: 10px; align-items: flex-start">
    <div><span style="font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; color: #F2D98A">{v.tag}</span>
    <h1 style="margin: 2px 0 0; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 30px">{v.title}</h1></div>
    <span style="flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 8px"><span style="margin-top: 4px; padding: 5px 12px; border-radius: 999px; background: {v.whenBg}; color: {v.whenFg}; font-size: var(--fs-small); font-weight: 700">{v.whenText}</span><button type="button" class="ex-ghost" onclick={v.close} style="height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer; white-space: nowrap">Back to the garden</button></span>
  </div>
  <div style="display: flex; flex-direction: column; gap: 6px">
    <div style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 22px">{v.leftText}</span><span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.ofText}</span></div>
    <div role="progressbar" aria-label="Storm health left" aria-valuemin="0" aria-valuemax={v.hpMax} aria-valuenow={v.hpNow} style="position: relative; height: 14px; border-radius: 999px; background: rgba(16,14,10,0.55); overflow: hidden">
      <div class="es-fill" style="--from: {v.fromPct}%; --to: {v.pct}%; width: {v.pct}%; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #6E7684, #8D96A4)"></div>
      <span style="position: absolute; left: 25%; top: 0; bottom: 0; width: 2px; background: rgba(241,231,210,0.45)"></span><span style="position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: rgba(241,231,210,0.45)"></span>
    </div>
    {#if v.isFight}<span style="font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.4">Below half, the lightning stops. Below a quarter, the rain stops and the sun gets through.</span>{/if}
  </div>
  {#if v.showPace}
    <div style="display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 14px; background: rgba(16,14,10,0.32)">
      <div style="display: flex; gap: 8px; align-items: center"><span style="padding: 3px 10px; border-radius: 999px; background: {v.paceBg}; color: #1E1A14; font-size: var(--fs-small); font-weight: 700">{v.paceChip}</span><span style="font-size: 14px; font-weight: 600">{v.paceMain}</span></div>
      <span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.paceSub}</span>
      <div aria-label={v.chartLabel} role="img" style="display: flex; gap: 5px; align-items: flex-end; height: 64px; padding-top: 6px">
        {#each v.chart as c}<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px"><div style="width: 100%; height: {c.h}px; min-height: 2px; border-radius: 4px 4px 2px 2px; background: {c.bg}"></div><span style="font-size: 10px; color: var(--ink-soft)">{c.d}</span></div>{/each}
      </div>
    </div>
  {/if}
  {#if v.isFight}<span style="font-size: var(--fs-small); color: var(--ink-soft)">{v.ruleText}</span>{/if}

  {#if v.isFight}
    <div style="display: flex; flex-direction: column; gap: 10px">
      {#if v.editing}
        <div style="display: flex; gap: 10px; align-items: center"><span id="es-goal" style="font-size: 14px; font-weight: 600">Revision goal</span>
          <button type="button" class="ex-ghost" onclick={v.goalDown} aria-label="One hour less" style="width: 38px; height: 38px; border-radius: 12px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 700 18px Figtree, sans-serif; cursor: pointer">−</button>
          <span aria-live="polite" style="min-width: 56px; text-align: center; font-family: Fraunces, Georgia, serif; font-weight: 600; font-variation-settings: 'SOFT' 100; font-variant-numeric: lining-nums tabular-nums; font-size: 22px">{v.goal} h</span>
          <button type="button" class="ex-ghost" onclick={v.goalUp} aria-label="One hour more" style="width: 38px; height: 38px; border-radius: 12px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 700 18px Figtree, sans-serif; cursor: pointer">+</button>
        </div>
      {/if}
      {#if v.picked}<div role="status" style="padding: 10px 14px; border-radius: 12px; background: rgba(157,187,106,0.22); font-size: 14px; font-weight: 600">{v.pickedText}</div>{/if}
      <div style="display: flex; gap: 8px; flex-wrap: wrap">
        <button type="button" class="ex-btn" onclick={v.pick} style="height: 46px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 var(--cta-shadow)">{v.mainBtn}</button>
        <button type="button" class="ex-ghost" onclick={v.toggleEdit} aria-expanded={v.editExp} style="height: 46px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">{v.editBtn}</button>
        {#if v.canReplay}<button type="button" class="ex-ghost" onclick={v.replay} style="height: 46px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">Replay</button>{/if}
      </div>
    </div>
  {/if}

  {#if v.isWon}
    <div style="display: flex; gap: 14px; align-items: center; padding: 12px 14px; border-radius: 14px; background: rgba(157,187,106,0.22)">
      <div class="es-jar" style="flex: none"><svg aria-hidden="true" viewBox="0 0 120 160" width="70" height="93" style="overflow: visible">
<defs><clipPath id="esj-j"><path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z"></path></clipPath></defs>
<ellipse cx="60" cy="156" rx="46" ry="5" fill="#14110C" opacity="0.25"></ellipse>
<path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z" fill="#DCE7E6" fill-opacity="0.35"></path>
<g clip-path="url(#esj-j)">
<rect x="10" y="92" width="100" height="120" fill="#7FA9C9" opacity="0.72"></rect>
<path d="M10 92 q12 -4 25 0 t25 0 t25 0 t25 0" fill="none" stroke="#F6EEDC" stroke-width="2" opacity="0.7"></path>
</g>
<g transform="translate(60 70) scale(0.17) translate(-150 -110)"><g fill="#2A2418" stroke="#2A2418" stroke-width="12"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g><g fill="#F3F2EC"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g></g>
<g fill="none" stroke-width="3.2" stroke-linecap="round" opacity="0.95"><path d="M36 84 A24 24 0 0 1 84 84" stroke="#E8A0AE"></path><path d="M40 84 A20 20 0 0 1 80 84" stroke="#F2D98A"></path><path d="M44 84 A16 16 0 0 1 76 84" stroke="#9DBB6A"></path></g>
<path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z" fill="none" stroke="#2A2418" stroke-width="2.6"></path>
<path d="M26 64 C24 74 24 96 24 120" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.55"></path>
<rect x="28" y="30" width="64" height="18" rx="4" fill="#B88A52" stroke="#2A2418" stroke-width="2.2"></rect>
<path d="M32 36 H88" stroke="#D8AE72" stroke-width="2.5" stroke-linecap="round"></path>
<path d="M30 46 L90 46" stroke="#8A6A48" stroke-width="2"></path>

</svg></div>
      <div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.1em; color: #C4E08A">{v.wonTag}</span><span style="font-size: 14px; line-height: 1.45">{v.wonLine}</span></div>
    </div>
    <div style="display: flex; gap: 8px"><button type="button" class="ex-ghost" onclick={v.replay} style="height: 46px; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 14px Figtree, sans-serif; cursor: pointer">Replay</button></div>
  {/if}

  {#if v.isPassed}
    <div style="display: flex; gap: 14px; align-items: center; padding: 12px 14px; border-radius: 14px; background: rgba(16,14,10,0.32)">
      <div style="flex: none"><svg aria-hidden="true" viewBox="0 0 120 160" width="62" height="83" style="overflow: visible">
<defs><clipPath id="esj2-j"><path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z"></path></clipPath></defs>
<ellipse cx="60" cy="156" rx="46" ry="5" fill="#14110C" opacity="0.25"></ellipse>
<path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z" fill="#DCE7E6" fill-opacity="0.35"></path>
<g clip-path="url(#esj2-j)">
<rect x="10" y="109" width="100" height="120" fill="#7FA9C9" opacity="0.72"></rect>
<path d="M10 109 q12 -4 25 0 t25 0 t25 0 t25 0" fill="none" stroke="#F6EEDC" stroke-width="2" opacity="0.7"></path>
</g>
<g transform="translate(60 70) scale(0.17) translate(-150 -110)"><g fill="#2A2418" stroke="#2A2418" stroke-width="12"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g><g fill="#A3AAB1"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g></g>
<path d="M62 82 l-5 8 h5 l-4 8 l10 -11 h-5 l4 -5 Z" fill="#7FA9C9" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path>
<path d="M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z" fill="none" stroke="#2A2418" stroke-width="2.6"></path>
<path d="M26 64 C24 74 24 96 24 120" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.55"></path>
<rect x="28" y="30" width="64" height="18" rx="4" fill="#B88A52" stroke="#2A2418" stroke-width="2.2"></rect>
<path d="M32 36 H88" stroke="#D8AE72" stroke-width="2.5" stroke-linecap="round"></path>
<path d="M30 46 L90 46" stroke="#8A6A48" stroke-width="2"></path>

</svg></div>
      <span style="font-size: 14px; line-height: 1.45">{v.passedLine}</span>
    </div>
    <div style="display: flex; flex-direction: column; gap: 8px"><span id="es-how" style="font-size: 14px; font-weight: 600">How did it go?</span>
      <div role="radiogroup" aria-labelledby="es-how" style="display: flex; gap: 6px; flex-wrap: wrap">
        {#each v.hows as hw}<button type="button" role="radio" class="ex-pick" aria-checked={hw.on} onclick={hw.pick} style="height: 38px; padding: 0 16px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); font: 600 14px Figtree, sans-serif; cursor: pointer">{hw.label}</button>{/each}
      </div>
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap"><label for="es-mark" style="font-size: var(--fs-small); color: var(--ink-soft)">Got your mark back? (optional)</label>
        <input id="es-mark" class="ex-in" inputmode="numeric" value={v.mark} oninput={v.typeMark} placeholder="%" maxlength="3" style="width: 64px; height: 36px; padding: 0 10px; border-radius: 10px; border: 1.5px solid #8F846E; background: rgba(16,14,10,0.4); color: #F1E7D2; font: 600 14px Figtree, sans-serif">
        {#if v.markOk}<span role="status" style="font-size: var(--fs-small); color: #C4E08A">Saved on the jar label.</span>{/if}
      </div>
    </div>
  {/if}
</section>
</div>
</div>
